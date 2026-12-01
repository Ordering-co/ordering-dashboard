import React from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders, defaultTheme } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback],
  useApi: () => [{}, { configurations: { subdomain: 'ordering' } }],
  useEvent: () => [{ emit: () => {} }],
  HtmlEditor: ({ UIComponent, ...props }) => (
    <UIComponent {...props} imageListState={{ images: [], loading: false }} insertImageState={{ loading: false, change: {} }} />
  )
}))

import { CampaignEmail } from '../index'
import { getUtils } from '../utils'

beforeAll(() => {
  Range.prototype.getClientRects = () => []
  Range.prototype.getBoundingClientRect = () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 })
  document.elementFromPoint = () => null
})

const smtpKeys = ['email_smtp_use_default', 'email_smtp_host', 'email_smtp_username', 'email_smtp_password', 'email_smtp_encryption', 'email_smtp_port']
const ready = { loading: false, categories: [{ key: 'pro_white_labeling', configs: smtpKeys.map(key => ({ key, value: 'x' })) }] }

const setup = ({ isAddMode = false, title = 'Hello title', body = '<p>World</p>', categoryList = ready } = {}) => {
  const handlers = {
    handleChangeData: vi.fn(),
    handleChangeContact: vi.fn(),
    handleUpdateContact: vi.fn(),
    handleAddCampaign: vi.fn()
  }
  renderWithProviders(
    <CampaignEmail
      isAddMode={isAddMode}
      contactState={{ loading: false, changes: { contact_data: { title, body } } }}
      formState={{ changes: {} }}
      categoryList={categoryList}
      {...handlers}
    />,
    { theme: { ...defaultTheme, images: { general: {} } } }
  )
  return handlers
}

describe('CampaignEmail', () => {
  it('the default template button stages the exact default subject and body', async () => {
    const user = userEvent.setup()
    const { handleChangeData, handleChangeContact } = setup()
    await user.click(screen.getByRole('button', { name: 'Use default template' }))
    const { defaultBodyContent, defaultSubjectContent } = getUtils()
    expect(handleChangeData).toHaveBeenCalledWith({ target: { value: defaultSubjectContent, name: 'title' } })
    expect(handleChangeContact).toHaveBeenCalledWith('body', defaultBodyContent)
  })

  it('each key in the title reaches handleChangeData with the field name and the typed value', async () => {
    const user = userEvent.setup()
    const { handleChangeData } = setup({ title: '' })
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'A')
    expect(handleChangeData).toHaveBeenLastCalledWith({ target: { name: 'title', value: 'A' } })
  })

  it('Save on an existing campaign calls handleUpdateContact, Add on a new one calls handleAddCampaign', async () => {
    const user = userEvent.setup()
    const { handleUpdateContact, handleAddCampaign } = setup()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(handleUpdateContact).toHaveBeenCalledTimes(1)
    expect(handleAddCampaign).not.toHaveBeenCalled()
  })

  it('Add on a new campaign calls handleAddCampaign', async () => {
    const user = userEvent.setup()
    const { handleUpdateContact, handleAddCampaign } = setup({ isAddMode: true })
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(handleAddCampaign).toHaveBeenCalledTimes(1)
    expect(handleUpdateContact).not.toHaveBeenCalled()
  })

  it('a missing title stops the save and says so in the alert', async () => {
    const user = userEvent.setup()
    const { handleUpdateContact } = setup({ title: '' })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(handleUpdateContact).not.toHaveBeenCalled()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Title is required')
  })

  it('without the SMTP setup it shows the gate and no fields', () => {
    setup({ categoryList: { loading: true, categories: [] } })
    expect(screen.getByRole('button', { name: 'Tech Support' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })
})
