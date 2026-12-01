import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from './index.js'

const path = '/api/store-timezone?lat=40.4168&lng=-3.7038'
const token = 'worker-to-integrations-test-token'
const integrationUrl = 'https://dashboard-timezone.my-integrations.app/v1/store-timezone'
const authHeaders = { authorization: 'Bearer dashboard-session', 'x-ordering-project': 'madrid-stores' }
const env = {
  ASSETS: { fetch: () => Response.json({ api: { url: 'https://api.ordering.test' }, project: 'default' }) },
  DISABLE_CACHE: 'true',
  USE_PROJECT_DOMAIN: 'true',
  DASHBOARD_TIMEZONE_SERVICE_TOKEN: token
}

const request = (pathname = path, headers = authHeaders, method = 'GET', host = 'dashboard.ordering.co') =>
  new Request(`https://${host}${pathname}`, { headers, method })

const enabledUser = () => Response.json({ error: false, result: { id: 7, level: 2, enabled: true } })

afterEach(() => vi.unstubAllGlobals())

describe('store timezone Worker endpoint', () => {
  it('validates the project session and forwards coordinates with the service credential', async () => {
    const upstream = vi.fn().mockResolvedValueOnce(enabledUser()).mockResolvedValueOnce(Response.json({
      timezone: 'Europe/Madrid', ignored: 'not forwarded to the browser'
    }))
    vi.stubGlobal('fetch', upstream)

    const response = await worker.fetch(request(), env, {})
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({ timezone: 'Europe/Madrid' })
    const [[identityUrl, identityOptions], [serviceUrl, serviceOptions]] = upstream.mock.calls
    expect(String(identityUrl)).toBe('https://api.ordering.test/v400/en/madrid-stores/users/me?params=id,level,enabled')
    expect(new Headers(identityOptions.headers).get('authorization')).toBe('Bearer dashboard-session')
    expect(String(serviceUrl)).toBe(integrationUrl)
    expect(serviceOptions.method).toBe('POST')
    expect(new Headers(serviceOptions.headers).get('content-type')).toBe('application/json')
    expect(new Headers(serviceOptions.headers).get('authorization')).toBe(`Bearer ${token}`)
    expect(JSON.parse(serviceOptions.body)).toEqual({ lat: 40.4168, lng: -3.7038 })
    expect(serviceOptions.redirect).toBe('manual')
  })

  it.each([
    [path, {}, 'GET', 401],
    [path, authHeaders, 'POST', 405],
    ['/api/store-timezone?lat=&lng=0', authHeaders, 'GET', 400],
    ['/api/store-timezone?lat=91&lng=0', authHeaders, 'GET', 400],
    ['/api/store-timezone?lat=0&lng=-181', authHeaders, 'GET', 400],
    ['/api/store-timezone?lat=NaN&lng=0', authHeaders, 'GET', 400],
    ['/api/store-timezone?lat=12&lat=13&lng=0', authHeaders, 'GET', 400],
    [`${path}&key=client-key`, authHeaders, 'GET', 400],
    [path, { authorization: 'Bearer session', 'x-ordering-project': '../other' }, 'GET', 400]
  ])('rejects invalid requests before any upstream lookup', async (pathname, headers, method, status) => {
    const upstream = vi.fn()
    vi.stubGlobal('fetch', upstream)
    const response = await worker.fetch(request(pathname, headers, method), env, {})
    expect(response.status).toBe(status)
    expect(upstream).not.toHaveBeenCalled()
  })

  it('uses the project mapped to a custom domain before checking the session', async () => {
    const upstream = vi.fn()
      .mockResolvedValueOnce(Response.json({ error: false, result: { code: 'madrid-stores' } }))
      .mockResolvedValueOnce(enabledUser())
      .mockResolvedValueOnce(Response.json({ timezone: 'Europe/Madrid' }))
    vi.stubGlobal('fetch', upstream)

    const response = await worker.fetch(request(path, { authorization: 'Bearer dashboard-session' }, 'GET', 'custom.example.com'), env, {})
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ timezone: 'Europe/Madrid' })
    expect(upstream.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
      '/v400/en/_/current', '/v400/en/madrid-stores/users/me', '/v1/store-timezone'
    ])
    expect(new Headers(upstream.mock.calls[0][1].headers).has('authorization')).toBe(false)
  })

  it('rejects a custom-domain project override', async () => {
    const upstream = vi.fn()
    vi.stubGlobal('fetch', upstream)
    const response = await worker.fetch(request(path, authHeaders, 'GET', 'custom.example.com'), env, {})
    expect(response.status).toBe(400)
    expect(upstream).not.toHaveBeenCalled()
  })

  it.each([
    [() => new Response(null, { status: 401 }), 401],
    [() => Response.json({ error: false, result: { id: 7, level: 2, enabled: false } }), 403],
    [() => Response.json({ error: false, result: { id: 7, level: 1, enabled: true } }), 403]
  ])('stops before contacting the integration when the session is unusable', async (identity, status) => {
    const upstream = vi.fn().mockResolvedValueOnce(identity())
    vi.stubGlobal('fetch', upstream)
    const response = await worker.fetch(request(), env, {})
    expect(response.status).toBe(status)
    expect(upstream).toHaveBeenCalledTimes(1)
  })

  it('requires the service credential even if a Google key is present in the Worker', async () => {
    const upstream = vi.fn().mockResolvedValueOnce(enabledUser())
    vi.stubGlobal('fetch', upstream)
    const response = await worker.fetch(request(), { ...env, DASHBOARD_TIMEZONE_SERVICE_TOKEN: ' ', GOOGLE_TIMEZONE_API_KEY: 'old-test-key' }, {})
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'timezone_unavailable' })
    expect(upstream).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a rejected service credential', () => Response.json({ error: token }, { status: 401 }), 502],
    ['no coverage for the point', () => Response.json({ error: 'not_found' }, { status: 404 }), 404],
    ['missing service configuration', () => Response.json({ error: 'unavailable' }, { status: 503 }), 503],
    ['an oversized reply', () => Response.json({ timezone: 'x'.repeat(4097) }), 502],
    ['a redirect', () => Response.redirect('https://other.example.test'), 502],
    ['invalid JSON', () => new Response('bad data'), 502]
  ])('handles %s without passing integration diagnostics to the browser', async (_scenario, google, status) => {
    const upstream = vi.fn().mockResolvedValueOnce(enabledUser()).mockResolvedValueOnce(google())
    vi.stubGlobal('fetch', upstream)
    const response = await worker.fetch(request(), env, {})
    expect(response.status).toBe(status)
    expect(await response.json()).toEqual({ error: 'timezone_unavailable' })
  })
})
