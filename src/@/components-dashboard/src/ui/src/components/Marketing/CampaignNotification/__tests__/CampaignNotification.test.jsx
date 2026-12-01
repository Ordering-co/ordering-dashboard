import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders, defaultTheme } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback],
  useApi: () => [{}, { configurations: { subdomain: 'ordering' } }],
  useEvent: () => [{ emit: () => {} }]
}))

import { CampaignNotification } from '../index'

const theme = { ...defaultTheme, images: { general: { mobileHalfMask: 'mask.png' } } }

const setup = ({ isAddMode = false, title = 'Hello title', body = 'World body', ...extra } = {}) => {
  const handlers = {
    handleChangeData: vi.fn(),
    handleChangeContact: vi.fn(),
    handleUpdateContact: vi.fn(),
    handleAddCampaign: vi.fn()
  }
  renderWithProviders(
    <CampaignNotification
      isAddMode={isAddMode}
      contactState={{ loading: false, changes: { contact_data: { title, body } } }}
      formState={{ changes: {} }}
      categoryList={{ loading: false, categories: [{ key: 'notification', configs: [{ key: 'firebase_service_account', value: 'x' }] }] }}
      {...handlers}
      {...extra}
    />,
    { theme }
  )
  return handlers
}

describe('CampaignNotification', () => {
  it('each key reaches handleChangeData with the field name and the typed value', async () => {
    const user = userEvent.setup()
    const { handleChangeData } = setup({ title: '', body: '' })
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'A')
    expect(handleChangeData).toHaveBeenLastCalledWith({ target: { name: 'title', value: 'A' } })
  })

  it('Save on an existing campaign calls handleUpdateContact, Add on a new one calls handleAddCampaign', async () => {
    const user = userEvent.setup()
    const existing = setup()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(existing.handleUpdateContact).toHaveBeenCalledTimes(1)
    expect(existing.handleAddCampaign).not.toHaveBeenCalled()
  })

  it('Add on a new campaign calls handleAddCampaign', async () => {
    const user = userEvent.setup()
    const added = setup({ isAddMode: true })
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(added.handleAddCampaign).toHaveBeenCalledTimes(1)
    expect(added.handleUpdateContact).not.toHaveBeenCalled()
  })

  it('a missing title stops the save and says so in the alert', async () => {
    const user = userEvent.setup()
    const { handleUpdateContact } = setup({ title: '' })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(handleUpdateContact).not.toHaveBeenCalled()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Title is required')
  })

  it('a missing body stops the save and says so in the alert', async () => {
    const user = userEvent.setup()
    const { handleUpdateContact } = setup({ body: '' })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(handleUpdateContact).not.toHaveBeenCalled()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Body is required')
  })

  it('without OneSignal or Firebase it shows the gate and no fields', () => {
    setup({ categoryList: { loading: true, categories: [] } })
    expect(screen.getByRole('button', { name: 'Tech Support' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
  })
})
