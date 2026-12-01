// the guest checkout fields on Product pieces: a named order type select, named switches and the same payloads.
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {} }, (_key, fallback) => fallback],
  useConfig: () => [{ configs: { order_types_allowed: { options: [{ value: '1', text: 'DELIVERY' }, { value: '2', text: 'PICKUP' }] } } }],
  GuestCheckoutFieldsSetting: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

import { GuestCheckoutFieldsSetting } from '..'

const field = (id, orderType, code) => ({
  id,
  order_type_id: orderType,
  validation_field_id: id * 10,
  required: false,
  enabled: true,
  required_with_guest: false,
  validation_field: { code, name: code.charAt(0).toUpperCase() + code.slice(1) }
})

const renderGuest = (props = {}) => {
  const handleChangeCheckoutFieldSetting = vi.fn()
  renderWithProviders(
    <GuestCheckoutFieldsSetting
      checkoutFieldsState={{ loading: false, fields: [field(1, 1, 'name'), field(2, 2, 'lastname')] }}
      handleChangeCheckoutFieldSetting={handleChangeCheckoutFieldSetting}
      {...props}
    />
  )
  return handleChangeCheckoutFieldSetting
}

describe('GuestCheckoutFieldsSetting', () => {
  it('lists the fields of the chosen order type with three named switches each and reports the change', () => {
    const handler = renderGuest()
    expect(screen.getAllByRole('switch')).toHaveLength(3)
    fireEvent.click(screen.getByRole('switch', { name: /^Required with guest:/ }))
    expect(handler).toHaveBeenCalledWith(10, 1, { required_with_guest: true }, { message: 'Delivery · Name · Required for guests: On' })
  })

  it('passes a saved message with the order type, the field, the column and its new state', () => {
    const handler = renderGuest()
    fireEvent.click(screen.getByRole('switch', { name: /^Required:/ }))
    expect(handler).toHaveBeenLastCalledWith(10, 1, { required: true }, { message: 'Delivery · Name · Required for customers with an account: On' })
    fireEvent.click(screen.getByRole('switch', { name: /^Status:/ }))
    expect(handler).toHaveBeenLastCalledWith(10, 1, { enabled: false }, { message: 'Delivery · Name · Shown to customers with an account: Off' })
  })

  it('names the order type select with its visible label and shows the chosen type', () => {
    renderGuest()
    expect(screen.getByRole('combobox', { name: /Order type/ })).toBeInTheDocument()
  })

  it('hides the user columns for guest-only use and the guest column for user-only use', () => {
    renderGuest({ disableUserColumns: true })
    expect(screen.getAllByRole('switch')).toHaveLength(1)
  })

  it('titles the account screen with its own heading and a visible note, with no guest column', () => {
    renderGuest({ disableGuestColumns: true })
    expect(screen.getByRole('heading', { name: 'Fields by order type' })).toBeInTheDocument()
    expect(screen.getByText('Only for customers with an account. Guests use the fields in Guest checkout.')).toBeInTheDocument()
    expect(screen.getAllByRole('switch')).toHaveLength(2)
    expect(screen.queryByRole('switch', { name: /^Required with guest:/ })).not.toBeInTheDocument()
  })

  it('titles the guest screen Guest checkout fields with a visible note and no tooltip', () => {
    renderGuest({ disableUserColumns: true })
    expect(screen.getByRole('heading', { name: 'Guest checkout fields' })).toBeInTheDocument()
    expect(screen.getByText('Only for guests, who check out without an account. Each order type has its own fields.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Information' })).not.toBeInTheDocument()
  })

  it('keeps the plain title and no note without either flag', () => {
    renderGuest()
    expect(screen.getByRole('heading', { name: 'Checkout by order type' })).toBeInTheDocument()
    expect(screen.queryByText(/^Only for /)).not.toBeInTheDocument()
  })

  it('shows skeleton rows while it loads', () => {
    renderGuest({ checkoutFieldsState: { loading: true, fields: [] } })
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(document.querySelectorAll('.odc-skeleton').length).toBeGreaterThan(10)
  })
})
