import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { changeStorePreview, onStorePreviewChange, readStorePreview, storePreviewUrl, toStorePreview, useStorePreview } from '../useStorePreview'

// the private store's switch shared by the onboarding arrival and Settings. Only the network is faked.
const state = vi.hoisted(() => ({ request: null }))
vi.mock('../../../../utils/storeOnboardingApi', () => ({ createOnboardingApi: () => ({ request: (...args) => state.request(...args) }) }))
vi.mock('../../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://test/v400/en/sampletenant' }] }))
vi.mock('../../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'secret-token' }] }))

const failure = status => Object.assign(new Error('request_failed'), { status })
const PRIVATE = { private: true, token: 'tok-1', has_password: false }
afterEach(cleanup)

// api-core's store_preview in memory
const fakeApi = (initial = PRIVATE) => {
  const store = { ...initial }
  const calls = []
  state.request = vi.fn(async (path, { method = 'GET', body } = {}) => {
    calls.push({ route: `${method} ${path}`, body })
    if (method === 'PUT') {
      if ('private' in body) store.private = body.private
      if ('password' in body) store.has_password = body.password !== null
    }
    if (path === '/store_preview/revoke') store.token = `${store.token}-new`
    return { ...store }
  })
  return { store, calls }
}

describe('storePreviewUrl', () => {
  it('adds the token while the store is private, keeping the query it has', () => {
    const privacy = { private: true, token: 'abc_-DEF1', hasPassword: false }
    expect(storePreviewUrl('https://site.example.test', privacy)).toBe('https://site.example.test/?preview=abc_-DEF1')
    expect(storePreviewUrl('https://site.example.test/?lang=es', privacy)).toBe('https://site.example.test/?lang=es&preview=abc_-DEF1')
  })

  it.each(['http://site.example.test/?lang=es', 'ftp://site.example.test', '//site.example.test'])('rejects a private preview destination without HTTPS: %s', url => {
    expect(storePreviewUrl(url, { private: true, token: 'fixture-preview' })).toBeNull()
  })

  it('leaves an explicit HTTP URL intact for a public store', () => {
    const url = 'http://site.example.test/?lang=es#menu'
    expect(storePreviewUrl(url, { private: false, token: 'fixture-preview' })).toBe(url)
  })

  it('leaves the url as it is for a public or unknown store, without a token, or without a url', () => {
    const url = 'https://site.example.test'
    for (const privacy of [null, { private: false, token: 't' }, { unknown: true }]) expect(storePreviewUrl(url, privacy)).toBe(url)
    expect(storePreviewUrl(null, { private: true, token: 't' })).toBeNull()
  })

  it('is null, never the bare url, for a private store whose link cannot be built (no token, or a url that does not parse)', () => {
    expect(storePreviewUrl('https://site.example.test', { private: true, token: '' })).toBeNull()
    expect(storePreviewUrl('https://site.example.test', { private: true })).toBeNull()
    expect(storePreviewUrl('not a url', { private: true, token: 't' })).toBeNull()
  })
})

describe('toStorePreview', () => {
  it('reads an answer, and a private store with no token (or a malformed answer) is no answer', () => {
    expect(toStorePreview({ private: true, token: 't', has_password: true })).toEqual({ private: true, token: 't', hasPassword: true })
    expect(toStorePreview({ private: false, token: '' })).toEqual({ private: false, token: '', hasPassword: false })
    for (const bad of [null, {}, { private: 'yes', token: 't' }, { private: true, token: '' }, { private: true }]) expect(toStorePreview(bad)).toBeNull()
  })
})

describe('readStorePreview', () => {
  const read = (request) => readStorePreview(request, { wait: async () => {} })

  it('reads the privacy; only a 404 is public (and says it is unavailable), and it is not retried', async () => {
    expect(await read(async () => PRIVATE)).toEqual({ private: true, token: 'tok-1', hasPassword: false })
    const missing = vi.fn(async () => { throw failure(404) })
    expect(await read(missing)).toMatchObject({ private: false, unavailable: true })
    expect(missing).toHaveBeenCalledOnce()
  })

  it('retries once: a 500 and then a 200 is the answer, and two failures (or a malformed answer) are unknown', async () => {
    const flaky = vi.fn().mockRejectedValueOnce(failure(500)).mockResolvedValueOnce(PRIVATE)
    expect(await read(flaky)).toMatchObject({ private: true, token: 'tok-1' })
    expect(flaky).toHaveBeenCalledTimes(2)
    const down = vi.fn(async () => { throw failure(500) })
    expect(await read(down)).toEqual({ unknown: true })
    expect(down).toHaveBeenCalledTimes(2)
    expect(await read(async () => { throw new Error('network') })).toEqual({ unknown: true })
    // a 200 with a body that is no privacy is retried too
    const malformed = vi.fn(async () => ({ private: 'yes' }))
    expect(await read(malformed)).toEqual({ unknown: true })
    expect(malformed).toHaveBeenCalledTimes(2)
    const empty = vi.fn().mockResolvedValueOnce({ private: true, token: '' }).mockResolvedValueOnce(PRIVATE)
    expect(await read(empty)).toMatchObject({ private: true, token: 'tok-1' })
  })

  it('does not retry once it is cancelled', async () => {
    const controller = new AbortController()
    controller.abort()
    const request = vi.fn(async () => { throw new Error('cancelled') })
    expect(await readStorePreview(request, { signal: controller.signal, wait: async () => {} })).toEqual({ unknown: true })
    expect(request).toHaveBeenCalledOnce()
  })
})

describe('changeStorePreview', () => {
  it('answers the new privacy, and rejects when api-core refuses or answers something else', async () => {
    expect(await changeStorePreview(async () => ({ ...PRIVATE, private: false }), '/store_preview', { method: 'PUT' })).toMatchObject({ private: false })
    await expect(changeStorePreview(async () => { throw failure(400) }, '/store_preview', {})).rejects.toThrow('request_failed')
    await expect(changeStorePreview(async () => ({}), '/store_preview', {})).rejects.toThrow('invalid_response')
  })
})

describe('useStorePreview', () => {
  it('is loading until the GET answers, then private with its token and password state', async () => {
    fakeApi({ ...PRIVATE, has_password: true })
    const { result } = renderHook(() => useStorePreview())
    expect(result.current).toMatchObject({ status: 'loading', privacy: null, token: null })
    await waitFor(() => expect(result.current.status).toBe('private'))
    expect(result.current).toMatchObject({ token: 'tok-1', hasPassword: true })
  })

  it('is public for a public store, and unavailable for a 404', async () => {
    fakeApi({ ...PRIVATE, private: false })
    const open = renderHook(() => useStorePreview())
    await waitFor(() => expect(open.result.current.status).toBe('public'))
    state.request = vi.fn(async () => { throw failure(404) })
    const missing = renderHook(() => useStorePreview())
    await waitFor(() => expect(missing.result.current.status).toBe('unavailable'))
  })

  it('is unknown after two failed reads, and retry() reads again', async () => {
    state.request = vi.fn(async () => { throw failure(500) })
    const { result } = renderHook(() => useStorePreview())
    await waitFor(() => expect(result.current.status).toBe('unknown'), { timeout: 3000 })
    expect(state.request).toHaveBeenCalledTimes(2)
    fakeApi()
    act(() => result.current.retry())
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('private'))
  })

  it('tells the mounted arrival about a change (the bus)', async () => {
    fakeApi()
    const heard = vi.fn()
    const off = onStorePreviewChange(heard)
    const { result } = renderHook(() => useStorePreview())
    await waitFor(() => expect(result.current.status).toBe('private'))
    await act(() => result.current.update({ private: false }))
    expect(heard).toHaveBeenCalledWith({ private: false, token: 'tok-1', hasPassword: false })
    off()
    await act(() => result.current.revoke())
    expect(heard).toHaveBeenCalledOnce()
  })

  it('update() sends the body and keeps the answer; revoke() brings a new token; a refusal rejects and changes nothing', async () => {
    const { calls } = fakeApi()
    const { result } = renderHook(() => useStorePreview())
    await waitFor(() => expect(result.current.status).toBe('private'))
    await act(() => result.current.update({ password: 'correct horse' }))
    expect(calls.at(-1)).toEqual({ route: 'PUT /store_preview', body: { password: 'correct horse' } })
    expect(result.current.hasPassword).toBe(true)
    await act(() => result.current.revoke())
    expect(calls.at(-1).route).toBe('POST /store_preview/revoke')
    expect(result.current.token).toBe('tok-1-new')
    state.request = vi.fn(async () => { throw failure(400) })
    await act(async () => { await expect(result.current.update({ private: false })).rejects.toThrow() })
    expect(result.current.status).toBe('private')
    fakeApi()
    await act(() => result.current.update({ private: false }))
    expect(result.current.status).toBe('public')
  })
})
