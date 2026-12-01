/* eslint-disable import/first */
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ language: { code: 'en' } }, (key, fallback) => fallback || key]
}))

import { MarketplaceStoresCard } from '../MarketplaceStoresCard'

afterEach(cleanup)

const STORES = [
  { key: '0', id: 10, name: 'Sample Kitchen', slug: 'sample_kitchen_1', enabled: true, hasMenu: true, url: 'https://market.example.test/store/sample_kitchen_1' },
  { key: '3', id: 11, name: 'Taco', slug: 'taco_1', enabled: true, hasMenu: true, url: null },
  { key: '7', id: 12, name: 'Corner Cafe', slug: 'corner_1', enabled: true, hasMenu: false, url: 'https://market.example.test/store/corner_1' }
]

describe('· MarketplaceStoresCard', () => {
  it('lists the stores, says which has no menu, and links «View store» only where the page link is known', () => {
    render(<MarketplaceStoresCard stores={STORES} canOpen={() => true} />)
    expect(screen.getByRole('region', { name: 'Your sample stores' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map(item => item.querySelector('.odc-arrival-demo-name').textContent)).toEqual(['Sample Kitchen', 'Taco', 'Corner Cafe'])
    const links = screen.getAllByRole('link', { name: /^View store/ })
    expect(links.map(link => link.getAttribute('href'))).toEqual(['https://market.example.test/store/sample_kitchen_1', 'https://market.example.test/store/corner_1'])
    expect(links[0]).toHaveAttribute('target', '_blank')
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer')
    expect(links[0]).toHaveAccessibleName('View store: Sample Kitchen')
    expect(screen.getAllByText('No menu yet')).toHaveLength(1)
    expect(screen.getByText(/not affiliated with those businesses/)).toBeInTheDocument()
  })

  it('offers «create more stores» with a link to /stores/add when the person can open it', async () => {
    const onNavigate = vi.fn()
    const canOpen = vi.fn(() => true)
    render(<MarketplaceStoresCard stores={STORES} canOpen={canOpen} onNavigate={onNavigate} />)
    expect(screen.getByText('You can create more stores from your dashboard.')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Add a store' })
    expect(link).toHaveAttribute('href', '/stores/add')
    await userEvent.click(link)
    expect(onNavigate).toHaveBeenCalledWith('/stores/add')
    expect(canOpen).toHaveBeenCalledWith('/stores/add')
  })

  it('draws no sentence at all when the person cannot open /stores/add (a text with no action is a dead end)', () => {
    for (const canOpen of [() => false, undefined]) {
      const { unmount } = render(<MarketplaceStoresCard stores={STORES} canOpen={canOpen} />)
      expect(screen.queryByText(/create more stores/)).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Add a store' })).not.toBeInTheDocument()
      unmount()
    }
  })

  it('draws nothing without stores', () => {
    const { container } = render(<MarketplaceStoresCard stores={[]} canOpen={() => true} />)
    expect(container).toBeEmptyDOMElement()
  })
})
