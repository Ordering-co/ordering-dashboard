/* eslint-disable import/first */
// the zone dropdown list on Product pieces (Checkbox, Menu, ConfirmDialog, Pagination, Sheet). Same calls as before:
// select one or all, edit, delete after confirming, open the detail panel.
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({ useLanguage: () => [{}, (_key, fallback) => fallback] }))
vi.mock('../../../Shared', () => ({ CitySelector: () => null }))
vi.mock('../../CountrySelector', () => ({ CountrySelector: () => null }))
vi.mock('../../ZoneDropdownDetails', () => ({ ZoneDropdownDetails: ({ zoneDropdown }) => <div data-testid='detail'>{zoneDropdown?.name}</div> }))

import { DropdownOptionList } from '../index'

const options = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, name: `Zone ${i + 1}`, enabled: true, city_id: 1, city: { country_id: 1 } }))

const Search = () => <output data-testid='search'>{useLocation().search}</output>

const setup = (props = {}) => {
  const handlers = {
    handleDeleteZone: vi.fn(),
    handleOpenZoneDropdownDetails: vi.fn(),
    handleCheckboxZoneClick: vi.fn(),
    handleAllCheckboxZoneClick: vi.fn(),
    handleUpdateDropdown: vi.fn(),
    setSelectedZoneDropdown: vi.fn(),
    setOpenZonedropdown: vi.fn()
  }
  renderWithProviders(
    <MemoryRouter>
      <Search />
      <DropdownOptionList
        dropdownOptionsState={{ loading: false, options }}
        countriesState={{ loading: false, countries: [] }}
        selectedZoneList={[]}
        selectedZoneDropdown={null}
        {...handlers}
        {...props}
      />
    </MemoryRouter>
  )
  return handlers
}

describe('DropdownOptionList', () => {
  it('shows ten rows with a footer that counts all of them, and pages on', async () => {
    setup()
    expect(screen.getByText('Zone 10')).toBeInTheDocument()
    expect(screen.queryByText('Zone 11')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByText('Zone 11')).toBeInTheDocument()
  })

  it('loads as busy skeleton rows, without table rows', () => {
    setup({ dropdownOptionsState: { loading: true, options: [] } })
    expect(document.querySelectorAll('[aria-busy="true"] .odc-skeleton').length).toBeGreaterThan(0)
    expect(screen.queryByText('Zone 1')).toBeNull()
  })

  it('selects a zone and all zones through named checkboxes', async () => {
    const { handleCheckboxZoneClick, handleAllCheckboxZoneClick } = setup()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Zone 2' }))
    expect(handleCheckboxZoneClick).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all' }))
    expect(handleAllCheckboxZoneClick).toHaveBeenCalledTimes(1)
  })

  it('deletes only after the confirmation', async () => {
    const { handleDeleteZone } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Actions: Zone 3' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(handleDeleteZone).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Are you sure to delete this zone?')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(handleDeleteZone).toHaveBeenCalledWith(3)
  })

  it('«Edit» and «Add new zone dropdown» ask for the detail panel', async () => {
    const { handleOpenZoneDropdownDetails } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Actions: Zone 1' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }))
    expect(handleOpenZoneDropdownDetails).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
    await userEvent.click(screen.getByRole('button', { name: 'Add new zone dropdown' }))
    expect(handleOpenZoneDropdownDetails).toHaveBeenLastCalledWith(null)
  })

  it('renders the detail in a sheet while openZoneDropdown is set', async () => {
    setup({ openZoneDropdown: true, selectedZoneDropdown: options[0] })
    expect(await screen.findByRole('dialog', { name: 'Zone 1' })).toContainElement(screen.getByTestId('detail'))
  })

  // The menu items live in a portal but bubble through React to the row, which opens the detail sheet and sets ?zone=.
  it('choosing Delete in the row menu opens only the confirmation, not the detail sheet or ?zone=', async () => {
    const { handleOpenZoneDropdownDetails } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Actions: Zone 3' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    expect(handleOpenZoneDropdownDetails).not.toHaveBeenCalled()
    expect(screen.getByTestId('search')).toHaveTextContent('')
  })

  it('choosing Edit in the row menu asks for the detail once and does not set ?zone= from the row', async () => {
    const { handleOpenZoneDropdownDetails } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Actions: Zone 1' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }))
    expect(handleOpenZoneDropdownDetails).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('search')).toHaveTextContent('')
  })

  it('the row still opens the detail and sets ?zone= when its plain area is clicked', async () => {
    const { handleOpenZoneDropdownDetails } = setup()
    await userEvent.click(screen.getByText('Zone 4', { selector: 'span' }))
    expect(handleOpenZoneDropdownDetails).toHaveBeenCalledWith(expect.objectContaining({ id: 4 }))
    expect(screen.getByTestId('search')).toHaveTextContent('zone=4')
  })

  it('the Enable switch does not open the detail', async () => {
    const { handleOpenZoneDropdownDetails, handleUpdateDropdown } = setup()
    await userEvent.click(document.querySelector('.od-switch'))
    expect(handleUpdateDropdown).toHaveBeenCalledTimes(1)
    expect(handleOpenZoneDropdownDetails).not.toHaveBeenCalled()
  })
})
