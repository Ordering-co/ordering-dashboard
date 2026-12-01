import React, { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useApi: () => [{}, { configurations: { subdomain: 'acme' } }]
}))

import { OrderingProductGeneralDetails } from '../index'

const APP = { id: 7, name: 'Kiosk', code: 'kiosk', type: 'app', product_type: 'kiosk_app', web_site_id: null }
const WEBSITE = { id: 9, name: 'Storefront', code: 'sf', product_type: 'marketplace_website', web_site_id: null }
const WEBSITES = [
  { id: 1, name: 'Shop', url: 'https://shop.example.com', product_type: 'marketplace_website' },
  { id: 2, name: 'Legacy', product_type: null, type: 'orderingweb' },
  { id: 9, name: 'Storefront', product_type: 'marketplace_website' }
]

let update
let load

const Host = ({ site = APP, websitesState = { loading: false, loaded: true, sites: WEBSITES, error: null }, adding = false }) => {
  const [changes, setChanges] = useState({})
  return (
    <OrderingProductGeneralDetails
      siteState={{ site: adding ? {} : site }}
      formState={{ loading: false, changes, error: null }}
      isAddMode={adding}
      sitesList={[]}
      websitesState={websitesState}
      handleLoadWebsites={load}
      handleChangeInput={({ target }) => setChanges(current => ({ ...current, [target.name]: target.value }))}
      handleUpdateSite={async (...args) => {
        const result = await update(changes, ...args.slice(1))
        if (!result.error) setChanges({})
        return result
      }}
      resetChanges={() => setChanges({})}
    />
  )
}

const select = () => screen.queryByRole('combobox', { name: /^Linked website/ })

beforeEach(() => {
  update = vi.fn(async () => ({ error: false, result: { id: 7 } }))
  load = vi.fn()
})
afterEach(() => cleanup())

describe('General · linked website', () => {
  it('is shown for an app and asks the controller for the websites', () => {
    render(<Host />)
    expect(select()).toBeTruthy()
    expect(load).toHaveBeenCalled()
    expect(screen.getByText('Order and cart recovery emails for this product will link to the selected website.')).toBeTruthy()
  })

  it('is hidden for a storefront website, a legacy website and a new product', () => {
    const { unmount } = render(<Host site={WEBSITE} />)
    expect(select()).toBeNull()
    expect(load).not.toHaveBeenCalled()
    unmount()
    const legacy = render(<Host site={{ id: 3, name: 'Old', code: 'old', product_type: null, type: 'web_marketplace_26' }} />)
    expect(select()).toBeNull()
    legacy.unmount()
    render(<Host adding />)
    expect(select()).toBeNull()
  })

  it('lists None and the storefront websites, never the site itself', async () => {
    const user = userEvent.setup()
    render(<Host site={{ ...APP, id: 9 }} />)
    await user.click(select())
    const labels = (await screen.findAllByRole('option')).map(option => option.textContent)
    expect(labels).toEqual(['None', 'Shop (shop.example.com)', 'Legacy'])
  })

  it('puts the chosen website in the changes sent to the API', async () => {
    const user = userEvent.setup()
    render(<Host />)
    await user.click(select())
    await user.click(await screen.findByRole('option', { name: /Shop/ }))
    const bar = await screen.findByRole('group', { name: 'Save changes' })
    await user.click(within(bar).getByRole('button', { name: /^Save/ }))
    await waitFor(() => expect(update).toHaveBeenCalled())
    expect(update.mock.calls[0][0]).toEqual({ web_site_id: 1 })
  })

  it('sends null for None when the app was linked', async () => {
    const user = userEvent.setup()
    render(<Host site={{ ...APP, web_site_id: 1 }} />)
    expect(select()).toHaveTextContent('Shop (shop.example.com)')
    await user.click(select())
    await user.click(await screen.findByRole('option', { name: 'None' }))
    const bar = await screen.findByRole('group', { name: 'Save changes' })
    await user.click(within(bar).getByRole('button', { name: /^Save/ }))
    await waitFor(() => expect(update).toHaveBeenCalled())
    expect(update.mock.calls[0][0]).toEqual({ web_site_id: null })
  })

  it('does not count a change back to the saved value, and discard clears it', async () => {
    const user = userEvent.setup()
    render(<Host site={{ ...APP, web_site_id: 1 }} />)
    await user.click(select())
    await user.click(await screen.findByRole('option', { name: /Legacy/ }))
    const bar = await screen.findByRole('group', { name: 'Save changes' })
    await user.click(within(bar).getByRole('button', { name: 'Discard' }))
    expect(select()).toHaveTextContent('Shop (shop.example.com)')
    expect(screen.queryByRole('group', { name: 'Save changes' })).toBeNull()
  })

  it('shows the API message when the link is refused', async () => {
    update = vi.fn(async () => ({ error: true, result: ['That website is not a storefront'] }))
    const user = userEvent.setup()
    render(<Host />)
    await user.click(select())
    await user.click(await screen.findByRole('option', { name: /Legacy/ }))
    const bar = await screen.findByRole('group', { name: 'Save changes' })
    await user.click(within(bar).getByRole('button', { name: /^Save/ }))
    expect(await screen.findByText('That website is not a storefront')).toBeTruthy()
  })

  it('shows the select disabled with the current value while loading or after a failure', () => {
    const { unmount } = render(<Host site={{ ...APP, web_site_id: 1 }} websitesState={{ loading: true, loaded: false, sites: [], error: null }} />)
    expect(select()).toBeDisabled()
    expect(select()).toHaveTextContent('#1')
    unmount()
    render(<Host websitesState={{ loading: false, loaded: false, sites: [], error: ['x'] }} />)
    expect(select()).toBeDisabled()
    expect(screen.getByText('The websites could not be loaded.')).toBeTruthy()
  })
})
