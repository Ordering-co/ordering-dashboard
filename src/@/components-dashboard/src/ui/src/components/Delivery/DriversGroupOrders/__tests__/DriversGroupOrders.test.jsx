/* eslint-disable import/first */
import React from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  DriversGroupOrders: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

import { DriversGroupOrders } from '..'

const draw = (props = {}) => {
  const handlers = {
    handleChangesState: vi.fn(),
    handleChangeMaxTimeBetweenOrder: vi.fn(),
    handleChangeMaxTimeBetweenBusiness: vi.fn(),
    handleChangeMaxTimeBetweenDelivery: vi.fn(),
    onChangeNumberInput: vi.fn()
  }
  renderWithProviders(
    <DriversGroupOrders
      curDriversGroup={{ orders_group_max_orders: 4 }}
      changesState={{}}
      maxTimeBetweenOrder={{ hour: 0, minute: 0, second: 0 }}
      maxTimeBetweenBusiness={{}}
      maxTimeBetweenDelivery={{}}
      {...handlers}
      {...props}
    />
  )
  return handlers
}

describe('DriversGroupOrders on Product fields', () => {
  it('a number field sends its name and the text', async () => {
    const { onChangeNumberInput } = draw()
    await userEvent.type(screen.getByRole('textbox', { name: 'Maximum number of orders' }), '2')
    expect(onChangeNumberInput).toHaveBeenLastCalledWith('orders_group_max_orders', '42')
  })

  it('the time parts send the text and the part, and minutes keep their two digits limit', async () => {
    const { handleChangeMaxTimeBetweenOrder } = draw()
    await userEvent.type(screen.getByRole('textbox', { name: 'Seconds' }), '7')
    expect(handleChangeMaxTimeBetweenOrder).toHaveBeenLastCalledWith('07', 'second')
    expect(screen.getByRole('textbox', { name: 'Seconds' })).toHaveAttribute('maxlength', '2')
  })

  it('the maps API checkbox saves the boolean, is described by its hint, and the hint link opens in a new tab', async () => {
    const { handleChangesState } = draw()
    const checkbox = screen.getByRole('checkbox', { name: 'Use maps api' })
    expect(checkbox).toHaveAccessibleDescription(/extra charges.*Go to Google Console/)
    await userEvent.click(checkbox)
    expect(handleChangesState).toHaveBeenCalledWith({ orders_group_use_maps_api: true })
    expect(screen.getByRole('link', { name: 'Go to Google Console' })).toHaveAttribute('target', '_blank')
  })

  it('reads a 1 from the API as checked (Product checkboxes are checked only with true)', () => {
    draw({ curDriversGroup: { orders_group_max_orders: 4, orders_group_use_maps_api: 1 } })
    expect(screen.getByRole('checkbox', { name: 'Use maps api' })).toHaveAttribute('aria-checked', 'true')
  })
})
