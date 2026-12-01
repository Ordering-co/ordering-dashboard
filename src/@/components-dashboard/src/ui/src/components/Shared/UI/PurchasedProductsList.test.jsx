import React from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'styled-components'
import { afterEach, describe, expect, it, vi } from 'vitest'

import theme from '~/theme.json'
import { createDashboardTheme } from '~/brand/adapter'
import { PurchasedProductsList } from './PurchasedProductsList'

vi.mock('../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback]
}))

vi.mock('../../../contexts/InfoShareContext', () => ({
  useInfoShare: () => [{ isCollapse: false }, { handleMenuCollapse: vi.fn() }]
}))

describe('PurchasedProductsList detail sheet', () => {
  afterEach(() => vi.restoreAllMocks())

  it('opens details separately from purchase actions and returns focus on dismissal', async () => {
    const user = userEvent.setup()
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const driverAppUrl = 'https://apps.ordering.co/store/marketplace?category=306&product=1718'
    render(
      <ThemeProvider theme={createDashboardTheme({ ...theme, images: { apps: {}, icons: {}, general: {} } })}>
        <PurchasedProductsList />
      </ThemeProvider>
    )

    const trigger = screen.getByRole('button', { name: /Driver App/ })
    const row = trigger.closest('tbody')
    const purchaseActions = within(row).getAllByRole('button', { name: 'Purchase now' })
    expect(purchaseActions).toHaveLength(2)
    for (const action of purchaseActions) {
      expect(action).toHaveAttribute('type', 'submit')
      await user.click(action)
    }
    expect(open.mock.calls).toEqual([
      [driverAppUrl, '_blank', 'noopener,noreferrer'],
      [driverAppUrl, '_blank', 'noopener,noreferrer']
    ])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(row)
    const sheet = await screen.findByRole('dialog', { name: trigger.textContent })
    expect(within(sheet).getByText(/This App is delivered in less than 5 working days/)).toBeVisible()
    open.mockClear()
    for (const name of ['App store', 'Google play']) {
      const action = within(sheet).getByRole('button', { name })
      expect(action).toHaveAttribute('type', 'button')
      await user.click(action)
    }
    expect(open.mock.calls).toEqual([
      [driverAppUrl, '_blank', 'noopener,noreferrer'],
      [driverAppUrl, '_blank', 'noopener,noreferrer']
    ])

    await user.keyboard('{Escape}')
    await waitFor(() => expect(sheet).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()

    await user.click(trigger)
    const reopened = await screen.findByRole('dialog', { name: trigger.textContent })
    await user.click(within(reopened).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(reopened).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()
  })
})
