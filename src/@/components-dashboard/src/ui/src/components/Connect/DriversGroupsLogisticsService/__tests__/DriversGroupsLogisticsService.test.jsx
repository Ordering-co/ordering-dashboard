/* eslint-disable import/first */
// the start-status choice of a drivers group is the Product RadioGroup. The nested auto-assign service and the controller
// are stubbed; the radios are the real ones.
import React from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {} }, (_key, fallback) => fallback]
}))
vi.mock('../../DriversGroupAutoassignService', () => ({ DriversGroupAutoassignService: () => null }))
vi.mock('../../../hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 1400 }) }))

import { DriversGroupsLogisticsService } from '..'

const mount = (props = {}) => renderWithProviders(
  <DriversGroupsLogisticsService
    driversGroupState={{ driversGroup: { id: 3, orders_group_start_in_status: 7 } }}
    changesState={{}}
    handleChangesState={vi.fn()}
    handleParentSidebarMove={vi.fn()}
    {...props}
  />
)

describe('DriversGroupsLogisticsService', () => {
  it('shows the saved start status as the chosen radio', () => {
    mount()
    const group = screen.getByRole('radiogroup', { name: 'When should this automatic assignment process begin?' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Accepted by the business' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Ready for pickup' })).not.toBeChecked()
  })

  it('shows the pending change over the saved value and reports the new status', async () => {
    const user = userEvent.setup()
    const handleChangesState = vi.fn()
    mount({ changesState: { orders_group_start_in_status: 4 }, handleChangesState })
    expect(screen.getByRole('radio', { name: 'Ready for pickup' })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: 'Accepted by the business' }))
    expect(handleChangesState).toHaveBeenCalledWith({ orders_group_start_in_status: 7 })
  })
})
