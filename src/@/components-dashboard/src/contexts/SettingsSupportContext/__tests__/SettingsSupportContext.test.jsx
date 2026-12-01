import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { ApiContext } from '../../ApiContext'
import { SessionContext } from '../../SessionContext'
import { SettingsSupportProvider, useSettingsSupport } from '../index'
import { loadSettingsSupport } from '../loadSettingsSupport'

// (point 3): the products of the project and what they declare. The network is the only thing replaced (fetch): the
// real ApiContext, SessionContext, builderApi and reader run.

const ROOT = 'https://api.test/v400/en/dev'
const BUILDER = `${ROOT}/dashboard/builder`

const declaringSchema = {
  site: {
    $extensions: {
      'co.ordering.settings': {
        version: 1,
        settings: [
          { key: 'guest_checkout_enabled', support: 'full' },
          { key: 'order_types_allowed', support: 'partial', note_key: 'SETTING_SUPPORT_NOTE_WEB_SEAT_DELIVERY', note: 'Seat delivery is never offered, even if you allow it.' }
        ]
      }
    }
  }
}

const json = (body, status = 200) => Promise.resolve({ ok: status < 400, status, json: async () => body })

let calls
const routeFetch = (routes) => vi.fn((url, options = {}) => {
  calls.push({ url: String(url), method: options.method || 'GET' })
  const path = String(url).split('?')[0]
  const handler = routes[path]
  if (!handler) return json({ error: true, result: ['not found'] }, 404)
  return handler(String(url))
})

const products = (items, totalPages = 1) => json({ error: false, result: items, pagination: { current_page: 1, total_pages: totalPages } })

beforeEach(() => { calls = [] })
afterEach(() => { vi.unstubAllGlobals() })

describe('loadSettingsSupport', () => {
  it('reads one schema per product type and lists legacy sites as not declared, with GET requests only', async () => {
    const fetchMock = routeFetch({
      [`${BUILDER}/products`]: () => products([
        { id: 11, product_type: 'marketplace_website', product_status: 'active' },
        { id: 12, product_type: 'marketplace_website', product_status: 'draft' },
        { id: 21, product_type: 'kiosk_app', product_status: 'active' }
      ]),
      [`${BUILDER}/products/11/theme/schema`]: () => json({ error: false, result: { schema: declaringSchema, format: {} } }),
      [`${BUILDER}/products/21/theme/schema`]: () => json({ error: true, error_codes: ['product.not_web'], result: ['not a website'] }, 422),
      [`${ROOT}/sites`]: () => json({
        error: false,
        result: [
          { id: 1, code: 'website', name: 'Ordering Web', product_type: null },
          { id: 2, code: 'website', name: 'Ordering Web 2' },
          { id: 3, code: 'web_dashboard_x', name: 'Dashboard' },
          { id: 4, code: 'ignored', product_type: 'marketplace_website' }
        ]
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const entries = await loadSettingsSupport({ root: ROOT }, 'tok')

    expect(entries.map(entry => entry.id)).toEqual(['builder:marketplace_website', 'builder:kiosk_app', 'legacy:website'])
    expect(entries[0].declaration.get('guest_checkout_enabled')).toEqual({ support: 'full', note: '', noteKey: '' })
    expect(entries[1].declaration).toBeNull() // the schema call failed: «not declared», never a claim
    expect(entries[2]).toMatchObject({ kind: 'legacy', code: 'website', declaration: null })

    expect(calls.every(call => call.method === 'GET')).toBe(true)
    const schemaCalls = calls.filter(call => call.url.endsWith('/theme/schema'))
    expect(schemaCalls).toHaveLength(2) // one per type, not one per product
    const productsUrl = new URL(calls.find(call => call.url.startsWith(`${BUILDER}/products?`)).url)
    expect(productsUrl.searchParams.get('where')).not.toContain('dashboard')
    expect(productsUrl.searchParams.get('where')).not.toContain('archived')
  })

  it('reads every page of the product list', async () => {
    const fetchMock = routeFetch({
      [`${BUILDER}/products`]: (url) => (new URL(url).searchParams.get('page') === '1'
        ? products([{ id: 1, product_type: 'kiosk_app' }], 2)
        : products([{ id: 2, product_type: 'marketplace_website' }], 2)),
      [`${BUILDER}/products/1/theme/schema`]: () => json({ error: true }, 422),
      [`${BUILDER}/products/2/theme/schema`]: () => json({ error: false, result: { schema: declaringSchema } }),
      [`${ROOT}/sites`]: () => json({ error: false, result: [] })
    })
    vi.stubGlobal('fetch', fetchMock)
    const entries = await loadSettingsSupport({ root: ROOT }, 'tok')
    expect(entries.map(entry => entry.productType)).toEqual(['kiosk_app', 'marketplace_website'])
  })

  it('returns nothing when everything fails (no permission, network down): it never claims', async () => {
    vi.stubGlobal('fetch', vi.fn((url, options = {}) => {
      calls.push({ url: String(url), method: options.method || 'GET' })
      return Promise.reject(new Error('network down'))
    }))
    await expect(loadSettingsSupport({ root: ROOT }, 'tok')).resolves.toEqual([])

    vi.stubGlobal('fetch', routeFetch({
      [`${BUILDER}/products`]: () => json({ error: true, result: ['auth:00'] }, 401),
      [`${ROOT}/sites`]: () => json({ error: true, result: ['auth:00'] }, 401)
    }))
    await expect(loadSettingsSupport({ root: ROOT }, 'tok')).resolves.toEqual([])
    expect(calls.every(call => call.method === 'GET')).toBe(true)
  })

  it('does not request anything without a session', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(loadSettingsSupport({ root: ROOT }, undefined)).resolves.toEqual([])
    await expect(loadSettingsSupport({}, 'tok')).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('SettingsSupportProvider with the real Api and Session contexts', () => {
  const Probe = () => {
    const support = useSettingsSupport()
    if (!support) return <p>no provider</p>
    return <p data-testid='ids'>{support.products.map(product => product.id).join(',') || 'none'}</p>
  }

  const renderProbe = ({ token = 'tok', ordering = { root: ROOT } } = {}) => render(
    <ApiContext.Provider value={[ordering]}>
      <SessionContext.Provider value={[{ token }, () => {}]}>
        <SettingsSupportProvider><Probe /></SettingsSupportProvider>
      </SessionContext.Provider>
    </ApiContext.Provider>
  )

  it('loads once on mount and shares the products', async () => {
    const fetchMock = routeFetch({
      [`${BUILDER}/products`]: () => products([{ id: 11, product_type: 'marketplace_website' }]),
      [`${BUILDER}/products/11/theme/schema`]: () => json({ error: false, result: { schema: declaringSchema } }),
      [`${ROOT}/sites`]: () => json({ error: false, result: [] })
    })
    vi.stubGlobal('fetch', fetchMock)
    renderProbe()
    await waitFor(() => expect(screen.getByTestId('ids')).toHaveTextContent('builder:marketplace_website'))
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(calls.every(call => call.method === 'GET')).toBe(true)
  })

  it('shows nothing and asks for nothing without a token', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderProbe({ token: null })
    expect(screen.getByTestId('ids')).toHaveTextContent('none')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('stays empty when the requests fail', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))))
    renderProbe()
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
    expect(screen.getByTestId('ids')).toHaveTextContent('none')
  })

  it('is null outside the provider', () => {
    const Bare = () => <p>{String(useSettingsSupport())}</p>
    render(<Bare />)
    expect(screen.getByText('null')).toBeInTheDocument()
  })
})
