import React from 'react'
import { INVITE_GRANT_LIMIT } from '../../../../../components/Referrals/activation'

export const REWARD_TYPES = [
  ['', 'Select reward'],
  ['credit_point', 'Wallet credits'],
  ['cash', 'Wallet cashback'],
  ['coupon', 'Coupon'],
  ['discount', 'Discount']
]
export const VALUE_KINDS = [['amount', 'Amount'], ['percentage', 'Percentage']]
export const ELIGIBILITY = [['', 'Select eligibility'], ['new_account', 'New account'], ['no_prior_valid_order', 'No prior valid order']]
export const WALLETS = ['credit_point', 'cash']

export const fill = (text, values) => Object.entries(values).reduce(
  (current, [token, value]) => current.replaceAll(token, String(value)),
  text
)

// A translated template whose numbers are figures (Pagination's rangeLabel): «Showing _from_–_to_ of _total_»
export const fillFigures = (template, values, figure) => template.split(/(_[a-z]+_)/).map((part, index) => {
  const name = part.match(/^_([a-z]+)_$/)?.[1]
  return name && values[name] !== undefined ? <React.Fragment key={index}>{figure(values[name])}</React.Fragment> : part
})

export const renderMarked = (text) => String(text).split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
  part.startsWith('**') && part.endsWith('**')
    ? <strong key={index}>{part.slice(2, -2)}</strong>
    : <React.Fragment key={index}>{part}</React.Fragment>
))

export const changeGrant = (raw, onChange) => {
  if (raw === '') {
    onChange('')
    return
  }
  if (/^\d+$/.test(raw)) onChange(String(Math.min(INVITE_GRANT_LIMIT, Number(raw))))
}

export const personName = (person) => [person?.name, person?.lastname].filter(Boolean).join(' ')

// One status for a list row. `family` is a Product status family (Status.jsx).
export const listStatus = (status, t) => {
  if (status === 'no_order') return { family: 'pending', label: t('REFERRAL_STATUS_NO_ORDER', 'No order') }
  if (status === 'expired') return { family: 'cancel', label: t('REFERRAL_STATUS_EXPIRED', 'Expired') }
  if (status === 'returned') return { family: 'review', label: t('REFERRAL_STATUS_RETURNED', 'Returned') }
  if (status === 'pending') return { family: 'pending', label: t('REFERRAL_STATUS_PENDING', 'Pending') }
  if (status === 'used') return { family: 'done', label: t('REFERRAL_STATUS_USED', 'Used') }
  if (status === 'delivered') return { family: 'done', label: t('REFERRAL_STATUS_DELIVERED', 'Delivered') }
  if (!status) return null
  return { family: 'pending', label: String(status) }
}

export const formatWhen = (value, parseDate) => {
  if (value == null || value === '' || typeof parseDate !== 'function') return ''
  return parseDate(value) || ''
}

export const rewardKindLabel = (type, t) => {
  if (type === 'discount') return t('REFERRAL_TYPE_DISCOUNT', 'Discount')
  if (type === 'coupon') return t('REFERRAL_TYPE_COUPON', 'Coupon')
  if (type === 'credit_point') return t('REFERRAL_TYPE_CREDITS', 'Wallet Credits')
  if (type === 'cash') return t('REFERRAL_TYPE_CASH', 'Wallet Cashback')
  return type || ''
}

const through = (value, format) => {
  const amount = Number(value)
  if (!Number.isFinite(amount) || typeof format !== 'function') return ''
  return format(amount)
}

export const rewardAmount = (item, t, parsePrice, parseNumber) => {
  if (item?.reward_type === 'cash') {
    const template = t('REFERRAL_AMOUNT_CREDITED', '+_amount_ credited').replaceAll('$_amount_', '_amount_')
    return fill(template, { _amount_: through(item.value, parsePrice) })
  }
  if (item?.reward_type === 'credit_point') {
    return fill(t('REFERRAL_AMOUNT_CREDITS', '+_amount_ credits'), { _amount_: through(item.value, parseNumber || parsePrice) })
  }
  if (item?.value_kind === 'percentage') return `${item.value}% off`
  const formatted = through(item?.value, parsePrice)
  return formatted ? `${formatted} off` : ''
}

export const roleLabel = (role, t) => role === 'invitee'
  ? t('REFERRAL_ROLE_INVITEE', 'Invitee')
  : t('REFERRAL_ROLE_INVITER', 'Inviter')

const isExpired = (item) => Boolean(item?.expires_at) && new Date(item.expires_at).getTime() < Date.now()

// `family` is a Product status family (Status.jsx)
export const rewardStatus = (item, t) => {
  const expired = isExpired(item)
  if (item?.status === 'pending' && expired) return { family: 'cancel', label: t('REFERRAL_STATUS_EXPIRED', 'Expired') }
  if (item?.status === 'pending' && item?.reserved_order_id) {
    return {
      family: 'progress',
      label: fill(t('REFERRAL_STATUS_RESERVED', 'Reserved (Order #_id_)'), { _id_: item.reserved_order_id }),
      orderId: item.reserved_order_id
    }
  }
  if (item?.status === 'pending') return { family: 'pending', label: t('REFERRAL_STATUS_PENDING', 'Pending') }
  if (item?.status === 'used') return { family: 'done', label: t('REFERRAL_STATUS_USED', 'Used') }
  if (item?.status === 'delivered') return { family: 'done', label: t('REFERRAL_STATUS_DELIVERED', 'Delivered') }
  return { family: 'pending', label: item?.status || '' }
}

export const rewardFacts = (item, t, cap, when) => {
  const reservedInBadge = item?.status === 'pending' && item?.reserved_order_id != null && !isExpired(item)
  const orderId = item?.qualifying_order_id ?? (reservedInBadge ? null : item?.reserved_order_id)
  const facts = []
  if (orderId != null) {
    facts.push({
      label: t('REFERRAL_META_ORDER', 'Order'),
      value: `#${orderId}`,
      href: `/orders?id=${orderId}`
    })
  }
  if (item?.expires_at) facts.push({ label: t('REFERRAL_META_EXPIRES', 'Expires'), value: when(item.expires_at) })
  if (item?.reward_type === 'discount') {
    const used = item.return_count ?? 0
    facts.push({
      label: t('REFERRAL_META_RESTORES', 'Restores'),
      value: cap == null ? String(used) : fill(t('REFERRAL_RESTORES_OF_SHORT', '_count_ of _max_'), { _count_: used, _max_: cap })
    })
  }
  return facts
}

export const rewardHeading = (person, role, t) => {
  const name = personName(person)
  if (!name) {
    return role === 'invitee'
      ? t('REFERRAL_INVITEE_REWARD', 'Invited person\'s reward')
      : t('REFERRAL_INVITER_REWARD', 'Person inviting\'s reward')
  }
  return fill(t('REFERRAL_NAMED_REWARD', '_name_\'s reward (_role_)'), { _name_: name, _role_: roleLabel(role, t) })
}

export const isReservable = (item) => item?.status === 'pending' && item?.reserved_order_id != null && !isExpired(item)

// The invitee's rewards go first, unless only the inviter has a reward that can still be returned
export const rewardOrder = (detail, selected) => {
  const inviteeRewards = (detail?.rewards || []).filter((item) => item.participant === 'invitee')
  const inviterRewards = (detail?.rewards || []).filter((item) => item.participant === 'inviter')
  const invitee = { role: 'invitee', person: selected?.invitee, items: inviteeRewards }
  const inviter = { role: 'inviter', person: selected?.inviter, items: inviterRewards }
  const inviteeFirst = !(inviteeRewards.every((item) => !isReservable(item)) && inviterRewards.some(isReservable))
  return inviteeFirst ? [invitee, inviter] : [inviter, invitee]
}

export const groupByInviter = (rows) => {
  const groups = []
  const index = new Map()
  rows.forEach((row) => {
    const key = row?.inviter?.id == null ? `missing-${row?.id}` : String(row.inviter.id)
    if (!index.has(key)) {
      const group = { key, inviter: row?.inviter, rows: [] }
      index.set(key, group)
      groups.push(group)
    }
    index.get(key).rows.push(row)
  })
  return groups
}

export const invitedFriends = (count, t) => (
  count === 1
    ? t('REFERRAL_INVITED_FRIEND', '1 invited friend')
    : fill(t('REFERRAL_INVITED_FRIENDS', '_count_ invited friends'), { _count_: count })
)

export const tickLeft = (stop, max) => {
  const ratio = max === 0 ? 0 : stop / max
  return `${ratio * 100}%`
}

const issueDetail = (field, t) => {
  if (field === 'value') return t('REFERRAL_ERROR_VALUE', 'Value must be greater than 0')
  if (field === 'minimum_subtotal') return t('REFERRAL_ERROR_MINIMUM_PURCHASE', 'Minimum purchase must be 0 or more')
  if (field === 'expires_in_days') return t('REFERRAL_ERROR_EXPIRY', 'Expiry must be at least 1 day')
  if (field === 'reward_type') return t('REFERRAL_ERROR_REWARD_TYPE', 'Choose a reward type')
  if (field === 'eligibility') return t('REFERRAL_ERROR_ELIGIBILITY', 'Choose who qualifies')
  if (field === 'value_kind') return t('REFERRAL_ERROR_VALUE_KIND', 'Choose amount or percentage')
  if (field === 'delivery_event') return t('REFERRAL_ERROR_DELIVERY', 'Choose when it is granted')
  if (field === 'coupon_mode') return t('REFERRAL_ERROR_COUPON_MODE', 'Choose how the discount combines with promo coupons')
  if (field === 'max_discount_returns') return t('REFERRAL_ERROR_RETURNS', 'Set the maximum restores')
  if (field === 'inviter') return t('REFERRAL_ERROR_MISSING_INVITER', 'Add the reward for the person inviting')
  if (field === 'invitee') return t('REFERRAL_ERROR_MISSING_INVITEE', 'Add the reward for the invited person')
  return t('REFERRAL_ERROR_FIELD', 'This field needs a value')
}

export const issueLine = (code, t) => {
  const field = code.split('.').pop()
  const detail = issueDetail(field, t)
  if (code.includes('.inviter.') && field !== 'inviter') return `${t('REFERRAL_PERSON_INVITING', 'Person inviting')}: ${detail}`
  if (code.includes('.invitee.') && field !== 'invitee') return `${t('REFERRAL_INVITED_PERSON', 'Invited person')}: ${detail}`
  return detail
}

export const inlineHint = (field, t) => {
  if (field === 'minimum_subtotal') return t('REFERRAL_ERROR_MINIMUM_PURCHASE_INLINE', 'Must be 0 or more')
  if (field === 'value' || field === 'expires_in_days') return t('REFERRAL_ERROR_GT_ZERO', 'Must be greater than 0')
  return issueDetail(field, t)
}
