// redesign DG-B2a (decisión 3): what the zones overview map reads from a zone the API returns. Pure: no React, no Google.
//
// Zone types of the dashboard: 1 circle (`data: { center: { lat, lng }, radio: km }`), 2 polygon (`data: [{ lat, lng }]`),
// 4 everywhere (no shape). A circle with `circle_center: 'business'` is one circle around each store (its `data.center` is only a
// placeholder). Types 3 and 5 are not offered by the editor any more: they are ignored everywhere.

export const DEFAULT_MAP_CENTER = { lat: 40.7747, lng: -73.9654 } // where BusinessZoneGoogleMaps has always opened
export const DEFAULT_MAP_ZOOM = 8

const METERS_PER_KM = 1000

const KINDS = { 1: 'circle', 2: 'polygon', 4: 'everywhere' }
const LABELS = {
  circle: ['CIRCLE', 'Circle'],
  polygon: ['POLYGON', 'Polygon'],
  everywhere: ['EVERYWHERE', 'Everywhere']
}

const toNumber = value => (value === null || value === undefined || value === '' ? NaN : Number(value))

const point = value => {
  const lat = toNumber(value?.lat)
  const lng = toNumber(value?.lng)
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null
}

export const zoneKind = (zone) => KINDS[Number(zone?.type)] ?? null

// A circle that follows each store (`circle_center: 'business'`) is drawn around every store the zone is linked to.
export const isStoreCentered = (zone) => zoneKind(zone) === 'circle' && zone?.circle_center === 'business'

// A zone that charges by distance (`distance_pricing` with tiers). The list only says so when the API gave the field with it.
export const hasDistancePricing = (zone) => Array.isArray(zone?.distance_pricing?.tiers) && zone.distance_pricing.tiers.length > 0

export const zoneTypeLabel = (zone, t) => {
  if (isStoreCentered(zone)) return t('ZONE_TYPE_CIRCLE_PER_STORE', 'Circle · centered on each store')
  const label = LABELS[zoneKind(zone)]
  return label ? t(label[0], label[1]) : ''
}

export const visibleZones = (zones) => (Array.isArray(zones) ? zones.filter(zone => Number(zone?.type) !== 3) : [])

/**
 * What the map draws, in the order of the zones. Each shape: `key`, `zoneId`, `kind` (`circle`, `polygon`, `distance`),
 * `enabled` (false only when the zone says `enabled: false`) and its geometry: `center` + `radius` (meters) for circles,
 * `path` for polygons. A distance shape also carries the `businessId` it surrounds. A zone whose shape is incomplete
 * draws nothing: the map never throws on data it cannot read.
 */
export const zoneShapes = (zones, businesses) => {
  const stores = (Array.isArray(businesses) ? businesses : [])
    .map(business => ({ id: business?.id, center: point(business?.location) }))
    .filter(store => store.center)
  const shapes = []
  for (const zone of visibleZones(zones)) {
    const base = { zoneId: zone.id, enabled: zone.enabled !== false }
    const kind = zoneKind(zone)
    if (kind === 'circle' && isStoreCentered(zone)) {
      // one circle around each store
      const radio = toNumber(zone.data?.radio)
      if (!(Number.isFinite(radio) && radio > 0)) continue
      for (const store of stores) {
        shapes.push({
          key: `${zone.id}:distance:${store.id}`,
          ...base,
          kind: 'distance',
          businessId: store.id,
          center: store.center,
          radius: radio * METERS_PER_KM
        })
      }
    } else if (kind === 'circle') {
      const center = point(zone.data?.center)
      const radio = toNumber(zone.data?.radio)
      if (center && Number.isFinite(radio) && radio > 0) {
        shapes.push({ key: `${zone.id}:circle`, ...base, kind, center, radius: radio * METERS_PER_KM })
      }
    } else if (kind === 'polygon') {
      const path = (Array.isArray(zone.data) ? zone.data : []).map(point).filter(Boolean)
      if (path.length >= 3) shapes.push({ key: `${zone.id}:polygon`, ...base, kind, path })
    }
  }
  return shapes
}

// Where the map opens when nothing is drawable: the first store with a location (at its own zoom), or the default place.
export const mapFallback = (businesses) => {
  for (const business of Array.isArray(businesses) ? businesses : []) {
    const center = point(business?.location)
    if (!center) continue
    const zoom = toNumber(business.location.zoom)
    return { center, zoom: Number.isFinite(zoom) ? zoom : DEFAULT_MAP_ZOOM }
  }
  return { center: DEFAULT_MAP_CENTER, zoom: DEFAULT_MAP_ZOOM }
}
