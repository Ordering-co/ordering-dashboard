const COUPON_MODES = ['combinable', 'exclusive']
const REWARD_TYPES = ['credit_point', 'cash', 'coupon', 'discount']
const VALUE_KINDS = ['amount', 'percentage']
const DELIVERY_EVENTS = ['checkout', 'order_completed']
const ELIGIBILITY = ['new_account', 'no_prior_valid_order']
const TIMED = ['coupon', 'discount']
const WALLET_REWARDS = ['credit_point', 'cash']

export const deliveryEventFor = (role, rewardType) => (
  role === 'invitee' && rewardType === 'discount' ? 'checkout' : 'order_completed'
)

export const valueKindFor = (rewardType, valueKind) => (
  WALLET_REWARDS.includes(rewardType) ? 'amount' : valueKind
)

const minimumSubtotalErrors = (role, participant) => {
  const minimum = participant?.minimum_subtotal
  if (minimum === null || minimum === undefined || minimum === '') return []
  return Number.isFinite(Number(minimum)) && Number(minimum) >= 0 ? [] : [`referral_program.${role}.minimum_subtotal`]
}

const participantErrors = (role, participant) => {
  const errors = []
  const type = participant?.reward_type ?? null
  if (!REWARD_TYPES.includes(type)) errors.push(`referral_program.${role}.reward_type`)
  const value = participant?.value
  if (value === null || value === undefined || value === '' || Number(value) <= 0) {
    errors.push(`referral_program.${role}.value`)
  }
  if (!VALUE_KINDS.includes(participant?.value_kind || 'amount')) errors.push(`referral_program.${role}.value_kind`)
  if (!DELIVERY_EVENTS.includes(participant?.delivery_event ?? null)) errors.push(`referral_program.${role}.delivery_event`)
  const days = participant?.expires_in_days
  if (TIMED.includes(type) && (!Number.isInteger(Number(days)) || Number(days) < 1 || String(days).includes('.'))) {
    errors.push(`referral_program.${role}.expires_in_days`)
  }
  if (role === 'invitee' && !ELIGIBILITY.includes(participant?.eligibility ?? null)) {
    errors.push(`referral_program.${role}.eligibility`)
  }
  errors.push(...minimumSubtotalErrors(role, participant))
  return errors
}

export const uniqueSentences = (message) => {
  const parts = String(message || '').split(/(?<=\.)\s+/).map((part) => part.trim()).filter(Boolean)
  return [...new Set(parts)]
}

const FIELD_ERRORS = new Set(['value', 'expires_in_days', 'minimum_subtotal', 'reward_type', 'eligibility', 'value_kind', 'delivery_event', 'coupon_mode', 'max_discount_returns', 'inviter', 'invitee', 'percentage_above_100'])
const BARE_KEY = /^[A-Z][A-Z0-9_]*$/

export const spokenReferralError = (message, t) => {
  const text = String(message ?? '').trim()
  if (!text || BARE_KEY.test(text)) return t('SOMETHING_WENT_WRONG_TRY_AGAIN', 'Something went wrong. Try again.')
  return text
}

export const referralFieldCodes = (codes) => (codes || []).map((code) => {
  const match = String(code).match(/^participants\.(inviter|invitee)\.(value|expires_in_days|minimum_subtotal)\.(min|numeric|integer)$/)
  if (match) return `referral_program.${match[1]}.${match[2]}`
  return String(code)
})

export const referralFailure = (message, codes, t) => {
  const mapped = referralFieldCodes(codes)
  const fieldOnly = mapped.length > 0 && mapped.every((code) => FIELD_ERRORS.has(code.split('.').pop()))
  return {
    codes: mapped,
    message: fieldOnly ? null : spokenReferralError(message, t)
  }
}

const chosenRewardErrors = (program) => {
  const errors = []
  ;['inviter', 'invitee'].forEach((role) => {
    const participant = program?.participants?.[role]
    errors.push(...minimumSubtotalErrors(role, participant))
    const type = participant?.reward_type ?? null
    if (!REWARD_TYPES.includes(type)) return
    errors.push(...participantErrors(role, participant).filter((code) => (
      code.endsWith('.value') || code.endsWith('.expires_in_days')
    )))
  })
  return errors
}

export const referralSaveErrors = (program) => (
  program?.status === 'active' ? referralActivationErrors(program) : chosenRewardErrors(program)
)

export const referralActivationErrors = (program) => {
  const errors = []
  if (!COUPON_MODES.includes(program?.coupon_mode ?? null)) errors.push('referral_program.coupon_mode')
  const returns = program?.max_discount_returns
  if (returns === null || returns === undefined || returns === '' || !Number.isInteger(Number(returns)) || Number(returns) < 0 || String(returns).includes('.')) {
    errors.push('referral_program.max_discount_returns')
  }
  ;['inviter', 'invitee'].forEach((role) => {
    const participant = program?.participants?.[role]
    if (!participant || typeof participant !== 'object') {
      errors.push(`referral_program.participant.${role}`)
      return
    }
    errors.push(...participantErrors(role, participant))
  })
  return errors
}

export const updateTierOrders = (tiers, index, completedOrders) => (
  tiers.map((tier, position) => (
    position === index ? { ...tier, completed_orders_required: completedOrders } : tier
  ))
)

export const updateTierGrant = (tiers, index, invites) => (
  tiers.map((tier, position) => (
    position === index ? { ...tier, invites_granted: invites } : tier
  ))
)

const wholeOrders = (value) => {
  if (value === '' || value === null || value === undefined) return null
  const orders = Number(value)
  if (!Number.isInteger(orders) || orders < 0) return null
  return orders
}

export const extraInviteEveryOrders = (value) => {
  if (value === '' || value === null || value === undefined) return null
  const every = Number(value)
  if (!Number.isFinite(every) || every === 0) return null
  return every
}

export const nextTierOrders = (tiers) => {
  const orders = (tiers || []).flatMap((tier) => {
    const value = wholeOrders(tier?.completed_orders_required)
    return value === null ? [] : [value]
  })
  return orders.length === 0 ? 0 : Math.max(...orders) + 1
}

export const sortedTierSlots = (tiers) => (
  (tiers || [])
    .map((tier, index) => ({ tier, index, orders: wholeOrders(tier?.completed_orders_required) }))
    .sort((left, right) => {
      if (left.orders === null && right.orders === null) return left.index - right.index
      if (left.orders === null) return 1
      if (right.orders === null) return -1
      if (left.orders !== right.orders) return left.orders - right.orders
      return left.index - right.index
    })
)

export const INVITE_GRANT_LIMIT = 100

export const clampInviteGrant = (value) => {
  const invites = Math.floor(Number(value))
  if (!Number.isFinite(invites) || invites < 1) return 1
  return Math.min(INVITE_GRANT_LIMIT, invites)
}

const optionalNumber = (value) => {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

const participantSnapshot = (participant = {}, role) => {
  const rewardType = participant.reward_type || null
  return {
    reward_type: rewardType,
    value: optionalNumber(participant.value),
    value_kind: valueKindFor(rewardType, participant.value_kind || null),
    minimum_subtotal: optionalNumber(participant.minimum_subtotal),
    delivery_event: deliveryEventFor(role, rewardType),
    expires_in_days: optionalNumber(participant.expires_in_days),
    ...(role === 'invitee' ? { eligibility: participant.eligibility || null } : {})
  }
}

export const referralFormSnapshot = (program, tiers) => JSON.stringify({
  coupon_mode: program?.coupon_mode || null,
  max_discount_returns: optionalNumber(program?.max_discount_returns),
  extra_invite_every_orders: extraInviteEveryOrders(program?.extra_invite_every_orders),
  extra_invites_granted: clampInviteGrant(program?.extra_invites_granted),
  participants: {
    inviter: participantSnapshot(program?.participants?.inviter, 'inviter'),
    invitee: participantSnapshot(program?.participants?.invitee, 'invitee')
  },
  tiers: (tiers || []).map((tier) => ({
    completed_orders_required: optionalNumber(tier.completed_orders_required),
    invites_granted: clampInviteGrant(tier.invites_granted)
  }))
})

const grantedSlots = (tiers) => (
  sortedTierSlots(tiers).flatMap((slot) => (
    slot.orders === null ? [] : [{ orders: slot.orders, invites: clampInviteGrant(slot.tier?.invites_granted) }]
  ))
)

const requiredOrders = (tiers) => grantedSlots(tiers).map((slot) => slot.orders)

const recurringEvery = (extraEvery) => {
  const every = Number(extraEvery)
  return Number.isInteger(every) && every > 0 ? every : 0
}

export const allowedInvites = (completedOrders, tiers, extraEvery, extraInvites = 1) => {
  const completed = Number(completedOrders)
  const slots = grantedSlots(tiers)
  if (!Number.isInteger(completed) || completed < 0 || slots.length === 0) return 0

  let count = slots.reduce((sum, slot) => (completed >= slot.orders ? sum + slot.invites : sum), 0)
  const every = recurringEvery(extraEvery)
  const last = slots[slots.length - 1].orders
  if (every > 0 && completed > last) count += Math.floor((completed - last) / every) * clampInviteGrant(extraInvites)
  return count
}

export const nextInviteAt = (completedOrders, tiers, extraEvery) => {
  const completed = Number(completedOrders)
  const required = requiredOrders(tiers)
  if (!Number.isInteger(completed) || completed < 0 || required.length === 0) return null

  const upcoming = required.find((need) => need > completed)
  if (upcoming !== undefined) return upcoming

  const every = recurringEvery(extraEvery)
  if (every === 0) return null
  const last = required[required.length - 1]
  const passed = Math.max(0, Math.floor((completed - last) / every))
  return last + every * (passed + 1)
}

export const nextInviteGrant = (completedOrders, tiers, extraEvery, extraInvites = 1) => {
  const at = nextInviteAt(completedOrders, tiers, extraEvery)
  if (at === null) return null
  const matching = grantedSlots(tiers).filter((slot) => slot.orders === at)
  if (matching.length > 0) return matching.reduce((sum, slot) => sum + slot.invites, 0)
  return clampInviteGrant(extraInvites)
}

export const progressionStops = (tiers, extraEvery) => {
  const required = requiredOrders(tiers)
  const unique = [...new Set(required)].sort((left, right) => left - right)
  if (unique.length === 0) return { stops: [], max: 0, every: 0 }
  const every = recurringEvery(extraEvery)
  const last = unique[unique.length - 1]
  const recurring = every > 0 ? [1, 2, 3].map((step) => last + every * step) : []
  const stops = [...new Set([...unique, ...recurring])].sort((left, right) => left - right)
  return { stops, max: every > 0 ? last + every * 3 : last + 10, every }
}

export const progressionStage = (completedOrders, tiers, extraEvery) => {
  const required = requiredOrders(tiers)
  const completed = Number(completedOrders)
  const reached = Number.isInteger(completed) ? required.filter((need) => completed >= need).length : 0
  const last = required[required.length - 1]
  const every = recurringEvery(extraEvery)
  return {
    recurring: every > 0 && Number.isInteger(completed) && required.length > 0 && completed > last,
    currentSlot: reached,
    totalSlots: required.length,
    every
  }
}

export const simulatorMaxOrders = (tiers, extraEvery) => progressionStops(tiers, extraEvery).max

export const SIMULATOR_ORDER_LIMIT = 1000000

export const clampSimulatorOrders = (value) => {
  const orders = Math.floor(Number(value))
  if (!Number.isFinite(orders) || orders < 0) return 0
  return Math.min(orders, SIMULATOR_ORDER_LIMIT)
}

export const nearestProgressStop = (value, stops) => {
  const orders = Number(value)
  if (!stops.length || !Number.isFinite(orders)) return 0
  return stops.reduce((closest, stop) => (
    Math.abs(stop - orders) < Math.abs(closest - orders) ? stop : closest
  ))
}

export const stepProgressOrders = (value, stops, direction) => {
  const orders = Number(value)
  if (!Number.isFinite(orders)) return 0
  const last = stops.length ? stops[stops.length - 1] : 0
  if (direction > 0) {
    const next = stops.find((stop) => stop > orders)
    return Math.min(SIMULATOR_ORDER_LIMIT, next === undefined ? orders + 1 : next)
  }
  if (orders > last) return orders - 1
  const previous = [...stops].reverse().find((stop) => stop < orders)
  return previous === undefined ? 0 : previous
}

export const inviteSlotProgression = (tiers, extraEvery, extraInvites = 1) => {
  const slots = grantedSlots(tiers)
  if (slots.length === 0) return []

  const steps = []
  if (slots[0].orders > 0) steps.push({ kind: 'range', from: 0, to: slots[0].orders - 1, invites: 0 })

  let cursor = 0
  let total = 0
  while (cursor < slots.length) {
    const from = slots[cursor].orders
    let end = cursor
    while (end + 1 < slots.length && slots[end + 1].orders === from) end += 1
    for (let index = cursor; index <= end; index += 1) total += slots[index].invites
    const next = slots[end + 1]
    steps.push({ kind: 'range', from, to: next === undefined ? null : next.orders - 1, invites: total })
    cursor = end + 1
  }

  const every = recurringEvery(extraEvery)
  if (every > 0) {
    const last = slots[slots.length - 1].orders
    const grant = clampInviteGrant(extraInvites)
    steps[steps.length - 1].to = last + every - 1
    steps.push({
      kind: 'extra',
      from: last + every,
      every,
      first: total + grant,
      second: total + (grant * 2)
    })
  }

  return steps
}

export const returnableReward = (rewards) => (
  (rewards || []).find((reward) => (
    reward?.reward_type === 'discount' && reward?.reserved_order_id && reward?.status === 'pending'
  )) || null
)

export const canSubmitReturn = (reward, reason) => Boolean(reward) && String(reason || '').trim().length > 0
