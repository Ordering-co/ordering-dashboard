// (the four developer cards are real buttons, and the focus enters the panel and comes back to its card). the
// panels are Product Sheets, which own the room of their close button, so the SideBar padding checks of and are gone.
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders, defaultTheme } from '~/__tests__/helpers/testUtils'

const runtime = vi.hoisted(() => ({ width: 1440, level: 0 }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useSession: () => [{ user: { level: runtime.level } }]
}))

vi.mock('../../../../../../components/McpTokens', () => ({ MCP_ALLOWED_LEVELS: [0, 2] }))

vi.mock('../../../../contexts/InfoShareContext', () => ({
  useInfoShare: () => [{ isCollapse: false }, { handleMenuCollapse: vi.fn() }]
}))

vi.mock('../../../../hooks/useWindowSize', () => ({
  useWindowSize: () => ({ width: runtime.width, height: 900 })
}))

vi.mock('../../../../../../utils/settingsRedirects', () => ({
  buildSettingsPath: ({ group, category, id }) => `/settings?group=${group}&category=${category}${id ? `&id=${id}` : ''}`
}))

vi.mock('react-hubspot-form', () => ({ default: () => null }))

vi.mock('../../PluginList', () => ({ PluginList: ({ hideHeader }) => <div data-testid='plugin-list'>{!hideHeader && <h1>Plugins</h1>}<button type='button'>Add plugin</button></div> }))
vi.mock('../../WebhookList', () => ({ WebhookList: ({ hideHeader }) => <div data-testid='webhook-list'>{!hideHeader && <h1>Webhooks</h1>}<button type='button'>Add webhook</button></div> }))
vi.mock('../../ApiKeysList', () => ({ ApiKeysList: ({ hideHeader }) => <div data-testid='api-keys-list'>{!hideHeader && <h1>Api Keys</h1>}<button type='button'>Add API Key</button></div> }))
vi.mock('../../McpTokens', () => ({ McpTokens: ({ hideHeader }) => <div data-testid='mcp-tokens'>{!hideHeader && <h1>MCP (Claude Code &amp; Codex)</h1>}</div> }))
vi.mock('../../DoordashConnect', () => ({ DoordashConnect: () => null }))
vi.mock('../../LalaMoveConnect', () => ({ LalaMoveConnect: () => null }))
vi.mock('../../Deliverect', () => ({ Deliverect: () => null }))
vi.mock('../../ItsaCheckmate', () => ({ ItsaCheckmate: () => null }))
vi.mock('../../PickerExpress', () => ({ PickerExpress: () => null }))
vi.mock('../PaymentGateway', () => ({ PaymentGateway: () => null }))
vi.mock('../Analytics', () => ({ Analytics: () => null }))

import { IntegrationListing } from '../index'

const theme = { ...defaultTheme, images: { general: {} } }

const render = (search = '') => renderWithProviders(<IntegrationListing avoidExpand />, {
  theme,
  initialEntries: [`/settings?group=developers&category=developers${search}`]
})

const CARDS = ['Plugins', 'Webhooks', 'Api Keys', 'MCP (Claude Code & Codex)']

describe('IntegrationListing developer cards', () => {
  afterEach(() => {
    runtime.width = 1440
  })

  it('makes each card a native button that Tab reaches', async () => {
    const user = userEvent.setup()
    render()

    CARDS.forEach(name => expect(screen.getByRole('button', { name })).toBeInTheDocument())

    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Plugins' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Webhooks' }))
  })

  it('opens a panel with Enter and with Space', async () => {
    const user = userEvent.setup()
    render()

    screen.getByRole('button', { name: 'Webhooks' }).focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByTestId('webhook-list')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByTestId('webhook-list')).not.toBeInTheDocument())

    screen.getByRole('button', { name: 'Api Keys' }).focus()
    await user.keyboard(' ')
    expect(await screen.findByTestId('api-keys-list')).toBeInTheDocument()
  })

  it('moves the focus into the panel when it opens and back to its card when it closes', async () => {
    const user = userEvent.setup()
    render()

    const card = screen.getByRole('button', { name: 'Plugins' })
    card.focus()
    await user.keyboard('{Enter}')

    const panel = await screen.findByTestId('plugin-list')
    const sheet = panel.closest('[role="dialog"]')
    expect(sheet).toHaveAccessibleName('Plugins')
    await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true))

    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByTestId('plugin-list')).not.toBeInTheDocument())
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Plugins' }))
  })

  it('also returns the focus to the card when Escape closes the panel', async () => {
    const user = userEvent.setup()
    render()

    screen.getByRole('button', { name: 'Api Keys' }).focus()
    await user.keyboard('{Enter}')
    await screen.findByTestId('api-keys-list')

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('api-keys-list')).not.toBeInTheDocument())
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Api Keys' }))
  })
})

describe('IntegrationListing panels', () => {
  it.each([
    ['Plugins', 'plugin-list'],
    ['Webhooks', 'webhook-list'],
    ['Api Keys', 'api-keys-list'],
    ['MCP (Claude Code & Codex)', 'mcp-tokens']
  ])('%s opens in a Sheet named after its card', async (name, testId) => {
    render()

    fireEvent.click(screen.getByRole('button', { name }))
    const content = await screen.findByTestId(testId)

    expect(content.closest('[role="dialog"]')).toHaveAccessibleName(name)
    expect(content.parentElement).toHaveClass('odc-int-panel')
  })

  it('has no MCP card or panel for a user without the MCP level', () => {
    runtime.level = 5
    render()

    expect(screen.queryByRole('button', { name: 'MCP (Claude Code & Codex)' })).not.toBeInTheDocument()
    runtime.level = 0
  })

  // The Sheet already titles each panel, so the panel must not repeat it as a first-level heading.
  it.each([
    ['Plugins', 'plugin-list'],
    ['Webhooks', 'webhook-list'],
    ['Api Keys', 'api-keys-list'],
    ['MCP (Claude Code & Codex)', 'mcp-tokens']
  ])('%s panel has no heading of its own inside the Sheet', async (name, testId) => {
    render()

    fireEvent.click(screen.getByRole('button', { name }))
    const dialog = (await screen.findByTestId(testId)).closest('[role="dialog"]')

    expect(within(dialog).queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(within(dialog).getAllByRole('heading', { name })).toHaveLength(1)
  })

  it('a user without the MCP level who arrives with ?id=mcpTokens still gets the panel (it shows its own notice)', async () => {
    runtime.level = 5
    render('&id=mcpTokens')

    expect(await screen.findByTestId('mcp-tokens')).toBeInTheDocument()
    runtime.level = 0
  })
})
