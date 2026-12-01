/* eslint-disable import/first */
// What a campaign sold at each business, as the hook fetches it: the request (id, page, size, token), the pagination it reports, the
// error and the network failure, and that only the latest request paints. The API and the session are simulated; fetch is a stub.
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  root: 'https://api.test/v400/en/project',
  token: 'secret-token',
  fetch: null
}))

vi.mock('../../../../../../contexts/ApiContext', () => ({ useApi: () => [{ root: mocks.root }] }))
vi.mock('../../../../../../contexts/SessionContext', () => ({ useSession: () => [{ token: mocks.token }] }))

import { useCampaignBusinessStats } from '../useCampaignBusinessStats'

const row = (id) => ({ business_id: id, name: `Business ${id}`, slug: `business-${id}`, orders_count: 10 - id, orders_total: 100 - id })
const answer = (result, pagination, extra = {}) => ({ json: async () => ({ error: false, result, pagination, ...extra }) })
const page = (current, total = 25, size = 10) => ({ current_page: current, page_size: size, total, total_pages: Math.ceil(total / size) })
const urls = () => mocks.fetch.mock.calls.map(call => call[0])

beforeEach(() => {
  mocks.root = 'https://api.test/v400/en/project'
  mocks.token = 'secret-token'
  mocks.fetch = vi.fn(async () => answer([row(1), row(2)], page(1)))
  vi.stubGlobal('fetch', (...args) => mocks.fetch(...args))
})
afterEach(() => { vi.unstubAllGlobals() })

describe('useCampaignBusinessStats', () => {
  it('asks for the first page of the campaign with the session token and reports the rows and the pagination', async () => {
    const { result } = renderHook(() => useCampaignBusinessStats(31))
    expect(result.current.available).toBe(true)
    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(urls()).toEqual(['https://api.test/v400/en/project/marketing_campaigns/31/business_stats?page=1&page_size=10'])
    expect(mocks.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer secret-token')
    expect(mocks.fetch.mock.calls[0][1].method).toBe('GET')
    expect(result.current.rows.map(item => item.name)).toEqual(['Business 1', 'Business 2'])
    expect(result.current.error).toBeNull()
    expect(result.current.pagination).toEqual({ currentPage: 1, pageSize: 10, totalItems: 25, totalPages: 3 })
  })

  it('setPage asks for that page, and keeps the rows it has until the new ones arrive', async () => {
    const { result } = renderHook(() => useCampaignBusinessStats(31))
    await waitFor(() => expect(result.current.loading).toBe(false))
    let release
    mocks.fetch.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve(answer([row(3)], page(2))) }))
    act(() => result.current.setPage(2))
    await waitFor(() => expect(result.current.loading).toBe(true))
    expect(urls().at(-1)).toContain('page=2&page_size=10')
    expect(result.current.rows).toHaveLength(2)
    await act(async () => release())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.rows.map(item => item.name)).toEqual(['Business 3'])
    expect(result.current.pagination.currentPage).toBe(2)
  })

  it('setPageSize asks for the size and the page it is given (the first by default)', async () => {
    const { result } = renderHook(() => useCampaignBusinessStats(31))
    await waitFor(() => expect(result.current.loading).toBe(false))
    act(() => result.current.setPage(3))
    await waitFor(() => expect(urls().at(-1)).toContain('page=3&page_size=10'))
    act(() => result.current.setPageSize(25))
    await waitFor(() => expect(urls().at(-1)).toContain('page=1&page_size=25'))
    act(() => result.current.setPageSize(50, 2))
    await waitFor(() => expect(urls().at(-1)).toContain('page=2&page_size=50'))
  })

  it('another campaign starts again from its first page', async () => {
    const { result, rerender } = renderHook(({ id }) => useCampaignBusinessStats(id), { initialProps: { id: 31 } })
    await waitFor(() => expect(result.current.loading).toBe(false))
    act(() => result.current.setPage(2))
    await waitFor(() => expect(urls().at(-1)).toContain('marketing_campaigns/31/business_stats?page=2'))
    rerender({ id: 32 })
    await waitFor(() => expect(urls().at(-1)).toContain('marketing_campaigns/32/business_stats?page=1'))
  })

  it('an API error is kept as a list of messages, with no rows taken from it', async () => {
    mocks.fetch.mockImplementation(async () => ({ json: async () => ({ error: true, result: ['marketing_campaign.not_found'] }) }))
    const { result } = renderHook(() => useCampaignBusinessStats(31))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toEqual(['marketing_campaign.not_found'])
    expect(result.current.rows).toEqual([])
  })

  it('an error that is one string is wrapped in a list', async () => {
    mocks.fetch.mockImplementation(async () => ({ json: async () => ({ error: true, result: 'Nope' }) }))
    const { result } = renderHook(() => useCampaignBusinessStats(31))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toEqual(['Nope'])
  })

  it('a network failure is an error too, and reload asks again and clears it', async () => {
    mocks.fetch.mockImplementationOnce(async () => { throw new Error('Network down') })
    const { result } = renderHook(() => useCampaignBusinessStats(31))
    await waitFor(() => expect(result.current.error).toEqual(['Network down']))
    expect(result.current.loading).toBe(false)
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.error).toBeNull())
    await waitFor(() => expect(result.current.rows).toHaveLength(2))
    expect(mocks.fetch).toHaveBeenCalledTimes(2)
  })

  it('a response without pagination counts what it holds', async () => {
    mocks.fetch.mockImplementation(async () => answer([row(1), row(2), row(3)], undefined))
    const { result } = renderHook(() => useCampaignBusinessStats(31))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.pagination).toEqual({ currentPage: 1, pageSize: 10, totalItems: 3, totalPages: 1 })
  })

  it('only the latest request paints: a slow answer to an older page is dropped', async () => {
    const { result } = renderHook(() => useCampaignBusinessStats(31))
    await waitFor(() => expect(result.current.loading).toBe(false))
    let releaseSlow
    mocks.fetch
      .mockImplementationOnce(() => new Promise(resolve => { releaseSlow = () => resolve(answer([row(8)], page(2))) }))
      .mockImplementationOnce(async () => answer([row(9)], page(3)))
    act(() => result.current.setPage(2))
    await waitFor(() => expect(urls().at(-1)).toContain('page=2'))
    act(() => result.current.setPage(3))
    await waitFor(() => expect(result.current.rows.map(item => item.name)).toEqual(['Business 9']))
    await act(async () => releaseSlow())
    expect(result.current.rows.map(item => item.name)).toEqual(['Business 9'])
    expect(result.current.pagination.currentPage).toBe(3)
  })

  it.each([
    ['disabled by the host', () => useCampaignBusinessStats(31, { enabled: false })],
    ['no campaign yet', () => useCampaignBusinessStats(undefined)],
    ['an empty campaign id', () => useCampaignBusinessStats('')]
  ])('asks nothing and is not available when %s', async (_name, hook) => {
    const { result } = renderHook(hook)
    expect(result.current.available).toBe(false)
    expect(result.current.loading).toBe(false)
    await act(async () => {})
    expect(mocks.fetch).not.toHaveBeenCalled()
  })

  it('asks nothing without a session token or without the API root', async () => {
    mocks.token = undefined
    const { result, unmount } = renderHook(() => useCampaignBusinessStats(31))
    expect(result.current.available).toBe(false)
    unmount()
    mocks.token = 'secret-token'
    mocks.root = undefined
    const second = renderHook(() => useCampaignBusinessStats(31))
    expect(second.result.current.available).toBe(false)
    await act(async () => {})
    expect(mocks.fetch).not.toHaveBeenCalled()
  })
})
