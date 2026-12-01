/* eslint-disable import/first */
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  showToast: vi.fn(),
  session: [{ token: 'test-token', user: { id: 7, level: 0 } }]
}))

vi.mock('../../../contexts/SessionContext', () => ({
  useSession: () => mocks.session
}))
vi.mock('../../../contexts/ApiContext', () => {
  const emptyResponse = async () => ({ content: { error: false, result: [], pagination: { total: 0, current_page: 1, page_size: 10, total_pages: 0 } } })
  const chain = () => new Proxy(function () {}, {
    get: (target, prop) => {
      if (prop === 'then') return undefined
      if (prop === 'get') return emptyResponse
      return () => chain()
    },
    apply: () => chain()
  })
  const ordering = new Proxy({}, {
    get: (target, prop) => {
      if (prop === 'root') return 'https://api.test/v400/en/demo'
      if (prop === 'project') return 'demo'
      if (prop === 'then') return undefined
      return () => chain()
    }
  })
  return { useApi: () => [ordering] }
})
vi.mock('../../../contexts/ToastContext', () => ({
  useToast: () => [null, { showToast: mocks.showToast }],
  ToastType: { Info: 'info', Success: 'success', Error: 'error' }
}))
vi.mock('../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback]
}))

import { PosMenuBusinessList } from '../index'

// A connected card (ConnectedPosCard) enables the plugin of its integration through the list's controller: the same
// call as the switch of Settings › Developers, then the integrations are read again so every card and row sees the plugin enabled.
const wansoft = { id: 12, key: 'wansoft_integration', name: 'Wansoft', type: 'pos', plugin_id: 40, plugin_root: 'https://wansoft.example', plugin: { id: 40, enabled: false } }

let controller
const UI = (props) => {
  controller = props
  return null
}

const json = (body) => Promise.resolve({ json: async () => body })

describe('PosMenuBusinessList · enable the plugin of an integration', () => {
  let fetchMock
  let enableAnswer

  beforeEach(() => {
    controller = null
    enableAnswer = () => json({ error: false, result: { id: 40, enabled: true } })
    mocks.showToast.mockReset()
    fetchMock = vi.fn((url, options = {}) => {
      if (url.endsWith('/third_party_integrations')) return json({ error: false, result: [wansoft] })
      if (url.endsWith('/plugins/40') && options.method === 'POST') return enableAnswer()
      return json({ error: false, result: [] })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<PosMenuBusinessList UIComponent={UI} businesses={[]} integrationType='pos' />)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const posts = () => fetchMock.mock.calls.filter(([url, options]) => url.endsWith('/plugins/40') && options?.method === 'POST')
  const integrationReads = () => fetchMock.mock.calls.filter(([url]) => url.endsWith('/third_party_integrations')).length

  it('posts enabled to the plugin, reads the integrations again and says it is enabled', async () => {
    await waitFor(() => expect(controller.integrationsList.thirdPartyIntegrations.length).toBeGreaterThan(0))
    const readsBefore = integrationReads()

    let enabled
    await act(async () => { enabled = await controller.handleEnablePlugin(wansoft) })

    expect(enabled).toBe(true)
    expect(posts()).toHaveLength(1)
    const [, options] = posts()[0]
    expect(JSON.parse(options.body)).toEqual({ enabled: true })
    expect(options.headers.Authorization).toBe('Bearer test-token')
    expect(integrationReads()).toBe(readsBefore + 1)
    expect(mocks.showToast).toHaveBeenCalledWith('success', 'Wansoft plugin enabled.')
    expect(controller.enablingPluginId).toBeNull()
  })

  it('an answer with an error says the reason, reads nothing again and returns false', async () => {
    await waitFor(() => expect(controller.integrationsList.thirdPartyIntegrations.length).toBeGreaterThan(0))
    const readsBefore = integrationReads()
    enableAnswer = () => json({ error: true, result: ['You do not have permission'] })

    let enabled
    await act(async () => { enabled = await controller.handleEnablePlugin(wansoft) })

    expect(enabled).toBe(false)
    expect(integrationReads()).toBe(readsBefore)
    expect(mocks.showToast).toHaveBeenCalledWith('error', 'You do not have permission')
    expect(controller.enablingPluginId).toBeNull()
  })

  it('a request that never reached the API says so in words, not «Failed to fetch»', async () => {
    await waitFor(() => expect(controller.integrationsList.thirdPartyIntegrations.length).toBeGreaterThan(0))
    enableAnswer = () => Promise.reject(new TypeError('Failed to fetch'))

    let enabled
    await act(async () => { enabled = await controller.handleEnablePlugin(wansoft) })

    expect(enabled).toBe(false)
    expect(mocks.showToast).toHaveBeenCalledWith('error', 'The integration did not respond. Please try again.')
  })

  it('an integration with no plugin sends nothing', async () => {
    await waitFor(() => expect(controller.integrationsList.thirdPartyIntegrations.length).toBeGreaterThan(0))

    let enabled
    await act(async () => { enabled = await controller.handleEnablePlugin({ id: 99, name: 'Stub', plugin_id: null, plugin: null }) })

    expect(enabled).toBe(false)
    expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(0)
  })

  it('names the plugin being enabled while the request runs', async () => {
    await waitFor(() => expect(controller.integrationsList.thirdPartyIntegrations.length).toBeGreaterThan(0))
    let release
    enableAnswer = () => new Promise(resolve => { release = () => resolve({ json: async () => ({ error: false, result: {} }) }) })

    let pending
    act(() => { pending = controller.handleEnablePlugin(wansoft) })
    await waitFor(() => expect(controller.enablingPluginId).toBe(40))
    await act(async () => { release(); await pending })
    expect(controller.enablingPluginId).toBeNull()
  })
})
