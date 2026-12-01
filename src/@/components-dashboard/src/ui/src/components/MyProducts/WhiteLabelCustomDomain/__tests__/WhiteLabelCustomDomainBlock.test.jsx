import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import dashboardTheme from '~/theme.json'

const showToast = vi.hoisted(() => vi.fn())

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useApi: () => [{ root: 'https://api.test' }],
  useSession: () => [{ token: 'token-1' }],
  useToast: () => [{}, { showToast }],
  ToastType: { Info: 'info', Error: 'error', Success: 'success' }
}))

import { WhiteLabelCustomDomainBlock } from '../WhiteLabelCustomDomainBlock'

const site = { id: 7, domain: 'shop.example.com', ssl_status: 'issued', ssl_process_status: 'ended' }

afterEach(() => { vi.unstubAllGlobals() })

describe('WhiteLabelCustomDomainBlock', () => {
  it('asks before removing the domain and removes it only after Accept', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn(async () => ({ json: async () => ({ error: false, result: { id: 7 } }) }))
    vi.stubGlobal('fetch', fetchMock)
    const setSite = vi.fn()
    renderWithProviders(<WhiteLabelCustomDomainBlock site={site} setSite={setSite} onRequestEdit={vi.fn()} />, { theme: dashboardTheme })

    await user.click(screen.getByRole('button', { name: 'Remove domain' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove domain' })
    expect(within(dialog).getByText('Are you sure you want to remove the current custom domain?')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.test/sites/7')
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ domain: null })
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(setSite).toHaveBeenCalled()
  })

  it('keeps the domain when the question is cancelled', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderWithProviders(<WhiteLabelCustomDomainBlock site={site} setSite={vi.fn()} onRequestEdit={vi.fn()} />, { theme: dashboardTheme })

    await user.click(screen.getByRole('button', { name: 'Remove domain' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove domain' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('offers the request when there is no domain yet', async () => {
    const user = userEvent.setup()
    const onRequestEdit = vi.fn()
    renderWithProviders(
      <WhiteLabelCustomDomainBlock site={{ id: 7, domain: null, ssl_status: 'void', ssl_process_status: 'ended' }} onRequestEdit={onRequestEdit} />,
      { theme: dashboardTheme }
    )
    await user.click(screen.getByRole('button', { name: 'Request custom domain' }))
    expect(onRequestEdit).toHaveBeenCalledTimes(1)
  })
})
