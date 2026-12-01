import React from 'react'
import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

import { Businesses } from '../BannerDetails/Businesses'
import { BusinessLink } from '../BannerImageDetails/BusinessLink'
import { CampaignHeader } from '../CampaignHeader'
import { CampaignList } from '../CampaignList'
import { CampaignUserList } from '../CampaignUsersList'
import { PageBanners } from '../PageBanner'

vi.mock('../../../../../index', () => ({
  useLanguage: () => [{ language: { code: 'en' } }, (_key, fallback) => fallback],
  useSession: () => [{ user: { level: 1 } }],
  useUtils: () => [{ optimizeImage: image => image }],
  CampaignUserList: ({ UIComponent, ...props }) => <UIComponent {...props} />,
  AdBannersList: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

vi.mock('../../../contexts/InfoShareContext', () => ({
  useInfoShare: () => [{ isCollapse: false }, {}]
}))

vi.mock('../../Shared', () => ({
  ColumnAllowSettingPopover: () => null,
  NotFoundSource: () => null,
  SideBar: () => null
}))

vi.mock('../BannerDetails', () => ({ BannerDetails: () => null }))

const businesses = [{ id: 7, name: 'Bakery' }]
const businessList = {
  loading: false,
  businesses,
  pagination: { current_page: 2, total_pages: 7, page_size: 10 }
}
const pagination = () => screen.getByRole('navigation', { name: 'Pagination' })

afterEach(() => vi.useRealTimers())

describe('Marketing search and pagination', () => {
  it.each([
    ['campaign header', onSearch => <CampaignHeader handleChangeSearch={onSearch} />],
    ['banner businesses', onSearch => <Businesses businessList={businessList} actionState={{}} isAddMode searchBusinesses={onSearch} />],
    ['banner image business link', onSearch => <BusinessLink businessList={businessList} onSearch={onSearch} />]
  ])('keeps the 750 ms typing delay and immediately clears and refocuses the %s', (_name, component) => {
    vi.useFakeTimers()
    const onSearch = vi.fn()
    renderWithProviders(component(onSearch))
    const input = screen.getByRole('searchbox', { name: 'Search' })
    fireEvent.change(input, { target: { value: 'bak' } })
    act(() => vi.advanceTimersByTime(400))
    fireEvent.change(input, { target: { value: 'bakery' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    act(() => vi.advanceTimersByTime(749))
    expect(onSearch).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('bakery')
    fireEvent.change(input, { target: { value: 'bread' } })
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    expect(onSearch).toHaveBeenLastCalledWith('')
    act(() => vi.advanceTimersByTime(750))
    expect(onSearch).toHaveBeenCalledTimes(2)
  })

  it('preserves campaign header action order and externally supplied search', () => {
    const getCampaignList = vi.fn()
    const handleOpenDetail = vi.fn()
    renderWithProviders(
      <CampaignHeader
        searchValue='external'
        paginationProps={{ currentPage: 2, pageSize: 25 }}
        getCampaignList={getCampaignList}
        handleOpenDetail={handleOpenDetail}
      />
    )
    const refresh = screen.getByRole('button', { name: 'Refresh' })
    const add = screen.getByRole('button', { name: 'Add Campaign' })
    const search = screen.getByRole('searchbox', { name: 'Search' })
    expect(refresh.compareDocumentPosition(add)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(add.compareDocumentPosition(search)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(search).toHaveValue('external')
    fireEvent.click(refresh)
    fireEvent.click(add)
    expect(getCampaignList).toHaveBeenCalledExactlyOnceWith(2, 25)
    expect(handleOpenDetail).toHaveBeenCalledExactlyOnceWith({})
  })

  it.each([
    ['banner businesses', onPageChange => <Businesses businessList={businessList} actionState={{}} isAddMode handleChangeBusinessPage={onPageChange} />],
    ['banner image business link', onPageChange => <BusinessLink businessList={businessList} handleChangeBusinessPage={onPageChange} />]
  ])('retains step and direct jump callbacks for %s with only a page count', (_name, component) => {
    const onPageChange = vi.fn()
    renderWithProviders(component(onPageChange))
    const nav = within(pagination())
    expect(nav.getByRole('status')).toHaveTextContent('Page 2 of 7')
    expect(nav.queryByText(/Showing|70/)).not.toBeInTheDocument()
    expect(nav.queryByText('Items per page')).not.toBeInTheDocument()
    fireEvent.click(nav.getByRole('button', { name: 'Next page' }))
    expect(onPageChange).toHaveBeenLastCalledWith(3)
    const page = nav.getByRole('textbox', { name: 'Page' })
    fireEvent.change(page, { target: { value: '20' } })
    fireEvent.keyDown(page, { key: 'Enter' })
    expect(onPageChange).toHaveBeenLastCalledWith(7)
  })

  it('filters page banners immediately and clears by keyboard', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <PageBanners
        title='Page banners'
        isSearhShow
        setMoveDistance={vi.fn()}
        bannersListState={{ loading: false, banners: [{ id: 7, name: 'Bakery', enabled: true }, { id: 8, name: 'Drinks', enabled: false }] }}
      />
    )
    const input = screen.getByRole('searchbox', { name: 'Search' })
    await user.type(input, 'bAk')
    expect(screen.getByText('Bakery')).toBeVisible()
    expect(screen.queryByText('Drinks')).not.toBeInTheDocument()
    screen.getByRole('button', { name: 'Clear search' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('Drinks')).toBeVisible()
    expect(input).toHaveFocus()
  })

  it('passes the campaign list size and page to its existing controller callbacks', async () => {
    const user = userEvent.setup()
    const getCampaignList = vi.fn()
    const setPaginationProps = vi.fn()
    const props = { pageSize: 10, currentPage: 4, totalPages: 5, totalItems: 42, from: 31 }
    renderWithProviders(
      <CampaignList
        campaignList={{ loading: false, campaigns: [{ id: 1, name: 'Welcome' }] }}
        paginationProps={props}
        getCampaignList={getCampaignList}
        setPaginationProps={setPaginationProps}
      />
    )
    expect(pagination()).toHaveTextContent('Showing 31–40 of 42')
    await user.click(within(pagination()).getByRole('button', { name: 'Next page' }))
    expect(getCampaignList).toHaveBeenLastCalledWith(5, 10)
    await user.click(within(pagination()).getByRole('button', { name: 'Items per page 10' }))
    await user.click(await screen.findByRole('menuitemradio', { name: '25' }))
    expect(setPaginationProps).toHaveBeenCalledExactlyOnceWith({ ...props, pageSize: 25 })
    expect(getCampaignList).toHaveBeenLastCalledWith(2, 25)
  })

  it('paginates matching campaign recipients, using their actual count', () => {
    const users = Array.from({ length: 13 }, (_entry, index) => ({
      open_at: index < 12,
      user: { name: `Recipient ${index + 1}` }
    }))
    renderWithProviders(<CampaignUserList title='Opens' isOpens userListState={{ users, loading: false }} />)
    expect(pagination()).toHaveTextContent('Showing 1–10 of 12')
    fireEvent.click(within(pagination()).getByRole('button', { name: 'Next page' }))
    expect(pagination()).toHaveTextContent('Showing 11–12 of 12')
    expect(screen.getByText('Recipient 12')).toBeVisible()
    expect(screen.queryByText('Recipient 13')).not.toBeInTheDocument()
  })
})
