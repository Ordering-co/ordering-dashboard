import { describe, expect, it, vi } from 'vitest'
import { ensureOnboardingWebsite, findOnboardingWebsiteUrl } from '../storeOnboardingBuilderSite'

const BASE = '/dashboard/builder/products'
const business = { id: 7, name: 'Sample Kitchen' }
const site = (extra = {}) => ({ id: 40, product_type: 'marketplace_website', name: 'Sample Kitchen', business_id: null, product_status: 'draft', temporal_domain: 'sample-site-market.sites.example.test', ...extra })

// A Builder API in memory: `pages` are the list pages; `fail` makes a call throw; every call is logged as "METHOD path".
const makeApi = ({ pages = [[]], themes = [{ id: 5, active: false }, { id: 6, active: true }], domain = { temporal_domain: 'sample-site-market.sites.example.test', own: null }, created = site(), existing = {}, fail = () => false } = {}) => {
  const calls = []
  const request = vi.fn(async (path, { method = 'GET', body } = {}) => {
    const route = `${method} ${path.split('?')[0]}`
    calls.push({ route, body, query: path.split('?')[1] })
    if (fail(route)) throw Object.assign(new Error('request_failed'), { status: 500 })
    if (route === `GET ${BASE}`) {
      const page = Number(new URLSearchParams(path.split('?')[1]).get('page'))
      return { result: pages[page - 1] ?? [], pagination: { current_page: page, total_pages: pages.length } }
    }
    if (route === `POST ${BASE}`) return created
    if (route.endsWith('/themes')) return themes
    if (route.endsWith('/domain')) return { domain }
    if (route.endsWith('/status')) return { ...created, ...existing, product_status: body.product_status }
    if (method === 'GET' && existing.id && route === `GET ${BASE}/${existing.id}`) return existing
    if (method === 'GET') throw Object.assign(new Error('request_failed'), { status: 404, rejected: true })
    return {}
  })
  return { request, calls, routes: () => calls.map(call => call.route) }
}
const ensure = (api, extra = {}) => {
  const saved = []
  const promise = ensureOnboardingWebsite({ request: api.request, business, color: '#C2410C', description: 'Sample Kitchen · 123 Example Street', journal: null, save: journal => saved.push(structuredClone(journal)), ...extra })
  return promise.then(url => ({ url, saved }))
}

describe('ensureOnboardingWebsite', () => {
  it('creates the One store site, fills it, colors it, activates it and returns the temporary domain', async () => {
    const api = makeApi()
    const { url, saved } = await ensure(api)
    expect(url).toBe('https://sample-site-market.sites.example.test')
    expect(api.routes()).toEqual([
      `GET ${BASE}`, `POST ${BASE}`, `PUT ${BASE}/40`, `GET ${BASE}/40/themes`,
      `PUT ${BASE}/40/themes/6/draft`, `POST ${BASE}/40/themes/6/publish`, `PUT ${BASE}/40/status`, `GET ${BASE}/40/domain`
    ])
    const body = route => api.calls.find(call => call.route === route).body
    expect(JSON.parse(new URLSearchParams(api.calls[0].query).get('where'))).toEqual([{ attribute: 'product_type', value: ['marketplace_website'] }])
    expect(body(`POST ${BASE}`)).toEqual({ product_type: 'marketplace_website', name: 'Sample Kitchen' })
    expect(body(`PUT ${BASE}/40`)).toEqual({ name: 'Sample Kitchen', business_id: 7, settings: { name: 'Sample Kitchen', description: 'Sample Kitchen · 123 Example Street' } })
    expect(body(`PUT ${BASE}/40/themes/6/draft`)).toEqual({ values: { tokens: { color: { primary: '#C2410C' } } } })
    expect(body(`PUT ${BASE}/40/status`)).toEqual({ product_status: 'active' })
    // The marker goes down before the POST, so a lost response can be recognized next load.
    expect(saved).toEqual([{ businessId: 7, productId: null, creating: true, done: false }, { businessId: 7, productId: 40, done: false }, { businessId: 7, productId: 40, done: true }])
  })

  it('leaves a site the business already has alone and links to its domain', async () => {
    const api = makeApi({ pages: [[site({ business_id: 7, product_status: 'active' })]] })
    const { url, saved } = await ensure(api)
    expect(url).toBe('https://sample-site-market.sites.example.test')
    expect(api.routes()).toEqual([`GET ${BASE}`, `GET ${BASE}/40/domain`])
    expect(saved).toEqual([])
  })

  it('prefers the own domain once it is active, and ignores one that is still pending', async () => {
    const pages = [[site({ business_id: 7, product_status: 'active' })]]
    const own = status => ({ temporal_domain: 'sample-site-market.sites.example.test', own: { name: 'order.sampletenant.example.test', status } })
    expect((await ensure(makeApi({ pages, domain: own('active') }))).url).toBe('https://order.sampletenant.example.test')
    expect((await ensure(makeApi({ pages, domain: own('pending') }))).url).toBe('https://sample-site-market.sites.example.test')
  })

  it('falls back to the site temporal domain when the domain call fails, and rejects unsafe hosts', async () => {
    const pages = [[site({ business_id: 7, product_status: 'active' })]]
    expect((await ensure(makeApi({ pages, fail: route => route.endsWith('/domain') }))).url).toBe('https://sample-site-market.sites.example.test')
    expect((await ensure(makeApi({ pages, domain: { own: { name: 'http://insecure.example', status: 'active' }, temporal_domain: 'https://user:pw@evil.example' } }))).url).toBe('https://sample-site-market.sites.example.test')
  })

  it('resumes the site of an unfinished journal without a second POST', async () => {
    // The first run died after the POST: the site exists, linked to nobody.
    const api = makeApi({ existing: site() })
    const { url, saved } = await ensure(api, { journal: { businessId: 7, productId: 40, done: false } })
    expect(url).toBe('https://sample-site-market.sites.example.test')
    expect(api.routes()).not.toContain(`POST ${BASE}`)
    expect(api.routes()).toContain(`GET ${BASE}/40`)
    expect(api.routes()).toContain(`PUT ${BASE}/40/status`)
    expect(saved.at(-1)).toEqual({ businessId: 7, productId: 40, done: true })
  })

  it('finishes a site that was linked but not activated before the crash', async () => {
    const api = makeApi({ pages: [[site({ business_id: 7 })]] })
    const { url } = await ensure(api, { journal: { businessId: 7, productId: 40, done: false } })
    expect(url).toBe('https://sample-site-market.sites.example.test')
    expect(api.routes()).toContain(`PUT ${BASE}/40/status`)
  })

  it('creates a new site when the journal one is gone, and does not recreate one that was finished', async () => {
    const gone = makeApi({ created: site({ id: 41 }) })
    await ensure(gone, { journal: { businessId: 7, productId: 40, done: false } })
    expect(gone.routes()).toContain(`POST ${BASE}`)
    const done = makeApi()
    expect((await ensure(done, { journal: { businessId: 7, productId: 40, done: true } })).url).toBeNull()
    expect(done.routes()).toEqual([`GET ${BASE}`])
  })

  it('ignores the journal of another business', async () => {
    const api = makeApi({ pages: [[site({ business_id: 7, product_status: 'active' })]] })
    await ensure(api, { journal: { businessId: 8, productId: 40, done: false } })
    expect(api.routes()).toEqual([`GET ${BASE}`, `GET ${BASE}/40/domain`])
  })

  it('adopts a draft left by a POST whose response was lost instead of creating another', async () => {
    const api = makeApi({ pages: [[site({ id: 12, name: 'Other place' }), site({ id: 13, business_id: 3 }), site()]] })
    const { url, saved } = await ensure(api, { journal: { businessId: 7, productId: null, creating: true, done: false } })
    expect(url).toBe('https://sample-site-market.sites.example.test')
    expect(api.routes()).not.toContain(`POST ${BASE}`)
    expect(api.routes()).toContain(`PUT ${BASE}/40`)
    expect(saved[0]).toEqual({ businessId: 7, productId: 40, done: false })
  })

  it('never adopts the owner own same-name draft without the creating marker: it creates a new site and leaves the draft alone', async () => {
    const api = makeApi({ pages: [[site({ id: 12 })]], created: site({ id: 41 }) })
    expect((await ensure(api)).url).toBe('https://sample-site-market.sites.example.test')
    expect(api.routes()).toContain(`POST ${BASE}`)
    expect(api.routes().some(route => route.includes('/12'))).toBe(false)
    expect(api.routes()).toContain(`PUT ${BASE}/41`)
  })

  it('still activates the site and returns its URL when the color cannot be set', async () => {
    const api = makeApi({ fail: route => route.endsWith('/publish') })
    const { url } = await ensure(api)
    expect(url).toBe('https://sample-site-market.sites.example.test')
    expect(api.routes()).toContain(`PUT ${BASE}/40/status`)
  })

  it('does not touch the theme without a valid color', async () => {
    for (const color of [undefined, null, '', 'red', '#FFF', '#C2410CFF', 'rgb(1,2,3)']) {
      const api = makeApi()
      expect((await ensure(api, { color })).url).toBe('https://sample-site-market.sites.example.test')
      expect(api.routes().some(route => route.includes('/themes'))).toBe(false)
    }
  })

  const logo = 'https://cdn.example.invalid/logo.png'
  const draftBody = api => api.calls.find(call => call.route.endsWith('/draft'))?.body

  it('puts the logo in the theme as images.logotype, with or without a color', async () => {
    const both = makeApi()
    await ensure(both, { logo })
    expect(both.calls.filter(call => call.route.endsWith('/draft')).map(call => call.body)).toEqual([{ values: { tokens: { color: { primary: '#C2410C' } } } }, { values: { images: { logotype: logo } } }])
    expect(both.routes().filter(route => route.endsWith('/publish'))).toHaveLength(1)
    const only = makeApi()
    await ensure(only, { logo, color: null })
    expect(draftBody(only)).toEqual({ values: { images: { logotype: logo } } })
    expect(only.routes()).toContain(`POST ${BASE}/40/themes/6/publish`)
  })

  it('ignores a logo that is not an https URL', async () => {
    for (const bad of [undefined, null, '', 'http://cdn.example.invalid/l.png', 'data:image/png;base64,AAAA', 'javascript:alert(1)', 'cdn.example.invalid/l.png', 'https://a.example/x y', `https://a.example/${'a'.repeat(3000)}`, 42]) {
      const api = makeApi()
      await ensure(api, { logo: bad, color: null })
      expect(api.routes().some(route => route.includes('/themes'))).toBe(false)
      const withColor = makeApi()
      await ensure(withColor, { logo: bad })
      expect(draftBody(withColor)).toEqual({ values: { tokens: { color: { primary: '#C2410C' } } } })
    }
  })

  it('does not touch the theme of a site the owner already has, even with a logo', async () => {
    const api = makeApi({ pages: [[site({ business_id: 7, product_status: 'active' })]] })
    await ensure(api, { logo })
    expect(api.routes()).toEqual([`GET ${BASE}`, `GET ${BASE}/40/domain`])
  })

  it('keeps and publishes the color when the logo PUT is rejected, and publishes nothing when both are', async () => {
    let drafts = 0
    const api = makeApi({ fail: route => route.endsWith('/draft') && ++drafts === 2 })
    const { url } = await ensure(api, { logo })
    expect(url).toBe('https://sample-site-market.sites.example.test')
    expect(api.calls.filter(call => call.route.endsWith('/draft')).map(call => call.body)).toEqual([{ values: { tokens: { color: { primary: '#C2410C' } } } }, { values: { images: { logotype: logo } } }])
    expect(api.routes().filter(route => route.endsWith('/publish'))).toHaveLength(1)
    const none = makeApi({ fail: route => route.endsWith('/draft') })
    await ensure(none, { logo })
    expect(none.routes().filter(route => route.endsWith('/publish'))).toHaveLength(0)
    expect(none.routes()).toContain(`PUT ${BASE}/40/status`)
  })

  it('still activates the site when the theme fails with a logo', async () => {
    const api = makeApi({ fail: route => route.endsWith('/draft') })
    const { url } = await ensure(api, { logo, color: null })
    expect(url).toBe('https://sample-site-market.sites.example.test')
    expect(api.routes()).toContain(`PUT ${BASE}/40/status`)
  })

  it('returns no URL for a site the owner left in draft or archived, without writing', async () => {
    for (const status of ['draft', 'archived']) {
      const api = makeApi({ pages: [[site({ business_id: 7, product_status: status })]] })
      expect((await ensure(api)).url).toBeNull()
      expect(api.routes()).toEqual([`GET ${BASE}`])
    }
  })

  it('finds the site on a later page and uses the lowest id when there are several', async () => {
    const filler = Array.from({ length: 50 }, (_, index) => site({ id: 100 + index, business_id: 99, product_status: 'active' }))
    const api = makeApi({ pages: [filler, [site({ id: 90, business_id: 7, product_status: 'active' }), site({ id: 60, business_id: 7, product_status: 'active' })]] })
    expect((await ensure(api)).url).toBe('https://sample-site-market.sites.example.test')
    expect(api.routes()).toEqual([`GET ${BASE}`, `GET ${BASE}`, `GET ${BASE}/60/domain`])
  })

  it('fails instead of creating from a partial list when more than 10 pages remain', async () => {
    const api = makeApi({ pages: Array.from({ length: 30 }, (_, index) => [site({ id: index + 1, business_id: 99 })]) })
    await expect(ensure(api)).rejects.toThrow('incomplete_builder_catalog')
    expect(api.routes()).toEqual(Array(10).fill(`GET ${BASE}`))
  })

  it('cuts the name to 100, the settings name to 50 and the description to 160', async () => {
    const api = makeApi()
    await ensure(api, { business: { id: 7, name: 'N'.repeat(130) }, description: 'D'.repeat(200) })
    const body = route => api.calls.find(call => call.route === route).body
    expect(body(`POST ${BASE}`).name).toBe('N'.repeat(100))
    expect(body(`PUT ${BASE}/40`)).toMatchObject({ name: 'N'.repeat(100), settings: { name: 'N'.repeat(50), description: 'D'.repeat(160) } })
  })

  it('sends no description when there is none', async () => {
    const api = makeApi()
    await ensure(api, { description: '' })
    expect(api.calls.find(call => call.route === `PUT ${BASE}/40`).body.settings).toEqual({ name: 'Sample Kitchen' })
  })

  it('fails (so nothing is linked) when the list or an activation fails', async () => {
    await expect(ensure(makeApi({ fail: route => route === `GET ${BASE}` }))).rejects.toThrow('request_failed')
    await expect(ensure(makeApi({ fail: route => route.endsWith('/status') }))).rejects.toThrow('request_failed')
  })
})

describe('findOnboardingWebsiteUrl', () => {
  const find = api => findOnboardingWebsiteUrl({ request: api.request, businessId: 7 })

  it('reads the link of the active site of the business and writes nothing', async () => {
    const api = makeApi({ pages: [[site({ id: 41 }), site({ business_id: 7, product_status: 'active' })]] })
    expect(await find(api)).toBe('https://sample-site-market.sites.example.test')
    expect(api.routes()).toEqual([`GET ${BASE}`, `GET ${BASE}/40/domain`])
  })

  it('is null, and still creates nothing, when the business has no site or it is not active', async () => {
    const none = makeApi({ pages: [[site({ business_id: 99, product_status: 'active' })]] })
    expect(await find(none)).toBeNull()
    expect(none.routes()).toEqual([`GET ${BASE}`])
    const draft = makeApi({ pages: [[site({ business_id: 7 })]] })
    expect(await find(draft)).toBeNull()
    expect(draft.routes()).toEqual([`GET ${BASE}`])
  })

  it('rejects when the list cannot be read', async () => {
    await expect(find(makeApi({ fail: route => route === `GET ${BASE}` }))).rejects.toThrow('request_failed')
  })
})
