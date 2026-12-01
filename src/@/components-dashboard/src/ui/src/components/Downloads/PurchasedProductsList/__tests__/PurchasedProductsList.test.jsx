/* eslint-disable import/first */
import React from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'styled-components'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const runtime = vi.hoisted(() => ({ collapse: vi.fn() }))
vi.mock('../../../../../../index', () => ({
  useApi: () => [{}, { configurations: { subdomain: 'tenant.test' } }],
  useLanguage: () => [{}, (key, fallback) => fallback || key]
}))
vi.mock('../../../../contexts/InfoShareContext', () => ({ useInfoShare: () => [{ isCollapse: true }, { handleMenuCollapse: runtime.collapse }] }))

import { PurchasedProductsList } from '../index'

const imageKeys = ['storeApp', 'driverApp', 'posApp', 'kioskApp', 'callCenterApp']
const appImages = Object.fromEntries(imageKeys.map(key => [key, `/${key}.png`]))
const fixtureTheme = {
  rtl: false,
  images: {
    apps: appImages,
    general: { appStore: '/app-store.png', googlePlay: '/google-play.png' },
    icons: { delivery: '/delivery.svg', posTerminal: '/pos.svg', poster: '/poster.svg', apple: '/apple.svg', android: '/android.svg' }
  },
  colors: { backgroundPage: '#fff', borderColor: '#ccc', headingColor: '#111', lightGray: '#555', lightPrimary: '#eef', primary: '#06f' }
}
const renderProduct = content => render(<ThemeProvider theme={fixtureTheme}>{content}</ThemeProvider>)

beforeEach(() => {
  runtime.collapse.mockClear()
  vi.restoreAllMocks()
})

describe('L2e-E5 purchased products', () => {
  it('keeps Purchased actions as exact window.open calls and excludes them from row selection', async () => {
    const user = userEvent.setup()
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderProduct(<PurchasedProductsList />)
    const purchase = screen.getAllByRole('button', { name: 'Purchase now' })[0]
    await user.click(purchase)
    expect(open).toHaveBeenCalledWith('https://apps.ordering.co/store/marketplace?category=306&product=1717', '_blank', 'noopener,noreferrer')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Store App 2.0' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('fully branded with your guidelines')
  })

  it('keeps detail open for inside clicks, restores focus on scrim dismissal, and removes the overlay on unmount', async () => {
    const user = userEvent.setup()
    const { unmount } = renderProduct(<PurchasedProductsList />)
    const opener = screen.getByRole('button', { name: 'Store App 2.0' })

    await user.click(opener)
    const detail = await screen.findByRole('dialog', { name: 'Store App 2.0' })
    const portal = detail.closest('.odc-overlay-portal')
    const scrim = portal.querySelector('.odc-overlay-backdrop')
    expect(scrim).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Store App 2.0' })).not.toBeInTheDocument()

    await user.click(within(detail).getByText(/fully branded with your guidelines/))
    expect(screen.getByRole('dialog', { name: 'Store App 2.0' })).toBe(detail)

    await user.click(scrim)
    await waitFor(() => expect(detail).not.toBeInTheDocument())
    await waitFor(() => expect(opener).toHaveFocus())

    await user.click(opener)
    const reopened = await screen.findByRole('dialog', { name: 'Store App 2.0' })
    const reopenedPortal = reopened.closest('.odc-overlay-portal')
    expect(reopenedPortal.querySelector('.odc-overlay-backdrop')).toBeInTheDocument()

    unmount()
    expect(reopened).not.toBeInTheDocument()
    expect(reopenedPortal).not.toBeInTheDocument()
    expect(document.querySelector('.odc-overlay-backdrop')).not.toBeInTheDocument()
  })

  it('keeps the collapsed-menu callback exact', async () => {
    const user = userEvent.setup()
    renderProduct(<PurchasedProductsList />)
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    expect(runtime.collapse).toHaveBeenCalledTimes(1)
    expect(runtime.collapse).toHaveBeenCalledWith(false)
  })
})
