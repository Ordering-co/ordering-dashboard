/* eslint-disable import/first */
import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  orderState: {},
  businesses: vi.fn(),
  customerState: {},
  refreshOrderOptions: vi.fn(),
  clearOrderOptions: vi.fn(),
  deleteUserCustomer: vi.fn(),
  handleDisableToast: vi.fn()
}))

vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'token' }] }))
vi.mock('../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.test', businesses: mocks.businesses }] }))
vi.mock('../../../contexts/ToastContext', () => ({ ToastType: {}, useToast: () => [null, { showToast: vi.fn() }] }))
vi.mock('../../../contexts/LanguageContext', () => ({ useLanguage: () => [null, (_key, fallback) => fallback] }))
vi.mock('../../../contexts/CustomerContext', () => ({
  useCustomer: () => [mocks.customerState, { deleteUserCustomer: mocks.deleteUserCustomer }]
}))
vi.mock('../../../contexts/OrderContext', () => ({
  useOrder: () => [
    mocks.orderState,
    {
      updateProduct: vi.fn(),
      handleDisableToast: mocks.handleDisableToast,
      refreshOrderOptions: mocks.refreshOrderOptions,
      clearOrderOptions: mocks.clearOrderOptions
    }
  ]
}))

import { CustomOrderDetails } from '..'

const customerA = { id: 10, name: 'Ana', addresses: [] }
const customerB = { id: 20, name: 'Beto', addresses: [] }
const business = { id: 41, name: 'Burgers' }
const cartA = { uuid: 'cart-a', business_id: 41 }

const renderDetails = () => {
  const ui = { current: null }
  const UIComponent = (props) => {
    ui.current = props
    return null
  }
  const utils = render(<CustomOrderDetails UIComponent={UIComponent} />)
  return { ui, ...utils }
}

describe('CustomOrderDetails', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.orderState = { loading: false, optionsUserId: null, options: {}, carts: {} }
    mocks.customerState = { loading: false, user: null }
  })

  it('does not request order options when the form opens', () => {
    renderDetails()

    expect(mocks.refreshOrderOptions).not.toHaveBeenCalled()
    expect(mocks.clearOrderOptions).not.toHaveBeenCalled()
  })

  it('clears a customer left from a previous session when the form opens', () => {
    mocks.customerState = { loading: false, user: customerA }

    renderDetails()

    expect(mocks.clearOrderOptions).toHaveBeenCalledTimes(1)
    expect(mocks.deleteUserCustomer).toHaveBeenCalledWith(true)
  })

  it('clears the customer options and carts when the form closes', () => {
    const { unmount } = renderDetails()

    unmount()

    expect(mocks.clearOrderOptions).toHaveBeenCalledTimes(1)
    expect(mocks.deleteUserCustomer).toHaveBeenCalledWith(true)
  })

  it('clears the previous customer data when the customer changes', () => {
    const { ui } = renderDetails()

    act(() => ui.current.setSelectedUser(customerA))
    act(() => ui.current.setSelectedBusiness(business))
    act(() => ui.current.setExtraFields({ external_id: 'A-1' }))
    mocks.clearOrderOptions.mockClear()

    act(() => ui.current.setSelectedUser(customerB))

    expect(mocks.clearOrderOptions).toHaveBeenCalledTimes(1)
    expect(ui.current.selectedUser).toBe(customerB)
    expect(ui.current.selectedBusiness).toBeNull()
    expect(ui.current.extraFields).toEqual({})
  })

  it('clears the customer data when the customer is removed', () => {
    const { ui } = renderDetails()
    act(() => ui.current.setSelectedUser(customerA))
    mocks.clearOrderOptions.mockClear()

    act(() => ui.current.setSelectedUser(null))

    expect(mocks.clearOrderOptions).toHaveBeenCalledTimes(1)
  })

  it('keeps the data when the same customer is updated', () => {
    const { ui } = renderDetails()
    act(() => ui.current.setSelectedUser(customerA))
    mocks.clearOrderOptions.mockClear()

    act(() => ui.current.setSelectedUser({ ...customerA, addresses: [{ id: 1, default: true }] }))

    expect(mocks.clearOrderOptions).not.toHaveBeenCalled()
  })

  it('shows a cart only when the loaded options belong to the selected customer', () => {
    mocks.orderState = { loading: false, optionsUserId: customerA.id, options: {}, carts: { 'businessId:41': cartA } }
    const { ui, rerender } = renderDetails()
    const rerenderDetails = () => rerender(<CustomOrderDetails UIComponent={(props) => { ui.current = props; return null }} />)

    act(() => ui.current.setSelectedUser(customerB))
    act(() => ui.current.setSelectedBusiness(business))
    expect(ui.current.cart).toBeNull()

    mocks.orderState = { ...mocks.orderState, optionsUserId: customerB.id }
    rerenderDetails()
    expect(ui.current.cart).toEqual(cartA)
  })

  it('clears a failed search on retry and ignores a late response for a previous search', async () => {
    mocks.orderState.optionsUserId = customerA.id
    mocks.orderState.options = { type: 2 }
    const products = [{ id: 5, name: 'Burger' }]
    let resolveOldSearch
    const where = vi.fn()
    const parameters = vi.fn(() => ({ where }))
    mocks.businesses.mockReturnValue({ products: () => ({ parameters }) })
    where.mockReturnValueOnce({ get: async () => ({ content: { error: false, result: [] } }) })
      .mockReturnValueOnce({ get: () => new Promise(resolve => { resolveOldSearch = resolve }) })
      .mockReturnValueOnce({ get: async () => ({ content: { error: true, result: ['Unavailable'] } }) })
      .mockReturnValueOnce({ get: async () => ({ content: { error: false, result: products } }) })

    const { ui } = renderDetails()
    act(() => ui.current.setSelectedUser(customerA))
    act(() => ui.current.setSelectedBusiness(business))
    await waitFor(() => expect(ui.current.productList).toMatchObject({ loading: false, products: [] }))

    act(() => { void ui.current.getProducts('old') })
    await act(() => ui.current.getProducts('Burger'))
    expect(ui.current.productList.error).toBeTruthy()
    await act(() => ui.current.getProducts('Burger', { retry: true }))
    expect(ui.current.productList).toMatchObject({ loading: false, error: false, products })
    expect(parameters.mock.calls).toEqual(Array(4).fill([{ type: 2 }]))
    expect(where.mock.calls[3]).toEqual(where.mock.calls[2])

    await act(() => resolveOldSearch({ content: { error: true, result: ['Stale failure'] } }))
    expect(ui.current.productList).toMatchObject({ loading: false, error: false, products })
  })
})
