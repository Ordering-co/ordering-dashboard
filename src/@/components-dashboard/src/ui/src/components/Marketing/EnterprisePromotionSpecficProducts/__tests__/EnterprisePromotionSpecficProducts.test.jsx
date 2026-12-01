/* eslint-disable import/first */
// redesign (create-flow dead end 5): the Products and Categories conditions with no business on the offer. They say what is missing
// and give the way out (`onSelectBusinesses`); a business that is staged but not saved counts. The pickers of Shared are stubs; the select, the
// empty state and the buttons are the real Product wrappers. Nothing is ever sent.
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback],
  useUtils: () => [{ optimizeImage: (url) => url }]
}))

vi.mock('../../../Shared', () => ({
  SelectBusinessProducts: ({ slug, include }) => <div data-testid='products-picker'>{slug}|{String(include)}</div>,
  SelectBusinessCategories: ({ slug, include }) => <div data-testid='categories-picker'>{slug}|{String(include)}</div>
}))

import { EnterprisePromotionSpecficProducts } from '../index'
import { EnterprisePromotionSpecficCategory } from '../../EnterprisePromotionSpecficCategory'

const businessesList = {
  businesses: [
    { id: 1, slug: 'north', name: 'North', city: { name: 'Lima' } },
    { id: 2, slug: 'south', name: 'South', city: { name: 'Quito' } }
  ]
}

const render = (Component, props = {}) => {
  const handleChangeItem = vi.fn()
  const onClickDone = vi.fn()
  renderWithProviders(
    <Component
      promotionState={{ promotion: {} }}
      formState={{ changes: {} }}
      businessesList={businessesList}
      selectedProductsIds={{}}
      setSelectedProductsIds={vi.fn()}
      selectedCategoryIds={{}}
      setSelectedCategoryIds={vi.fn()}
      handleChangeItem={handleChangeItem}
      onClickDone={onClickDone}
      {...props}
    />
  )
  return { handleChangeItem, onClickDone }
}

describe.each([
  ['Products', EnterprisePromotionSpecficProducts, 'Please select a business before selecting your products.', 'products-picker'],
  ['Categories', EnterprisePromotionSpecficCategory, 'Please select a business before selecting your categories.', 'categories-picker']
])('%s with no business on the offer', (_name, Component, message, pickerId) => {
  it('says what is missing and offers the way to the businesses, not just a sentence', async () => {
    const user = userEvent.setup()
    const onSelectBusinesses = vi.fn()
    render(Component, { selectedBusinessIds: [], onSelectBusinesses })
    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.queryByTestId(pickerId)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Choose businesses' }))
    expect(onSelectBusinesses).toHaveBeenCalledTimes(1)
  })

  it('Done still closes the editor', async () => {
    const user = userEvent.setup()
    const { onClickDone } = render(Component, { selectedBusinessIds: [], onSelectBusinesses: vi.fn() })
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClickDone).toHaveBeenCalledTimes(1)
  })

  it('a host with no way to the businesses shows the message without a button', () => {
    render(Component, { selectedBusinessIds: [] })
    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Choose businesses' })).toBeNull()
  })

  it('a business chosen and not saved yet is a business: the pickers open on it, no empty state', () => {
    // the saved offer has none; the person chose «South» in the businesses section and has not pressed Save
    render(Component, { promotionState: { promotion: { id: 5, businesses: [] } }, selectedBusinessIds: [2], onSelectBusinesses: vi.fn() })
    expect(screen.queryByText(message)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Choose businesses' })).toBeNull()
    expect(screen.getAllByTestId(pickerId).map(node => node.textContent)).toEqual(['south|true', 'south|false'])
    expect(screen.getByRole('combobox', { name: /Select Business/ })).toHaveTextContent('South')
  })
})

describe('Products without selectedBusinessIds (another host)', () => {
  it('keeps main: the saved businesses of the offer', () => {
    render(EnterprisePromotionSpecficProducts, { promotionState: { promotion: { id: 5, businesses: [{ id: 1 }] } } })
    expect(screen.getAllByTestId('products-picker')[0]).toHaveTextContent('north|true')
  })

  it('keeps main: the staged businesses of a new offer', () => {
    render(EnterprisePromotionSpecficProducts, { formState: { changes: { businesses: [2] } } })
    expect(screen.getAllByTestId('products-picker')[0]).toHaveTextContent('south|true')
  })
})
