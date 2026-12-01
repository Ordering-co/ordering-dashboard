import { describe, expect, it } from 'vitest'
import { allowedInvites, canSubmitReturn, clampInviteGrant, clampSimulatorOrders, deliveryEventFor, extraInviteEveryOrders, inviteSlotProgression, nearestProgressStop, nextInviteAt, nextInviteGrant, nextTierOrders, progressionStage, progressionStops, referralActivationErrors, referralFailure, referralFormSnapshot, referralSaveErrors, returnableReward, SIMULATOR_ORDER_LIMIT, simulatorMaxOrders, sortedTierSlots, spokenReferralError, stepProgressOrders, uniqueSentences, updateTierGrant, updateTierOrders, valueKindFor } from './activation'

const complete = {
  coupon_mode: 'combinable',
  max_discount_returns: 1,
  participants: {
    inviter: { reward_type: 'discount', value: 8, value_kind: 'amount', delivery_event: 'checkout', expires_in_days: 30 },
    invitee: { reward_type: 'discount', value: 5, value_kind: 'amount', delivery_event: 'checkout', expires_in_days: 14, eligibility: 'new_account' }
  }
}

describe('referral form snapshot', () => {
  const saved = {
    coupon_mode: 'combinable',
    max_discount_returns: 1,
    extra_invite_every_orders: 5,
    extra_invites_granted: 1,
    participants: complete.participants
  }
  const tiers = [{ id: 4, position: 1, completed_orders_required: 0, invites_granted: 1 }]

  it('treats the same saved values as unchanged when the form holds them as text', () => {
    const edited = {
      ...saved,
      max_discount_returns: '1',
      participants: {
        inviter: { ...saved.participants.inviter, value: '8' },
        invitee: saved.participants.invitee
      }
    }
    expect(referralFormSnapshot(edited, tiers)).toBe(referralFormSnapshot(saved, tiers))
  })

  it('changes when a reward value or an invite slot changes', () => {
    const edited = {
      ...saved,
      participants: {
        ...saved.participants,
        inviter: { ...saved.participants.inviter, value: 9 }
      }
    }
    expect(referralFormSnapshot(edited, tiers)).not.toBe(referralFormSnapshot(saved, tiers))
    expect(referralFormSnapshot(saved, [{ completed_orders_required: 2, invites_granted: 1 }])).not.toBe(referralFormSnapshot(saved, tiers))
  })
})

describe('referral program activation', () => {
  it('blocks activation when a participant reward is missing', () => {
    expect(referralActivationErrors({ ...complete, participants: { inviter: {}, invitee: complete.participants.invitee } })).toEqual(
      expect.arrayContaining(['referral_program.inviter.reward_type'])
    )
  })

  it('allows activation when both participants are defined', () => {
    expect(referralActivationErrors(complete)).toEqual([])
  })

  it('refuses a chosen reward of zero, empty, or negative, and a coupon without days', () => {
    const coupon = {
      status: 'active',
      ...complete,
      participants: {
        inviter: { ...complete.participants.inviter, reward_type: 'coupon', expires_in_days: 14 },
        invitee: { ...complete.participants.invitee, reward_type: 'coupon', value: 100, expires_in_days: 31 }
      }
    }
    expect(referralSaveErrors({ ...coupon, participants: { ...coupon.participants, invitee: { ...coupon.participants.invitee, value: '' } } })).toEqual(
      ['referral_program.invitee.value']
    )
    expect(referralSaveErrors({ ...coupon, participants: { ...coupon.participants, invitee: { ...coupon.participants.invitee, value: 0 } } })).toEqual(
      ['referral_program.invitee.value']
    )
    expect(referralSaveErrors({ ...coupon, participants: { ...coupon.participants, invitee: { ...coupon.participants.invitee, value: -5 } } })).toEqual(
      ['referral_program.invitee.value']
    )
    expect(referralSaveErrors({ ...coupon, participants: { ...coupon.participants, invitee: { ...coupon.participants.invitee, expires_in_days: '' } } })).toEqual(
      ['referral_program.invitee.expires_in_days']
    )
  })

  it('refuses a negative or non-numeric minimum purchase and accepts empty or zero', () => {
    const withMinimum = (minimum) => ({
      status: 'draft',
      participants: { inviter: { reward_type: '' }, invitee: { reward_type: 'coupon', value: 5, expires_in_days: 7, minimum_subtotal: minimum } }
    })
    expect(referralSaveErrors(withMinimum(-1))).toEqual(['referral_program.invitee.minimum_subtotal'])
    expect(referralSaveErrors(withMinimum('abc'))).toEqual(['referral_program.invitee.minimum_subtotal'])
    expect(referralSaveErrors(withMinimum(''))).toEqual([])
    expect(referralSaveErrors(withMinimum(null))).toEqual([])
    expect(referralSaveErrors(withMinimum(0))).toEqual([])
    expect(referralSaveErrors(withMinimum('12.5'))).toEqual([])
    expect(referralActivationErrors({ ...complete, participants: { ...complete.participants, inviter: { ...complete.participants.inviter, minimum_subtotal: -2 } } })).toContain('referral_program.inviter.minimum_subtotal')
  })

  it('maps an API minimum purchase failure to its field', () => {
    const t = (_key, fallback) => fallback
    expect(referralFailure('API_VALIDATION_ERROR_MIN_NUMERIC', ['participants.inviter.minimum_subtotal.min'], t)).toEqual({
      codes: ['referral_program.inviter.minimum_subtotal'],
      message: null
    })
  })

  it('does not block a draft that has not chosen a reward', () => {
    expect(referralSaveErrors({
      status: 'draft',
      participants: { inviter: { reward_type: '' }, invitee: { reward_type: '' } }
    })).toEqual([])
  })

  it('never shows a raw API key', () => {
    const t = (_key, fallback) => fallback
    expect(referralFailure('API_VALIDATION_ERROR_MIN_NUMERIC', ['participants.invitee.value.min'], t)).toEqual({
      codes: ['referral_program.invitee.value'],
      message: null
    })
    expect(referralFailure('API_VALIDATION_ERROR_MAX_NUMERIC', ['something.else'], t)).toEqual({
      codes: ['something.else'],
      message: 'Something went wrong. Try again.'
    })
    expect(spokenReferralError('The referral program is already active.', t)).toBe('The referral program is already active.')
  })

  it('keeps one copy of a validation sentence repeated for both sides', () => {
    const repeated = 'Each reward value must be greater than zero before the program can be activated. A coupon or a discount needs an expiry in days before the program can be activated. Each reward value must be greater than zero before the program can be activated. A coupon or a discount needs an expiry in days before the program can be activated.'
    expect(uniqueSentences(repeated)).toEqual([
      'Each reward value must be greater than zero before the program can be activated.',
      'A coupon or a discount needs an expiry in days before the program can be activated.'
    ])
  })
})

describe('referral reward rules', () => {
  it('assigns the delivery event the checkout actually uses', () => {
    expect(deliveryEventFor('invitee', 'discount')).toBe('checkout')
    expect(deliveryEventFor('invitee', 'coupon')).toBe('order_completed')
    expect(deliveryEventFor('invitee', 'credit_point')).toBe('order_completed')
    expect(deliveryEventFor('inviter', 'discount')).toBe('order_completed')
    expect(deliveryEventFor('inviter', 'cash')).toBe('order_completed')
  })

  it('keeps wallet rewards on a fixed amount', () => {
    expect(valueKindFor('credit_point', 'percentage')).toBe('amount')
    expect(valueKindFor('cash', 'percentage')).toBe('amount')
    expect(valueKindFor('discount', 'percentage')).toBe('percentage')
  })
})

describe('referral tiers', () => {
  it('edits one tier without replacing the others', () => {
    const tiers = [{ position: 1, completed_orders_required: 0 }, { position: 2, completed_orders_required: 2 }]
    expect(updateTierOrders(tiers, 1, 5)).toEqual([
      { position: 1, completed_orders_required: 0 },
      { position: 2, completed_orders_required: 5 }
    ])
    expect(updateTierGrant(tiers, 0, 4)[0].invites_granted).toBe(4)
  })
})

describe('invite slot progression', () => {
  const tiers = [
    { completed_orders_required: 5 },
    { completed_orders_required: 0 },
    { completed_orders_required: 2 }
  ]

  it('starts the next slot one order after the highest threshold', () => {
    expect(nextTierOrders(tiers)).toBe(6)
    expect(nextTierOrders([])).toBe(0)
  })

  it('sorts thresholds from lowest to highest without moving the saved row', () => {
    expect(sortedTierSlots(tiers).map((slot) => slot.index)).toEqual([1, 2, 0])
  })

  it('builds the same ranges the allowance uses for 0, 2 and 5', () => {
    expect(inviteSlotProgression(tiers, 5)).toEqual([
      { kind: 'range', from: 0, to: 1, invites: 1 },
      { kind: 'range', from: 2, to: 4, invites: 2 },
      { kind: 'range', from: 5, to: 9, invites: 3 },
      { kind: 'extra', from: 10, every: 5, first: 4, second: 5 }
    ])
  })

  it('keeps the last total when extra invites are off', () => {
    expect(inviteSlotProgression(tiers, 0)).toEqual([
      { kind: 'range', from: 0, to: 1, invites: 1 },
      { kind: 'range', from: 2, to: 4, invites: 2 },
      { kind: 'range', from: 5, to: null, invites: 3 }
    ])
    expect(inviteSlotProgression([], 5)).toEqual([])
  })

  it('counts invites the same way the backend allowance does', () => {
    expect(allowedInvites(0, tiers, 5)).toBe(1)
    expect(allowedInvites(1, tiers, 5)).toBe(1)
    expect(allowedInvites(2, tiers, 5)).toBe(2)
    expect(allowedInvites(4, tiers, 5)).toBe(2)
    expect(allowedInvites(5, tiers, 5)).toBe(3)
    expect(allowedInvites(9, tiers, 5)).toBe(3)
    expect(allowedInvites(10, tiers, 5)).toBe(4)
    expect(allowedInvites(15, tiers, 5)).toBe(5)
    expect(allowedInvites(100, tiers, 0)).toBe(3)
    expect(allowedInvites(10, [], 5)).toBe(0)
  })

  it('points at the next unlock and stops when the cap is fixed', () => {
    expect(nextInviteAt(0, tiers, 5)).toBe(2)
    expect(nextInviteAt(5, tiers, 5)).toBe(10)
    expect(nextInviteAt(12, tiers, 5)).toBe(15)
    expect(nextInviteAt(5, tiers, 0)).toBe(null)
    expect(allowedInvites(1000, tiers, 5)).toBe(202)
    const custom = [
      { completed_orders_required: 0, invites_granted: 2 },
      { completed_orders_required: 5, invites_granted: 4 },
      { completed_orders_required: 2, invites_granted: 1 }
    ]
    expect(allowedInvites(0, custom, 5, 3)).toBe(2)
    expect(allowedInvites(2, custom, 5, 3)).toBe(3)
    expect(allowedInvites(5, custom, 5, 3)).toBe(7)
    expect(allowedInvites(10, custom, 5, 3)).toBe(10)
    expect(allowedInvites(15, custom, null, 3)).toBe(7)
    expect(nextInviteGrant(0, custom, 5, 3)).toBe(1)
    expect(nextInviteGrant(5, custom, 5, 3)).toBe(3)
    expect(nextInviteGrant(5, custom, 0, 3)).toBe(null)
    expect(clampInviteGrant(150)).toBe(100)
    expect(clampInviteGrant('')).toBe(1)
    expect(simulatorMaxOrders(tiers, 5)).toBe(20)
    expect(simulatorMaxOrders(tiers, 0)).toBe(15)
    expect(progressionStops(tiers, 4)).toEqual({ stops: [0, 2, 5, 9, 13, 17], max: 17, every: 4 })
    expect(progressionStops(tiers, 0).stops).toEqual([0, 2, 5])
    expect(progressionStage(0, tiers, 4)).toMatchObject({ recurring: false, currentSlot: 1, totalSlots: 3 })
    expect(progressionStage(6, tiers, 4)).toMatchObject({ recurring: true, currentSlot: 3, every: 4 })
    expect(progressionStage(6, tiers, 0)).toMatchObject({ recurring: false, currentSlot: 3 })
    const stops = progressionStops(tiers, 5).stops
    expect(nearestProgressStop(4, stops)).toBe(5)
    expect(nearestProgressStop(1, stops)).toBe(0)
    expect(stepProgressOrders(0, stops, 1)).toBe(2)
    expect(stepProgressOrders(2, stops, 1)).toBe(5)
    expect(stepProgressOrders(1000, stops, 1)).toBe(1001)
    expect(stepProgressOrders(1000, stops, -1)).toBe(999)
    expect(clampSimulatorOrders('50000000000000000000')).toBe(SIMULATOR_ORDER_LIMIT)
    expect(stepProgressOrders(SIMULATOR_ORDER_LIMIT, stops, 1)).toBe(SIMULATOR_ORDER_LIMIT)
  })

  it('saves 0 as no extra step', () => {
    expect(extraInviteEveryOrders(0)).toBe(null)
    expect(extraInviteEveryOrders('')).toBe(null)
    expect(extraInviteEveryOrders(5)).toBe(5)
  })
})

describe('referral return', () => {
  const reward = { id: 4, reward_type: 'discount', reserved_order_id: 9, status: 'pending' }

  it('finds the reserved discount', () => {
    expect(returnableReward([{ reward_type: 'cash', status: 'pending' }, reward])?.id).toBe(4)
  })

  it('blocks a return without a reason', () => {
    expect(canSubmitReturn(reward, '   ')).toBe(false)
    expect(canSubmitReturn(reward, 'Order was cancelled')).toBe(true)
    expect(canSubmitReturn(null, 'Order was cancelled')).toBe(false)
  })
})
