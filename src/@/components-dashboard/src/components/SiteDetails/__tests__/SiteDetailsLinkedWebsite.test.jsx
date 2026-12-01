import React from 'react'
import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../contexts/SessionContext', () => ({
  useSession: () => [{ token: 'test-token', user: { level: 0 } }]
}))
vi.mock('../../../contexts/ApiContext', () => ({
  useApi: () => [{ root: 'https://api.test', project: 'demo' }]
}))
vi.mock('../../../contexts/ToastContext', () => ({
  useToast: () => [{}, { showToast: vi.fn() }],
  ToastType: { Info: 'info', Success: 'success', Error: 'error' }
}))
vi.mock('../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (key, text) => text]
}))

import { SiteDetails } from '../index'

const SITE = { id: 7, name: 'Kiosk', code: 'kiosk', type: 'app', product_type: 'kiosk_app', web_site_id: null }
const SITES = [
  { id: 1, name: 'Shop', product_type: 'marketplace_website' },
  { id: 2, name: 'Legacy', product_type: null, type: 'orderingweb' },
  { id: 3, name: 'Other app', product_type: 'store_app' },
  { id: 7, name: 'Kiosk', product_type: 'marketplace_website' }
]

const answer = (body) => Promise.resolve({ json: () => Promise.resolve(body) })

let ui
const draw = async (props = {}) => {
  ui = null
  const UI = (uiProps) => {
    ui = uiProps
    return null
  }
  render(<SiteDetails UIComponent={UI} site={SITE} sitesList={[SITE]} {...props} />)
  await waitFor(() => expect(ui).not.toBeNull())
}

beforeEach(() => {
  global.fetch = vi.fn()
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SiteDetails controller · linked website', () => {
  it('does not fetch until the UI asks, then loads the complete list of sites and keeps the storefront ones', async () => {
    global.fetch.mockImplementation(() => answer({ error: false, result: SITES }))
    await draw()
    expect(global.fetch).not.toHaveBeenCalled()
    await act(async () => { await ui.handleLoadWebsites() })
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(global.fetch.mock.calls[0][0]).toBe('https://api.test/sites')
    expect(global.fetch.mock.calls[0][1].method).toBe('GET')
    expect(ui.websitesState.loaded).toBe(true)
    expect(ui.websitesState.sites.map(site => site.id)).toEqual([1, 2, 7])
  })

  it('asks once', async () => {
    global.fetch.mockImplementation(() => answer({ error: false, result: SITES }))
    await draw()
    await act(async () => { await ui.handleLoadWebsites() })
    await act(async () => { await ui.handleLoadWebsites() })
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('reports a failure without breaking, and can ask again', async () => {
    global.fetch.mockImplementationOnce(() => answer({ error: true, result: ['Nope'] }))
    await draw()
    await act(async () => { await ui.handleLoadWebsites() })
    expect(ui.websitesState.error).toEqual(['Nope'])
    expect(ui.websitesState.loading).toBe(false)
    global.fetch.mockImplementationOnce(() => answer({ error: false, result: SITES }))
    await act(async () => { await ui.handleLoadWebsites() })
    expect(ui.websitesState.error).toBeNull()
    expect(ui.websitesState.loaded).toBe(true)
  })

  it('reports a request that throws', async () => {
    global.fetch.mockImplementation(() => Promise.reject(new Error('Network down')))
    await draw()
    await act(async () => { await ui.handleLoadWebsites() })
    expect(ui.websitesState.error).toEqual(['Network down'])
  })

  it('sends web_site_id as a number and as null through the normal save', async () => {
    global.fetch.mockImplementation(() => answer({ error: false, result: { ...SITE, web_site_id: 1 } }))
    await draw()
    act(() => { ui.handleChangeInput({ target: { name: 'web_site_id', value: 1 } }) })
    await waitFor(() => expect(ui.formState.changes).toEqual({ web_site_id: 1 }))
    await act(async () => { await ui.handleUpdateSite(undefined, { inlineError: true }) })
    expect(global.fetch.mock.calls[0][0]).toBe('https://api.test/sites/7')
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ web_site_id: 1 })

    act(() => { ui.handleChangeInput({ target: { name: 'web_site_id', value: null } }) })
    await waitFor(() => expect(ui.formState.changes).toEqual({ web_site_id: null }))
    await act(async () => { await ui.handleUpdateSite(undefined, { inlineError: true }) })
    expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toEqual({ web_site_id: null })
  })

  it('returns the refusal of the API so the form can show it', async () => {
    global.fetch.mockImplementation(() => answer({ error: true, result: ['The website is not a storefront'], error_codes: ['web_site.not_web'] }))
    await draw()
    let out
    await act(async () => { out = await ui.handleUpdateSite({ web_site_id: 4 }, { inlineError: true }) })
    expect(out).toEqual({ error: true, result: ['The website is not a storefront'] })
  })
})
