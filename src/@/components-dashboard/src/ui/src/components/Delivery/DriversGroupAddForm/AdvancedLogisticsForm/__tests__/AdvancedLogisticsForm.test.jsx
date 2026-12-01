/* eslint-disable import/first */
// the start status of the add form's advanced logistics is the Product radio group (arrows, Home and End are its own)
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback]
}))
vi.mock('../../../DriversGroupOrders', () => ({ DriversGroupOrders: () => null }))
vi.mock('../../../DriversGroupAutoassign', () => ({ DriversGroupAutoassign: () => null }))
vi.mock('../../../DriversMarkAsBusy', () => ({ DriversMarkAsBusy: () => null }))

import { AdvancedLogisticsForm } from '..'

const draw = (props = {}) => {
  const handlers = { handleChangesState: vi.fn(), handleLogistic: vi.fn() }
  render(<AdvancedLogisticsForm driversGroupState={{}} changesState={{}} useAdvanced {...handlers} {...props} />)
  return handlers
}

afterEach(cleanup)

describe('AdvancedLogisticsForm', () => {
  it('the checkbox turns the advanced logistics on and off through the controller', async () => {
    const { handleLogistic } = draw({ useAdvanced: false })
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Use advanced logistics' }))
    expect(handleLogistic).toHaveBeenCalledWith(true)
  })

  it('shows the status the group has, until another is chosen in this form', () => {
    draw({ driversGroupState: { driversGroup: { orders_group_start_in_status: 4 } } })
    expect(screen.getByRole('radio', { name: 'Preparation completed' })).toHaveAttribute('aria-checked', 'true')
    cleanup()
    draw({ driversGroupState: { driversGroup: { orders_group_start_in_status: 4 } }, changesState: { orders_group_start_in_status: 7 } })
    expect(screen.getByRole('radio', { name: 'Accepted by the business' })).toHaveAttribute('aria-checked', 'true')
  })

  it('choosing a status hands it to the form state', async () => {
    const { handleChangesState } = draw()
    await userEvent.click(screen.getByRole('radio', { name: 'Preparation completed' }))
    expect(handleChangesState).toHaveBeenCalledWith({ orders_group_start_in_status: 4 })
  })
})
