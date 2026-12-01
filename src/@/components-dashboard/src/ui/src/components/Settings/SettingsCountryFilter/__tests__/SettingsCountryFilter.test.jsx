import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))

import { SettingsCountryFilter } from '../index'

describe('SettingsCountryFilter', () => {
  it('finds a country by its name or its code and stores the lowercase code', async () => {
    const onSelect = vi.fn()
    renderWithProviders(<SettingsCountryFilter defaultValue='es' handleSelectChange={onSelect} label='Default country' description='Used for phones' />)
    const trigger = screen.getByRole('combobox', { name: /Default country/ })
    expect(trigger).toHaveTextContent('(ES)')
    expect(screen.getByText('Used for phones')).toBeInTheDocument()

    await userEvent.click(trigger)
    await userEvent.type(await screen.findByRole('searchbox', { name: /Search/, hidden: true }), 'mx')
    await userEvent.click(await screen.findByRole('option', { name: /\(MX\)/, hidden: true }))

    expect(onSelect).toHaveBeenCalledWith('mx')
    expect(screen.getByRole('combobox', { name: /Default country/ })).toHaveTextContent('(MX)')
  })
})
