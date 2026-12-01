/* eslint-disable import/first */
import React from 'react'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// redesign the payment side of the wizard (coupon, wallet, Square tabs, custom card) on Product pieces. These cases
// pin what the swap could have lost: which dialog the coupon opens, the wallet toggle, the Square tab handler and its widget ids,
// and the react-hook-form refs of the card form.
const stripe = vi.hoisted(() => ({ options: null }))
vi.mock('@stripe/react-stripe-js', () => ({
  CardElement: ({ options }) => { stripe.options = options; return <div data-testid='card-element' /> },
  CardNumberElement: () => null,
  CardExpiryElement: () => null,
  CardCvcElement: () => null
}))

vi.mock('../../../../../../index', () => ({
  CardForm: ({ UIComponent, ...props }) => <UIComponent {...props} />,
  useValidationFields: () => [{ fields: { card: {} } }],
  useLanguage: () => [null, (_key, fallback) => fallback],
  useConfig: () => [{ configs: { wallet_cash_enabled: { value: '1' }, wallet_credit_point_enabled: { value: '1' } } }],
  useUtils: () => [{ parsePrice: value => `$${Number(value ?? 0).toFixed(2)}` }],
  useOrder: () => [{ loading: false, options: { type: 1 } }],
  useSession: () => [{ token: 'token', user: { id: 1 } }],
  PaymentOptions: ({ UIComponent, ...props }) => <UIComponent {...props} />,
  PaymentOptionStripe: ({ UIComponent, ...props }) => <UIComponent {...props} />,
  CouponControl: ({ UIComponent, ...props }) => <UIComponent {...props} />,
  PaymentOptionWallet: ({ UIComponent, ...props }) => <UIComponent {...props} />,
  PaymentOptionSquare: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

vi.mock('../../../Shared', () => ({ SpinnerLoader: () => null, NotFoundSource: () => null }))

import { CardForm } from '../CardForm'
import { CardFormCustom } from '../CardFormCustom'
import { CouponControl } from '../CouponControl'
import { PaymentOptions } from '../PaymentOptions'
import { PaymentOptionSquare } from '../PaymentOptionSquare'
import { PaymentOptionStripeUI } from '../PaymentOptionStripe'
import { PaymentOptionWallet } from '../PaymentOptionWallet'

describe('Create custom order · payment pieces on Product', () => {
  it('hands Stripe the resolved value of each token, because its iframes cannot read var()', () => {
    const root = document.documentElement
    root.style.setProperty('--od-text', '#112233')
    root.style.setProperty('--od-x-text-subtle', '#445566')
    root.style.setProperty('--od-danger-functional', '#778899')
    root.style.setProperty('--od-x-type-lead-size', '1rem')
    renderWithProviders(<CardForm />)
    expect(screen.getByTestId('card-element')).toBeInTheDocument()
    expect(stripe.options.style).toEqual({
      base: { color: '#112233', fontSmoothing: 'antialiased', fontSize: '1rem', '::placeholder': { color: '#445566' } },
      invalid: { color: '#778899', iconColor: '#778899' }
    })
    ;['--od-text', '--od-x-text-subtle', '--od-danger-functional', '--od-x-type-lead-size'].forEach(name => root.style.removeProperty(name))
  })

  it('asks before removing a coupon, and only tells when the controller reports an error', async () => {
    const handleRemoveCouponClick = vi.fn()
    const setConfirm = vi.fn()
    const onChangeInputCoupon = vi.fn()
    const props = { couponDefault: 'WELCOME', handleRemoveCouponClick, setConfirm, onChangeInputCoupon }

    const view = renderWithProviders(
      <CouponControl {...props} confirm={{ open: true, content: 'Delete the coupon?' }} />
    )
    const asking = await screen.findByRole('alertdialog', { name: 'Coupon' })
    expect(asking).toHaveTextContent('Delete the coupon?')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(setConfirm).toHaveBeenCalledWith({ open: false, content: 'Delete the coupon?', error: false })
    expect(handleRemoveCouponClick).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(handleRemoveCouponClick).toHaveBeenCalledTimes(1)
    expect(onChangeInputCoupon).toHaveBeenCalledWith('')

    handleRemoveCouponClick.mockClear()
    view.rerender(
      <CouponControl {...props} couponDefault={null} confirm={{ open: true, error: true, content: ['Invalid coupon'] }} />
    )
    await waitFor(() => expect(screen.getByRole('alertdialog')).toHaveTextContent('Invalid coupon'))
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(handleRemoveCouponClick).not.toHaveBeenCalled()
  })

  it('toggles a wallet with the same select and delete calls', async () => {
    const selectWallet = vi.fn()
    const deletetWalletSelected = vi.fn()
    const wallet = { id: 1, type: 'cash', valid: true, balance: 10 }
    renderWithProviders(
      <PaymentOptionWallet
        cart={{ balance: 20, wallets: [] }}
        walletsState={{ loading: false, result: [wallet] }}
        businessConfigs={[{ key: 'wallet_cash_enabled', value: '1' }]}
        selectWallet={selectWallet}
        deletetWalletSelected={deletetWalletSelected}
        errorState={null}
        setErrorState={vi.fn()}
      />
    )
    const checkbox = screen.getByRole('checkbox', { name: 'Pay with cash wallet' })
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(checkbox)
    expect(selectWallet).toHaveBeenCalledWith(wallet)
    expect(checkbox).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(checkbox)
    expect(deletetWalletSelected).toHaveBeenCalledWith(wallet)
  })

  it('switches the Square method with its tab and keeps the ids the widget mounts on', async () => {
    const handleChangeMethodSelected = vi.fn()
    renderWithProviders(
      <PaymentOptionSquare
        paymentMethods={[
          { name: 'Card payments', value: 'card_payments' },
          { name: 'ACH Back transfer', value: 'ach_bank_transfer' }
        ]}
        methodSelected='card_payments'
        handleChangeMethodSelected={handleChangeMethodSelected}
        isLoading={false}
        alertState={{ open: false, content: [] }}
        setAlertState={vi.fn()}
      />
    )
    const list = screen.getByRole('tablist', { name: 'Payment methods' })
    expect(list).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Card payments' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(screen.getByRole('tab', { name: 'ACH Back transfer' }))
    expect(handleChangeMethodSelected).toHaveBeenCalledWith('ach_bank_transfer')
    expect(document.querySelector('#card-container')).not.toBeNull()
    expect(document.getElementById('card-button')).toHaveTextContent('Accept')
  })

  it('formats the card as it is typed and submits what react-hook-form collected through the field refs', async () => {
    const handleNewCard = vi.fn()
    const setAddCardOpen = vi.fn()
    renderWithProviders(<CardFormCustom handleNewCard={handleNewCard} setAddCardOpen={setAddCardOpen} />)

    const number = screen.getByRole('textbox', { name: 'Card number' })
    fireEvent.change(number, { target: { value: '4242424242424242' } })
    expect(number).toHaveValue('4242 4242 4242 4242')
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Ana Perez' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Expiry' }), { target: { value: '1230' } })
    expect(screen.getByRole('textbox', { name: 'Expiry' })).toHaveValue('12/30')
    fireEvent.change(screen.getByRole('textbox', { name: 'CVC' }), { target: { value: '123' } })

    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(handleNewCard).toHaveBeenCalledWith({
      type: 'card',
      brand: 'Visa',
      last4: '4242',
      ccnumber: '4242424242424242',
      ccexp: '1230',
      cvv: '123'
    }))
    expect(setAddCardOpen).toHaveBeenCalledWith(false)
  })

  it('lists the payment methods as pressed buttons and says why one cannot be picked in an alert dialog', async () => {
    const handlePaymethodClick = vi.fn()
    const methods = [
      { id: 1, gateway: 'cash', name: 'Cash' },
      { id: 2, gateway: 'card_delivery', name: 'Card on delivery' }
    ]
    const paymentProps = {
      paymethodsList: { loading: false, paymethods: methods },
      paymethodSelected: methods[0],
      paymethodData: {},
      handlePaymethodClick,
      setErrorCash: vi.fn(),
      requiredFields: [],
      setPaymethodClicked: vi.fn(),
      setPaymethodData: vi.fn()
    }
    const view = renderWithProviders(<PaymentOptions {...paymentProps} cart={{ balance: 20, total: 20 }} />)
    expect(screen.getByRole('button', { name: 'Cash' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Card on delivery' })).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(screen.getByRole('button', { name: 'Card on delivery' }))
    expect(handlePaymethodClick).toHaveBeenCalledWith(methods[1], false)

    handlePaymethodClick.mockClear()
    view.rerender(<PaymentOptions {...paymentProps} cart={{ balance: 0, total: 0 }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Card on delivery' }))
    const alert = await screen.findByRole('alertdialog', { name: 'Payment methods' })
    expect(alert).toHaveTextContent('the amount to pay is equal to zero')
    expect(handlePaymethodClick).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('removes a saved card only after the confirmation, and keeps the card list as pressed buttons', async () => {
    const deleteCard = vi.fn()
    const handleCardClick = vi.fn()
    const card = { id: 'c1', brand: 'visa', last4: '4242' }
    renderWithProviders(
      <PaymentOptionStripeUI
        deleteCard={deleteCard}
        handleCardClick={handleCardClick}
        handleNewCard={vi.fn()}
        cardsList={{ loading: false, cards: [card], error: null }}
        paymethodSelected='c1'
        cardSelected={null}
        gateway='stripe'
      />
    )
    expect(screen.getByRole('button', { name: /4242/ })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Delete card' }))
    const asking = await screen.findByRole('alertdialog', { name: 'Card' })
    expect(asking).toHaveTextContent('Are you sure that you want to delete the card?')
    expect(deleteCard).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(deleteCard).toHaveBeenCalledWith(card)
  })
})
