// redesign end-to-end, through the real WhatsAppBotsList controller, WhatsAppBotCreate, CreateBrandDialog and the
// REAL BusinessBrandGENDetail controller + UI (the brand form is not mocked; only SessionContext/ApiContext — to control the
// token and the API root, as `WhatsAppBots.test.jsx` already does — and `fetch`, the network, are stand-ins).
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { WhatsAppBots } from '../index'
import { ToastProvider } from '~components/contexts/ToastContext'
import theme from '~/theme.json'

const mocks = vi.hoisted(() => ({
  session: [{ token: 'test-token', user: { id: 7, level: 0 } }],
  api: [{ root: 'https://api.test/v400/en/demo' }]
}))

vi.mock('~components/contexts/SessionContext', () => ({ useSession: () => mocks.session }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => mocks.api }))

const respond = (body, ok = true) => Promise.resolve({ ok, json: async () => body })

const choose = (name, value) => fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } })

describe('WhatsApp bot create · quick-create brand', () => {
  let fetchMock

  beforeEach(() => {
    fetchMock = vi.fn((url, options) => {
      const href = String(url)
      if (href.includes('/franchises') && options?.method === 'POST') {
        return respond({ error: false, result: { id: 91, name: 'Pizza Hat', logo: null } })
      }
      if (href.includes('/franchises')) {
        return respond({ error: false, result: [] })
      }
      if (href.includes('/ai/agents') && options?.method === 'POST') {
        return respond({ error: false, result: { id: 500 } })
      }
      return respond({ error: false, result: [], pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 0 } })
    })
    vi.stubGlobal('fetch', fetchMock)
    document.getElementById('app-modals')?.remove()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    document.getElementById('app-modals')?.remove()
  })

  it('creates a brand in the dialog, selects it, keeps the draft and creates the bot with that franchise id', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WhatsAppBots />, { theme, wrapper: ToastProvider })

    fireEvent.click(await screen.findByRole('button', { name: 'Add WhatsApp bot' }))
    expect(await screen.findByText('There are no brands yet.')).toBeTruthy()

    // values typed before a brand exists are not lost
    choose('Agent Default Language', 'es')
    fireEvent.click(screen.getByRole('switch', { name: 'Enable Agent' }))

    fireEvent.click(screen.getByRole('button', { name: 'Create brand' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add new brand' })
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Pizza Hat')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create brand' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add new brand' })).toBeNull())

    const postFranchise = fetchMock.mock.calls.find(([url, options]) => String(url).includes('/franchises') && options?.method === 'POST')
    expect(postFranchise).toBeTruthy()
    expect(JSON.parse(postFranchise[1].body)).toMatchObject({ name: 'Pizza Hat' })

    // the new brand is selected, and the draft kept what was already typed
    expect(screen.getByRole('button', { name: 'Brand' })).toHaveTextContent('Pizza Hat')
    expect(screen.getByRole('combobox', { name: 'Agent Default Language' })).toHaveValue('es')
    expect(screen.getByRole('switch', { name: 'Enable Agent' })).toBeChecked()

    choose('Branch selection', 'auto')
    fireEvent.click(screen.getByRole('radio', { name: /Manual credentials/ }))
    fireEvent.change(screen.getByLabelText('Phone number ID'), { target: { value: '1077' } })
    fireEvent.change(screen.getByLabelText('Country code'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '5551234567' } })
    fireEvent.change(screen.getByLabelText('Access token'), { target: { value: 'token-1' } })
    fireEvent.change(screen.getByLabelText('WhatsApp Business Account ID'), { target: { value: 'waba-1' } })

    fireEvent.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => {
      const postAgent = fetchMock.mock.calls.find(([url, options]) => String(url).includes('/ai/agents') && options?.method === 'POST')
      expect(postAgent).toBeTruthy()
      expect(JSON.parse(postAgent[1].body)).toMatchObject({ franchise_id: 91 })
    })
  })
})
