import React from 'react'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { DriversGroupsList } from '..'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback]
}))

it('keeps the page and size payloads when only the page count is available', async () => {
  const pagination = { currentPage: 2, pageSize: 10, totalPages: 6 }
  const setPagination = vi.fn()
  renderWithProviders(
    <DriversGroupsList
      driversGroupsState={{ groups: [{ id: 11, name: 'Group 11', type: 0 }], loading: false }}
      isFromStore
      pagination={pagination}
      setPagination={setPagination}
      selectedGroupList={[]}
    />
  )

  const nav = screen.getByRole('navigation', { name: 'Pagination' })
  expect(within(nav).getByText('Page 2 of 6', { selector: '.odc-pagination-range' })).toBeVisible()
  const page = within(nav).getByRole('textbox', { name: 'Page' })
  fireEvent.change(page, { target: { value: '6' } })
  fireEvent.keyDown(page, { key: 'Enter' })
  expect(setPagination).toHaveBeenCalledExactlyOnceWith({ ...pagination, currentPage: 6 })

  const user = userEvent.setup()
  await user.click(within(nav).getByRole('button', { name: 'Items per page 10' }))
  await user.click(await screen.findByRole('menuitemradio', { name: '25' }))
  expect(setPagination).toHaveBeenLastCalledWith({ ...pagination, pageSize: 25 })
})
