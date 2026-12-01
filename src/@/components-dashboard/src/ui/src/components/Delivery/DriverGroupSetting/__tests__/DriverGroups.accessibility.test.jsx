/* eslint-disable import/first */
import React from 'react'
import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const mocks = vi.hoisted(() => ({ user: { level: 0 } }))

vi.mock('../../../../../../index', () => ({
  DriverGroupSetting: ({ UIComponent, ...props }) => <UIComponent {...props} />,
  useSession: () => [{ user: mocks.user }],
  useLanguage: () => [null, (_key, fallback) => fallback]
}))
// AlertDialog reads the language by file, not through the index
vi.mock('../../../../../../contexts/LanguageContext', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback]
}))

import { DriverGroupSetting } from '..'

const groups = [
  { id: 12, name: 'Central', drivers: [{ id: 1 }, { id: 2 }] },
  { id: 13, name: 'Harbor', drivers: [] }
]

const renderSetting = (props = {}) => {
  const handlers = { handleCheckboxClick: vi.fn(), handleSelectAllDriver: vi.fn(), reloadGroups: vi.fn() }
  const view = renderWithProviders(
    <DriverGroupSetting
      userId={5}
      includedGroupIds={[12]}
      driversGroupsState={{ loading: false, loaded: true, groups }}
      actionState={{ loading: false }}
      {...handlers}
      {...props}
    />
  )
  return { ...view, ...handlers }
}

describe('driver group setting', () => {
  it('saves at once with every click and marks the assigned groups', () => {
    const { handleCheckboxClick } = renderSetting()

    expect(screen.getByRole('checkbox', { name: 'Central' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Harbor' })).not.toBeChecked()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Harbor' }))
    expect(handleCheckboxClick).toHaveBeenCalledTimes(1)
    expect(handleCheckboxClick).toHaveBeenCalledWith(13)
  })

  it('freezes the rows while a change is saving', () => {
    renderSetting({ actionState: { loading: true } })

    expect(screen.getByRole('checkbox', { name: 'Harbor' })).toBeDisabled()
  })

  it.each([
    ['Select all', 'Are you sure that you want to select all?', true],
    ['Select none', 'Are you sure that you want to unselect all?', false]
  ])('%s asks first and acts only on accept', async (button, question, expected) => {
    const { handleSelectAllDriver } = renderSetting()

    fireEvent.click(screen.getByRole('button', { name: button }))
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Driver Group')).toBeInTheDocument()
    expect(within(dialog).getByText(question)).toBeInTheDocument()
    expect(handleSelectAllDriver).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Accept' }))
    expect(handleSelectAllDriver).toHaveBeenCalledTimes(1)
    expect(handleSelectAllDriver).toHaveBeenCalledWith(expected)
  })

  it('does not select anything when the confirmation is cancelled', async () => {
    const { handleSelectAllDriver } = renderSetting()

    fireEvent.click(screen.getByRole('button', { name: 'Select all' }))
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    expect(handleSelectAllDriver).not.toHaveBeenCalled()
  })

  it('opens an alert with the error of the action', async () => {
    renderSetting({ actionState: { loading: false, error: ['Not allowed'] } })

    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Not allowed')).toBeInTheDocument()
  })

  it('filters by name and says when nothing matches', () => {
    renderSetting()

    const search = screen.getByRole('searchbox', { name: 'Search' })
    fireEvent.change(search, { target: { value: 'harb' } })
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(screen.queryByRole('checkbox', { name: 'Central' })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Harbor' })).toBeInTheDocument()

    fireEvent.change(search, { target: { value: 'zzz' } })
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(screen.getByText('No groups match this search')).toBeInTheDocument()
  })

  it('shows a busy list while the groups load', () => {
    renderSetting({ driversGroupsState: { loading: true, loaded: false, groups: [] } })

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('offers a retry when the groups could not be loaded', () => {
    const { reloadGroups } = renderSetting({ driversGroupsState: { loading: false, loaded: false, groups: [], error: ['Read failed'] } })

    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load the groups.")
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(reloadGroups).toHaveBeenCalledTimes(1)
  })

  it('with no groups at all, says so and links to create one and come back to this driver', () => {
    renderSetting({ driversGroupsState: { loading: false, loaded: true, groups: [] } })

    expect(screen.getByText('This project has no driver groups yet. Create one, then assign this driver to it.')).toBeInTheDocument()
    const back = encodeURIComponent('/delivery/drivers-list?id=5&tab=driver_group')
    expect(screen.getByRole('link', { name: 'Create driver group' })).toHaveAttribute('href', `/delivery/drivers-groups?add=1&return=${back}`)
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('says it too, without the link, to who may not open the groups', () => {
    mocks.user = { level: 2 }
    try {
      renderSetting({ driversGroupsState: { loading: false, loaded: true, groups: [] } })

      expect(screen.getByText(/This project has no driver groups yet/)).toBeInTheDocument()
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    } finally {
      mocks.user = { level: 0 }
    }
  })
})
