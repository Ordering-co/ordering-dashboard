/* eslint-disable import/first */
// The confirmation of an audience of more than 10,000 customers. There is no cap: confirming sends to ALL of them, so the text carries the real
// number and never says «only 10,000».
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ language: { code: 'en' } }, (key, text) => text]
}))

import { CampaignForceConfirm } from '../CampaignForceConfirm'

const setup = (props = {}) => {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  const user = userEvent.setup()
  render(<CampaignForceConfirm open count={12400} action='send' onConfirm={onConfirm} onCancel={onCancel} {...props} />)
  return { onConfirm, onCancel, user }
}

beforeEach(() => {
  window.matchMedia = vi.fn((query) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})

afterEach(() => {
  cleanup()
  delete window.matchMedia
  document.getElementById('app-modals')?.remove()
})

describe('CampaignForceConfirm', () => {
  it('names the real number in the title and in the text, the figure in an odc-figure', async () => {
    setup()
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Send to 12,400 customers?')
    expect(dialog).toHaveTextContent('The campaign will be sent to all 12,400 of them.')
    expect(dialog.querySelector('.odc-figure')).toHaveTextContent('12,400')
  })

  it('never says the audience is cut at 10,000: it says everyone gets it', async () => {
    setup()
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).not.toMatch(/only\s+10,000/i)
    expect(dialog.textContent).not.toMatch(/first\s+10,000/i)
    expect(dialog).toHaveTextContent('more than 10,000 customers')
  })

  it('without a known number it says «all of them», never a made-up figure', async () => {
    setup({ count: null })
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Send to a large audience?')
    expect(dialog).toHaveTextContent('The campaign will be sent to all of them.')
    expect(dialog.querySelector('.odc-figure')).toBeNull()
  })

  it.each([
    ['send', 'It goes out now'],
    ['schedule', 'It goes out at the scheduled time'],
    ['create', 'It starts sending to them now']
  ])('says what «%s» means', async (action, text) => {
    setup({ action })
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(text)
  })

  it('«Send anyway» confirms and «Cancel» cancels', async () => {
    const { user, onConfirm, onCancel } = setup()
    await screen.findByRole('alertdialog')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Send anyway' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('draws nothing while closed', () => {
    setup({ open: false })
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
