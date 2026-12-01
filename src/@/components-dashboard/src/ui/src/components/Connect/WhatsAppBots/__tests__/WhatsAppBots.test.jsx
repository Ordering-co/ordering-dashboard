import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { WhatsAppBots } from '../index'
import theme from '~/theme.json'

const mocks = vi.hoisted(() => ({
  session: [{ token: 'test-token', user: { id: 7, level: 0 } }],
  api: [{ root: 'https://api.test/v400/en/demo' }]
}))

vi.mock('~components/contexts/SessionContext', () => ({ useSession: () => mocks.session }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => mocks.api }))

const bot = {
  id: 4,
  provider: 'whatsapp',
  provider_type: 'chat_bot',
  franchise_id: 67,
  enabled: true,
  provider_settings: { country_code: '1', phone_number: '5551234567', access_token: 'secret-meta-token' }
}

const respond = (body, ok = true) => Promise.resolve({ ok, json: async () => body })

describe('WhatsApp bots list switch', () => {
  let fetchMock

  beforeEach(() => {
    fetchMock = vi.fn((url) => String(url).includes('/franchises')
      ? respond({ error: false, result: [{ id: 67, name: 'Pizza Hat', logo: null }] })
      : respond({ error: false, result: [bot], pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 1 } }))
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('toggles enabled only and shows the error without a delete control', async () => {
    renderWithProviders(<WhatsAppBots />, { theme })

    const disable = await screen.findByRole('switch', { name: 'Disable' })
    await waitFor(() => expect(disable).toBeChecked())
    expect(screen.queryByRole('button', { name: /delete/i })).toBeNull()

    fetchMock.mockImplementationOnce(() => respond({ error: false, result: { id: 4, enabled: false } }))
    fireEvent.click(disable)

    const enable = await screen.findByRole('switch', { name: 'Enable' })
    await waitFor(() => expect(enable).not.toBeChecked())
    const saveCall = fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT')
    expect(saveCall[0]).toBe('https://api.test/v400/en/demo/ai/agents/4')
    expect(JSON.parse(saveCall[1].body)).toEqual({ enabled: false })

    fetchMock.mockImplementationOnce(() => respond({ error: true, result: ['ERROR_ACCESS_DENIED'] }, false))
    fireEvent.click(enable)

    expect(await screen.findByRole('alert')).toHaveTextContent('The bot could not be updated.')
    expect(screen.getByRole('switch', { name: 'Enable' })).toBeTruthy()
  })

  it('opens the test chat from the list without putting the session token in the link', async () => {
    window.localStorage.setItem('token', 'session-secret-token')
    const withoutNumber = {
      ...bot,
      id: 8,
      enabled: false,
      provider_settings: { country_code: '', phone_number: '' }
    }
    fetchMock.mockImplementation((url) => String(url).includes('/franchises')
      ? respond({ error: false, result: [{ id: 67, name: 'Pizza Hat', logo: null }] })
      : respond({
        error: false,
        result: [bot, withoutNumber],
        pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 2 }
      }))
    renderWithProviders(<WhatsAppBots />, { theme })

    const buttons = await screen.findAllByRole('button', { name: 'Test WhatsApp Agent' })
    expect(buttons).toHaveLength(1)
    fireEvent.click(buttons[0])

    const link = await screen.findByRole('link', { name: 'Open WhatsApp Link' })
    expect(link.getAttribute('href')).toBe('https://wa.me/15551234567')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(document.body.innerHTML).not.toContain('session-secret-token')
    window.localStorage.removeItem('token')
  })

  it('disables only the switch that is saving', async () => {
    const other = {
      ...bot,
      id: 8,
      enabled: false,
      provider_settings: { country_code: '57', phone_number: '3001234567' }
    }
    const list = { error: false, result: [bot, other], pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 2 } }
    fetchMock.mockImplementation((url) => String(url).includes('/franchises')
      ? respond({ error: false, result: [{ id: 67, name: 'Pizza Hat', logo: null }] })
      : respond(list))
    renderWithProviders(<WhatsAppBots />, { theme })
    await screen.findByText('WhatsApp bot #8')
    const [savingSwitch] = screen.getAllByRole('switch')
    await waitFor(() => expect(savingSwitch).toBeChecked())

    let release
    fetchMock.mockImplementation((url, options) => {
      if (options?.method === 'PUT') {
        return new Promise((resolve) => {
          release = () => resolve({ ok: true, json: async () => ({ error: false, result: { id: 4, enabled: false } }) })
        })
      }
      return String(url).includes('/franchises')
        ? respond({ error: false, result: [{ id: 67, name: 'Pizza Hat', logo: null }] })
        : respond(list)
    })
    fireEvent.click(savingSwitch)

    await waitFor(() => expect(screen.getAllByRole('switch')[0]).toBeDisabled())
    expect(screen.getAllByRole('switch')[1]).toBeEnabled()

    release()
    await waitFor(() => expect(screen.getAllByRole('switch')[0]).toBeEnabled())
    expect(screen.getAllByRole('switch')[1]).toBeEnabled()
  })

  it('opens the panel from a row and pages through the API', async () => {
    const list = (page) => ({
      error: false,
      result: [bot],
      pagination: { current_page: page, page_size: 10, total_pages: 2, total: 12 }
    })
    fetchMock.mockImplementation((url) => String(url).includes('/franchises')
      ? respond({ error: false, result: [{ id: 67, name: 'Pizza Hat', logo: null }] })
      : respond(list(Number(new URL(String(url)).searchParams.get('page')))))
    renderWithProviders(<WhatsAppBots />, { theme })

    expect(await screen.findByRole('switch', { name: 'Disable' })).toBeTruthy()
    expect(await screen.findByText(/Showing/)).toHaveTextContent('Showing 1–10 of 12')
    expect(document.getElementById('whatsapp_bot_settings')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await waitFor(() => {
      const pages = fetchMock.mock.calls.map(([url]) => new URL(String(url)).searchParams.get('page')).filter(Boolean)
      expect(pages).toContain('2')
    })

    fireEvent.click((await screen.findByRole('switch', { name: 'Disable' })).closest('tr'))
    await waitFor(() => expect(document.getElementById('whatsapp_bot_settings')).toBeTruthy())
    window.history.replaceState(null, '', window.location.pathname)
  })

  it('hides the settings panel when it is closed after loading with ?id=', async () => {
    renderWithProviders(<WhatsAppBots />, {
      theme,
      initialEntries: ['/connect/whatsapp-bots?id=4']
    })

    await waitFor(() => {
      expect(document.getElementById('whatsapp_bot_settings')).toBeTruthy()
    })

    fireEvent.click(document.getElementById('whatsapp_bot_settings').querySelector('button'))

    await waitFor(() => {
      expect(document.getElementById('whatsapp_bot_settings')).toBeNull()
    })
  })

  it('offers the add action in the empty state, with the same handler as the header', async () => {
    fetchMock.mockImplementation((url) => String(url).includes('/franchises')
      ? respond({ error: false, result: [{ id: 67, name: 'Pizza Hat', logo: null }] })
      : respond({ error: false, result: [], pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 0 } }))
    renderWithProviders(<WhatsAppBots />, { theme })

    await screen.findByText('There are no WhatsApp bots yet.')
    const adds = screen.getAllByRole('button', { name: 'Add WhatsApp bot' })
    expect(adds).toHaveLength(2)
    fireEvent.click(adds[1])
    await waitFor(() => expect(document.getElementById('whatsapp_bot_create')).toBeTruthy())
  })

  it('draws cards on a phone, with the switch and the test button working as in the table', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    renderWithProviders(<WhatsAppBots />, { theme })

    const disable = await screen.findByRole('switch', { name: 'Disable' })
    expect(document.querySelector('table')).toBeNull()
    expect(disable.closest('.odc-order-card')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Test WhatsApp Agent' }).closest('.odc-order-card')).toBeTruthy()

    fetchMock.mockImplementationOnce(() => respond({ error: false, result: { id: 4, enabled: false } }))
    fireEvent.click(disable)
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Enable' })).not.toBeChecked())
    const saveCall = fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT')
    expect(saveCall[0]).toBe('https://api.test/v400/en/demo/ai/agents/4')
    expect(JSON.parse(saveCall[1].body)).toEqual({ enabled: false })
  })
})
