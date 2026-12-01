/* eslint-disable import/first */
// redesign bugs F row 25 (S-4 / N-2): the modifier's Snooze opens in the Product Dialog with a title (it was an untitled
// legacy Modal at 85 %). The ImageCrop and the Snooze body are stand-ins. the row's actions are the Product Menu, and its
// delete asks in the Product ConfirmDialog, whose accept runs the same delete as the legacy Confirm did.
import React from 'react'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import themeJson from '~/theme.json'

const mocks = vi.hoisted(() => ({ snoozeProps: [] }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, text) => text],
  DragAndDrop: ({ children }) => children,
  ExamineClick: ({ children }) => children
}))
vi.mock('../../../Shared', () => ({ ImageCrop: () => null }))
vi.mock('../../ProductOptionExternalId', () => ({ ProductOptionExternalId: () => null }))
vi.mock('../../SnoozeComponent', () => ({
  SnoozeComponent: (props) => {
    mocks.snoozeProps.push(props)
    return <div data-testid='snooze' />
  }
}))

import { ProductExtraSuboption } from '../index'

const SUBOPTION = { id: 31, name: 'Large', price: 2, enabled: true }

const openActions = async (user) => {
  await user.click(screen.getByRole('button', { name: 'More actions' }))
}

const draw = (over = {}) => {
  const props = {
    subOption: SUBOPTION,
    optionState: { loading: false, option: { id: 9, suboptions: [SUBOPTION] } },
    settingChangeState: { changes: {} },
    changesState: { changes: {} },
    setSelectedSubOptionId: vi.fn(),
    openModal: {},
    setOpenModal: vi.fn(),
    handleChangeDefaultSuboption: vi.fn(),
    handleDeteteSubOption: vi.fn(),
    handleUpdateSubOption: vi.fn(),
    handleDuplicateSubOption: vi.fn(),
    setIsDraggingExtraOption: vi.fn(),
    ...over
  }
  renderWithProviders(<ProductExtraSuboption {...props} />, { initialEntries: ['/stores/list'], theme: { ...themeJson, images: {} } })
  return props
}

afterEach(() => {
  cleanup()
  mocks.snoozeProps.length = 0
})

describe('ProductExtraSuboption · Snooze', () => {
  it('opens the Snooze body in a Dialog named Snooze, and its X closes it', async () => {
    const user = userEvent.setup()
    draw()
    expect(screen.queryByRole('dialog', { name: 'Snooze' })).toBeNull()
    await openActions(user)
    await user.click(await screen.findByRole('menuitem', { name: 'Snooze' }))
    const dialog = await screen.findByRole('dialog', { name: 'Snooze' })
    expect(within(dialog).getByTestId('snooze')).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Snooze' })).toBeNull())
  })

  it('keeps hiding the Snooze buttons, writes the change into the row and saves it through the row, and its own close closes the dialog', async () => {
    const user = userEvent.setup()
    const props = draw()
    await openActions(user)
    await user.click(await screen.findByRole('menuitem', { name: 'Snooze' }))
    await screen.findByRole('dialog', { name: 'Snooze' })
    const snooze = mocks.snoozeProps.at(-1)
    expect(snooze.hideButtons).toBe(true)
    expect(snooze.dataState).toBe(SUBOPTION)
    act(() => { snooze.handleChangeFormState({ snooze_until: '2026-10-11 18:50:00' }) })
    await waitFor(() => expect(props.handleUpdateSubOption).toHaveBeenCalledWith({ id: 31, snooze_until: '2026-10-11 18:50:00' }))
    act(() => { mocks.snoozeProps.at(-1).onClose() })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Snooze' })).toBeNull())
  })
})

describe('ProductExtraSuboption · row actions', () => {
  it('asks before deleting and runs the same delete on accept, not on cancel', async () => {
    const user = userEvent.setup()
    const props = draw()
    await openActions(user)
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Ordering' })
    expect(within(confirm).getByText('Are you sure that you want to delete this option?')).toBeTruthy()
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(props.handleDeteteSubOption).not.toHaveBeenCalled()

    await openActions(user)
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    await user.click(within(await screen.findByRole('alertdialog', { name: 'Ordering' })).getByRole('button', { name: 'Accept' }))
    expect(props.handleDeteteSubOption).toHaveBeenCalledWith(31)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('keeps the custom fields, duplicate and default actions on the same callbacks', async () => {
    const user = userEvent.setup()
    const props = draw()
    await openActions(user)
    await user.click(await screen.findByRole('menuitem', { name: 'Custom fields' }))
    expect(props.setSelectedSubOptionId).toHaveBeenCalledWith(31)
    expect(props.setOpenModal).toHaveBeenCalledWith({ subOptionMetaFields: true })
    await openActions(user)
    await user.click(await screen.findByRole('menuitem', { name: 'Duplicate' }))
    expect(props.handleDuplicateSubOption).toHaveBeenCalledWith(31)
    await user.click(screen.getByRole('button', { name: 'Preselect' }))
    expect(props.handleChangeDefaultSuboption).toHaveBeenCalledWith(31)
  })

  it('saves what is typed in the name field through the row, after the debounce', async () => {
    const user = userEvent.setup()
    const props = draw()
    const name = screen.getByRole('textbox', { name: 'Name' })
    await user.type(name, 's')
    await waitFor(() => expect(props.handleUpdateSubOption).toHaveBeenCalledWith({ id: 31, name: 'Larges' }), { timeout: 2000 })
  })
})
