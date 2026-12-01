import React from 'react'
import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { ProfessionalBusinessService } from '..'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useUtils: () => [{ optimizeImage: (src) => src }],
  ProfessionalBusinessService: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))
vi.mock('../../../Shared', () => ({
  Alert: () => null,
  NotFoundSource: () => null,
  SideBar: () => null
}))
vi.mock('../../ProfessionalServices', () => ({ ProfessionalServices: () => null }))

it('paginates the loaded stores and displays the actual final range', () => {
  const businesses = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, name: `Store ${index + 1}` }))
  renderWithProviders(
    <ProfessionalBusinessService businessList={{ businesses, loading: false }} onSearch={vi.fn()} />
  )

  const nav = screen.getByRole('navigation', { name: 'Pagination' })
  expect(within(nav).getByText('Showing 1–10 of 12')).toBeVisible()
  expect(screen.queryByText('Store 11')).toBeNull()
  fireEvent.click(within(nav).getByRole('button', { name: 'Next page' }))
  expect(screen.getByText('Store 11')).toBeVisible()
  expect(screen.queryByText('Store 10')).toBeNull()
  expect(within(nav).getByText('Showing 11–12 of 12')).toBeVisible()
  expect(within(nav).getByRole('button', { name: 'Next page' })).toBeDisabled()
})

it('explains empty and filtered lists without changing the selected stores', () => {
  const handleUpdateBusinessIds = vi.fn()
  const props = { businessList: { businesses: [], loading: false }, businessIds: [42], handleUpdateBusinessIds, onSearch: vi.fn() }
  const { rerender } = renderWithProviders(<ProfessionalBusinessService {...props} />)
  expect(screen.getByRole('status')).toHaveTextContent('No businesses found.')
  rerender(<ProfessionalBusinessService {...props} searchValue='missing' />)
  expect(screen.getByRole('status')).toHaveTextContent('No stores match this search')
  expect(handleUpdateBusinessIds).not.toHaveBeenCalled()
})

it('shows failed searches alongside available rows and shows the empty state after recovery', () => {
  const businesses = [{ id: 42, name: 'Bakery' }]
  const originalError = ['Offline']
  const props = { searchValue: 'missing', businessIds: [42], handleUpdateBusinessIds: vi.fn(), onSearch: vi.fn() }
  const { rerender } = renderWithProviders(
    <ProfessionalBusinessService {...props} businessList={{ businesses: [], loading: false, error: originalError }} />
  )
  expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load the stores.")
  expect(screen.queryByText('No stores match this search')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Select all' })).toBeDisabled()

  rerender(<ProfessionalBusinessService {...props} businessList={{ businesses, loading: false, error: null }} />)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByText('Bakery')).toBeVisible()

  rerender(<ProfessionalBusinessService {...props} businessList={{ businesses, loading: true, error: originalError }} />)
  expect(screen.getByText('Loading').closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText('No stores match this search')).not.toBeInTheDocument()

  const newError = ['Still offline']
  rerender(<ProfessionalBusinessService {...props} businessList={{ businesses, loading: false, error: newError }} />)
  expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load the stores.")
  expect(screen.getByText('Bakery')).toBeVisible()
  expect(props.handleUpdateBusinessIds).not.toHaveBeenCalled()

  rerender(<ProfessionalBusinessService {...props} businessList={{ businesses: [], loading: false, error: null }} />)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('No stores match this search')
})
