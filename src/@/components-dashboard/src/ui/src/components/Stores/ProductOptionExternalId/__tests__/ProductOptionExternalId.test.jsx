/* eslint-disable import/first */
// the external id editor on the Product TextField and Button. It still hands the typed text to handleChange as it is
// typed and calls handleUpdate on «Update».
import React from 'react'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import themeJson from '~/theme.json'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, text) => text]
}))

import { ProductOptionExternalId } from '../index'

afterEach(cleanup)

describe('ProductOptionExternalId', () => {
  it('shows the current value, reports each change and updates on the button', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()
    const handleUpdate = vi.fn()
    renderWithProviders(
      <ProductOptionExternalId value='A1' handleChange={handleChange} handleUpdate={handleUpdate} />,
      { initialEntries: ['/stores/list'], theme: themeJson }
    )
    const field = screen.getByRole('textbox', { name: 'External ID' })
    expect(field).toHaveValue('A1')
    await user.type(field, 'b')
    expect(handleChange).toHaveBeenLastCalledWith('A1b')
    expect(handleUpdate).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Update' }))
    expect(handleUpdate).toHaveBeenCalledTimes(1)
  })

  it('starts empty without a value', () => {
    renderWithProviders(
      <ProductOptionExternalId handleChange={vi.fn()} handleUpdate={vi.fn()} />,
      { initialEntries: ['/stores/list'], theme: themeJson }
    )
    expect(screen.getByRole('textbox', { name: 'External ID' })).toHaveValue('')
  })
})
