import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const state = vi.hoisted(() => ({ controller: {}, serviceUrl: 'http://service' }))

vi.mock('../../../../../index', () => ({
  BuilderSiteImport: ({ UIComponent, ...props }) => <UIComponent {...props} {...state.controller} />,
  useLanguage: () => [{ languageList: [{ code: 'en', name: 'English', enabled: true, default: true }], language: { code: 'en' } }, (_key, fallback) => fallback]
}))
vi.mock('../../Connect/Importers/menuImportConfig', () => ({
  getMenuImportApiUrl: () => state.serviceUrl,
  getMenuImportUseFixture: () => false
}))

import { BuilderWebImport } from '../BuilderWebImport'
import { normalizeSiteUrl } from '../BuilderWebImport/ImportBanner'
import { isOlderVersion } from '../BuilderWebImport/reviewModel'

const SOURCES = [
  { id: 'website', status: 'used', url: 'https://old.example/', name: 'Sample Diner' },
  { id: 'google', status: 'used', url: 'https://maps.google.com/?cid=1', name: 'Sample Diner' },
  { id: 'yelp', status: 'discarded', url: 'https://www.yelp.com/biz/sample-diner-mariscos', name: 'Sample Diner Mariscos', reason: 'no_phone_or_address_match' },
  { id: 'opentable', status: 'disabled', reason: 'disabled' }
]

const hours = Array.from({ length: 7 }, (_, day) => (day === 0 ? { enabled: false, lapses: [] } : { enabled: true, lapses: [{ open: { hour: 9, minute: 0 }, close: { hour: 22, minute: 30 } }] }))

const ITEMS = [
  { id: 'page:our-story', kind: 'page', source: 'website', sourceUrl: 'https://old.example/about', value: { slug: 'our-story', name: 'Our Story', sections: [{ type: 'rich_text' }, { type: 'order_cta' }] }, checked: true },
  { id: 'page:contact', kind: 'page', source: 'website', sourceUrl: 'https://old.example/contact', value: { slug: 'contact', name: 'Contact', sections: [{ type: 'rich_text' }] }, current: { id: 7, name: 'Contact us' }, checked: false },
  { id: 'navigation', kind: 'navigation', source: 'website', sourceUrl: 'https://old.example/', value: { header: [{ type: 'page', target: 'our-story', labels: { en: 'Our Story' } }], footer: [] }, checked: true },
  { id: 'faq', kind: 'faq', source: 'website', sourceUrl: 'https://old.example/faq', value: [{ order: 0, question: { en: 'Do you deliver?' }, answer: { en: 'Yes' } }], checked: true },
  { id: 'store_field:description', kind: 'store_field', source: 'google', sourceUrl: 'https://maps.google.com/?cid=1', value: { field: 'description', value: 'The best tacos in town' }, checked: true },
  { id: 'store_field:phone', kind: 'store_field', source: 'google', sourceUrl: 'javascript:alert(1)', value: { field: 'phone', value: '555-0100' }, current: '555-0199', checked: false },
  { id: 'hours', kind: 'hours', source: 'google', sourceUrl: null, value: { schedule: hours }, checked: true }
]

const previewUrl = url => 'http://service/api/site-import/preview/image?' + new URLSearchParams({ url, ticket: 'fixture' })
const record = (extra = {}) => ({ thumbnailTickets: new Proxy({}, { get: () => 'fixture' }), id: 'imp1', status: 'ready', url: 'https://old.example/', language: 'en', sources: SOURCES, items: ITEMS, ...extra })

const IDLE = { busy: false, error: null, retryAt: null }
const NOT_APPLYING = { busy: false, results: null, imagesPending: null, error: false }

const render = (controller = {}, product = { id: 12, business_id: 41, settings: { experience: 'full_website' } }) => {
  state.controller = {
    importState: { loading: false, record: null, nextImportAt: null },
    starting: IDLE,
    startImport: vi.fn(async () => ({ ok: true })),
    loadImport: vi.fn(async () => ({ ok: false, notFound: true })),
    retryPoll: vi.fn(),
    applying: NOT_APPLYING,
    applyImport: vi.fn(async () => ({ ok: true })),
    ...controller
  }
  return renderWithProviders(<BuilderWebImport product={product} formatDate={(value) => `on ${value}`} onGoToSettings={vi.fn()}><div>tabs of the site</div></BuilderWebImport>)
}

describe('Import of the current website: banner', () => {
  beforeEach(() => {
    cleanup()
    state.serviceUrl = 'http://service'
    window.history.replaceState(null, '', '/builder/12')
  })

  it('draws nothing but the tabs when the service address is not configured', () => {
    state.serviceUrl = ''
    render()
    expect(screen.getByText('tabs of the site')).toBeTruthy()
    expect(screen.queryByText('Import your current website')).toBeNull()
  })

  it('asks for the address, adds https:// and starts the import with it', async () => {
    const user = userEvent.setup()
    render()
    expect(screen.getByRole('heading', { name: 'Import your current website' })).toBeTruthy()
    expect(screen.getByText('Paste your old site’s address. We read it and Google, Yelp and OpenTable, and you choose what to keep.')).toBeTruthy()
    await user.type(screen.getByRole('textbox', { name: 'Your current website’s address' }), 'old.example/menu')
    await user.click(screen.getByRole('button', { name: 'Import' }))
    expect(state.controller.startImport).toHaveBeenCalledWith('https://old.example/menu')
  })

  it('says what is wrong with an address that is not a public website, and does not start', async () => {
    const user = userEvent.setup()
    render()
    await user.type(screen.getByRole('textbox', { name: 'Your current website’s address' }), 'not a site')
    await user.click(screen.getByRole('button', { name: 'Import' }))
    expect(screen.getByText('Enter the address of a public website, like https://yourrestaurant.com')).toBeTruthy()
    expect(state.controller.startImport).not.toHaveBeenCalled()
    expect(normalizeSiteUrl('javascript:alert(1)')).toBe(null)
    expect(normalizeSiteUrl('http://localhost')).toBe(null)
  })

  it('asks for the store first when the site has none, without the form', () => {
    render({}, { id: 12, settings: { experience: 'full_website' } })
    expect(screen.getByText(/Choose this website’s store first/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull()
  })

  it('uses the main store of a franchise site', () => {
    render({}, { id: 12, franchise_id: 3, settings: { experience: 'full_website', main_store: 9 } })
    expect(screen.getByRole('button', { name: 'Import' })).toBeTruthy()
  })

  it('shows the reading in progress without blocking the tabs', () => {
    render({ importState: { loading: false, record: record({ status: 'running', items: [] }), nextImportAt: null } })
    expect(screen.getByRole('heading', { name: 'Reading your site…' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toMatch(/old\.example/)
    expect(screen.getByText('tabs of the site')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull()
  })

  it('counts what it found and opens the review in the address', async () => {
    const user = userEvent.setup()
    render({ importState: { loading: false, record: record(), nextImportAt: null } })
    expect(screen.getByRole('heading', { name: 'We found 7 things to bring over' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Review' }))
    expect(window.location.search).toBe('?import=imp1')
    expect(screen.getByRole('heading', { name: 'Review what we found' })).toBeTruthy()
    // The review takes the place of the tabs
    expect(screen.queryByText('tabs of the site')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Back to the website' }))
    expect(window.location.search).toBe('')
    expect(screen.getByText('tabs of the site')).toBeTruthy()
  })

  it('shows the applied import compactly, with when it can run again', () => {
    render({ importState: { loading: false, record: record({ status: 'applied' }), nextImportAt: '2099-01-01T10:00:00Z' } })
    expect(screen.getByRole('heading', { name: 'Imported from old.example' })).toBeTruthy()
    expect(screen.getByText('You can import again after on 2099-01-01T10:00:00Z.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull()
  })

  it('offers to reimport the same address once the wait is over, and the other address on request', async () => {
    const user = userEvent.setup()
    render({ importState: { loading: false, record: record({ status: 'applied', importerVersion: '2.0.0' }), nextImportAt: null, importerVersion: '2.0.0' } })
    const button = screen.getByRole('button', { name: 'Reimport' })
    expect(button.getAttribute('data-variant')).toBe('secondary')
    expect(button.disabled).toBe(false)
    expect(screen.queryByText(/improved the importer/)).toBeNull()
    await user.click(button)
    expect(state.controller.startImport).toHaveBeenCalledWith('https://old.example/')
    await user.click(screen.getByRole('button', { name: 'Use another address' }))
    expect(screen.getByRole('textbox', { name: 'Your current website’s address' }).value).toBe('https://old.example/')
    expect(screen.queryByRole('button', { name: 'Reimport' })).toBeNull()
  })

  it('disables Reimport while the next import is in the future, and says when', () => {
    render({ importState: { loading: false, record: record({ status: 'applied' }), nextImportAt: '2099-01-01T10:00:00Z', importerVersion: '2.0.0', importsLeft: 0 } })
    expect(screen.getByRole('button', { name: 'Reimport' }).disabled).toBe(true)
    expect(screen.getByText('You can import again after on 2099-01-01T10:00:00Z.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Use another address' })).toBeNull()
  })

  it('suggests the improved importer when the import was made by an older version, and a record without a version is 1.0.0', async () => {
    const user = userEvent.setup()
    render({ importState: { loading: false, record: record({ status: 'applied' }), nextImportAt: null, importerVersion: '2.0.0' } })
    expect(screen.getByText('We’ve improved the importer since this import. Run it again to catch what it missed.')).toBeTruthy()
    const button = screen.getByRole('button', { name: 'Reimport with the improved importer' })
    expect(button.getAttribute('data-variant')).toBe('primary')
    await user.click(button)
    expect(state.controller.startImport).toHaveBeenCalledWith('https://old.example/')
  })

  it('suggests it in the form too, after a failed import by an older importer', async () => {
    const user = userEvent.setup()
    render({ importState: { loading: false, record: record({ status: 'failed', items: [], importerVersion: '1.9.9' }), nextImportAt: null, importerVersion: '2.0.0' } })
    expect(screen.getByRole('textbox', { name: 'Your current website’s address' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Reimport with the improved importer' }))
    expect(state.controller.startImport).toHaveBeenCalledWith('https://old.example/')
  })

  it('makes no suggestion when the service does not say its version', () => {
    render({ importState: { loading: false, record: record({ status: 'applied' }), nextImportAt: null } })
    expect(screen.queryByRole('button', { name: 'Reimport with the improved importer' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Reimport' })).toBeTruthy()
  })

  it('says when only one import is left today, and only then', () => {
    render({ importState: { loading: false, record: record({ status: 'applied', importerVersion: '2.0.0' }), nextImportAt: null, importerVersion: '2.0.0', importsLeft: 1 } })
    expect(screen.getByText('1 import left today.')).toBeTruthy()
    cleanup()
    render({ importState: { loading: false, record: record({ status: 'applied', importerVersion: '2.0.0' }), nextImportAt: null, importerVersion: '2.0.0', importsLeft: 2 } })
    expect(screen.queryByText(/import left today/)).toBeNull()
  })

  it('folds the import history, with date, state, version and how much was applied, only when there is more than one import', async () => {
    const user = userEvent.setup()
    const history = [
      { id: 'imp2', status: 'applied', createdAt: '2026-11-26T10:00:00Z', importerVersion: '2.0.0', url: 'https://old.example/', itemCount: 7, appliedCount: 5 },
      { id: 'imp1', status: 'failed', createdAt: '2026-11-20T10:00:00Z', url: 'https://old.example/', itemCount: 0, appliedCount: 0 }
    ]
    render({ importState: { loading: false, record: record({ status: 'applied' }), nextImportAt: null, importerVersion: '2.0.0', history: history.slice(0, 1) } })
    expect(screen.queryByText('Import history')).toBeNull()
    cleanup()
    render({ importState: { loading: false, record: record({ status: 'applied' }), nextImportAt: null, importerVersion: '2.0.0', history } })
    await user.click(screen.getByText('Import history'))
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]).getByText('on 2026-11-26T10:00:00Z')).toBeTruthy()
    expect(within(rows[0]).getByText('Applied')).toBeTruthy()
    expect(within(rows[0]).getByText('Version 2.0.0')).toBeTruthy()
    expect(within(rows[0]).getByText('5 of 7 applied')).toBeTruthy()
    expect(within(rows[1]).getByText('Failed')).toBeTruthy()
    expect(within(rows[1]).getByText('Version 1.0.0')).toBeTruthy()
    expect(within(rows[1]).queryByText(/applied/)).toBeNull()
  })

  it('compares importer versions as numbers, not as text', () => {
    expect(isOlderVersion(undefined, '2.0.0')).toBe(true)
    expect(isOlderVersion('1.9.9', '2.0.0')).toBe(true)
    expect(isOlderVersion('2.0.0', '2.0.0')).toBe(false)
    expect(isOlderVersion('2.10.0', '2.9.0')).toBe(false)
    expect(isOlderVersion('2.9.0', '2.10.0')).toBe(true)
    expect(isOlderVersion('1.0.0', undefined)).toBe(false)
  })

  it('says it can’t reach a running import, with a retry of the polling and no new import', async () => {
    const user = userEvent.setup()
    render({ importState: { loading: false, record: record({ status: 'running', items: [] }), nextImportAt: null, pollError: 'unreachable' } })
    expect(screen.getByRole('heading', { name: 'We can’t reach the import right now' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.controller.retryPoll).toHaveBeenCalledTimes(1)
  })

  it('says the session expired when the polling is refused, with no retry and no new import', () => {
    render({ importState: { loading: false, record: record({ status: 'running', items: [] }), nextImportAt: null, pollError: 'session' } })
    expect(screen.getByRole('heading', { name: 'Your session expired' })).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('says to check the address when no source could be read, with the form ready', () => {
    render({ importState: { loading: false, record: record({ status: 'failed', error: 'no_source_read', items: [] }), nextImportAt: null } })
    expect(screen.getByText('We couldn’t read that address. Check it and try again.')).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Your current website’s address' }).value).toBe('https://old.example/')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })

  it('says when to try again after a 429, and what to do after a failure', () => {
    render({ starting: { busy: false, error: 'rate_limited', retryAt: '2099-01-01T10:00:00Z' } })
    expect(screen.getByText('This site already had an import in the last 24 hours. You can import again after on 2099-01-01T10:00:00Z.')).toBeTruthy()
    cleanup()
    render({ importState: { loading: false, record: record({ status: 'failed', items: [] }), nextImportAt: null } })
    expect(screen.getByText(/We couldn’t read that site\. Check the address is public/)).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Your current website’s address' }).value).toBe('https://old.example/')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })
})

describe('Import of the current website: review', () => {
  const openReview = (controller = {}) => {
    window.history.replaceState(null, '', '/builder/12?import=imp1')
    return render({ importState: { loading: false, record: record(), nextImportAt: null }, ...controller })
  }
  const row = (name) => screen.getByRole('checkbox', { name }).closest('li')

  beforeEach(() => {
    cleanup()
    state.serviceUrl = 'http://service'
  })

  it('lists each source with its state, and a discarded one with the reason in plain words', () => {
    openReview()
    const sources = screen.getByRole('region', { name: 'Where it came from' })
    const yelp = within(sources).getByText('Yelp').closest('li')
    expect(within(yelp).getByText('Sample Diner Mariscos')).toBeTruthy()
    expect(within(yelp).getByText('Not used')).toBeTruthy()
    expect(within(yelp).getByText('Looks like a different restaurant: the phone and address don’t match yours.')).toBeTruthy()
    expect(within(yelp).getByRole('link', { name: /yelp\.com/ }).getAttribute('href')).toBe('https://www.yelp.com/biz/sample-diner-mariscos')
    expect(within(within(sources).getByText('OpenTable').closest('li')).getByText('Turned off')).toBeTruthy()
    expect(within(within(sources).getByText('Your website').closest('li')).getByText('Used')).toBeTruthy()
  })

  it('groups the items, previews them and links each one to its source', () => {
    openReview()
    for (const group of ['Pages', 'Navigation', 'FAQ', 'Store details', 'Hours']) expect(screen.getByRole('region', { name: group })).toBeTruthy()
    expect(within(row('Our Story')).getByText('2 sections: Rich text, Order cta')).toBeTruthy()
    expect(within(row('Header and footer links')).getByText('Header: Our Story')).toBeTruthy()
    expect(within(row('Frequently asked questions')).getByText('1 question · Do you deliver?')).toBeTruthy()
    expect(within(row('Description')).getByText('The best tacos in town')).toBeTruthy()
    expect(within(row('Opening hours')).getByText(/Mon 09:00–22:30/)).toBeTruthy()
    expect(within(row('Opening hours')).getByText(/Sun closed/)).toBeTruthy()
    expect(within(row('Our Story')).getByRole('link', { name: /Your website/ }).getAttribute('href')).toBe('https://old.example/about')
    // A source address that is not http(s) is text, not a link
    expect(within(row('Phone')).queryByRole('link')).toBeNull()
  })

  it('starts with what the service checked, and an item with something there stays out', () => {
    openReview()
    expect(screen.getByRole('checkbox', { name: 'Our Story' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('checkbox', { name: 'Contact' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('checkbox', { name: 'Contact' }).disabled).toBe(true)
    const contact = row('Contact')
    expect(within(contact).getByText('You already have this')).toBeTruthy()
    expect(within(contact).getByText('Contact us')).toBeTruthy()
    expect(within(contact).getByText('1 section: Rich text')).toBeTruthy()
    expect(within(contact).getByRole('switch', { name: 'Replace what I have' }).getAttribute('aria-checked')).toBe('false')
  })

  it('sends only the marked items, and confirmOverwrite only where Replace what I have is on', async () => {
    const user = userEvent.setup()
    const { controller } = { controller: {} }
    openReview(controller)
    expect(screen.getByRole('button', { name: 'Apply 5 selected' })).toBeTruthy()
    await user.click(screen.getByRole('checkbox', { name: 'Frequently asked questions' }))
    await user.click(within(row('Phone')).getByRole('switch', { name: 'Replace what I have' }))
    expect(screen.getByRole('checkbox', { name: 'Phone' }).getAttribute('aria-checked')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Apply 5 selected' }))
    expect(state.controller.applyImport).toHaveBeenCalledWith([
      { itemId: 'page:our-story', expectedCurrent: null },
      { itemId: 'navigation', expectedCurrent: null },
      { itemId: 'store_field:description', expectedCurrent: null },
      { itemId: 'store_field:phone', expectedCurrent: '555-0199', confirmOverwrite: true },
      { itemId: 'hours', expectedCurrent: null }
    ])
  })

  it('does not send an item with something there until the owner replaces it, and drops it when turned off', async () => {
    const user = userEvent.setup()
    openReview()
    for (const name of ['Our Story', 'Header and footer links', 'Frequently asked questions', 'Description', 'Opening hours']) await user.click(screen.getByRole('checkbox', { name }))
    expect(screen.getByRole('button', { name: 'Apply 0 selected' }).disabled).toBe(true)
    const contact = within(row('Contact')).getByRole('switch', { name: 'Replace what I have' })
    await user.click(contact)
    await user.click(screen.getByRole('button', { name: 'Apply 1 selected' }))
    expect(state.controller.applyImport).toHaveBeenLastCalledWith([{ itemId: 'page:contact', expectedCurrent: { id: 7, name: 'Contact us' }, confirmOverwrite: true }])
    await user.click(contact)
    expect(screen.getByRole('button', { name: 'Apply 0 selected' }).disabled).toBe(true)
  })

  describe('against an earlier import', () => {
    const byId = (id, extra) => ({ ...ITEMS.find(item => item.id === id), ...extra })
    const DIFFED = [
      byId('page:our-story', { diff: 'new' }),
      byId('page:contact', { diff: 'changed', checked: true }),
      byId('navigation'),
      byId('faq'),
      byId('store_field:description', { diff: 'removed', checked: false }),
      byId('store_field:phone', { diff: 'edited', checked: false }),
      byId('hours')
    ]
    const openDiff = (extra = {}) => openReview({ importState: { loading: false, record: record({ items: DIFFED, unchanged: ['store_field:logo', 'store_field:email'], ...extra }), nextImportAt: null } })

    it('labels each item by how it compares, and nothing when the service sends no diff', () => {
      openDiff()
      expect(within(row('Our Story')).getByText('New')).toBeTruthy()
      expect(within(row('Contact')).getByText('Updated on your site')).toBeTruthy()
      expect(within(row('Description')).getByText('You removed this')).toBeTruthy()
      expect(within(row('Phone')).getByText('You edited this')).toBeTruthy()
      expect(within(row('Opening hours')).queryByText(/New|Updated on your site|You edited this|You removed this/)).toBeNull()
    })

    it('starts with what the owner edited or removed out, and a page that changed out too until Replace is turned on', () => {
      openDiff()
      expect(screen.getByRole('checkbox', { name: 'Contact' }).getAttribute('aria-checked')).toBe('false')
      expect(within(row('Contact')).getByRole('switch', { name: 'Replace what I have' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'Phone' }).getAttribute('aria-checked')).toBe('false')
      expect(within(row('Phone')).getByRole('switch', { name: 'Replace what I have' }).getAttribute('aria-checked')).toBe('false')
      expect(within(row('Phone')).getByText('What you have')).toBeTruthy()
      expect(screen.getByRole('checkbox', { name: 'Description' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'Description' }).disabled).toBe(false)
    })

    it('starts with any other item that changed on the site selected and replacing', () => {
      openReview({ importState: { loading: false, record: record({ items: [byId('store_field:phone', { diff: 'changed', checked: true })] }), nextImportAt: null } })
      expect(screen.getByRole('checkbox', { name: 'Phone' }).getAttribute('aria-checked')).toBe('true')
      expect(within(row('Phone')).getByRole('switch', { name: 'Replace what I have' }).getAttribute('aria-checked')).toBe('true')
    })

    it('does not select an edited or removed item even when the service marks it', () => {
      openReview({ importState: { loading: false, record: record({ items: [byId('store_field:phone', { diff: 'edited', checked: true }), byId('store_field:description', { diff: 'removed', checked: true })] }), nextImportAt: null } })
      expect(screen.getByRole('checkbox', { name: 'Phone' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'Description' }).getAttribute('aria-checked')).toBe('false')
    })

    it('applies a changed page and an edited item only once the owner replaces them', async () => {
      const user = userEvent.setup()
      openDiff()
      await user.click(screen.getByRole('button', { name: 'Apply 4 selected' }))
      expect(state.controller.applyImport).toHaveBeenLastCalledWith([
        { itemId: 'page:our-story', expectedCurrent: null },
        { itemId: 'navigation', expectedCurrent: null },
        { itemId: 'faq', expectedCurrent: null },
        { itemId: 'hours', expectedCurrent: null }
      ])
      await user.click(within(row('Contact')).getByRole('switch', { name: 'Replace what I have' }))
      await user.click(screen.getByRole('button', { name: 'Apply 5 selected' }))
      expect(state.controller.applyImport.mock.calls.at(-1)[0]).toContainEqual({ itemId: 'page:contact', expectedCurrent: { id: 7, name: 'Contact us' }, confirmOverwrite: true })
      await user.click(within(row('Phone')).getByRole('switch', { name: 'Replace what I have' }))
      await user.click(screen.getByRole('checkbox', { name: 'Description' }))
      await user.click(screen.getByRole('button', { name: 'Apply 7 selected' }))
      const last = state.controller.applyImport.mock.calls.at(-1)[0]
      expect(last.find(approval => approval.itemId === 'store_field:description')).toEqual({ itemId: 'store_field:description', expectedCurrent: null })
      expect(last.find(approval => approval.itemId === 'store_field:phone')).toEqual({ itemId: 'store_field:phone', expectedCurrent: '555-0199', confirmOverwrite: true })
    })

    it('says how many things were left out because they haven’t changed', () => {
      openDiff()
      expect(screen.getByText('2 things you already brought over haven’t changed, so they’re not listed.')).toBeTruthy()
      cleanup()
      openDiff({ unchanged: ['hours'] })
      expect(screen.getByText('1 thing you already brought over hasn’t changed, so it’s not listed.')).toBeTruthy()
      cleanup()
      openDiff({ unchanged: [] })
      expect(screen.queryByText(/already brought over/)).toBeNull()
    })
  })

  describe('a site read in depth', () => {
    const IMAGES = Array.from({ length: 8 }, (_, i) => `https://old.example/img/${i}.jpg`)
    const DEEP = [
      { ...ITEMS[0], sourceUrls: ['https://old.example/about', 'https://www.old.example/story/', 'https://old.example/about', 'javascript:alert(1)', 'https://old.example/team'], images: IMAGES, value: { ...ITEMS[0].value, sections: [{ type: 'rich_text' }, { type: 'video', settings: { url: 'https://youtu.be/x' } }] } },
      { ...ITEMS[1], current: undefined, sourceUrls: ['https://old.example/contact'], images: IMAGES.slice(0, 2) },
      { ...ITEMS[4], images: IMAGES.slice(0, 2) },
      { id: 'store_field:logo', kind: 'store_field', source: 'website', sourceUrl: 'https://old.example/', value: { field: 'logo', value: 'https://old.example/logo.png' }, images: ['https://old.example/logo.png'], checked: true }
    ]
    const DETAILS = { pagesRead: ['https://old.example/', 'https://old.example/about', 'https://old.example/menu/'], videos: ['https://youtu.be/x', 'https://vimeo.com/1'], documents: [{ url: 'https://old.example/menu.pdf', label: 'Dinner menu' }, { url: 'ftp://old.example/x.pdf', label: 'Nope' }] }
    const openDeep = (details = DETAILS) => openReview({
      importState: { loading: false, record: record({ items: DEEP, sources: SOURCES.map(source => (source.id === 'website' ? { ...source, details } : source)) }), nextImportAt: null }
    })
    const imgs = (element) => [...element.querySelectorAll('img')]

    it('lists the pages of the site a page was read from, once each and only web addresses', () => {
      openDeep()
      const from = within(row('Our Story')).getByText('From 3 pages of your site').closest('div')
      const links = within(from).getAllByRole('link')
      expect(links.map(link => link.textContent)).toEqual(['old.example/about(opens in a new tab)', 'old.example/story(opens in a new tab)', 'old.example/team(opens in a new tab)'])
      expect(links[1].getAttribute('href')).toBe('https://www.old.example/story/')
      expect(links[0].getAttribute('target')).toBe('_blank')
      expect(links[0].getAttribute('rel')).toBe('noopener noreferrer')
      // One page is the source chip's alone
      expect(within(row('Contact')).queryByText(/pages of your site/)).toBeNull()
      expect(within(row('Contact')).getAllByRole('link')).toHaveLength(1)
    })

    it('shows up to 6 pictures with +N, only for pages and the logo and cover image, and drops one that fails', () => {
      openDeep()
      const strip = row('Our Story').querySelector('.odc-wimp-thumbs')
      expect(imgs(strip)).toHaveLength(6)
      const first = imgs(strip)[0]
      expect(first.getAttribute('alt')).toBe('')
      expect(new URL(first.src).origin).toBe('http://service')
      expect(first.getAttribute('referrerpolicy')).toBe('no-referrer')
      expect(first.getAttribute('loading')).toBe('lazy')
      expect(first.getAttribute('decoding')).toBe('async')
      expect(strip.textContent).toContain('+2')
      expect(within(strip).getByText('2 more images')).toBeTruthy()
      expect(imgs(row('Contact').querySelector('.odc-wimp-thumbs'))).toHaveLength(2)
      expect(row('Contact').querySelector('.odc-wimp-thumb-more')).toBeNull()
      expect(imgs(row('Logo'))).toHaveLength(1)
      expect(row('Description').querySelector('img')).toBeNull()
      fireEvent.error(first)
      expect(imgs(strip)).toHaveLength(5)
      imgs(row('Logo')).forEach(img => fireEvent.error(img))
      expect(row('Logo').querySelector('.odc-wimp-thumbs')).toBeNull()
    })

    it('says “Video” for a video section of a page', () => {
      openDeep()
      expect(within(row('Our Story')).getByText('2 sections: Rich text, Video')).toBeTruthy()
    })

    it('folds what the website read: pages, videos and documents, as links', async () => {
      const user = userEvent.setup()
      openDeep()
      const website = within(screen.getByRole('region', { name: 'Where it came from' })).getByText('Your website').closest('li')
      const summary = within(website).getByText('Read 3 pages · 2 videos · 1 document')
      expect(summary.closest('details').open).toBe(false)
      await user.click(summary)
      expect(summary.closest('details').open).toBe(true)
      const hrefs = within(website).getAllByRole('link').map(link => link.getAttribute('href'))
      expect(hrefs).toEqual(expect.arrayContaining(['https://old.example/menu/', 'https://youtu.be/x', 'https://vimeo.com/1', 'https://old.example/menu.pdf']))
      expect(hrefs).not.toContain('ftp://old.example/x.pdf')
      expect(within(website).getByRole('link', { name: /Dinner menu/ })).toBeTruthy()
    })

    it('says nothing about what was read when the service sends no details', () => {
      openDeep({ pagesRead: [], videos: [], documents: [] })
      expect(document.querySelector('.odc-wimp-read')).toBeNull()
      cleanup()
      openDeep({ pagesRead: ['https://old.example/'] })
      expect(screen.getByText('Read 1 page')).toBeTruthy()
    })
  })

  describe('website settings', () => {
    const setting = (path, value, extra = {}) => ({ id: `site_setting:${path}`, kind: 'site_setting', source: 'website', sourceUrl: 'https://old.example/', value: { path, value }, checked: true, ...extra })
    const SETTINGS = [
      setting('description', 'Family tacos by the beach'),
      setting('home_title', 'Sample Diner | Tacos in Sample City'),
      setting('seo.title_template', '{name} | {cuisine} in {city}'),
      setting('seo.description_template', 'Order {cuisine} from {name} in {city}.', { current: 'Order online' }),
      setting('smart_banner.apple_id', '123456789'),
      setting('smart_banner.android_id', 'com.example.app'),
      setting('tracking.ga4_id', 'G-ABC1234567', { review: 'old_site', checked: false }),
      setting('tracking.gtm_id', 'GTM-ABC1234', { review: 'old_site', checked: false, current: 'GTM-MINE123' }),
      setting('tracking.meta_pixel_id', '123456789012345', { review: 'old_site', checked: false }),
      setting('footer_html', '<p>&copy; Sample Diner &amp; sons <script>alert(1)</script></p>'),
      { id: 'form_recipients', kind: 'form_recipients', source: 'website', sourceUrl: null, value: { include_store: true, emails: ['a@b.com', 'c@d.com'] }, review: 'old_site', checked: false }
    ]
    const openSettings = (items = SETTINGS, extra = {}) => openReview({ importState: { loading: false, record: record({ items: [...items, ITEMS[4]], ...extra }), nextImportAt: null } })

    it('lists them in a group after FAQ and before Store details, with the names of Website settings', () => {
      openSettings()
      const headings = screen.getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)
      expect(headings.indexOf('Website settings')).toBeGreaterThan(headings.indexOf('Where it came from'))
      expect(headings.indexOf('Website settings')).toBeLessThan(headings.indexOf('Store details'))
      const group = screen.getByRole('region', { name: 'Website settings' })
      const titles = [...group.querySelectorAll('.odc-wimp-item-title')].map(node => node.textContent)
      expect(titles).toEqual(['Site description', 'Home page title', 'Search title template', 'Search description template', 'App Store app ID', 'Google Play app ID', 'GA4 measurement ID', 'Google Tag Manager container ID', 'Meta Pixel ID', 'Footer content', 'Form recipients'])
      // The store's own description keeps its name and its group
      expect(within(screen.getByRole('region', { name: 'Store details' })).getByText('Description')).toBeTruthy()
      expect(within(row('Site description')).getByText('Family tacos by the beach')).toBeTruthy()
    })

    it('asks to check an app from the old site, and warns when it is the old provider’s', () => {
      openSettings([
        setting('smart_banner.apple_id', '6767358084', { review: 'old_site', checked: false, warning: 'provider_app' }),
        setting('smart_banner.android_id', 'com.example.app', { review: 'old_site', checked: false })
      ])
      const warning = 'This looks like your old provider’s app. Promoting it would send your customers to them.'
      expect(within(row('App Store app ID')).getByText('Check it’s your own app before your website promotes it.')).toBeTruthy()
      expect(within(row('App Store app ID')).getByText(warning)).toBeTruthy()
      expect(within(row('Google Play app ID')).queryByText(warning)).toBeNull()
      expect(screen.getByRole('checkbox', { name: 'App Store app ID' }).getAttribute('aria-checked')).toBe('false')
    })

    it('puts nothing in the group when the service sends no settings', () => {
      openReview()
      expect(screen.queryByRole('region', { name: 'Website settings' })).toBeNull()
    })

    it('marks what comes from the old site and says what to check, and never selects it, with or without something there', () => {
      openSettings()
      for (const name of ['GA4 measurement ID', 'Google Tag Manager container ID', 'Meta Pixel ID']) {
        expect(within(row(name)).getByText('From your old site')).toBeTruthy()
        expect(within(row(name)).getByText('Check it’s yours: your old provider may have added its own.')).toBeTruthy()
        expect(screen.getByRole('checkbox', { name, exact: true }).getAttribute('aria-checked')).toBe('false')
      }
      expect(within(row('Form recipients')).getByText('From your old site')).toBeTruthy()
      expect(within(row('Form recipients')).getByText('We’ll email each address to confirm before it gets messages.')).toBeTruthy()
      expect(screen.getByRole('checkbox', { name: 'Form recipients' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'GA4 measurement ID' }).disabled).toBe(false)
      expect(within(row('Site description')).queryByText('From your old site')).toBeNull()
      expect(screen.getByRole('checkbox', { name: 'Site description' }).getAttribute('aria-checked')).toBe('true')
      // The other settings and the store's description are selected; the search description has something there
      expect(screen.getByRole('button', { name: 'Apply 7 selected' })).toBeTruthy()
    })

    it('does not select an item from the old site even when the service marks it', () => {
      openSettings([setting('tracking.ga4_id', 'G-ABC1234567', { review: 'old_site', checked: true, diff: 'changed', current: 'G-OLD' })])
      expect(screen.getByRole('checkbox', { name: 'GA4 measurement ID' }).getAttribute('aria-checked')).toBe('false')
      expect(within(row('GA4 measurement ID')).getByRole('switch', { name: 'Replace what I have' }).getAttribute('aria-checked')).toBe('false')
    })

    it('sends an item from the old site only once the owner ticks it, and with confirmOverwrite only when it replaces something', async () => {
      const user = userEvent.setup()
      openSettings()
      await user.click(screen.getByRole('checkbox', { name: 'GA4 measurement ID' }))
      await user.click(within(row('Google Tag Manager container ID')).getByRole('switch', { name: 'Replace what I have' }))
      await user.click(screen.getByRole('checkbox', { name: 'Form recipients' }))
      await user.click(screen.getByRole('button', { name: 'Apply 10 selected' }))
      const sent = state.controller.applyImport.mock.calls.at(-1)[0]
      expect(sent.find(approval => approval.itemId === 'site_setting:tracking.ga4_id')).toEqual({ itemId: 'site_setting:tracking.ga4_id', expectedCurrent: null })
      expect(sent.find(approval => approval.itemId === 'site_setting:tracking.gtm_id')).toEqual({ itemId: 'site_setting:tracking.gtm_id', expectedCurrent: 'GTM-MINE123', confirmOverwrite: true })
      expect(sent.find(approval => approval.itemId === 'form_recipients')).toEqual({ itemId: 'form_recipients', expectedCurrent: null })
      expect(sent.find(approval => approval.itemId === 'site_setting:tracking.meta_pixel_id')).toBeUndefined()
    })

    it('shows the footer as plain text, without its tags, and never as HTML', () => {
      openSettings()
      const footer = row('Footer content')
      expect(footer.querySelector('script')).toBeNull()
      expect(footer.querySelector('p.odc-wimp-preview').textContent).toBe('© Sample Diner & sons alert(1)')
    })

    it('says how a search template will read with the name of the store, and nothing without it', () => {
      openSettings()
      expect(within(row('Search title template')).queryByText(/Preview/)).toBeNull()
      expect(within(row('Home page title')).queryByText(/Preview/)).toBeNull()
      cleanup()
      openSettings(SETTINGS, { storeName: 'Sample Diner' })
      expect(within(row('Search title template')).getByText('Preview: Sample Diner | {cuisine} in {city}')).toBeTruthy()
      expect(within(row('Search description template')).getByText('Preview: Order {cuisine} from Sample Diner in {city}.')).toBeTruthy()
      // What the owner has now is compared as it is
      expect(within(row('Search description template')).getByText('Order online')).toBeTruthy()
    })

    it('lists the other IDs the old site had as text, without the proposed one, and nothing when there are none', () => {
      openSettings([
        setting('tracking.ga4_id', 'G-AAA111', { review: 'old_site', checked: false, candidates: ['G-AAA111', 'G-BBB222', 'G-CCC333', 'G-BBB222', 7] }),
        setting('smart_banner.apple_id', '123456789')
      ])
      expect(within(row('GA4 measurement ID')).getByText('Also found: G-BBB222, G-CCC333')).toBeTruthy()
      expect(within(row('App Store app ID')).queryByText(/Also found/)).toBeNull()
      expect(within(row('GA4 measurement ID')).getAllByRole('checkbox')).toHaveLength(1)
    })

    it('warns when the website has no store email', () => {
      openSettings([{ id: 'form_recipients', kind: 'form_recipients', value: { emails: ['a@b.com'] }, review: 'old_site', warning: 'missing_store_email' }])
      expect(within(row('Form recipients')).getByText(/No store email is available/)).toBeTruthy()
    })

    it('describes the form recipients as the store’s email plus the addresses, and what the owner has now', () => {
      openSettings()
      expect(within(row('Form recipients')).getByText('Your store’s email + a@b.com, c@d.com')).toBeTruthy()
      cleanup()
      openSettings([
        { id: 'form_recipients', kind: 'form_recipients', source: 'website', value: { include_store: false, emails: ['a@b.com'] }, current: { include_store: true, emails: ['x@y.com'] }, review: 'old_site', checked: false }
      ])
      const recipients = row('Form recipients')
      expect(within(recipients).getByText('a@b.com')).toBeTruthy()
      expect(within(recipients).getByText('Your store’s email + x@y.com')).toBeTruthy()
      expect(within(recipients).getByText('You already have this')).toBeTruthy()
    })
  })

  describe('logo for light and dark backgrounds', () => {
    const LIGHT_ALT = 'Logo for light backgrounds'
    const DARK_ALT = 'Logo for dark backgrounds'
    const logo = (value = {}, extra = {}) => ({
      id: 'theme_logo',
      kind: 'theme_logo',
      source: 'website',
      sourceUrl: 'https://old.example/',
      value: { logotype: 'https://files.example/logo-light.png', logotype_inverse: 'https://old.example/logo-white.png', generated: 'logotype', original: 'https://old.example/logo-white.png', ...value },
      checked: true,
      ...extra
    })
    const openLogo = (item = logo(), controller = {}) => openReview({ importState: { loading: false, record: record({ items: [...ITEMS, item] }), nextImportAt: null }, ...controller })
    const swatch = (alt) => screen.getByAltText(alt).closest('figure')

    it('is the first group of the review, with the logo selected', () => {
      openLogo()
      const headings = screen.getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)
      expect(headings.slice(headings.indexOf('Where it came from') + 1, headings.indexOf('Where it came from') + 3)).toEqual(['Logo', 'Pages'])
      expect(within(screen.getByRole('region', { name: 'Logo' })).getByRole('checkbox', { name: 'Logo for light and dark backgrounds' }).getAttribute('aria-checked')).toBe('true')
    })

    it('shows the logo on a light and on a dark background, with a picture and a caption for each', () => {
      openLogo()
      const light = swatch(LIGHT_ALT)
      const dark = swatch(DARK_ALT)
      expect(light.getAttribute('data-side')).toBe('light')
      expect(within(light).getByText('On light backgrounds')).toBeTruthy()
      expect(screen.getByAltText(LIGHT_ALT).getAttribute('src')).toBe(previewUrl('https://files.example/logo-light.png'))
      expect(dark.getAttribute('data-side')).toBe('dark')
      expect(within(dark).getByText('On dark backgrounds')).toBeTruthy()
      expect(screen.getByAltText(DARK_ALT).getAttribute('src')).toBe(previewUrl('https://old.example/logo-white.png'))
    })

    it('marks the recolored side «Made with AI» and asks to check it; the one from the site says so', () => {
      openLogo()
      expect(within(swatch(LIGHT_ALT)).getByText('Made with AI')).toBeTruthy()
      expect(within(swatch(LIGHT_ALT)).getByText('We recolored your logo for this background. Check it before applying.')).toBeTruthy()
      expect(within(swatch(LIGHT_ALT)).queryByText('From your site')).toBeNull()
      expect(within(swatch(DARK_ALT)).getByText('From your site')).toBeTruthy()
      expect(within(swatch(DARK_ALT)).queryByText('Made with AI')).toBeNull()
      cleanup()
      openLogo(logo({ generated: 'logotype_inverse' }))
      expect(within(swatch(DARK_ALT)).getByText('Made with AI')).toBeTruthy()
      expect(within(swatch(LIGHT_ALT)).getByText('From your site')).toBeTruthy()
    })

    it('says «Not available» on the background that has no logo, and when a picture does not load', () => {
      openLogo(logo({ logotype: null, generated: null }))
      expect(screen.queryByAltText(LIGHT_ALT)).toBeNull()
      const light = document.querySelector('.odc-wimp-logo[data-side="light"]')
      expect(within(light).getByText('Not available')).toBeTruthy()
      expect(within(light).queryByText('From your site')).toBeNull()
      // An address that is not http(s) is not a picture
      cleanup()
      openLogo(logo({ logotype_inverse: 'javascript:alert(1)' }))
      expect(screen.queryByAltText(DARK_ALT)).toBeNull()
      cleanup()
      openLogo()
      fireEvent.error(screen.getByAltText(DARK_ALT))
      expect(within(document.querySelector('.odc-wimp-logo[data-side="dark"]')).getByText('Not available')).toBeTruthy()
    })

    it('explains why the store logo was not set when the logo is light', () => {
      openLogo()
      expect(screen.queryByText('Your logo is light, so we didn’t use it as the store logo.')).toBeNull()
      cleanup()
      openLogo(logo({ storeLogoSkipped: true }))
      expect(screen.getByText('Your logo is light, so we didn’t use it as the store logo.')).toBeTruthy()
    })

    it('compares with the logos the theme has, the same swatches in miniature, and replaces only when asked', async () => {
      const user = userEvent.setup()
      openLogo(logo({}, { current: { logotype: 'https://files.example/mine-light.png', logotype_inverse: null }, checked: true }))
      const item = row('Logo for light and dark backgrounds')
      expect(within(item).getByText('You already have this')).toBeTruthy()
      const [have, found] = within(item).getAllByRole('definition')
      expect(within(have).getByAltText(LIGHT_ALT).getAttribute('src')).toBe(previewUrl('https://files.example/mine-light.png'))
      expect(within(have).queryByAltText(DARK_ALT)).toBeNull()
      expect(within(have).getByText('Not available')).toBeTruthy()
      // What the theme has is not «From your site» nor AI
      expect(within(have).queryByText('From your site')).toBeNull()
      expect(within(have).queryByText('Made with AI')).toBeNull()
      expect(within(found).getByAltText(LIGHT_ALT).getAttribute('src')).toBe(previewUrl('https://files.example/logo-light.png'))
      expect(within(found).getByText('Made with AI')).toBeTruthy()
      expect(document.querySelectorAll('.odc-wimp-logo[data-size="mini"]')).toHaveLength(4)
      expect(screen.getByRole('checkbox', { name: 'Logo for light and dark backgrounds' }).disabled).toBe(true)
      await user.click(within(item).getByRole('switch', { name: 'Replace what I have' }))
      await user.click(screen.getByRole('button', { name: 'Apply 6 selected' }))
      expect(state.controller.applyImport.mock.calls.at(-1)[0]).toContainEqual({ itemId: 'theme_logo', expectedCurrent: { logotype: 'https://files.example/mine-light.png', logotype_inverse: null }, confirmOverwrite: true })
    })

    it('previews a generated PNG before it has a Cloud Assets URL', () => {
      const preview = 'data:image/png;base64,iVBORw0KGgo='
      openLogo(logo({ logotype: preview, generated: 'logotype' }))
      expect(screen.getByAltText(LIGHT_ALT).getAttribute('src')).toBe(preview)
    })

    it('says where each result went: saved to the theme draft is applied, no theme is skipped', () => {
      openLogo(logo(), { applying: { ...NOT_APPLYING, results: [{ itemId: 'theme_logo', status: 'applied', code: 'saved_to_draft' }] } })
      let result = within(screen.getByRole('region', { name: 'What happened' })).getByText('Logo for light and dark backgrounds').closest('li')
      expect(within(result).getByText('Applied')).toBeTruthy()
      expect(within(result).getByText('Saved to your theme draft. Publish it in Theme.')).toBeTruthy()
      cleanup()
      openLogo(logo(), { applying: { ...NOT_APPLYING, results: [{ itemId: 'theme_logo', status: 'applied', code: 'ok' }, { itemId: 'faq', status: 'skipped', code: 'no_theme' }] } })
      result = within(screen.getByRole('region', { name: 'What happened' })).getByText('Logo for light and dark backgrounds').closest('li')
      expect(within(result).queryByText(/theme draft/)).toBeNull()
      expect(screen.getByText('This website has no theme yet.')).toBeTruthy()
    })
  })

  describe('hero of the home page', () => {
    const SLIDES = [1, 2, 3, 4].map(n => `https://old.example/hero/${n}.jpg`)
    const hero = (value = {}, extra = {}) => ({
      id: 'theme_hero',
      kind: 'theme_hero',
      source: 'website',
      sourceUrl: 'https://old.example/',
      value: { style: 'carousel', detected: 'carousel', slides: SLIDES, image: SLIDES[0], video: null, ...value },
      images: SLIDES,
      checked: true,
      ...extra
    })
    const openHero = (item = hero(), controller = {}) => openReview({ importState: { loading: false, record: record({ items: [...ITEMS, item] }), nextImportAt: null }, ...controller })
    const style = (name) => screen.getByRole('radio', { name: new RegExp(`^${name}`) })
    const apply = () => state.controller.applyImport.mock.calls.at(-1)[0]

    it('is the group right after the logo, with a radiogroup of the styles and the hero selected', () => {
      const logo = { id: 'theme_logo', kind: 'theme_logo', source: 'website', value: { logotype: 'https://files.example/l.png' }, checked: true }
      // The service lists the hero before the logo; the review puts the logo first
      openHero(hero(), { importState: { loading: false, record: record({ items: [hero(), logo, ...ITEMS] }), nextImportAt: null } })
      const headings = screen.getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)
      expect(headings.slice(headings.indexOf('Where it came from') + 1, headings.indexOf('Where it came from') + 4)).toEqual(['Logo', 'Hero', 'Pages'])
      const group = within(screen.getByRole('region', { name: 'Hero' }))
      expect(group.getByRole('checkbox', { name: 'Home page hero' }).getAttribute('aria-checked')).toBe('true')
      expect(group.getByRole('radiogroup', { name: 'Hero style' })).toBeTruthy()
    })

    it('offers Carousel only with two slides or more, and Image only with a picture', () => {
      openHero()
      expect(style('Carousel')).toBeTruthy()
      expect(style('Image')).toBeTruthy()
      cleanup()
      openHero(hero({ style: 'image', slides: [SLIDES[0]] }))
      expect(screen.queryByRole('radio', { name: /^Carousel/ })).toBeNull()
      expect(style('Image').getAttribute('aria-checked')).toBe('true')
      cleanup()
      openHero(hero({ style: 'carousel', image: null }))
      expect(screen.queryByRole('radio', { name: /^Image/ })).toBeNull()
      expect(style('Carousel').getAttribute('aria-checked')).toBe('true')
    })

    it('starts on the style the service proposes and marks the one detected on the site', () => {
      openHero(hero({ style: 'image', detected: 'carousel' }))
      expect(style('Image').getAttribute('aria-checked')).toBe('true')
      expect(style('Carousel').getAttribute('aria-checked')).toBe('false')
      expect(within(style('Carousel')).getByText('Detected on your site')).toBeTruthy()
      expect(within(style('Image')).queryByText('Detected on your site')).toBeNull()
    })

    it('previews the style chosen: the slides in order (at most six) for a carousel, one wide picture for an image', async () => {
      const user = userEvent.setup()
      openHero(hero({ slides: [...SLIDES, 'https://old.example/hero/5.jpg', 'https://old.example/hero/6.jpg', 'https://old.example/hero/7.jpg'] }))
      const strip = document.querySelector('.odc-wimp-hero-strip')
      expect([...strip.querySelectorAll('img')].map(img => img.getAttribute('src'))).toEqual([...SLIDES, 'https://old.example/hero/5.jpg', 'https://old.example/hero/6.jpg'].map(previewUrl))
      expect(strip.querySelector('img').getAttribute('alt')).toBe('')
      expect(document.querySelector('.odc-wimp-hero-wide')).toBeNull()
      await user.click(style('Image'))
      expect(document.querySelector('.odc-wimp-hero-strip')).toBeNull()
      expect(document.querySelector('.odc-wimp-hero-wide img').getAttribute('src')).toBe(previewUrl(SLIDES[0]))
    })

    it('says the picture is used as the store cover only with the Image style', async () => {
      const user = userEvent.setup()
      openHero()
      expect(screen.queryByText('If your store has no cover image yet, we’ll use this one.')).toBeNull()
      await user.click(style('Image'))
      expect(screen.getByText('If your store has no cover image yet, we’ll use this one.')).toBeTruthy()
    })

    it('changes the style in one click or with the keyboard, without touching the checkbox, and sends it as the option', async () => {
      const user = userEvent.setup()
      openHero()
      await user.click(style('Image'))
      expect(style('Image').getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'Home page hero' }).getAttribute('aria-checked')).toBe('true')
      await user.click(screen.getByRole('button', { name: 'Apply 6 selected' }))
      expect(apply()).toContainEqual({ itemId: 'theme_hero', expectedCurrent: null, option: 'image' })
      cleanup()
      openHero()
      act(() => style('Carousel').focus())
      await user.keyboard('{ArrowRight}')
      expect(style('Image').getAttribute('aria-checked')).toBe('true')
      await user.keyboard('{ArrowLeft}')
      expect(style('Carousel').getAttribute('aria-checked')).toBe('true')
    })

    it('always sends the option, the proposed one when nothing was changed; unticked, it sends nothing', async () => {
      const user = userEvent.setup()
      openHero()
      await user.click(screen.getByRole('button', { name: 'Apply 6 selected' }))
      expect(apply()).toContainEqual({ itemId: 'theme_hero', expectedCurrent: null, option: 'carousel' })
      await user.click(screen.getByRole('checkbox', { name: 'Home page hero' }))
      await user.click(screen.getByRole('button', { name: 'Apply 5 selected' }))
      expect(apply().map(approval => approval.itemId)).not.toContain('theme_hero')
    })

    it('shows a video found as a notice with its link and poster, never as a style', () => {
      openHero(hero({ style: 'image', detected: 'video', slides: [], image: 'https://old.example/hero/poster.jpg', video: { url: 'https://old.example/hero.mp4', poster: 'https://old.example/hero/poster.jpg' } }))
      expect(screen.queryByRole('radio', { name: /video/i })).toBeNull()
      expect(screen.queryByRole('radio', { name: /^Carousel/ })).toBeNull()
      expect(screen.queryByText('Detected on your site')).toBeNull()
      const notice = document.querySelector('.odc-wimp-hero-video')
      expect(within(notice).getByText(/We found a video in your hero\. Upload it in Theme to use it\./)).toBeTruthy()
      const link = within(notice).getByRole('link', { name: /Watch the video/ })
      expect(link.getAttribute('href')).toBe('https://old.example/hero.mp4')
      expect(link.getAttribute('target')).toBe('_blank')
      expect(notice.querySelector('img').getAttribute('src')).toBe(previewUrl('https://old.example/hero/poster.jpg'))
    })

    it('does not link a video address that is not http(s)', () => {
      openHero(hero({ video: { url: 'javascript:alert(1)', poster: null } }))
      expect(document.querySelector('.odc-wimp-hero-video')).toBeNull()
    })

    it('compares with the hero the theme has: «Carousel · 4 images» or «Image», and replaces only when asked', async () => {
      const user = userEvent.setup()
      openHero(hero({}, { current: { style: 'carousel', slides: SLIDES }, checked: false }))
      const item = row('Home page hero')
      expect(within(item).getByText('You already have this')).toBeTruthy()
      const [have, found] = within(item).getAllByRole('definition')
      expect(within(have).getByText('Carousel · 4 images')).toBeTruthy()
      expect(within(found).getByRole('radiogroup', { name: 'Hero style' })).toBeTruthy()
      expect(screen.getByRole('checkbox', { name: 'Home page hero' }).disabled).toBe(true)
      await user.click(within(found).getByRole('radio', { name: /^Image/ }))
      await user.click(within(item).getByRole('switch', { name: 'Replace what I have' }))
      await user.click(screen.getByRole('button', { name: 'Apply 6 selected' }))
      expect(apply()).toContainEqual({ itemId: 'theme_hero', expectedCurrent: { style: 'carousel', slides: SLIDES }, option: 'image', confirmOverwrite: true })
      cleanup()
      openHero(hero({}, { current: { style: 'image', slides: [] } }))
      expect(within(within(row('Home page hero')).getAllByRole('definition')[0]).getByText('Image')).toBeTruthy()
    })

    it('says where the hero went: saved to the theme draft is applied, not empty stays', () => {
      openHero(hero(), { applying: { ...NOT_APPLYING, results: [{ itemId: 'theme_hero', status: 'applied', code: 'saved_to_draft' }] } })
      const result = within(screen.getByRole('region', { name: 'What happened' })).getByText('Home page hero').closest('li')
      expect(within(result).getByText('Applied')).toBeTruthy()
      expect(within(result).getByText('Saved to your theme draft. Publish it in Theme.')).toBeTruthy()
      cleanup()
      openHero(hero(), { applying: { ...NOT_APPLYING, results: [{ itemId: 'theme_hero', status: 'skipped', code: 'not_empty' }] } })
      expect(screen.getByText('You already had a value here, so it stays.')).toBeTruthy()
    })
  })

  it('Cancel goes back without applying', async () => {
    const user = userEvent.setup()
    openReview()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(state.controller.applyImport).not.toHaveBeenCalled()
    expect(screen.getByText('tabs of the site')).toBeTruthy()
  })

  it('shows the progress of the images when the service asks to wait, and Try again repeats the same apply', async () => {
    const user = userEvent.setup()
    const applyImport = vi.fn(async () => ({ ok: false, error: 'images_pending' }))
    openReview({ applyImport, applying: { ...NOT_APPLYING, imagesPending: { total: 4, stored: 3, pending: 1, itemIds: ['page:our-story'] } } })
    expect(screen.getByText(/Still saving the images: 3 of 4 are ready\. Nothing has been changed yet\. Waiting on: Our Story\. Untick them to apply the rest\./)).toBeTruthy()
    expect(within(row('Our Story')).getByText('Images saving')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Apply 5 selected' }))
    const first = applyImport.mock.calls[0][0]
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(applyImport).toHaveBeenCalledTimes(2)
    expect(applyImport.mock.calls[1][0]).toEqual(first)
  })

  it('lets the owner untick the items that wait for their images and apply the rest', async () => {
    const user = userEvent.setup()
    const applyImport = vi.fn(async () => ({ ok: false, error: 'images_pending' }))
    openReview({ applyImport, applying: { ...NOT_APPLYING, imagesPending: { total: 1, stored: 0, pending: 1, itemIds: ['page:our-story'] } } })
    await user.click(screen.getByRole('checkbox', { name: 'Our Story' }))
    await user.click(screen.getByRole('button', { name: 'Apply 4 selected' }))
    expect(applyImport.mock.calls[0][0].map(approval => approval.itemId)).toEqual(['navigation', 'faq', 'store_field:description', 'hours'])
  })

  it('summarises what happened to each item after applying', () => {
    openReview({
      applying: {
        ...NOT_APPLYING,
        results: [
          { itemId: 'page:our-story', status: 'applied' },
          { itemId: 'store_field:phone', status: 'skipped', code: 'not_empty' },
          { itemId: 'faq', status: 'failed', code: 'faq.invalid' }
        ]
      }
    })
    const results = screen.getByRole('region', { name: 'What happened' })
    expect(within(within(results).getByText('Our Story').closest('li')).getByText('Applied')).toBeTruthy()
    const phone = within(results).getByText('Phone').closest('li')
    expect(within(phone).getByText('Skipped')).toBeTruthy()
    expect(within(phone).getByText('You already had a value here, so it stays.')).toBeTruthy()
    expect(within(within(results).getByText('Frequently asked questions').closest('li')).getByText('Failed')).toBeTruthy()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('shows a partial apply as an end, names the codes, and goes back to the review with what is written marked applied', async () => {
    const user = userEvent.setup()
    openReview({
      applying: {
        ...NOT_APPLYING,
        results: [
          { itemId: 'page:our-story', status: 'applied', code: 'ok' },
          { itemId: 'store_field:description', status: 'skipped', code: 'unsupported_field' },
          { itemId: 'hours', status: 'skipped', code: 'some_core_code' },
          { itemId: 'navigation', status: 'failed', code: 'some_core_code' }
        ]
      }
    })
    const results = screen.getByRole('region', { name: 'What happened' })
    expect(within(within(results).getByText('Description').closest('li')).getByText('This detail can’t be imported yet.')).toBeTruthy()
    expect(within(within(results).getByText('Opening hours').closest('li')).getByText('It was skipped.')).toBeTruthy()
    expect(within(within(results).getByText('Header and footer links').closest('li')).getByText('We couldn’t save it. Apply it again later.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Review what’s left' }))
    // The written page can't be marked again; the rest can be applied
    const story = row('Our Story')
    expect(within(story).getByText('Applied')).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: 'Our Story' }).disabled).toBe(true)
    expect(screen.getByRole('checkbox', { name: 'Our Story' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('button', { name: 'Apply 4 selected' })).toBeTruthy()
  })

  it('reopens a conflict after a partial apply and sends the newly reviewed value', async () => {
    const user = userEvent.setup()
    const phone = { ...ITEMS.find(item => item.id === 'store_field:phone'), current: '555-0200', conflict: true, diff: 'edited', checked: false }
    openReview({
      importState: { record: record({ status: 'applied', items: [phone], appliedIds: ['faq'] }), loading: false },
      applying: { ...NOT_APPLYING, results: [{ itemId: phone.id, status: 'conflict', code: 'current_changed', current: phone.current }] }
    })
    await user.click(screen.getByRole('button', { name: 'Review what’s left' }))
    expect(within(row('Phone')).getByText('555-0200')).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: 'Phone' }).getAttribute('aria-checked')).toBe('false')
    await user.click(within(row('Phone')).getByRole('switch', { name: 'Replace what I have' }))
    await user.click(screen.getByRole('button', { name: 'Apply 1 selected' }))
    expect(state.controller.applyImport).toHaveBeenCalledWith([{ itemId: phone.id, expectedCurrent: '555-0200', confirmOverwrite: true }])
  })

  it('does not offer to review again when the whole import is applied', () => {
    openReview({
      importState: { loading: false, record: record({ status: 'applied' }), nextImportAt: null },
      applying: { ...NOT_APPLYING, results: [{ itemId: 'faq', status: 'applied' }] }
    })
    expect(screen.queryByRole('button', { name: 'Review what’s left' })).toBeNull()
  })

  it('reads an import named in the address that is not the latest, and says when it does not exist', async () => {
    window.history.replaceState(null, '', '/builder/12?import=old1')
    render({ importState: { loading: false, record: record(), nextImportAt: null } })
    await screen.findByRole('heading', { name: 'This import doesn’t exist anymore' })
    expect(state.controller.loadImport).toHaveBeenCalledWith('old1')
    fireEvent.click(screen.getByRole('button', { name: 'Back to the website' }))
    expect(window.location.search).toBe('')
  })
})
