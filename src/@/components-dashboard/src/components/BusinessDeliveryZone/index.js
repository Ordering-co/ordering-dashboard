import React, { useState, useEffect, useRef } from 'react'
import PropTypes from 'prop-types'
import { isOwnZone } from '../../utils/deliveryZones'
import { useSession } from '../../contexts/SessionContext'
import { useApi } from '../../contexts/ApiContext'
import { useToast, ToastType } from '../../contexts/ToastContext'
import { useLanguage } from '../../contexts/LanguageContext'

// What the editor reads of a saved zone besides the list's own fields. `business`/`businesses` are listed because the API stops adding
// them as soon as `params` is not empty.
const DETAIL_PARAMS = 'business,businesses,distance_pricing,circle_center,price_percentage_of,link'
// The API leaves these out of a zone while they are null, so a zone that has been read for them has them as null when they are absent.
const OPTIONAL_ZONE_KEYS = ['distance_pricing', 'circle_center', 'price_percentage_of']
// The values of a store's link to a shared zone (`zone.link`); null inherits the zone's own value.
const LINK_KEYS = ['price', 'minimum', 'price_percentage', 'recipient', 'enabled', 'snooze_until', 'distance_pricing', 'price_percentage_of']
const LINK_NUMBER_KEYS = ['price', 'minimum', 'price_percentage']

const hasKey = (object, key) => Object.prototype.hasOwnProperty.call(object, key)

// a value of the form as the link holds it: an empty text is null (inherit), a number typed in an input is a number
const toLinkValue = (key, value) => {
  if (value === '') return null
  if (LINK_NUMBER_KEYS.includes(key) && typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value)
  return value
}

export const BusinessDeliveryZone = (props) => {
  const {
    business,
    zone,
    UIComponent,
    handleSuccessUpdate
  } = props

  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [, { showToast }] = useToast()
  const [, t] = useLanguage()

  // `loading`: the zone is being read for the editor (see the effect below); `detailError`: why that failed (the zone is then the one given)
  const [zoneState, setZoneState] = useState({ zone, loading: zone?.id != null && business?.id != null, detailError: null })
  // what the last read (and the saves after it) added to the zone with this id, to give it back when the same zone arrives again
  const detailRef = useRef({ id: null, extra: null })
  const [formState, setFormState] = useState({ loading: false, changes: {}, error: null })
  const [kmlData, setKmlData] = useState(null)

  /**
   * Clean formState
   */
  const cleanFormState = () => setFormState({ loading: false, changes: {}, error: null })

  /**
   * Method to update the business delivery zone from API
   * redesign stores 2.F: `handleUpdateBusinessDeliveryZone({ snooze_until }, { keepPendingChanges: true })`
   * saves only the given keys and leaves the other pending edits of the form (and `error`) alone. Without the option it
   * sends every pending change, as before.
   * @param {Object} partialChanges changes to send, only read with `options.keepPendingChanges`
   * @param {Object} options { keepPendingChanges }
   * @returns {Promise<{ ok: true } | { ok: false, error }>}
   */
  const handleUpdateBusinessDeliveryZone = async (partialChanges, options) => {
    const keepPending = !!options?.keepPendingChanges &&
      !!partialChanges && Object.getPrototypeOf(partialChanges) === Object.prototype
    const finishKeepingPending = (sentKeys) => setFormState(prev => {
      const sentPending = sentKeys.some(key => key in prev.changes)
      return {
        ...prev,
        loading: false,
        changes: sentPending
          ? Object.fromEntries(Object.entries(prev.changes).filter(([key]) => !sentKeys.includes(key)))
          : prev.changes
      }
    })
    try {
      const currentChanges = { ...(keepPending ? partialChanges : formState.changes) }
      if (currentChanges.data) {
        currentChanges.data = JSON.stringify(currentChanges.data)
      }
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      if (keepPending) {
        setFormState(prev => ({ ...prev, loading: true }))
      } else {
        // G3-20: a new request starts without the error of the last one
        setFormState(prev => ({ ...prev, loading: true, error: null }))
      }
      const requestOptions = {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(currentChanges)
      }
      const response = await fetch(`${ordering.root}/business/${business?.id}/deliveryzones/${zone.id}`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        if (keepPending) {
          finishKeepingPending(Object.keys(partialChanges))
        } else {
          setFormState(prev => ({ ...prev, loading: false, changes: {} }))
        }
        // The answer may leave out the columns of the distance pricing while they are null (and a shared zone's answer holds the
        // effective values of this store, never `circle_center`): what the request set (or a change of type reset) is null then.
        const result = content.result && typeof content.result === 'object' ? content.result : {}
        const savedZone = zoneState.zone || zone
        const own = isOwnZone(savedZone)
        const sent = Object.keys(currentChanges)
        const optionalKeys = own ? OPTIONAL_ZONE_KEYS : OPTIONAL_ZONE_KEYS.filter(key => key !== 'circle_center')
        const optionalPatch = {}
        optionalKeys.forEach(key => {
          if (hasKey(result, key)) optionalPatch[key] = result[key]
          else if (sent.includes(key) || (own && sent.includes('type'))) optionalPatch[key] = null
        })
        // a copy of the editor's zone taken before the list zone is updated below: without a detail read the editor's zone IS that object
        const editorZone = { ...savedZone }
        const zones = business.zones.filter(_zone => {
          if (_zone?.id === zone.id) {
            Object.assign(zone, content.result, optionalPatch)
          }
          return true
        })
        const _business = { ...business, zones }
        // the zone of the editor: an own zone is what the answer says; a shared zone keeps the zone's own values (the answer holds the
        // store's effective ones) and its `link` takes what this store set
        const linkChanges = {}
        if (!own) {
          LINK_KEYS.filter(key => sent.includes(key)).forEach(key => { linkChanges[key] = toLinkValue(key, currentChanges[key]) })
        }
        const applySaved = (current) => (own
          ? { ...current, ...result, ...optionalPatch }
          : { ...current, link: { ...(current?.link || {}), ...linkChanges } })
        if (detailRef.current.id === zone.id) detailRef.current.extra = applySaved(detailRef.current.extra)
        setZoneState(prev => ({ ...prev, zone: applySaved(!prev.zone || prev.zone === zone ? editorZone : prev.zone) }))
        handleSuccessUpdate && handleSuccessUpdate(_business)
        showToast(ToastType.Success, t('DELIVERYZONE_SAVED', 'Delivery zone saved'))
        return { ok: true }
      } else {
        if (keepPending) {
          setFormState(prev => ({ ...prev, loading: false }))
        } else {
          setFormState(prev => ({ ...prev, loading: false, error: content.result }))
        }
        return { ok: false, error: content.result }
      }
    } catch (err) {
      if (keepPending) {
        setFormState(prev => ({ ...prev, loading: false }))
      } else {
        setFormState(prev => ({ ...prev, loading: false, error: [err.message] }))
      }
      return { ok: false, error: err.message }
    }
  }

  /**
   * Method to add new business delivery zone from API
   * redesign stores 5.8: answers `{ ok: true }` or `{ ok: false, error }`, like the update does. The request, the
   * body, the toasts, `handleSuccessUpdate` and `props.onClose()` are as they were.
   * @returns {Promise<{ ok: true } | { ok: false, error }>}
   */
  const handleAddBusinessDeliveryZone = async () => {
    try {
      let currentChanges = { ...formState.changes }
      currentChanges = {
        ...currentChanges,
        data: JSON.stringify(formState.changes.data),
        type: formState.changes?.type || 2,
        enabled: true,
        schedule: JSON.stringify([
          { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] },
          { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] },
          { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] },
          { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] },
          { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] },
          { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] },
          { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }
        ])
      }
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setFormState(prev => ({ ...prev, loading: true, error: null })) // G3-20
      const requestOptions = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(currentChanges)
      }
      const response = await fetch(`${ordering.root}/business/${business?.id}/deliveryzones`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        setFormState(prev => ({ ...prev, changes: {}, loading: false }))
        const zones = [
          ...business.zones,
          content.result
        ]
        const _business = { ...business, zones }
        handleSuccessUpdate && handleSuccessUpdate(_business)
        showToast(ToastType.Success, t('DELIVERYZONE_ADDED', 'Delivery zone added'))
        props.onClose && props.onClose()
        return { ok: true }
      } else {
        setFormState(prev => ({ ...prev, loading: false, error: content.result }))
        return { ok: false, error: content.result }
      }
    } catch (err) {
      setFormState(prev => ({ ...prev, error: err.message, loading: false }))
      return { ok: false, error: err.message }
    }
  }

  /**
   * Method to delete the business delivery zone
   * redesign stores 5.8: answers `{ ok: true }` or `{ ok: false, error }` (the confirmation dialog stays open and says
   * why). The request, the toasts, `handleSuccessUpdate` and `props.onClose()` are as they were.
   * @returns {Promise<{ ok: true } | { ok: false, error }>}
   */
  const handleDeleteBusinessDeliveryZone = async () => {
    try {
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setFormState(prev => ({ ...prev, loading: true, error: null })) // G3-20
      const requestOptions = {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const response = await fetch(`${ordering.root}/business/${business?.id}/deliveryzones/${zone.id}`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        const zones = business.zones.filter(_zone => _zone?.id !== zone.id)
        setFormState(prev => ({ ...prev, loading: false }))
        const _business = { ...business, zones }
        handleSuccessUpdate && handleSuccessUpdate(_business)
        showToast(ToastType.Success, t('DELIVERYZONE_DELETED', 'Business delivery zone deleted'))
        props.onClose && props.onClose()
        return { ok: true }
      } else {
        // review R5.8-01: the caller (the delete confirmation) says why; the form's own error is not set, or it says it twice
        setFormState(prev => ({ ...prev, loading: false }))
        return { ok: false, error: content.result }
      }
    } catch (err) {
      setFormState(prev => ({ ...prev, loading: false }))
      return { ok: false, error: err.message }
    }
  }

  /**
   * Method to change the business dleivey zone name, price, minimum
   * @param {EventTarget} e Related HTML event
   */
  const handleChangeInput = (e) => {
    // G3-20: functional updates (an edit never overwrites another one made in the same tick) that also clear `error`, so the
    // notice of the last request does not reopen while the user types. The event is read now: the updater may run later.
    const { name, value } = e.target
    setFormState(prev => ({
      ...prev,
      error: null,
      changes: {
        ...prev.changes,
        [name]: value
      }
    }))
  }

  /**
   * Method to change the form state
   * @param {Object} updatedChange changes to update
   */
  const handleChangeFormState = (updatedChange) => {
    // G3-20: functional update that also clears `error` (see handleChangeInput)
    setFormState(prev => ({
      ...prev,
      error: null,
      changes: {
        ...prev.changes,
        ...updatedChange
      }
    }))
  }

  /**
   * Method to change a value of this store's link to a shared zone (price, minimum, price_percentage, recipient, enabled, snooze_until,
   * distance_pricing, price_percentage_of). On a shared zone the update writes the link: `null` means the store INHERITS the zone's own
   * value (the zone's values are the keys of `zoneState.zone`, this store's own ones `zoneState.zone.link`). For `distance_pricing`,
   * `{ included_km: 0, tiers: [] }` (NO_SURCHARGE) means no surcharge for this store. It puts `{ [key]: value }` in the changes, as
   * handleChangeFormState does.
   * @param {string} key one of the link's values
   * @param {*} value the store's own value, or null to inherit
   */
  const handleChangeLinkValue = (key, value) => handleChangeFormState({ [key]: value })

  const handleUploadKmlFiles = (files) => {
    if (files.length === 1) {
      const reader = new window.FileReader()
      reader.readAsText(files[0])
      reader.onload = () => {
        extractGoogleCoords(reader.result)
      }
    }
  }

  const extractGoogleCoords = (plainText) => {
    try {
      setFormState(prevState => ({ ...prevState, error: null }))
      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(plainText, 'text/xml')
      const googlePolygons = []
      let placeMarkName = ''

      if (xmlDoc.documentElement.nodeName === 'kml') {
        placeMarkName = xmlDoc.getElementsByTagName('name')[0].childNodes[0].nodeValue.trim()
        for (const item of xmlDoc.getElementsByTagName('Placemark')) {
          const polygons = item.getElementsByTagName('Polygon')
          for (const polygon of polygons) {
            let coords = polygon.getElementsByTagName('coordinates')[0].childNodes[0].nodeValue.trim()
            coords = coords.replace(/\n/g, ' ').replace(/\s+/g, ' ')
            const points = coords.split(' ')
            const googlePolygonsPaths = []
            for (const point of points) {
              const coord = point.split(',')
              googlePolygonsPaths.push({ lat: +coord[1], lng: +coord[0] })
            }
            googlePolygons.push(googlePolygonsPaths)
          }
        }
      } else {
        setFormState(prevState => ({ ...prevState, error: t('INVALID_KML_FILE', 'Invalid KML file') }))
      }
      if (googlePolygons.length === 0) {
        setFormState(prevState => ({ ...prevState, error: t('NO_POLYGONS_FOUND', 'No polygons found in KML file') }))
        return
      }

      const MAX_POINTS = 1000
      const simplifiedPolygons = googlePolygons.map(polygon => simplifyPolygon(polygon, MAX_POINTS))

      if (simplifiedPolygons.length === 1) {
        setFormState(prevState => {
          return {
            ...prevState,
            changes: {
              ...prevState.changes,
              type: 2,
              name: placeMarkName,
              data: simplifiedPolygons[0]
            }
          }
        })
        setKmlData(simplifiedPolygons[0])
      } else {
        setFormState(prevState => ({ ...prevState, error: t('INVALID_KML_FILE', 'Invalid KML file') }))
      }
    } catch (error) {
      setFormState(prevState => ({ ...prevState, error: t('INVALID_KML_FILE', 'Invalid KML file') }))
    }
  }

  const simplifyPolygon = (polygon, maxPoints) => {
    const totalPoints = polygon.length
    if (totalPoints <= maxPoints) {
      return polygon
    }

    const interval = Math.floor(totalPoints / maxPoints)
    return polygon.filter((point, index) => index % interval === 0)
  }

  useEffect(() => {
    cleanFormState()
    // the same zone arriving again (the list was read again) keeps what the editor read of it
    const kept = zone?.id != null && detailRef.current.id === zone.id ? detailRef.current.extra : null
    setZoneState({
      zone: kept ? { ...zone, ...kept } : zone,
      loading: !kept && zone?.id != null && business?.id != null,
      detailError: null
    })
  }, [zone])

  /**
   * A saved zone is read again for the editor: the list does not bring `distance_pricing`, `circle_center`, `price_percentage_of` nor this
   * store's `link`. The answer is merged into the zone given; a failed read leaves the zone as it was given (with `detailError`), the form
   * works without it. An answer for a zone that is not the open one any more is ignored.
   */
  useEffect(() => {
    const zoneId = zone?.id
    const businessId = business?.id
    if (zoneId == null || businessId == null) return
    let stale = false
    const fail = (error) => {
      if (stale) return
      setZoneState(prev => ({ ...prev, loading: false, detailError: error }))
    }
    const readZone = async () => {
      try {
        const response = await fetch(`${ordering.root}/business/${businessId}/deliveryzones/${zoneId}?params=${DETAIL_PARAMS}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          }
        })
        const content = await response.json()
        if (stale) return
        if (content.error || !content.result || typeof content.result !== 'object') {
          fail(content.result || [t('UNKNOWN_ERROR', 'Unknown error')])
          return
        }
        const extra = { ...content.result }
        OPTIONAL_ZONE_KEYS.forEach(key => { if (!hasKey(extra, key)) extra[key] = null })
        if (!hasKey(extra, 'link')) extra.link = null
        detailRef.current = { id: zoneId, extra }
        setZoneState(prev => ({ ...prev, zone: { ...(prev.zone || zone), ...extra }, loading: false, detailError: null }))
      } catch (err) {
        fail(err.message)
      }
    }
    readZone()
    return () => { stale = true }
  }, [zone?.id, business?.id])

  return (
    <>
      {
        UIComponent && (
          <UIComponent
            {...props}
            zoneState={zoneState}
            formState={formState}
            kmlData={kmlData}
            handleChangeInput={handleChangeInput}
            handleChangeFormState={handleChangeFormState}
            handleChangeLinkValue={handleChangeLinkValue}
            handleDiscardChanges={cleanFormState}
            handleDeleteBusinessDeliveryZone={handleDeleteBusinessDeliveryZone}
            handleUpdateBusinessDeliveryZone={handleUpdateBusinessDeliveryZone}
            handleAddBusinessDeliveryZone={handleAddBusinessDeliveryZone}
            handleUploadKmlFiles={handleUploadKmlFiles}
          />
        )
      }
    </>
  )
}

BusinessDeliveryZone.propTypes = {
  /**
   * UI Component, this must be containt all graphic elements and use parent props
   */
  UIComponent: PropTypes.elementType,
  /**
  * Business, this must be contains an object with all business info
  */
  business: PropTypes.object
}
