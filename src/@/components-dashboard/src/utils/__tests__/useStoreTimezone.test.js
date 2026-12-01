import { describe, expect, it, vi } from 'vitest'
import { fetchStoreTimezone } from '../useStoreTimezone'

const point = { lat: 50.45, lng: 30.52 }
const context = { token: 'dashboard-session', project: 'store-project', hostname: 'dashboard.ordering.co' }

describe('fetchStoreTimezone', () => {
  it('uses the dashboard session and selected project and normalizes aliases', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ timezone: 'Europe/Kiev' }))
    const result = await fetchStoreTimezone(point, context, fetchImpl)

    expect(result).toEqual({ ok: true, timezone: 'Europe/Kyiv' })
    expect(fetchImpl).toHaveBeenCalledWith('/api/store-timezone?lat=50.45&lng=30.52', {
      headers: {
        accept: 'application/json',
        authorization: 'Bearer dashboard-session',
        'x-ordering-project': 'store-project'
      },
      redirect: 'error'
    })
  })

  it('lets the Worker resolve the project on a custom domain', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ timezone: 'Europe/Kyiv' }))
    await fetchStoreTimezone(point, { ...context, hostname: 'dashboard.store.example' }, fetchImpl)

    expect(fetchImpl.mock.calls[0][1].headers).not.toHaveProperty('x-ordering-project')
  })

  it('skips the lookup when the coordinates or session are missing', async () => {
    const fetchImpl = vi.fn()
    expect(await fetchStoreTimezone({ lat: 1 }, context, fetchImpl)).toEqual({ ok: false })
    expect(await fetchStoreTimezone(point, { ...context, token: null }, fetchImpl)).toEqual({ ok: false })
    expect(await fetchStoreTimezone(point, { ...context, project: null }, fetchImpl)).toEqual({ ok: false })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it.each([
    () => Promise.resolve(new Response(null, { status: 503 })),
    () => Promise.resolve(new Response('invalid JSON')),
    () => Promise.resolve(Response.json({ timezone: null })),
    () => Promise.reject(new Error('offline'))
  ])('keeps the failure recoverable by the form', async fetchImpl => {
    expect(await fetchStoreTimezone(point, context, fetchImpl)).toEqual({ ok: false })
  })
})
