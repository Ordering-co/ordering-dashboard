/* eslint-disable import/first */
// redesign (create-flow dead end 5, docs/CREATE_FLOW_DEAD_ENDS.md): the whole path with the REAL Details panel, Rules, Conditions and
// Products editor. An offer with no business opens Conditions › Product specific: «Please select a business before selecting your products.» now has
// «Choose businesses», which goes to the Business section; choosing one and pressing «Back to Product specific» reopens the Products condition on that
// business, and what was typed in the form is still there. The controller is a stateful stand-in (same contract as K/EnterprisePromotionDetails:
// `formState.changes`, `selectedBusinessIds`, `handleRemoveKey`); the pickers of Shared are stubs. Nothing is ever sent.
import React from 'react'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ handleUpdateClick: null, handleAddPromotion: null }))

vi.mock('../../../../../../index', async () => {
  const React = await import('react')
  const businesses = [
    { id: 1, slug: 'north', name: 'North', city: { name: 'Lima' } },
    { id: 2, slug: 'south', name: 'South', city: { name: 'Quito' } }
  ]
  const Controller = (props) => {
    const { UIComponent } = props
    const [changes, setChanges] = React.useState({})
    const [selectedBusinessIds, setSelectedBusinessIds] = React.useState([])
    const [selectedProductsIds, setSelectedProductsIds] = React.useState({})
    const handleChangeItem = (patch) => setChanges(current => ({ ...current, ...patch }))
    return (
      <UIComponent
        {...props}
        isAddMode={false}
        promotionState={{ promotion: { id: 5, name: 'Weekend', type: 1, condition_type: 1, rate_type: 1, rate: 15, target: 1, enabled: true }, loading: false, error: null }}
        formState={{ loading: false, changes }}
        actionState={{ loading: false, error: null }}
        sitesState={{ sites: [] }}
        businessesList={{ loading: false, businesses }}
        selectedBusinessIds={selectedBusinessIds}
        selectedSitesIds={[]}
        selectedUserIds={[]}
        selectedLoyaltyLevelIds={[]}
        selectedProductsIds={selectedProductsIds}
        setSelectedProductsIds={setSelectedProductsIds}
        handleChangeItem={handleChangeItem}
        handleChangeInput={vi.fn()}
        handleRemoveKey={(key) => setChanges(current => { const next = { ...current }; delete next[key]; return next })}
        handleUpdateClick={mocks.handleUpdateClick}
        handleAddPromotion={mocks.handleAddPromotion}
        handleSelectBusiness={(id, checked) => {
          const ids = checked ? [...selectedBusinessIds, id] : selectedBusinessIds.filter(item => item !== id)
          setSelectedBusinessIds(ids)
          setChanges(current => ({ ...current, businesses: ids }))
        }}
      />
    )
  }
  return {
    EnterprisePromotionDetails: Controller,
    useLanguage: () => [{ language: { code: 'en' }, dictionary: {} }, (_key, text) => text],
    useUtils: () => [{ optimizeImage: (url) => url }]
  }
})

vi.mock('../../../Shared', () => ({
  SelectSites: () => null,
  SelectUsers: () => null,
  SelectLoyaltyLevels: () => null,
  RecipientSelect: () => null,
  SelectBusinesses: (props) => (
    <div data-testid='businesses'>
      <button type='button' onClick={() => props.handleSelectBusiness(2, true)}>pick South</button>
    </div>
  ),
  SelectBusinessProducts: ({ slug, include }) => <div data-testid='products-picker'>{slug}|{String(include)}</div>
}))

vi.mock('../../EnterprisePromotionGeneralDetails', () => ({
  EnterprisePromotionGeneralDetails: () => <div data-testid='general' />
}))

import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { EnterprisePromotionDetails } from '..'

const nav = () => screen.getByRole('navigation', { name: 'Promotion sections' })
const goTo = (user, name) => user.click(within(nav()).getByRole('button', { name }))

beforeEach(() => {
  mocks.handleUpdateClick = vi.fn()
  mocks.handleAddPromotion = vi.fn()
  window.matchMedia = vi.fn((query) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})
afterEach(() => {
  cleanup()
  delete window.matchMedia
  document.getElementById('app-modals')?.remove()
})

describe('Promotion › Conditions › Product specific with no business', () => {
  it('goes to the businesses, chooses one and comes back to the Products condition on it, with nothing written', async () => {
    const user = userEvent.setup()
    renderWithProviders(<EnterprisePromotionDetails promotion={{ id: 5 }} promotionId={5} onClose={vi.fn()} />)

    // Rules › Apply › Product specific: the offer has no business
    await goTo(user, 'Rules')
    await user.click(screen.getByRole('button', { name: /Apply/ }))
    await user.click(await screen.findByRole('button', { name: 'Edit: Product specific' }))
    const products = screen.getByRole('dialog', { name: 'Product specific' })
    expect(within(products).getByText('Please select a business before selecting your products.')).toBeInTheDocument()

    // the way out: straight to the Business section, with the way back named
    await user.click(within(products).getByRole('button', { name: 'Choose businesses' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(within(nav()).getByRole('button', { name: 'Business' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByTestId('businesses')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'pick South' }))

    // back: the Products condition is open again, now on the business that was chosen (it was not saved)
    await user.click(screen.getByRole('button', { name: 'Back to Product specific' }))
    const reopened = await screen.findByRole('dialog', { name: 'Product specific' })
    // the Conditions list is under it, in its own dialog (inert while the editor is on top)
    expect(screen.getByRole('dialog', { name: 'Conditions', hidden: true })).toBeInTheDocument()
    expect(within(reopened).queryByText('Please select a business before selecting your products.')).toBeNull()
    expect(within(reopened).getAllByTestId('products-picker').map(node => node.textContent)).toEqual(['south|true', 'south|false'])
    expect(within(reopened).getByRole('combobox', { name: /Select Business/ })).toHaveTextContent('South')

    expect(mocks.handleUpdateClick).not.toHaveBeenCalled()
    expect(mocks.handleAddPromotion).not.toHaveBeenCalled()
  })
})
