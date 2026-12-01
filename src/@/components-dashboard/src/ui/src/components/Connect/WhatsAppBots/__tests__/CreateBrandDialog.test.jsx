// redesign the quick-create brand dialog hosts its own leave guard (BusinessBrandGENDetailUI's useLeaveGuard is a
// no-op without one), so closing it (Esc, the X) asks first when the name has unsaved input and closes at once with nothing
// typed. The real BusinessBrandGENDetail controller + UI render here; only the network (createBrand's fetch) would need
// mocking, and these tests never reach it (no save).
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CreateBrandDialog } from '../CreateBrandDialog'

afterEach(() => {
  document.getElementById('app-modals')?.remove()
})

const nameField = () => screen.getByRole('textbox', { name: /^Name/ })

describe('CreateBrandDialog', () => {
  it('closes at once with nothing typed (Escape)', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<CreateBrandDialog open onClose={onClose} onCreated={vi.fn()} />)
    expect(await screen.findByRole('dialog', { name: 'Add new brand' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes at once from the X with nothing typed', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<CreateBrandDialog open onClose={onClose} onCreated={vi.fn()} />)
    await user.click(await screen.findByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('asks before discarding unsaved input, and Keep editing stays open', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<CreateBrandDialog open onClose={onClose} onCreated={vi.fn()} />)
    await user.type(await screen.findByRole('textbox', { name: /^Name/ }), 'New brand')
    await user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    expect(await screen.findByText('Save your changes?')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(onClose).not.toHaveBeenCalled()
    expect(nameField().value).toBe('New brand')
  })

  it('Discard drops the input and closes without creating a brand', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const onCreated = vi.fn()
    render(<CreateBrandDialog open onClose={onClose} onCreated={onCreated} />)
    await user.type(await screen.findByRole('textbox', { name: /^Name/ }), 'New brand')
    await user.keyboard('{Escape}')
    await user.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onCreated).not.toHaveBeenCalled()
  })
})
