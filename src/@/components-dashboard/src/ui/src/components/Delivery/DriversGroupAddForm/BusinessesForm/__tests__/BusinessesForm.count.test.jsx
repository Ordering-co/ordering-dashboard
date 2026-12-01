/* eslint-disable import/first */
// redesign D-12 (owner, 2026-10-19): the stores of the add form of a drivers group say how many are selected (all pages, not only
// the ones on screen) in a polite status line next to "Select all" / "Select none"; the buttons call the controller as before.
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from 'styled-components'
import { MemoryRouter } from 'react-router-dom'

import theme from '~/theme.json'
import { createDashboardTheme } from '~/brand/adapter'

const session = vi.hoisted(() => ({ user: { level: 0 } }))
vi.mock('../../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useSession: () => [{ user: session.user }]
}))

import { BusinessesForm } from '..'

const BUSINESSES = [{ id: 1, name: 'Alpha' }, { id: 2, name: 'Beta' }]
const draw = (props = {}) => {
  const handlers = { handleSelectAllBusiness: vi.fn(), handleSelectBusiness: vi.fn() }
  render(
    <MemoryRouter>
    <ThemeProvider theme={createDashboardTheme(theme)}>
      <BusinessesForm
        businesses={BUSINESSES}
        actionState={{ loading: false }}
        selectedBusinessIds={[]}
        {...handlers}
        {...props}
      />
    </ThemeProvider>
    </MemoryRouter>
  )
  return handlers
}

afterEach(() => {
  cleanup()
  session.user = { level: 0 }
})

describe('BusinessesForm · selection count (D-12)', () => {
  it('says how many stores are selected, singular and plural, in a polite status', () => {
    draw({ selectedBusinessIds: [] })
    expect(screen.getByRole('status')).toHaveTextContent('0 stores selected')
    cleanup()
    draw({ selectedBusinessIds: [2] })
    expect(screen.getByRole('status')).toHaveTextContent(/^1 store selected$/)
  })

  it('counts the whole selection, including stores that are not on the page on screen', () => {
    draw({ selectedBusinessIds: [1, 40, 41, 42] })
    expect(screen.getByRole('status')).toHaveTextContent('4 stores selected')
  })

  it('keeps the status while the page loads', () => {
    draw({ selectedBusinessIds: [1, 40], businessesLoading: true })
    expect(screen.getByText('2 stores selected')).toHaveAttribute('role', 'status')
  })

  it('"Select all" and "Select none" call the controller as before', async () => {
    const { handleSelectAllBusiness } = draw({ selectedBusinessIds: [1] })
    await userEvent.click(screen.getByRole('button', { name: 'Select all' }))
    expect(handleSelectAllBusiness).toHaveBeenLastCalledWith(true)
    await userEvent.click(screen.getByRole('button', { name: 'Select none' }))
    expect(handleSelectAllBusiness).toHaveBeenLastCalledWith(false)
    expect(handleSelectAllBusiness).toHaveBeenCalledTimes(2)
  })
})

// with no stores in the project the add form's list was blank and Save failed with «Select at least one business.»
describe('BusinessesForm · no stores', () => {
  const NO_STORES = 'There are no stores yet. A group needs at least one store: add a store first.'

  it('says there are no stores and links to the store add', () => {
    draw({ businesses: [] })
    expect(screen.getByText(NO_STORES)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add new store' })).toHaveAttribute('href', '/stores/add')
  })

  it('without the permission to add a store, only explains', () => {
    session.user = { level: 5 }
    draw({ businesses: [] })
    expect(screen.getByText('No stores yet. Contact your admin.')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('a search that finds nothing only says that nothing matches once it is sent, and clearing it brings the notice back after the empty search', async () => {
    const searchBusinesses = vi.fn()
    draw({ businesses: [], searchBusinesses })
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search stores' }), 'zzz')
    expect(await screen.findByText('Nothing matches your search')).toBeInTheDocument()
    expect(screen.queryByText(NO_STORES)).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Add new store' })).toBeInTheDocument()
    expect(searchBusinesses).toHaveBeenLastCalledWith('')
  })

  it('keeps the message of the add form\'s check above the list, which it describes', () => {
    draw({ businesses: [], fieldErrors: { business: { id: 'err-business', message: 'Select at least one business.' } } })
    expect(screen.getByRole('alert')).toHaveTextContent('Select at least one business.')
    expect(document.getElementById('err-business')).not.toBeNull()
    expect(screen.getByRole('group', { name: 'Businesses' })).toHaveAttribute('aria-describedby', 'err-business')
  })
})
