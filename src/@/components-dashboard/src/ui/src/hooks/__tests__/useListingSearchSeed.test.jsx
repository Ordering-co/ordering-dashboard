import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useHistory } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useListingSearchSeed } from '../useListingSearchSeed'
import { useSearchFieldQuery } from '../useSearchFieldQuery'
import { SearchField } from '../../components/Shared/Product/FilterBar'

let history
const Probe = ({ enabled = true }) => {
  history = useHistory()
  const seed = useListingSearchSeed({ enabled })
  return <output data-testid='seed'>{seed ? `${seed.value}|${seed.key}` : 'none'}</output>
}

const renderProbe = (entry, props) => render(
  <MemoryRouter initialEntries={[entry]}>
    <Probe {...props} />
  </MemoryRouter>
)

describe('useListingSearchSeed', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it('reads ?q= once and removes it from the address bar', () => {
    window.history.replaceState(null, '', '/orders?q=ana&status=pending')
    renderProbe('/orders?q=ana&status=pending')
    expect(screen.getByTestId('seed').textContent.startsWith('ana|')).toBe(true)
    expect(window.location.search).toBe('?status=pending')
  })

  it('gives a new key when the same text is sent again', () => {
    renderProbe('/orders?q=ana')
    const first = screen.getByTestId('seed').textContent
    act(() => { history.push('/orders?q=ana') })
    const second = screen.getByTestId('seed').textContent
    expect(second.startsWith('ana|')).toBe(true)
    expect(second).not.toBe(first)
  })

  it('stays off when disabled or without a query', () => {
    renderProbe('/orders?q=ana', { enabled: false })
    expect(screen.getByTestId('seed').textContent).toBe('none')
  })
})

const SearchProbe = ({ search, onSearch, delay }) => {
  const fieldProps = useSearchFieldQuery(search, onSearch, delay)
  return <SearchField {...fieldProps} label='Search orders' clearLabel='Clear search' />
}

describe('useSearchFieldQuery with Product SearchField', () => {
  const input = () => screen.getByRole('searchbox', { name: 'Search orders' })
  const changeInput = value => fireEvent.change(input(), { target: { value } })
  const clearInput = () => fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  const advance = ms => act(() => { vi.advanceTimersByTime(ms) })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows an initial seed and an unfocused external reseed', () => {
    const onSearch = vi.fn()
    const { rerender } = render(<SearchProbe search='ana' onSearch={onSearch} />)
    expect(input()).toHaveValue('ana')

    rerender(<SearchProbe search='juan' onSearch={onSearch} />)
    expect(input()).toHaveValue('juan')
    expect(onSearch).not.toHaveBeenCalled()
  })

  it('preserves a focused draft on a nonempty reseed and accepts an external reset', () => {
    vi.useFakeTimers()
    const onSearch = vi.fn()
    const { rerender } = render(<SearchProbe search='a' onSearch={onSearch} />)
    input().focus()
    changeInput('abc')

    rerender(<SearchProbe search='ab' onSearch={onSearch} />)
    expect(input()).toHaveValue('abc')

    rerender(<SearchProbe search='' onSearch={onSearch} />)
    expect(input()).toHaveValue('')
    expect(input()).toHaveFocus()
    advance(750)
    expect(onSearch).not.toHaveBeenCalled()
  })

  it('debounces the raw text from the last change and leaves Enter alone', () => {
    vi.useFakeTimers()
    const onSearch = vi.fn()
    render(<SearchProbe search='' onSearch={onSearch} />)
    changeInput('a')
    advance(500)
    changeInput('  ana  ')
    expect(input()).toHaveValue('  ana  ')
    fireEvent.keyDown(input(), { key: 'Enter' })

    advance(749)
    expect(onSearch).not.toHaveBeenCalled()
    advance(1)
    expect(onSearch.mock.calls).toEqual([['  ana  ']])
  })

  it('clears immediately, cancels the pending draft and restores focus', () => {
    vi.useFakeTimers()
    const onSearch = vi.fn()
    render(<SearchProbe search='' onSearch={onSearch} />)
    changeInput('ana')
    screen.getByRole('button', { name: 'Clear search' }).focus()
    clearInput()

    expect(input()).toHaveValue('')
    expect(input()).toHaveFocus()
    expect(onSearch.mock.calls).toEqual([['']])
    advance(750)
    expect(onSearch.mock.calls).toEqual([['']])
  })

  it('dispatches each change and clear once when delay is zero', () => {
    const onSearch = vi.fn()
    render(<SearchProbe search='' onSearch={onSearch} delay={0} />)
    changeInput(' ana ')
    expect(onSearch.mock.calls).toEqual([[' ana ']])
    clearInput()
    expect(onSearch.mock.calls).toEqual([[' ana '], ['']])
  })

  it('cancels a pending search on unmount', () => {
    vi.useFakeTimers()
    const onSearch = vi.fn()
    const { unmount } = render(<SearchProbe search='' onSearch={onSearch} />)
    changeInput('ana')
    unmount()
    advance(750)
    expect(onSearch).not.toHaveBeenCalled()
  })
})
