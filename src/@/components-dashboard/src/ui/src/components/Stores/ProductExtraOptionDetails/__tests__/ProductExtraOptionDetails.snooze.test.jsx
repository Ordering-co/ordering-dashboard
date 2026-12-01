/* eslint-disable import/first */
// redesign bugs F row 25 (S-4 / N-2): the option's Snooze opens in the Product Dialog with a title (it was an untitled
// legacy Modal at 85 %). The controller, the form, the suboptions, the image crop and the Snooze body are stand-ins. the
// header buttons, the menu and the confirmation are the Product ones now; the actions menu and the delete confirmation are covered below.
import React from 'react'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import themeJson from '~/theme.json'

const mocks = vi.hoisted(() => ({ snoozeProps: [] }))

vi.mock('~components', () => ({
  useLanguage: () => [{}, (_key, text) => text],
  DragAndDrop: ({ children }) => children,
  ExamineClick: ({ children }) => children
}))
vi.mock('../../../Shared', () => ({ ImageCrop: () => null }))
vi.mock('../../../../../../components/ProductExtraOptionDetails', () => ({
  ProductExtraOptionDetails: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))
vi.mock('../../ProductExtraOptionMetaFields', () => ({ ProductExtraOptionMetaFields: () => <div data-testid='option-meta-fields' /> }))
vi.mock('../../ProductExtraSubOptionMetaFields', () => ({ ProductExtraSubOptionMetaFields: () => null }))
vi.mock('../../ProductExtraSuboption', () => ({ ProductExtraSuboption: () => null }))
vi.mock('../../ProductExtraOptionForm', () => ({ ProductExtraOptionForm: () => null }))
vi.mock('../../ProductOptionExternalId', () => ({ ProductOptionExternalId: () => <div data-testid='external-id' /> }))
vi.mock('../../SnoozeComponent', () => ({
  SnoozeComponent: (props) => {
    mocks.snoozeProps.push(props)
    return <div data-testid='snooze' />
  }
}))

import { ProductExtraOptionDetails } from '../index'

const OPTION = { id: 9, name: 'Size', suboptions: [] }

const draw = (over = {}) => renderWithProviders(
  <ProductExtraOptionDetails
    optionState={{ loading: false, option: OPTION }}
    changesState={{ changes: {} }}
    settingChangeState={{ changes: { with_half_option: true }, loading: false }}
    handleUpdateOption={vi.fn()}
    handleChangeSettingsChangeState={vi.fn()}
    business={{ id: 3 }}
    extra={{ id: 4 }}
    {...over}
  />,
  { initialEntries: ['/stores/list'], theme: themeJson }
)

const pickAction = async (user, name) => {
  await user.click(screen.getByRole('button', { name: 'More actions' }))
  await user.click(await screen.findByRole('menuitem', { name }))
}

afterEach(() => {
  cleanup()
  mocks.snoozeProps.length = 0
})

describe('ProductExtraOptionDetails · Snooze', () => {
  it('opens the Snooze body in a Dialog named Snooze, and its X closes it', async () => {
    const user = userEvent.setup()
    draw()
    expect(screen.queryByRole('dialog', { name: 'Snooze' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Snooze' }))
    const dialog = await screen.findByRole('dialog', { name: 'Snooze' })
    expect(within(dialog).getByTestId('snooze')).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Snooze' })).toBeNull())
  })

  it('still hands the option, the pending settings and the save to the Snooze body, and its own close closes the dialog', async () => {
    const user = userEvent.setup()
    draw()
    await user.click(screen.getByRole('button', { name: 'Snooze' }))
    await screen.findByRole('dialog', { name: 'Snooze' })
    const props = mocks.snoozeProps.at(-1)
    expect(props.isAutomaticUpdate).toBe(true)
    expect(props.dataState).toBe(OPTION)
    expect(typeof props.handleUpdate).toBe('function')
    expect(typeof props.handleChangeFormState).toBe('function')
    expect(props.formState).toEqual({ changes: { with_half_option: true }, loading: false })
    props.onClose()
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Snooze' })).toBeNull())
  })
})

describe('ProductExtraOptionDetails · actions', () => {
  it('duplicates the option from the actions menu', async () => {
    const user = userEvent.setup()
    const handleDuplicateOption = vi.fn()
    draw({ handleDuplicateOption })
    await pickAction(user, 'Duplicate')
    expect(handleDuplicateOption).toHaveBeenCalledTimes(1)
  })

  it('asks before deleting: Accept runs the same delete, Cancel does not', async () => {
    const user = userEvent.setup()
    const handleDeteteOption = vi.fn()
    draw({ handleDeteteOption })
    await pickAction(user, 'Delete')
    const confirm = await screen.findByRole('alertdialog', { name: 'Ordering' })
    expect(within(confirm).getByText('Are you sure that you want to delete this option?')).toBeTruthy()
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(handleDeteteOption).not.toHaveBeenCalled()

    await pickAction(user, 'Delete')
    await user.click(within(await screen.findByRole('alertdialog', { name: 'Ordering' })).getByRole('button', { name: 'Accept' }))
    expect(handleDeteteOption).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('opens the custom fields and the external id in their own dialogs', async () => {
    const user = userEvent.setup()
    draw()
    await pickAction(user, 'Custom Fields')
    const fields = await screen.findByRole('dialog', { name: 'Custom Fields' })
    expect(within(fields).getByTestId('option-meta-fields')).toBeTruthy()
    await user.click(within(fields).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Custom Fields' })).toBeNull())

    await pickAction(user, 'External ID')
    const external = await screen.findByRole('dialog', { name: 'Product suboption' })
    expect(within(external).getByTestId('external-id')).toBeTruthy()
  })

  it('opens the suboption form with «Add suboption»', async () => {
    const user = userEvent.setup()
    const setIsAddForm = vi.fn()
    draw({ setIsAddForm })
    await user.click(screen.getByRole('button', { name: 'Add suboption' }))
    expect(setIsAddForm).toHaveBeenCalledWith(true)
  })
})
