/* eslint-disable import/first */
// (batch S, R8): the tables of Webhooks, Api Keys and Plugins in /settings. Two things are pinned:
// the webhooks table scrolls sideways inside its own region (it is wider than a phone, and the hub clips what overflows, so the
// Time column and the row menu were out of reach at 390), and the three-dots button of every row has an accessible name, a 44x44
// touch area and an id of its own. The controllers are stand-ins that mount their UIComponent with fixed props.
import React from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'styled-components'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const runtime = vi.hoisted(() => ({ props: {} }))

vi.mock('../../../../../../index', async () => {
  const react = await import('react')
  const Controller = ({ UIComponent, ...rest }) => react.createElement(UIComponent, { ...rest, ...runtime.props })
  return {
    useLanguage: () => [{ dictionary: {}, language: { code: 'en' } }, (_key, text) => text],
    useApi: () => [{ project: 'demo' }],
    useSession: () => [{ token: 'token' }],
    // #400 (main): PluginList opens plugin pages through usePluginPage, which toasts a page that cannot open
    useToast: () => [{}, { showToast: () => {} }],
    ToastType: { Error: 'error', Success: 'success', Info: 'info' },
    WebhookList: Controller,
    ApiKeysList: Controller,
    PluginList: Controller
  }
})
vi.mock('~ui', () => ({ Modal: () => null }))
vi.mock('../../WebhookDelaySelector', () => ({ WebhookDelaySelector: () => null }))
vi.mock('../../WebhookListSelector', () => ({ WebhookListSelector: () => null }))

import { WebhookList } from '../index'
import { ApiKeysList } from '../../ApiKeysList'
import { PluginList } from '../../PluginList'

const theme = { rtl: false, colors: new Proxy({}, { get: () => '#123456' }) }
const renderWith = (ui) => render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>)

const noop = () => {}
const webhooks = [
  { id: 11, url: 'https://shop.example.test/hooks/orders', hook: 'orders_update', delay: 0 },
  { id: 12, url: 'https://shop.example.test/hooks/drivers', hook: 'drivers_update', delay: 0 }
]
const styleOf = (node) => window.getComputedStyle(node)

describe('WebhookList table', () => {
  beforeEach(() => {
    runtime.props = {
      webhookListState: { loading: false, webhooks },
      isAddMode: false,
      setIsAddMode: noop,
      handleAddNewWebhook: noop,
      handleChangeAddState: noop,
      handleDeleteWebhook: noop,
      changesState: {},
      actionState: {}
    }
  })

  it('scrolls the table sideways inside a named, focusable region', () => {
    renderWith(<WebhookList />)
    const region = screen.getByRole('region', { name: 'Webhooks' })
    expect(region).toHaveAttribute('tabindex', '0')
    expect(styleOf(region).overflowX).toBe('auto')
    expect(within(region).getByRole('table')).toBeInTheDocument()
  })

  it('names every three-dots button after its row, with its own id', () => {
    renderWith(<WebhookList />)
    const buttons = [
      screen.getByRole('button', { name: 'Actions for https://shop.example.test/hooks/orders' }),
      screen.getByRole('button', { name: 'Actions for https://shop.example.test/hooks/drivers' })
    ]
    expect(new Set(buttons.map(button => button.id)).size).toBe(2)
  })

  it('asks before deleting a webhook and deletes it only once confirmed', async () => {
    const handleDeleteWebhook = vi.fn()
    runtime.props = { ...runtime.props, handleDeleteWebhook }
    renderWith(<WebhookList />)
    await userEvent.click(screen.getByRole('button', { name: 'Actions for https://shop.example.test/hooks/drivers' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(handleDeleteWebhook).not.toHaveBeenCalled()
    expect(await screen.findByText('Are you sure to delete this webhook?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(handleDeleteWebhook).toHaveBeenCalledWith(12)
  })
})

// Owner decision 25 B: the row is named after its key's ending, or its position for a short key (never the key)
describe('ApiKeysList table', () => {
  it('names every three-dots button after its row, with its own id', () => {
    runtime.props = {
      apiKeysList: { loading: false, keys: [{ id: 1, key: 'key-alpha' }, { id: 2, key: 'key-beta' }] },
      actionState: {},
      handleDeleteApiKey: noop,
      handleAddApiKey: noop
    }
    renderWith(<ApiKeysList />)
    const buttons = [
      screen.getByRole('button', { name: 'Actions for API key 1' }),
      screen.getByRole('button', { name: 'Actions for API key 2' })
    ]
    expect(new Set(buttons.map(button => button.id)).size).toBe(2)
  })

  it('asks before deleting an API key and deletes it only once confirmed', async () => {
    const handleDeleteApiKey = vi.fn()
    runtime.props = {
      apiKeysList: { loading: false, keys: [{ id: 1, key: 'key-alpha' }, { id: 2, key: 'key-beta' }] },
      actionState: {},
      handleDeleteApiKey,
      handleAddApiKey: noop
    }
    renderWith(<ApiKeysList />)
    await userEvent.click(screen.getByRole('button', { name: 'Actions for API key 2' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(handleDeleteApiKey).not.toHaveBeenCalled()
    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    expect(handleDeleteApiKey).toHaveBeenCalledWith(2)
  })
})

describe('PluginList table', () => {
  // the row menu is the Product Menu (an IconButton named after its row; its 44px area is the coarse-pointer rule of the piece)
  it('names every three-dots button after its row, with its own id', () => {
    runtime.props = {
      pluginListState: {
        loading: false,
        plugins: [
          { id: 1, name: 'Stripe sync', hooks: [], enabled: true, root: 'https://p.test/1', links: {} },
          { id: 2, name: 'Mailer', hooks: [1], enabled: false, root: 'https://p.test/2', links: {} }
        ],
        sysPlugins: []
      },
      isAddMode: false,
      setIsAddMode: noop,
      setNewUrl: noop,
      handleAddNewPlugin: noop,
      actionState: {},
      handleDeletePlugin: noop,
      handleUpdatePlugin: noop,
      handleInstallSysPlugin: noop
    }
    renderWith(<PluginList />)
    const buttons = [
      screen.getByRole('button', { name: 'Actions for Stripe sync' }),
      screen.getByRole('button', { name: 'Actions for Mailer' })
    ]
    expect(screen.getAllByRole('button', { name: /^Actions for / })).toHaveLength(2)
    expect(new Set(buttons.map(button => button.id)).size).toBe(2)
    buttons.forEach(button => expect(button).toHaveClass('odc-btn'))
  })
})

// inside a Sheet that already titles the panel, `hideHeader` drops the repeated heading and keeps the Add button.
describe('hideHeader (the host Sheet titles the panel)', () => {
  it.each([
    ['Webhooks', 'Webhooks', 'Add webhook', () => <WebhookList />, () => <WebhookList hideHeader />, () => ({
      webhookListState: { loading: false, webhooks }, isAddMode: false, setIsAddMode: noop, handleAddNewWebhook: noop, handleChangeAddState: noop, handleDeleteWebhook: noop, changesState: {}, actionState: {}
    })],
    ['Api Keys', 'Api Keys', 'Add API Key', () => <ApiKeysList />, () => <ApiKeysList hideHeader />, () => ({
      apiKeysList: { loading: false, keys: [{ id: 1, key: 'key-alpha' }] }, actionState: {}, handleDeleteApiKey: noop, handleAddApiKey: noop
    })],
    ['Plugins', 'Plugins', 'Add plugin', () => <PluginList />, () => <PluginList hideHeader />, () => ({
      pluginListState: { loading: false, plugins: [], sysPlugins: [] }, isAddMode: false, setIsAddMode: noop, setNewUrl: noop, handleAddNewPlugin: noop, actionState: {}, handleDeletePlugin: noop, handleUpdatePlugin: noop, handleInstallSysPlugin: noop
    })]
  ])('%s keeps its own heading by default and drops it with hideHeader', (_name, _title, add, plain, embedded, props) => {
    runtime.props = props()
    const view = renderWith(plain())
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    view.unmount()

    renderWith(embedded())
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: add }).length).toBeGreaterThan(0)
  })
})
