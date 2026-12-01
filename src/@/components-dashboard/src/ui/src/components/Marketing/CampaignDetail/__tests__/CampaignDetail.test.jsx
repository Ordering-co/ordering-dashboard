import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const addQueryToUrl = vi.hoisted(() => vi.fn())

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback],
  CampaignDetail: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

vi.mock('../../../../utils', () => ({ addQueryToUrl }))
vi.mock('../../../../hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 1280 }) }))
vi.mock('../../CampaignDetailGeneral', () => ({ CampaignDetailGeneral: () => <div data-testid='general-panel' /> }))
vi.mock('../../CampaignEmail', () => ({ CampaignEmail: () => <div data-testid='email-panel' /> }))
vi.mock('../../CampaignSMS', () => ({ CampaignSMS: () => null }))
vi.mock('../../CampaignWhatsapp', () => ({ CampaignWhatsapp: () => null }))
vi.mock('../../CampaignNotification', () => ({ CampaignNotification: () => null }))
vi.mock('../../CampaignPopup', () => ({ CampaignPopup: () => null }))
vi.mock('../../CampaignWebHook', () => ({ CampaignWebHook: () => null }))

import { CampaignDetail } from '../index'

const renderDetail = (props = {}) => renderWithProviders(
  <CampaignDetail
    isAddMode
    formState={{ changes: {}, loading: false }}
    campaignState={{ campaign: null }}
    contactState={{ changes: { contact_type: 'email' } }}
    handleDeleteCampaign={vi.fn()}
    {...props}
  />
)

describe('CampaignDetail tabs', () => {
  beforeEach(() => addQueryToUrl.mockClear())

  it('renders General and Content as native buttons with exact pressed state', () => {
    renderDetail()
    const general = screen.getByRole('button', { name: 'General' })
    const content = screen.getByRole('button', { name: 'Content' })
    ;[general, content].forEach(tab => {
      expect(tab.tagName).toBe('BUTTON')
      expect(tab).toHaveAttribute('type', 'button')
    })
    expect(general).toHaveAttribute('aria-pressed', 'true')
    expect(content).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('general-panel')).toBeInTheDocument()
  })

  it('leaves the name and the expand action to the panel that mounts it', () => {
    renderDetail({ isAddMode: false })
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Open as page' })).toBeNull()
    expect(screen.getByRole('button', { name: 'More actions' })).toBeInTheDocument()
  })

  it('reaches the tabs with Tab and Enter on Content calls handleTabClick', async () => {
    const user = userEvent.setup()
    renderDetail()
    const general = screen.getByRole('button', { name: 'General' })
    const content = screen.getByRole('button', { name: 'Content' })

    await user.tab()
    expect(general).toHaveFocus()
    await user.tab()
    expect(content).toHaveFocus()

    addQueryToUrl.mockClear()
    await user.keyboard('{Enter}')
    expect(addQueryToUrl).toHaveBeenCalledTimes(1)
    expect(addQueryToUrl).toHaveBeenCalledWith({ tab: 'content' })
    expect(content).toHaveAttribute('aria-pressed', 'true')
    expect(general).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('email-panel')).toBeInTheDocument()
    expect(screen.queryByTestId('general-panel')).toBeNull()
  })

  it('announces a failed contact save and keeps the editor open', async () => {
    const user = userEvent.setup()
    renderDetail({
      isAddMode: false,
      contactState: { changes: { contact_type: 'email' }, error: ['Contact update rejected'] }
    })

    await user.click(screen.getByRole('button', { name: 'Content' }))

    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't save the changes. Try again.")
    expect(screen.getByRole('alert')).toHaveTextContent('Contact update rejected')
    expect(screen.getByTestId('email-panel')).toBeVisible()
  })
})

describe('CampaignDetail delete', () => {
  it('asks before deleting and calls handleDeleteCampaign only on Accept', async () => {
    const user = userEvent.setup()
    const handleDeleteCampaign = vi.fn()
    renderDetail({ isAddMode: false, campaignState: { campaign: { id: 7, name: 'Spring' } }, handleDeleteCampaign })

    await user.click(screen.getByRole('button', { name: 'More actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))

    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Are you sure to delete this Campaign?')
    expect(handleDeleteCampaign).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: 'Accept' }))
    expect(handleDeleteCampaign).toHaveBeenCalledTimes(1)
  })

  it('has no actions menu while adding', () => {
    renderDetail()
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull()
  })
})
