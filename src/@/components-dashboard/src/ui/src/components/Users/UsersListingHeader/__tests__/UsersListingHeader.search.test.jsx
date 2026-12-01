import React from 'react'
import { act, fireEvent, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { UsersListingHeader } from '..'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback]
}))
vi.mock('../../../Shared', () => ({ LearnDropDown: () => null }))
vi.mock('../../UserFilterGroup', () => ({
  UserFilterGroup: ({ isFilterModal, onClose }) => isFilterModal
    ? <button onClick={onClose}>Close filters</button>
    : null
}))
vi.mock('../../../../contexts/InfoShareContext', () => ({
  useInfoShare: () => [{ isCollapse: false }, {}]
}))

it('shows a seeded value, waits 750 ms on typing, and clears immediately with focus restored', () => {
  vi.useFakeTimers()
  try {
    const onSearch = vi.fn()
    renderWithProviders(<UsersListingHeader isCustomers searchValue='123' onSearch={onSearch} />)
    const input = screen.getByRole('searchbox', { name: 'Search by phone' })
    expect(input).toHaveValue('123')

    input.focus()
    fireEvent.change(input, { target: { value: '456' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    act(() => vi.advanceTimersByTime(749))
    expect(onSearch).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('456')

    fireEvent.change(input, { target: { value: '789' } })
    const clear = screen.getByRole('button', { name: 'Clear search' })
    clear.focus()
    fireEvent.click(clear)
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    expect(onSearch.mock.calls).toEqual([['456'], ['']])
    act(() => vi.advanceTimersByTime(750))
    expect(onSearch).toHaveBeenCalledTimes(2)
  } finally {
    vi.useRealTimers()
  }
})

it('opens and closes the existing filter modal from the same row as search', () => {
  renderWithProviders(<UsersListingHeader multiFilterValues={{}} onSearch={vi.fn()} />)

  const trigger = screen.getByRole('button', { name: 'Filter' })
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(trigger)
  expect(trigger).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByRole('searchbox', { name: 'Search' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Close filters' }))
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
})
