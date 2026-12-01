/* eslint-disable import/first */
import React from 'react'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

// redesign CA-B1 (M-CA5, M-CA12, M-CA13): outcomes instead of silence, per-request overrides of the create payload
const mocks = vi.hoisted(() => ({
  showToast: vi.fn(),
  session: { token: 'token' },
  ordering: { root: 'https://api.test' },
  fetch: null,
  post: null,
  del: null
}))

vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => [mocks.session] }))
vi.mock('../../../contexts/ApiContext', () => ({ useApi: () => [mocks.ordering] }))
vi.mock('../../../contexts/ToastContext', () => ({
  ToastType: { Info: 'INFO', Error: 'ERROR', Success: 'SUCCESS' },
  useToast: () => [null, { showToast: mocks.showToast }]
}))
vi.mock('../../../contexts/LanguageContext', () => ({ useLanguage: () => [null, (_key, fallback) => fallback] }))

import { CampaignDetail } from '..'

const json = (body) => ({ ok: true, json: async () => body })

// Routes by URL and method; create (POST /marketing_campaigns) and delete go through mocks.post / mocks.del.
const route = async (url, options = {}) => {
  if (url.endsWith('/marketing_campaigns/audience')) return json({ error: false, result: 0, pagination: {} })
  if (url.includes('/config_categories')) return json({ error: false, result: [] })
  if (options.method === 'POST' && url === 'https://api.test/marketing_campaigns') return mocks.post()
  if (options.method === 'DELETE') return mocks.del()
  return json({ error: false, result: {} })
}

const requestsOf = (method) => mocks.fetch.mock.calls.filter(([, options]) => options?.method === method)

const renderDetail = async (props = {}) => {
  const ui = { current: null }
  const UIComponent = (uiProps) => {
    ui.current = uiProps
    return null
  }
  const campaign = props.campaign ?? {}
  render(<CampaignDetail UIComponent={UIComponent} {...props} campaign={campaign} />)
  if (Object.keys(campaign).length === 0) {
    await waitFor(() => expect(ui.current.formState.changes.status).toBe('pending'))
  } else {
    await waitFor(() => expect(ui.current.campaignState.campaign.id).toBe(campaign.id))
  }
  return ui
}

describe('CampaignDetail · handleAddCampaign (CA-B1 / M-CA12 / M-CA13)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.post = vi.fn(async () => json({ error: false, result: { id: 11, name: 'Promo' } }))
    mocks.del = vi.fn(async () => json({ error: false, result: { id: 5 } }))
    mocks.fetch = vi.fn(route)
    vi.stubGlobal('fetch', mocks.fetch)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('without arguments the body is exactly today (pin), and it resolves { ok: true, error: null, result }', async () => {
    const onClose = vi.fn()
    const handleSuccessAddCampaign = vi.fn()
    const ui = await renderDetail({ onClose, handleSuccessAddCampaign })
    await act(async () => { ui.current.handleChangeItem('name', 'Promo') })
    await act(async () => { ui.current.handleChangeItem('scheduled_at', '2026-10-10 10:00:00') })
    await act(async () => { ui.current.handleChangeItem('contact_data', { subject: 'Hi' }) })

    let outcome
    await act(async () => { outcome = await ui.current.handleAddCampaign() })

    expect(outcome).toEqual({ ok: true, error: null, result: { id: 11, name: 'Promo' } })
    const [[url, options]] = requestsOf('POST').filter(([target]) => target === 'https://api.test/marketing_campaigns')
    expect(url).toBe('https://api.test/marketing_campaigns')
    expect(options.body).toBe(JSON.stringify({
      enabled: true,
      conditions: '[]',
      status: 'scheduled',
      name: 'Promo',
      scheduled_at: '2026-10-10 10:00:00',
      contact_data: '{"subject":"Hi"}'
    }))
    expect(handleSuccessAddCampaign).toHaveBeenCalledWith({ id: 11, name: 'Promo' })
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(mocks.showToast).toHaveBeenCalledWith('INFO', 'Loading')
    expect(mocks.showToast).toHaveBeenCalledWith('SUCCESS', 'Campaign added')
    expect(ui.current.formState.loading).toBe(false)
    expect(ui.current.formState.error).toBeNull()
  })

  it('overrides merge over formState.changes for that request only: null values travel in the body', async () => {
    const ui = await renderDetail()
    await act(async () => { ui.current.handleChangeItem('name', 'Promo') })
    const changesBefore = ui.current.formState.changes

    await act(async () => { await ui.current.handleAddCampaign({ scheduled_at: null, end_at: null }) })

    const [, options] = requestsOf('POST').find(([target]) => target === 'https://api.test/marketing_campaigns')
    expect(JSON.parse(options.body)).toEqual({
      enabled: true, conditions: '[]', status: 'pending', name: 'Promo', scheduled_at: null, end_at: null
    })
    expect(Object.keys(JSON.parse(options.body))).toEqual(expect.arrayContaining(['scheduled_at', 'end_at']))
    expect(ui.current.formState.changes).toEqual(changesBefore)
    expect(ui.current.formState.changes).not.toHaveProperty('end_at')
  })

  it('an override with value undefined removes that key from the body', async () => {
    const ui = await renderDetail()
    await act(async () => { ui.current.handleChangeItem('end_at', '2026-12-31 23:59:00') })
    await act(async () => { ui.current.handleChangeItem('scheduled_at', '2026-10-10 10:00:00') })
    expect(ui.current.formState.changes.end_at).toBe('2026-12-31 23:59:00')

    await act(async () => { await ui.current.handleAddCampaign({ end_at: undefined }) })

    const [, options] = requestsOf('POST').find(([target]) => target === 'https://api.test/marketing_campaigns')
    expect(options.body).not.toContain('end_at')
    expect(JSON.parse(options.body)).toHaveProperty('scheduled_at', '2026-10-10 10:00:00')
    expect(Object.keys(JSON.parse(options.body))).not.toContain('end_at')
    // the form keeps what the user typed
    expect(ui.current.formState.changes.end_at).toBe('2026-12-31 23:59:00')
  })

  it('object overrides are serialized like object changes', async () => {
    const ui = await renderDetail()
    await act(async () => { await ui.current.handleAddCampaign({ contact_data: { subject: 'Clean' }, conditions: [{ type: 'a' }] }) })

    const [, options] = requestsOf('POST').find(([target]) => target === 'https://api.test/marketing_campaigns')
    expect(JSON.parse(options.body)).toMatchObject({ contact_data: '{"subject":"Clean"}', conditions: '[{"type":"a"}]' })
  })

  it('resolves { ok: false, error } on an API error, keeps formState.error, and does not close or notify', async () => {
    mocks.post = vi.fn(async () => json({ error: true, result: ['Name is required'] }))
    const onClose = vi.fn()
    const handleSuccessAddCampaign = vi.fn()
    const ui = await renderDetail({ onClose, handleSuccessAddCampaign })

    let outcome
    await act(async () => { outcome = await ui.current.handleAddCampaign() })

    expect(outcome).toEqual({ ok: false, error: ['Name is required'], error_codes: [] })
    expect(ui.current.formState.error).toEqual(['Name is required'])
    expect(ui.current.formState.loading).toBe(false)
    expect(handleSuccessAddCampaign).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(mocks.showToast).not.toHaveBeenCalledWith('SUCCESS', 'Campaign added')
  })

  it('resolves { ok: false, error: message } when the request throws, and records it in formState.error', async () => {
    mocks.post = vi.fn(async () => { throw new Error('network down') })
    const ui = await renderDetail()

    let outcome
    await act(async () => { outcome = await ui.current.handleAddCampaign() })

    expect(outcome).toEqual({ ok: false, error: 'network down', error_codes: [] })
    expect(ui.current.formState.error).toBe('network down')
  })
})

describe('CampaignDetail · what a refusal says (error_codes) and what travels', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.post = vi.fn(async () => json({ error: false, result: { id: 11 } }))
    mocks.del = vi.fn(async () => json({ error: false, result: { id: 5 } }))
    mocks.fetch = vi.fn(route)
    vi.stubGlobal('fetch', mocks.fetch)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const createBody = () => JSON.parse(requestsOf('POST').find(([target]) => target === 'https://api.test/marketing_campaigns')[1].body)

  it('returns the error_codes of the API next to its messages, so the form can tell WHICH refusal it is', async () => {
    mocks.post = vi.fn(async () => json({
      error: true,
      result: ['This audience is too long.'],
      error_codes: ['marketing_campaign.audience_too_long']
    }))
    const ui = await renderDetail()
    let outcome
    await act(async () => { outcome = await ui.current.handleAddCampaign() })
    expect(outcome).toEqual({ ok: false, error: ['This audience is too long.'], error_codes: ['marketing_campaign.audience_too_long'] })
  })

  it('an answer without error_codes (or with something that is not a list) gives an empty list, never undefined', async () => {
    mocks.post = vi.fn(async () => json({ error: true, result: ['x'], error_codes: 'name.required' }))
    const ui = await renderDetail()
    let outcome
    await act(async () => { outcome = await ui.current.handleAddCampaign() })
    expect(outcome.error_codes).toEqual([])
  })

  it('the conditions travel as clean copies: no null key, only the keys the API stores, and the form state keeps its rows', async () => {
    const ui = await renderDetail()
    const rows = [
      { type: 'orders_count', condition: '>=', value: 3, max_value: null, date_condition: null, date: null, max_date: null },
      { type: 'user_last_order_at', date_condition: '<', days: 60, max_days: '', id: 5, created_at: 'x' }
    ]
    await act(async () => { ui.current.handleChangeItem('conditions', rows) })
    await act(async () => { await ui.current.handleAddCampaign() })
    expect(JSON.parse(createBody().conditions)).toEqual([
      { type: 'orders_count', condition: '>=', value: 3 },
      { type: 'user_last_order_at', date_condition: '<', days: 60 }
    ])
    expect(ui.current.formState.changes.conditions).toBe(rows)
    expect(rows[0]).toHaveProperty('date_condition', null)
  })

  it('days and a date are never sent together: the days win', async () => {
    const ui = await renderDetail()
    await act(async () => { ui.current.handleChangeItem('conditions', [{ type: 'user_created_at', date_condition: '>=', days: 30, date: '2026-01-01 00:00:00' }]) })
    await act(async () => { await ui.current.handleAddCampaign() })
    expect(JSON.parse(createBody().conditions)).toEqual([{ type: 'user_created_at', date_condition: '>=', days: 30 }])
  })

  it('the business limit travels as an array (not as its text) with exclude_businesses', async () => {
    const ui = await renderDetail()
    await act(async () => { ui.current.handleChangeItems({ businesses: [12, 15], exclude_businesses: true }) })
    await act(async () => { await ui.current.handleAddCampaign() })
    expect(createBody()).toMatchObject({ businesses: [12, 15], exclude_businesses: true })
  })

  it('«all businesses» sends neither key, whatever the form still holds', async () => {
    const ui = await renderDetail()
    await act(async () => { ui.current.handleChangeItems({ businesses: [], exclude_businesses: true }) })
    await act(async () => { await ui.current.handleAddCampaign() })
    expect(createBody()).not.toHaveProperty('businesses')
    expect(createBody()).not.toHaveProperty('exclude_businesses')
  })

  it('an override can take the limit away, or set it, for that request only', async () => {
    const ui = await renderDetail()
    await act(async () => { ui.current.handleChangeItems({ businesses: [12], exclude_businesses: false }) })
    await act(async () => { await ui.current.handleAddCampaign({ businesses: undefined, exclude_businesses: undefined }) })
    expect(createBody()).not.toHaveProperty('businesses')
    expect(ui.current.formState.changes.businesses).toEqual([12])
  })

  it('force travels as true only when it is asked for', async () => {
    const ui = await renderDetail()
    await act(async () => { await ui.current.handleAddCampaign() })
    expect(createBody()).not.toHaveProperty('force')
    mocks.fetch.mockClear()
    await act(async () => { await ui.current.handleAddCampaign({ force: true }) })
    expect(createBody().force).toBe(true)
  })

  it('handleChangeItems writes several keys in ONE state change, so none is lost to a stale closure', async () => {
    const ui = await renderDetail()
    await act(async () => { ui.current.handleChangeItems({ audience_type: 'dynamic', conditions: [{ type: 'orders_count', condition: '>=', value: 1 }] }) })
    expect(ui.current.formState.changes).toMatchObject({ audience_type: 'dynamic', conditions: [{ type: 'orders_count', condition: '>=', value: 1 }], status: 'pending' })
    await act(async () => { ui.current.handleChangeItems({ businesses: [1] }) })
    expect(ui.current.formState.changes.audience_type).toBe('dynamic')
  })
})

describe('CampaignDetail · the audience preview', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetch = vi.fn(route)
    vi.stubGlobal('fetch', mocks.fetch)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const audienceRequests = () => requestsOf('POST').filter(([target]) => target.endsWith('/marketing_campaigns/audience'))

  it('counts with clean copies of the finished rules and never touches the rows of the form (no more delete in place)', async () => {
    const ui = await renderDetail()
    const rows = [{ type: 'orders_count', condition: '>=', value: 3, date_condition: null, date: null }]
    await act(async () => { ui.current.handleChangeType('contact_type', 'email') })
    await act(async () => { ui.current.handleChangeItem('conditions', rows) })
    await waitFor(() => expect(audienceRequests()).toHaveLength(1))
    const body = JSON.parse(audienceRequests()[0][1].body)
    expect(JSON.parse(body.conditions)).toEqual([{ type: 'orders_count', condition: '>=', value: 3 }])
    expect(rows[0]).toEqual({ type: 'orders_count', condition: '>=', value: 3, date_condition: null, date: null })
    expect(body).not.toHaveProperty('audience_type')
    expect(body).not.toHaveProperty('businesses')
  })

  it('sends the business limit (as an array) and counts again when it changes, but not when only the unused flag does', async () => {
    const ui = await renderDetail()
    await act(async () => { ui.current.handleChangeType('contact_type', 'email') })
    await act(async () => { ui.current.handleChangeItem('conditions', [{ type: 'orders_count', condition: '>=', value: 1 }]) })
    await waitFor(() => expect(audienceRequests()).toHaveLength(1))

    await act(async () => { ui.current.handleChangeItems({ businesses: [12, 15], exclude_businesses: false }) })
    await waitFor(() => expect(audienceRequests()).toHaveLength(2))
    expect(JSON.parse(audienceRequests()[1][1].body)).toMatchObject({ businesses: [12, 15], exclude_businesses: false })

    await act(async () => { ui.current.handleChangeItems({ exclude_businesses: true }) })
    await waitFor(() => expect(audienceRequests()).toHaveLength(3))
    expect(JSON.parse(audienceRequests()[2][1].body)).toMatchObject({ businesses: [12, 15], exclude_businesses: true })

    await act(async () => { ui.current.handleChangeItems({ businesses: [], exclude_businesses: false }) })
    await waitFor(() => expect(audienceRequests()).toHaveLength(4))
    expect(JSON.parse(audienceRequests()[3][1].body)).not.toHaveProperty('businesses')

    // «all businesses» with the flag flipped is still «all businesses»: nothing to count again
    await act(async () => { ui.current.handleChangeItems({ exclude_businesses: true }) })
    expect(audienceRequests()).toHaveLength(4)
  })

  it('view mode: one request for the saved rules and businesses, as before, and a campaign with no list of rules asks nothing', async () => {
    const campaign = {
      id: 7,
      contact_type: 'email',
      conditions: [{ id: 1, type: 'orders_count', condition: '>=', value: 2, date_condition: null }],
      businesses: [{ id: 12, name: 'Downtown', slug: 'downtown' }],
      exclude_businesses: true
    }
    await renderDetail({ campaign })
    await waitFor(() => expect(audienceRequests()).toHaveLength(1))
    const body = JSON.parse(audienceRequests()[0][1].body)
    expect(JSON.parse(body.conditions)).toEqual([{ type: 'orders_count', condition: '>=', value: 2 }])
    expect(body).toMatchObject({ contact_type: 'email', businesses: [12], exclude_businesses: true })
    cleanup()
    mocks.fetch.mockClear()
    await renderDetail({ campaign: { id: 8, contact_type: 'email' } })
    expect(audienceRequests()).toHaveLength(0)
  })
})

describe('CampaignDetail · getAudienceOptions (the lists the rules pick from)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetch = vi.fn(async (url) => {
      if (url.includes('/config_categories')) return json({ error: false, result: [] })
      if (url.includes('/marketing_campaigns/audience')) return json({ error: false, result: 0, pagination: {} })
      if (url.includes('/products?')) {
        return json({ error: false, result: [{ id: 884, name: 'Pizza', category: { business: { name: 'Downtown' } } }], pagination: { total: 41 } })
      }
      if (url.includes('/categories?')) return json({ error: false, result: [{ id: 45, name: 'Pizzas', business: { name: 'Airport' } }], pagination: { total: 1 } })
      if (url.includes('/loyalty_levels')) return json({ error: false, result: [{ id: 2, name: 'Gold' }, { id: 3, name: 'Silver' }] })
      if (url.includes('error=1')) return json({ error: true, result: ['Nope'] })
      return json({ error: false, result: [{ id: 12, name: 'Downtown', slug: 'downtown', ignored: 'x' }], pagination: { total: 14 } })
    })
    vi.stubGlobal('fetch', mocks.fetch)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const optionRequest = (fragment) => mocks.fetch.mock.calls.map(([url]) => url).find(url => url.includes(fragment))

  it('businesses: one page, only the fields it shows, matched by name through the API', async () => {
    const ui = await renderDetail()
    const answer = await ui.current.getAudienceOptions('business', { search: 'down town', page: 2, pageSize: 20 })
    expect(answer).toEqual({ ok: true, items: [{ id: 12, name: 'Downtown', secondary: null }], total: 14, error: null })
    const url = optionRequest('/business?')
    expect(url).toContain('mode=dashboard&params=id,name,slug&page=2&page_size=20')
    // the text travels encoded (the API decodes the query once, the `%` of «like» included), as every other search of the Dashboard
    const where = JSON.parse(url.split('where=')[1])
    expect(where).toEqual({ conditions: [{ attribute: 'name', value: { condition: 'ilike', value: '%25down%20town%25' } }], conector: 'AND' })
    expect(decodeURIComponent(where.conditions[0].value.value)).toBe('%down town%')
  })

  it('no search sends no filter', async () => {
    const ui = await renderDetail()
    await ui.current.getAudienceOptions('business', { page: 1, pageSize: 1 })
    expect(optionRequest('/business?')).not.toContain('where=')
  })

  it('products and categories bring the business they belong to as the second line', async () => {
    const ui = await renderDetail()
    expect((await ui.current.getAudienceOptions('product', {})).items).toEqual([{ id: 884, name: 'Pizza', secondary: 'Downtown' }])
    expect(optionRequest('/products?')).toContain('params=id,name,category,business')
    expect((await ui.current.getAudienceOptions('category', {})).items).toEqual([{ id: 45, name: 'Pizzas', secondary: 'Airport' }])
    expect(optionRequest('/categories?')).toContain('params=id,name,business')
  })

  it('a delivery zone asks only for its id and name (never its map)', async () => {
    const ui = await renderDetail()
    await ui.current.getAudienceOptions('zone', { search: 'z' })
    expect(optionRequest('/delivery_zones?')).toContain('params=id,name&')
  })

  it('the loyalty levels are a short list: read whole and matched here', async () => {
    const ui = await renderDetail()
    expect((await ui.current.getAudienceOptions('loyalty_level', {})).items.map(item => item.name)).toEqual(['Gold', 'Silver'])
    const some = await ui.current.getAudienceOptions('loyalty_level', { search: 'sil' })
    expect(some.items.map(item => item.name)).toEqual(['Silver'])
    expect(some.total).toBe(1)
    expect(optionRequest('/loyalty_levels')).not.toContain('page=')
  })

  it('never throws: an API error, a network error and an unknown list are answers', async () => {
    const ui = await renderDetail()
    mocks.fetch.mockImplementationOnce(async () => json({ error: true, result: ['Nope'] }))
    expect(await ui.current.getAudienceOptions('business', {})).toEqual({ ok: false, items: [], total: 0, error: ['Nope'] })
    mocks.fetch.mockImplementationOnce(async () => { throw new Error('offline') })
    expect(await ui.current.getAudienceOptions('business', {})).toEqual({ ok: false, items: [], total: 0, error: ['offline'] })
    expect((await ui.current.getAudienceOptions('constructor', {})).ok).toBe(false)
    expect((await ui.current.getAudienceOptions('toString', {})).ok).toBe(false)
  })
})

describe('CampaignDetail · contact edits', () => {
  beforeEach(() => {
    mocks.fetch = vi.fn(route)
    vi.stubGlobal('fetch', mocks.fetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const editField = (ui, name, value) => ui.current.handleChangeData({ target: { name, value } })

  it.each(['email', 'sms', 'whatsapp', 'notification', 'popup', 'webhook'])('sends the exact contact PUT for %s', async (channel) => {
    const isWebhook = channel === 'webhook'
    const contactData = {
      title: 'Original title',
      body: 'Original body',
      ...(isWebhook && { webhook: 'https://example.invalid/original' }),
      redirect_url: 'https://example.invalid/keep'
    }
    const ui = await renderDetail({
      campaign: { id: 42, name: 'Campaign', contact_type: channel, contact_data: contactData, conditions: [] }
    })
    const edited = {
      title: 'Edited title',
      body: channel === 'email' ? '<p>Edited email body</p>' : 'Edited body',
      ...(isWebhook && { webhook: 'https://example.invalid/edited' })
    }

    await act(async () => { ui.current.handleChangeItem('name', 'Unsaved general edit') })
    await act(async () => {
      editField(ui, 'title', edited.title)
      // The email template action and rich editor use the value callback for the body.
      if (channel === 'email') ui.current.handleChangeContact('body', edited.body)
      else editField(ui, 'body', edited.body)
      if (isWebhook) editField(ui, 'webhook', edited.webhook)
    })
    await act(async () => { await ui.current.handleUpdateContact() })

    expect(requestsOf('PUT')).toHaveLength(1)
    const [[url, options]] = requestsOf('PUT')
    expect(url).toBe('https://api.test/marketing_campaigns/42')
    expect(JSON.parse(options.body)).toEqual({
      contact_data: JSON.stringify({ ...contactData, ...edited })
    })
  })

  it('retains the create payload when the channel editor fills in the message', async () => {
    mocks.post = vi.fn(async () => json({ error: false, result: { id: 11 } }))
    const ui = await renderDetail()

    await act(async () => { ui.current.handleChangeType('contact_type', 'email') })
    await act(async () => { editField(ui, 'title', 'New subject') })
    await act(async () => { ui.current.handleChangeContact('body', '<p>New body</p>') })
    await act(async () => { await ui.current.handleAddCampaign() })

    const [[url, options]] = requestsOf('POST').filter(([target]) => target === 'https://api.test/marketing_campaigns')
    expect(url).toBe('https://api.test/marketing_campaigns')
    expect(JSON.parse(options.body)).toEqual({
      enabled: true,
      conditions: '[]',
      status: 'pending',
      contact_type: 'email',
      contact_data: '{"title":"New subject","body":"<p>New body</p>"}'
    })
  })

  it('preserves other fields when editing a record with serialized contact data', async () => {
    const contactData = { title: 'Old subject', body: '<p>Keep this body</p>' }
    const ui = await renderDetail({
      campaign: { id: 42, contact_type: 'email', contact_data: JSON.stringify(contactData), conditions: [] }
    })

    await act(async () => { editField(ui, 'title', 'New subject') })
    await act(async () => { await ui.current.handleUpdateContact() })

    const [[, options]] = requestsOf('PUT')
    expect(JSON.parse(options.body)).toEqual({
      contact_data: JSON.stringify({ ...contactData, title: 'New subject' })
    })
  })

  it('keeps a new contact draft when General returns the contact data from an earlier contact save', async () => {
    const campaign = { id: 42, name: 'Campaign', contact_type: 'sms', contact_data: { title: 'Title', body: 'Old body' }, conditions: [] }
    const ui = await renderDetail({ campaign })

    await act(async () => { editField(ui, 'body', 'Saved body') })
    mocks.fetch.mockResolvedValueOnce(json({
      error: false,
      result: { ...campaign, contact_data: { title: 'Title', body: 'Saved body' } }
    }))
    await act(async () => { await ui.current.handleUpdateContact() })

    await act(async () => { editField(ui, 'body', 'Draft body') })
    await act(async () => { ui.current.handleChangeItem('name', 'Updated name') })
    mocks.fetch.mockResolvedValueOnce(json({
      error: false,
      result: { ...campaign, name: 'Updated name', contact_data: '{"body":"Saved body","title":"Title"}' }
    }))
    await act(async () => { await ui.current.handleUpdateClick() })
    await act(async () => { await ui.current.handleUpdateContact() })

    const [, , [, options]] = requestsOf('PUT')
    expect(JSON.parse(JSON.parse(options.body).contact_data)).toEqual({ title: 'Title', body: 'Draft body' })
  })

  it('keeps the saved contact data when an earlier General response arrives last', async () => {
    const original = { id: 42, name: 'Campaign', contact_type: 'sms', contact_data: { title: 'Title', body: 'Old body' }, conditions: [] }
    const row = { ...original }
    const ui = await renderDetail({
      campaign: row,
      campaignList: { campaigns: [row] },
      handleSuccessUpdateCampaign: vi.fn()
    })
    let respondToGeneral
    const generalResponse = new Promise(resolve => { respondToGeneral = resolve })
    await act(async () => { ui.current.handleChangeItem('name', 'Updated name') })
    mocks.fetch.mockReturnValueOnce(generalResponse)
    let generalSave
    await act(async () => { generalSave = ui.current.handleUpdateClick() })

    await act(async () => { editField(ui, 'body', 'Saved body') })
    mocks.fetch.mockResolvedValueOnce(json({
      error: false,
      result: { ...original, contact_data: { title: 'Title', body: 'Saved body' } }
    }))
    await act(async () => { await ui.current.handleUpdateContact() })
    await act(async () => {
      respondToGeneral(json({ error: false, result: { ...original, name: 'Updated name' } }))
      await generalSave
    })

    expect(row).toMatchObject({ name: 'Updated name', contact_data: { title: 'Title', body: 'Saved body' } })
    await act(async () => { editField(ui, 'title', 'Updated title') })
    await act(async () => { await ui.current.handleUpdateContact() })

    const [, , [, options]] = requestsOf('PUT')
    expect(JSON.parse(options.body)).toEqual({
      contact_data: '{"title":"Updated title","body":"Saved body"}'
    })
  })
})

describe('CampaignDetail · handleDeleteCampaign (CA-B1 / M-CA5)', () => {
  const campaign = { id: 5, name: 'Old', contact_type: 'email', conditions: [] }

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.post = vi.fn(async () => json({ error: false, result: {} }))
    mocks.del = vi.fn(async () => json({ error: false, result: { id: 5 } }))
    mocks.fetch = vi.fn(route)
    vi.stubGlobal('fetch', mocks.fetch)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('resolves { ok: true, error: null }, calls handleSuccessDeleteCampaign(id) and closes, as before', async () => {
    const onClose = vi.fn()
    const handleSuccessDeleteCampaign = vi.fn()
    const ui = await renderDetail({ campaign, onClose, handleSuccessDeleteCampaign })

    let outcome
    await act(async () => { outcome = await ui.current.handleDeleteCampaign() })

    expect(outcome).toEqual({ ok: true, error: null })
    expect(requestsOf('DELETE')[0][0]).toBe('https://api.test/marketing_campaigns/5')
    expect(handleSuccessDeleteCampaign).toHaveBeenCalledWith(5)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(mocks.showToast).toHaveBeenCalledWith('SUCCESS', 'Campaign deleted')
  })

  it('resolves { ok: false, error } on an API error and does not remove the row', async () => {
    mocks.del = vi.fn(async () => json({ error: true, result: ['Cannot delete'] }))
    const onClose = vi.fn()
    const handleSuccessDeleteCampaign = vi.fn()
    const ui = await renderDetail({ campaign, onClose, handleSuccessDeleteCampaign })

    let outcome
    await act(async () => { outcome = await ui.current.handleDeleteCampaign() })

    expect(outcome).toEqual({ ok: false, error: ['Cannot delete'] })
    expect(ui.current.formState.error).toEqual(['Cannot delete'])
    expect(handleSuccessDeleteCampaign).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('resolves { ok: false, error: message } when the request throws', async () => {
    mocks.del = vi.fn(async () => { throw new Error('network down') })
    const ui = await renderDetail({ campaign, handleSuccessDeleteCampaign: vi.fn() })

    let outcome
    await act(async () => { outcome = await ui.current.handleDeleteCampaign() })

    expect(outcome).toEqual({ ok: false, error: 'network down' })
    expect(ui.current.formState.error).toBe('network down')
  })
})

// redesign (row 56 Q-P3): changing the channel with rules set recounts the audience (one extra read)
describe('CampaignDetail · audience recount on channel change (row 56)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetch = vi.fn(route)
    vi.stubGlobal('fetch', mocks.fetch)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const audienceRequests = () => requestsOf('POST').filter(([target]) => target.endsWith('/marketing_campaigns/audience'))

  it('requests the audience again, with the new contact_type, when the channel changes in add mode', async () => {
    const ui = await renderDetail()
    await act(async () => { ui.current.handleChangeType('contact_type', 'email') })
    await act(async () => { ui.current.handleChangeItem('conditions', [{ type: 'orders', operator: 'gt', value: 1 }]) })
    await waitFor(() => expect(audienceRequests()).toHaveLength(1))
    expect(JSON.parse(audienceRequests()[0][1].body).contact_type).toBe('email')

    await act(async () => { ui.current.handleChangeType('contact_type', 'sms') })

    await waitFor(() => expect(audienceRequests()).toHaveLength(2))
    expect(JSON.parse(audienceRequests()[1][1].body).contact_type).toBe('sms')
  })

  it('does not request the audience when the channel changes without rules', async () => {
    const ui = await renderDetail()
    await act(async () => { ui.current.handleChangeType('contact_type', 'email') })
    await act(async () => { ui.current.handleChangeType('contact_type', 'sms') })
    expect(audienceRequests()).toHaveLength(0)
  })
})
