import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const session = vi.hoisted(() => ({ user: { id: 7, level: 0 }, token: 'jwt' }))
const events = vi.hoisted(() => ({ emit: vi.fn() }))
const utils = vi.hoisted(() => ({ parseDate: vi.fn((value) => `day(${String(value).slice(0, 10)})`) }))

vi.mock('../../../../../../contexts/SessionContext', () => ({
  useSession: () => [session]
}))

vi.mock('../../../../../../contexts/ApiContext', () => ({
  useApi: () => [{ root: 'https://api.test/v400/en/demo' }]
}))

vi.mock('../../../../../../index', async () => {
  const { AppMigration } = await vi.importActual('../../../../../../components/AppMigration')
  return {
    AppMigration,
    useLanguage: () => [{ language: { code: 'en' } }, (_key, fallback) => fallback],
    useEvent: () => [events],
    useUtils: () => [utils]
  }
})

import { AppMigration, AppMoved } from '..'

const MIGRATION_URL = 'https://api.test/v400/en/demo/dashboard/builder/apps/12/migration'

/** Answers GET and POST of the migration; each handler returns `[status, body]`. */
const mockApi = ({ get, post }) => {
  global.fetch = vi.fn((url, options = {}) => {
    const method = options.method || 'GET'
    expect(url).toBe(MIGRATION_URL)
    expect(options.headers.Authorization).toBe('Bearer jwt')
    const [status, body] = method === 'POST' ? post() : get()
    return Promise.resolve({ ok: status < 400, status, json: async () => body })
  })
}

const preview = (overrides = {}) => ({
  status: 'eligible',
  from: { base_id: 70, code: 'app_business_26', name: 'App Business 26' },
  to: { base_id: 103, code: 'app_business_theming', name: 'App Business Theming' },
  version: { from: '1.0.7', to: '1.0.8' },
  moved: [
    { kind: 'identity', code: 'name', name: 'App name', platform: null, note: null },
    { kind: 'credential', code: 'google_service_android', name: 'Google Service', platform: 'android', note: null },
    { kind: 'image', code: 'logo', name: 'Logo', platform: null, note: 'derived' }
  ],
  not_moved: [
    { kind: 'color', code: 'colors.secundary', name: 'Secondary color', platform: null, reason: 'not_set_by_decision' },
    { kind: 'image', code: 'welcome', name: 'Welcome background', platform: null, reason: 'no_equivalent' },
    { kind: 'image', code: 'icon', name: 'Notification icon', platform: 'ios', reason: 'file_missing' }
  ],
  warnings: ['app_migration.logotype_derived', 'app_migration.splash_logo_derived', 'app_migration.splash_logo_default'],
  ...overrides
})

const migrated = (overrides = {}) => preview({ status: 'migrated', product_id: 31, ...overrides })

const renderMigration = (props = {}) => renderWithProviders(<AppMigration appId={12} {...props} />)

const openDialog = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Migrate to the new app' }))
  return screen.findByRole('alertdialog', { name: 'Migrate to the new app?' })
}

describe('AppMigration · the entry', () => {
  beforeEach(() => {
    events.emit.mockClear()
  })

  it('offers the migration when the app is eligible, and sends nothing before the dialog is confirmed', async () => {
    mockApi({ get: () => [200, { error: false, result: preview() }] })
    renderMigration()
    expect(await screen.findByRole('heading', { name: 'A new version of this app is ready' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Migrate to the new app' })).toBeEnabled()
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(global.fetch.mock.calls[0][1].method).toBe('GET')
  })

  it('shows nothing for an app with no successor, for the other refusals, or when the API has no migrations', async () => {
    const onChange = vi.fn()
    mockApi({ get: () => [200, { error: false, result: preview({ status: 'not_eligible', reasons: ['app_migration.no_successor'] }) }] })
    const { container, unmount } = renderMigration({ onChange })
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ loading: false, migration: expect.objectContaining({ status: 'not_eligible' }) })))
    expect(container).toBeEmptyDOMElement()
    unmount()

    mockApi({ get: () => [200, { error: false, result: preview({ status: 'not_eligible', reasons: ['app_migration.nothing_to_migrate'] }) }] })
    const empty = renderMigration()
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    expect(empty.container).toBeEmptyDOMElement()
    empty.unmount()

    mockApi({ get: () => [404, { error: true, result: ['Not found'] }] })
    const view = renderMigration({ onChange })
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith({ loading: false, migration: null }))
    expect(view.container).toBeEmptyDOMElement()
  })

  it('draws nothing while it loads', () => {
    global.fetch = vi.fn(() => new Promise(() => {}))
    const { container } = renderMigration()
    expect(container).toBeEmptyDOMElement()
  })

  it('says a build is running, with no button', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ status: 'not_eligible', reasons: ['app_migration.build_in_progress'] }) }] })
    renderMigration()
    expect(await screen.findByRole('heading', { name: 'A build is running' })).toBeInTheDocument()
    expect(screen.getByText(/when the build ends/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Migrate to the new app' })).toBeNull()
  })

  it('asks the API again when the app changes', async () => {
    mockApi({ get: () => [200, { error: false, result: preview() }] })
    const { rerender } = renderWithProviders(<AppMigration appId={12} />)
    await screen.findByRole('button', { name: 'Migrate to the new app' })
    global.fetch = vi.fn(() => Promise.resolve({ ok: true, status: 200, json: async () => ({ error: false, result: preview({ status: 'not_eligible', reasons: ['app_migration.no_successor'] }) }) }))
    rerender(<AppMigration appId={13} />)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Migrate to the new app' })).toBeNull())
    expect(global.fetch.mock.calls[0][0]).toBe('https://api.test/v400/en/demo/dashboard/builder/apps/13/migration')
  })
})

describe('AppMigration · the build deadline', () => {
  const NOTICE_LINE = 'You can keep building this app until day(2027-01-10). After that day it can only be migrated.'

  it('adds the last build day to the offer while builds are open', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ build_until: '2027-01-10', builds_open: true }) }] })
    renderMigration()
    expect(await screen.findByRole('heading', { name: 'A new version of this app is ready' })).toBeInTheDocument()
    expect(screen.getByText(NOTICE_LINE)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Migrate to the new app' })).toBeEnabled()
    // a calendar day: read as that day, never as an instant to shift
    expect(utils.parseDate).toHaveBeenCalledWith('2027-01-10 00:00:00', { dateOnly: true, utc: false })
  })

  it('says nothing about a deadline the base does not have', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ build_until: null, builds_open: true }) }] })
    renderMigration()
    await screen.findByRole('heading', { name: 'A new version of this app is ready' })
    expect(screen.queryByText(/keep building this app/)).toBeNull()
  })

  it('does not crowd the warning dialog with it', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ build_until: '2027-01-10', builds_open: true }) }] })
    renderMigration()
    const dialog = await openDialog()
    expect(within(dialog).queryByText(/keep building this app/)).toBeNull()
  })

  it('after the day the app can no longer be built: a warning with the same button', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ build_until: '2027-01-10', builds_open: false }) }] })
    const { container } = renderMigration()
    expect(await screen.findByRole('heading', { name: 'This app can no longer be built' })).toBeInTheDocument()
    expect(screen.getByText('This app could be built from My products until day(2027-01-10). Migrate it to the new app to keep publishing updates.')).toBeInTheDocument()
    expect(container.querySelector('.odc-appmig')).toHaveAttribute('data-tone', 'warning')
    expect(screen.queryByText(/keep building this app/)).toBeNull()
    expect(screen.queryByRole('heading', { name: 'A new version of this app is ready' })).toBeNull()
    // it still migrates
    const dialog = await openDialog()
    expect(within(dialog).getByRole('button', { name: 'Migrate' })).toBeDisabled()
  })

  it('an app that can’t be migrated and can’t be built says only that, with no button', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ status: 'not_eligible', reasons: ['app_migration.no_successor'], build_until: '2027-01-10', builds_open: false }) }] })
    const { container } = renderMigration()
    expect(await screen.findByRole('heading', { name: 'This app can no longer be built' })).toBeInTheDocument()
    expect(screen.getByText('This app could be built from My products until day(2027-01-10).')).toBeInTheDocument()
    expect(screen.queryByText(/Migrate it to the new app/)).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('.odc-appmig')).toHaveAttribute('data-tone', 'warning')
  })

  it('an app that can’t be migrated and can still be built shows nothing', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ status: 'not_eligible', reasons: ['app_migration.no_successor'], build_until: '2027-01-10', builds_open: true }) }] })
    const { container } = renderMigration()
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('a running build is told before the closed builds', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ status: 'not_eligible', reasons: ['app_migration.build_in_progress'], build_until: '2027-01-10', builds_open: false }) }] })
    renderMigration()
    expect(await screen.findByRole('heading', { name: 'A build is running' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'This app can no longer be built' })).toBeNull()
  })
})

describe('AppMigration · the warning dialog', () => {
  beforeEach(() => {
    events.emit.mockClear()
  })

  it('warns, lists what moves and what does not from the preview, and the version', async () => {
    mockApi({ get: () => [200, { error: false, result: preview() }] })
    renderMigration()
    const dialog = await openDialog()
    expect(within(dialog).getByText('This can’t be undone. After you migrate, this app leaves My products and you can’t go back to it or build it again.')).toBeInTheDocument()
    expect(within(dialog).getByText(/The new app is a redesign: it has many changes to its screens to make it better, but it is not the same as the previous one\. Review it in the Builder before you build it and publish it to your users\./)).toBeInTheDocument()
    expect(within(dialog).getByText('Apps already installed keep working. To give your users the new app, build it in the Builder and publish it to the stores.')).toBeInTheDocument()
    expect(within(dialog).getByText('Version: 1.0.7 → 1.0.8')).toBeInTheDocument()

    const moved = within(dialog).getByRole('region', { name: 'What we move' })
    const movedItems = within(moved).getAllByRole('listitem')
    expect(movedItems.map(item => item.textContent)).toEqual([
      'App name',
      'Google ServiceAndroid',
      'LogoAdapted from your old image. You can upload a sharper one.'
    ])

    const notMoved = within(dialog).getByRole('region', { name: 'What is not moved' })
    const notMovedItems = within(notMoved).getAllByRole('listitem')
    expect(notMovedItems.map(item => item.textContent)).toEqual([
      'Secondary colorLeft out on purpose: you can set it again in the new app.',
      'Welcome backgroundThe new app has no equivalent.',
      'Notification iconiOSIts file is missing.'
    ])

    expect(within(dialog).getByText('The launch screen still has the default logo. Upload yours before you build.')).toBeInTheDocument()
    // nothing was sent
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('draws no list for what the app does not have', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ not_moved: [], warnings: [] }) }] })
    renderMigration()
    const dialog = await openDialog()
    expect(within(dialog).queryByRole('region', { name: 'What is not moved' })).toBeNull()
    expect(within(dialog).getByRole('region', { name: 'What we move' })).toBeInTheDocument()
  })

  it('keeps Migrate disabled until the box is ticked', async () => {
    mockApi({ get: () => [200, { error: false, result: preview() }], post: () => [200, { error: false, result: migrated() }] })
    renderMigration()
    const dialog = await openDialog()
    const migrate = within(dialog).getByRole('button', { name: 'Migrate' })
    const box = within(dialog).getByRole('checkbox', { name: 'I understand this can’t be undone and that the new app is different from this one' })
    expect(box).toHaveAttribute('aria-checked', 'false')
    expect(migrate).toBeDisabled()
    fireEvent.click(migrate)
    expect(global.fetch).toHaveBeenCalledTimes(1)

    fireEvent.click(box)
    expect(box).toHaveAttribute('aria-checked', 'true')
    expect(migrate).toBeEnabled()
    fireEvent.click(box)
    expect(migrate).toBeDisabled()
  })

  it('does nothing when it is cancelled, and asks for the box again when it opens again', async () => {
    mockApi({ get: () => [200, { error: false, result: preview() }] })
    renderMigration()
    let dialog = await openDialog()
    fireEvent.click(within(dialog).getByRole('checkbox'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(global.fetch).toHaveBeenCalledTimes(1)

    dialog = await openDialog()
    expect(within(dialog).getByRole('checkbox')).toHaveAttribute('aria-checked', 'false')
    expect(within(dialog).getByRole('button', { name: 'Migrate' })).toBeDisabled()
  })

  it('runs the migration with the confirmation and cannot be left while it runs', async () => {
    let finish
    mockApi({
      get: () => [200, { error: false, result: preview() }],
      post: () => [200, { error: false, result: migrated() }]
    })
    const get = global.fetch
    global.fetch = vi.fn((url, options = {}) => {
      if ((options.method || 'GET') !== 'POST') return get(url, options)
      return new Promise(resolve => {
        finish = () => resolve({ ok: true, status: 200, json: async () => ({ error: false, result: migrated() }) })
      })
    })
    renderMigration()
    const dialog = await openDialog()
    fireEvent.click(within(dialog).getByRole('checkbox'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Migrate' }))

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2))
    const [, options] = global.fetch.mock.calls[1]
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ confirm: true })
    // in flight: the dialog can't be closed or cancelled, and the run can't be repeated
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeDisabled()
    const busy = within(dialog).getByRole('button', { name: 'Migrate' })
    expect(busy).toHaveAttribute('aria-busy', 'true')
    expect(busy).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(busy)
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    // neither Escape nor a second press sends anything
    expect(global.fetch).toHaveBeenCalledTimes(2)

    finish()
    expect(await screen.findByRole('dialog', { name: 'Your app was migrated' })).toBeInTheDocument()
  })
})

describe('AppMigration · the result', () => {
  beforeEach(() => {
    events.emit.mockClear()
  })

  const run = async (final = migrated()) => {
    mockApi({ get: () => [200, { error: false, result: preview() }], post: () => [200, { error: false, result: final }] })
    const onMigrated = vi.fn()
    renderMigration({ onMigrated })
    const dialog = await openDialog()
    fireEvent.click(within(dialog).getByRole('checkbox'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Migrate' }))
    const result = await screen.findByRole('dialog', { name: 'Your app was migrated' })
    return { result, onMigrated }
  }

  it('shows the final report, the warnings worded for a person, and opens the product in the Builder', async () => {
    const final = migrated({ moved: [{ kind: 'identity', code: 'name', name: 'App name', platform: null, note: null }], not_moved: [{ kind: 'image', code: 'welcome', name: 'Welcome background', platform: null, reason: 'no_equivalent' }] })
    const { result, onMigrated } = await run(final)
    expect(onMigrated).toHaveBeenCalledWith(final)
    expect(within(result).getByRole('region', { name: 'What we moved' })).toHaveTextContent('App name')
    expect(within(result).getByRole('region', { name: 'What was not moved' })).toHaveTextContent('Welcome background')
    expect(within(result).getByText('We adapted your old logo for the app’s theme. Upload a sharper one in the Builder.')).toBeInTheDocument()
    expect(within(result).getByText('We adapted your old logo for the launch screen. Upload a sharper one in the Builder.')).toBeInTheDocument()
    expect(within(result).getByText('The launch screen still has the default logo. Upload yours before you build.')).toBeInTheDocument()
    expect(within(result).getByText('Version: 1.0.7 → 1.0.8')).toBeInTheDocument()
    // the warning dialog is gone
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())

    fireEvent.click(within(result).getByRole('button', { name: 'Open in Builder' }))
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'builder_app', params: { productId: 31 } })
  })

  it('keeps the way into the Builder once the report is closed', async () => {
    const { result } = await run()
    fireEvent.click(within(result).getAllByRole('button', { name: 'Close' }).at(-1))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('heading', { name: 'Your app was migrated' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Migrate to the new app' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'See what was moved' }))
    expect(await screen.findByRole('dialog', { name: 'Your app was migrated' })).toBeInTheDocument()
  })

  it('treats a 409 already migrated as the end: the moved message, with its product', async () => {
    mockApi({
      get: () => [200, { error: false, result: preview() }],
      post: () => [409, { error: true, result: ['This app was already migrated.'], error_codes: ['app_migration.already_migrated'], product_id: 44 }]
    })
    const onMigrated = vi.fn()
    renderMigration({ onMigrated })
    const dialog = await openDialog()
    fireEvent.click(within(dialog).getByRole('checkbox'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Migrate' }))

    expect(await screen.findByRole('heading', { name: 'This app moved to the Builder' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onMigrated).toHaveBeenCalledWith({ status: 'migrated', product_id: 44 })
    // no new GET: the 409 already says where it is
    expect(global.fetch).toHaveBeenCalledTimes(2)
    fireEvent.click(screen.getByRole('button', { name: 'Open in Builder' }))
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'builder_app', params: { productId: 44 } })
  })

  it('a 409 with no product sends to the Builder’s list', async () => {
    mockApi({
      get: () => [200, { error: false, result: preview() }],
      post: () => [409, { error: true, result: ['x'], error_codes: ['app_migration.already_migrated'] }]
    })
    renderMigration()
    const dialog = await openDialog()
    fireEvent.click(within(dialog).getByRole('checkbox'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Migrate' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Open the Builder' }))
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'builder' })
  })

  it('says the app moved when its preview already says so', async () => {
    mockApi({ get: () => [200, { error: false, result: migrated() }] })
    renderMigration()
    expect(await screen.findByRole('heading', { name: 'This app moved to the Builder' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open in Builder' }))
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'builder_app', params: { productId: 31 } })
  })
})

describe('AppMigration · converted images and what is missing', () => {
  const CONVERTED_WARNING = 'We cropped some of your images to fit the new app. Check how they look and upload new ones if the framing is off.'
  const MISSING_TITLE = 'To upload before your first build'
  const MISSING_TEXT = 'The app moves anyway, but it can’t be activated or built until you set these in the Builder.'
  const missing = [
    { kind: 'image', code: 'app_icon', name: 'App icon', platform: 'ios' },
    { kind: 'credential', code: 'google_maps_api_key', name: 'Google Maps API key', platform: null },
    // a kind this version does not know is listed all the same
    { kind: 'a_kind_from_the_future', code: 'push_key', name: 'Push key', platform: 'android' }
  ]
  const withMissing = { missing, warnings: ['app_migration.required_missing'] }

  beforeEach(() => {
    events.emit.mockClear()
  })

  it('an API without the new fields shows what it showed before: no block, no extra line', async () => {
    mockApi({ get: () => [200, { error: false, result: preview() }] })
    renderMigration()
    const dialog = await openDialog()
    expect(within(dialog).queryByText(MISSING_TITLE)).toBeNull()
    expect(within(dialog).queryByText(CONVERTED_WARNING)).toBeNull()
    expect(within(dialog).queryByText('Cropped to fit the new app.')).toBeNull()
    expect(dialog.querySelectorAll('h3').length).toBe(2)
    expect(within(dialog).getAllByRole('listitem').length).toBe(6)
  })

  it('a converted image says it was cropped, and its warning is worded', async () => {
    const moved = [{ kind: 'image', code: 'tutorial_1', name: 'Tutorial 1', platform: null, note: 'converted' }, { kind: 'image', code: 'logo', name: 'Logo', platform: null, note: 'derived' }]
    mockApi({ get: () => [200, { error: false, result: preview({ moved, warnings: ['app_migration.image_converted'] }) }] })
    renderMigration()
    const dialog = await openDialog()
    const items = within(within(dialog).getByRole('region', { name: 'What we move' })).getAllByRole('listitem')
    expect(items.map(item => item.textContent)).toEqual([
      'Tutorial 1Cropped to fit the new app.',
      'LogoAdapted from your old image. You can upload a sharper one.'
    ])
    expect(within(dialog).getByText(CONVERTED_WARNING)).toBeInTheDocument()
  })

  it('the preview lists what is missing, with the platform, and the warning is not said twice', async () => {
    mockApi({ get: () => [200, { error: false, result: preview(withMissing) }] })
    renderMigration()
    const dialog = await openDialog()
    const block = within(dialog).getByRole('region', { name: MISSING_TITLE })
    expect(within(block).getByText(MISSING_TEXT)).toBeInTheDocument()
    expect(within(block).getAllByRole('listitem').map(item => item.textContent)).toEqual(['App iconiOS', 'Google Maps API key', 'Push keyAndroid'])
    // the block is the only place the warning is told
    expect(within(dialog).getAllByText(MISSING_TEXT).length).toBe(1)
    expect(dialog.querySelectorAll('.odc-appmig-notice').length).toBe(1) // the "can't be undone" one
    // information only: it does not stop the confirmation
    fireEvent.click(within(dialog).getByRole('checkbox'))
    expect(within(dialog).getByRole('button', { name: 'Migrate' })).toBeEnabled()
  })

  it('the final report lists it too, next to the way into the Builder', async () => {
    mockApi({
      get: () => [200, { error: false, result: preview(withMissing) }],
      post: () => [200, { error: false, result: migrated(withMissing) }]
    })
    renderMigration()
    const dialog = await openDialog()
    fireEvent.click(within(dialog).getByRole('checkbox'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Migrate' }))
    const result = await screen.findByRole('dialog', { name: 'Your app was migrated' })
    const block = within(result).getByRole('region', { name: MISSING_TITLE })
    expect(within(block).getAllByRole('listitem').map(item => item.textContent)).toEqual(['App iconiOS', 'Google Maps API key', 'Push keyAndroid'])
    expect(within(result).getAllByText(MISSING_TEXT).length).toBe(1)
    fireEvent.click(within(result).getByRole('button', { name: 'Open in Builder' }))
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'builder_app', params: { productId: 31 } })
  })

  it('an empty or absent list draws no block, even if the warning comes', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ missing: [], warnings: ['app_migration.required_missing'] }) }] })
    renderMigration()
    const dialog = await openDialog()
    expect(within(dialog).queryByText(MISSING_TITLE)).toBeNull()
    expect(within(dialog).queryByText(MISSING_TEXT)).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  })

  it('an unknown warning code is still ignored', async () => {
    mockApi({ get: () => [200, { error: false, result: preview({ warnings: ['app_migration.something_new'] }) }] })
    renderMigration()
    const dialog = await openDialog()
    expect(dialog.querySelectorAll('.odc-appmig-notice').length).toBe(1)
  })
})

describe('AppMigration · when it fails', () => {
  it('says nothing was changed, keeps the dialog open and lets it try again', async () => {
    let attempts = 0
    mockApi({
      get: () => [200, { error: false, result: preview() }],
      post: () => {
        attempts += 1
        return attempts === 1
          ? [500, { error: true, result: ['Server error'], error_codes: ['app_migration.failed'] }]
          : [200, { error: false, result: migrated() }]
      }
    })
    renderMigration()
    const dialog = await openDialog()
    fireEvent.click(within(dialog).getByRole('checkbox'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Migrate' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('The app couldn’t be migrated. Nothing was changed. Try again.')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled()
    expect(within(dialog).getByRole('button', { name: 'Migrate' })).toBeEnabled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Migrate' }))
    expect(await screen.findByRole('dialog', { name: 'Your app was migrated' })).toBeInTheDocument()
  })

  it('says it failed whatever the answer is, even with no body', async () => {
    mockApi({
      get: () => [200, { error: false, result: preview() }],
      post: () => [502, null]
    })
    renderMigration()
    const dialog = await openDialog()
    fireEvent.click(within(dialog).getByRole('checkbox'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Migrate' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('The app couldn’t be migrated. Nothing was changed. Try again.')
  })

  it('reads the preview again when it is no longer eligible, and says why', async () => {
    let status = 'eligible'
    mockApi({
      get: () => [200, { error: false, result: preview(status === 'eligible' ? {} : { status: 'not_eligible', reasons: ['app_migration.build_in_progress'] }) }],
      post: () => {
        status = 'not_eligible'
        return [422, { error: true, result: ['x'], error_codes: ['app_migration.not_eligible', 'app_migration.build_in_progress'] }]
      }
    })
    renderMigration()
    const dialog = await openDialog()
    fireEvent.click(within(dialog).getByRole('checkbox'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Migrate' }))

    expect(await screen.findByRole('heading', { name: 'A build is running' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(global.fetch).toHaveBeenCalledTimes(3)
  })

  it('names refusals', async () => {
    const { getAppMigrationErrorText } = await import('..')
    const t = (_key, fallback) => fallback
    expect(getAppMigrationErrorText(['app_migration.not_eligible', 'app_migration.build_in_progress'], t)).toBe('A build is running. Try again when it ends.')
    expect(getAppMigrationErrorText(['app_migration.not_eligible'], t)).toBe('This app can’t be migrated right now.')
    expect(getAppMigrationErrorText(['app_migration.failed'], t)).toBe('The app couldn’t be migrated. Nothing was changed. Try again.')
    expect(getAppMigrationErrorText([], t)).toBe('The app couldn’t be migrated. Nothing was changed. Try again.')
  })
})

describe('AppMoved · the old URL of an app that left My products', () => {
  beforeEach(() => {
    events.emit.mockClear()
  })

  it('a migrated app shows only where it moved, with its product', () => {
    renderWithProviders(<AppMoved kind='migrated' productId={31} />)
    expect(screen.getByRole('heading', { name: 'This app moved to the Builder' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open in Builder' }))
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'builder_app', params: { productId: 31 } })
  })

  it('a migrated app with no product opens the Builder', () => {
    renderWithProviders(<AppMoved kind='migrated' productId={null} />)
    fireEvent.click(screen.getByRole('button', { name: 'Open the Builder' }))
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'builder' })
  })

  it('a retired app says apps are created in the Builder, and opens it', () => {
    renderWithProviders(<AppMoved kind='retired' />)
    expect(screen.getByRole('heading', { name: 'This app is now created in the Builder' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open in Builder' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open the Builder' }))
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'builder' })
  })
})
