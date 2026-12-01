import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage, BusinessZoneGoogleMaps } from '../../../../../index'
import { useGoogleMapsSdk } from '../../../hooks/useGoogleMapsSdk'
import { Button, Field, MapFrame, NumberField, SegmentedControl, TextField } from '../../Shared/Product'
import { CircleAlert, Plus } from '../../Shared/Icon'
import './store-add-zone.css'

// redesign stores add (2.3-B) · The delivery zone of the new-store form. Presentational: the page (its controller) keeps the
// zone `{ name, type, minimum, price, data }` and decides what is wrong with it (`problems`); this piece draws it and reports each edit
// through `onZoneChange` (a value, or an updater that receives the previous zone). Parity with main: a zone starts as a polygon (type 2),
// a change of type empties the shape, the shape of the map goes to `data` as the map reports it (a circle `{ center, radio }`, a polygon
// `[{ lat, lng }]`), and moving the pin of the store empties the shape. The group title
// («Orders and payments») belongs to the page. G5-28: the old card opened from a div with onClick; «Add a delivery zone» is a button.
// «Distance from store» (type 5) is not created by the API any more: that option is a circle centered on the store (`type: 1`,
// `circle_center: 'business'`, `data: { center, radio }` with the radius in km). The center is the pin of the store (api-core matches
// from the store's own location, so it is only a placeholder) and follows the pin when it moves.

const ZONE_TYPE = { CIRCLE: 1, POLYGON: 2, EVERYWHERE: 4 }
// what the segmented control holds for a circle centered on the store (the others hold their zone type)
const STORE_CIRCLE = 'store'
// the amounts are typed with decimals and without a thousands separator (main kept the text as it was typed)
const DECIMALS = { useGrouping: false, maximumFractionDigits: 4 }
// how long typing a radius waits before the circle on the map is drawn again
const MAP_REFRESH_MS = 400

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

const ignoreShape = () => {}

// The map paints on a canvas: it cannot read `var()`, so the shapes get the resolved value of the token of the theme on screen (the
// same ones as the zone form of a store: BusinessDeliveryZoneInformation), read from :root, where the ThemeContext writes the --od-*.
// The old hex values (#2C7BE5, #03459E, #008000) had no exact token: the shapes now take --od-action, --od-blue-800 and --od-green-700.
const SHAPE_TOKENS = { fill: '--od-action', stroke: '--od-blue-800', existing: '--od-green-700' }

const readShapeColors = () => {
  const style = window.getComputedStyle(document.documentElement)
  const read = (token) => style.getPropertyValue(token).trim() || undefined
  return { fill: read(SHAPE_TOKENS.fill), stroke: read(SHAPE_TOKENS.stroke), existing: read(SHAPE_TOKENS.existing) }
}

// the shapes drawn on the map (a map overlay, not an interface surface)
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

const isBlank = (value) => value == null || String(value).trim() === ''

const toNumber = (value) => {
  if (isBlank(value)) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))

const sameData = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

// the center of a circle around the store: its pin, or where the map opens while it has none (the API needs a valid center)
const centerOf = (location) => {
  const lat = toNumber(location?.lat)
  const lng = toNumber(location?.lng)
  return lat != null && lng != null ? { lat, lng } : { ...googleMapsControls.defaultPosition }
}

const locationKey = (location) => (location && location.lat != null && location.lng != null ? `${location.lat},${location.lng}` : '')

export const StoreAddZone = (props) => {
  const {
    zone = null,
    onZoneChange,
    problems,
    showErrors = false,
    disabled = false,
    deliveryAllowed = false,
    apiKey,
    location,
    currency = ''
  } = props

  const [, t] = useLanguage()
  const [clearState, setClearState] = useState(false)
  const type = Number(zone?.type || ZONE_TYPE.POLYGON)
  const hasMap = !!zone && type !== ZONE_TYPE.EVERYWHERE
  const isStoreCircle = type === ZONE_TYPE.CIRCLE && zone?.circle_center === 'business'
  const radius = toNumber(zone?.data?.radio)
  // the radius the map draws: it follows what is typed a moment later, as a circle that is drawn again for every digit would flicker
  const [mapRadius, setMapRadius] = useState(radius)
  useEffect(() => {
    const timer = setTimeout(() => setMapRadius(radius), MAP_REFRESH_MS)
    return () => clearTimeout(timer)
  }, [radius])
  // the Google SDK is loaded by the shared hook, and only a zone with a shape (or a radius) draws on a map
  const sdk = useGoogleMapsSdk(deliveryAllowed && hasMap ? apiKey : undefined)
  const shapeColors = useMemo(readShapeColors, [sdk.status])
  const fillStyle = useMemo(() => buildFillStyle(shapeColors), [shapeColors])
  const greenFillStyle = useMemo(() => buildGreenFillStyle(shapeColors), [shapeColors])

  const edit = (patch) => onZoneChange?.(prev => ({ ...(prev ?? zone), ...patch }))

  // Moving the pin of the store empties the shape (main did, on every change of location); the first draw does not. A circle centered on
  // the store has no shape of its own to lose: its center follows the pin and its radius stays.
  const pin = locationKey(location)
  const seenPin = useRef(pin)
  useEffect(() => {
    if (seenPin.current === pin) return
    seenPin.current = pin
    if (!zone || zone.data == null) return
    if (isStoreCircle) {
      onZoneChange?.(prev => (prev ? { ...prev, data: { ...prev.data, center: centerOf(location) } } : prev))
      return
    }
    setClearState(true)
    onZoneChange?.(prev => (prev ? { ...prev, data: null } : prev))
  }, [pin])

  if (!deliveryAllowed) {
    return (
      <div className='odc-sadd-zone'>
        <p className='odc-sadd-zone-notice'>
          {t('DELIVERY_ORDER_TYPE_DISABLED', 'The delivery order type is disabled for your project. Enable it in Settings to create delivery zones.')}
        </p>
      </div>
    )
  }

  if (!zone) {
    return (
      <div className='odc-sadd-zone'>
        <div className='odc-sadd-zone-empty'>
          <div className='odc-sadd-zone-empty-text'>
            <span className='odc-sadd-zone-title'>{t('STORE_ADD_ZONE_TITLE', 'Delivery zone')}</span>
            <span className='odc-sadd-zone-muted'>{t('STORE_ADD_ZONE_OPTIONAL', 'Optional. You can add more later.')}</span>
          </div>
          <Button
            icon={Plus}
            disabled={disabled}
            onClick={() => onZoneChange?.({ name: '', type: ZONE_TYPE.POLYGON, minimum: '', price: '', data: null })}
          >
            {t('STORE_ADD_ZONE_ADD', 'Add a delivery zone')}
          </Button>
        </div>
      </div>
    )
  }

  const requiredLabel = t('REQUIRED', 'Required')
  const shown = (key) => (showErrors && problems?.[key] ? problems[key] : null)
  const amountError = t('STORE_ADD_ZONE_AMOUNT_INVALID', 'Enter an amount of 0 or more')
  const errors = {
    name: shown('zoneName') ? t('STORE_ADD_ZONE_NAME_REQUIRED', 'Enter a name') : undefined,
    type: shown('zoneType') ? t('STORE_ADD_ZONE_TYPE_REQUIRED', 'Choose a type of zone') : undefined,
    minimum: shown('zoneMinimum') ? amountError : undefined,
    price: shown('zonePrice') ? amountError : undefined,
    radius: shown('zoneRadius') ? t('ZONE_RADIUS_REQUIRED', 'Enter a radius greater than 0.') : undefined,
    geometry: shown('zoneGeometry') ? t('STORE_ADD_ZONE_GEOMETRY_REQUIRED', 'Draw the delivery area on the map') : undefined
  }

  const km = t('KM', 'km')
  const amountHint = isBlank(currency) ? undefined : t('STORE_ADD_ZONE_AMOUNT_IN', 'Amount in _currency_').split('_currency_').join(currency)
  const typeOptions = [
    { value: ZONE_TYPE.CIRCLE, label: t('CIRCLE', 'Circle') },
    { value: ZONE_TYPE.POLYGON, label: t('POLYGON', 'Polygon') },
    { value: ZONE_TYPE.EVERYWHERE, label: t('EVERYWHERE', 'Everywhere') },
    { value: STORE_CIRCLE, label: t('DISTANCE_FROM_STORE', 'Distance from store') }
  ]
  const kind = isStoreCircle ? STORE_CIRCLE : type

  // the text of the window of the map: «Radius 5 km», translated; nothing for a polygon
  const shape = zone.data
  const infoContentString = type === ZONE_TYPE.POLYGON
    ? ''
    : `<div style="white-space: nowrap"><span>${escapeHtml(t('RADIUS', 'Radius'))}</span> ${escapeHtml(shape?.radio || 0)} <span>${escapeHtml(km)}</span></div>`

  const handleChangeType = (next) => {
    if (next === kind || String(next) === String(kind)) return
    setClearState(true)
    if (next === STORE_CIRCLE) {
      edit({ type: ZONE_TYPE.CIRCLE, circle_center: 'business', data: { center: centerOf(location), radio: null } })
    } else {
      edit({ type: Number(next), data: null, ...(zone.circle_center != null ? { circle_center: undefined } : {}) })
    }
  }

  const changeRadius = (next) => edit({ data: { center: zone.data?.center ?? centerOf(location), radio: next } })

  // what the map reports (its shape, or null when it clears); the same shape again is not a change
  const handleMapData = (data) => {
    onZoneChange?.(prev => {
      const current = prev ?? zone
      return sameData(current.data, data) ? prev : { ...current, data }
    })
  }

  const handleClearShape = () => {
    setClearState(true)
    edit({ data: null })
  }

  const amount = (key, errorKey, label) => (
    <NumberField
      label={label}
      required
      requiredLabel={requiredLabel}
      error={errors[errorKey]}
      hint={amountHint}
      disabled={disabled}
      name={key}
      placeholder='0.00'
      format={DECIMALS}
      value={toNumber(zone[key])}
      onChange={next => edit({ [key]: next == null ? '' : String(next) })}
    />
  )

  return (
    <div className='odc-sadd-zone'>
      <div className='odc-sadd-zone-form'>
        <div className='odc-sadd-zone-head'>
          <span className='odc-sadd-zone-title'>{t('STORE_ADD_ZONE_TITLE', 'Delivery zone')}</span>
          <Button variant='ghost' size='sm' disabled={disabled} onClick={() => onZoneChange?.(null)}>
            {t('STORE_ADD_ZONE_REMOVE', 'Remove zone')}
          </Button>
        </div>
        <TextField
          label={t('NAME', 'Name')}
          required
          requiredLabel={requiredLabel}
          error={errors.name}
          disabled={disabled}
          name='zone_name'
          autoComplete='off'
          value={zone.name ?? ''}
          onChange={value => edit({ name: value })}
        />
        <Field label={t('TYPE', 'Type')} error={errors.type} disabled={disabled}>
          {/* the segmented control has no disabled of its own: a disabled fieldset disables its buttons */}
          <fieldset className='odc-sadd-zone-type' disabled={disabled}>
            <SegmentedControl
              label={t('TYPE', 'Type')}
              value={kind}
              onValueChange={handleChangeType}
              options={typeOptions}
            />
          </fieldset>
        </Field>
        <div className='odc-sadd-zone-row'>
          {amount('minimum', 'minimum', t('MINIMUN_PURCHASED', 'Minimum purchase'))}
          {amount('price', 'price', t('DELIVERY_FEE', 'Delivery fee'))}
        </div>
        {isStoreCircle && (
          <div className='odc-sadd-zone-row'>
            <NumberField
              label={`${t('DISTANCE_FROM_STORE', 'Distance from store')} (${km})`}
              required
              requiredLabel={requiredLabel}
              error={errors.radius}
              disabled={disabled}
              name='radius'
              min={0}
              format={DECIMALS}
              value={radius}
              onChange={changeRadius}
            />
          </div>
        )}
        {hasMap && (
          <div className='odc-sadd-zone-map-block'>
            <div className='odc-sadd-zone-map'>
              <MapFrame
                size='fill'
                label={t('DRIVERS_GROUPS_ZONE_MAP', 'Delivery zone map')}
                apiKey={apiKey}
                unavailable={sdk.status === 'error'}
                unavailableTitle={t('MAP_UNAVAILABLE', 'Map unavailable')}
                unavailableDescription={apiKey
                  ? t('STORE_ZONE_MAP_UNAVAILABLE', 'You can still save the other fields. Shapes can be drawn when the map loads.')
                  : t('REQUIRED_GOOGLE_MAP_API_KEY', 'Google Maps api key is required')}
              >
                {sdk.status === 'ready' && (
                  <div className='odc-sadd-zone-stage'>
                    {!isStoreCircle && !disabled && (
                      <Button onClick={handleClearShape}>
                        {t('DRIVERS_GROUPS_CLEAR_SHAPE', 'Clear shape')}
                      </Button>
                    )}
                    <BusinessZoneGoogleMaps
                      // a circle centered on the store is drawn again where the pin is, and at the radius typed
                      key={isStoreCircle ? `${sdk.generation}:${pin}:${mapRadius}` : sdk.generation}
                      // in BusinessZoneGoogleMaps the prop `disabled` means «editable» (it drives the shapes and the drawing tools)
                      disabled={!disabled}
                      apiKey={apiKey}
                      mapControls={googleMapsControls}
                      location={location || undefined}
                      clearState={clearState}
                      setClearState={setClearState}
                      type={isStoreCircle ? 5 : type}
                      data={isStoreCircle ? (mapRadius > 0 ? { distance: mapRadius, unit: 'km' } : null) : zone.data}
                      handleData={isStoreCircle ? ignoreShape : handleMapData}
                      fillStyle={fillStyle}
                      infoContentString={infoContentString}
                      greenFillStyle={greenFillStyle}
                    />
                  </div>
                )}
              </MapFrame>
            </div>
            {errors.geometry && !isStoreCircle && (
              <p className='odc-sadd-zone-error' role='alert'>
                <CircleAlert className='odc-icon odc-sadd-zone-error-icon' aria-hidden='true' />
                <span>{errors.geometry}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
