import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))
// the city select is the shared legacy one; only what the form hands it is checked
vi.mock('../../../Shared', () => ({
  CitySelector: ({ defaultValue, handleChangeCity }) => <button type='button' onClick={() => handleChangeCity(7)}>city {String(defaultValue)}</button>
}))

import { ZoneDropdownDetails } from '../index'

const countries = [{ id: 1, name: 'Spain' }]
const zone = { id: 801, name: 'Downtown', enabled: true, city_id: '101', city: { country_id: '1' } }

describe('ZoneDropdownDetails', () => {
  it('sends the typed name, the enabled switch and the city, and saves only with changes', async () => {
    const handleChangesState = vi.fn()
    const handleSaveZone = vi.fn()
    const view = renderWithProviders(
      <ZoneDropdownDetails zoneDropdown={zone} cities={[]} countries={countries} handleChangesState={handleChangesState} changesState={{}} handleSaveZone={handleSaveZone} handleAddZone={vi.fn()} />
    )
    expect(screen.getByRole('heading', { name: 'Zones settings' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Downtown')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()

    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), '!')
    expect(handleChangesState).toHaveBeenLastCalledWith('name', 'Downtown!')
    await userEvent.click(screen.getByRole('switch', { name: 'Enable' }))
    expect(handleChangesState).toHaveBeenLastCalledWith('enabled', false)
    await userEvent.click(screen.getByRole('button', { name: 'city 101' }))
    expect(handleChangesState).toHaveBeenLastCalledWith('city_id', 7)

    view.rerender(
      <ZoneDropdownDetails zoneDropdown={zone} cities={[]} countries={countries} handleChangesState={handleChangesState} changesState={{ name: 'Downtown!' }} handleSaveZone={handleSaveZone} handleAddZone={vi.fn()} />
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(handleSaveZone).toHaveBeenCalled()
  })

  it('hideHeader drops the heading (the Sheet titles it) and keeps the Enable switch', () => {
    renderWithProviders(
      <ZoneDropdownDetails hideHeader zoneDropdown={zone} cities={[]} countries={countries} handleChangesState={vi.fn()} changesState={{}} handleSaveZone={vi.fn()} handleAddZone={vi.fn()} />
    )
    expect(screen.queryByRole('heading', { name: 'Zones settings' })).not.toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Enable' })).toBeInTheDocument()
  })
})
