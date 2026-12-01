/* eslint-disable import/first */
// redesign the option form reads Product fields, a Product switch and checkboxes; they call the same handlers as the
// legacy Input / Switch / Checkbox did, with the same event shape (target.name and target.value).
import React from 'react'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import themeJson from '~/theme.json'

vi.mock('../../../../../../index', () => ({
  useSession: () => [{ user: { level: 0 } }],
  useLanguage: () => [{}, (key, text) => text ?? key],
  DragAndDrop: ({ children }) => children,
  ExamineClick: ({ children }) => children
}))

import { ProductExtraOptionForm } from '../index'

const OPTION = { id: 9, name: 'Cheese', min: '1', max: '3', enabled: true, with_half_option: false, allow_suboption_quantity: true, limit_suboptions_by_max: false }

const draw = (over = {}) => {
  const props = {
    optionState: { loading: false, option: OPTION },
    optionChangesState: { changes: {} },
    handleOptionFiles: vi.fn(),
    handleChangeOptionInput: vi.fn(),
    handleChangeOptionEnable: vi.fn(),
    handleOptionSetting: vi.fn(),
    handleUpdateOption: vi.fn(),
    conditionalOptions: [],
    conditionalSubOptions: [],
    ...over
  }
  renderWithProviders(<ProductExtraOptionForm {...props} />, { initialEntries: ['/stores/list'], theme: { ...themeJson, images: {} } })
  return props
}

afterEach(cleanup)

describe('ProductExtraOptionForm', () => {
  it('sends what is typed in a field to the same handler with the field name and value, and the saved option id', async () => {
    const user = userEvent.setup()
    const props = draw()
    await user.type(screen.getByRole('textbox', { name: 'Option name' }), 's')
    expect(props.handleChangeOptionInput).toHaveBeenLastCalledWith({ target: { name: 'name', value: 'Cheeses' } }, 9)
    await user.type(screen.getByRole('textbox', { name: 'Max' }), '5')
    expect(props.handleChangeOptionInput).toHaveBeenLastCalledWith({ target: { name: 'max', value: '35' } }, 9)
  })

  it('only lets digits and the dot into the minimum and the maximum', async () => {
    const user = userEvent.setup()
    const props = draw()
    const min = screen.getByRole('textbox', { name: 'Minimum' })
    props.handleChangeOptionInput.mockClear()
    await user.type(min, 'a')
    expect(props.handleChangeOptionInput).not.toHaveBeenCalled()
  })

  it('reports the enable switch and each setting checkbox with their new state', async () => {
    const user = userEvent.setup()
    const props = draw()
    await user.click(screen.getByRole('switch', { name: 'Enable' }))
    expect(props.handleChangeOptionEnable).toHaveBeenCalledWith(false, 9)
    const half = screen.getByRole('checkbox', { name: 'Allow half option & price' })
    await user.click(half)
    expect(props.handleOptionSetting).toHaveBeenCalledWith('with_half_option', true)
    expect(half).toHaveAttribute('aria-checked', 'true')
    await user.click(half)
    expect(props.handleOptionSetting).toHaveBeenLastCalledWith('with_half_option', false)
    await user.click(screen.getByRole('checkbox', { name: 'Limit suboptions by maximum option' }))
    expect(props.handleOptionSetting).toHaveBeenLastCalledWith('limit_suboptions_by_max', true)
  })

  it('shows the validation messages in an alert dialog that closes with its accept button', async () => {
    const user = userEvent.setup()
    // a pending change saves the form after a pause; the empty name fails its rule
    const props = draw({ optionState: { loading: false, option: { ...OPTION, name: '' } }, optionChangesState: { changes: { min: '2' } } })
    const dialog = await screen.findByRole('alertdialog', { name: 'Ordering' }, { timeout: 3000 })
    expect(within(dialog).getByText('The name is required.')).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(props.handleUpdateOption).not.toHaveBeenCalled()
  })
})
