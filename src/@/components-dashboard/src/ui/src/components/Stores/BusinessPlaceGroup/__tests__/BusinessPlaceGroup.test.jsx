/* eslint-disable import/first */
// redesign stores: a place group as a Product sheet with its places as rows. Real: Sheet, TextField, Checkbox, Button,
// Menu, AlertDialog, Skeleton, react-hook-form. Simulated: the language, the controller (its handlers are spies) and the place
// dialog (a real Product Dialog, as the place is, that only says which place it was given).
import React from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{ loading: false, dictionary: {} }, (_key, fallback) => fallback]
}))
vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {} }, (_key, fallback) => fallback],
  BusinessPlaceGroup: () => null
}))
vi.mock('../../BusinessPlace', async () => {
  const { Dialog } = await import('../../../Shared/Product')
  return {
    BusinessPlace: ({ place, onClose }) => (
      <Dialog open size='sm' title={place ? `Editing ${place.name}` : 'New place option'} closeLabel='Close option' onOpenChange={(next) => { if (!next) onClose() }} />
    )
  }
})

import { LeaveGuardContext } from '../../../Shared/Product'
import { BusinessPlaceGroupUI } from '../index'

const PLACES = [
  { id: 1, name: 'Table 1', enabled: true },
  { id: 2, name: 'Table 2', enabled: false }
]

const mount = (props = {}, host = null) => {
  const handlers = {
    onClose: vi.fn(),
    handleChangeInput: vi.fn(),
    handleAddPlaceGroup: vi.fn(),
    handleUpdatePlaceGroup: vi.fn(),
    handleDeletePlaceGroup: vi.fn(),
    handleChangePlaceEnabled: vi.fn(),
    handleMultiPlaceChangeEnabled: vi.fn(),
    getMultiPlaceCheckStatus: vi.fn(() => false)
  }
  const ui = (
    <BusinessPlaceGroupUI
      open
      businessId={7}
      formState={{ loading: false, changes: {} }}
      placeList={{ loading: false, places: PLACES }}
      {...handlers}
      {...props}
    />
  )
  render(host ? <LeaveGuardContext.Provider value={host}>{ui}</LeaveGuardContext.Provider> : ui)
  return handlers
}

afterEach(cleanup)

describe('BusinessPlaceGroup', () => {
  it('a new group: only the name, Add stays off until it changes and then adds it', async () => {
    const user = userEvent.setup()
    mount({ formState: { loading: false, changes: { name: 'Patio' } } })
    expect(screen.getByRole('dialog', { name: 'New place' })).toBeTruthy()
    expect(screen.queryByText('Options')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Add option' })).toBeNull()
    cleanup()

    const handlers = mount({ formState: { loading: false, changes: { name: 'Patio' } } })
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(handlers.handleAddPlaceGroup).toHaveBeenCalledTimes(1))
    expect(handlers.handleUpdatePlaceGroup).not.toHaveBeenCalled()
  })

  it('an empty name is refused in an alert and nothing is sent', async () => {
    const user = userEvent.setup()
    const handlers = mount({ formState: { loading: false, changes: { name: '' } } })
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(await screen.findByText('Name is required')).toBeTruthy()
    expect(handlers.handleAddPlaceGroup).not.toHaveBeenCalled()
  })

  it('an existing group: saves, deletes from the actions menu and closes with the sheet button', async () => {
    const user = userEvent.setup()
    const handlers = mount({ placeGroup: { id: 3, name: 'Patio' }, formState: { loading: false, changes: { name: 'Patio 2' } } })
    expect(screen.getByRole('dialog', { name: 'Patio' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(handlers.handleUpdatePlaceGroup).toHaveBeenCalledTimes(1))

    await user.click(screen.getByRole('button', { name: 'More actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(handlers.handleDeletePlaceGroup).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(handlers.onClose).toHaveBeenCalledTimes(1)
  })

  it('its places: toggle one, toggle all, open one and add an option', async () => {
    const user = userEvent.setup()
    const handlers = mount({ placeGroup: { id: 3, name: 'Patio' } })
    const list = screen.getByRole('list', { name: 'Options' })

    await user.click(within(list).getByRole('checkbox', { name: 'Table 2' }))
    expect(handlers.handleChangePlaceEnabled).toHaveBeenCalledWith(2, { enabled: true })

    await user.click(screen.getByRole('checkbox', { name: 'Options' }))
    expect(handlers.handleMultiPlaceChangeEnabled).toHaveBeenCalledTimes(1)

    await user.click(within(list).getByRole('button', { name: 'Table 1' }))
    expect(await screen.findByRole('dialog', { name: 'Editing Table 1' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Close option' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Editing Table 1' })).toBeNull())

    await user.click(screen.getByRole('button', { name: 'Add option' }))
    expect(await screen.findByRole('dialog', { name: 'New place option' })).toBeTruthy()
  })

  it('while the places load it shows busy rows instead of the list', () => {
    mount({ placeGroup: { id: 3, name: 'Patio' }, placeList: { loading: true, places: [] } })
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true')
    expect(screen.queryByRole('list', { name: 'Options' })).toBeNull()
  })

  it('closing with an unsaved name asks the store editor first; with nothing pending it just closes', async () => {
    const user = userEvent.setup()
    const host = { register: vi.fn(() => () => {}), notifyDirty: vi.fn(), requestLeave: vi.fn(() => true) }
    const handlers = mount({ formState: { loading: false, changes: { name: 'Patio' } } }, host)
    await user.keyboard('{Escape}')
    expect(host.requestLeave).toHaveBeenCalledTimes(1)
    expect(handlers.onClose).not.toHaveBeenCalled()
    host.requestLeave.mock.calls[0][0]()
    expect(handlers.onClose).toHaveBeenCalledTimes(1)
    cleanup()

    const clean = mount({}, host)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(clean.onClose).toHaveBeenCalledTimes(1)
    expect(host.requestLeave).toHaveBeenCalledTimes(1)
  })
})
