import { describe, it, expect, vi } from 'vitest'
import { createOnboardingApi } from '../storeOnboardingApi'
import { createDraft, readDraft, validateForm } from '../storeOnboarding'
import { marketplaceStoreDraft } from '../onboardingMarketplace'
import { sanitizeOnboardingSession } from '../onboardingSession'
import { menuFromData } from '../onboardingSessionDraft'
import { createFixtureOnboardingSessionSource } from '../onboardingSessionFixtures'

const validDraft = () => {
  const d = createDraft('owner@example.com')
  Object.assign(d.form, { name: 'My restaurant', phone: '5551234567', address: 'Main street', location: { lat: 19, lng: -99 } })
  d.form.orderTypes = [1, 2]
  d.form.zone.name = 'Delivery'
  d.form.categories = [{ key: 'c1', name: 'Pizzas', products: [{ key: 'p1', name: 'Margarita', price: '149' }] }]
  return d
}
const fakeServer = (autoDefaults = false) => {
  const calls = []; const stores = []; const sites = []; const resources = new Map(); let id = 10; let failPath; let lostPath; let storePreviewFails = null
  const configs = [{ id: 1, key: 'order_types_allowed', value: '1|2|3|4|5' }, { id: 2, key: 'default_order_type', value: 'delivery' }]
  const paymethods = [{ id: 42, gateway: 'cash', enabled: true }, { id: 76, gateway: 'card_delivery', enabled: true }, { id: 100, gateway: 'stripe', enabled: true }]
  const fetcher = vi.fn(async (url, options = {}) => {
    const u = new URL(url); const path = u.pathname.replace('/api', ''); const method = options.method || 'GET'; const body = options.body && JSON.parse(options.body)
    calls.push({ path, method, body, url })
    if (path === failPath && method !== 'GET') { failPath = null; throw new Error('network') }
    let result
    if (method === 'GET') {
      if (path === '/business') {
        result = stores.filter(s => u.searchParams.get('mode') === 'dashboard' || s.enabled)
        const where = JSON.parse(u.searchParams.get('where') || '[]')
        for (const w of where) result = result.filter(s => s[w.attribute] === w.value)
      } else if (/^\/business\/\d+$/.test(path)) result = stores.find(s => s.id === Number(path.split('/')[2]) && (u.searchParams.get('mode') === 'dashboard' || s.enabled))
      else if (path === '/paymethods') result = paymethods
      else if (path === '/configs') result = configs
      else if (path === '/sites') result = sites
      else if (/\/(?:categories|products)\/\d+$/.test(path)) {
        result = resources.get(path.slice(0, path.lastIndexOf('/')))?.find(row => row.id === Number(path.split('/').at(-1)))
      } else result = resources.get(path) || []
    } else if (path === '/store_preview') {
      if (storePreviewFails === 'network') throw new Error('network')
      if (storePreviewFails) return { ok: false, status: storePreviewFails, json: async () => ({ error: true, result: ['store_preview failed'] }) }
      result = { private: body.private, token: 't', has_password: false }
    } else if (method === 'POST' && /^\/sites\/\d+\/themes\/\d+$/.test(path)) {
      result = resources.get(path.slice(0, path.lastIndexOf('/'))).find(theme => Number(theme.theme_id) === Number(path.split('/').at(-1)))
      result.values = JSON.parse(body.values)
    } else if (path === '/business') {
      result = { ...body, id: id++ }; stores.push(result)
      if (autoDefaults) {
        resources.set(`/business/${result.id}/deliveryzones`, [{ id: id++, name: 'Everywhere', type: 4, price: 0, minimum: 0, enabled: true, hidden: 'preserve' }])
        resources.set(`/business/${result.id}/paymethods`, [{ id: id++, paymethod_id: 42, enabled: true, allowed_order_types: null, hidden: 'preserve' }, { id: id++, paymethod_id: 100, enabled: true }])
      }
    } else if (/^\/business\/\d+$/.test(path)) { result = stores.find(s => s.id === Number(path.split('/')[2])); Object.assign(result, body) } else if (path.startsWith('/configs/')) { result = configs.find(c => c.id === Number(path.split('/')[2])); Object.assign(result, body) } else if ((method === 'PUT' || /\/(?:categories|products)\/\d+$/.test(path)) && /\/\d+$/.test(path)) {
      const base = path.slice(0, path.lastIndexOf('/'))
      result = resources.get(base)?.find(r => r.id === Number(path.split('/').at(-1)))
      Object.assign(result, body)
    } else { result = { ...body, id: id++ }; resources.set(path, [...(resources.get(path) || []), result]) }
    if (path === lostPath && method !== 'GET') { lostPath = null; throw new Error('response lost after server saved') }
    return { ok: true, status: 200, json: async () => ({ error: false, result }) }
  })
  return { fetcher, calls, stores, sites, resources, configs, failStorePreview: status => { storePreviewFails = status }, fail: p => { failPath = p }, lose: p => { lostPath = p } }
}

describe('store onboarding API publication', () => {
  const root = 'https://test.example/api'
  const logo = 'https://img.cdn4dd.com/logo.png'
  const food = 'https://tb-static.uber.com/food.png'
  const projectAsset = (project, digest = 'a', extension = 'png') => `https://cloud-assets.orderingplus.com/image/upload/${project}/${digest.repeat(64)}/1.${extension}`
  const storedLogo = projectAsset('demo')
  const storedFood = projectAsset('demo', 'b', 'jpg')
  const imageApi = (s, reply) => createOnboardingApi({
    root,
    token: 'dashboard-token',
    project: 'demo',
    projectImagesEnabled: true,
    menuImportApiUrl: 'https://menu-import.test',
    fetcher: async (url, options) => {
      if (new URL(url).host !== 'menu-import.test') return s.fetcher(url, options)
      return reply(url, options)
    }
  })
  const imagesResponse = (images, status = 200) => new Response(JSON.stringify({ images }), { status })
  const onboardingDraft = () => {
    const d = validDraft()
    Object.assign(d, { source: 'onboarding-a', sessionId: 'abcdefghijklmnop' })
    d.form.logo = logo
    d.form.categories[0].image = logo
    d.form.categories[0].products[0].images = food
    return d
  }

  it('checkpoints confirmed images by URL and waits before creating the store', async () => {
    const s = fakeServer()
    const d = onboardingDraft()
    const requestImages = vi.fn(async (_url, options) => {
      const { images } = JSON.parse(options.body)
      return imagesResponse(images.map(({ id, url }) => url === logo
        ? { id, status: 'stored', url: storedLogo }
        : requestImages.mock.calls.length === 1
          ? { id, status: 'pending', code: 'CORE_RATE_LIMITED', retryable: true }
          : { id, status: 'stored', url: storedFood }))
    })
    const api = imageApi(s, requestImages)
    let saved
    const save = draft => { saved = JSON.stringify(draft) }
    await expect(api.publish(d, 9, save)).rejects.toMatchObject({ message: 'menu_import_images_pending', imageProgress: { total: 2, stored: 1, pending: 1 } })
    expect(s.calls.filter(call => call.method !== 'GET')).toEqual([])
    const [path, options] = requestImages.mock.calls[0]
    expect(path).toBe('https://menu-import.test/api/import/onboarding/images')
    expect(options.headers.Authorization).toBe('Bearer dashboard-token')
    expect(JSON.parse(options.body)).toEqual({
      project: 'demo',
      orderingApiBaseUrl: root,
      images: [
        { id: expect.any(String), source: 'doordash', url: logo },
        { id: expect.any(String), source: 'ubereats', url: food }
      ]
    })

    const restored = readDraft({ getItem: () => saved }, 'draft')
    await api.publish(restored, 9, save)
    expect(JSON.parse(requestImages.mock.calls[1][1].body).images).toEqual([{ id: expect.any(String), source: 'ubereats', url: food }])
    expect(s.stores[0]).toMatchObject({ logo: storedLogo, enabled: true })
    expect(s.calls.find(c => c.method === 'POST' && c.path.endsWith('/categories')).body.image).toBe(storedLogo)
    expect(s.calls.find(c => c.method === 'POST' && c.path.endsWith('/products')).body.images).toBe(storedFood)
  })

  it('keeps a manual logo and prevents late menu writes while the storage service is paused', async () => {
    const s = fakeServer()
    const d = onboardingDraft()
    const reply = vi.fn(async () => imagesResponse([], 503))
    d.form.logo = 'https://img.cdn4dd.com/manually-chosen.png'
    d.imageOrigins = { logo: { url: logo, source: 'doordash' } }
    const api = imageApi(s, reply)
    const journal = { categories: {}, products: {} }
    await expect(api.applyMenu({ businessId: 123, categories: d.form.categories, journal })).rejects.toThrow('menu_import_images_pending')
    expect(s.calls).toEqual([])
    reply.mockImplementation(async (_url, options) => imagesResponse(JSON.parse(options.body).images.map(({ id, url }) => ({
      id, status: 'stored', url: url === logo ? storedLogo : storedFood
    }))))
    await api.publish(d, 9, () => {})
    expect(s.stores[0].logo).toBe('https://img.cdn4dd.com/manually-chosen.png')
    expect(reply.mock.calls.flatMap(([, options]) => JSON.parse(options.body).images.map(({ url }) => url))).not.toContain(d.form.logo)
  })

  it('keeps a manual HTTPS logo in the draft if Core refuses it during gated publication', async () => {
    const s = fakeServer()
    const d = onboardingDraft()
    const manual = 'https://example.test/owner-logo.png'
    d.form.logo = manual
    d.imageOrigins = { logo: { url: logo, source: 'doordash' } }
    const logoWrites = []
    const api = createOnboardingApi({
      root,
      token: 'dashboard-token',
      project: 'demo',
      projectImagesEnabled: true,
      menuImportApiUrl: 'https://menu-import.test',
      fetcher: async (url, options) => {
        const parsed = new URL(url)
        if (parsed.host === 'menu-import.test') {
          return imagesResponse(JSON.parse(options.body).images.map(({ id }) => ({ id, status: 'stored', url: storedFood })))
        }
        if (parsed.pathname === '/api/business' && options.method === 'POST') {
          const payload = JSON.parse(options.body)
          logoWrites.push(payload.logo)
          if (payload.logo === manual) return new Response(JSON.stringify({ error: true, result: ['Logo was rejected'] }), { status: 400 })
        }
        return s.fetcher(url, options)
      }
    })
    await expect(api.publish(d, 9, () => {})).rejects.toMatchObject({ status: 400 })
    expect(logoWrites).toEqual([manual])
    expect(s.stores).toEqual([])
  })

  it.each([
    projectAsset('other'),
    projectAsset('demo', 'A'),
    projectAsset('demo', 'a', 'jpeg'),
    storedLogo + '?transform=1',
    storedLogo + '#original',
    storedLogo.replace('.com/', '.com:443/'),
    storedLogo.replace('https://', 'https://owner@'),
    storedLogo.replace('cloud-assets.orderingplus.com', 'assets.example.test')
  ])('rejects an unconfirmed project asset URL %s', async invalidUrl => {
    const s = fakeServer()
    const d = onboardingDraft()
    const reply = async (_url, options) => imagesResponse(JSON.parse(options.body).images.map(({ id }) => ({ id, status: 'stored', url: invalidUrl })))
    await expect(imageApi(s, reply).publish(d, 9, () => {})).rejects.toMatchObject({ imageProgress: { total: 2, stored: 0, pending: 2 } })
    expect(s.calls.filter(call => call.method !== 'GET')).toEqual([])
  })

  it('ignores a checkpoint URL from another project and requests it again', async () => {
    const s = fakeServer()
    const d = onboardingDraft()
    d.journal.images = { [logo]: projectAsset('other'), [food]: storedFood }
    const reply = vi.fn(async (_url, options) => imagesResponse(JSON.parse(options.body).images.map(({ id }) => ({ id, status: 'stored', url: storedLogo }))))
    await imageApi(s, reply).publish(d, 9, () => {})
    expect(reply).toHaveBeenCalledTimes(1)
    expect(JSON.parse(reply.mock.calls[0][1].body).images).toEqual([{ id: expect.any(String), source: 'doordash', url: logo }])
    expect(s.stores[0].logo).toBe(storedLogo)
  })

  it.each(['https://images.example.test/image.png', food])('keeps an explicit DoorDash photo pending when the host is wrong: %s', async url => {
    const s = fakeServer()
    const d = onboardingDraft()
    d.form.logo = url
    d.imageOrigins = { logo: { url, source: 'doordash' } }
    const reply = async (_url, options) => imagesResponse(JSON.parse(options.body).images.map(({ id }) => ({ id, status: 'stored', url: storedLogo })))
    await expect(imageApi(s, reply).publish(d, 9, () => {})).rejects.toMatchObject({ message: 'menu_import_images_pending' })
    expect(s.calls.filter(call => call.method !== 'GET')).toEqual([])
  })

  it('keeps a late marketplace menu untouched if a photo host disagrees with its provider', async () => {
    const s = fakeServer()
    const d = onboardingDraft()
    d.form.categories[0].image = 'https://images.example.test/category.png'
    const reply = async (_url, options) => imagesResponse(JSON.parse(options.body).images.map(({ id }) => ({ id, status: 'stored', url: storedFood })))
    const journal = { categories: {}, products: {} }
    await expect(imageApi(s, reply).applyMenu({ businessId: 123, categories: d.form.categories, provider: 'ubereats', journal }))
      .rejects.toMatchObject({ imageProgress: { total: 2, stored: 1, pending: 1 } })
    expect(s.calls).toEqual([])
  })

  it('upgrades owned images before activating a draft interrupted on the legacy path', async () => {
    const s = fakeServer()
    const d = onboardingDraft()
    const legacy = createOnboardingApi({ root, token: 'test', fetcher: s.fetcher, projectImagesEnabled: false })
    s.fail('/store_preview')
    await expect(legacy.publish(d, 9, () => {})).rejects.toThrow()
    const productPath = `/business/10/categories/${d.journal.categories.c1}/products`
    const manual = 'https://example.test/owner-image.png'
    s.resources.get(productPath)[0].images = manual
    const reply = async (_url, options) => imagesResponse(JSON.parse(options.body).images.map(({ id, url }) => ({
      id, status: 'stored', url: url === logo ? storedLogo : storedFood
    })))
    await imageApi(s, reply).publish(d, 9, () => {})
    expect(s.stores[0]).toMatchObject({ logo: storedLogo, enabled: true })
    expect(s.resources.get('/business/10/categories')[0].image).toBe(storedLogo)
    expect(s.resources.get(productPath)[0].images).toBe(manual)
  })

  it('batches up to ten URLs and leaves URLs from other origins as they were', async () => {
    const s = fakeServer()
    const d = onboardingDraft()
    d.form.logo = 'https://img.cdn4dd.com.example.test/logo.png'
    d.form.categories[0].products.push(...Array.from({ length: 10 }, (_, index) => ({
      key: `item-${index}`, name: `Item ${index}`, price: '3', images: `https://tb-static.uber.com/${index}.png`
    })))
    const reply = vi.fn(async (_url, options) => imagesResponse(JSON.parse(options.body).images.map(({ id }) => ({ id, status: 'stored', url: storedFood }))))
    await imageApi(s, reply).publish(d, 9, () => {})
    expect(reply.mock.calls.map(([, options]) => JSON.parse(options.body).images.length)).toEqual([10, 2])
    expect(s.stores[0].logo).toBe(d.form.logo)
  })

  it('publishes native category and product images and descriptions, including a lost-response retry', async () => {
    const s = fakeServer(); const d = validDraft()
    const image = 'data:image/png;base64,aW1hZ2U='
    Object.assign(d.form.categories[0], { image, header: image, description: 'Fresh food' })
    Object.assign(d.form.categories[0].products[0], { images: image, description: 'Tomato and cheese' })
    const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher })
    s.lose('/business/10/categories')
    await expect(api.publish(d, 9, () => {})).rejects.toThrow()
    await api.publish(d, 9, () => {})
    const category = s.calls.filter(c => c.method === 'POST' && c.path.endsWith('/categories'))
    expect(category).toHaveLength(1)
    expect(category[0].body).toMatchObject({ image, header: image, description: 'Fresh food' })
    expect(s.calls.find(c => c.method === 'POST' && c.path.endsWith('/products')).body).toMatchObject({ images: image, description: 'Tomato and cheese', price: 149 })
    expect(s.stores[0].enabled).toBe(true)
  })

  it('reconciles missing checkpointed menu resources before resuming activation', async () => {
    for (const deleted of ['product', 'category']) {
      const s = fakeServer(); const d = validDraft(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher })
      s.fail('/configs/1')
      await expect(api.publish(d, 9, () => {})).rejects.toThrow()
      expect(s.stores[0].enabled).toBe(false)
      const categoryPath = '/business/10/categories'
      const productPath = `${categoryPath}/${d.journal.categories.c1}/products`
      s.resources.set(deleted === 'category' ? categoryPath : productPath, [])
      if (deleted === 'category') s.resources.delete(productPath)
      await api.publish(d, 9, () => {})
      expect(s.resources.get(categoryPath)).toHaveLength(1)
      expect(s.resources.get(`${categoryPath}/${d.journal.categories.c1}/products`)).toHaveLength(1)
      expect(s.stores[0].enabled).toBe(true)
      expect(s.stores).toHaveLength(1)
    }
  })
  it('reconciles API-created Everywhere and payment defaults with the exact selected options', async () => {
    const s = fakeServer(true); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft()
    d.form.zone = { type: 1, name: 'Nearby', minimum: '0', price: '3', data: { center: { lat: 19, lng: -99 }, radio: 3 } }
    d.form.payments = ['card_delivery']
    await api.publish(d, 9, () => {})
    const zones = s.resources.get('/business/10/deliveryzones').filter(z => z.enabled)
    expect(zones).toHaveLength(1)
    expect(zones[0]).toMatchObject({ type: 1, name: 'Nearby', minimum: 0, price: 3, hidden: 'preserve' })
    const payments = s.resources.get('/business/10/paymethods').filter(p => p.enabled)
    expect(payments).toHaveLength(1)
    expect(payments[0]).toMatchObject({ paymethod_id: 76, sandbox: false, allowed_order_types: '[1,2]' })
  })
  it('disables API defaults for pickup-only and preserves hidden values on selected default cash', async () => {
    const s = fakeServer(true); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft()
    d.form.orderTypes = [2]
    await api.publish(d, 9, () => {})
    expect(s.resources.get('/business/10/deliveryzones').some(z => z.enabled)).toBe(false)
    expect(s.resources.get('/business/10/paymethods').find(p => p.paymethod_id === 42)).toMatchObject({ enabled: true, sandbox: false, allowed_order_types: '[2]', hidden: 'preserve' })
    expect(s.calls.filter(c => c.method !== 'GET').at(-1).body).toEqual({ enabled: true })
  })
  it('saves the cash paymethod with pickup (2) besides the owner order types, and leaves card_delivery as chosen', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft()
    d.form.orderTypes = [3, 1]; d.form.payments = ['cash', 'card_delivery']
    await api.publish(d, 9, () => {})
    const bodies = s.calls.filter(c => c.method !== 'GET' && c.path.endsWith('/paymethods')).map(c => c.body)
    expect(bodies.find(b => b.paymethod_id === 42).allowed_order_types).toBe('[1,2,3]')
    expect(bodies.find(b => b.paymethod_id === 76).allowed_order_types).toBe('[3,1]')
    expect(s.configs[0].value).toBe('1|3')
  })
  it('uses the API underscore slug format for the store, categories and products', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher })
    await api.publish(validDraft(), 9, () => {})
    for (const call of s.calls.filter(c => c.body?.slug)) expect(call.body.slug).toMatch(/^[a-z0-9_]+$/)
  })
  it('accepts virtual config IDs and requires numeric IDs only for saved resources', async () => {
    const fetcher = async url => ({ ok: true, status: 200, json: async () => ({ error: false, result: new URL(url).pathname.endsWith('/configs') ? [{ id: 'plan_pro', key: 'plan_pro', value: 'false' }] : [{ id: 1, gateway: 'cash', enabled: true }] }) })
    const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher })
    expect((await api.bootstrap()).configs.plan_pro.value).toBe('false')
  })
  it('discovers stores without an enabled filter and treats inactive stores as existing', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher })
    expect(await api.discover(null)).toBe(true)
    s.stores.push({ id: 1, enabled: false })
    expect(await api.discover(null)).toBe(false)
    expect(s.calls[0].url).not.toContain('enabled')
  })
  it('does not confuse an API/HTTP/malformed response with zero stores', async () => {
    for (const response of [{ ok: false, status: 500, json: async () => ({}) }, { ok: true, json: async () => ({ error: true, result: [] }) }, { ok: true, json: async () => ({ error: false, result: null }) }]) {
      const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: async () => response })
      await expect(api.discover(null)).rejects.toThrow()
    }
  })
  it('keeps the status, error codes and messages of an API refusal on the thrown error', async () => {
    const refuse = (status, content) => createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: async () => ({ ok: false, status, json: async () => content }) })
    const error = await refuse(400, { error: true, result: ['Cash is not enabled.'], error_codes: ['orders.test.cash_not_enabled'] }).request('/orders/test', { method: 'POST', body: {} }).catch(e => e)
    expect(error).toMatchObject({ message: 'request_failed', rejected: true, status: 400, codes: ['orders.test.cash_not_enabled'], messages: ['Cash is not enabled.'] })
    const odd = await refuse(502, { error: true, result: 'down', error_codes: [1] }).request('/x').catch(e => e)
    expect(odd).toMatchObject({ rejected: false, status: 502, codes: [], messages: [] })
  })
  it('makes the store private before activating it', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher })
    await api.publish(validDraft(), 9, () => {})
    const writes = s.calls.filter(c => c.method !== 'GET')
    const privateAt = writes.findIndex(c => c.path === '/store_preview')
    expect(writes[privateAt]).toMatchObject({ method: 'PUT', body: { private: true } })
    expect(writes.filter(c => c.path === '/store_preview')).toHaveLength(1)
    expect(privateAt).toBe(writes.findIndex(c => c.path === '/business/10' && c.body.enabled === true) - 1)
  })
  it('goes live anyway, and says so in the console, when store_preview does not exist yet (404)', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const s = fakeServer(); s.failStorePreview(404); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft()
    await api.publish(d, 9, () => {})
    expect(s.stores[0].enabled).toBe(true)
    expect(d.journal.published).toBe(true)
    expect(error).toHaveBeenCalledWith('store_preview not available, publishing without it', expect.any(Error))
    error.mockRestore()
  })
  it.each([[500], [503], ['network']])('does not activate the store when store_preview fails (%s), and the retry makes it private first', async failure => {
    const s = fakeServer(); s.failStorePreview(failure); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft()
    await expect(api.publish(d, 9, () => {})).rejects.toThrow()
    expect(s.calls.some(c => c.method === 'POST' && c.path === '/business/10' && c.body.enabled === true)).toBe(false)
    expect(s.stores[0].enabled).toBe(false)
    expect(d.journal.published).toBeFalsy()
    s.failStorePreview(null)
    await api.publish(d, 9, () => {})
    expect(s.stores[0].enabled).toBe(true)
    expect(d.journal.published).toBe(true)
  })
  it('creates all resources before activating and resolves payments by gateway', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft(); d.form.payments = ['card_delivery']
    await api.publish(d, 9, () => {})
    const writes = s.calls.filter(c => c.method !== 'GET')
    expect(writes[0].body.enabled).toBe(false)
    expect(writes.at(-1)).toMatchObject({ path: '/business/10', body: { enabled: true } })
    expect(writes.find(c => c.path.endsWith('/paymethods')).body).toMatchObject({ paymethod_id: 76, allowed_order_types: '[1,2]' })
    expect(writes.find(c => c.path.endsWith('/deliveryzones')).body).toMatchObject({ type: 4, price: 0, minimum: 0 })
    expect(writes.find(c => c.path === '/configs/1').body.value).toBe('1|2')
    expect(d.journal.published).toBe(true)
  })
  it('recovers a lost creation response and interrupted product write without duplicate stores/categories', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft(); s.lose('/business')
    await expect(api.publish(d, 9, () => {})).rejects.toThrow()
    expect(s.stores).toHaveLength(1)
    s.lose('/business/10/categories/13/products')

    await expect(api.publish(d, 9, () => {})).rejects.toThrow()
    await api.publish(d, 9, () => {})
    expect(s.stores).toHaveLength(1)
    expect(s.calls.filter(c => c.path === '/business' && c.method === 'POST')).toHaveLength(1)
    expect(s.calls.filter(c => c.path === '/business/10/categories' && c.method === 'POST')).toHaveLength(1)
  })
  it('keeps a partially written store disabled and resumes without adding its payment twice', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft()
    s.fail('/business/10/categories')
    await expect(api.publish(d, 9, () => {})).rejects.toThrow()
    expect(s.stores[0].enabled).toBe(false)
    expect(await api.discover(d)).toBe(true)
    await api.publish(d, 9, () => {})
    expect(s.calls.filter(c => c.path === '/business/10/paymethods' && c.method === 'POST')).toHaveLength(1)
    expect(s.stores[0].enabled).toBe(true)
  })
  it('omits the delivery zone for pickup-only and rejects unavailable offline payment methods', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft(); d.form.orderTypes = [2]
    await api.publish(d, 9, () => {})
    expect(s.calls.some(c => c.path.endsWith('/deliveryzones') && c.method !== 'GET')).toBe(false)
    const bad = validDraft(); bad.form.payments = ['stripe']
    await expect(api.publish(bad, 9, () => {})).rejects.toThrow()
  })
  // api-core HEAD-checks image URLs: this server refuses every POST /business that carries a logo or a header (the CDN refused it).
  const refusingImages = (server, status = 400) => async (url, options = {}) => {
    const body = options.body && JSON.parse(options.body)
    if (new URL(url).pathname === '/api/business' && options.method === 'POST' && (body.logo || body.header)) {
      server.calls.push({ path: '/business', method: 'POST', body, url, refused: true })
      return { ok: false, status, json: async () => ({ error: true, result: ['Invalid image.'] }) }
    }
    return server.fetcher(url, options)
  }
  const posts = server => server.calls.filter(c => c.path === '/business' && c.method === 'POST')
  it('retries the store once without the remote logo and cover when api-core refuses them, and creates it', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: refusingImages(s) }); const d = validDraft()
    Object.assign(d.form, { logo: 'https://cdn.example.invalid/logo.png', header: 'https://cdn.example.invalid/cover.jpg' })
    await api.publish(d, 9, () => {})
    expect(posts(s).map(c => [Boolean(c.body.logo), Boolean(c.body.header), Boolean(c.refused)])).toEqual([[true, true, true], [false, false, false]])
    expect(s.stores).toHaveLength(1)
    expect(s.stores[0]).not.toHaveProperty('logo')
    expect(s.stores[0]).not.toHaveProperty('header')
    expect(d.journal.published).toBe(true)
  })
  it('keeps the logo the owner uploaded: a refusal is not retried without it', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: refusingImages(s) }); const d = validDraft()
    d.form.logo = 'data:image/png;base64,aW1hZ2U='
    await expect(api.publish(d, 9, () => {})).rejects.toMatchObject({ rejected: true })
    expect(posts(s)).toHaveLength(1)
    expect(s.stores).toHaveLength(0)
    expect(d.journal.started).toBe(false)
  })
  it('retries without the remote cover only, keeps an uploaded logo, and gives up after the second refusal', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: refusingImages(s) }); const d = validDraft()
    Object.assign(d.form, { logo: 'data:image/png;base64,aW1hZ2U=', header: 'https://cdn.example.invalid/cover.jpg' })
    await expect(api.publish(d, 9, () => {})).rejects.toMatchObject({ rejected: true })
    expect(posts(s).map(c => [Boolean(c.body.logo), Boolean(c.body.header)])).toEqual([[true, true], [true, false]])
    expect(s.stores).toHaveLength(0)
    expect(d.journal.started).toBe(false)
  })
  it('does not retry a refusal without images, a server error, or a refusal that is not about them', async () => {
    const refuseAll = status => { const s = fakeServer(); return { s, fetcher: async (url, options = {}) => new URL(url).pathname === '/api/business' && options.method === 'POST' ? (s.calls.push({ path: '/business', method: 'POST', body: JSON.parse(options.body), url }), { ok: false, status, json: async () => ({ error: true, result: ['No.'] }) }) : s.fetcher(url, options) } }
    const plain = refuseAll(400)
    await expect(createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: plain.fetcher }).publish(validDraft(), 9, () => {})).rejects.toMatchObject({ rejected: true })
    expect(posts(plain.s)).toHaveLength(1)
    const down = refuseAll(500); const d = validDraft(); d.form.logo = 'https://cdn.example.invalid/logo.png'
    await expect(createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: down.fetcher }).publish(d, 9, () => {})).rejects.toBeTruthy()
    expect(posts(down.s)).toHaveLength(1)
  })
  it('refuses to create another store when one was added outside this browser during setup', async () => {
    const s = fakeServer(); s.stores.push({ id: 1, enabled: true, slug: 'existing' })
    const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher })
    await expect(api.publish(validDraft(), 9, () => {})).rejects.toThrow()
    expect(s.calls.filter(c => c.method !== 'GET')).toHaveLength(0)
  })
})

it('resets a recorded store only after confirming its deletion and retains normal projects with another store', async () => {
  const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const draft = validDraft()
  await api.publish(draft, 9, () => {})
  expect(await api.discover(draft)).toBe(true)
  s.stores.length = 0
  expect(await api.discover(draft)).toBe('reset-required')
  s.stores.push({ id: 99, enabled: true })
  expect(await api.discover(draft)).toBe('reset-ready')
})

it('recovers an HTTP 500 error envelope after the store was committed', async () => {
  const s = fakeServer(); const d = validDraft()
  let lost = false
  const fetcher = async (url, options) => {
    const response = await s.fetcher(url, options)
    if (new URL(url).pathname === '/api/business' && options.method === 'POST' && !lost) {
      lost = true
      return { ok: false, status: 500, json: async () => ({ error: true, result: null }) }
    }
    return response
  }
  const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher })
  await expect(api.publish(d, 9, () => {})).rejects.toThrow()
  expect(s.stores).toHaveLength(1)
  expect(s.stores[0].enabled).toBe(false)
  await api.publish(d, 9, () => {})
  expect(s.stores).toHaveLength(1)
  expect(s.stores[0].enabled).toBe(true)
})
it('refuses duplicate malformed menu identity keys before creating the store', async () => {
  const s = fakeServer(); const d = validDraft()
  d.form.categories[0].products.push({ ...d.form.categories[0].products[0], price: '22' })
  const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher })
  await expect(api.publish(d, 9, () => {})).rejects.toThrow('invalid_form')
  expect(s.stores).toHaveLength(0)
})

it('retains recovery ownership when a recovery read fails with expired authorization', async () => {
  const s = fakeServer(); const d = validDraft(); s.lose('/business')
  const root = 'https://test.example/api'
  await expect(createOnboardingApi({ root, token: 'test', fetcher: s.fetcher }).publish(d, 9, () => {})).rejects.toThrow()
  expect(d.journal.started).toBe(true); expect(s.stores).toHaveLength(1)
  const fetcher = async (url, options) => new URL(url).pathname === '/api/business' && new URL(url).searchParams.has('where') ? { ok: false, status: 403, json: async () => ({ error: true, result: null }) } : s.fetcher(url, options)
  await expect(createOnboardingApi({ root, token: 'expired', fetcher }).publish(d, 9, () => {})).rejects.toThrow()
  expect(d.journal.started).toBe(true)
  await createOnboardingApi({ root, token: 'renewed', fetcher: s.fetcher }).publish(d, 9, () => {})
  expect(s.stores).toHaveLength(1); expect(s.stores[0].enabled).toBe(true)
})

it.each(['MX', 'PA'])('fills empty %s regional rows but preserves customized settings in the exact outbound payload', async country => {
  const s = fakeServer()
  s.configs.push({ id: 31, key: 'country_autocomplete', value: country }, { id: 32, key: 'stripe_currency', value: 'USD' }, { id: 33, key: 'format_number_currency', value: 'US$' }, { id: 34, key: 'distance_unit', value: '' }, { id: 35, key: 'default_country_code', value: '' })
  const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher })
  await api.publish(validDraft(), 9, () => {})
  const writes = s.calls.filter(c => c.method !== 'GET' && /^\/configs\/3/.test(c.path))
  expect(writes).toEqual([expect.objectContaining({ path: '/configs/35', body: { value: country } }), expect.objectContaining({ path: '/configs/34', body: { value: 'km' } })])
  expect(s.configs.find(c => c.id === 32).value).toBe('USD')
  expect(s.configs.find(c => c.id === 33).value).toBe('US$')
})

const websiteServer = () => {
  const server = fakeServer()
  server.sites.push({ id: 100, type: 'franchiseweb', code: 'website' })
  server.resources.set('/sites/100/themes', [{ id: 999, theme_id: 200, site_id: 100, values: { general: { components: { fonts: { primary: { name: 'Keep' } } } }, my_products: { components: { theme_settings: { components: { style: { primary_btn_color: '#112233', background_page: '#eeeeee' }, values: { footer_content: 'Keep footer' } } } } } } }])
  return server
}
it('loads the existing website color and publishes the chosen color with the native theme route and payload', async () => {
  const server = websiteServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher, websiteProduct: 'web_franchises_x' })
  expect(await api.getWebsiteAppearance()).toMatchObject({ siteId: 100, themeId: 200, color: '#112233' })
  const draft = validDraft(); draft.form.websiteColor = '#abcdef'; draft.form.websiteAppearanceTarget = { siteId: 100, themeId: 200 }
  await api.publish(draft, 9, () => {})
  const call = server.calls.find(call => call.path === '/sites/100/themes/200' && call.method === 'POST')
  expect(call).toBeTruthy()
  const values = JSON.parse(call.body.values)
  expect(values.my_products.components.theme_settings.components.style).toEqual({ primary_btn_color: '#abcdef', background_page: '#eeeeee' })
  expect(values.my_products.components.theme_settings.components.values.footer_content).toBe('Keep footer')
  expect(values.general.components.fonts.primary.name).toBe('Keep')
  expect(server.calls.indexOf(call)).toBeLessThan(server.calls.findIndex(entry => entry.method === 'POST' && entry.path === '/business/10' && entry.body.enabled === true))
})
it('does not write website colors for old drafts or when the selected color is already persisted', async () => {
  for (const color of [undefined, '#112233']) {
    const server = websiteServer(); const draft = validDraft()
    if (color) { draft.form.websiteColor = color; draft.form.websiteAppearanceTarget = { siteId: 100, themeId: 200 } } else delete draft.form.websiteColor
    await createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher, websiteProduct: 'web_franchises_x' }).publish(draft, 9, () => {})
    expect(server.calls.filter(call => call.path.startsWith('/sites') && call.method !== 'GET')).toHaveLength(0)
  }
})
it('keeps the store disabled after an uncertain color write and recovers without repeating the write', async () => {
  const server = websiteServer(); const draft = validDraft(); draft.form.websiteColor = '#abcdef'; draft.form.websiteAppearanceTarget = { siteId: 100, themeId: 200 }
  const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher, websiteProduct: 'web_franchises_x' })
  server.lose('/sites/100/themes/200')
  await expect(api.publish(draft, 9, () => {})).rejects.toThrow()
  expect(server.stores[0].enabled).toBe(false)
  await api.publish(draft, 9, () => {})
  expect(server.calls.filter(call => call.path === '/sites/100/themes/200' && call.method === 'POST')).toHaveLength(1)
  expect(server.stores).toHaveLength(1)
  expect(server.stores[0].enabled).toBe(true)
})
it('refuses an unavailable chosen theme before creating a store or changing website settings', async () => {
  const server = websiteServer(); const draft = validDraft(); draft.form.websiteColor = '#abcdef'; draft.form.websiteAppearanceTarget = { siteId: 100, themeId: 300 }
  await expect(createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher, websiteProduct: 'web_franchises_x' }).publish(draft, 9, () => {})).rejects.toThrow()
  expect(server.stores).toHaveLength(0)
  expect(server.calls.some(call => call.method !== 'GET')).toBe(false)
})

it('does not activate the store if the website color write reports success but is not persisted', async () => {
  const server = websiteServer(); const draft = validDraft(); draft.form.websiteColor = '#abcdef'; draft.form.websiteAppearanceTarget = { siteId: 100, themeId: 200 }
  const fetcher = async (url, options) => {
    const previous = structuredClone(server.resources.get('/sites/100/themes')[0].values)
    const response = await server.fetcher(url, options)
    if (new URL(url).pathname === '/api/sites/100/themes/200' && options.method === 'POST') server.resources.get('/sites/100/themes')[0].values = previous
    return response
  }
  await expect(createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher, websiteProduct: 'web_franchises_x' }).publish(draft, 9, () => {})).rejects.toThrow('website_color_unconfirmed')
  expect(server.stores[0].enabled).toBe(false)
  expect(draft.journal.published).toBe(false)
})

it('does not infer a unique website from a partial catalog or choose among multiple franchises', async () => {
  const server = websiteServer()
  server.sites.push({ id: 101, type: 'franchiseweb' })
  await expect(createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher, websiteProduct: 'web_franchises_x' }).getWebsiteAppearance()).rejects.toThrow('ambiguous_website')
  const fetcher = async () => ({ ok: true, status: 200, json: async () => ({ error: false, result: [{ id: 100, type: 'franchiseweb' }], pagination: { current_page: 1, total_pages: 2, total: 101 } }) })
  await expect(createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher, websiteProduct: 'web_franchises_x' }).getWebsiteAppearance()).rejects.toThrow('incomplete_website_catalog')
})

it.each([
  { current_page: 1, total_pages: 'bogus', total: 'bogus' },
  { current_page: 1, total_pages: 0, total: 0 },
  { current_page: 1, total_pages: 1, total: 0 },
  { current_page: 1, total_pages: 1.5, total: 1 }
])('rejects invalid declared website pagination: %s', async pagination => {
  const server = websiteServer()
  const fetcher = async (url, options) => {
    const response = await server.fetcher(url, options)
    const content = await response.json()
    return { ...response, json: async () => ({ ...content, ...(new URL(url).pathname === '/api/sites' && { pagination }) }) }
  }
  await expect(createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher, websiteProduct: 'web_franchises_x' }).getWebsiteAppearance()).rejects.toThrow()
})

it('does not preview marketplace while the installed franchise site is missing', async () => {
  const server = websiteServer()
  server.sites.splice(0, 1, { id: 100, code: 'website', url: 'https://tenant.orderingplus.com' })
  const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher, websiteProduct: 'web_franchises_x' })
  await expect(api.getWebsiteAppearance()).rejects.toThrow('ambiguous_website')
  expect(server.calls.some(call => call.method !== 'GET')).toBe(false)
})
it('previews the installed canonical franchise host even when its site row has no URL', async () => {
  const server = websiteServer()
  server.sites.push({ id: 101, code: 'web_marketplace_26', url: 'https://tenant.orderingplus.com' })
  const api = createOnboardingApi({ root: 'https://api.orderingplus.com/v400/en/tenant', token: 'test', fetcher: async (url, options) => server.fetcher('https://test.example/api' + new URL(url).pathname.replace('/v400/en/tenant', '') + new URL(url).search, options), websiteProduct: 'web_franchises_x' })
  expect(await api.getWebsiteAppearance()).toMatchObject({ siteId: 100, themeId: 200, preview: { url: 'https://tenant.franchises.orderingplus.com', code: 'web_franchises_x' } })
})

it('rejects a stale marketplace color target before any publication write', async () => {
  const server = websiteServer(); server.sites.push({ id: 101, code: 'website' })
  const draft = validDraft(); draft.form.websiteColor = '#abcdef'; draft.form.websiteAppearanceTarget = { siteId: 101, themeId: 200 }
  const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher, websiteProduct: 'web_franchises_x' })
  await expect(api.publish(draft, 9, () => {})).rejects.toThrow('website_target_changed')
  expect(server.calls.some(call => call.method !== 'GET')).toBe(false)
})

it('applies complete catalog validation to the final website link lookup too', async () => {
  const fetcher = async () => ({ ok: true, status: 200, json: async () => ({ error: false, result: [{ id: 100, type: 'franchiseweb' }], pagination: { current_page: 1, total_pages: 2, total: 101 } }) })
  await expect(createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher }).getWebsiteSites()).rejects.toThrow('incomplete_website_catalog')
})

it('preserves the installed franchise theme and sends its exact chosen-color payload beside an unrelated marketplace', async () => {
  const server = websiteServer(); server.sites.push({ id: 101, code: 'web_marketplace_26', url: 'https://market.example' })
  const draft = validDraft(); draft.form.websiteColor = '#abcdef'; draft.form.websiteAppearanceTarget = { siteId: 100, themeId: 200 }
  await createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher, websiteProduct: 'web_franchises_x' }).publish(draft, 9, () => {})
  const writes = server.calls.filter(call => call.path.startsWith('/sites') && call.method !== 'GET')
  expect(writes).toHaveLength(1)
  expect(writes[0].path).toBe('/sites/100/themes/200')
  const values = JSON.parse(writes[0].body.values)
  expect(values.general.components.fonts.primary.name).toBe('Keep')
  expect(values.my_products.components.theme_settings.components.style).toEqual({ primary_btn_color: '#abcdef', background_page: '#eeeeee' })
  expect(values.my_products.components.theme_settings.components.values.footer_content).toBe('Keep footer')
  expect(draft.journal.published).toBe(true)
})

it('uses canonical Delivery priority after deselecting and reselecting it behind Pickup', async () => {
  const server = fakeServer()
  const draft = validDraft(); draft.form.orderTypes = [2, 1]
  const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher })
  await api.publish(draft, 1, vi.fn())
  expect(server.calls.filter(c => c.path === '/configs/2' && c.method !== 'GET')).toEqual([])
})

it('waits for the durable journal checkpoint before creating a business', async () => {
  const server = fakeServer(); const draft = validDraft()
  let release
  const checkpoint = vi.fn().mockImplementationOnce(() => new Promise(resolve => { release = resolve }))
  const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher })
  const job = api.publish(draft, 1, checkpoint)
  try {
    await vi.waitFor(() => expect(checkpoint).toHaveBeenCalled())
    expect(server.calls.some(c => c.path === '/business' && c.method === 'POST')).toBe(false)
  } finally { release(); await job }
})

it('refuses unresolved browser image references before performing any backend mutation', async () => {
  const server = fakeServer(); const draft = validDraft(); draft.form.logo = `ordering-media:${crypto.randomUUID()}`
  const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher })
  await expect(api.publish(draft, 1, vi.fn())).rejects.toThrow('missing_draft_media')
  expect(server.calls.filter(c => c.method !== 'GET')).toEqual([])
})

it('does not infer a marketplace appearance without a resolved product', async () => {
  const server = fakeServer(); server.sites.push({ id: 1, code: 'web_marketplace_26', url: 'https://market.example' })
  server.resources.set('/sites/1/themes', [{ theme_id: 2, values: {} }])
  const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: server.fetcher })
  await expect(api.getWebsiteAppearance()).rejects.toThrow('ambiguous_website')
})

describe('store onboarding API: late menu (contract v1.1)', () => {
  const BASE = '/business/5'
  const lateCategories = async () => menuFromData((await createFixtureOnboardingSessionSource('late').get({})).menu.data, { includeDisabled: true })
  const total = categories => categories.length + categories.reduce((sum, category) => sum + category.products.length, 0)
  const setup = () => {
    const s = fakeServer()
    s.stores.push({ id: 5, enabled: true, slug: 'sample-kitchen' })
    const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher })
    return { s, api }
  }
  const posts = (s, suffix) => s.calls.filter(c => c.method === 'POST' && c.path.endsWith(suffix))
  const writes = s => s.calls.filter(c => c.method !== 'GET')
  const productsOf = s => [...s.resources.entries()].filter(([path]) => path.endsWith('/products')).flatMap(([, rows]) => rows)

  it('adds categories and products to the existing store, keeps disabled products disabled, and touches nothing else', async () => {
    const { s, api } = setup()
    const categories = await lateCategories()
    const journal = { categories: {}, products: {} }
    const checkpoint = vi.fn()
    await api.applyMenu({ businessId: 5, categories, journal, checkpoint })
    expect(s.resources.get(`${BASE}/categories`).map(c => c.name)).toEqual(['Starters', 'Noodle soups', 'Drinks'])
    expect(productsOf(s)).toHaveLength(9)
    expect(productsOf(s).filter(p => p.enabled === false).map(p => p.name).sort()).toEqual(['Bun bo hue', 'Retired soda'])
    expect(productsOf(s).filter(p => p.enabled === true)).toHaveLength(7)
    expect(s.resources.get(`${BASE}/categories`).every(c => c.enabled === true)).toBe(true)
    // only categories and products are written, never the business, zones, payments or configs, and nothing is switched back on
    expect(writes(s).every(c => c.method === 'POST' && /^\/business\/5\/categories(\/\d+\/products)?$/.test(c.path))).toBe(true)
    expect(s.stores[0]).toEqual({ id: 5, enabled: true, slug: 'sample-kitchen' })
    expect(Object.keys(journal.categories)).toHaveLength(3)
    expect(Object.keys(journal.products)).toHaveLength(9)
    expect(checkpoint).toHaveBeenCalledTimes(total(categories))
    expect(checkpoint).toHaveBeenLastCalledWith(journal)
  })

  it('creates a disabled category disabled', async () => {
    const { s, api } = setup()
    const [first] = await lateCategories()
    await api.applyMenu({ businessId: 5, categories: [{ ...first, enabled: false }], journal: { categories: {}, products: {} } })
    expect(s.resources.get(`${BASE}/categories`)[0]).toMatchObject({ name: 'Starters', enabled: false })
  })

  it('is idempotent without a journal: a repeat finds everything by slug and creates nothing', async () => {
    const { s, api } = setup()
    const categories = await lateCategories()
    await api.applyMenu({ businessId: 5, categories, journal: { categories: {}, products: {} } })
    const before = writes(s).length
    await api.applyMenu({ businessId: 5, categories, journal: { categories: {}, products: {} } })
    expect(writes(s)).toHaveLength(before)
    expect(s.resources.get(`${BASE}/categories`)).toHaveLength(3)
    expect(productsOf(s)).toHaveLength(9)
  })

  it('does not even read what its journal already knows', async () => {
    const { s, api } = setup()
    const categories = await lateCategories()
    const journal = { categories: {}, products: {} }
    await api.applyMenu({ businessId: 5, categories, journal })
    const before = s.calls.length
    await api.applyMenu({ businessId: 5, categories, journal: structuredClone(journal) })
    expect(s.calls).toHaveLength(before)
  })

  it('never switches back on a product or category the owner disabled, with or without the journal', async () => {
    const { s, api } = setup()
    const categories = await lateCategories()
    const journal = { categories: {}, products: {} }
    await api.applyMenu({ businessId: 5, categories, journal })
    for (const row of [...s.resources.get(`${BASE}/categories`), ...productsOf(s)]) row.enabled = false
    await api.applyMenu({ businessId: 5, categories, journal: { categories: {}, products: {} } })
    await api.applyMenu({ businessId: 5, categories, journal: structuredClone(journal) })
    expect(s.calls.filter(c => c.method === 'PUT')).toEqual([])
    expect([...s.resources.get(`${BASE}/categories`), ...productsOf(s)].every(row => row.enabled === false)).toBe(true)
  })

  it('does not recreate a product the owner deleted while the journal remembers it', async () => {
    const { s, api } = setup()
    const categories = await lateCategories()
    const journal = { categories: {}, products: {} }
    await api.applyMenu({ businessId: 5, categories, journal })
    for (const [path, rows] of s.resources) if (path.endsWith('/products')) s.resources.set(path, rows.filter(row => row.name !== 'Pho bo'))
    const before = posts(s, '/products').length
    await api.applyMenu({ businessId: 5, categories, journal: structuredClone(journal) })
    expect(posts(s, '/products')).toHaveLength(before)
    expect(productsOf(s).map(p => p.name)).not.toContain('Pho bo')
  })

  it('resumes after a crash from the saved journal without duplicates, and reports each saved resource', async () => {
    const { s, api } = setup()
    const categories = await lateCategories()
    const saved = { current: null }
    let saves = 0
    const crash = () => { throw new Error('tab closed') }
    // the journal is what the hook keeps in localStorage: a copy taken at every checkpoint
    const checkpoint = journal => { saved.current = structuredClone(journal); if (++saves === 7) crash() }
    await expect(api.applyMenu({ businessId: 5, categories, journal: { categories: {}, products: {} }, checkpoint })).rejects.toThrow('tab closed')
    expect(Object.keys(saved.current.categories).length + Object.keys(saved.current.products).length).toBe(7)
    const created = posts(s, '/categories').length + posts(s, '/products').length
    expect(created).toBe(7)
    await api.applyMenu({ businessId: 5, categories, journal: saved.current })
    expect(posts(s, '/categories')).toHaveLength(3)
    expect(posts(s, '/products')).toHaveLength(9)
    expect(s.resources.get(`${BASE}/categories`)).toHaveLength(3)
    expect(productsOf(s)).toHaveLength(9)
  })

  it('recovers a lost response and a lost journal: the slug finds what was created', async () => {
    const { s, api } = setup()
    const categories = await lateCategories()
    s.lose(`${BASE}/categories`)
    await expect(api.applyMenu({ businessId: 5, categories, journal: { categories: {}, products: {} } })).rejects.toThrow()
    expect(s.resources.get(`${BASE}/categories`)).toHaveLength(1)
    await api.applyMenu({ businessId: 5, categories, journal: { categories: {}, products: {} } })
    expect(posts(s, '/categories')).toHaveLength(3)
    expect(s.resources.get(`${BASE}/categories`)).toHaveLength(3)
    expect(productsOf(s)).toHaveLength(9)
  })

  describe('foreignMenu', () => {
    const addForeign = (s, id, slug, products = []) => {
      s.resources.set(`${BASE}/categories`, [...(s.resources.get(`${BASE}/categories`) || []), { id, slug }])
      if (products.length) s.resources.set(`${BASE}/categories/${id}/products`, products)
    }

    it('is false for an empty store and for a store whose only categories are this import\'s own (a lost journal)', async () => {
      const { s, api } = setup()
      const categories = await lateCategories()
      expect(await api.foreignMenu({ businessId: 5, categories })).toBe(false)
      await api.applyMenu({ businessId: 5, categories, journal: { categories: {}, products: {} } })
      s.calls.length = 0
      expect(await api.foreignMenu({ businessId: 5, categories })).toBe(false)
      // own categories are never asked for products
      expect(s.calls.filter(c => c.path.endsWith('/products'))).toEqual([])
    })

    it('is true for another category that has a product, and false for one that is empty (an owner\'s leftover or a half-failed import)', async () => {
      const { s, api } = setup()
      const categories = await lateCategories()
      addForeign(s, 900, 'empty_zzzz')
      expect(await api.foreignMenu({ businessId: 5, categories })).toBe(false)
      addForeign(s, 901, 'burgers_zzzz', [{ id: 1 }])
      expect(await api.foreignMenu({ businessId: 5, categories })).toBe(true)
    })

    it('stops at the first foreign category with a product, asking each for one id only', async () => {
      const { s, api } = setup()
      const categories = await lateCategories()
      addForeign(s, 900, 'empty_zzzz')
      addForeign(s, 901, 'burgers_zzzz', [{ id: 1 }])
      addForeign(s, 902, 'pizza_zzzz', [{ id: 2 }])
      s.calls.length = 0
      expect(await api.foreignMenu({ businessId: 5, categories })).toBe(true)
      const urls = s.calls.map(c => new URL(c.url))
      expect(urls[0].pathname).toBe('/api/business/5/categories')
      expect(urls[0].searchParams.get('params')).toBe('id,slug')
      expect(s.calls.map(c => c.path)).toEqual([`${BASE}/categories`, `${BASE}/categories/900/products`, `${BASE}/categories/901/products`])
      expect(urls[1].searchParams.get('params')).toBe('id')
      expect(urls[1].searchParams.get('page_size')).toBe('1')
    })

    it('treats a category without a slug as foreign (it still needs a product to count)', async () => {
      const { s, api } = setup()
      const categories = await lateCategories()
      s.resources.set(`${BASE}/categories`, [{ id: 903 }])
      s.resources.set(`${BASE}/categories/903/products`, [{ id: 3 }])
      expect(await api.foreignMenu({ businessId: 5, categories })).toBe(true)
    })

    it('uses the same slugs as the sync that creates the categories', async () => {
      const { s, api } = setup()
      const categories = await lateCategories()
      await api.applyMenu({ businessId: 5, categories, journal: { categories: {}, products: {} } })
      const created = s.resources.get(`${BASE}/categories`)
      expect(await api.foreignMenu({ businessId: 5, categories })).toBe(false)
      // one slug off makes that category foreign, and it has products
      s.resources.set(`${BASE}/categories`, created.map((category, index) => ({ id: category.id, slug: index ? category.slug : `${category.slug}x` })))
      expect(await api.foreignMenu({ businessId: 5, categories })).toBe(true)
    })

    it('fails (never answers false) when a lookup fails or answers garbage, and refuses a bad business id before any request', async () => {
      const { s, api } = setup()
      const categories = await lateCategories()
      await expect(api.foreignMenu({ businessId: 0, categories })).rejects.toThrow('invalid_menu')
      expect(s.calls).toEqual([])
      s.resources.set(`${BASE}/categories`, [{ slug: 'no-id' }])
      await expect(api.foreignMenu({ businessId: 5, categories })).rejects.toThrow('invalid_response')
      const failing = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: vi.fn(async () => { throw new Error('network') }) })
      await expect(failing.foreignMenu({ businessId: 5, categories })).rejects.toThrow('network')
    })

    it('reads on through full pages, and fails when the store never ends', async () => {
      const { s, api } = setup()
      const categories = await lateCategories()
      const rows = n => Array.from({ length: 50 }, (_, index) => ({ id: n * 100 + index + 1, slug: `empty-${n}-${index}` }))
      s.resources.set(`${BASE}/categories`, rows(1))
      // a server that ignores `page` answers the same full page forever: that is no answer
      await expect(api.foreignMenu({ businessId: 5, categories })).rejects.toThrow('incomplete_menu_lookup')
    })
  })

  it('refuses a bad business id or a menu that is empty or invalid before any request', async () => {
    const { s, api } = setup()
    const categories = await lateCategories()
    for (const input of [{ businessId: 0, categories }, { businessId: 'x', categories }, { businessId: 5, categories: [] }, { businessId: 5, categories: [{ ...categories[0], products: [] }] }, { businessId: 5, categories: [{ ...categories[0], products: [{ ...categories[0].products[0], price: '-1' }] }] }, { businessId: 5, categories: [{ ...categories[0], key: 'bad key!' }] }]) {
      await expect(api.applyMenu({ ...input, journal: { categories: {}, products: {} } })).rejects.toThrow('invalid_menu')
    }
    expect(s.calls).toEqual([])
  })

  it('leaves publish as it was: it creates items enabled and switches a found disabled one back on', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft()
    s.fail('/configs/1')
    await expect(api.publish(d, 9, () => {})).rejects.toThrow()
    expect(s.calls.find(c => c.method === 'POST' && c.path === '/business/10/categories').body.enabled).toBe(true)
    expect(s.calls.find(c => c.method === 'POST' && c.path.endsWith('/products')).body.enabled).toBe(true)
    for (const [path, rows] of s.resources) if (/\/(categories|products)$/.test(path)) rows.forEach(row => { row.enabled = false })
    await api.publish(d, 9, () => {})
    expect(s.calls.filter(c => c.method === 'PUT' && /\/(categories|products)\/\d+$|\/products\/\d+$/.test(c.path)).map(c => c.body)).toEqual([{ enabled: true }, { enabled: true }])
    expect(s.calls.filter(c => c.method === 'POST' && /\/(categories|products)$/.test(c.path))).toHaveLength(2)
  })

  it('publish creates a sold-out product (and a disabled category) switched off and never switches it on, also on a retry', async () => {
    const s = fakeServer(); const api = createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher }); const d = validDraft()
    d.form.categories = [{ key: 'c1', name: 'Pizzas', products: [{ key: 'p1', name: 'Margarita', price: '149' }, { key: 'p2', name: 'Sold out', price: '9', enabled: false }] }, { key: 'c2', name: 'Seasonal', enabled: false, products: [{ key: 'p3', name: 'Soup', price: '5' }] }]
    s.fail('/configs/1')
    await expect(api.publish(d, 9, () => {})).rejects.toThrow()
    const created = s.calls.filter(c => c.method === 'POST' && /\/(categories|products)$/.test(c.path)).map(c => [c.body.name, c.body.enabled])
    expect(created).toEqual([['Pizzas', true], ['Margarita', true], ['Sold out', false], ['Seasonal', false], ['Soup', true]])
    await api.publish(d, 9, () => {})
    expect(s.calls.filter(c => c.method === 'PUT' && /\/(categories|products)\/\d+$/.test(c.path))).toEqual([])
    const rows = [...s.resources].filter(([path]) => /\/(categories|products)$/.test(path)).flatMap(([, list]) => list)
    expect(rows.filter(row => row.enabled === false).map(row => row.name).sort()).toEqual(['Seasonal', 'Sold out'])
  })
})

// F2: a marketplace store (`storeKey`) is one of up to three of its session, created as a sample store.
describe('store onboarding API: marketplace stores (storeKey)', () => {
  const session = sanitizeOnboardingSession({ id: 'mk_1', vertical: 'marketplace', business: { name: 'City Eats' }, menu: { status: 'pending' }, marketplace: { done: true, stores: [] } })
  const store = (key, name, menu = true) => ({
    key,
    business: { name, phone: '+1 512 555 0100', email: 'real@place.example', address: '1 Main St', addressNotes: null, location: { lat: 30.27, lng: -97.74 }, timezone: 'America/Chicago', schedule: null, logoUrl: null, coverUrl: null, placeId: null },
    menu: menu
      ? { status: 'imported', provider: null, sourceUrl: null, data: { categories: [{ external_id: 'c1', name: 'Soups', description: null, image: null, rank: 1, enabled: true }], products: [{ external_id: 'p1', category_external_id: 'c1', name: 'Pho', description: null, image: null, price: 12, rank: 1, enabled: true, is_hidden: false }] } }
      : { status: 'pending', provider: null, sourceUrl: null, data: null }
  })
  const draftOf = (key, name, menu) => marketplaceStoreDraft(session, store(key, name, menu), { email: 'owner@example.com' })
  const open = s => createOnboardingApi({ root: 'https://test.example/api', token: 'test', fetcher: s.fetcher })

  it('creates three stores of one session one after the other, with no store_already_exists', async () => {
    const s = fakeServer(); const api = open(s)
    for (const draft of [draftOf('0', 'Sample Kitchen'), draftOf('3', 'Taco'), draftOf('7', 'Corner Cafe', false)]) await api.publish(draft, 9, () => {})
    expect(s.stores.map(store => [store.external_id, store.enabled])).toEqual([['onboarding-a:mk_1:0', true], ['onboarding-a:mk_1:3', true], ['onboarding-a:mk_1:7', true]])
    expect(new Set(s.stores.map(store => store.slug)).size).toBe(3)
    for (const store of s.stores) expect(store.slug).toMatch(/^[a-z0-9_]+$/)
  })

  it('creates a sample store: the description says so, the real phone and email never reach it', async () => {
    const s = fakeServer(); await open(s).publish(draftOf('0', 'Sample Kitchen'), 9, () => {})
    const body = s.calls.find(call => call.method === 'POST' && call.path === '/business').body
    expect(body.description).toBe('Sample store for your demo — not affiliated with Sample Kitchen')
    expect(body).not.toHaveProperty('phone')
    expect(body.email).toBe('owner@example.com')
    expect(JSON.stringify(body)).not.toContain('real@place.example')
    expect(JSON.stringify(body)).not.toContain('555')
  })

  it('creates the store without a menu with menuPending and none of its resources', async () => {
    const s = fakeServer(); await open(s).publish(draftOf('7', 'Corner Cafe', false), 9, () => {})
    expect(s.stores[0].enabled).toBe(true)
    expect(s.calls.some(call => call.method === 'POST' && /\/categories$/.test(call.path))).toBe(false)
  })

  it('finds a half-created store by its slug after a lost journal, without a second store', async () => {
    const s = fakeServer(); const api = open(s)
    s.fail('/configs/1')
    await expect(api.publish(draftOf('3', 'Taco'), 9, () => {})).rejects.toThrow()
    expect(s.stores).toHaveLength(1)
    expect(s.stores[0].enabled).toBe(false)
    await api.publish(draftOf('3', 'Taco'), 9, () => {})
    expect(s.stores).toHaveLength(1)
    expect(s.stores[0].enabled).toBe(true)
  })

  it('keeps refusing a restaurant store when the project already has stores', async () => {
    const s = fakeServer(); s.stores.push({ id: 5, enabled: true, external_id: 'x', slug: 'x' })
    await expect(open(s).publish(validDraft(), 9, () => {})).rejects.toThrow('store_already_exists')
    expect(s.stores).toHaveLength(1)
    const marketplace = draftOf('0', 'Sample Kitchen')
    await open(s).publish(marketplace, 9, () => {})
    expect(s.stores).toHaveLength(2)
  })

  it('validates a sample store without a phone and a restaurant store still needs one', () => {
    const sample = draftOf('0', 'Sample Kitchen')
    expect(sample.form.phone).toBe('')
    expect(validateForm(sample.form)).toEqual([])
    const restaurant = validDraft(); restaurant.form.phone = ''
    expect(validateForm(restaurant.form).map(result => result.step)).toContain(0)
    expect(validateForm({ ...restaurant.form, sample: false }).map(result => result.step)).toContain(0)
  })

  it('reads its draft back from storage and refuses a bad key', () => {
    const draft = draftOf('3', 'Taco')
    draft.step = 5
    const storage = value => ({ getItem: () => JSON.stringify(value) })
    expect(readDraft(storage(draft), 'k')).toMatchObject({ storeKey: '3', sessionId: 'mk_1', form: { sample: true, phone: '' } })
    for (const storeKey of ['x', '1234', 3, '']) expect(readDraft(storage({ ...draft, storeKey }), 'k')).toBe(null)
    expect(readDraft(storage({ ...draft, source: undefined, sessionId: undefined }), 'k')).toBe(null)
    expect(readDraft(storage({ ...draft, form: { ...draft.form, sample: 'yes' } }), 'k')).toBe(null)
  })
})
