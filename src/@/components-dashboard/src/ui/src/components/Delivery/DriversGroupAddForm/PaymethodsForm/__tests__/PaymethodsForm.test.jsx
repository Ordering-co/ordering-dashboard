/* eslint-disable import/first */
// the add form's payment methods on the Product list (search, Select all / none, rows named by the method)
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback]
}))

import { PaymethodsForm } from '..'

const PAYMETHODS = [{ id: 1, name: 'Cash', gateway: 'cash' }, { id: 2, name: 'Stripe card', gateway: 'stripe' }]

const draw = (props = {}) => {
  const handlers = { handleSelectPaymethod: vi.fn(), handleSelectAllPaymethod: vi.fn() }
  const view = render(
    <PaymethodsForm paymethods={PAYMETHODS} actionState={{ loading: false }} selectedPaymethodIds={[2]} {...handlers} {...props} />
  )
  return { ...view, ...handlers }
}

afterEach(cleanup)

describe('PaymethodsForm', () => {
  it('a checkbox per method, named by it, that calls the controller', async () => {
    const { handleSelectPaymethod } = draw()
    expect(screen.getByRole('checkbox', { name: 'Stripe card' })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Cash' }))
    expect(handleSelectPaymethod).toHaveBeenCalledWith(1, true)
  })

  it('"Select all" and "Select none" call the controller', async () => {
    const { handleSelectAllPaymethod } = draw()
    await userEvent.click(screen.getByRole('button', { name: 'Select all' }))
    expect(handleSelectAllPaymethod).toHaveBeenLastCalledWith(true)
    await userEvent.click(screen.getByRole('button', { name: 'Select none' }))
    expect(handleSelectAllPaymethod).toHaveBeenLastCalledWith(false)
  })

  it('the search filters by name, also for methods that arrive after the first paint', async () => {
    const { rerender, ...handlers } = draw({ paymethods: [] })
    await userEvent.type(screen.getByRole('searchbox'), 'cas')
    rerender(<PaymethodsForm paymethods={PAYMETHODS} actionState={{ loading: false }} selectedPaymethodIds={[]} {...handlers} />)
    expect(screen.getByRole('checkbox', { name: 'Cash' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Stripe card' })).not.toBeInTheDocument()
  })
})
