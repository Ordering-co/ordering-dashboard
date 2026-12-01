/* eslint-disable import/first */
import React from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from 'styled-components'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback]
}))

import { DriversMarkAsBusy } from '..'

const images = { images: { order: {} } }

describe('DriversMarkAsBusy on Product fields', () => {
  it('keeps the field name and turns the text into a number for the state', async () => {
    const handleChangesState = vi.fn()
    renderWithProviders(<ThemeProvider theme={images}><DriversMarkAsBusy curDriversGroup={{ autoassign_max_orders: 2 }} changesState={{}} handleChangesState={handleChangesState} /></ThemeProvider>)
    await userEvent.type(screen.getByRole('textbox', { name: 'Maximum amount of orders per drivers' }), '5')
    expect(handleChangesState).toHaveBeenLastCalledWith({ autoassign_max_orders: 25 })
  })

  it('Advanced options opens the eight per-status fields, each named by its status', async () => {
    const handleChangesState = vi.fn()
    renderWithProviders(<ThemeProvider theme={images}><DriversMarkAsBusy curDriversGroup={{}} changesState={{}} handleChangesState={handleChangesState} /></ThemeProvider>)
    expect(screen.queryByRole('textbox', { name: 'Pending' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: /Advanced Options/ }))
    expect(screen.getAllByRole('textbox')).toHaveLength(9)
    await userEvent.type(screen.getByRole('textbox', { name: 'Pending' }), '3')
    expect(handleChangesState).toHaveBeenLastCalledWith({ autoassign_max_in_pending: 3 })
  })
})
