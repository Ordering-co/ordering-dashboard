import React from 'react'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useUtils: () => [{ optimizeImage: src => src }],
  useEvent: () => [{ emit: vi.fn() }],
  useConfig: () => [{ configs: {} }],
  useApi: () => [{}],
  useToast: () => [null, { showToast: vi.fn(), hideToast: vi.fn() }],
  useAssistantRecordChanges: () => {},
  ToastType: { Info: 'info', Success: 'success' },
  useSession: () => [{ user: { level: 0 } }]
}))
vi.mock('../../../../hooks/useFeaturedRestriction', () => ({ useFeaturedRestriction: () => false }))
vi.mock('../../../../hooks/useWebsiteUrl', () => ({ useStoreWebsiteUrl: () => null }))
vi.mock('../../../Shared/Product/useIsPhone', () => ({ useIsPhone: () => false }))

import { StoresTable } from '../StoresTable'

afterEach(cleanup)

const draw = (props = {}) => render(
  <MemoryRouter>
    <StoresTable
      businessList={{ loading: false, error: null, businesses: [] }}
      pagination={{ currentPage: 1, pageSize: 10, total: 0 }}
      businessIds={[]}
      selectedBusinessActiveState
      viewMethod='list'
      citiesList={[]}
      isTutorialMode
      allowBusinessRegister
      {...props}
    />
  </MemoryRouter>
)

describe('first store states', () => {
  it('shows a Product state without an illustration and keeps the add action', async () => {
    const add = vi.fn()
    const { container } = draw({ handleOpenAddBusiness: add })
    expect(screen.getByText('You have no stores yet')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Add your first store' }))
    expect(add).toHaveBeenCalledOnce()
  })

  it('offers clearing filters instead of first store when tutorial is active', async () => {
    const clear = vi.fn()
    draw({ filtered: true, onClearFilters: clear })
    expect(screen.queryByRole('button', { name: 'Add your first store' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(clear).toHaveBeenCalledOnce()
  })

  it('does not offer add without permission and keeps errors distinct', () => {
    const { unmount } = draw({ allowBusinessRegister: false })
    expect(screen.queryByRole('button', { name: 'Add your first store' })).toBeNull()
    unmount()
    draw({ businessList: { loading: false, error: ['Internal error'], businesses: [] } })
    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load the stores.")
    expect(screen.queryByRole('button', { name: 'Add your first store' })).toBeNull()
  })
})
