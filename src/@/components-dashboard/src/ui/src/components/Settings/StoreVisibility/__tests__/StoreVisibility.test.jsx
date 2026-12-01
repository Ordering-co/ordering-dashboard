import React from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Settings › Website & channels › «Who can see your store». Only the network is faked (store_preview, the store list and the
// Builder website); the hook, the dialogs and the components are the real ones.
const net = vi.hoisted(() => ({ request: null, list: null, siteUrl: null }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useApi: () => [{ root: 'https://api.example.test/v400/en/fixture' }],
  useSession: () => [{ token: 'token' }]
}))
vi.mock('../../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.example.test/v400/en/fixture' }] }))
vi.mock('../../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'token' }] }))
vi.mock('../../../../../../utils/storeOnboardingApi', () => ({
  createOnboardingApi: () => ({ request: (...args) => net.request(...args), list: (...args) => net.list(...args) })
}))
vi.mock('../../../../../../utils/storeOnboardingBuilderSite', () => ({ findOnboardingWebsiteUrl: (...args) => net.siteUrl(...args) }))

import { StoreVisibility } from '../StoreVisibility'

const SITE = 'https://shop.example.test'
const failure = status => Object.assign(new Error('request_failed'), { status })
const ONBOARDING_STORE = [{ id: 5, external_id: 'onboarding-a:session-1' }]

// api-core's store_preview in memory
const makeStore = (initial = { private: true, token: 'tok-1', has_password: false }) => {
  const store = { ...initial }
  const calls = []
  net.request = vi.fn(async (path, { method = 'GET', body } = {}) => {
    calls.push({ route: `${method} ${path}`, body })
    if (method === 'PUT') {
      if ('private' in body) store.private = body.private
      if ('password' in body) {
        store.has_password = body.password !== null
        store.password = body.password
      }
    }
    if (path === '/store_preview/revoke') store.token = `${store.token}-new`
    return { ...store }
  })
  return { store, calls }
}

beforeEach(() => {
  net.list = vi.fn(async () => ONBOARDING_STORE)
  net.siteUrl = vi.fn(async () => SITE)
})
afterEach(() => {
  cleanup()
  delete navigator.clipboard
})

const screenSlot = () => within(document.querySelector('[data-slot="settings-store-visibility"]'))
const withClipboard = () => {
  const writeText = vi.fn().mockResolvedValue()
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  return writeText
}

describe('· Who can see your store', () => {
  it('private: the pill, who can see the store, Make public and the demo link row', async () => {
    makeStore()
    render(<StoreVisibility />)
    expect(await screen.findByText('Private preview')).toBeInTheDocument()
    expect(screen.getByText('Only you and people with the demo link or the password can see your store and order. Make it public when you are ready for real customers.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Make public' })).toBeInTheDocument()
    const links = within(document.querySelector('[data-slot="store-visibility-links"]'))
    expect(links.getByText('Demo link:')).toBeInTheDocument()
    expect(await links.findByRole('button', { name: 'Copy link' })).toBeInTheDocument()
    expect(links.getByRole('button', { name: 'Revoke and create a new one' })).toBeInTheDocument()
    expect(links.getByRole('button', { name: 'Add a password' })).toBeInTheDocument()
  })

  it('does not offer to copy a private HTTP preview link and explains how to share it', async () => {
    makeStore()
    net.siteUrl.mockResolvedValue('http://shop.example.test')
    render(<StoreVisibility />)
    await waitFor(() => expect(net.siteUrl).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument()
    expect(await screen.findByText(/Enable HTTPS/)).toBeVisible()
  })

  it('Copy link copies the website url with the preview token, and the new token after a revoke', async () => {
    const user = userEvent.setup()
    makeStore()
    const writeText = withClipboard()
    render(<StoreVisibility />)
    await user.click(await screen.findByRole('button', { name: 'Copy link' }))
    expect(writeText).toHaveBeenCalledWith(`${SITE}/?preview=tok-1`)
    expect(await screen.findByText('Demo link copied')).toBeInTheDocument()
    expect(net.siteUrl).toHaveBeenCalledWith(expect.objectContaining({ businessId: 5 }))
    await user.click(screen.getByRole('button', { name: 'Revoke and create a new one' }))
    await user.click(within(await screen.findByRole('alertdialog', { name: 'Create a new demo link?' })).getByRole('button', { name: 'Create new link' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    // what was said about the old link is not said about the new one
    expect(screen.queryByText('Demo link copied')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(writeText).toHaveBeenLastCalledWith(`${SITE}/?preview=tok-1-new`)
  })

  it('draws no Copy link without a website url, or when the project is not a single onboarding store', async () => {
    makeStore()
    net.siteUrl = vi.fn(async () => null)
    const { unmount } = render(<StoreVisibility />)
    await screen.findByText('Private preview')
    await waitFor(() => expect(net.siteUrl).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Revoke and create a new one' })).toBeInTheDocument()
    unmount()
    for (const rows of [[], [{ id: 5, external_id: 'crm-1' }], [...ONBOARDING_STORE, { id: 6, external_id: 'onboarding-a:other' }]]) {
      net.siteUrl = vi.fn(async () => SITE)
      net.list = vi.fn(async () => rows)
      const view = render(<StoreVisibility />)
      await screen.findByText('Private preview')
      await waitFor(() => expect(net.list).toHaveBeenCalled())
      expect(net.siteUrl).not.toHaveBeenCalled()
      expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull()
      view.unmount()
    }
  })

  it('Make public asks first, then sends private:false and shows the public state with nothing left to do', async () => {
    const user = userEvent.setup()
    const { calls } = makeStore()
    render(<StoreVisibility />)
    await user.click(await screen.findByRole('button', { name: 'Make public' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Make your store public?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(calls.filter(call => call.route.startsWith('PUT'))).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Make public' }))
    await user.click(within(await screen.findByRole('alertdialog', { name: 'Make your store public?' })).getByRole('button', { name: 'Make public' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(calls.at(-1)).toEqual({ route: 'PUT /store_preview', body: { private: false } })
    expect(screen.getByText('Public')).toBeInTheDocument()
    expect(screen.getByText('Anyone with the link can see your store and order.')).toBeInTheDocument()
    expect(screen.getByText('Your store is public. Anyone can see it and place orders.')).toBeInTheDocument()
    for (const name of ['Make public', 'Copy link', 'Revoke and create a new one', 'Add a password']) expect(screen.queryByRole('button', { name })).toBeNull()
    expect(screen.queryByText('Private preview')).toBeNull()
  })

  it('Make public also clears «Demo link copied»', async () => {
    const user = userEvent.setup()
    makeStore()
    withClipboard()
    render(<StoreVisibility />)
    await user.click(await screen.findByRole('button', { name: 'Copy link' }))
    expect(await screen.findByText('Demo link copied')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Make public' }))
    await user.click(within(await screen.findByRole('alertdialog', { name: 'Make your store public?' })).getByRole('button', { name: 'Make public' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(screen.queryByText('Demo link copied')).toBeNull()
    expect(screen.getByText('Your store is public. Anyone can see it and place orders.')).toBeInTheDocument()
  })

  it('a refused Make public keeps the dialog open with its message and the store private', async () => {
    const user = userEvent.setup()
    makeStore()
    render(<StoreVisibility />)
    await user.click(await screen.findByRole('button', { name: 'Make public' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Make your store public?' })
    const request = net.request
    net.request = vi.fn(async (path, options) => { if (options?.method === 'PUT') throw failure(400); return request(path, options) })
    await user.click(within(dialog).getByRole('button', { name: 'Make public' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('We could not make your store public. Try again.')
    expect(screen.getByText('Private preview')).toBeInTheDocument()
  })

  it('the password dialog saves a valid password and then offers Change password; Remove password takes it away', async () => {
    const user = userEvent.setup()
    const { calls } = makeStore()
    render(<StoreVisibility />)
    await user.click(await screen.findByRole('button', { name: 'Add a password' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add a password' })
    await user.type(within(dialog).getByLabelText('Password', { selector: 'input' }), 'short')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Use between 8 and 64 characters.')).toBeInTheDocument()
    await user.clear(within(dialog).getByLabelText('Password', { selector: 'input' }))
    await user.type(within(dialog).getByLabelText('Password', { selector: 'input' }), 'correct horse')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.at(-1)).toEqual({ route: 'PUT /store_preview', body: { password: 'correct horse' } })
    await user.click(await screen.findByRole('button', { name: 'Change password' }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Change password' })).getByRole('button', { name: 'Remove password' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.at(-1)).toEqual({ route: 'PUT /store_preview', body: { password: null } })
    expect(await screen.findByRole('button', { name: 'Add a password' })).toBeInTheDocument()
  })

  // api-core returns the preview password to the owner
  const passwordInput = () => screen.getByLabelText('Preview password', { selector: 'input' })

  it('shows the password only after Show, copies it, and never paints any of it while hidden', async () => {
    const user = userEvent.setup()
    makeStore({ private: true, token: 'tok-1', has_password: true, password: 'fixture-pass-1234' })
    const writeText = withClipboard()
    render(<StoreVisibility />)
    await screen.findByText('Private preview')
    expect(passwordInput()).toHaveAttribute('type', 'password')
    expect(passwordInput()).toHaveAttribute('readonly')
    expect(passwordInput()).toHaveValue('fixture-pass-1234')
    expect(document.body.textContent).not.toContain('1234') // no «Ends in …1234»
    await user.click(screen.getByRole('button', { name: 'Show Preview password' }))
    expect(passwordInput()).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Hide Preview password' }))
    expect(passwordInput()).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Copy password' }))
    expect(writeText).toHaveBeenCalledWith('fixture-pass-1234')
  })

  it('a password that is set but cannot be read asks to set a new one once, and the new one can be shown', async () => {
    const user = userEvent.setup()
    makeStore({ private: true, token: 'tok-1', has_password: true, password: null })
    render(<StoreVisibility />)
    expect(await screen.findByText('This password was saved before it could be shown. Change it once to be able to see it here.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Preview password', { selector: 'input' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Change password' }))
    const dialog = await screen.findByRole('dialog', { name: 'Change password' })
    await user.type(within(dialog).getByLabelText('Password', { selector: 'input' }), 'fixture-pass-new')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(passwordInput()).toHaveValue('fixture-pass-new')
    expect(screen.queryByText(/saved before it could be shown/)).toBeNull()
  })

  it('draws neither without a password, nor with an api-core that does not send the field yet', async () => {
    for (const initial of [{ private: true, token: 'tok-1', has_password: false, password: null }, { private: true, token: 'tok-1', has_password: true }]) {
      makeStore(initial)
      const view = render(<StoreVisibility />)
      await screen.findByText('Private preview')
      expect(screen.queryByLabelText('Preview password', { selector: 'input' })).toBeNull()
      expect(screen.queryByText(/saved before it could be shown/)).toBeNull()
      view.unmount()
    }
  })

  it('public: the state and no actions', async () => {
    makeStore({ private: false, token: 'tok-1', has_password: false })
    render(<StoreVisibility />)
    expect(await screen.findByText('Public')).toBeInTheDocument()
    expect(screen.getByText('Anyone with the link can see your store and order.')).toBeInTheDocument()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    expect(net.list).not.toHaveBeenCalled() // the site url is only asked for while the store is private
  })

  it('a 404 of store_preview (api-core not deployed yet) says it is not available for this project', async () => {
    net.request = vi.fn(async () => { throw failure(404) })
    render(<StoreVisibility />)
    expect(await screen.findByText('Not available for this project')).toBeInTheDocument()
    expect(screen.queryByText('Public')).toBeNull()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('a read that keeps failing shows an error with Try again, which reads again', async () => {
    const user = userEvent.setup()
    net.request = vi.fn(async () => { throw failure(500) })
    render(<StoreVisibility />)
    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toHaveTextContent('We could not load who can see your store.')
    expect(net.request).toHaveBeenCalledTimes(2)
    makeStore()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Private preview')).toBeInTheDocument()
  })

  it('shows a loading state until the answer', async () => {
    let release
    net.request = vi.fn(() => new Promise(resolve => { release = () => resolve({ private: false, token: 't', has_password: false }) }))
    render(<StoreVisibility />)
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.queryByText('Public')).toBeNull()
    release()
    expect(await screen.findByText('Public')).toBeInTheDocument()
    expect(screenSlot().getByText('Anyone with the link can see your store and order.')).toBeInTheDocument()
  })
})
