/* eslint-disable import/first */
// an order the demo placed (`is_test`) carries a «Test» tag next to its number, in the table and in the cards,
// and a normal order carries none. Same harness as OrdersTable.cards.test.jsx.
import React from 'react'
import { render, screen, within } from '@testing-library/react'
import { ThemeProvider } from 'styled-components'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  configs: {},
  viewOnly: false,
  level: 0,
  lockedStatuses: [],
  addQueryToUrl: vi.fn()
}))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {} }, (_key, text) => text],
  useUtils: () => [{
    parseDate: (date) => String(date),
    parsePrice: (value, { currency } = {}) => `${currency}${Number(value).toFixed(2)}`,
    optimizeImage: (url) => url,
    getTimeAgo: () => '12 min ago'
  }],
  useConfig: () => [{ configs: mocks.configs }],
  useSession: () => [{ user: { level: mocks.level } }],
  useApi: () => [{ project: 'demo' }]
}))
vi.mock('../../../../utils', () => ({
  getCurrenySymbol: () => '$',
  addQueryToUrl: (...args) => mocks.addQueryToUrl(...args),
  getOrderStatusPrefix: (status) => ({ 0: 'Pending', 1: 'Completed by admin', 7: 'Accepted by business' }[status] ?? `Status ${status}`),
  isFinalOrderStatusLocked: (_project, _level, status) => mocks.lockedStatuses.includes(status),
  getUserType: (type) => type === 'readOnlyAdmin' ? mocks.viewOnly : false
}))

import { ConfigFileContext } from '../../../../contexts/ConfigFileContext'
import { OrdersTable } from '..'

const column = (order, visable = true, extra = {}) => ({ visable, title: extra.title ?? '', className: '', draggable: false, colSpan: 1, order, ...extra })
const defaultColumns = () => ({
  slaBar: column(-2, true),
  orderNumber: column(-1),
  dateTime: column(0),
  status: column(2, true, { title: 'Status' }),
  business: column(6, true, { title: 'Business' }),
  customer: column(7, true, { title: 'Customer' }),
  driver: column(8, true, { title: 'Driver' }),
  total: column(15)
})

const makeOrder = (id, extra = {}) => ({
  id,
  status: 0,
  delivery_type: 1,
  delivery_datetime_utc: '2024-05-01 10:30:00',
  created_at: '2024-05-01 10:00:00',
  time_status: 'in_time',
  business: { name: 'Fast Bite', logo: 'logo.png', city: { name: 'New York' } },
  customer: { name: 'Grace', lastname: 'Okafor', cellphone: '555-0100', photo: 'grace.png', orders_count: 3 },
  summary: { total: 35.2 },
  currency: 'USD',
  ...extra
})

const baseProps = (extra = {}) => ({
  orderList: { loading: false, orders: [makeOrder(13792)] },
  pagination: { currentPage: 1, pageSize: 10, total: 1 },
  selectedOrderIds: [],
  groupStatus: 'pending',
  allowColumns: defaultColumns(),
  getPageOrders: vi.fn(),
  handleSelectedOrderIds: vi.fn(),
  setSelectedOrderIds: vi.fn(),
  handleOpenOrderDetail: vi.fn(),
  handleUpdateOrderStatus: vi.fn().mockResolvedValue({ error: false }),
  ...extra
})

const tree = (props) => (
  <ThemeProvider theme={{ colors: {} }}>
    <ConfigFileContext.Provider value={[{ app_internal_name: 'ordering' }]}>
      <OrdersTable {...props} />
    </ConfigFileContext.Provider>
  </ThemeProvider>
)

const renderTable = (extra = {}) => {
  const props = baseProps(extra)
  return { ...render(tree(props)), props }
}

// The cut of the batch: the viewport, not the container.
const media = { narrow: true, listeners: new Set() }
const installMatchMedia = () => {
  window.matchMedia = vi.fn((query) => ({
    get matches () { return media.narrow && query === '(max-width: 767px)' },
    media: query,
    addEventListener: (_type, listener) => media.listeners.add(listener),
    removeEventListener: (_type, listener) => media.listeners.delete(listener),
    addListener: (listener) => media.listeners.add(listener),
    removeListener: (listener) => media.listeners.delete(listener)
  }))
}

beforeEach(() => {
  mocks.configs = {}
  mocks.viewOnly = false
  mocks.level = 0
  mocks.lockedStatuses = []
  mocks.addQueryToUrl.mockClear()
  media.narrow = true
  media.listeners.clear()
  installMatchMedia()
})
afterEach(() => {
  delete window.matchMedia
  vi.unstubAllGlobals()
})

describe('· the «Test» tag of a demo order', () => {
  const orders = () => ({ orderList: { loading: false, orders: [makeOrder(13792, { is_test: true }), makeOrder(13793)] }, pagination: { currentPage: 1, pageSize: 10, total: 2 } })

  it('the table puts it beside the number of the test order only', () => {
    media.narrow = false
    renderTable(orders())
    const rows = screen.getAllByRole('row').slice(1)
    expect(within(rows[0]).getByText('#13792')).toBeInTheDocument()
    expect(within(rows[0]).getByText('Test')).toHaveClass('odc-test-tag')
    expect(within(rows[1]).queryByText('Test')).not.toBeInTheDocument()
  })

  it('with the external id on, the number column is the date cell and carries the tag', () => {
    media.narrow = false
    mocks.configs = { change_order_id: { value: '1' } }
    renderTable({ ...orders(), allowColumns: { ...defaultColumns(), orderNumber: column(-1, false) } })
    const rows = screen.getAllByRole('row').slice(1)
    expect(within(rows[0]).getByText('Test')).toBeInTheDocument()
    expect(within(rows[1]).queryByText('Test')).not.toBeInTheDocument()
  })

  it('is_test 0 (a real order the API sent as a number) renders no tag and no stray «0», in the table and in the cards', () => {
    media.narrow = false
    const view = renderTable({ orderList: { loading: false, orders: [makeOrder(13794, { is_test: 0 })] }, pagination: { currentPage: 1, pageSize: 10, total: 1 } })
    const row = screen.getAllByRole('row')[1]
    expect(within(row).queryByText('Test')).not.toBeInTheDocument()
    expect(within(row).queryByText('0')).not.toBeInTheDocument()
    view.unmount()
    media.narrow = true
    renderTable({ orderList: { loading: false, orders: [makeOrder(13794, { is_test: 0 })] }, pagination: { currentPage: 1, pageSize: 10, total: 1 } })
    const card = screen.getByRole('link', { name: 'Order #13794' }).closest('li')
    expect(within(card).queryByText('Test')).not.toBeInTheDocument()
    expect(within(card).queryByText('0')).not.toBeInTheDocument()
  })

  it('is_test 1 is a test order', () => {
    renderTable({ orderList: { loading: false, orders: [makeOrder(13795, { is_test: 1 })] }, pagination: { currentPage: 1, pageSize: 10, total: 1 } })
    expect(screen.getByRole('link', { name: 'Order #13795 (Test)' })).toBeInTheDocument()
  })

  it('the card shows it inside the number, and the card is named «Order #id (Test)»', () => {
    renderTable(orders())
    const test = screen.getByRole('link', { name: 'Order #13792 (Test)' }).closest('li')
    expect(within(test).getByText('Test')).toHaveClass('odc-test-tag')
    const normal = screen.getByRole('link', { name: 'Order #13793' }).closest('li')
    expect(within(normal).queryByText('Test')).not.toBeInTheDocument()
  })
})
