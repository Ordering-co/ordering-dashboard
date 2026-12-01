import React from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'
import { describe, expect, it, vi } from 'vitest'

import theme from '~/theme.json'

import { CustomerDetails } from '..'
import { ProfessionalDetailUI } from '../../ProfessionalDetail'
import { UserDetailsUI } from '../../UserDetails'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useSession: () => [{ user: { id: 1, level: 0 } }],
  useUtils: () => [{ optimizeImage: image => image }],
  UserDetails: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

vi.mock('../../../Shared', () => ({ Personalization: () => null, PushTokens: () => null, SideBar: () => null }))
vi.mock('../../../Shared/Personalization', () => ({ Personalization: () => null }))
vi.mock('../../../../styles', () => ({ Switch: () => null }))
vi.mock('../../../../utils', () => ({ addQueryToUrl: vi.fn(), removeQueryToUrl: vi.fn() }))
vi.mock('../../UserDetailsMenu', () => ({ UserDetailsMenu: () => null }))
vi.mock('../../UserProfileForm', () => ({ UserProfileForm: () => null }))
vi.mock('../../UserMetaFields', () => ({ UserMetaFields: () => null }))
vi.mock('../../ProfessionalSchedule', () => ({ ProfessionalSchedule: () => null }))
vi.mock('../../ProfessionalBusinessService', () => ({ ProfessionalBusinessService: () => null }))
vi.mock('../../CustomerCashWallet', () => ({ CustomerCashWallet: () => null }))
vi.mock('../../CustomerPointsWallet', () => ({ CustomerPointsWallet: () => null }))
vi.mock('../../BusinessManagerBusinesses', () => ({ BusinessManagerBusinesses: () => null }))
vi.mock('../../../Delivery', () => ({ AddressList: () => null }))
vi.mock('../../../Orders/OrdersManager', () => ({ OrdersManager: () => null }))
vi.mock('../../../Schools/SchoolUserStudents', () => ({ SchoolUserStudents: () => null }))

const pages = [
  ['CustomerDetails', CustomerDetails],
  ['ProfessionalDetail', ProfessionalDetailUI],
  ['UserDetails', UserDetailsUI]
]

const props = {
  userState: { user: { id: 7, name: 'Alex' }, loading: false },
  actionStatus: {},
  setExtraOpen: vi.fn(),
  isManagers: true
}

const Providers = ({ children }) => (
  <ThemeProvider theme={theme}>
    <MemoryRouter>{children}</MemoryRouter>
  </ThemeProvider>
)

const openDialog = async (user, trigger, fromKeyboard = false) => {
  if (fromKeyboard) {
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    const item = await screen.findByRole('menuitem', { name: 'Delete' })
    await waitFor(() => expect(screen.getByRole('menu')).toContainElement(document.activeElement))
    await user.keyboard('{End}')
    expect(item).toHaveFocus()
    await user.keyboard('{Enter}')
  } else {
    await user.click(trigger)
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
  }
  return screen.findByRole('alertdialog', { name: 'Ordering' })
}

describe.each(pages)('%s deletion confirmation', (_name, Page) => {
  it('starts at Cancel, ignores the scrim and returns focus to Actions on each dismissal', async () => {
    const user = userEvent.setup()
    const handleDeleteUser = vi.fn()
    render(<Page {...props} handleDeleteUser={handleDeleteUser} />, { wrapper: Providers })
    const trigger = screen.getByRole('button', { name: 'More actions' })

    let dialog = await openDialog(user, trigger)
    expect(dialog).toHaveAccessibleDescription('Are you sure that you want to delete this user?')
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus())

    const scrim = dialog.parentElement.querySelector('.odc-overlay-backdrop')
    expect(scrim).toBeInTheDocument()
    fireEvent.click(scrim)
    expect(dialog).toHaveAttribute('data-open')

    await user.keyboard('{Escape}')
    await waitFor(() => expect(dialog).not.toHaveAttribute('data-open'))
    await waitFor(() => expect(trigger).toHaveFocus())

    for (const name of ['Cancel', 'Close']) {
      dialog = await openDialog(user, trigger, name === 'Cancel')
      await user.click(within(dialog).getByRole('button', { name }))
      await waitFor(() => expect(dialog).not.toHaveAttribute('data-open'))
      await waitFor(() => expect(trigger).toHaveFocus())
    }

    expect(handleDeleteUser).not.toHaveBeenCalled()
  })

  it('calls the captured callback once and blocks dismissal until it settles', async () => {
    const user = userEvent.setup()
    let finishDelete
    const deletion = new Promise(resolve => { finishDelete = resolve })
    const initialDelete = vi.fn(() => deletion)
    const replacementDelete = vi.fn()
    const { rerender } = render(<Page {...props} handleDeleteUser={initialDelete} />, { wrapper: Providers })
    const trigger = screen.getByRole('button', { name: 'More actions' })
    const dialog = await openDialog(user, trigger)
    rerender(<Page {...props} handleDeleteUser={replacementDelete} />)

    const accept = within(dialog).getByRole('button', { name: 'Accept' })
    act(() => {
      accept.click()
      accept.click()
    })

    expect(initialDelete.mock.calls).toEqual([[]])
    expect(replacementDelete).not.toHaveBeenCalled()
    expect(accept).toHaveAttribute('aria-busy', 'true')

    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    const close = within(dialog).getByRole('button', { name: 'Close' })
    expect(cancel).toBeDisabled()
    expect(close).toBeDisabled()
    fireEvent.click(accept)
    fireEvent.click(cancel)
    fireEvent.click(close)
    fireEvent.click(dialog.parentElement.querySelector('.odc-overlay-backdrop'))
    await user.keyboard('{Escape}')

    expect(dialog).toHaveAttribute('data-open')
    expect(initialDelete).toHaveBeenCalledTimes(1)

    await act(async () => { finishDelete({ ok: true }) })
    await waitFor(() => expect(dialog).not.toHaveAttribute('data-open'))
    await waitFor(() => expect(trigger).toHaveFocus())
  })
})
