/* eslint-disable import/first */
// redesign stores: one place (an option of a place group) as a Product dialog. Real: Dialog, TextField, Button, Menu,
// AlertDialog, react-hook-form. Simulated: the language and the controller (its handlers are spies, so no request leaves).
import React from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{ loading: false, dictionary: {} }, (_key, fallback) => fallback]
}))
vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {} }, (_key, fallback) => fallback],
  BusinessPlace: () => null
}))

import { BusinessPlaceUI } from '../index'

const mount = (props = {}) => {
  const handlers = {
    onClose: vi.fn(),
    handleChangeInput: vi.fn(),
    handleAddPlace: vi.fn(),
    handleUpdatePlace: vi.fn(),
    handleDeletePlace: vi.fn()
  }
  render(<BusinessPlaceUI formState={{ loading: false, changes: {} }} {...handlers} {...props} />)
  return handlers
}

afterEach(cleanup)

describe('BusinessPlace', () => {
  it('a new option: Add stays off until the name changes, then adds it', async () => {
    const user = userEvent.setup()
    const first = mount()
    expect(screen.getByRole('dialog', { name: 'New option' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add' }).disabled).toBe(true)

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'A')
    expect(first.handleChangeInput).toHaveBeenCalledWith({ target: { name: 'name', value: 'A' } })

    cleanup()
    const second = mount({ formState: { loading: false, changes: { name: 'Table 1' } } })
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(second.handleAddPlace).toHaveBeenCalledTimes(1))
    expect(second.handleUpdatePlace).not.toHaveBeenCalled()
  })

  it('an empty name is refused in an alert and nothing is sent', async () => {
    const user = userEvent.setup()
    const handlers = mount({ formState: { loading: false, changes: { name: '' } } })
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(await screen.findByText('Name is required')).toBeTruthy()
    expect(handlers.handleAddPlace).not.toHaveBeenCalled()
  })

  it('an existing option saves with Save and deletes from the actions menu', async () => {
    const user = userEvent.setup()
    const handlers = mount({ place: { id: 5, name: 'Bar' }, formState: { loading: false, changes: { name: 'Bar 2' } } })
    expect(screen.getByRole('dialog', { name: 'Bar' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(handlers.handleUpdatePlace).toHaveBeenCalledTimes(1))

    await user.click(screen.getByRole('button', { name: 'More actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(handlers.handleDeletePlace).toHaveBeenCalledTimes(1)
  })

  it('the close button asks the owner to close', async () => {
    const user = userEvent.setup()
    const handlers = mount()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(handlers.onClose).toHaveBeenCalledTimes(1)
  })
})
