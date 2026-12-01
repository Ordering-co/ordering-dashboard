import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const emit = vi.hoisted(() => vi.fn())

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback],
  useEvent: () => [{ emit }]
}))

import { CampaignWebHook } from '../index'

const props = (changes, extra = {}) => ({
  isAddMode: false,
  contactState: { loading: false, changes: { contact_data: changes } },
  formState: { changes: {} },
  handleChangeData: vi.fn(),
  handleUpdateContact: vi.fn(),
  handleAddCampaign: vi.fn(),
  ...extra
})

describe('CampaignWebHook', () => {
  it('hands the controller a plain { target: { name, value } } for each field, as the other editors do', () => {
    const p = props({ title: 'Hi', body: 'There', webhook: 'https://a.test' })
    renderWithProviders(<CampaignWebHook {...p} />)
    fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: 'T' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Messages' }), { target: { value: 'B' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Hooks' }), { target: { value: 'https://b.test' } })
    expect(p.handleChangeData.mock.calls).toEqual([
      [{ target: { name: 'title', value: 'T' } }],
      [{ target: { name: 'body', value: 'B' } }],
      [{ target: { name: 'webhook', value: 'https://b.test' } }]
    ])
  })

  it('saves an existing campaign through handleUpdateContact', async () => {
    const p = props({ title: 'Hi', body: 'There', webhook: 'https://a.test' })
    renderWithProviders(<CampaignWebHook {...p} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(p.handleUpdateContact).toHaveBeenCalledTimes(1)
  })

  it('does not save without a URL and says so in the alert', async () => {
    const p = props({ title: 'Hi', body: 'There' })
    renderWithProviders(<CampaignWebHook {...p} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(p.handleUpdateContact).not.toHaveBeenCalled()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('URL is required')
  })

  it('the Integrations link goes to the integrations page', async () => {
    renderWithProviders(<CampaignWebHook {...props({})} />)
    await userEvent.click(screen.getByRole('button', { name: 'Integrations' }))
    expect(emit).toHaveBeenCalledWith('go_to_page', { page: 'integrations' })
  })
})
