import React, { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { SettingsHubFormContext } from '../../SettingsHubForm/SettingsHubFormContext'

// The country list and its panel, the way the Settings hub mounts them (category=places). The list, its Sheet, the dialogs and the
// form are the real Product pieces; only the language is a stand-in.
vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))

import { CountriesList } from '../index'
import { CountryDetails } from '../../CountryDetails'

const countries = () => [
  { id: 1, name: 'Spain', code: 'ES', enabled: true, cities: [] },
  { id: 2, name: 'Mexico', code: 'MX', enabled: false, cities: [] }
]

const Harness = ({ list = countries(), actionState = { loading: false, error: null }, onUpdate = vi.fn(), onDelete = vi.fn() }) => {
  const [state, setState] = useState({ countries: list, loading: false, error: null })
  const [selected, setSelected] = useState([])
  return (
    <CountriesList
      actionState={actionState}
      countriesState={state}
      handleUpdateCountry={onUpdate}
      handleAddCountry={(values) => setState(prev => ({ ...prev, countries: [...prev.countries, { id: 3, enabled: true, cities: [], ...values }] }))}
      handleDeleteCountry={onDelete}
      selectedCountries={selected}
      setSelectedCountries={setSelected}
    />
  )
}

const panel = () => screen.queryByRole('dialog')

describe('CountriesList and its panel: focus', () => {
  it('moves the focus into the panel when «Add new country» opens it, and gives it back on Esc', async () => {
    renderWithProviders(<Harness />, { initialEntries: ['/settings?group=locations&category=places'] })
    const opener = screen.getByRole('button', { name: 'Add new country' })
    await userEvent.click(opener)

    const title = await screen.findByRole('heading', { name: 'Add new country' })
    expect(title).toBeInTheDocument()
    await waitFor(() => expect(panel()).toContainElement(document.activeElement))

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(panel()).toBeNull())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add new country' })).toHaveFocus())
  })

  it('moves the focus into the panel of a country and brings it back to that country\'s row on Esc', async () => {
    renderWithProviders(<Harness />, { initialEntries: ['/settings?group=locations&category=places'] })
    await userEvent.click(screen.getByText('Mexico'))

    await screen.findByRole('heading', { name: 'Country settings' })
    await waitFor(() => expect(panel()).toContainElement(document.activeElement))

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(panel()).toBeNull())
    await waitFor(() => expect(screen.getByText('Mexico').closest('tr')).toHaveFocus())
  })

  it('does not take the focus from a control the user went to by closing the panel', async () => {
    renderWithProviders(
      <div>
        <button type='button'>Elsewhere</button>
        <Harness />
      </div>,
      { initialEntries: ['/settings?group=locations&category=places'] }
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add new country' }))
    await screen.findByRole('heading', { name: 'Add new country' })
    // the page behind is inert while the panel is open: the focus can only be given to a control once it closes
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(panel()).toBeNull())
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    elsewhere.focus()
    expect(elsewhere).toHaveFocus()
  })
})

describe('CountriesList actions', () => {
  it('sends the enabled switch of a country with its id and value', async () => {
    const onUpdate = vi.fn()
    renderWithProviders(<Harness onUpdate={onUpdate} />, { initialEntries: ['/settings?group=locations&category=places'] })
    await userEvent.click(screen.getByRole('switch', { name: 'Enable: Mexico' }))
    expect(onUpdate).toHaveBeenCalledWith(2, { enabled: true })
  })

  it('asks before it deletes, and sends the delete only after the confirmation', async () => {
    const onDelete = vi.fn()
    renderWithProviders(<Harness onDelete={onDelete} />, { initialEntries: ['/settings?group=locations&category=places'] })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Spain' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Are you sure to delete this Country?' })
    expect(onDelete).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledWith(1)
  })
})

describe('CountryDetails and the hub guard', () => {
  const renderPanel = (props = {}) => {
    const report = vi.fn()
    const country = { id: 1, name: 'Spain', code: 'ES', enabled: true }
    const view = renderWithProviders(
      <SettingsHubFormContext.Provider value={{ product: true, report }}>
        <CountryDetails country={country} handleUpdateCountry={vi.fn()} handleAddCountry={vi.fn()} {...props} />
      </SettingsHubFormContext.Provider>
    )
    return { ...view, report, country }
  }
  const lastReport = (report) => report.mock.calls.filter(([key]) => key === 'places:country').at(-1)
  const nameInput = () => document.querySelector('input[name="name"]')

  it('reports dirty when the name differs from the saved one, and clean when it goes back', async () => {
    const { report } = renderPanel()
    expect(lastReport(report)).toEqual(['places:country', { dirty: false, saving: false }])

    await act(async () => { fireEvent.input(nameInput(), { target: { value: 'Espana' } }) })
    expect(lastReport(report)).toEqual(['places:country', { dirty: true, saving: false }])

    await act(async () => { fireEvent.input(nameInput(), { target: { value: 'Spain' } }) })
    expect(lastReport(report)).toEqual(['places:country', { dirty: false, saving: false }])
  })

  it('reports dirty when the code changes', async () => {
    const { report } = renderPanel()
    const code = Array.from(document.querySelectorAll('input')).find(input => input.value === 'ES')
    await act(async () => { fireEvent.change(code, { target: { value: 'pt' } }) })
    expect(lastReport(report)[1].dirty).toBe(true)
  })

  it('goes back to clean when the saved country now carries the typed value', async () => {
    const { report, rerender, country } = renderPanel()
    await act(async () => { fireEvent.input(nameInput(), { target: { value: 'Espana' } }) })
    expect(lastReport(report)[1].dirty).toBe(true)

    rerender(
      <SettingsHubFormContext.Provider value={{ product: true, report }}>
        <CountryDetails country={{ ...country, name: 'Espana' }} handleUpdateCountry={vi.fn()} handleAddCountry={vi.fn()} />
      </SettingsHubFormContext.Provider>
    )
    expect(lastReport(report)).toEqual(['places:country', { dirty: false, saving: false }])
  })

  it('a new country is dirty once something is typed, and the report goes away with the panel', async () => {
    const { report, unmount } = renderPanel({ country: null })
    expect(lastReport(report)[1].dirty).toBe(false)
    await act(async () => { fireEvent.input(nameInput(), { target: { value: 'Peru' } }) })
    expect(lastReport(report)[1].dirty).toBe(true)

    unmount()
    expect(lastReport(report)).toEqual(['places:country', null])
  })

  it('works without the hub', () => {
    renderWithProviders(<CountryDetails country={null} handleUpdateCountry={vi.fn()} handleAddCountry={vi.fn()} />)
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeInTheDocument()
    expect(screen.queryByRole('switch')).toBeNull()
  })
})
