import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// The controller is a stub that hands the UI the state the real one keeps (zones, loading, the page) and the methods it calls.
const mocks = vi.hoisted(() => ({ list: null, pagination: null, getDeliveryzones: null, setPaginationProps: null }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback],
  DeliveryzoneList: ({ UIComponent, ...props }) => (
    <UIComponent
      {...props}
      deliveryzoneList={mocks.list}
      paginationProps={mocks.pagination}
      getDeliveryzones={mocks.getDeliveryzones}
      setPaginationProps={mocks.setPaginationProps}
    />
  )
}))

import { EnterprisePromotionDeliveryzones } from '../index'

const ZONES = [
  { id: 1, name: 'North', minimum: 5, price: 2 },
  { id: 2, name: 'South', minimum: 8, price: 3 }
]

const setup = ({ list = { loading: false, zones: ZONES }, pagination = { currentPage: 1, pageSize: 10, totalPages: 1, totalItems: 2, from: 1, to: 2 }, promotion = {}, changes = {} } = {}) => {
  mocks.list = list
  mocks.pagination = pagination
  mocks.getDeliveryzones = vi.fn()
  mocks.setPaginationProps = vi.fn()
  const handleChangeItem = vi.fn()
  const onClickDone = vi.fn()
  renderWithProviders(
    <EnterprisePromotionDeliveryzones
      promotionState={{ promotion }}
      formState={{ changes }}
      handleChangeItem={handleChangeItem}
      onClickDone={onClickDone}
    />
  )
  return { handleChangeItem, onClickDone }
}

describe('EnterprisePromotionDeliveryzones', () => {
  it('lists the zones with their minimum and price and ticks the ones the promotion has', () => {
    setup({ promotion: { delivery_zones: [{ id: 2 }] } })
    expect(screen.getByRole('checkbox', { name: 'North' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('checkbox', { name: 'South' })).toHaveAttribute('aria-checked', 'true')
    const row = screen.getByRole('checkbox', { name: 'South' }).closest('tr')
    expect(within(row).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['South', '8', '3'])
  })

  it('stages the ids: the stored ones plus the one ticked, or without the one cleared', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = setup({ promotion: { delivery_zones: [{ id: 2 }] } })
    await user.click(screen.getByRole('checkbox', { name: 'North' }))
    expect(handleChangeItem).toHaveBeenLastCalledWith({ delivery_zones: [2, 1] })
    await user.click(screen.getByRole('checkbox', { name: 'South' }))
    expect(handleChangeItem).toHaveBeenLastCalledWith({ delivery_zones: [] })
  })

  it('a staged list wins over the stored one', () => {
    setup({ promotion: { delivery_zones: [{ id: 2 }] }, changes: { delivery_zones: [1] } })
    expect(screen.getByRole('checkbox', { name: 'North' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('checkbox', { name: 'South' })).toHaveAttribute('aria-checked', 'false')
  })

  it('while it loads it paints skeleton rows and says so, with no checkbox', () => {
    setup({ list: { loading: true, zones: [] } })
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    expect(document.querySelectorAll('.odc-skeleton').length).toBeGreaterThan(0)
  })

  it('Next asks the controller for the next page with the same page size', async () => {
    const user = userEvent.setup()
    setup({ pagination: { currentPage: 1, pageSize: 10, totalPages: 3, totalItems: 25, from: 1, to: 2 } })
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Showing 1–2 of 25')
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(mocks.getDeliveryzones).toHaveBeenCalledWith(2, 10)
  })

  it('uses the API page count to bound a direct jump even when the request size differs', async () => {
    const user = userEvent.setup()
    setup({ pagination: { currentPage: 1, pageSize: 10, totalPages: 3, totalItems: 217, from: 1, to: 108 } })
    const field = screen.getByRole('textbox', { name: 'Page' })
    await user.clear(field)
    await user.type(field, '99{Enter}')
    expect(mocks.getDeliveryzones).toHaveBeenCalledExactlyOnceWith(3, 10)
  })

  it('the range is the one the API reports, not the one the page size implies', () => {
    // page 2 with the size the controller asks for (`10` + `8` = 108 rows) would read «11–118» from the foot's own count
    setup({ list: { loading: false, zones: ZONES }, pagination: { currentPage: 2, pageSize: 10, totalPages: 3, totalItems: 110, from: 109, to: 110 } })
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Showing 109–110 of 110')
  })

  it('without from/to from the API the range falls back to the foot\'s own count', () => {
    setup({ pagination: { currentPage: 1, pageSize: 10, totalPages: 1, totalItems: 2 } })
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Showing 1–2 of 2')
  })

  it('on the last page Next is off', () => {
    setup({ pagination: { currentPage: 3, pageSize: 10, totalPages: 3, totalItems: 25, from: 21, to: 25 } })
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
  })

  it('with no zones there is no foot at all', () => {
    setup({ list: { loading: false, zones: [] } })
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).toBeNull()
  })

  it('Done calls onClickDone', async () => {
    const user = userEvent.setup()
    const { onClickDone } = setup()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClickDone).toHaveBeenCalledTimes(1)
  })
})
