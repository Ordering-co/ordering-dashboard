// Distance pricing of a delivery zone (`distance_pricing`): the fee of a zone that grows with the distance between the store and the
// address. Pure functions, no React, no request. The API (api-core: DeliveryZoneFee, DistancePricingValidator) is the source of truth;
// this module mirrors it so the editor can validate, simulate and explain what the API will do.
//
//   { included_km: 5, rounding: 'per_started_km', tiers: [
//       { up_to_km: 10,   type: 'per_km', amount: 0.46 },
//       { up_to_km: 15,   type: 'fixed',  amount: 4 },
//       { up_to_km: null, type: 'per_km', amount: 0.6 } ] }
//
// Reading the object (DeliveryZoneFee): the distance is rounded to 3 decimals; nothing is added up to `included_km`; beyond it the tiers
// are walked in order, each from where the previous one ended. A `per_km` tier adds `amount` per km (the surcharge continues from where
// the previous tier ended); a `fixed` tier is a RANGE PRICE: the whole surcharge is `amount` while the distance is inside it, it is not
// added to the previous tiers. The last tier is open ended. With `per_started_km` the km beyond the included ones and the tier bounds
// count in whole started km (rounded up); with `proportional` they are exact.

/** The distance pricing a store's link stores to switch the zone's surcharge off for that store (a zone stores null instead). Frozen. */
export const NO_SURCHARGE = Object.freeze({ included_km: 0, tiers: Object.freeze([]) })

/** The zone types that may price by distance: circle (1), polygon (2) and everywhere (4). */
export const DISTANCE_PRICING_TYPES = [1, 2, 4]

const MAX_KM = 1000
const MAX_TIERS = 10
const MAX_AMOUNT = 1000000
const KM_DECIMALS = 3
const AMOUNT_DECIMALS = 4
const ROUNDINGS = ['proportional', 'per_started_km']
const TIER_TYPES = ['per_km', 'fixed']
// the distance the API gives to an address it cannot measure: no distance, no surcharge
const UNMEASURABLE_KM = 99999
const NUMERIC_TEXT = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)\s*$/

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value)
const isBlank = (value) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '')

/** A finite number from a number or a plain numeric text (what an input gives); null otherwise. */
const toNumeric = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && NUMERIC_TEXT.test(value)) return Number(value)
  return null
}

/** The number of a number or numeric text, or the value as it is (so the validation can name what is wrong with it). */
const numberOrRaw = (value) => {
  const number = toNumeric(value)
  return number === null ? value : number
}

/** PHP's round(): half away from zero, on the decimal digits of the number (5.0005 gives 5.001 at 3 decimals). */
const roundTo = (value, decimals) => {
  const sign = value < 0 ? -1 : 1
  const abs = Math.abs(value)
  const text = String(abs)
  const factor = 10 ** decimals
  if (text.includes('e')) return sign * Math.round(abs * factor) / factor
  return sign * Number(`${Math.round(Number(`${text}e${decimals}`))}e-${decimals}`)
}

/**
 * The pricing as the walk reads it, or null when it is not usable (what DeliveryZoneFee::isUsable refuses: a known rounding, a
 * non-empty list of tiers with a known type and an amount, and a number as `up_to_km` on every tier but the last).
 */
const resolveUsable = (pricing) => {
  if (!isObject(pricing)) return null
  const included = toNumeric(pricing.included_km)
  if (included === null || !ROUNDINGS.includes(pricing.rounding)) return null
  const { tiers } = pricing
  if (!Array.isArray(tiers) || tiers.length === 0) return null
  const last = tiers.length - 1
  const usable = []
  for (let index = 0; index <= last; index++) {
    const tier = tiers[index]
    if (!isObject(tier) || !TIER_TYPES.includes(tier.type)) return null
    const amount = toNumeric(tier.amount)
    if (amount === null) return null
    let upTo = null
    if (index !== last) {
      upTo = toNumeric(tier.up_to_km)
      if (upTo === null) return null
    }
    usable.push({ type: tier.type, amount, upTo })
  }
  return { included, started: pricing.rounding === 'per_started_km', tiers: usable }
}

/** Where tier `index` ends in the units of the walk (exact km, or started km), null on the open last tier. */
const boundOf = (usable, index) => {
  if (index === usable.tiers.length - 1) return null
  const width = roundTo(usable.tiers[index].upTo - usable.included, 3)
  return usable.started ? Math.ceil(width) : width
}

/**
 * The walk of DeliveryZoneFee::surcharge (same operations, same order, so the same number), with the parts that add up to the surcharge.
 * A fixed tier replaces what the previous tiers added up to, so the parts start again from it.
 */
const walk = (pricing, distanceKm) => {
  const none = { surcharge: 0, parts: [] }
  const km = toNumeric(distanceKm)
  if (km === null || km >= UNMEASURABLE_KM) return none
  const usable = resolveUsable(pricing)
  if (!usable) return none

  const distance = roundTo(km, 3)
  const beyond = roundTo(distance - usable.included, 3)
  if (beyond <= 0) return none
  const x = usable.started ? Math.ceil(beyond) : beyond

  let tierStart = 0
  let startSurcharge = 0
  let parts = []
  for (let index = 0; index < usable.tiers.length; index++) {
    const tier = usable.tiers[index]
    const bound = boundOf(usable, index)
    const reached = bound === null || x <= bound
    const covered = (reached ? x : bound) - tierStart
    if (tier.type === 'fixed') {
      parts = [{ type: 'fixed', km: roundTo(covered, 3), amount: tier.amount, subtotal: tier.amount }]
      if (reached) return { surcharge: tier.amount, parts }
      startSurcharge = tier.amount
    } else {
      parts.push({ type: 'per_km', km: roundTo(covered, 3), amount: tier.amount, subtotal: roundTo(covered * tier.amount, 4) })
      if (reached) return { surcharge: startSurcharge + (x - tierStart) * tier.amount, parts }
      startSurcharge = startSurcharge + (bound - tierStart) * tier.amount
    }
    tierStart = bound
  }
  return none
}

/**
 * How a distance pricing charges: 'fixed' (no distance pricing, or a store's "no surcharge"), 'per_km' (one open ended tier that
 * charges per km) or 'tiers' (anything else).
 * @param {Object|null|undefined} pricing
 * @returns {'fixed'|'per_km'|'tiers'}
 */
export const pricingMode = (pricing) => {
  if (!isObject(pricing) || !Array.isArray(pricing.tiers) || pricing.tiers.length === 0) return 'fixed'
  const [tier] = pricing.tiers
  if (pricing.tiers.length === 1 && isObject(tier) && isBlank(tier.up_to_km) && tier.type === 'per_km') return 'per_km'
  return 'tiers'
}

/**
 * The distance pricing that charges `amount` per km beyond the first `includedKm`: one open ended tier. Numbers given as text are
 * converted; anything that is not a number is left as it is for validateDistancePricing to name.
 * @param {{ includedKm, amount, rounding?: 'proportional'|'per_started_km' }} params `rounding` is 'proportional' when omitted
 * @returns {{ included_km, rounding, tiers: [{ up_to_km: null, type: 'per_km', amount }] }}
 */
export const buildPerKmPricing = ({ includedKm, amount, rounding } = {}) => ({
  included_km: numberOrRaw(includedKm),
  rounding: rounding || 'proportional',
  tiers: [{ up_to_km: null, type: 'per_km', amount: numberOrRaw(amount) }]
})

/**
 * The amount a distance adds to the price of the zone: the same number as api-core's DeliveryZoneFee::surcharge. 0 for no pricing, a
 * pricing the API would not use, an unknown distance or one that is not beyond the included km.
 * @param {Object|null} pricing
 * @param {number|string|null} distanceKm distance in km (rounded to 3 decimals like the API does)
 * @returns {number}
 */
export const computeDistanceSurcharge = (pricing, distanceKm) => walk(pricing, distanceKm).surcharge

/**
 * The surcharge of a distance and what it is made of, for the text of a simulator. `parts` are the pieces that add up to `surcharge`, in
 * order: `per_km` (`km` charged at `amount` per km, `subtotal` = km * amount) and `fixed` (the range price: `km` is how far into the
 * range the distance is, `subtotal` = `amount`). A fixed range replaces what the earlier tiers added up to, so they are not listed
 * before it. With `per_started_km` the `km` are the started km charged. No parts when nothing is charged.
 * @param {Object|null} pricing
 * @param {number|string|null} distanceKm
 * @returns {{ surcharge: number, parts: Array<{ type: 'per_km'|'fixed', km: number, amount: number, subtotal: number }> }}
 */
export const explainDistanceSurcharge = (pricing, distanceKm) => walk(pricing, distanceKm)

/**
 * Whether the fee goes down somewhere as the distance grows: a fixed range that costs less than what the tiers before it add up to at
 * their end (a fixed range is a range price, not an addition). The API accepts it; it is a warning for the editor, not an error.
 * @param {Object|null} pricing
 * @returns {boolean}
 */
export const hasDecreasingFee = (pricing) => {
  const usable = resolveUsable(pricing)
  if (!usable) return false
  let tierStart = 0
  let startSurcharge = 0
  for (let index = 0; index < usable.tiers.length; index++) {
    const tier = usable.tiers[index]
    if (tier.type === 'fixed' && tier.amount < startSurcharge) return true
    const bound = boundOf(usable, index)
    if (bound === null) break
    startSurcharge = tier.type === 'fixed' ? tier.amount : startSurcharge + (bound - tierStart) * tier.amount
    tierStart = bound
  }
  return false
}

// the message of each problem: i18n key and its English text, the same ones whatever field they are about
const MESSAGES = {
  NOT_ALLOWED: ['DISTANCE_PRICING_NOT_ALLOWED', 'Distance pricing is only available on circle, polygon and everywhere zones.'],
  INVALID: ['DISTANCE_PRICING_INVALID', 'The distance pricing is not valid.'],
  TIERS_INVALID: ['DISTANCE_PRICING_TIERS_INVALID', 'Add at least one price range.'],
  TIER_INVALID: ['DISTANCE_PRICING_TIER_INVALID', 'This price range is not valid.'],
  TOO_MANY_TIERS: ['DISTANCE_PRICING_TOO_MANY_TIERS', `A zone can have at most ${MAX_TIERS} price ranges.`],
  EMPTY: ['DISTANCE_PRICING_EMPTY', 'Add at least one price range, or remove the distance pricing.'],
  ALL_ZERO: ['DISTANCE_PRICING_ALL_ZERO', 'At least one price range must charge something.'],
  ROUNDING_INVALID: ['DISTANCE_PRICING_ROUNDING_INVALID', 'Choose how the distance is counted: by started km or proportional.'],
  TYPE_INVALID: ['DISTANCE_PRICING_TYPE_INVALID', 'Choose a price per km or a fixed price.'],
  UP_TO_REQUIRED: ['DISTANCE_PRICING_UP_TO_REQUIRED', 'Enter where this price range ends.'],
  LAST_TIER_OPEN: ['DISTANCE_PRICING_LAST_TIER_OPEN', 'The last price range has no end.'],
  AFTER_INCLUDED: ['DISTANCE_PRICING_UP_TO_AFTER_INCLUDED', 'The first price range must end after the included km.'],
  AFTER_PREVIOUS: ['DISTANCE_PRICING_UP_TO_AFTER_PREVIOUS', 'Each price range must end after the previous one.'],
  KM_REQUIRED: ['DISTANCE_PRICING_KM_REQUIRED', 'Enter a distance in km.'],
  KM_INVALID: ['DISTANCE_PRICING_KM_INVALID', `The distance must be a number from 0 to ${MAX_KM} km.`],
  KM_DECIMALS: ['DISTANCE_PRICING_KM_DECIMALS', `The distance can have at most ${KM_DECIMALS} decimals.`],
  AMOUNT_REQUIRED: ['DISTANCE_PRICING_AMOUNT_REQUIRED', 'Enter an amount.'],
  AMOUNT_INVALID: ['DISTANCE_PRICING_AMOUNT_INVALID', `The amount must be a number from 0 to ${MAX_AMOUNT.toLocaleString('en-US')}.`],
  AMOUNT_DECIMALS: ['DISTANCE_PRICING_AMOUNT_DECIMALS', `The amount can have at most ${AMOUNT_DECIMALS} decimals.`]
}

/**
 * What is wrong with a distance pricing, with the rules of api-core's DistancePricingValidator: included_km from 0 to 1000 with at most
 * 3 decimals; at most 10 tiers; `rounding` when there are tiers; every tier with a type (`per_km`|`fixed`) and an amount from 0 to
 * 1,000,000 with at most 4 decimals; `up_to_km` increasing (the first above included_km, none over 1000) and null on the last tier only;
 * not every amount 0; no empty configuration (a store's link may have one, `link: true`); only on zone types 1, 2 and 4.
 * Numbers may come as text (an input's value). Nothing to validate (null, undefined) is valid.
 *
 * @param {Object|null|undefined} pricing
 * @param {{ zoneType?: number|string, link?: boolean }} [options] `zoneType`: the type of the zone, checked when given; `link`: it is
 *   the pricing of a store's link to a shared zone, where `NO_SURCHARGE` (no tiers) is allowed
 * @returns {Array<{ path: string, key: string, fallback: string }>} `path` is where the problem is (`included_km`, `rounding`, `tiers`,
 *   `tiers.1.up_to_km`, `tiers.1.type`, `tiers.1.amount`, `distance_pricing` for the whole object); `key` an i18n key; `fallback` its English text
 */
export const validateDistancePricing = (pricing, { zoneType, link = false } = {}) => {
  const errors = []
  const add = (path, message) => errors.push({ path, key: message[0], fallback: message[1] })
  if (pricing === null || pricing === undefined) return errors
  if (!isBlank(zoneType) && !DISTANCE_PRICING_TYPES.includes(Number(zoneType))) {
    add('distance_pricing', MESSAGES.NOT_ALLOWED)
    return errors
  }
  if (!isObject(pricing)) {
    add('distance_pricing', MESSAGES.INVALID)
    return errors
  }

  // the number at `path` within [0, max] with at most `decimals` decimals, or null (with the problem added)
  const readNumber = (value, path, kind, max, decimals) => {
    if (isBlank(value)) {
      add(path, MESSAGES[`${kind}_REQUIRED`])
      return null
    }
    const number = toNumeric(value)
    if (number === null || number < 0 || number > max) {
      add(path, MESSAGES[`${kind}_INVALID`])
      return null
    }
    if (Math.abs(roundTo(number, decimals) - number) > 1e-9) {
      add(path, MESSAGES[`${kind}_DECIMALS`])
      return null
    }
    return number
  }

  const included = readNumber(pricing.included_km, 'included_km', 'KM', MAX_KM, KM_DECIMALS)

  const { tiers } = pricing
  let list = null
  if (!Array.isArray(tiers)) {
    add('tiers', MESSAGES.TIERS_INVALID)
  } else if (tiers.length > MAX_TIERS) {
    add('tiers', MESSAGES.TOO_MANY_TIERS)
  } else {
    list = tiers
  }

  if (!isBlank(pricing.rounding) ? !ROUNDINGS.includes(pricing.rounding) : (list !== null && list.length > 0)) {
    add('rounding', MESSAGES.ROUNDING_INVALID)
  }

  const amounts = []
  if (list !== null && list.length === 0 && !link) add('tiers', MESSAGES.EMPTY)
  if (list !== null) {
    let previous = included
    const last = list.length - 1
    list.forEach((tier, index) => {
      const path = `tiers.${index}`
      if (!isObject(tier)) {
        add(path, MESSAGES.TIER_INVALID)
        return
      }
      if (index === last) {
        if (!isBlank(tier.up_to_km)) add(`${path}.up_to_km`, MESSAGES.LAST_TIER_OPEN)
      } else if (isBlank(tier.up_to_km)) {
        add(`${path}.up_to_km`, MESSAGES.UP_TO_REQUIRED)
      } else {
        const upTo = readNumber(tier.up_to_km, `${path}.up_to_km`, 'KM', MAX_KM, KM_DECIMALS)
        if (upTo !== null) {
          if (index === 0 && included !== null && upTo <= included) add(`${path}.up_to_km`, MESSAGES.AFTER_INCLUDED)
          else if (index > 0 && previous !== null && upTo <= previous) add(`${path}.up_to_km`, MESSAGES.AFTER_PREVIOUS)
          previous = upTo
        }
      }
      if (!TIER_TYPES.includes(tier.type)) add(`${path}.type`, MESSAGES.TYPE_INVALID)
      amounts.push(readNumber(tier.amount, `${path}.amount`, 'AMOUNT', MAX_AMOUNT, AMOUNT_DECIMALS))
    })
  }

  // tiers that all charge 0 never add anything: an empty configuration in disguise
  if (errors.length === 0 && amounts.length > 0 && amounts.every(amount => amount === 0)) add('tiers', MESSAGES.ALL_ZERO)
  return errors
}

/**
 * The object to send to the API: numbers as numbers (an input gives text), the keys in the API's order (`included_km`, `rounding`,
 * `tiers`; each tier `up_to_km`, `type`, `amount`), a blank `up_to_km` as null, a missing `rounding` left out and any other key
 * dropped. Values that are not numbers are left as they are, so validate first. It does not decide whether the object is empty: a
 * zone sends null instead of `NO_SURCHARGE`, a store's link sends it. The input is not changed.
 * @param {Object|null|undefined} pricing
 * @returns {Object|null} null when there is no pricing (null, undefined, not an object)
 */
export const normalizeDistancePricingForSave = (pricing) => {
  if (!isObject(pricing)) return null
  const normalized = { included_km: numberOrRaw(pricing.included_km) }
  if (!isBlank(pricing.rounding)) normalized.rounding = pricing.rounding
  normalized.tiers = (Array.isArray(pricing.tiers) ? pricing.tiers : []).map(tier => (
    isObject(tier)
      ? { up_to_km: isBlank(tier.up_to_km) ? null : numberOrRaw(tier.up_to_km), type: tier.type, amount: numberOrRaw(tier.amount) }
      : tier
  ))
  return normalized
}
