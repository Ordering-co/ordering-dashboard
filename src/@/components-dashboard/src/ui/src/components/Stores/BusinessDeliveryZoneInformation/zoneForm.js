// The pure part of the delivery zone form (BusinessDeliveryZoneInformation): what a value is when the form has pending changes, how a
// changed key is named for the save bar, and the small pieces of arithmetic the form needs. No React and no text of its own.

export const MAX_TIERS = 10
// money, percentage and distance are typed with decimals and without a thousands separator (main took the text as it was typed)
export const DECIMALS = { useGrouping: false, maximumFractionDigits: 4 }
export const DEFAULT_ROUNDING = 'per_started_km'
// where the simulator starts: far enough from most stores to show the surcharge at work
export const DEFAULT_SIMULATION_KM = 7.9

export const hasOwn = (object, key) => !!object && Object.prototype.hasOwnProperty.call(object, key)

export const isBlank = (value) => value == null || String(value).trim() === ''

export const toNumber = (value) => {
  if (isBlank(value)) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value)

/**
 * The pending value of `key`: `{ has, value }`. The controller keeps the values of a store's link either next to the zone's own
 * (`changes.price`) or under `changes.link` (`changes.link.price`); both are read so the form follows what the controller writes.
 */
export const readPending = (changes, key) => {
  if (hasOwn(changes?.link, key)) return { has: true, value: changes.link[key] }
  if (hasOwn(changes, key)) return { has: true, value: changes[key] }
  return { has: false, value: undefined }
}

// The keys of `changes`, with the ones under `link` taken out to the top.
export const changedKeys = (changes) => {
  const keys = Object.keys(changes || {}).filter(key => key !== 'link')
  if (isPlainObject(changes?.link)) {
    Object.keys(changes.link).forEach(key => { if (!keys.includes(key)) keys.push(key) })
  }
  return keys
}

// the field of the form each key of `changes` belongs to (the save bar names fields, not keys)
export const FIELD_OF_KEY = {
  name: 'name',
  minimum: 'minimum',
  price: 'price',
  price_percentage: 'price_percentage',
  price_percentage_of: 'price_percentage',
  recipient: 'recipient',
  type: 'coverage',
  data: 'coverage',
  circle_center: 'coverage',
  distance_pricing: 'distance_pricing'
}

/** The fields the pending keys belong to, in the order of the form, and how many keys belong to no field of it (snooze, schedule…). */
export const changedFields = (changes, order) => {
  const keys = changedKeys(changes)
  const fields = new Set()
  let others = 0
  keys.forEach(key => {
    if (FIELD_OF_KEY[key]) fields.add(FIELD_OF_KEY[key])
    else others += 1
  })
  return { fields: order.filter(field => fields.has(field)), others }
}

// «3.32», «0.46»: the money of the simulator, with two decimals and no currency (the formula reads better bare)
export const formatAmount = (value) => Number(value).toFixed(2)

// «3», «7.9», «2.125»: km with the decimals they have, up to three
export const formatKm = (value) => String(Number(Number(value).toFixed(3)))

/** A pricing that charges per km after `includedKm`: what the «Base + per km» mode edits. */
export const perKmFrom = (pricing) => {
  const tiers = Array.isArray(pricing?.tiers) ? pricing.tiers : []
  const open = tiers[tiers.length - 1]
  return {
    includedKm: pricing?.included_km ?? 0,
    amount: open?.type === 'per_km' ? open.amount : null,
    rounding: pricing?.rounding || DEFAULT_ROUNDING
  }
}

/** The first pricing of the «By tiers» mode: nothing before the open tier, which still has no amount. */
export const seedTiersPricing = (pricing) => {
  const { includedKm, amount, rounding } = perKmFrom(pricing)
  return { included_km: includedKm, rounding, tiers: [{ up_to_km: null, type: 'per_km', amount }] }
}

/** Where tier `index` starts: the included km for the first one, the end of the previous tier for the others. */
export const tierStart = (pricing, index) => {
  if (index === 0) return pricing?.included_km
  return pricing?.tiers?.[index - 1]?.up_to_km
}

/** Number of tiers a pricing has (0 when it has none). */
export const tierCount = (pricing) => (Array.isArray(pricing?.tiers) ? pricing.tiers.length : 0)
