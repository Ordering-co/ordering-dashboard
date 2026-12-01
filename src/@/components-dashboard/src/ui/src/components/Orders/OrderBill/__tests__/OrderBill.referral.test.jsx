/* eslint-disable import/first */
// a referral discount gets its own «Referral discount» row; the rest of the discount (coupon/offer) stays «Discount».
import React from 'react'
import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useSession: () => [{ user: { id: 1, level: 0 } }],
  useConfig: () => [{ configs: {} }],
  useLanguage: () => [null, (_key, fallback) => fallback],
  useUtils: () => [{
    parseNumber: value => value,
    parsePrice: value => `$${Number(value ?? 0).toFixed(2)}`
  }]
}))

vi.mock('../../../Shared', () => ({
  Alert: () => null,
  Confirm: () => null,
  FeeBillRows: () => null,
  Modal: () => null,
  TaxBillRows: () => null
}))

import { OrderBill } from '..'
import { getReferralDiscountSplit } from '../referralDiscount'

const referral = (amount = 8) => ({ name: 'Referral', role: 'invitee', amount, applied: true })

const order = (summary = {}, extra = {}) => ({
  id: 1,
  currency: 'USD',
  delivery_type: 1,
  products: [{ id: 1, type: 'food' }],
  paymethod: { gateway: 'cash', name: 'Cash' },
  summary: { subtotal: 20, discount: 0, subtotal_with_discount: 20, total: 20, ...summary },
  tax_type: 2,
  taxes: [],
  fees: [],
  offers: [],
  payment_events: [],
  ...extra
})

const mount = (o) => renderWithProviders(
  <OrderBill variant='panel' order={o} actionStatus={{ loading: false }} viewOnly />
)

const amountOf = (label) => within(screen.getByText(label).closest('tr')).getAllByRole('cell')[1]

describe('getReferralDiscountSplit', () => {
  it('splits the referral amount out of the discount', () => {
    expect(getReferralDiscountSplit(order({ discount: 13, referral: referral(8) }))).toEqual({ referralAmount: 8, otherDiscount: 5 })
  })

  it('ignores a referral that was not applied or is zero', () => {
    expect(getReferralDiscountSplit(order({ discount: 8, referral: { ...referral(8), applied: false } }))).toEqual({ referralAmount: 0, otherDiscount: 8 })
    expect(getReferralDiscountSplit(order({ discount: 8, referral: referral(0) }))).toEqual({ referralAmount: 0, otherDiscount: 8 })
  })
})

describe('OrderBill · referral discount row', () => {
  it('shows only «Referral discount» when the whole discount is the referral', () => {
    mount(order({ discount: 8, subtotal_with_discount: 12, total: 12, referral: referral(8) }))
    expect(amountOf('Referral discount')).toHaveTextContent('- $8.00')
    expect(screen.queryByText('Discount')).toBeNull()
  })

  it('shows the coupon part as «Discount» and the referral on its own row', () => {
    mount(order({ discount: 13, subtotal_with_discount: 7, total: 7, referral: referral(8) }))
    expect(amountOf('Discount')).toHaveTextContent('- $5.00')
    expect(amountOf('Referral discount')).toHaveTextContent('- $8.00')
  })

  it('keeps the plain «Discount» row without a referral', () => {
    mount(order({ discount: 8, subtotal_with_discount: 12, total: 12 }))
    expect(amountOf('Discount')).toHaveTextContent('- $8.00')
    expect(screen.queryByText('Referral discount')).toBeNull()
  })
})
