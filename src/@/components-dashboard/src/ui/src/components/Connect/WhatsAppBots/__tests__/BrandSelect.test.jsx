import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { BrandSelect } from '../BrandSelect'

const brands = [
  { id: 1, name: 'Alpha', enabled: true },
  { id: 2, name: 'Closed', enabled: false }
]

describe('Brand select', () => {
  it('loads the next page when the list reaches the end', () => {
    const onLoadMore = vi.fn()
    const onChange = vi.fn()
    renderWithProviders(
      <BrandSelect
        aria-label='Brand'
        value='1'
        brands={brands}
        hasNextPage
        onLoadMore={onLoadMore}
        onChange={onChange}
        disabledLabel='Disabled'
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Brand' }))
    fireEvent.click(screen.getByRole('option', { name: 'Closed (Disabled)' }))
    expect(onChange).not.toHaveBeenCalled()

    const list = screen.getByRole('listbox')
    Object.defineProperty(list, 'scrollHeight', { value: 400, configurable: true })
    Object.defineProperty(list, 'clientHeight', { value: 192, configurable: true })
    Object.defineProperty(list, 'scrollTop', { value: 180, configurable: true })
    fireEvent.scroll(list)

    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('offers a Create brand row at the end of the list, not an option, and it is one Tab away from the last brand', async () => {
    const user = userEvent.setup()
    const onCreateBrand = vi.fn()
    renderWithProviders(
      <BrandSelect
        aria-label='Brand'
        value=''
        brands={brands}
        onCreateBrand={onCreateBrand}
        createBrandLabel='Create brand'
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Brand' }))
    const createRow = screen.getByRole('button', { name: 'Create brand' })
    expect(screen.queryByRole('option', { name: 'Create brand' })).toBeNull()

    // The component focuses the first enabled option itself, on open, through a requestAnimationFrame (not
    // synchronous with the click): wait for that real focus to settle before tabbing from it, so a slow frame
    // under a busy test run can never land after the Tab and steal the focus back (a flake, not a real bug).
    const alphaOption = screen.getByRole('option', { name: 'Alpha' })
    await waitFor(() => expect(alphaOption).toHaveFocus())
    await user.tab()
    expect(createRow).toHaveFocus()

    await user.click(createRow)
    expect(onCreateBrand).toHaveBeenCalledTimes(1)
  })

  it('mounts the menu in the dialog host and Escape closes only the menu', async () => {
    const host = document.createElement('div')
    host.className = 'od-dialog-shared-host'
    document.body.appendChild(host)
    const outside = vi.fn()
    document.addEventListener('keydown', outside)
    renderWithProviders(<BrandSelect aria-label='Brand' value='1' brands={brands} />, { container: host.appendChild(document.createElement('div')) })

    fireEvent.click(screen.getByRole('button', { name: 'Brand' }))
    const list = screen.getByRole('listbox')
    expect(host.contains(list)).toBe(true)

    fireEvent.keyDown(list.querySelector('[role="option"]'), { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(outside).not.toHaveBeenCalled() // a Sheet or Dialog around it never sees this Escape
    document.removeEventListener('keydown', outside)
    host.remove()
  })
})
