/* eslint-disable import/first */
// The «Results by business» block of a campaign view: what a campaign sold at each business, highest revenue first, paginated. The hook
// that fetches it (useCampaignBusinessStats) has its own tests; here it answers what a test sets, so the states and the page controls are
// what is under test. The Product DataTable, Pagination and EmptyState are the real ones.
import React from 'react'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  stats: null,
  statsCalls: [],
  locale: 'en',
  parsePrice: (value) => `$${Number(value).toFixed(2)}`,
  withPrice: true
}))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {}, language: { code: mocks.locale } }, (_key, text) => text],
  useUtils: () => [mocks.withPrice ? { parsePrice: mocks.parsePrice } : {}]
}))
vi.mock('../useCampaignBusinessStats', () => ({
  useCampaignBusinessStats: (...args) => {
    mocks.statsCalls.push(args)
    return mocks.stats
  }
}))

import { CampaignBusinessResults, hasBusinessResults } from '../CampaignBusinessResults'

const downtown = { business_id: 5, name: 'Downtown', slug: 'downtown', orders_count: 96, orders_total: 2940.2 }
const airport = { business_id: 6, name: 'Airport', slug: 'airport', orders_count: 47, orders_total: 1345.4 }
const campaign = { id: 31, name: 'Win back', contact_type: 'email', sent_count: 1198, orders_count: 143, orders_total: 4285.6 }

const setStats = (patch = {}) => {
  mocks.stats = {
    available: true,
    loading: false,
    error: null,
    rows: [downtown, airport],
    pagination: { currentPage: 1, pageSize: 10, totalItems: 2, totalPages: 1 },
    setPage: vi.fn(),
    setPageSize: vi.fn(),
    reload: vi.fn(),
    ...patch
  }
  return mocks.stats
}

const draw = (record = campaign) => render(<CampaignBusinessResults campaign={record} />)
const rowOf = (name) => screen.getByRole('rowheader', { name }).closest('tr')
const cellsOf = (row) => within(row).getAllByRole('cell').map(cell => cell.textContent)

beforeEach(() => {
  mocks.statsCalls = []
  mocks.locale = 'en'
  mocks.withPrice = true
  setStats()
})
afterEach(() => { cleanup() })

describe('hasBusinessResults', () => {
  it('is true for an email or push campaign that has sent something, or already sold', () => {
    expect(hasBusinessResults({ contact_type: 'email', sent_count: 3 })).toBe(true)
    expect(hasBusinessResults({ contact_type: 'notification', sent_count: 1 })).toBe(true)
    expect(hasBusinessResults({ contact_type: 'email', sent_count: 0, orders_count: 2 })).toBe(true)
    expect(hasBusinessResults({ contact_type: 'email', sent_count: '12' })).toBe(true)
  })

  it('is false for a channel that attributes no orders and for a campaign that has not sent anything', () => {
    expect(hasBusinessResults({ contact_type: 'sms', sent_count: 50, orders_count: 0 })).toBe(false)
    expect(hasBusinessResults({ contact_type: 'webhook', sent_count: 50 })).toBe(false)
    expect(hasBusinessResults({ contact_type: 'email', sent_count: 0, orders_count: 0 })).toBe(false)
    expect(hasBusinessResults({ contact_type: 'email' })).toBe(false)
    expect(hasBusinessResults(undefined)).toBe(false)
  })
})

describe('CampaignBusinessResults', () => {
  it('asks for its campaign, enabled only when the campaign has results', () => {
    draw()
    expect(mocks.statsCalls.at(-1)).toEqual([31, { enabled: true }])
    cleanup()
    draw({ ...campaign, id: 32, sent_count: 0, orders_count: 0 })
    expect(mocks.statsCalls.at(-1)).toEqual([32, { enabled: false }])
  })

  it('draws nothing while the request cannot be made (no results, no session)', () => {
    setStats({ available: false })
    const { container } = draw()
    expect(container).toBeEmptyDOMElement()
  })

  it('a titled block with a table of Business, Orders, Revenue and Share', () => {
    draw()
    const block = screen.getByRole('region', { name: 'Results by business' })
    expect(within(block).getByRole('heading', { name: 'Results by business' })).toBeInTheDocument()
    const table = within(block).getByRole('table', { name: 'Results by business' })
    expect(within(table).getAllByRole('columnheader').map(header => header.textContent)).toEqual(['Business', 'Orders', 'Revenue', 'Share'])
  })

  it('one row per business, in the order the API gave (revenue, highest first), with the name, orders, revenue and share of the campaign', () => {
    draw()
    const rows = screen.getAllByRole('rowheader').map(header => header.textContent)
    expect(rows).toEqual(['Downtown', 'Airport'])
    expect(cellsOf(rowOf('Downtown'))).toEqual(['96', '$2940.20', '69%'])
    expect(cellsOf(rowOf('Airport'))).toEqual(['47', '$1345.40', '31%'])
  })

  it('writes the orders and the share in the number format of the language', () => {
    mocks.locale = 'es'
    setStats({ rows: [{ ...downtown, orders_count: 12400 }] })
    draw()
    expect(cellsOf(rowOf('Downtown'))[0]).toBe('12.400')
    expect(cellsOf(rowOf('Downtown'))[2]).toMatch(/^69\s?%$/)
  })

  it('writes the revenue with the project formatter, and with the locale when the project has none', () => {
    mocks.withPrice = false
    draw()
    expect(cellsOf(rowOf('Downtown'))[1]).toBe('2,940.2')
  })

  it('shows no share (a dash) when the campaign has no revenue to share, and never more than 100%', () => {
    draw({ ...campaign, orders_total: 0 })
    expect(cellsOf(rowOf('Downtown'))[2]).toBe('—')
    cleanup()
    draw({ ...campaign, orders_total: 100 })
    expect(cellsOf(rowOf('Downtown'))[2]).toBe('100%')
  })

  it('a long or unusual business name stays one row header', () => {
    setStats({ rows: [{ ...downtown, name: 'Café Ñandú — Sucursal Centro' }] })
    draw()
    expect(screen.getByRole('rowheader', { name: 'Café Ñandú — Sucursal Centro' })).toBeInTheDocument()
  })
})

describe('CampaignBusinessResults states', () => {
  it('loading: the table is busy, named, and shows no rows', () => {
    setStats({ loading: true, rows: [] })
    draw()
    expect(screen.getByRole('table', { name: 'Results by business' })).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByRole('rowheader', { name: 'Downtown' })).toBeNull()
    expect(screen.queryByText('No orders from this campaign yet.')).toBeNull()
  })

  it('sent but nothing sold: the title stays and a line says there are no orders yet, with no table and no pagination', () => {
    setStats({ rows: [], pagination: { currentPage: 1, pageSize: 10, totalItems: 0, totalPages: 1 } })
    draw()
    expect(screen.getByRole('heading', { name: 'Results by business' })).toBeInTheDocument()
    expect(screen.getByText('No orders from this campaign yet.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).toBeNull()
  })

  it('error: says it, gives the API reason and a Retry that asks again', async () => {
    const stats = setStats({ error: ['Something went wrong'], rows: [] })
    draw()
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent("We couldn't load the results by business.")
    expect(alert).toHaveTextContent('Something went wrong')
    expect(screen.queryByRole('table')).toBeNull()
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(stats.reload).toHaveBeenCalledTimes(1)
  })

  it('an error that arrives as a plain string is read as well', () => {
    setStats({ error: 'Nope', rows: [] })
    draw()
    expect(screen.getByRole('alert')).toHaveTextContent('Nope')
  })

  it('an empty error list is not an error', () => {
    setStats({ error: [] })
    draw()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('table', { name: 'Results by business' })).toBeInTheDocument()
  })
})

describe('CampaignBusinessResults pagination', () => {
  const page = (currentPage, totalItems = 25) => ({ currentPage, pageSize: 10, totalItems, totalPages: Math.ceil(totalItems / 10) })

  it('says which rows are shown and of how many', () => {
    setStats({ rows: Array.from({ length: 10 }, (_, index) => ({ ...downtown, business_id: 100 + index, name: `Business ${index + 1}` })), pagination: page(1) })
    draw()
    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(nav).toHaveTextContent('Showing 1–10 of 25')
    expect(screen.getAllByRole('rowheader')).toHaveLength(10)
  })

  it('Next and Previous ask the hook for the page', async () => {
    const stats = setStats({ pagination: page(2) })
    draw()
    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    await userEvent.click(within(nav).getByRole('button', { name: 'Next page' }))
    expect(stats.setPage).toHaveBeenLastCalledWith(3)
    await userEvent.click(within(nav).getByRole('button', { name: 'Previous page' }))
    expect(stats.setPage).toHaveBeenLastCalledWith(1)
  })

  it('on the first page Previous does nothing and on the last Next does nothing', async () => {
    const stats = setStats({ pagination: page(1) })
    draw()
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Pagination' })).getByRole('button', { name: 'Previous page' }))
    expect(stats.setPage).not.toHaveBeenCalled()
    cleanup()
    const last = setStats({ pagination: page(3) })
    draw()
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Pagination' })).getByRole('button', { name: 'Next page' }))
    expect(last.setPage).not.toHaveBeenCalled()
  })

  it('another page size is told to the hook with the page that keeps the first row in view', async () => {
    const stats = setStats({ pagination: page(1) })
    draw()
    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    await userEvent.click(within(nav).getByRole('button', { name: /Items per page/ }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: '25' }))
    expect(stats.setPageSize).toHaveBeenCalledTimes(1)
    expect(stats.setPageSize.mock.calls[0][0]).toBe(25)
    expect(stats.setPageSize.mock.calls[0][1]).toBe(1)
  })

  it('while the next page loads the foot stays but does nothing (busy)', async () => {
    const stats = setStats({ loading: true, pagination: page(2) })
    draw()
    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(nav).toHaveAttribute('aria-busy', 'true')
    await userEvent.click(within(nav).getByRole('button', { name: 'Next page' }))
    expect(stats.setPage).not.toHaveBeenCalled()
  })
})
