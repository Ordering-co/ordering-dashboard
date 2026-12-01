/* eslint-disable import/first */
// the professional detail on the Product pieces. The delete action is a Product Menu item; it asks first in a
// Product ConfirmDialog whose confirm runs the same delete as the old Confirm's Accept, and whose cancel runs nothing.
import React from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'styled-components'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))
vi.mock('../../../../hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 1280 }) }))
vi.mock('../../../Users/UserProfileForm', () => ({ UserProfileForm: () => <div data-testid='profile-form' /> }))
vi.mock('../../../Users/ProfessionalAddForm', () => ({
  ProfessionalAddForm: ({ isService, showTitle }) => <div data-testid='add-form' data-service={String(isService)} data-title={String(showTitle)} />
}))

import theme from '~/theme.json'
import { createDashboardTheme } from '~/brand/adapter'
import { BusinessServiceProfessionalDetail } from '../index'

const dashboardTheme = createDashboardTheme(theme)
const PROFESSIONAL = { id: 9, name: 'Ana Perez' }

const draw = (props = {}) => {
  const handlers = { onClose: vi.fn(), handleDeleteUser: vi.fn(async () => {}) }
  render(
    <ThemeProvider theme={dashboardTheme}>
      <BusinessServiceProfessionalDetail open professional={PROFESSIONAL} {...handlers} {...props} />
    </ThemeProvider>
  )
  return handlers
}

const askToDelete = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'More actions' }))
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
  return screen.findByRole('alertdialog')
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('BusinessServiceProfessionalDetail · delete', () => {
  it('names the professional and offers close in the panel', () => {
    draw()
    expect(screen.getByRole('heading', { level: 1, name: 'Ana Perez' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
  })

  it('Accept in the confirmation deletes that professional and closes the panel', async () => {
    const handlers = draw()
    const dialog = await askToDelete()
    expect(within(dialog).getByText('Are you sure that you want to delete this user?')).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Accept' }))
    expect(handlers.handleDeleteUser).toHaveBeenCalledWith(9)
    await vi.waitFor(() => expect(handlers.onClose).toHaveBeenCalled())
  })

  it('Cancel in the confirmation deletes nothing', async () => {
    const handlers = draw()
    const dialog = await askToDelete()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(handlers.handleDeleteUser).not.toHaveBeenCalled()
  })

  it('in a dialog it leaves the name and the close to the dialog and keeps the actions', async () => {
    draw({ inDialog: true })
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
    expect(screen.getByRole('button', { name: 'More actions' })).toBeTruthy()
  })

  it('a new professional in a dialog has no title or close of its own', () => {
    draw({ inDialog: true, professional: null })
    const form = screen.getByTestId('add-form')
    expect(form.dataset.service).toBe('false')
    expect(form.dataset.title).toBe('false')
  })
})
