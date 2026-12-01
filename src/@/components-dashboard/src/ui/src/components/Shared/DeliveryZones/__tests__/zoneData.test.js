import { describe, expect, it } from 'vitest'

import {
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  hasDistancePricing,
  isStoreCentered,
  mapFallback,
  visibleZones,
  zoneKind,
  zoneShapes,
  zoneTypeLabel
} from '../zoneData'

// redesign DG-B2a (decisión 3): what the zones overview map reads from a zone the API returns. Pure: no Google, no React.
const circle = { id: 1, name: 'Downtown', type: 1, enabled: true, data: { center: { lat: 40.7, lng: -74 }, radio: 2 } }
const polygon = {
  id: 2,
  name: 'Uptown',
  type: 2,
  enabled: true,
  data: [{ lat: 40.8, lng: -73.9 }, { lat: 40.8, lng: -73.8 }, { lat: 40.9, lng: -73.85 }]
}
const unused = { id: 3, name: 'Legacy', type: 3, enabled: true, data: {} }
const everywhere = { id: 4, name: 'All', type: 4, enabled: true, data: {} }
const perStore = { id: 5, name: 'Near', type: 1, circle_center: 'business', enabled: true, data: { center: { lat: 0, lng: 0 }, radio: 3 } }
const stores = [
  { id: 10, name: 'North', location: { lat: 41, lng: -73, zoom: 12 } },
  { id: 11, name: 'South', location: { lat: 40, lng: -74, zoom: 10 } },
  { id: 12, name: 'No place' }
]

describe('zoneKind', () => {
  it.each([
    [circle, 'circle'],
    [polygon, 'polygon'],
    [everywhere, 'everywhere']
  ])('names the shape of %j', (zone, kind) => {
    expect(zoneKind(zone)).toBe(kind)
  })

  it('has no kind for type 3, the removed type 5, an unknown type or no zone', () => {
    expect(zoneKind(unused)).toBeNull()
    expect(zoneKind({ type: 5 })).toBeNull()
    expect(zoneKind({ type: 9 })).toBeNull()
    expect(zoneKind({})).toBeNull()
    expect(zoneKind(null)).toBeNull()
    expect(zoneKind(undefined)).toBeNull()
  })

  it('reads a type that arrives as text', () => {
    expect(zoneKind({ type: '4' })).toBe('everywhere')
  })
})

describe('zoneTypeLabel', () => {
  it('asks for the keys the zone editor already uses', () => {
    const keys = []
    const t = (key, fallback) => { keys.push(key); return fallback }
    expect([circle, polygon, everywhere].map(zone => zoneTypeLabel(zone, t))).toEqual(
      ['Circle', 'Polygon', 'Everywhere']
    )
    expect(keys).toEqual(['CIRCLE', 'POLYGON', 'EVERYWHERE'])
  })

  it('is empty for a type without a label', () => {
    expect(zoneTypeLabel(unused, (_key, fallback) => fallback)).toBe('')
    expect(zoneTypeLabel(null, (_key, fallback) => fallback)).toBe('')
  })
})

describe('a circle centered on each store', () => {
  const perStore = { ...circle, id: 6, circle_center: 'business', data: { center: { lat: 1, lng: 1 }, radio: 3 } }

  it('says so in its label, and only a circle can be one', () => {
    expect(zoneTypeLabel(perStore, (_key, fallback) => fallback)).toBe('Circle · centered on each store')
    expect(zoneTypeLabel({ ...circle, circle_center: 'fixed' }, (_key, fallback) => fallback)).toBe('Circle')
    expect(isStoreCentered({ ...polygon, circle_center: 'business' })).toBe(false)
    expect(isStoreCentered(perStore)).toBe(true)
  })

  it('is drawn as one circle around each store with a place, ignoring the center of its data', () => {
    const shapes = zoneShapes([perStore], stores)
    expect(shapes.map(shape => [shape.key, shape.kind, shape.businessId, shape.radius])).toEqual([
      ['6:distance:10', 'distance', 10, 3000],
      ['6:distance:11', 'distance', 11, 3000]
    ])
    expect(shapes[0].center).toEqual({ lat: 41, lng: -73 })
  })

  it('draws nothing without a radius', () => {
    expect(zoneShapes([{ ...perStore, data: { center: { lat: 1, lng: 1 }, radio: null } }], stores)).toEqual([])
  })
})

describe('hasDistancePricing', () => {
  it('is true for a zone whose list data carries a distance pricing with tiers', () => {
    expect(hasDistancePricing({ distance_pricing: { included_km: 5, tiers: [{ up_to_km: null, type: 'per_km', amount: 1 }] } })).toBe(true)
  })

  it('is false without it, with no tiers (a store’s no surcharge) or when the list does not say', () => {
    expect(hasDistancePricing({ distance_pricing: null })).toBe(false)
    expect(hasDistancePricing({ distance_pricing: { included_km: 0, tiers: [] } })).toBe(false)
    expect(hasDistancePricing({})).toBe(false)
    expect(hasDistancePricing(null)).toBe(false)
  })
})

describe('visibleZones', () => {
  it('leaves type 3 out and keeps the order of the rest', () => {
    expect(visibleZones([circle, unused, polygon, everywhere])).toEqual([circle, polygon, everywhere])
  })

  it('tolerates what is not a list', () => {
    expect(visibleZones(undefined)).toEqual([])
    expect(visibleZones(null)).toEqual([])
    expect(visibleZones({})).toEqual([])
  })
})

describe('zoneShapes', () => {
  it('draws a circle in meters from the radius in km', () => {
    expect(zoneShapes([circle], [])).toEqual([
      { key: '1:circle', zoneId: 1, kind: 'circle', enabled: true, center: { lat: 40.7, lng: -74 }, radius: 2000 }
    ])
  })

  it('draws a polygon from its list of points', () => {
    const [shape] = zoneShapes([polygon], [])
    expect(shape).toMatchObject({ key: '2:polygon', zoneId: 2, kind: 'polygon', enabled: true })
    expect(shape.path).toEqual(polygon.data)
  })

  it('draws one circle around each store with a location for a circle centered on each store', () => {
    const shapes = zoneShapes([perStore], stores)
    expect(shapes).toEqual([
      { key: '5:distance:10', zoneId: 5, kind: 'distance', enabled: true, businessId: 10, center: { lat: 41, lng: -73 }, radius: 3000 },
      { key: '5:distance:11', zoneId: 5, kind: 'distance', enabled: true, businessId: 11, center: { lat: 40, lng: -74 }, radius: 3000 }
    ])
  })

  it('draws nothing for a circle centered on each store with no store location, no stores or no radius', () => {
    expect(zoneShapes([perStore], [stores[2]])).toEqual([])
    expect(zoneShapes([perStore], [])).toEqual([])
    expect(zoneShapes([perStore], undefined)).toEqual([])
    expect(zoneShapes([{ ...perStore, data: { radio: '' } }], stores)).toEqual([])
    expect(zoneShapes([{ ...perStore, data: { radio: '0' } }], stores)).toEqual([])
    expect(zoneShapes([{ ...perStore, data: { radio: 'far' } }], stores)).toEqual([])
  })

  it('accepts a store at latitude or longitude 0 and refuses one with null or text', () => {
    const shapes = zoneShapes([perStore], [
      { id: 1, location: { lat: 0, lng: 0 } },
      { id: 2, location: { lat: null, lng: -74 } },
      { id: 3, location: { lat: 'x', lng: -74 } }
    ])
    expect(shapes.map(shape => shape.businessId)).toEqual([1])
  })

  it('does not draw type 3, type 4 or the removed type 5', () => {
    expect(zoneShapes([unused, everywhere, { id: 9, type: 5, data: { distance: '3', unit: 'km' } }], stores)).toEqual([])
  })

  it('skips a circle or polygon whose shape is incomplete', () => {
    expect(zoneShapes([
      { id: 6, type: 1, data: { center: { lat: 1 }, radio: 2 } },
      { id: 7, type: 1, data: { center: { lat: 1, lng: 2 } } },
      { id: 8, type: 1, data: null },
      { id: 9, type: 2, data: [{ lat: 1, lng: 2 }, { lat: 2, lng: 3 }] },
      { id: 10, type: 2, data: 'x' }
    ], stores)).toEqual([])
  })

  it('marks a disabled zone, and only when enabled is false', () => {
    expect(zoneShapes([{ ...circle, enabled: false }], [])[0].enabled).toBe(false)
    const { enabled: _, ...noFlag } = circle
    expect(zoneShapes([noFlag], [])[0].enabled).toBe(true)
  })

  it('keeps the order of the zones', () => {
    expect(zoneShapes([perStore, circle, polygon], [stores[0]]).map(shape => shape.zoneId)).toEqual([5, 1, 2])
  })
})

describe('mapFallback', () => {
  it('centers on the first store with a location, at its own zoom', () => {
    expect(mapFallback([stores[2], stores[1], stores[0]])).toEqual({ center: { lat: 40, lng: -74 }, zoom: 10 })
  })

  it('uses the default zoom when the store has none', () => {
    expect(mapFallback([{ id: 1, location: { lat: 41, lng: -73 } }])).toEqual({ center: { lat: 41, lng: -73 }, zoom: DEFAULT_MAP_ZOOM })
  })

  it('falls back to the place the map has always opened on', () => {
    expect(DEFAULT_MAP_CENTER).toEqual({ lat: 40.7747, lng: -73.9654 })
    expect(DEFAULT_MAP_ZOOM).toBe(8)
    expect(mapFallback([stores[2]])).toEqual({ center: DEFAULT_MAP_CENTER, zoom: DEFAULT_MAP_ZOOM })
    expect(mapFallback(undefined)).toEqual({ center: DEFAULT_MAP_CENTER, zoom: DEFAULT_MAP_ZOOM })
  })
})
