import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders, defaultTheme } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback],
  useEvent: () => [{ emit: () => {} }]
}))

import { CampaignWhatsapp } from '../index'

const theme = { ...defaultTheme, images: { general: { whatsappHeader: 'header.png' } } }

const props = (changes, extra = {}) => ({
  isAddMode: false,
  contactState: { loading: false, changes: { contact_data: changes } },
  formState: { changes: {} },
  handleChangeData: vi.fn(),
  handleUpdateContact: vi.fn(),
  handleAddCampaign: vi.fn(),
  ...extra
})

describe('CampaignWhatsapp', () => {
  it('hands the controller a plain { target: { name, value } } for each field, as the other editors do', () => {
    const p = props({ title: 'Hi', body: 'There' })
    renderWithProviders(<CampaignWhatsapp {...p} />, { theme })
    fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: 'Hello' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Messages' }), { target: { value: 'World' } })
    expect(p.handleChangeData.mock.calls).toEqual([
      [{ target: { name: 'title', value: 'Hello' } }],
      [{ target: { name: 'body', value: 'World' } }]
    ])
  })

  it('saves an existing campaign through handleUpdateContact', async () => {
    const p = props({ title: 'Hi', body: 'There' })
    renderWithProviders(<CampaignWhatsapp {...p} />, { theme })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(p.handleUpdateContact).toHaveBeenCalledTimes(1)
    expect(p.handleAddCampaign).not.toHaveBeenCalled()
  })

  it('adds a new campaign through handleAddCampaign', async () => {
    const p = props({ title: 'Hi', body: 'There' }, { isAddMode: true })
    renderWithProviders(<CampaignWhatsapp {...p} />, { theme })
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(p.handleAddCampaign).toHaveBeenCalledTimes(1)
    expect(p.handleUpdateContact).not.toHaveBeenCalled()
  })

  it('does not save without a title and says so in the alert', async () => {
    const p = props({ body: 'There' })
    renderWithProviders(<CampaignWhatsapp {...p} />, { theme })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(p.handleUpdateContact).not.toHaveBeenCalled()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Title is required')
  })
})
