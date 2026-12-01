import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'

const api = vi.hoisted(() => ({
  startSiteImport: vi.fn(),
  readSiteImport: vi.fn(),
  readLatestSiteImport: vi.fn(),
  applySiteImport: vi.fn()
}))

vi.mock('../../../contexts/ApiContext', () => ({
  useApi: () => [{ project: 'elpariente', root: 'https://apiv4.ordering.co/v400/en/elpariente', appInternalName: 'dashboard' }]
}))
vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'tok' }] }))
vi.mock('../siteImportApi', () => Object.fromEntries(Object.keys(api).map(name => [name, (...args) => api[name](...args)])))

import { BuilderSiteImport } from '../BuilderSiteImport'

const SCOPE = { project: 'elpariente', orderingApiBaseUrl: 'https://apiv4.ordering.co/v400/en/elpariente' }
const PROPS = { serviceUrl: 'http://service', siteId: 12, businessId: 41, language: 'en', pollMs: 5 }

const renderController = (props = {}) => {
  const ui = { current: null }
  const UIComponent = (uiProps) => { ui.current = uiProps; return null }
  render(<BuilderSiteImport UIComponent={UIComponent} {...PROPS} {...props} />)
  return ui
}

describe('BuilderSiteImport controller', () => {
  beforeEach(() => Object.values(api).forEach(fn => fn.mockReset()))

  it('reads the latest import of the site on load', async () => {
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: { siteId: 12, project: 'elpariente', id: 'a1', status: 'ready', items: [] }, nextImportAt: '2026-11-27T10:00:00Z' } })
    const ui = renderController()
    await waitFor(() => expect(ui.current.importState.loading).toBe(false))
    expect(api.readLatestSiteImport).toHaveBeenCalledWith('http://service', 'tok', 12, SCOPE)
    expect(ui.current.importState.record.id).toBe('a1')
    expect(ui.current.importState.nextImportAt).toBe('2026-11-27T10:00:00Z')
  })

  it('exposes the version of the importer, the imports left and the history, and none of them from an older service', async () => {
    const history = [{ id: 'a1', status: 'applied', createdAt: '2026-11-26T10:00:00Z', importerVersion: '2.0.0', url: 'https://old.example/', itemCount: 7, appliedCount: 5 }]
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: { siteId: 12, project: 'elpariente', id: 'a1', status: 'applied' }, nextImportAt: null, importerVersion: '2.0.0', importsLeft: 2, history } })
    const ui = renderController()
    await waitFor(() => expect(ui.current.importState.loading).toBe(false))
    expect(ui.current.importState).toMatchObject({ importerVersion: '2.0.0', importsLeft: 2, history })
    cleanup()
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: { siteId: 12, project: 'elpariente', id: 'a1', status: 'applied' } } })
    const old = renderController()
    await waitFor(() => expect(old.current.importState.loading).toBe(false))
    expect(old.current.importState).toMatchObject({ importerVersion: null, importsLeft: null, history: [] })
  })

  it('reloads the history and the imports left once a reimport starts and once it ends, without touching its record', async () => {
    const before = { import: { siteId: 12, project: 'elpariente', id: 'a1', status: 'applied', url: 'https://old.example/' }, nextImportAt: null, importerVersion: '2.0.0', importsLeft: 2, history: [{ id: 'a1' }] }
    api.readLatestSiteImport.mockResolvedValueOnce({ status: 200, data: before })
    api.startSiteImport.mockResolvedValue({ status: 202, data: { importId: 'a2', status: 'running' } })
    api.readSiteImport.mockResolvedValue({ status: 200, data: { siteId: 12, project: 'elpariente', id: 'a2', status: 'ready', items: [] } })
    const ui = renderController()
    await waitFor(() => expect(ui.current.importState.history).toHaveLength(1))
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { ...before, import: { siteId: 12, project: 'elpariente', id: 'a2', status: 'running' }, importsLeft: 1, history: [{ id: 'a2' }, { id: 'a1' }] } })
    await act(async () => { await ui.current.startImport('https://old.example/') })
    await waitFor(() => expect(ui.current.importState.importsLeft).toBe(1))
    expect(ui.current.importState.history).toHaveLength(2)
    expect(ui.current.importState.importerVersion).toBe('2.0.0')
    await waitFor(() => expect(ui.current.importState.record.status).toBe('ready'))
    expect(ui.current.importState.record.id).toBe('a2')
    expect(api.readLatestSiteImport.mock.calls.length).toBeGreaterThanOrEqual(3)
  })

  it('does not ask for anything without the service address', async () => {
    const ui = renderController({ serviceUrl: '' })
    await act(async () => {})
    expect(api.readLatestSiteImport).not.toHaveBeenCalled()
    expect(ui.current.importState.loading).toBe(true)
  })

  it('starts an import with the contract body, then polls it until it is ready', async () => {
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: null, nextImportAt: null } })
    api.startSiteImport.mockResolvedValue({ status: 202, data: { importId: 'a2', status: 'running' } })
    api.readSiteImport
      .mockResolvedValueOnce({ status: 200, data: { siteId: 12, project: 'elpariente', id: 'a2', status: 'running' } })
      .mockResolvedValue({ status: 200, data: { siteId: 12, project: 'elpariente', id: 'a2', status: 'ready', items: [{ id: 'faq' }], nextImportAt: '2026-11-27T10:00:00Z' } })
    const ui = renderController()
    await waitFor(() => expect(ui.current.importState.loading).toBe(false))
    await act(async () => { await ui.current.startImport('https://old.example/') })
    expect(api.startSiteImport).toHaveBeenCalledWith('http://service', 'tok', {
      ...SCOPE,
      siteId: 12,
      businessId: 41,
      url: 'https://old.example/',
      language: 'en',
      builderInternalName: 'dashboard'
    }, undefined)
    expect(ui.current.importState.record.status).toBe('running')
    await waitFor(() => expect(ui.current.importState.record.status).toBe('ready'))
    expect(api.readSiteImport).toHaveBeenCalledWith('http://service', 'tok', 'a2', SCOPE)
    expect(ui.current.importState.record.items).toEqual([{ id: 'faq' }])
  })

  it('loads and finishes polling an import from a service that omits the project', async () => {
    const running = { id: 'legacy', siteId: 12, status: 'running' }
    const ready = { ...running, status: 'ready', items: [{ id: 'faq' }] }
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: running } })
    api.readSiteImport.mockResolvedValue({ status: 200, data: ready })
    const ui = renderController()

    await waitFor(() => expect(ui.current.importState.record).toEqual({ ...ready, project: SCOPE.project }))
    expect(ui.current.importState.pollError).toBeNull()
  })

  it('says when it can be tried again after a 429, and keeps the site’s own import in the banner', async () => {
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: { siteId: 12, project: 'elpariente', id: 'a3', status: 'applied' }, nextImportAt: '2026-11-27T10:00:00Z' } })
    api.startSiteImport.mockResolvedValue({ status: 429, data: { detail: { code: 'site_import.rate_limited', retryAt: '2026-11-27T10:00:00Z' } } })
    const ui = renderController()
    await waitFor(() => expect(ui.current.importState.loading).toBe(false))
    await act(async () => { await ui.current.startImport('https://old.example/') })
    expect(ui.current.starting).toEqual({ busy: false, error: 'rate_limited', retryAt: '2026-11-27T10:00:00Z' })
    expect(ui.current.importState.record.id).toBe('a3')
  })

  it('classifies the other refusals of a start', async () => {
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: null } })
    const ui = renderController()
    await waitFor(() => expect(ui.current.importState.loading).toBe(false))
    for (const [status, error] of [[400, 'invalid_url'], [403, 'denied'], [500, 'failed'], [0, 'failed']]) {
      api.startSiteImport.mockResolvedValue({ status, data: null })
      await act(async () => { await ui.current.startImport('https://old.example/') })
      expect(ui.current.starting.error).toBe(error)
    }
  })

  it('stops following a running import that stops answering, without calling it failed, and follows it again on request', async () => {
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: { siteId: 12, project: 'elpariente', id: 'a4', status: 'running' } } })
    api.readSiteImport.mockResolvedValue({ status: 0, data: null })
    const ui = renderController()
    await waitFor(() => expect(ui.current.importState.pollError).toBe('unreachable'))
    expect(ui.current.importState.record.status).toBe('running')
    expect(api.readSiteImport.mock.calls.length).toBe(5)

    api.readSiteImport.mockResolvedValue({ status: 200, data: { siteId: 12, project: 'elpariente', id: 'a4', status: 'ready', items: [] } })
    act(() => { ui.current.retryPoll() })
    await waitFor(() => expect(ui.current.importState.record.status).toBe('ready'))
    expect(ui.current.importState.pollError).toBe(null)
  })

  it('says the session expired on a 401 or 403 of the polling', async () => {
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: { siteId: 12, project: 'elpariente', id: 'a4', status: 'running' } } })
    api.readSiteImport.mockResolvedValue({ status: 401, data: null })
    const ui = renderController()
    await waitFor(() => expect(ui.current.importState.pollError).toBe('session'))
    expect(ui.current.importState.record.status).toBe('running')
    expect(api.readSiteImport.mock.calls.length).toBe(1)
  })

  it('applies the approvals and reports what the service answers', async () => {
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: { siteId: 12, project: 'elpariente', id: 'a5', status: 'ready', items: [] } } })
    const onApplied = vi.fn()
    const ui = renderController({ onApplied })
    await waitFor(() => expect(ui.current.importState.record?.id).toBe('a5'))
    const approvals = [{ itemId: 'page:our-story', confirmOverwrite: true }, { itemId: 'faq' }]

    api.applySiteImport.mockResolvedValueOnce({ status: 409, data: { status: 'images_pending', imageProgress: { total: 4, stored: 3, pending: 1 }, itemIds: ['page:our-story'] } })
    await act(async () => { await ui.current.applyImport(approvals) })
    expect(api.applySiteImport).toHaveBeenCalledWith('http://service', 'tok', 'a5', { ...SCOPE, siteId: 12 }, approvals)
    expect(ui.current.applying.imagesPending).toEqual({ total: 4, stored: 3, pending: 1, itemIds: ['page:our-story'] })
    expect(onApplied).not.toHaveBeenCalled()

    // A 200 with results is an end even when the import is not applied as a whole: the import stays open for what is left
    api.applySiteImport.mockResolvedValueOnce({ status: 200, data: { status: 'partial', results: [{ itemId: 'faq', status: 'applied', code: 'ok' }, { itemId: 'hours', status: 'skipped', code: 'not_empty' }] } })
    await act(async () => { await ui.current.applyImport(approvals) })
    expect(ui.current.applying.results).toHaveLength(2)
    expect(ui.current.applying.imagesPending).toBe(null)
    expect(ui.current.importState.record.status).toBe('ready')
    expect(onApplied).toHaveBeenCalledTimes(1)

    // Everything skipped is an end too, and writes nothing
    api.applySiteImport.mockResolvedValueOnce({ status: 200, data: { status: 'skipped', results: [{ itemId: 'faq', status: 'skipped', code: 'not_empty' }] } })
    await act(async () => { await ui.current.applyImport(approvals) })
    expect(ui.current.applying.results).toEqual([{ itemId: 'faq', status: 'skipped', code: 'not_empty' }])
    expect(onApplied).toHaveBeenCalledTimes(1)

    api.applySiteImport.mockResolvedValueOnce({ status: 200, data: { status: 'applied', results: [{ itemId: 'faq', status: 'applied' }] } })
    await act(async () => { await ui.current.applyImport(approvals) })
    expect(ui.current.applying.results).toEqual([{ itemId: 'faq', status: 'applied' }])
    expect(ui.current.applying.imagesPending).toBe(null)
    expect(ui.current.importState.record.status).toBe('applied')
    expect(onApplied).toHaveBeenCalledTimes(2)

    api.applySiteImport.mockResolvedValueOnce({ status: 502, data: null })
    await act(async () => { await ui.current.applyImport(approvals) })
    expect(ui.current.applying.error).toBe(true)
  })

  it.each([[88, 'elpariente'], [88, undefined], [12, 'another']])('rejects another scope (%s, %s)', async (siteId, project) => {
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: null } })
    const ui = renderController()
    await waitFor(() => expect(ui.current.importState.loading).toBe(false))
    api.readSiteImport.mockResolvedValue({ status: 200, data: { id: 'zz', siteId, project, status: 'ready' } })
    let result
    await act(async () => { result = await ui.current.loadImport('zz') })
    expect(result).toEqual({ ok: false, notFound: true })
    expect(ui.current.importState.record).toBeNull()
  })

  it('reads an import by its id', async () => {
    api.readLatestSiteImport.mockResolvedValue({ status: 200, data: { import: null } })
    const ui = renderController()
    await waitFor(() => expect(ui.current.importState.loading).toBe(false))
    api.readSiteImport.mockResolvedValueOnce({ status: 404, data: null })
    let answer
    await act(async () => { answer = await ui.current.loadImport('zz') })
    expect(answer).toEqual({ ok: false, notFound: true })
    api.readSiteImport.mockResolvedValueOnce({ status: 200, data: { siteId: 12, project: 'elpariente', id: 'zz', status: 'ready', items: [] } })
    await act(async () => { answer = await ui.current.loadImport('zz') })
    expect(answer.ok).toBe(true)
    expect(ui.current.importState.record.id).toBe('zz')
  })
})
