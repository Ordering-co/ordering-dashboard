/* eslint-disable import/first */
import React from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// redesign the product customization form on Product pieces keeps its handlers, its limits and its labels.
const mocks = vi.hoisted(() => ({ ui: {} }))

vi.mock('../../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useUtils: () => [{ optimizeImage: url => url, parsePrice: value => `$${Number(value ?? 0).toFixed(2)}` }],
  useOrder: () => [{ options: { address_id: 1 }, loading: false }],
  useConfig: () => [{ configs: {} }],
  ProductForm: ({ UIComponent, ...props }) => <UIComponent {...props} {...mocks.ui} />
}))
vi.mock('swiper/react', () => ({ Swiper: ({ children }) => <div>{children}</div>, SwiperSlide: ({ children }) => <div>{children}</div> }))
vi.mock('swiper/modules', () => ({ Navigation: {}, Thumbs: {} }))
vi.mock('../../ProductIngredient', () => ({ ProductIngredient: () => null }))
vi.mock('../../ProductOption', () => ({ ProductOption: () => null }))
vi.mock('../../ProductOptionSubOption', () => ({ ProductOptionSubOption: () => null }))

import { ProductForm } from '..'

// the gallery arrows come from the tenant theme
const theme = { images: { icons: { rightArrow: 'right.svg', leftArrow: 'left.svg' }, dummies: { product: 'dummy.png' } } }

const product = { id: 1, name: 'Burger', price: 8, images: 'burger.png', favorite: false, ingredients: [], extras: [], gallery: [], tags: [] }

const setup = (overrides = {}) => {
  mocks.ui = {
    productObject: { product, loading: false, error: null },
    productCart: { quantity: 2, total: 16, options: {}, ingredients: {}, comment: '' },
    errors: {},
    maxProductQuantity: 5,
    increment: vi.fn(),
    decrement: vi.fn(),
    handleChangeProductCartQuantity: vi.fn(),
    handleChangeCommentState: vi.fn(),
    handleFavoriteProduct: vi.fn(),
    handleSave: vi.fn(),
    showOption: () => true,
    ...overrides
  }
  renderWithProviders(<ProductForm />, { theme })
  return mocks.ui
}

beforeEach(() => { mocks.ui = {} })

describe('ProductForm · Product pieces', () => {
  it('steps the quantity with labelled buttons and blocks them at the limits', async () => {
    const ui = setup()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Increase quantity' }))
    await user.click(screen.getByRole('button', { name: 'Decrease quantity' }))
    expect(ui.increment).toHaveBeenCalledTimes(1)
    expect(ui.decrement).toHaveBeenCalledTimes(1)
  })

  it('disables decrease at one and increase at the maximum', () => {
    setup({ productCart: { quantity: 1, total: 8, options: {}, ingredients: {} } })
    expect(screen.getByRole('button', { name: 'Decrease quantity' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Increase quantity' })).toBeEnabled()
  })

  it('disables increase when the cart reaches the maximum', () => {
    setup({ productCart: { quantity: 5, total: 40, options: {}, ingredients: {} } })
    expect(screen.getByRole('button', { name: 'Increase quantity' })).toBeDisabled()
  })

  it('types a quantity, ignores letters and warns above the maximum in an alert dialog', async () => {
    const ui = setup()
    const user = userEvent.setup()
    const field = screen.getByRole('textbox', { name: 'Quantity' })
    await user.type(field, 'a')
    expect(ui.handleChangeProductCartQuantity).not.toHaveBeenCalled()
    await user.type(field, '9')
    expect(ui.handleChangeProductCartQuantity).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog')).toHaveTextContent('The max quantity is 5')
    await user.click(screen.getByRole('button', { name: 'Accept' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('passes a typed quantity within the limit to the controller', async () => {
    const ui = setup({ productCart: { quantity: '', total: 0, options: {}, ingredients: {} } })
    await userEvent.setup().type(screen.getByRole('textbox', { name: 'Quantity' }), '3')
    expect(ui.handleChangeProductCartQuantity).toHaveBeenCalledWith(3)
  })

  it('saves from Add when the form has no errors', async () => {
    const ui = setup()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Add' }))
    expect(ui.handleSave).toHaveBeenCalledTimes(1)
  })

  it('does not save from Add while a required option is missing', async () => {
    const ui = setup({ errors: { 'id:7': true } })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Add' }))
    expect(ui.handleSave).not.toHaveBeenCalled()
  })

  it('marks the favorite as pressed and toggles it', async () => {
    const ui = setup()
    const favorite = screen.getByRole('button', { name: 'Favorite product' })
    expect(favorite).toHaveAttribute('aria-pressed', 'false')
    await userEvent.setup().click(favorite)
    expect(ui.handleFavoriteProduct).toHaveBeenCalledWith(product, true)
  })

  it('sends the comment text to the controller', async () => {
    const ui = setup()
    await userEvent.setup().type(screen.getByRole('textbox', { name: 'Special comment' }), 'no onions')
    expect(ui.handleChangeCommentState).toHaveBeenLastCalledWith({ target: { value: 'no onions' } })
  })

  it('shows a disabled Sold out button instead of Add', () => {
    setup({ isSoldOut: true })
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Add' })).not.toBeInTheDocument()
  })

  it('announces the loading state', () => {
    setup({ productObject: { product: null, loading: true, error: null } })
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument()
  })
})
