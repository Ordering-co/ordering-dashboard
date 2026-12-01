/* eslint-disable import/first */
// enabling/disabling a level-0 professional goes through ConfirmAdmin (action `user_enabled`,
// targetId the row's id); the confirmation_token it resolves with travels to handleChangeActiveUser.
import React from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'styled-components'
import { describe, expect, it, vi } from 'vitest'
import theme from '~/theme.json'
import { createDashboardTheme } from '~/brand/adapter'

const lightTheme = createDashboardTheme(theme)

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useUtils: () => [{ optimizeImage: (src) => src }]
}))

const seen = { confirmAdmin: null }
vi.mock('../../../Shared', () => ({
  ConfirmAdmin: (props) => {
    seen.confirmAdmin = props
    return null
  },
  ColumnAllowSettingPopover: () => null
}))

import { ProfessionalList } from '..'

const renderList = (props) => render(<ThemeProvider theme={lightTheme}><ProfessionalList {...props} /></ThemeProvider>)

const USERS = [
  { id: 1, name: 'Ana', lastname: 'Lopez', level: 8, enabled: true },
  { id: 2, name: 'Beto', lastname: 'Diaz', level: 0, enabled: true }
]

const baseProps = () => ({
  usersList: { users: USERS, loading: false, error: null },
  paginationProps: { currentPage: 1, pageSize: 10, totalPages: 1 },
  getUsers: vi.fn(),
  handleChangeActiveUser: vi.fn(),
  selectedUsers: [],
  handleSelectedUsers: vi.fn(),
  handleOpenUserDetails: vi.fn(),
  handleOpenUserAddForm: vi.fn(),
  setSelectedUsers: vi.fn()
})

describe('ProfessionalList · admin (level 0) toggle asks ConfirmAdmin', () => {
  it('a non-admin row toggles at once, with no ConfirmAdmin', () => {
    const props = baseProps()
    const { container } = renderList(props)
    const [nonAdminSwitch] = container.querySelectorAll('input[type="checkbox"]')
    fireEvent.click(nonAdminSwitch)
    expect(props.handleChangeActiveUser).toHaveBeenCalledWith({ id: 1, enabled: false })
    expect(seen.confirmAdmin.open).toBe(false)
  })

  it('a level-0 row opens ConfirmAdmin with action user_enabled and the row id as targetId', () => {
    const props = baseProps()
    const { container } = renderList(props)
    const switches = container.querySelectorAll('input[type="checkbox"]')
    fireEvent.click(switches[1])

    expect(props.handleChangeActiveUser).not.toHaveBeenCalled()
    expect(seen.confirmAdmin.open).toBe(true)
    expect(seen.confirmAdmin.action).toBe('user_enabled')
    expect(seen.confirmAdmin.targetId).toBe(2)
  })

  it('confirming sends the confirmation_token with the toggle', () => {
    const props = baseProps()
    const { container } = renderList(props)
    const switches = container.querySelectorAll('input[type="checkbox"]')
    fireEvent.click(switches[1])

    act(() => { seen.confirmAdmin.onConfirm('tok-prof-1') })
    expect(props.handleChangeActiveUser).toHaveBeenCalledWith({ id: 2, enabled: false, confirmationToken: 'tok-prof-1' })
  })
})

describe('ProfessionalList · pagination', () => {
  it('uses the page count for a keyboard jump and keeps the page request size', () => {
    const props = baseProps()
    props.paginationProps = { currentPage: 2, pageSize: 25, totalPages: 7, from: 26 }
    renderList(props)

    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(within(nav).getByText('Page 2 of 7', { selector: '.odc-pagination-range' })).toBeVisible()
    const page = within(nav).getByRole('textbox', { name: 'Page' })
    fireEvent.change(page, { target: { value: '99' } })
    fireEvent.keyDown(page, { key: 'Enter' })
    expect(props.getUsers).toHaveBeenCalledExactlyOnceWith(7, 10)
  })

  it('shows a real item range and forwards the size through the existing handler', async () => {
    const props = baseProps()
    props.paginationProps = { currentPage: 2, pageSize: 25, totalPages: 3, totalItems: 68, from: 26 }
    renderList(props)

    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(within(nav).getByText('Showing 26–50 of 68')).toBeVisible()
    const user = userEvent.setup()
    await user.click(within(nav).getByRole('button', { name: 'Items per page 25' }))
    await user.click(await screen.findByRole('menuitemradio', { name: '10' }))
    expect(props.getUsers).toHaveBeenCalledExactlyOnceWith(3, 10)
  })
})
