/* eslint-disable import/first */
// , part 3 (v2): Connect › Order with Google. With no store on Google it is an invitation to activate one; with
// some, it lists them with the «Google state» pill (each state with its count), «Activate store» opens the picker of the stores
// not on Google, each row opens the store section that fits it, and the page shows nothing for a project without Google.
import React from 'react'
import { MemoryRouter, Route } from 'react-router-dom'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({}))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, text) => text],
  useSession: () => [{ user: state.user }],
  useApi: () => [{ project: {} }],
  useUtils: () => [{ getTimeAgo: () => '2 hours ago', optimizeImage: (src) => src, parseDate: (date) => date }],
  // The controller is tested on its own; here it hands the UI what the test sets
  GoogleActionsStores: ({ UIComponent, ...props }) => (state.controllerProps = props) && (
    <UIComponent
      {...props}
      storesState={state.storesState}
      pagination={state.pagination || { currentPage: 1, pageSize: 10, totalPages: 1, total: state.storesState.stores.length }}
      filter={state.filter}
      searchValue=''
      handleChangeFilter={state.handleChangeFilter}
      handleChangeSearch={() => {}}
      handleChangePage={state.handleChangePage}
      handleChangePageSize={() => {}}
    />
  )
}))
vi.mock('../../../../contexts/InfoShareContext', () => ({ useInfoShare: () => [{ isCollapse: false }, { handleMenuCollapse: () => {} }] }))
// The store's section is tested on its own; here it says which store and how it was opened, and reports a change
vi.mock('../../../Stores/BusinessOrderWithGoogle', () => ({
  BusinessOrderWithGoogle: ({ business, embedded, onChange }) => (
    <div data-testid='store-google-section'>
      {business.id} {embedded ? 'embedded' : 'page'}
      <button type='button' onClick={onChange}>changed</button>
    </div>
  )
}))
vi.mock('../../../../hooks/useGoogleActionsVisibility', () => ({ useGoogleActionsVisibility: () => state.visibility }))

import { OrderWithGoogle, getGoogleActionsRowSection } from '../index'

const store = (id, name, googleActions) => ({ id, name, slug: name.toLowerCase(), city: { name: 'New York' }, google_actions: googleActions })

let location
const renderPage = () => render(
  <MemoryRouter initialEntries={['/connect/order-with-google']}>
    <OrderWithGoogle />
    <Route path='*' render={(props) => { location = props.location; return null }} />
  </MemoryRouter>
)

beforeEach(() => {
  state.visibility = {
    loading: false,
    visible: true,
    status: { can_activate: true, counts: { sent: 2, ready: 0, processing: 0, skipped: 1, not_activated: 2594 } },
    refresh: vi.fn()
  }
  state.storesState = {
    loading: false,
    error: null,
    stores: [
      store(3, 'Sample Store', { google_actions_status: 'sent', status: 'ready', url: 'https://shop.example.test/store/sample', changed_at: '2020-01-10 08:00:00' }),
      store(7, 'Demo Grill', { google_actions_status: 'skipped', status: 'skipped', status_reason: 'no_location', changed_at: '2020-01-09 08:00:00' }),
      store(9, 'New Place', null),
      store(12, 'Turned Off', { google_actions_status: 'not_activated', status: 'off', updated_at: '2020-01-01 08:00:00' })
    ]
  }
  window.history.replaceState({}, '', '/')
  state.filter = null
  state.user = { level: 0 }
  state.handleChangeFilter = vi.fn()
  state.handleChangePage = vi.fn()
  state.pagination = null
})
afterEach(cleanup)

describe('OrderWithGoogle', () => {
  it('filters by Google state from the pill of the filter bar, each activated state with its count', () => {
    renderPage()
    expect(state.controllerProps.baseStatus).toBeUndefined() // the page's list: `activated` by default
    fireEvent.click(screen.getByRole('button', { name: /Google state/ }))
    expect(screen.getByRole('radio', { name: 'Sent to Google (2)' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /Not activated/ })).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Not sent (1)' }))
    expect(state.handleChangeFilter).toHaveBeenCalledWith('skipped')
  })

  it('shows the chosen state as a chip, and clears it', () => {
    state.filter = 'skipped'
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Remove Google state Not sent filter' }))
    expect(state.handleChangeFilter).toHaveBeenCalledWith(null)
  })

  it('with no store on Google invites to activate one, with no list', () => {
    state.visibility.status.counts = { sent: 0, ready: 0, processing: 0, skipped: 0, not_activated: 2594 }
    renderPage()
    expect(screen.getByRole('heading', { name: 'No store is on Google yet' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByRole('button', { name: /Google state/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Activate store' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Activate a store' }))
    expect(screen.getByRole('dialog', { name: 'Activate a store on Google' })).toBeInTheDocument()
  })

  it('activates another store from the picker of the stores not on Google, a deactivated one marked', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Activate store' }))
    const dialog = screen.getByRole('dialog', { name: 'Activate a store on Google' })
    expect(state.controllerProps.baseStatus).toBe('not_activated')
    // a deactivated store is `status: 'off'`; one never activated has no `google_actions`
    expect(within(dialog).getAllByText('Previously activated')).toHaveLength(1)
    fireEvent.click(within(dialog).getByRole('button', { name: /New Place/ }))
    expect(screen.queryByRole('dialog', { name: 'Activate a store on Google' })).toBeNull()
    expect(screen.getByTestId('store-google-section')).toHaveTextContent('9 embedded')
  })

  it('asks for the next page when the picker list is scrolled to its end, only while there is one', () => {
    const observers = []
    vi.stubGlobal('IntersectionObserver', class {
      constructor (callback) { this.callback = callback; observers.push(this) }
      observe () {}
      disconnect () {}
    })
    state.pagination = { currentPage: 1, pageSize: 20, totalPages: 2, total: 30 }
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Activate store' }))
    observers.at(-1).callback([{ isIntersecting: true }])
    expect(state.handleChangePage).toHaveBeenCalledWith(2)
    vi.unstubAllGlobals()
  })

  it('lists each store by id with its city, its short state on Google and the link Google opens', () => {
    renderPage()
    expect(screen.getByRole('rowheader', { name: /Sample Store/ })).toHaveTextContent('New York')
    expect(screen.getByText('Sent')).toBeInTheDocument()
    expect(screen.getByText('No location')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'shop.example.test/store/sample' })).toHaveAttribute('href', 'https://shop.example.test/store/sample')
    expect(screen.getAllByText('Not activated').length).toBeGreaterThan(1)
    // when what each store sends last changed (`changed_at`), not when it was last checked
    expect(screen.getByRole('columnheader', { name: 'Last change' })).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Checked' })).toBeNull()
  })

  it('opens a store in the panel beside the list, and sends a store not sent to the section that fixes it', () => {
    renderPage()
    expect(screen.getAllByRole('button', { name: 'Activate' }).length).toBe(2)
    expect(screen.getByRole('link', { name: 'Fix' })).toHaveAttribute('href', '/stores/list?id=7&section=store_details&tab=location')

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    const panel = screen.getByTestId('store-google-section')
    expect(panel).toHaveTextContent('3 embedded')
    expect(location.pathname).toBe('/connect/order-with-google')
    expect(window.location.search).toBe('?id=3')

    // after an activation or a deactivation the panel reloads the page of stores
    fireEvent.click(within(panel).getByRole('button', { name: 'changed' }))
    expect(state.handleChangePage).toHaveBeenCalledWith(1)
  })

  it('goes to the store section that fixes why a store is not sent', () => {
    renderPage()
    fireEvent.click(screen.getByRole('link', { name: 'Fix' }))
    expect(`${location.pathname}${location.search}`).toBe('/stores/list?id=7&section=store_details&tab=location')
  })

  it('opens the panel instead of a section the person cannot open', () => {
    state.user = { level: 2, selected_access: true } // this role has no Store details
    renderPage()
    expect(screen.queryByRole('link', { name: 'Fix' })).toBeNull()
  })

  it('refreshes the project status and the page of stores', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(state.visibility.refresh).toHaveBeenCalled()
    expect(state.handleChangePage).toHaveBeenCalledWith(1)
  })

  it('shows nothing to do for a project without Google', () => {
    state.visibility = { loading: false, visible: false, status: { can_activate: false, counts: {} }, refresh: vi.fn() }
    renderPage()
    expect(screen.getByText('Order with Google is not available for this project yet.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Stores by state' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull()
  })
})

describe('OrderWithGoogle · ?state=', () => {
  it('opens on the state the address names (the Home sends skipped) and takes it out of the address', () => {
    window.history.replaceState({}, '', '/connect/order-with-google?state=skipped')
    renderPage()
    expect(state.controllerProps.defaultFilter).toBe('skipped')
    expect(window.location.search).toBe('')
  })

  it('ignores a state it does not know', () => {
    window.history.replaceState({}, '', '/connect/order-with-google?state=whatever')
    renderPage()
    expect(state.controllerProps.defaultFilter).toBeNull()
  })
})

describe('getGoogleActionsRowSection', () => {
  it('sends a store not sent to the section that fixes it, else to Order with Google', () => {
    expect(getGoogleActionsRowSection('skipped', 'no_schedule')).toBe('schedule')
    expect(getGoogleActionsRowSection('skipped', 'disabled')).toBe('google_actions')
    expect(getGoogleActionsRowSection('sent', null)).toBe('google_actions')
    expect(getGoogleActionsRowSection('not_activated', null)).toBe('google_actions')
  })
})
