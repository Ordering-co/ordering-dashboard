/* eslint-disable import/first */
// redesign F6a (D-15): the amount of a refund (wallet form and plugin partial refund) is a brand field, like the
// fields of Edit customer. It is the Product TextField now, which owns the field border, focus ring, radius and control
// height; the form only keeps the `.odc-refund-amount` wrapper that places it.
import React from 'react'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  // RefundToWallet reads the user level (refund by items, levels 0 and 2)
  useSession: () => [{ user: { id: 1, level: 0 } }],
  useConfig: () => [{ configs: { refund_cash_wallet_allow_when_order_cancelled: { value: '1' } } }],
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
  TaxBillRows: () => null,
  Modal: ({ children, open }) => open ? <div role='dialog' aria-label='legacy'>{children}</div> : null
}))

import { OrderBill } from '..'
import { RefundToWallet } from '../RefundToWallet'

afterEach(() => document.getElementById('app-modals')?.remove())

describe('refund amount field · brand field standard', () => {
  it('the wallet form amount is inside the governed refund field scope', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <RefundToWallet
        order={{ id: 42, currency: 'USD', paymethod: { gateway: 'cash' }, summary: { total: 80 }, payment_events: [{ id: 1, event: 'payment', wallet_event: { wallet: { type: 'cash' } } }, { id: 2, event: 'refund', amount: 10 }] }}
        actionStatus={{ loading: false }}
        handleOrderRefund={vi.fn()}
        stripePaymethods={['stripe']}
        braintreePaymethods={[]}
      />
    )
    await user.click(screen.getByRole('button', { name: 'Refund to wallet' }))
    const dialog = await screen.findByRole('dialog', { name: 'Refund to wallet' })
    const amount = within(dialog).getByRole('textbox', { name: 'Amount' })
    expect(amount.closest('.odc-refund-amount')).not.toBeNull()
  })

  it('the plugin partial refund amount is inside the same scope', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <OrderBill
        order={{ id: 42, currency: 'USD', delivery_type: 2, products: [{ id: 1, type: 'food' }], paymethod: { gateway: 'provider_x' }, summary: { total: 80, subtotal: 80, discount: 0, tax: 0, service_fee: 0 }, taxes: [], fees: [], offers: [], payment_events: [] }}
        actionStatus={{ loading: false }}
        getPluginRefundProvider={() => ({ partial: true })}
        handleRefundPaymentsStripe={vi.fn()}
        handleRefundPaymentsPlugin={vi.fn()}
      />
    )
    await user.click(screen.getByRole('button', { name: 'Refund' }))
    const dialog = await screen.findByRole('dialog', { name: 'Refund order #42' })
    await user.click(within(dialog).getByRole('radio', { name: 'Refund only an amount' }))
    expect(within(dialog).getByRole('textbox', { name: 'Amount' }).closest('.odc-refund-amount')).not.toBeNull()
  })
})
