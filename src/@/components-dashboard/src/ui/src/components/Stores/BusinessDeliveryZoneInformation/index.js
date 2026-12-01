import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useConfig, useLanguage, useSession, useUtils, ExamineClick, BusinessZoneGoogleMaps } from '../../../../../index'
import { translateApiMessage } from '../../../../../utils/translateApiMessage'
import { isOwnZone } from '../../../../../utils/deliveryZones'
import {
  DISTANCE_PRICING_TYPES,
  NO_SURCHARGE,
  buildPerKmPricing,
  normalizeDistancePricingForSave,
  pricingMode,
  validateDistancePricing
} from '../../../../../utils/distancePricing'
import { useGoogleMapsSdk } from '../../../hooks/useGoogleMapsSdk'
import { RecipientSelect } from '../../Shared'
import { zoneTypeLabel } from '../../Shared/DeliveryZones/zoneData'
import {
  Button, ConfirmDialog, InlineNotice, MapFrame, NumberField, SaveBar, SegmentedControl, SelectField, Skeleton, Switch, TextField,
  useLeaveGuard, useSectionSplit
} from '../../Shared/Product'
import { CircleAlert, TriangleAlert } from '../../Shared/Icon'
import { DistancePricingEditor, DistanceSimulator } from './DistancePricingEditor'
import { OverrideLine, ZoneChip } from './ZoneParts'
import { ZoneTypeCards } from './ZoneTypeCards'
import {
  DECIMALS,
  DEFAULT_ROUNDING,
  changedFields,
  formatAmount,
  hasOwn,
  isBlank,
  isPlainObject,
  perKmFrom,
  readPending,
  seedTiersPricing,
  tierCount,
  toNumber
} from './zoneForm'
import './zone-information.css'

// redesign stores 5.8 (2.3) · The form of a delivery zone, the body of the detail of P/SectionSplit (which draws the title,
// the X or «‹ Back» and Esc). No react-hook-form: it validates on Save, shows each message in its field (and all of them together at
// the top) and takes the focus to the first invalid one. The shape map lives in P/MapFrame (G3-30), the money, the percentage and the
// distance are P/NumberField (G3-21), the form registers its leave guard (decision 4).
//
// Delivery zone editor redesign: three panels (General, Coverage, Price), one for each tab of the detail (the tabs belong to
// BusinessDeliveryZoneDetails, which passes `section`), and one save bar for all of them. All three stay mounted and only the one in
// front is shown, so what is typed, the errors and the leave guard cross tabs. Coverage is
// the shape as three cards (circle, polygon, everywhere) and, for a circle, whether it follows each store and its radius. Price is
// the fee: a fixed one, a base + a price per km or tiers (DistancePricingEditor), the percentage and what a distance would cost.
// A zone shared by another store keeps its name and shape read-only; each value the store may change shows where it comes from (the
// zone's, or only this store's) and writes the store's link through `handleChangeLinkValue`.

// the fields the save bar names, in the order of the form
const FIELD_ORDER = ['name', 'minimum', 'recipient', 'coverage', 'price', 'distance_pricing', 'price_percentage']
// how long typing a radius waits before the circle on the map is drawn again
const MAP_REFRESH_MS = 400
const SHARED_PRICING = { zone: 'zone', none: 'none', own: 'own' }

// the quotes are written as " and ' so the literal guard's string scanner does not read the regex as the start of a string
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))

const withValue = (template, name, value) => template.replace(`_${name}_`, () => String(value))

// the messages of the API (a string, or a list of them) in one text, each one translated as the old global Alert did
const errorText = (t, error) => (Array.isArray(error) ? error : [error])
  .map(message => translateApiMessage(t, message, ''))
  .filter(Boolean)
  .join(' ')

// After the errors are drawn and the tab of the section is in front (next frame), the first control of that section marked invalid
// takes the focus and scrolls into view.
const focusFirstInvalid = (rootRef, section) => {
  requestAnimationFrame(() => {
    const control = rootRef.current?.querySelector(`[data-zone-panel="${section}"] [aria-invalid="true"]`)
    control?.focus({ preventScroll: true })
    control?.scrollIntoView?.({ block: 'center' })
  })
}

const near = (a, b) => Math.abs(Number(a) - Number(b)) < 1e-6

// Whether `reported` is the shape the zone was saved with. BusinessZoneGoogleMaps reports the shape it has just drawn (a circle, a
// polygon) as soon as it loads, with no edit by the user; that must not turn the form dirty (the leave guard would ask
// about a zone nobody touched).
const sameShape = (reported, saved) => {
  if (!reported || !saved) return false
  if (Array.isArray(reported) || Array.isArray(saved)) {
    return Array.isArray(reported) && Array.isArray(saved) && reported.length === saved.length &&
      reported.every((point, index) => near(point?.lat, saved[index]?.lat) && near(point?.lng, saved[index]?.lng))
  }
  if (reported.center || saved.center) {
    return !!reported.center && !!saved.center && near(reported.center.lat, saved.center.lat) &&
      near(reported.center.lng, saved.center.lng) && near(reported.radio, saved.radio)
  }
  return false
}

const googleMapsControls = {
  defaultZoom: 8,
  zoomControl: true,
  streetViewControl: false,
  fullscreenControl: false,
  mapTypeId: 'roadmap', // 'roadmap', 'satellite', 'hybrid', 'terrain'
  mapTypeControl: false,
  mapTypeControlOptions: {
    mapTypeIds: ['roadmap', 'satellite']
  },
  isMarkerDraggable: false,
  defaultPosition: { lat: 40.77473399999999, lng: -73.9653844 }
}

// The map paints on a canvas: it cannot read `var()`, so the shapes get the resolved value of the token of the theme on screen
// (as DriverOrderRoute does with its markers), read from a node of the section, which inherits them from :root.
const SHAPE_TOKENS = { fill: '--od-action', stroke: '--od-blue-800', existing: '--od-green-700' }

const readShapeColors = (node) => {
  const style = window.getComputedStyle(node)
  const read = (token) => style.getPropertyValue(token).trim() || undefined
  return { fill: read(SHAPE_TOKENS.fill), stroke: read(SHAPE_TOKENS.stroke), existing: read(SHAPE_TOKENS.existing) }
}

// colours of the shapes drawn on the map (a map overlay, not an interface surface)
const buildFillStyle = ({ fill, stroke }) => ({
  fillColor: fill,
  strokeColor: stroke,
  fillOpacity: 0.2,
  strokeWeight: 2,
  editable: true
})

const buildGreenFillStyle = ({ existing }) => ({
  fillColor: existing,
  fillOpacity: 0.3,
  strokeColor: existing,
  strokeOpacity: 0.8,
  strokeWeight: 2
})

// the point of a store's location (the location also carries its zoom)
const pointOf = (location) => (location?.lat != null && location?.lng != null ? { lat: location.lat, lng: location.lng } : null)

// the sections of the form, in the order of its tabs
const SECTIONS = ['general', 'coverage', 'price']

// the section a message belongs to, by the id of its field
const sectionOfField = (id) => {
  if (id === 'name' || id === 'minimum') return 'general'
  if (id === 'radius' || id === 'shape') return 'coverage'
  return 'price'
}

// the first tab (in the order of the tabs, which is the order of the form) that has one of these fields
const firstSectionOf = (ids) => SECTIONS.find(name => ids.some(id => sectionOfField(id) === name))

const ignoreShape = () => {}

export const BusinessDeliveryZoneInformation = (props) => {
  const {
    business,
    zone,
    businessZones,
    formState,
    // the zone is being read for the editor (distance pricing, link): the form is drawn when it arrives
    loading = false,
    // why the read of the zone for the editor failed (the form works without it)
    detailError,
    handleChangeInput,
    handleChangeFormState,
    // writes a value of this store's link to a shared zone; null gives the value back to the zone
    handleChangeLinkValue,
    handleDiscardChanges,
    handleUpdateBusinessDeliveryZone,
    handleAddBusinessDeliveryZone,
    handleUploadKmlFiles,
    kmlData,
    // false while another tab of the detail (Share with) is in front: the form stays mounted (its pending changes and its leave guard
    // with it) but the map is not drawn in a hidden container
    active = true,
    // the panel in front: 'general', 'coverage' or 'price' (the tab of the detail). The other two stay mounted, hidden.
    section = 'general',
    // asks the detail to put a tab in front: when Save finds errors, and from the summary of the errors
    onSectionChange,
    // tells the detail which sections have an error (a list of names), so their tabs can say it
    onInvalidSectionsChange
  } = props

  const [, t] = useLanguage()
  const [{ parseNumber }] = useUtils()
  const [configState] = useConfig()
  const [session] = useSession()
  const { registerCloseGuard } = useSectionSplit()
  const [clearState, setClearState] = useState(false)
  const [zoneType, setZoneType] = useState(zone?.type || 2)
  const [zoneData, setZoneData] = useState(zone?.data)
  const [isShowMap, setIsShowMap] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [missingShape, setMissingShape] = useState(false)
  // the mode of the price the person chose; without a choice it is the one the pricing in the form has
  const [modeChoice, setModeChoice] = useState(null)
  // a new value for the map to draw again from (a radius typed, the center switched)
  const [mapVersion, setMapVersion] = useState(0)
  const [pendingType, setPendingType] = useState(null)
  const rootRef = useRef(null)
  const kmlRef = useRef(null)
  const refreshTimer = useRef(null)
  const isMyZone = isOwnZone(zone)
  const shared = !!zone && !isMyZone
  // G3-19: in BusinessZoneGoogleMaps the prop `disabled` means «editable» (it drives `editable` of the shapes and the drawing tools),
  // not «disabled». It has to be true for a zone of this store and false for one shared by another store.
  const canEditShape = isMyZone
  const isAdmin = session?.user?.level === 0

  const changes = formState?.changes || {}
  const type = Number(changes.type || zoneType)
  const requiredLabel = t('REQUIRED', 'Required')
  const km = t('KM', 'km')

  const circleCenter = hasOwn(changes, 'circle_center') ? changes.circle_center : (zone?.circle_center ?? null)
  const isStoreCircle = type === 1 && circleCenter === 'business'
  const shape = changes.data || zoneData

  // G3-30: the Google SDK is loaded by the shared hook and only a type with a shape draws on a map
  const mapApiKey = configState?.configs?.google_maps_api_key?.value
  const sdk = useGoogleMapsSdk(type !== 4 ? mapApiKey : undefined)
  // on the first render the ref is still null: the ThemeContext writes the --od-* on :root, so that is read instead
  const shapeColors = useMemo(() => readShapeColors(rootRef.current ?? document.documentElement), [sdk.status, isShowMap, active])
  const fillStyle = useMemo(() => buildFillStyle(shapeColors), [shapeColors])
  const greenFillStyle = useMemo(() => buildGreenFillStyle(shapeColors), [shapeColors])

  // the text of the window of the map: «Radius 5 km», translated; nothing for a polygon or Everywhere
  const infoContentString = type === 2 || type === 4
    ? ''
    : `<div style="white-space: nowrap"><span>${escapeHtml(t('RADIUS', 'Radius'))}</span> ${escapeHtml(parseNumber(shape?.radio))} <span>${escapeHtml(km)}</span></div>`

  // ---- values: the zone's own, or (a zone of another store) the store's link over the zone's ----
  const ownValue = (key) => {
    const pending = readPending(changes, key)
    return pending.has ? pending.value : zone?.[key]
  }
  // a value of this store's link: null while the store follows the zone. Without the read of the zone (it failed) the list's `pivot`
  // is this store's link, so the form does not show the store's own values as inherited.
  const savedLink = zone?.link !== undefined ? zone.link : zone?.pivot
  const linkValue = (key) => {
    const pending = readPending(changes, key)
    return pending.has ? (pending.value ?? null) : (savedLink?.[key] ?? null)
  }
  const isInherited = (key) => shared && linkValue(key) == null
  const shown = (key) => {
    if (!shared) return ownValue(key)
    return isInherited(key) ? zone?.[key] : linkValue(key)
  }
  // a text or number of the form (the minimum purchase, the delivery fee): as text, as main sent them
  const setText = (key, next) => {
    const value = next == null ? '' : String(next)
    if (shared) handleChangeLinkValue?.(key, value)
    else handleChangeInput({ target: { name: key, value } })
  }
  const setValue = (key, value) => {
    if (shared) handleChangeLinkValue?.(key, value)
    else handleChangeFormState({ [key]: value })
  }

  // ---- distance pricing ----
  const zonePricing = zone?.distance_pricing ?? null
  const pricingAllowed = DISTANCE_PRICING_TYPES.includes(type)
  const linkPricing = shared ? linkValue('distance_pricing') : null
  const sharedPricing = !shared
    ? null
    : linkPricing == null
      ? SHARED_PRICING.zone
      : (isPlainObject(linkPricing) && pricingMode(linkPricing) === 'fixed' ? SHARED_PRICING.none : SHARED_PRICING.own)
  // the pricing the editor edits: the zone's, or the store's own on a shared zone
  const editedPricing = shared ? (sharedPricing === SHARED_PRICING.own ? linkPricing : null) : ownValue('distance_pricing') ?? null
  // the pricing that is applied to this store
  const effectivePricing = !pricingAllowed
    ? null
    : shared
      ? (sharedPricing === SHARED_PRICING.zone ? zonePricing : sharedPricing === SHARED_PRICING.own ? linkPricing : null)
      : editedPricing
  const mode = pricingAllowed ? (modeChoice ?? pricingMode(editedPricing)) : 'fixed'
  // «Fixed» is no choice for the store's own pricing (that is «No surcharge»)
  const editorMode = shared ? (mode === 'tiers' ? 'tiers' : 'per_km') : mode
  const appliedMode = pricingMode(effectivePricing)
  const percentage = toNumber(shown('price_percentage')) ?? 0
  const percentageOf = shown('price_percentage_of') ?? 'subtotal'

  const writePricing = (next) => {
    setMissingShape(false)
    const value = next == null ? null : normalizeDistancePricingForSave(next)
    if (shared) handleChangeLinkValue?.('distance_pricing', value)
    else handleChangeFormState({ distance_pricing: value })
  }

  const changeMode = (next) => {
    setModeChoice(next)
    if (next === 'fixed') {
      // nothing to send when it never had a pricing and nothing is pending
      if (editedPricing != null || readPending(changes, 'distance_pricing').has) writePricing(null)
      return
    }
    if (next === 'per_km') {
      const { includedKm, amount, rounding } = perKmFrom(editedPricing)
      writePricing(buildPerKmPricing({ includedKm, amount, rounding }))
      return
    }
    writePricing(tierCount(editedPricing) > 0 ? editedPricing : seedTiersPricing(editedPricing))
  }

  const changeSharedPricing = (next) => {
    setMissingShape(false)
    if (next === SHARED_PRICING.zone) {
      setModeChoice(null)
      handleChangeLinkValue?.('distance_pricing', null)
    } else if (next === SHARED_PRICING.none) {
      setModeChoice(null)
      handleChangeLinkValue?.('distance_pricing', normalizeDistancePricingForSave({ ...NO_SURCHARGE, tiers: [] }))
    } else {
      // «Own» starts from what the zone charges, so the store changes it instead of writing it again
      const seed = zonePricing ?? buildPerKmPricing({ includedKm: 0, amount: null, rounding: DEFAULT_ROUNDING })
      setModeChoice(pricingMode(seed) === 'tiers' ? 'tiers' : 'per_km')
      writePricing(seed)
    }
  }

  // ---- shape ----
  // an edit takes back the notice of the missing shape (the message of a field goes when it is valid again)
  const touch = () => setMissingShape(false)

  const refreshMap = (later = false) => {
    clearTimeout(refreshTimer.current)
    if (later) refreshTimer.current = setTimeout(() => setMapVersion(version => version + 1), MAP_REFRESH_MS)
    else setMapVersion(version => version + 1)
  }
  useEffect(() => () => clearTimeout(refreshTimer.current), [])

  const applyType = (nextType) => {
    touch()
    // a circle that follows each store only exists as a circle
    handleChangeFormState(type === 1 && circleCenter != null ? { type: nextType, circle_center: null } : { type: nextType })
    setClearState(true)
    setZoneType(nextType)
  }

  // Changing the shape throws away the one drawn: ask first, unless there is none.
  const requestType = (nextType) => {
    if (nextType === type) return
    if (type !== 4 && shape) setPendingType(nextType)
    else applyType(nextType)
  }

  const handleZoneData = (data) => {
    setZoneData(data)
    // the map reports the shape it has drawn when it loads: that is not a change, unless the user already changed the shape
    if (data && !Object.prototype.hasOwnProperty.call(changes, 'data') && sameShape(data, zone?.data)) return
    touch()
    handleChangeFormState({ data })
  }

  const setCircle = (data, extra = {}) => {
    touch()
    setZoneData(data)
    handleChangeFormState({ data, ...extra })
  }

  // «Center on each store»: the circle keeps its radius. The API needs a center in the data of any circle, so it keeps the one it
  // has (or the store's location).
  const toggleStoreCircle = (on) => {
    const radio = toNumber(shape?.radio)
    const center = on ? (pointOf(business?.location) ?? shape?.center) : (shape?.center ?? pointOf(business?.location))
    setCircle({ center, radio }, { circle_center: on ? 'business' : 'fixed' })
    refreshMap()
  }

  const changeRadius = (next) => {
    const center = shape?.center ?? pointOf(business?.location)
    setCircle({ center, radio: next })
    refreshMap(true)
  }

  // ---- validation ----
  const validate = () => {
    const found = {}
    const name = ownValue('name')
    if (!shared && isBlank(name)) found.name = t('NAME_REQUIRED', 'The name is required.')
    if ((!shared || !isInherited('minimum')) && isBlank(shown('minimum'))) {
      found.minimum = t('MINIMUN_PURCHASED_REQUIRED', 'The minimum purchase is required.')
    }
    if ((!shared || !isInherited('price')) && isBlank(shown('price'))) {
      found.price = t('DELIVERY_PRICE_REQUIRED', 'The delivery price is required.')
    }
    if (isMyZone && type === 1 && (shape || isStoreCircle) && !(toNumber(shape?.radio) > 0)) {
      found.radius = t('ZONE_RADIUS_REQUIRED', 'Enter a radius greater than 0.')
    }
    if (pricingAllowed && editedPricing != null && (!shared || sharedPricing === SHARED_PRICING.own)) {
      validateDistancePricing(editedPricing, { zoneType: type, link: shared }).forEach(({ path, key, fallback }) => {
        found[`pricing:${path}`] = t(key, fallback)
      })
    }
    return found
  }

  const errors = attempted ? validate() : {}
  // the messages of the pricing by the path the editor knows them by
  const pricingErrors = Object.fromEntries(Object.entries(errors)
    .filter(([id]) => id.startsWith('pricing:'))
    .map(([id, message]) => [id.slice('pricing:'.length), message]))

  const fieldNames = {
    name: t('NAME', 'Name'),
    minimum: t('MINIMUN_PURCHASED', 'Minimum purchase'),
    price: t('DELIVERY_FEE', 'Delivery fee'),
    radius: `${t('RADIUS', 'Radius')} (${km})`,
    pricing: t('ZONE_PRICE_DISTANCE', 'Distance pricing')
  }
  const fieldNameOf = (id) => (id.startsWith('pricing:') ? fieldNames.pricing : fieldNames[id] ?? id)

  // Save and the Save of the leave guard: same validation, same rule to send (a shape from the map, Everywhere or an existing zone).
  // Answers what the controller answered, or { ok: false } when nothing was sent.
  const submit = () => {
    setAttempted(true)
    const found = validate()
    if (Object.keys(found).length > 0) {
      const first = firstSectionOf(Object.keys(found))
      onSectionChange?.(first)
      focusFirstInvalid(rootRef, first)
      return { ok: false }
    }
    if (isMyZone && type !== 4 && !shape) {
      onSectionChange?.('coverage')
      setMissingShape(true)
      return { ok: false }
    }
    setMissingShape(false)
    return zone ? handleUpdateBusinessDeliveryZone() : handleAddBusinessDeliveryZone()
  }

  const discard = () => {
    handleDiscardChanges?.()
    clearTimeout(refreshTimer.current)
    setClearState(false)
    setZoneType(zone?.type || 2)
    setZoneData(zone?.data)
    setAttempted(false)
    setMissingShape(false)
    setModeChoice(null)
    setPendingType(null)
    refreshMap()
  }

  const { fields, others } = changedFields(changes, FIELD_ORDER)
  const pending = fields.length + others
  const fieldLabels = {
    name: fieldNames.name,
    minimum: fieldNames.minimum,
    recipient: t('RECIPIENT', 'Recipient'),
    coverage: t('ZONE_EDITOR_COVERAGE', 'Coverage'),
    price: fieldNames.price,
    distance_pricing: fieldNames.pricing,
    price_percentage: t('PRICE_PERCENTAGE', 'Price percentage')
  }

  // Closing the detail by any way (X, «‹ Back», Esc, another row) asks first when there is unsaved work.
  useLeaveGuard({
    dirty: pending > 0,
    count: pending,
    save: submit,
    discard,
    registerCloseGuard
  })

  useEffect(() => {
    if (clearState) {
      handleZoneData(null)
    }
  }, [clearState])

  useEffect(() => {
    setClearState(false)
    setZoneType(zone?.type || 2)
    setZoneData(zone?.data)
    setAttempted(false)
    setMissingShape(false)
    setModeChoice(null)
    setIsShowMap(false)
    // The map remounts 100ms after the zone changes; clear the timer if the panel closes first, or it sets state after unmount
    const showMapTimer = setTimeout(() => {
      setIsShowMap(true)
    }, 100)
    return () => clearTimeout(showMapTimer)
  }, [zone?.id])

  // ---- the summary of the errors, on top ----
  const apiMessage = formState?.error ? errorText(t, formState.error) : ''
  const summary = [
    apiMessage && { id: 'api', text: apiMessage },
    ...Object.entries(errors).map(([id, message]) => ({ id, field: true, text: `${fieldNameOf(id)}: ${message}` })),
    missingShape && { id: 'shape', section: 'coverage', text: t('ZONE_SHAPE_REQUIRED', 'Draw a polygon or a circle on the map.') }
  ].filter(Boolean)
  const errorCount = Object.keys(errors).length

  const jumpTo = (item) => {
    onSectionChange?.(item.section ?? sectionOfField(item.id))
    requestAnimationFrame(() => {
      const control = rootRef.current?.querySelector(`[data-zone-field="${item.id}"]`)
      control?.focus({ preventScroll: true })
      control?.scrollIntoView?.({ block: 'center' })
    })
  }

  // ---- pieces of the form ----
  const chipLabel = (inherited) => (inherited ? t('ZONE_EDITOR_INHERITED', 'Inherited') : t('ZONE_EDITOR_ONLY_THIS_STORE', 'Only this store'))

  // the line under a value of a shared zone; `zoneText` is how the zone's value reads
  const overrideLine = (key, zoneText, { customize, useZone } = {}) => {
    if (!shared) return null
    const inherited = isInherited(key)
    return (
      <OverrideLine
        inherited={inherited}
        chipLabel={chipLabel(inherited)}
        customizeLabel={t('ZONE_EDITOR_CUSTOMIZE', 'Customize')}
        useZoneLabel={withValue(t('ZONE_EDITOR_USE_ZONES', 'Use the zone’s (_value_)'), 'value', zoneText)}
        onCustomize={customize ?? (() => handleChangeLinkValue?.(key, zone?.[key] == null ? '' : String(zone[key])))}
        onUseZone={useZone ?? (() => handleChangeLinkValue?.(key, null))}
      />
    )
  }
  // a field of a shared zone with its line
  const framed = (key, label, node, zoneText, actions) => (shared
    ? (
      <div role='group' aria-label={label} className='odc-bdzi-shared-field'>
        {node}
        {overrideLine(key, zoneText, actions)}
      </div>
      )
    : node)

  const recipientNames = { business: t('RECIPIENT_BUSINESS', 'Business'), platform: t('RECIPIENT_PLATFORM', 'Platform') }
  const zoneMoney = (value) => (isBlank(value) ? '—' : formatAmount(value))

  const feeLabel = appliedMode === 'fixed' ? t('DELIVERY_FEE', 'Delivery fee') : t('ZONE_PRICE_BASE', 'Base price')
  const baseField = framed('price', feeLabel, (
    <NumberField
      label={feeLabel}
      required
      requiredLabel={requiredLabel}
      error={errors.price}
      name='price'
      data-zone-field='price'
      min={0}
      format={DECIMALS}
      readOnly={isInherited('price')}
      value={toNumber(shown('price'))}
      onChange={next => {
        touch()
        setText('price', next)
      }}
    />
  ), zoneMoney(zone?.price))

  const describeZonePricing = () => {
    const mine = pricingMode(zonePricing)
    if (mine === 'fixed') return t('ZONE_PRICE_ZONE_NO_SURCHARGE', 'The zone charges its base price at any distance.')
    if (mine === 'per_km') {
      return withValue(withValue(t('ZONE_PRICE_ZONE_PER_KM', 'The zone charges _amount_ per km from _included_ km.'), 'amount', zonePricing.tiers[0].amount), 'included', zonePricing.included_km)
    }
    return withValue(t('ZONE_PRICE_ZONE_TIERS', 'The zone charges by distance in _count_ tiers.'), 'count', tierCount(zonePricing))
  }

  const typeCardLabels = {
    title: t('ZONE_EDITOR_SHAPE', 'Shape of the zone'),
    circle: { name: t('CIRCLE', 'Circle'), description: t('ZONE_EDITOR_CIRCLE_HINT', 'A radius in km') },
    polygon: { name: t('POLYGON', 'Polygon'), description: t('ZONE_EDITOR_POLYGON_HINT', 'Drawing or KML') },
    everywhere: { name: t('EVERYWHERE', 'Everywhere'), description: t('ZONE_EDITOR_EVERYWHERE_HINT', 'No limit') }
  }

  const showClearShape = isMyZone && !isStoreCircle
  const mapType = isStoreCircle ? 5 : type
  const mapData = isStoreCircle ? { distance: toNumber(shape?.radio) ?? undefined, unit: 'km' } : (changes.data || zoneData)

  // the sections with an error (a field of it, or the missing shape for Coverage): the detail marks their tabs
  const invalidSections = SECTIONS.filter(name => Object.keys(errors).some(id => sectionOfField(id) === name) || (name === 'coverage' && missingShape))
  const invalidKey = invalidSections.join(',')
  useEffect(() => {
    onInvalidSectionsChange?.(invalidSections)
  }, [invalidKey])

  const dirtyNames = fields.map(field => fieldLabels[field])

  if (loading) {
    return (
      <div className='odc-bdzi odc-bdzi-loading' aria-busy='true'>
        <p className='odc-sr-only'>{t('LOADING', 'Loading')}</p>
        <Skeleton block='var(--od-x-control-height)' />
        <Skeleton block='var(--od-x-control-height)' />
        <Skeleton block='var(--od-x-map-height-compact)' />
      </div>
    )
  }

  return (
    <form
      ref={rootRef}
      className='odc-bdzi'
      noValidate
      autoComplete='off'
      tabIndex={-1}
      onSubmit={event => {
        event.preventDefault()
        submit()
      }}
    >
      {shared && (
        <div className='odc-bdzi-shared'>
          <ZoneChip inherited>{ownerLine(zone, t)}</ZoneChip>
          <p className='odc-bdzi-note'>{t('ZONE_EDITOR_SHARED_HINT', 'The name and the shape belong to the zone. Here you only change how it applies to this store.')}</p>
        </div>
      )}

      {summary.length > 0 && (
        <div className='odc-bdzi-summary' role='alert'>
          <CircleAlert className='odc-icon odc-bdzi-summary-icon' aria-hidden='true' />
          <div className='odc-bdzi-summary-body'>
            {errorCount > 0 && (
              <p className='odc-bdzi-summary-title'>
                {withValue(errorCount === 1
                  ? t('SETTINGS_FIX_FIELDS_ONE', 'Fix _count_ field to save.')
                  : t('SETTINGS_FIX_FIELDS_OTHER', 'Fix _count_ fields to save.'), 'count', errorCount)}
              </p>
            )}
            <ul className='odc-bdzi-summary-list'>
              {summary.map(item => (
                <li key={item.id}>
                  {item.field || item.id === 'shape'
                    ? <button type='button' className='odc-bdzi-jump' onClick={() => jumpTo(item)}>{item.text}</button>
                    : item.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {zone && !isBlank(detailError) && (
        <InlineNotice tone='warning' icon={TriangleAlert} className='odc-bdzi-inline-notice'>
          {t('ZONE_EDITOR_DETAIL_ERROR', 'The distance pricing and the shared values of this zone could not be loaded. What you see may be incomplete.')}
        </InlineNotice>
      )}

      <div className='odc-bdzi-fields' role='tabpanel' aria-label={t('GENERAL', 'General')} data-zone-panel='general' hidden={section !== 'general'}>
        <TextField
          label={fieldNames.name}
          required
          requiredLabel={requiredLabel}
          error={errors.name}
          disabled={!isMyZone}
          name='name'
          data-zone-field='name'
          value={ownValue('name') ?? ''}
          onChange={value => {
            touch()
            handleChangeInput({ target: { name: 'name', value } })
          }}
        />
        {framed('minimum', fieldNames.minimum, (
          <NumberField
            label={fieldNames.minimum}
            required
            requiredLabel={requiredLabel}
            error={errors.minimum}
            name='minimum'
            data-zone-field='minimum'
            min={0}
            format={DECIMALS}
            readOnly={isInherited('minimum')}
            value={toNumber(shown('minimum'))}
            onChange={next => {
              touch()
              setText('minimum', next)
            }}
          />
        ), zoneMoney(zone?.minimum))}
        {isAdmin && (isMyZone
          ? (
            <div className='odc-bdzi-recipient'>
              <RecipientSelect
                value={ownValue('recipient') ?? 'business'}
                onChange={(val) => {
                  touch()
                  handleChangeFormState({ recipient: val })
                }}
              />
            </div>
            )
          : zone && framed('recipient', t('RECIPIENT', 'Recipient'), (
            <div className='odc-bdzi-recipient'>
              <RecipientSelect
                disabled={isInherited('recipient')}
                value={shown('recipient') ?? 'business'}
                onChange={(val) => {
                  touch()
                  handleChangeLinkValue?.('recipient', val)
                }}
              />
            </div>
          ), recipientNames[zone?.recipient ?? 'business'] ?? String(zone?.recipient), {
            customize: () => handleChangeLinkValue?.('recipient', zone?.recipient ?? 'business')
          }))}
      </div>

      <div className='odc-bdzi-fields' role='tabpanel' aria-label={t('ZONE_EDITOR_COVERAGE', 'Coverage')} data-zone-panel='coverage' hidden={section !== 'coverage'}>
        {isMyZone && (
          <ZoneTypeCards value={type} onChange={requestType} labels={typeCardLabels} />
        )}
        {shared && (
          <TextField label={t('TYPE', 'Type')} readOnly disabled value={zoneTypeLabel({ type, circle_center: circleCenter }, t)} />
        )}

        {type === 1 && (
          <div className='odc-bdzi-circle'>
            {isMyZone && (
              <div className='odc-bdzi-switch'>
                <Switch checked={isStoreCircle} onCheckedChange={toggleStoreCircle}>
                  <span className='odc-bdzi-switch-title'>{t('ZONE_EDITOR_CENTER_ON_STORES', 'Center on each store')}</span>
                </Switch>
                <p className='odc-bdzi-note'>
                  {isStoreCircle
                    ? t('ZONE_EDITOR_CENTER_ON_STORES_ON', 'The circle is drawn around every store this zone is shared with.')
                    : t('ZONE_EDITOR_CENTER_ON_STORES_OFF', 'Off: the center is a fixed point you move on the map.')}
                </p>
              </div>
            )}
            <NumberField
              label={`${t('RADIUS', 'Radius')} (${km})`}
              name='radius'
              data-zone-field='radius'
              min={0}
              format={DECIMALS}
              error={errors.radius}
              readOnly={!isMyZone}
              value={toNumber(shape?.radio)}
              onChange={next => changeRadius(next)}
            />
          </div>
        )}

        <TextField
          label={t('BUSINESS_ADDRESS', 'Business address')}
          hint={t('ZONE_EDITOR_ADDRESS_HINT', 'The map and the distances are measured from this address.')}
          name='address'
          readOnly
          value={business?.address ?? ''}
        />

        {type === 4 && (
          <InlineNotice tone='info' live={false} className='odc-bdzi-inline-notice'>
            {t('ZONE_EDITOR_EVERYWHERE_NOTICE', 'This zone has no limit: it reaches every address. You can still charge by distance.')}
          </InlineNotice>
        )}

        {type !== 4 && (
          <div className='odc-bdzi-map'>
            <MapFrame
              size='fill'
              label={t('DRIVERS_GROUPS_ZONE_MAP', 'Delivery zone map')}
              apiKey={mapApiKey}
              unavailable={sdk.status === 'error'}
              unavailableTitle={t('MAP_UNAVAILABLE', 'Map unavailable')}
              unavailableDescription={mapApiKey
                ? t('STORE_ZONE_MAP_UNAVAILABLE', 'You can still save the other fields. Shapes can be drawn when the map loads.')
                : t('REQUIRED_GOOGLE_MAP_API_KEY', 'Google Maps api key is required')}
            >
              {sdk.status === 'ready' && isShowMap && active && section === 'coverage' && (
                <div className='odc-bdzi-stage'>
                  {showClearShape && (
                    <Button onClick={() => setClearState(true)}>
                      {t('DRIVERS_GROUPS_CLEAR_SHAPE', 'Clear shape')}
                    </Button>
                  )}
                  <BusinessZoneGoogleMaps
                    key={`${zone?.id ?? 'new'}:${sdk.generation}:${mapVersion}`}
                    disabled={canEditShape}
                    apiKey={mapApiKey}
                    mapControls={googleMapsControls}
                    location={business?.location}
                    clearState={clearState}
                    setClearState={setClearState}
                    type={mapType}
                    data={mapData}
                    handleData={isStoreCircle ? ignoreShape : handleZoneData}
                    fillStyle={fillStyle}
                    infoContentString={infoContentString}
                    greenFillStyle={greenFillStyle}
                    isAddMode={!zone}
                    businessZones={businessZones}
                    kmlData={kmlData}
                  />
                </div>
              )}
            </MapFrame>
          </div>
        )}

        {!zone && type !== 4 && (
          <div className='odc-bdzi-foot'>
            <Button onClick={() => kmlRef.current?.click()}>{t('UPLOAD_KML', 'Upload KML')}</Button>
            <ExamineClick
              className='odc-bdzi-kml-input'
              onFiles={files => {
                touch()
                handleUploadKmlFiles(files)
              }}
              childRef={element => { kmlRef.current = element }}
              accept='.kml,.kmz'
            />
          </div>
        )}
      </div>

      <div className='odc-bdzi-fields' role='tabpanel' aria-label={t('PRICE', 'Price')} data-zone-panel='price' hidden={section !== 'price'}>
        {/* an own zone chooses how it charges; a shared one has its price above and chooses how the distance counts below */}
        {!shared && (pricingAllowed
          ? (
            <DistancePricingEditor
              pricing={editedPricing}
              mode={editorMode}
              modes={['fixed', 'per_km', 'tiers']}
              modeLabel={t('ZONE_PRICE_MODE', 'How the fee is charged')}
              onModeChange={changeMode}
              onPricingChange={writePricing}
              errors={pricingErrors}
              baseField={baseField}
              base={shown('price')}
              percentage={percentage}
              percentageOf={percentageOf}
            />
            )
          : baseField)}

        {shared && baseField}

        {shared && pricingAllowed && (
          <div className='odc-bdzi-shared-field' role='group' aria-label={t('ZONE_PRICE_DISTANCE_FOR_STORE', 'Distance pricing for this store')}>
            <SegmentedControl
              label={t('ZONE_PRICE_DISTANCE', 'Distance pricing')}
              value={sharedPricing}
              onValueChange={changeSharedPricing}
              options={[
                { value: SHARED_PRICING.zone, label: t('ZONE_PRICE_LIKE_ZONE', 'Like the zone') },
                { value: SHARED_PRICING.none, label: t('ZONE_PRICE_NO_SURCHARGE', 'No surcharge') },
                { value: SHARED_PRICING.own, label: t('ZONE_PRICE_OWN', 'Own') }
              ]}
            />
            <div className='odc-bdzi-override'>
              <ZoneChip inherited={sharedPricing === SHARED_PRICING.zone}>{chipLabel(sharedPricing === SHARED_PRICING.zone)}</ZoneChip>
            </div>
            {sharedPricing === SHARED_PRICING.zone && (
              <>
                <p className='odc-bdzi-note'>{describeZonePricing()}</p>
                {pricingMode(zonePricing) !== 'fixed' && (
                  <DistanceSimulator pricing={zonePricing} base={toNumber(shown('price'))} percentage={percentage} percentageOf={percentageOf} />
                )}
              </>
            )}
            {sharedPricing === SHARED_PRICING.none && (
              <p className='odc-bdzi-note'>{t('ZONE_PRICE_NONE_HINT', 'This store charges only the base price, at any distance.')}</p>
            )}
            {sharedPricing === SHARED_PRICING.own && (
              <DistancePricingEditor
                pricing={editedPricing}
                mode={editorMode}
                modes={['per_km', 'tiers']}
                modeLabel={t('ZONE_PRICE_MODE', 'How the fee is charged')}
                onModeChange={changeMode}
                onPricingChange={writePricing}
                errors={pricingErrors}
                base={shown('price')}
                percentage={percentage}
                percentageOf={percentageOf}
              />
            )}
          </div>
        )}

        {framed('price_percentage', t('PRICE_PERCENTAGE', 'Price percentage'), (
          <div className='odc-bdzi-row'>
            <NumberField
              label={t('PRICE_PERCENTAGE', 'Price percentage')}
              name='price_percentage'
              format={DECIMALS}
              readOnly={isInherited('price_percentage')}
              value={toNumber(shown('price_percentage'))}
              onChange={next => {
                touch()
                // G3-21: a number, as main sent it (an empty field is 0)
                setValue('price_percentage', next == null ? 0 : next)
              }}
            />
            <SelectField
              label={t('ZONE_PRICE_PERCENTAGE_OF', 'Percentage of')}
              options={[
                { value: 'subtotal', label: t('SUBTOTAL', 'Subtotal') },
                { value: 'total', label: t('TOTAL', 'Total') }
              ]}
              value={percentageOf}
              disabled={isInherited('price_percentage')}
              hint={t('ZONE_PRICE_PERCENTAGE_OF_HINT', 'Total is the order total before delivery and tip.')}
              onValueChange={next => {
                touch()
                setValue('price_percentage_of', next)
              }}
            />
          </div>
        ), `${toNumber(zone?.price_percentage) ?? 0}%`, {
          customize: () => {
            handleChangeLinkValue?.('price_percentage', toNumber(zone?.price_percentage) ?? 0)
            handleChangeLinkValue?.('price_percentage_of', zone?.price_percentage_of ?? 'subtotal')
          },
          useZone: () => {
            handleChangeLinkValue?.('price_percentage', null)
            handleChangeLinkValue?.('price_percentage_of', null)
          }
        })}
      </div>

      <SaveBar
        className='odc-bdzi-savebar'
        formSelector='.odc-bdzi'
        label={t('SAVE_CHANGES', 'Save changes')}
        count={zone ? pending : Math.max(pending, 1)}
        countText={pending > 0
          ? withValue(pending === 1
            ? t('SETTINGS_UNSAVED_CHANGES_ONE', '_count_ unsaved change')
            : t('SETTINGS_UNSAVED_CHANGES_OTHER', '_count_ unsaved changes'), 'count', pending)
          : undefined}
        names={dirtyNames}
        moreText={(n) => withValue(t('SETTINGS_UNSAVED_MORE', '+_count_'), 'count', n)}
        saving={!!formState?.loading}
        discardLabel={t('DISCARD', 'Discard')}
        saveLabel={zone ? t('SAVE_CHANGES', 'Save changes') : t('ADD_DELIVERY_ZONE', 'Add delivery zone')}
        saveType='submit'
        onDiscard={discard}
      />

      <ConfirmDialog
        open={pendingType != null}
        tone='danger'
        title={t('ZONE_EDITOR_CHANGE_SHAPE_TITLE', 'Change the shape?')}
        confirmLabel={t('ZONE_EDITOR_CHANGE_SHAPE', 'Change shape')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onCancel={() => setPendingType(null)}
        onConfirm={() => {
          const next = pendingType
          setPendingType(null)
          applyType(next)
        }}
      >
        <p className='odc-bdzi-confirm-body'>
          {t('ZONE_EDITOR_CHANGE_SHAPE_BODY', 'The shape drawn on the map will be removed. Nothing is saved until you save the zone.')}
        </p>
      </ConfirmDialog>
    </form>
  )
}

// «Shared · created by Burger Town»; without the owner's name, «Shared zone»
function ownerLine (zone, t) {
  const owner = zone?.owner_name ?? zone?.business?.name ??
    zone?.businesses?.find(item => String(item?.id) === String(zone?.business_id))?.name
  return isBlank(owner)
    ? t('ZONE_EDITOR_SHARED', 'Shared zone')
    : withValue(t('ZONE_EDITOR_SHARED_BY', 'Shared · created by _owner_'), 'owner', owner)
}
