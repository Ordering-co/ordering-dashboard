import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// the countries/cities screen on Product pieces. The controller is a stand-in that hands the screen its props;
// the screen, its table, Sheet, dialogs and the city form are the real ones. What is checked is what the screen sends back.
const mocks = vi.hoisted(() => ({ props: null }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  PlaceList: ({ UIComponent }) => <UIComponent {...mocks.props} />
}))
vi.mock('../../../../contexts/InfoShareContext', () => ({
  useInfoShare: () => [{ isCollapse: false }, { handleMenuCollapse: vi.fn() }]
}))
vi.mock('../../DropdownOptionList', () => ({ DropdownOptionList: () => null }))

import { PlaceListing } from '../index'

const countries = [
  { id: 1, name: 'Spain', code: 'ES', enabled: true, cities: [{ id: 10, name: 'Madrid', country_id: 1, enabled: true }, { id: 11, name: 'Sevilla', country_id: 1, enabled: false }] },
  { id: 2, name: 'Mexico', code: 'MX', enabled: true, cities: [{ id: 20, name: 'Puebla', country_id: 2, enabled: true }] }
]

const setup = (overrides = {}) => {
  mocks.props = {
    countriesState: { countries, loading: false, error: null },
    cityManagerList: { users: [] },
    actionState: { loading: false, error: null },
    handleUpdateCountry: vi.fn(),
    handleAddCountry: vi.fn(),
    selectedCountries: [],
    setSelectedCountries: vi.fn(),
    handleDeleteCountry: vi.fn(),
    handleUpdateCity: vi.fn(),
    handleDeleteCity: vi.fn(),
    selectedCity: null,
    setSelectedCity: vi.fn(),
    handleChangesState: vi.fn(),
    changesState: {},
    handleSaveCity: vi.fn(),
    handleAddCity: vi.fn(),
    openCity: false,
    setOpenCity: vi.fn(),
    selectedCityList: [],
    handleCheckboxClick: vi.fn(),
    handleAllCheckboxClick: vi.fn(),
    handleSeveralDeleteCities: vi.fn(),
    handleSeveralDeleteCountries: vi.fn(),
    dropdownOptionsState: {},
    cleanChagesState: vi.fn(),
    selectedZoneList: [],
    avoidExpand: true,
    ...overrides
  }
  renderWithProviders(<PlaceListing />, { initialEntries: ['/settings?category=places'] })
  return mocks.props
}

const openCities = async () => {
  await userEvent.click(screen.getByRole('tab', { name: 'Cities' }))
  await screen.findByText('Madrid')
}

describe('PlaceListing on Product pieces', () => {
  it('lists the countries first and the cities in their own tab, with no zones tab', async () => {
    setup()
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Countries', 'Cities'])
    expect(screen.getByText('Spain')).toBeInTheDocument()
    await openCities()
    expect(screen.getByText('Puebla')).toBeInTheDocument()
  })

  it('opens the city in a Sheet titled «City settings» when its row is clicked', async () => {
    const props = setup()
    await openCities()
    await userEvent.click(screen.getByText('Sevilla'))
    expect(props.setSelectedCity).toHaveBeenCalledWith(expect.objectContaining({ id: 11 }))
    expect(props.setOpenCity).toHaveBeenCalledWith(true)
  })

  it('sends the enabled switch of a city with its country, id and value', async () => {
    const props = setup()
    await openCities()
    await userEvent.click(screen.getByRole('switch', { name: 'Enable: Sevilla' }))
    expect(props.handleUpdateCity).toHaveBeenCalledWith(1, 11, { enabled: true })
  })

  it('asks before it deletes a city, and sends the delete only after the confirmation', async () => {
    const props = setup()
    await openCities()
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Madrid' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))

    const dialog = await screen.findByRole('alertdialog', { name: 'Are you sure to delete this city?' })
    expect(props.handleDeleteCity).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(props.handleDeleteCity).toHaveBeenCalledWith(1, 10)
  })

  it('selects cities through the table and deletes the selected ones from the header', async () => {
    const props = setup({ selectedCityList: [{ id: 10, name: 'Madrid', country_id: 1 }] })
    await openCities()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Sevilla' }))
    expect(props.handleCheckboxClick).toHaveBeenCalledWith(expect.objectContaining({ id: 11 }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(props.handleSeveralDeleteCities).toHaveBeenCalled()
  })

  it('filters the cities by what is typed in the search', async () => {
    setup()
    await openCities()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'pue')
    await waitFor(() => expect(screen.queryByText('Madrid')).toBeNull())
    expect(screen.getByText('Puebla')).toBeInTheDocument()
  })

  it('draws the city form in the Sheet and adds a city with the typed name', async () => {
    const props = setup({ openCity: true, changesState: { name: 'Lima', country_id: 2 } })
    const dialog = await screen.findByRole('dialog', { name: 'City settings' })
    expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue('Lima')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add' }))
    expect(props.handleAddCity).toHaveBeenCalled()
  })

  it('shows the error of an action in an alert dialog', async () => {
    setup({ actionState: { loading: false, error: ['Name already used'] } })
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Name already used')).toBeInTheDocument()
  })
})
