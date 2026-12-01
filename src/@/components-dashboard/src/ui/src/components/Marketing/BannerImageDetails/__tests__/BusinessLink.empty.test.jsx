import React from 'react'
import { screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { BusinessLink } from '../BusinessLink'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useUtils: () => [{ optimizeImage: src => src }]
}))

it('explains empty and filtered lists without changing the selected business', () => {
  const setSelectedBusinessId = vi.fn()
  const props = { businessList: { businesses: [], loading: false }, selectedBusinessId: 42, setSelectedBusinessId, onSearch: vi.fn() }
  const { rerender } = renderWithProviders(<BusinessLink {...props} />)
  expect(screen.getByRole('status')).toHaveTextContent('No businesses found.')
  rerender(<BusinessLink {...props} searchValue='missing' />)
  expect(screen.getByRole('status')).toHaveTextContent('No stores match this search')
  expect(setSelectedBusinessId).not.toHaveBeenCalled()
})

it('shows a load error in place of a false empty result and preserves previously loaded businesses', () => {
  const businesses = [{ id: 42, name: 'Bakery' }]
  const error = [new Error('Offline')]
  const props = { searchValue: 'missing', selectedBusinessId: 42, setSelectedBusinessId: vi.fn(), onSearch: vi.fn() }
  const { rerender } = renderWithProviders(<BusinessLink {...props} businessList={{ businesses: [], loading: false, error }} />)
  expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load the businesses.")
  expect(screen.queryByText('No stores match this search')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()

  rerender(<BusinessLink {...props} businessList={{ businesses, loading: true, error }} />)
  expect(screen.getByText('Loading').closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText('No stores match this search')).not.toBeInTheDocument()

  rerender(<BusinessLink {...props} businessList={{ businesses, loading: false, error }} />)
  expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load the businesses.")
  expect(screen.getByText('Bakery')).toBeVisible()
  expect(props.setSelectedBusinessId).not.toHaveBeenCalled()

  rerender(<BusinessLink {...props} businessList={{ businesses: [], loading: false, error: null }} />)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('No stores match this search')
})
