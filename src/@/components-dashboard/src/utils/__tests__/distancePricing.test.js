import { describe, expect, it } from 'vitest'

import {
  DISTANCE_PRICING_TYPES,
  NO_SURCHARGE,
  buildPerKmPricing,
  computeDistanceSurcharge,
  explainDistanceSurcharge,
  hasDecreasingFee,
  normalizeDistancePricingForSave,
  pricingMode,
  validateDistancePricing
} from '../distancePricing'

// The reference cases are the ones of api-core's DeliveryZoneFee: the surcharge has to be the same number the API charges.
const PROPORTIONAL = { included_km: 3, rounding: 'proportional', tiers: [{ up_to_km: null, type: 'per_km', amount: 10 }] }
const STARTED = { included_km: 5, rounding: 'per_started_km', tiers: [{ up_to_km: null, type: 'per_km', amount: 0.46 }] }
// per km up to 10, a fixed range price up to 15, per km again after it
const MIXED = {
  included_km: 5,
  rounding: 'per_started_km',
  tiers: [
    { up_to_km: 10, type: 'per_km', amount: 0.46 },
    { up_to_km: 15, type: 'fixed', amount: 4 },
    { up_to_km: null, type: 'per_km', amount: 0.6 }
  ]
}

const paths = (errors) => errors.map(error => error.path)

describe('NO_SURCHARGE and DISTANCE_PRICING_TYPES', () => {
  it('NO_SURCHARGE is the object a store link stores to switch the surcharge off', () => {
    expect(NO_SURCHARGE).toEqual({ included_km: 0, tiers: [] })
    expect(Object.isFrozen(NO_SURCHARGE)).toBe(true)
    expect(Object.isFrozen(NO_SURCHARGE.tiers)).toBe(true)
  })

  it('only circle, polygon and everywhere zones may price by distance', () => {
    expect(DISTANCE_PRICING_TYPES).toEqual([1, 2, 4])
  })
})

describe('pricingMode', () => {
  it('is fixed without a pricing or with the "no surcharge" object', () => {
    expect(pricingMode(null)).toBe('fixed')
    expect(pricingMode(undefined)).toBe('fixed')
    expect(pricingMode({})).toBe('fixed')
    expect(pricingMode(NO_SURCHARGE)).toBe('fixed')
    expect(pricingMode({ included_km: 2, tiers: [] })).toBe('fixed')
  })

  it('is per_km for exactly one open ended per_km tier', () => {
    expect(pricingMode(PROPORTIONAL)).toBe('per_km')
    expect(pricingMode(STARTED)).toBe('per_km')
    expect(pricingMode({ ...STARTED, tiers: [{ type: 'per_km', amount: 1 }] })).toBe('per_km')
  })

  it('is tiers for anything else', () => {
    expect(pricingMode(MIXED)).toBe('tiers')
    expect(pricingMode({ ...STARTED, tiers: [{ up_to_km: null, type: 'fixed', amount: 3 }] })).toBe('tiers')
    expect(pricingMode({ ...STARTED, tiers: [{ up_to_km: 8, type: 'per_km', amount: 1 }] })).toBe('tiers')
    expect(pricingMode({ ...STARTED, tiers: [STARTED.tiers[0], STARTED.tiers[0]] })).toBe('tiers')
  })
})

describe('buildPerKmPricing', () => {
  it('builds one open ended per_km tier', () => {
    expect(buildPerKmPricing({ includedKm: 3, amount: 10, rounding: 'per_started_km' })).toEqual({
      included_km: 3,
      rounding: 'per_started_km',
      tiers: [{ up_to_km: null, type: 'per_km', amount: 10 }]
    })
  })

  it('converts numbers given as text and defaults the rounding to proportional', () => {
    expect(buildPerKmPricing({ includedKm: '2.5', amount: '0.46' })).toEqual({
      included_km: 2.5,
      rounding: 'proportional',
      tiers: [{ up_to_km: null, type: 'per_km', amount: 0.46 }]
    })
  })

  it('leaves what is not a number as it is, for the validation to name', () => {
    const pricing = buildPerKmPricing({ includedKm: '', amount: 'abc', rounding: 'proportional' })
    expect(pricing.included_km).toBe('')
    expect(pricing.tiers[0].amount).toBe('abc')
    expect(paths(validateDistancePricing(pricing))).toEqual(['included_km', 'tiers.0.amount'])
  })

  it('is read as a per_km pricing and priced', () => {
    const pricing = buildPerKmPricing({ includedKm: 3, amount: 10, rounding: 'proportional' })
    expect(pricingMode(pricing)).toBe('per_km')
    expect(computeDistanceSurcharge(pricing, 5)).toBe(20)
    expect(validateDistancePricing(pricing, { zoneType: 1 })).toEqual([])
  })
})

describe('computeDistanceSurcharge', () => {
  it('is 0 without a pricing, with an empty one or with one the API would not use', () => {
    expect(computeDistanceSurcharge(null, 10)).toBe(0)
    expect(computeDistanceSurcharge(undefined, 10)).toBe(0)
    expect(computeDistanceSurcharge(NO_SURCHARGE, 10)).toBe(0)
    expect(computeDistanceSurcharge({ included_km: 1, tiers: [{ up_to_km: null, type: 'per_km', amount: 2 }] }, 10)).toBe(0)
    expect(computeDistanceSurcharge({ ...PROPORTIONAL, rounding: 'weekly' }, 10)).toBe(0)
    expect(computeDistanceSurcharge({ ...PROPORTIONAL, tiers: [{ up_to_km: null, type: 'free', amount: 2 }] }, 10)).toBe(0)
    expect(computeDistanceSurcharge({ ...PROPORTIONAL, tiers: [{ up_to_km: null, type: 'per_km' }] }, 10)).toBe(0)
  })

  it('is 0 for an unknown or unmeasurable distance', () => {
    expect(computeDistanceSurcharge(PROPORTIONAL, null)).toBe(0)
    expect(computeDistanceSurcharge(PROPORTIONAL, undefined)).toBe(0)
    expect(computeDistanceSurcharge(PROPORTIONAL, NaN)).toBe(0)
    expect(computeDistanceSurcharge(PROPORTIONAL, 'far')).toBe(0)
    expect(computeDistanceSurcharge(PROPORTIONAL, 99999)).toBe(0)
  })

  it('proportional: nothing within the included km, then the exact km beyond (base 50, 3 km included, 10 per km)', () => {
    expect(computeDistanceSurcharge(PROPORTIONAL, 2)).toBe(0)
    expect(computeDistanceSurcharge(PROPORTIONAL, 3)).toBe(0)
    expect(computeDistanceSurcharge(PROPORTIONAL, 5)).toBe(20)
    expect(computeDistanceSurcharge(PROPORTIONAL, 5.4)).toBe(24)
    expect(50 + computeDistanceSurcharge(PROPORTIONAL, 5.4)).toBe(74)
  })

  it('rounds the distance to 3 decimals before anything else', () => {
    expect(computeDistanceSurcharge(PROPORTIONAL, 3.0004)).toBe(0)
    expect(computeDistanceSurcharge(PROPORTIONAL, 3.0014)).toBeCloseTo(0.01, 10)
    expect(computeDistanceSurcharge(PROPORTIONAL, 5.4001)).toBe(24)
    expect(computeDistanceSurcharge(PROPORTIONAL, '5.4')).toBe(24)
  })

  it('per_started_km: the km beyond the included ones count started (base 3.32, 5 km included, 0.46 per km)', () => {
    expect(computeDistanceSurcharge(STARTED, 5)).toBe(0)
    // 5.2 km beyond the included ones: 6 started km
    expect(computeDistanceSurcharge(STARTED, 10.2)).toBe(6 * 0.46)
    expect(computeDistanceSurcharge(STARTED, 10.2)).toBeCloseTo(2.76, 10)
    expect(3.32 + computeDistanceSurcharge(STARTED, 10.2)).toBeCloseTo(6.08, 4)
    // 2.9 km beyond: 3 started km
    expect(computeDistanceSurcharge(STARTED, 7.9)).toBe(3 * 0.46)
    expect(computeDistanceSurcharge(STARTED, 7.9)).toBeCloseTo(1.38, 10)
    // a km started is a km charged
    expect(computeDistanceSurcharge(STARTED, 5.001)).toBe(0.46)
  })

  it('per_km tiers continue from where the previous one ended', () => {
    // 5 km included, 5 started km at 0.46, then the rest at 0.6
    const pricing = {
      included_km: 5,
      rounding: 'proportional',
      tiers: [{ up_to_km: 10, type: 'per_km', amount: 0.46 }, { up_to_km: null, type: 'per_km', amount: 0.6 }]
    }
    expect(computeDistanceSurcharge(pricing, 10)).toBe(5 * 0.46)
    expect(computeDistanceSurcharge(pricing, 12)).toBe(5 * 0.46 + 2 * 0.6)
  })

  it('a fixed tier is the price of its whole range, not added to the tiers before it', () => {
    expect(computeDistanceSurcharge(MIXED, 4)).toBe(0)
    expect(computeDistanceSurcharge(MIXED, 5.5)).toBe(0.46)
    expect(computeDistanceSurcharge(MIXED, 10)).toBe(5 * 0.46)
    // inside the fixed range: its price, whatever the km
    expect(computeDistanceSurcharge(MIXED, 10.5)).toBe(4)
    expect(computeDistanceSurcharge(MIXED, 12)).toBe(4)
    expect(computeDistanceSurcharge(MIXED, 15)).toBe(4)
  })

  it('a per_km tier after a fixed one continues from the fixed price; the last tier is open ended', () => {
    expect(computeDistanceSurcharge(MIXED, 15.5)).toBe(4 + 1 * 0.6)
    expect(computeDistanceSurcharge(MIXED, 18.2)).toBe(4 + 4 * 0.6)
    expect(computeDistanceSurcharge(MIXED, 500)).toBe(4 + 485 * 0.6)
  })

  it('a bound is inclusive and counts in started km with per_started_km', () => {
    // the first tier ends at 10 km: 5 started km beyond the 5 included
    expect(computeDistanceSurcharge(MIXED, 10)).toBe(5 * 0.46)
    expect(computeDistanceSurcharge(MIXED, 10.001)).toBe(4)
  })

  it('bounds are exact km with proportional', () => {
    const pricing = {
      included_km: 2,
      rounding: 'proportional',
      tiers: [{ up_to_km: 4.5, type: 'fixed', amount: 3 }, { up_to_km: null, type: 'per_km', amount: 1 }]
    }
    expect(computeDistanceSurcharge(pricing, 4.5)).toBe(3)
    expect(computeDistanceSurcharge(pricing, 5.5)).toBe(3 + 1)
  })

  it('reads numbers given as text, as an editor holds them', () => {
    const pricing = { included_km: '3', rounding: 'proportional', tiers: [{ up_to_km: '', type: 'per_km', amount: '10' }] }
    expect(computeDistanceSurcharge(pricing, 5)).toBe(20)
  })

  it('does not change the pricing', () => {
    const copy = JSON.parse(JSON.stringify(MIXED))
    computeDistanceSurcharge(MIXED, 18.2)
    explainDistanceSurcharge(MIXED, 18.2)
    hasDecreasingFee(MIXED)
    expect(MIXED).toEqual(copy)
  })
})

describe('explainDistanceSurcharge', () => {
  it('gives the same surcharge as computeDistanceSurcharge', () => {
    for (const pricing of [PROPORTIONAL, STARTED, MIXED]) {
      for (const km of [0, 2, 5, 5.4, 7.9, 10, 10.2, 12, 15, 15.5, 18.2]) {
        expect(explainDistanceSurcharge(pricing, km).surcharge).toBe(computeDistanceSurcharge(pricing, km))
      }
    }
  })

  it('has no parts when nothing is charged', () => {
    expect(explainDistanceSurcharge(PROPORTIONAL, 2)).toEqual({ surcharge: 0, parts: [] })
    expect(explainDistanceSurcharge(null, 20)).toEqual({ surcharge: 0, parts: [] })
    expect(explainDistanceSurcharge(PROPORTIONAL, null)).toEqual({ surcharge: 0, parts: [] })
  })

  it('names the km beyond the included ones, the price per km and what they add up to', () => {
    expect(explainDistanceSurcharge(PROPORTIONAL, 5.4)).toEqual({
      surcharge: 24,
      parts: [{ type: 'per_km', km: 2.4, amount: 10, subtotal: 24 }]
    })
  })

  it('counts started km with per_started_km', () => {
    const { surcharge, parts } = explainDistanceSurcharge(STARTED, 10.2)
    expect(surcharge).toBeCloseTo(2.76, 10)
    expect(parts).toEqual([{ type: 'per_km', km: 6, amount: 0.46, subtotal: 2.76 }])
  })

  it('lists a tier passed completely and the one the distance falls in', () => {
    const pricing = {
      included_km: 5,
      rounding: 'proportional',
      tiers: [{ up_to_km: 10, type: 'per_km', amount: 0.5 }, { up_to_km: null, type: 'per_km', amount: 1 }]
    }
    expect(explainDistanceSurcharge(pricing, 12)).toEqual({
      surcharge: 4.5,
      parts: [
        { type: 'per_km', km: 5, amount: 0.5, subtotal: 2.5 },
        { type: 'per_km', km: 2, amount: 1, subtotal: 2 }
      ]
    })
  })

  it('a fixed range is one part with its price; the tiers before it are not charged', () => {
    expect(explainDistanceSurcharge(MIXED, 12)).toEqual({
      surcharge: 4,
      parts: [{ type: 'fixed', km: 2, amount: 4, subtotal: 4 }]
    })
  })

  it('a per_km tier after a fixed range comes after its price', () => {
    expect(explainDistanceSurcharge(MIXED, 18.2)).toEqual({
      surcharge: 4 + 4 * 0.6,
      parts: [
        { type: 'fixed', km: 5, amount: 4, subtotal: 4 },
        { type: 'per_km', km: 4, amount: 0.6, subtotal: 2.4 }
      ]
    })
  })
})

describe('hasDecreasingFee', () => {
  it('is false for a fee that never goes down', () => {
    expect(hasDecreasingFee(null)).toBe(false)
    expect(hasDecreasingFee(NO_SURCHARGE)).toBe(false)
    expect(hasDecreasingFee(PROPORTIONAL)).toBe(false)
    expect(hasDecreasingFee(MIXED)).toBe(false)
  })

  it('is true when a fixed range costs less than what the tiers before it add up to', () => {
    // 5 started km at 0.46 is 2.3, the next range costs 1
    const pricing = { ...MIXED, tiers: [MIXED.tiers[0], { up_to_km: null, type: 'fixed', amount: 1 }] }
    expect(computeDistanceSurcharge(pricing, 10)).toBeGreaterThan(computeDistanceSurcharge(pricing, 11))
    expect(hasDecreasingFee(pricing)).toBe(true)
  })

  it('is true for a fixed range cheaper than the fixed range before it', () => {
    const pricing = {
      included_km: 0,
      rounding: 'proportional',
      tiers: [{ up_to_km: 5, type: 'fixed', amount: 6 }, { up_to_km: null, type: 'fixed', amount: 5 }]
    }
    expect(hasDecreasingFee(pricing)).toBe(true)
  })

  it('is false for equal fixed ranges and for a pricing the API would not use', () => {
    const pricing = {
      included_km: 0,
      rounding: 'proportional',
      tiers: [{ up_to_km: 5, type: 'fixed', amount: 5 }, { up_to_km: null, type: 'fixed', amount: 5 }]
    }
    expect(hasDecreasingFee(pricing)).toBe(false)
    expect(hasDecreasingFee({ included_km: 0, tiers: pricing.tiers })).toBe(false)
  })
})

describe('validateDistancePricing', () => {
  it('accepts no pricing and a complete one', () => {
    expect(validateDistancePricing(null)).toEqual([])
    expect(validateDistancePricing(undefined, { zoneType: 3 })).toEqual([])
    expect(validateDistancePricing(PROPORTIONAL, { zoneType: 1 })).toEqual([])
    expect(validateDistancePricing(STARTED, { zoneType: 2 })).toEqual([])
    expect(validateDistancePricing(MIXED, { zoneType: 4 })).toEqual([])
    expect(validateDistancePricing(MIXED)).toEqual([])
  })

  it('returns path, key and an English fallback', () => {
    const errors = validateDistancePricing({ ...PROPORTIONAL, included_km: -1 })
    expect(errors).toEqual([{
      path: 'included_km',
      key: 'DISTANCE_PRICING_KM_INVALID',
      fallback: 'The distance must be a number from 0 to 1000 km.'
    }])
  })

  it('refuses a zone type that cannot price by distance', () => {
    for (const zoneType of [3, 5, '5']) {
      expect(validateDistancePricing(PROPORTIONAL, { zoneType })).toEqual([
        expect.objectContaining({ path: 'distance_pricing', key: 'DISTANCE_PRICING_NOT_ALLOWED' })
      ])
    }
    expect(validateDistancePricing(PROPORTIONAL, { zoneType: '1' })).toEqual([])
  })

  it('refuses what is not an object', () => {
    expect(paths(validateDistancePricing('x'))).toEqual(['distance_pricing'])
    expect(paths(validateDistancePricing([]))).toEqual(['distance_pricing'])
  })

  it('checks included_km: required, from 0 to 1000, at most 3 decimals', () => {
    const keyOf = (included) => validateDistancePricing({ ...PROPORTIONAL, included_km: included })[0]?.key
    expect(keyOf('')).toBe('DISTANCE_PRICING_KM_REQUIRED')
    expect(keyOf(null)).toBe('DISTANCE_PRICING_KM_REQUIRED')
    expect(keyOf('abc')).toBe('DISTANCE_PRICING_KM_INVALID')
    expect(keyOf(-0.5)).toBe('DISTANCE_PRICING_KM_INVALID')
    expect(keyOf(1000.5)).toBe('DISTANCE_PRICING_KM_INVALID')
    expect(keyOf(1.2345)).toBe('DISTANCE_PRICING_KM_DECIMALS')
    expect(keyOf(0)).toBeUndefined()
    expect(keyOf(1000)).toBeUndefined()
    expect(keyOf('2.125')).toBeUndefined()
  })

  it('refuses more than 10 tiers and a list that is not one', () => {
    const tier = (index) => ({ up_to_km: index + 4, type: 'per_km', amount: 1 })
    const many = Array.from({ length: 11 }, (_, index) => tier(index))
    many[10] = { up_to_km: null, type: 'per_km', amount: 1 }
    expect(validateDistancePricing({ ...PROPORTIONAL, tiers: many })).toEqual([
      expect.objectContaining({ path: 'tiers', key: 'DISTANCE_PRICING_TOO_MANY_TIERS' })
    ])
    expect(validateDistancePricing({ ...PROPORTIONAL, tiers: [...many.slice(0, 9), many[10]] })).toEqual([])
    expect(paths(validateDistancePricing({ ...PROPORTIONAL, tiers: 'x' }))).toEqual(['tiers'])
  })

  it('refuses an empty configuration on a zone, and allows it on a store link', () => {
    expect(validateDistancePricing(NO_SURCHARGE)).toEqual([
      expect.objectContaining({ path: 'tiers', key: 'DISTANCE_PRICING_EMPTY' })
    ])
    expect(validateDistancePricing(NO_SURCHARGE, { link: true })).toEqual([])
    expect(validateDistancePricing(NO_SURCHARGE, { zoneType: 1, link: true })).toEqual([])
  })

  it('requires the rounding when there are tiers', () => {
    const { rounding, ...withoutRounding } = PROPORTIONAL
    expect(rounding).toBe('proportional')
    expect(validateDistancePricing(withoutRounding)).toEqual([
      expect.objectContaining({ path: 'rounding', key: 'DISTANCE_PRICING_ROUNDING_INVALID' })
    ])
    expect(paths(validateDistancePricing({ ...PROPORTIONAL, rounding: 'daily' }))).toEqual(['rounding'])
    expect(validateDistancePricing({ ...NO_SURCHARGE }, { link: true })).toEqual([])
  })

  it('requires up_to_km to increase, the first above included_km', () => {
    const pricing = (...bounds) => ({
      included_km: 5,
      rounding: 'proportional',
      tiers: [...bounds.map(up => ({ up_to_km: up, type: 'per_km', amount: 1 })), { up_to_km: null, type: 'per_km', amount: 1 }]
    })
    expect(validateDistancePricing(pricing(5))).toEqual([
      expect.objectContaining({ path: 'tiers.0.up_to_km', key: 'DISTANCE_PRICING_UP_TO_AFTER_INCLUDED' })
    ])
    expect(validateDistancePricing(pricing(4))).toEqual([
      expect.objectContaining({ path: 'tiers.0.up_to_km', key: 'DISTANCE_PRICING_UP_TO_AFTER_INCLUDED' })
    ])
    expect(validateDistancePricing(pricing(8, 8))).toEqual([
      expect.objectContaining({ path: 'tiers.1.up_to_km', key: 'DISTANCE_PRICING_UP_TO_AFTER_PREVIOUS' })
    ])
    expect(validateDistancePricing(pricing(8, 7))).toEqual([
      expect.objectContaining({ path: 'tiers.1.up_to_km', key: 'DISTANCE_PRICING_UP_TO_AFTER_PREVIOUS' })
    ])
    expect(validateDistancePricing(pricing(5.001, 8, '9.5'))).toEqual([])
  })

  it('requires up_to_km on every tier but the last, and null on the last', () => {
    const open = { included_km: 5, rounding: 'proportional', tiers: [{ up_to_km: null, type: 'per_km', amount: 1 }, { up_to_km: null, type: 'per_km', amount: 1 }] }
    expect(validateDistancePricing(open)).toEqual([
      expect.objectContaining({ path: 'tiers.0.up_to_km', key: 'DISTANCE_PRICING_UP_TO_REQUIRED' })
    ])
    const closed = { included_km: 5, rounding: 'proportional', tiers: [{ up_to_km: 8, type: 'per_km', amount: 1 }, { up_to_km: 12, type: 'per_km', amount: 1 }] }
    expect(validateDistancePricing(closed)).toEqual([
      expect.objectContaining({ path: 'tiers.1.up_to_km', key: 'DISTANCE_PRICING_LAST_TIER_OPEN' })
    ])
    expect(validateDistancePricing({ ...open, tiers: [{ up_to_km: '', type: 'per_km', amount: 1 }] })).toEqual([])
  })

  it('checks up_to_km as a number from 0 to 1000 with at most 3 decimals', () => {
    const keyOf = (upTo) => validateDistancePricing({
      included_km: 0,
      rounding: 'proportional',
      tiers: [{ up_to_km: upTo, type: 'per_km', amount: 1 }, { up_to_km: null, type: 'per_km', amount: 1 }]
    })[0]?.key
    expect(keyOf('x')).toBe('DISTANCE_PRICING_KM_INVALID')
    expect(keyOf(1001)).toBe('DISTANCE_PRICING_KM_INVALID')
    expect(keyOf(2.0001)).toBe('DISTANCE_PRICING_KM_DECIMALS')
    expect(keyOf(1000)).toBeUndefined()
  })

  it('checks the type and the amount of every tier', () => {
    const pricing = {
      included_km: 0,
      rounding: 'proportional',
      tiers: [
        { up_to_km: 5, type: 'weekly', amount: 1 },
        { up_to_km: 8, type: 'per_km', amount: '' },
        { up_to_km: 9, type: 'per_km', amount: -1 },
        { up_to_km: 10, type: 'fixed', amount: 1000001 },
        { up_to_km: 11, type: 'fixed', amount: 0.12345 },
        { up_to_km: null, type: 'fixed', amount: '1.2345' }
      ]
    }
    expect(validateDistancePricing(pricing).map(({ path, key }) => [path, key])).toEqual([
      ['tiers.0.type', 'DISTANCE_PRICING_TYPE_INVALID'],
      ['tiers.1.amount', 'DISTANCE_PRICING_AMOUNT_REQUIRED'],
      ['tiers.2.amount', 'DISTANCE_PRICING_AMOUNT_INVALID'],
      ['tiers.3.amount', 'DISTANCE_PRICING_AMOUNT_INVALID'],
      ['tiers.4.amount', 'DISTANCE_PRICING_AMOUNT_DECIMALS']
    ])
  })

  it('refuses tiers that all charge 0, and a tier that is not an object', () => {
    const zero = { ...PROPORTIONAL, tiers: [{ up_to_km: 8, type: 'per_km', amount: 0 }, { up_to_km: null, type: 'fixed', amount: '0' }] }
    expect(validateDistancePricing(zero)).toEqual([
      expect.objectContaining({ path: 'tiers', key: 'DISTANCE_PRICING_ALL_ZERO' })
    ])
    expect(validateDistancePricing({ ...zero, tiers: [{ ...zero.tiers[0] }, { ...zero.tiers[1], amount: 1 }] })).toEqual([])
    expect(validateDistancePricing({ ...PROPORTIONAL, tiers: [null] })).toEqual([
      expect.objectContaining({ path: 'tiers.0', key: 'DISTANCE_PRICING_TIER_INVALID' })
    ])
  })

  it('accepts what normalizeDistancePricingForSave sends when the inputs were valid text', () => {
    const typed = { included_km: '5', rounding: 'per_started_km', tiers: [{ up_to_km: '10', type: 'per_km', amount: '0.46' }, { up_to_km: '', type: 'fixed', amount: '4' }] }
    expect(validateDistancePricing(typed, { zoneType: 2 })).toEqual([])
    expect(validateDistancePricing(normalizeDistancePricingForSave(typed), { zoneType: 2 })).toEqual([])
  })
})

describe('normalizeDistancePricingForSave', () => {
  it('is null without a pricing', () => {
    expect(normalizeDistancePricingForSave(null)).toBeNull()
    expect(normalizeDistancePricingForSave(undefined)).toBeNull()
    expect(normalizeDistancePricingForSave('x')).toBeNull()
    expect(normalizeDistancePricingForSave([])).toBeNull()
  })

  it('converts the numbers an input gives as text, a blank up_to_km to null, and keeps the keys in the API order', () => {
    const typed = {
      tiers: [{ amount: '0.46', type: 'per_km', up_to_km: '10' }, { amount: '4', type: 'fixed', up_to_km: '' }],
      rounding: 'per_started_km',
      included_km: '5'
    }
    const normalized = normalizeDistancePricingForSave(typed)
    expect(normalized).toEqual({
      included_km: 5,
      rounding: 'per_started_km',
      tiers: [{ up_to_km: 10, type: 'per_km', amount: 0.46 }, { up_to_km: null, type: 'fixed', amount: 4 }]
    })
    expect(Object.keys(normalized)).toEqual(['included_km', 'rounding', 'tiers'])
    expect(Object.keys(normalized.tiers[0])).toEqual(['up_to_km', 'type', 'amount'])
    expect(JSON.stringify(normalized)).toBe('{"included_km":5,"rounding":"per_started_km","tiers":[{"up_to_km":10,"type":"per_km","amount":0.46},{"up_to_km":null,"type":"fixed","amount":4}]}')
  })

  it('leaves out a missing rounding and any key the API would refuse', () => {
    expect(normalizeDistancePricingForSave({ included_km: 0, tiers: [], extra: 1 })).toEqual({ included_km: 0, tiers: [] })
    expect(normalizeDistancePricingForSave({ included_km: 1, rounding: '', tiers: [{ up_to_km: null, type: 'per_km', amount: 1, id: 7 }] }))
      .toEqual({ included_km: 1, tiers: [{ up_to_km: null, type: 'per_km', amount: 1 }] })
  })

  it('keeps the "no surcharge" object as it is and gives a pricing without tiers an empty list', () => {
    expect(normalizeDistancePricingForSave(NO_SURCHARGE)).toEqual({ included_km: 0, tiers: [] })
    expect(normalizeDistancePricingForSave({ included_km: '2' })).toEqual({ included_km: 2, tiers: [] })
  })

  it('leaves what is not a number as it is, for validateDistancePricing', () => {
    expect(normalizeDistancePricingForSave({ included_km: 'abc', rounding: 'proportional', tiers: [{ up_to_km: null, type: 'per_km', amount: '' }] }))
      .toEqual({ included_km: 'abc', rounding: 'proportional', tiers: [{ up_to_km: null, type: 'per_km', amount: '' }] })
  })

  it('does not change its input', () => {
    const typed = { included_km: '5', rounding: 'proportional', tiers: [{ up_to_km: '', type: 'per_km', amount: '1' }] }
    const copy = JSON.parse(JSON.stringify(typed))
    normalizeDistancePricingForSave(typed)
    expect(typed).toEqual(copy)
  })
})
