import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createBuilderSitePage,
  deleteBuilderSitePage,
  getBuilderSitePage,
  listBuilderSitePages,
  updateBuilderSitePage
} from '../builderApi'

const ordering = { root: 'http://localhost:8080/v400/en/development', appInternalName: 'dashboard' }
const PAGES = '/v400/en/development/sites/45/pages'

const respond = (body, { ok = true, status = 200 } = {}) => {
  global.fetch = vi.fn(async () => ({ ok, status, json: async () => body }))
}

const lastCall = () => {
  const [url, options] = global.fetch.mock.calls.at(-1)
  return { url: new URL(url), options }
}

describe('builderApi site pages (Full Website v2)', () => {
  const originalFetch = global.fetch

  beforeEach(() => respond({ error: false, result: {} }))
  afterEach(() => { global.fetch = originalFetch })

  it.each([
    ['detail', () => getBuilderSitePage(ordering, 'tok', 45, 7), `${PAGES}/7`, 'GET'],
    ['delete', () => deleteBuilderSitePage(ordering, 'tok', 45, 7), `${PAGES}/7`, 'DELETE']
  ])('calls %s on its route with the token', async (_name, call, path, method) => {
    await call()
    const { url, options } = lastCall()
    expect(url.pathname).toBe(path)
    expect(options.method).toBe(method)
    expect(options.headers.Authorization).toBe('Bearer tok')
  })

  it('creates a page with the body as it is, and edits it with only what changed', async () => {
    const page = { slug: 'our-kitchen', name: 'Our kitchen', sections: [], translations: { en: { name: 'Our kitchen', section_texts: {} } } }
    await createBuilderSitePage(ordering, 'tok', 45, page)
    expect(lastCall().url.pathname).toBe(PAGES)
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body)).toEqual(page)

    await updateBuilderSitePage(ordering, 'tok', 45, 7, { enabled: false })
    expect(lastCall().url.pathname).toBe(`${PAGES}/7`)
    expect(lastCall().options.method).toBe('PUT')
    expect(JSON.parse(lastCall().options.body)).toEqual({ enabled: false })
  })

  it('reads every page of the list, 50 at a time, until total_pages', async () => {
    const answers = [
      { error: false, result: [{ id: 1 }, { id: 2 }], pagination: { current_page: 1, total_pages: 2 } },
      { error: false, result: [{ id: 3 }], pagination: { current_page: 2, total_pages: 2 } }
    ]
    global.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => answers.shift() }))
    const response = await listBuilderSitePages(ordering, 'tok', 45)
    expect(global.fetch).toHaveBeenCalledTimes(2)
    const [first, second] = global.fetch.mock.calls.map(([url]) => new URL(url))
    expect(first.pathname).toBe(PAGES)
    expect(first.searchParams.get('page')).toBe('1')
    expect(first.searchParams.get('page_size')).toBe('50')
    expect(second.searchParams.get('page')).toBe('2')
    expect(response.result.map(page => page.id)).toEqual([1, 2, 3])
  })

  it('stops at the first refusal and carries its error codes', async () => {
    respond({ error: true, error_codes: ['site.not_found'] }, { ok: false, status: 404 })
    const response = await listBuilderSitePages(ordering, 'tok', 45)
    expect(response.error).toBe(true)
    expect(response.status).toBe(404)
    expect(response.errorCodes).toEqual(['site.not_found'])
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('answers a refused write with its codes', async () => {
    respond({ error: true, error_codes: ['slug.unique'] }, { ok: false, status: 400 })
    const response = await createBuilderSitePage(ordering, 'tok', 45, { slug: 'x' })
    expect(response.error).toBe(true)
    expect(response.errorCodes).toEqual(['slug.unique'])
  })
})
