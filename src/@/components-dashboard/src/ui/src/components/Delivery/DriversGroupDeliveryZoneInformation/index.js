import React, { useState, useEffect, useMemo, useRef } from 'react'
import {
  useConfig, useLanguage, useUtils, ExamineClick, BusinessZoneGoogleMaps as DriverGroupZoneGoogleMaps
} from '../../../../../index'
import { RecipientSelect } from '../../Shared'
import { AlertDialog, MapFrame, NumberField, Button as ProductButton, SelectField, Switch, TextField } from '../../Shared/Product'
import { DECIMALS, hasOwn, toNumber } from '../../Stores/BusinessDeliveryZoneInformation/zoneForm'
import { useGoogleMapsSdk } from '../../../hooks/useGoogleMapsSdk'
import { variables } from '~/brand/ordering.tokens.generated'
import { useForm } from 'react-hook-form'
import './drivers-group-zone-information.css'

// The Google API takes color strings, not CSS: the shapes read their colors from the tokens when the form mounts (action blue for the
// zone being edited, green for the other zones), so a tenant action color is followed. The released value is used only when a token reads empty.
const FALLBACK = {
  '--od-action': variables.light['--od-action'],
  '--od-blue-800': variables.root['--od-blue-800'],
  '--od-green-700': variables.root['--od-green-700']
}
const readToken = (name) => {
  const value = typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || FALLBACK[name]
}

// where the map opens when no store of the group has a location, and so where a circle with nowhere else to go is centered
const DEFAULT_CENTER = { lat: 40.77473399999999, lng: -73.9653844 }
// how long typing a radius waits before the circle on the map is drawn again
const MAP_REFRESH_MS = 400

// the point of a store's location (the location also carries its zoom); the API may answer the numbers as text
const pointOf = (location) => {
  const lat = toNumber(location?.lat)
  const lng = toNumber(location?.lng)
  return lat != null && lng != null ? { lat, lng } : null
}

// the map draws a circle centered on each store from this (a distance in km); a circle that reports itself would be a change nobody made
const ignoreShape = () => {}

export const DriverGroupDeliveryZoneInformation = (props) => {
  const {
    drivergroup,
    zone,
    driverGroupsZones,
    formState,
    handleChangeInput,
    handleChangeFormState,
    handleUpdateDriverGroupDeliveryZone,
    handleAddDriverGroupDeliveryZone,
    handleUploadKmlFiles,
    kmlData,
    onDirtyChange
  } = props

  const [, t] = useLanguage()
  const { handleSubmit, register, errors } = useForm()
  const [{ parseNumber }] = useUtils()
  const [configState] = useConfig()
  // the stores of the group that have a location: where a circle centered on each store is drawn
  const storeLocations = useMemo(() => (drivergroup?.business ?? []).map(business => pointOf(business?.location)).filter(Boolean), [drivergroup?.business])
  const firstStore = storeLocations[0] ?? null

  const [clearState, setClearState] = useState(false)
  const [infoContentString, setInfoContentString] = useState('')
  const [zoneType, setZoneType] = useState(zone?.type || 2)
  const [zoneData, setZoneData] = useState(zone?.data)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [isShowMap, setIsShowMap] = useState(false)
  const [radiusError, setRadiusError] = useState(false)
  // a new value for the map to draw again from (a radius typed, the center switched)
  const [mapVersion, setMapVersion] = useState(0)
  const kmlRef = useRef(null)
  const refreshTimer = useRef(null)
  useEffect(() => () => clearTimeout(refreshTimer.current), [])

  const changes = formState?.changes || {}
  const type = Number(changes.type || zoneType)
  const circleCenter = hasOwn(changes, 'circle_center') ? changes.circle_center : (zone?.circle_center ?? null)
  const isStoreCircle = type === 1 && circleCenter === 'business'
  const shape = changes.data || zoneData
  const radius = toNumber(shape?.radio)

  // redesign DG-B2b (M-DG27 | decisión 6): the Google SDK is loaded by the shared hook and only types 1 and 2 draw on a map.
  const mapApiKey = configState?.configs?.google_maps_api_key?.value
  const needsMap = type !== 4
  const sdk = useGoogleMapsSdk(needsMap ? mapApiKey : undefined)

  // redesign DG-B2b: `onDirtyChange(bool)` tells the owner of the panel whether this form has unsaved changes.
  const isDirty = Object.keys(formState?.changes || {}).length > 0
  const onDirtyChangeRef = useRef(onDirtyChange)
  onDirtyChangeRef.current = onDirtyChange
  useEffect(() => { onDirtyChangeRef.current?.(isDirty) }, [isDirty])
  useEffect(() => () => { onDirtyChangeRef.current?.(false) }, [])

  const typeOptions = [
    { value: 1, label: t('CIRCLE', 'Circle') },
    { value: 2, label: t('POLYGON', 'Polygon') },
    { value: 4, label: t('EVERYWHERE', 'Everywhere') }
  ]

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
    defaultPosition: { ...DEFAULT_CENTER }
  }

  const fillStyle = {
    fillColor: readToken('--od-action'),
    strokeColor: readToken('--od-blue-800'),
    fillOpacity: 0.2,
    strokeWeight: 2,
    editable: true
  }

  const greenFillStyle = {
    fillColor: readToken('--od-green-700'),
    fillOpacity: 0.3,
    strokeColor: readToken('--od-green-700'),
    strokeOpacity: 0.8,
    strokeWeight: 2
  }

  const refreshMap = (later = false) => {
    clearTimeout(refreshTimer.current)
    if (later) refreshTimer.current = setTimeout(() => setMapVersion(version => version + 1), MAP_REFRESH_MS)
    else setMapVersion(version => version + 1)
  }

  const handleChangeType = (nextType) => {
    if (nextType === type) return
    setRadiusError(false)
    // a circle that follows each store only exists as a circle
    handleChangeFormState(circleCenter != null ? { type: nextType, circle_center: null } : { type: nextType })
    setClearState(true)
    setZoneType(nextType)
  }

  const handleZoneData = (data) => {
    setZoneData(data)
    handleChangeFormState({ data })
  }

  const setCircle = (data, extra = {}) => {
    setZoneData(data)
    handleChangeFormState({ data, ...extra })
  }

  // «Center on each store»: the circle keeps its radius. The API needs a center in the data of any circle: a circle around each store
  // takes the first store's location (the API matches from each linked store, so it is only a placeholder), a fixed one keeps the one it has.
  const toggleStoreCircle = (on) => {
    setRadiusError(false)
    if (!on && radius == null) {
      // no radius to keep: the circle has to be drawn on the map
      setCircle(null, { circle_center: 'fixed' })
    } else {
      const center = on ? (firstStore ?? shape?.center ?? DEFAULT_CENTER) : (shape?.center ?? firstStore ?? DEFAULT_CENTER)
      setCircle({ center, radio: radius }, { circle_center: on ? 'business' : 'fixed' })
    }
    refreshMap()
  }

  const changeRadius = (next) => {
    setRadiusError(false)
    setCircle({ center: shape?.center ?? firstStore ?? DEFAULT_CENTER, radio: next })
    refreshMap(true)
  }

  const onSubmit = () => {
    // redesign DG-B2b (M-DG39): the map only reports `data` when the user draws or moves the shape, so saving a zone for its name,
    // minimum, fee or recipient has no `changes.data`. An existing zone whose type did not change keeps the shape it was saved with.
    // `changes.data` present but empty means the user cleared the shape: that still has to be drawn again.
    const clearedOrRedrawn = Object.prototype.hasOwnProperty.call(changes, 'data')
    const sameType = changes.type == null || Number(changes.type) === Number(zone?.type)
    const keepsSavedShape = !!zone?.data && !clearedOrRedrawn && sameType
    // a circle around each store needs its radius, typed
    if (isStoreCircle && !(radius > 0)) {
      setRadiusError(true)
      return
    }
    if (changes.data || type === 4 || isStoreCircle || keepsSavedShape) {
      if (!zone) handleAddDriverGroupDeliveryZone()
      else handleUpdateDriverGroupDeliveryZone()
    } else {
      setAlertState({
        open: true,
        content: t('DRIVERS_GROUPS_ZONE_SHAPE_REQUIRED', 'Draw a polygon or a circle on the map.')
      })
    }
  }

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  useEffect(() => {
    if (clearState) {
      handleZoneData(null)
    }
  }, [clearState])

  useEffect(() => {
    if (zoneType === 2 || zoneType === 4) return
    let content = '<div class="dgz-radius">' + '<span>Radius: </span>'
    content += parseNumber(zoneData?.radio)
    content += '<span>km</span></div>'
    setInfoContentString(content)
  }, [zoneData, zoneType])

  useEffect(() => {
    setClearState(false)
    setZoneType(zone?.type || 2)
    setZoneData(zone?.data)
    setRadiusError(false)
    setIsShowMap(false)
    // The map remounts 100ms after the zone changes; clear the timer if the panel closes first, or it sets state after unmount
    const showMapTimer = setTimeout(() => {
      setIsShowMap(true)
    }, 100)
    return () => clearTimeout(showMapTimer)
  }, [zone?.id])

  useEffect(() => {
    if (Object?.keys(errors)?.length > 0) {
      setAlertState({
        open: true,
        content: Object?.values(errors)?.map((error) => error?.message)
      })
    }
  }, [errors])

  useEffect(() => {
    if (formState?.error) {
      setAlertState({
        open: true,
        content: formState?.error
      })
    }
  }, [formState])

  return (
    <>
      {/* noValidate: react-hook-form validates. The radius is a decimal and the number input behind it steps by 1, so the browser would block the
            submit of a radius like 3.2 without a word */}
      <form className='dgz-form' onSubmit={handleSubmit(onSubmit)} autoComplete='off' noValidate>
        <div className='dgz-row'>
          <div className='dgz-control'>
            <TextField
              label={t('NAME', 'Name')}
              placeholder={t('NAME', 'Name')}
              id='drivers-group-zone-name'
              name='name'
              value={formState?.changes?.name ?? zone?.name ?? ''}
              onChange={(_, event) => handleChangeInput(event)}
              ref={register({
                required: t('NAME_REQUIRED', 'The name is required.')
              })}
            />
          </div>
          <div className='dgz-control'>
            {/* the Product select, the same style as the recipient's below (it was the legacy FirstSelect) */}
            <SelectField
              label={t('TYPE', 'Type')}
              name='type'
              options={typeOptions}
              value={type}
              onValueChange={next => handleChangeType(Number(next))}
            />
          </div>
        </div>
        <div className='dgz-row'>
          <div className='dgz-control'>
            <TextField
              label={t('MINIMUN_PURCHASED', 'Minimum purchase')}
              placeholder='$0.00'
              id='drivers-group-zone-minimum'
              name='minimum'
              value={formState?.changes?.minimum ?? zone?.minimum ?? ''}
              onChange={(_, event) => handleChangeInput(event)}
              ref={register({
                required: t('MINIMUN_PURCHASED_REQUIRED', 'The minimum purchase is required.')
              })}
            />
          </div>
          <div className='dgz-control'>
            <TextField
              label={t('DELIVERY_FEE', 'Delivery fee')}
              placeholder='$0.00'
              id='drivers-group-zone-price'
              name='price'
              value={formState?.changes?.price ?? zone?.price ?? ''}
              onChange={(_, event) => handleChangeInput(event)}
              ref={register({
                required: t('DELIVERY_PRICE_REQUIRED', 'The delivery price is required.')
              })}
            />
          </div>
        </div>
        <div className='dgz-row'>
          <div className='dgz-control'>
            <RecipientSelect
              value={formState.changes?.recipient ?? zone?.recipient ?? 'business'}
              onChange={(val) => handleChangeFormState({ recipient: val })}
            />
          </div>
        </div>
        {type === 1 && (
          <div className='dgz-circle'>
            <div className='dgz-switch'>
              <Switch checked={isStoreCircle} onCheckedChange={toggleStoreCircle}>
                <span className='dgz-switch-title'>{t('ZONE_EDITOR_CENTER_ON_STORES', 'Center on each store')}</span>
              </Switch>
              <p className='dgz-note'>
                {isStoreCircle
                  ? t('DRIVERS_GROUPS_ZONE_CENTER_ON_STORES_ON', 'The circle is drawn around every store of this group.')
                  : t('ZONE_EDITOR_CENTER_ON_STORES_OFF', 'Off: the center is a fixed point you move on the map.')}
              </p>
            </div>
            {isStoreCircle && (
              <NumberField
                label={`${t('RADIUS', 'Radius')} (${t('KM', 'km')})`}
                name='radius'
                min={0}
                format={DECIMALS}
                error={radiusError ? t('ZONE_RADIUS_REQUIRED', 'Enter a radius greater than 0.') : undefined}
                value={radius}
                onChange={changeRadius}
              />
            )}
          </div>
        )}
        {needsMap && (
          // redesign DG-B2b (M-DG27 | decisión 6): the map lives in P/MapFrame. No key, or an SDK that fails to load, gives the frame's
          // notice (the other fields still save); the map and its Clear button exist only once the SDK is ready.
          <div className='dgz-map'>
            <MapFrame
              size='fill'
              label={t('DRIVERS_GROUPS_ZONE_MAP', 'Delivery zone map')}
              apiKey={mapApiKey}
              unavailable={sdk.status === 'error'}
              unavailableTitle={t('MAP_UNAVAILABLE', 'Map unavailable')}
              unavailableDescription={mapApiKey
                ? t('DRIVERS_GROUPS_MAP_UNAVAILABLE_ZONE', 'You can still save the other fields. Shapes can be drawn when the map loads.')
                : t('REQUIRED_GOOGLE_MAP_API_KEY', 'Google Maps api key is required')}
            >
              {sdk.status === 'ready' && isShowMap && (
                <div className='dgz-stage'>
                  {!isStoreCircle && (
                    <ProductButton onClick={() => setClearState(true)}>
                      {t('DRIVERS_GROUPS_CLEAR_SHAPE', 'Clear shape')}
                    </ProductButton>
                  )}
                  {/* a circle around each store is what the map calls a distance (km) drawn around every store with a location */}
                  <DriverGroupZoneGoogleMaps
                    key={`${zone?.id ?? 'new'}:${sdk.generation}:${mapVersion}`}
                    apiKey={mapApiKey}
                    mapControls={googleMapsControls}
                    location={firstStore ?? undefined}
                    storeLocations={storeLocations}
                    clearState={clearState}
                    setClearState={setClearState}
                    type={isStoreCircle ? 5 : type}
                    data={isStoreCircle ? (radius > 0 && storeLocations.length ? { distance: radius, unit: 'km' } : null) : shape}
                    handleData={isStoreCircle ? ignoreShape : handleZoneData}
                    fillStyle={fillStyle}
                    infoContentString={infoContentString}
                    greenFillStyle={greenFillStyle}
                    isAddMode={!zone}
                    businessZones={driverGroupsZones}
                    kmlData={kmlData}
                    isDriverGroup
                  />
                </div>
              )}
            </MapFrame>
          </div>
        )}
        {!zone && (
          <div className='dgz-kml'>
            <ProductButton
              type='button'
              onClick={() => kmlRef.current.click()}
            >
              <ExamineClick
                onFiles={files => handleUploadKmlFiles(files)}
                childRef={e => { kmlRef.current = e }}
                accept='.kml,.kmz'
              >
                <span>{t('UPLOAD_KML', 'Upload KML')}</span>
              </ExamineClick>
            </ProductButton>
          </div>
        )}

        <ProductButton
          className='dgz-submit'
          variant='primary'
          type='submit'
          disabled={formState?.loading || Object?.keys(changes)?.length === 0}
        >
          {
            !zone ? t('ADD', 'Add') : t('SAVE', 'Save')
          }
        </ProductButton>
      </form>
      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState?.content}
        confirmLabel={t('ACCEPT', 'Accept')}
        closeLabel={t('CLOSE', 'Close')}
        open={alertState?.open}
        onClose={() => closeAlert()}
      />
    </>
  )
}
