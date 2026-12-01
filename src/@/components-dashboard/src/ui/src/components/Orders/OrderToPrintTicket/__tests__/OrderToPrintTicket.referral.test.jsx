/* eslint-disable import/first */
// the printable ticket splits a referral discount out of «Discount» like the panel bill does.
import React from 'react'
import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useConfig: () => [{ configs: {} }],
  useLanguage: () => [null, (_key, fallback) => fallback],
  useUtils: () => [{
    parseDate: value => value,
    parseNumber: value => value,
    parsePrice: value => `$${Number(value ?? 0).toFixed(2)}`
  }]
}))

vi.mock('../../../../utils', () => ({
  getCurrenySymbol: () => '$',
  verifyDecimals: value => value,
  getTaxAmount: tax => tax?.summary?.tax ?? 0,
  getTaxesByTarget: () => [],
  getTaxKey: (_tax, index) => index,
  shouldShowTaxBillRow: () => true,
  shouldShowTaxRate: () => true,
  getFeeAmount: fee => fee?.summary?.fee ?? 0,
  getFeeKey: (_fee, index) => index,
  shouldShowFeeItem: () => true,
  shouldShowFeeRateDetails: () => true
}))

import { OrderToPrintTicket } from '..'

const referral = { name: 'Referral', role: 'inviter', amount: 8, applied: true }

const order = (summary = {}) => ({
  id: 84,
  status: 1,
  delivery_type: 1,
  currency: 'USD',
  paymethod: { name: 'Cash' },
  customer: { name: 'Ada' },
  business: { name: 'Store' },
  products: [],
  taxes: [],
  fees: [],
  offers: [],
  tax_type: 2,
  summary: { subtotal: 20, discount: 0, tax: 0, service_fee: 0, driver_tip: 0, total: 20, ...summary }
})

const mount = (o) => renderWithProviders(
  <OrderToPrintTicket order={o} getOrderStatus={() => ({ value: 'Pending' })} />
)

const amountOf = (label) => screen.getByText(label, { exact: true }).nextElementSibling

describe('OrderToPrintTicket · referral discount', () => {
  it('prints only «Referral discount» when the whole discount is the referral', () => {
    mount(order({ discount: 8, total: 12, referral }))
    expect(amountOf('Referral discount')).toHaveTextContent('- $8.00')
    expect(screen.queryByText('Discount', { exact: true })).toBeNull()
  })

  it('prints the coupon part as «Discount» and the referral on its own line', () => {
    mount(order({ discount: 13, total: 7, referral }))
    expect(amountOf('Discount')).toHaveTextContent('- $5.00')
    expect(amountOf('Referral discount')).toHaveTextContent('- $8.00')
  })

  it('keeps the plain «Discount» line without a referral', () => {
    mount(order({ discount: 8, total: 12 }))
    expect(amountOf('Discount')).toHaveTextContent('- $8.00')
    expect(screen.queryByText('Referral discount')).toBeNull()
  })
})
