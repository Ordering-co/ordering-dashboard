/* eslint-disable import/first */
// redesign stores: the «Places» section of a store, a list of place groups whose rows open the group sheet. Real: the
// rows (PlaceRows), Checkbox, Button, Skeleton. Simulated: the language, the controller (its handlers are spies), the URL helpers and
// the group sheet (a stub that shows which group it was given).
import React from 'react'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ addQueryToUrl: vi.fn(), removeQueryToUrl: vi.fn() }))

vi.mock('../../../../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{ loading: false, dictionary: {} }, (_key, fallback) => fallback]
}))
vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {} }, (_key, fallback) => fallback],
  BusinessPlaceGroupList: () => null
}))
vi.mock('../../../../utils', () => ({ addQueryToUrl: mocks.addQueryToUrl, removeQueryToUrl: mocks.removeQueryToUrl }))
vi.mock('../../BusinessPlaceGroup', async (importOriginal) => ({
  ...(await importOriginal()),
  BusinessPlaceGroup: ({ placeGroup, businessId, onClose }) => (
    <div data-testid='group-sheet' data-business={businessId}>
      <span>{placeGroup ? `Group ${placeGroup.name}` : 'New group'}</span>
      <button type='button' onClick={onClose}>Stub close</button>
    </div>
  )
}))

import { BusinessPlaceGroupListUI } from '../index'

const GROUPS = [
  { id: 1, name: 'Patio', enabled: true },
  { id: 2, name: 'Terrace', enabled: false }
]

const mount = (props = {}, url = '/stores/list?id=7&section=places') => {
  const handlers = {
    handleChangeEnabled: vi.fn(),
    handleMultiChangeEnabled: vi.fn(),
    getMultiCheckStatus: vi.fn(() => false),
    handleSuccessAddPlaceGroup: vi.fn(),
    handleSuccessUpdatePlaceGroup: vi.fn(),
    handleSuccessDeletePlaceGroup: vi.fn()
  }
  render(
    <MemoryRouter initialEntries={[url]}>
      <BusinessPlaceGroupListUI business={{ id: 7 }} placeGroupList={{ loading: false, placeGroups: GROUPS }} {...handlers} {...props} />
    </MemoryRouter>
  )
  return handlers
}

beforeEach(() => {
  mocks.addQueryToUrl.mockClear()
  mocks.removeQueryToUrl.mockClear()
})
afterEach(cleanup)

describe('BusinessPlaceGroupList', () => {
  it('lists the groups, toggles one or all, and keeps the sheet closed', async () => {
    const user = userEvent.setup()
    const handlers = mount()
    expect(screen.getByRole('heading', { name: 'Places' })).toBeTruthy()
    const list = screen.getByRole('list', { name: 'Places' })

    await user.click(within(list).getByRole('checkbox', { name: 'Patio' }))
    expect(handlers.handleChangeEnabled).toHaveBeenCalledWith(1, { enabled: false })

    await user.click(screen.getByRole('checkbox', { name: 'Places' }))
    expect(handlers.handleMultiChangeEnabled).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('group-sheet')).toBeNull()
  })

  it('opens a group from its row, writes it to the URL and clears it on close', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(within(screen.getByRole('list', { name: 'Places' })).getByRole('button', { name: 'Terrace' }))
    expect(screen.getByText('Group Terrace')).toBeTruthy()
    expect(screen.getByTestId('group-sheet').getAttribute('data-business')).toBe('7')
    expect(mocks.addQueryToUrl).toHaveBeenCalledWith({ place_group: 2 })

    await user.click(screen.getByRole('button', { name: 'Stub close' }))
    expect(screen.queryByTestId('group-sheet')).toBeNull()
    expect(mocks.removeQueryToUrl).toHaveBeenCalledWith(['place_group'])
  })

  it('«Add places» (header and link) opens a new group', async () => {
    const user = userEvent.setup()
    mount()
    const adds = screen.getAllByRole('button', { name: 'Add places' })
    expect(adds).toHaveLength(2)
    await user.click(adds[0])
    expect(screen.getByText('New group')).toBeTruthy()
    expect(mocks.addQueryToUrl).not.toHaveBeenCalled()
  })

  it('a group in the URL opens on arrival without rewriting the URL', () => {
    mount({}, '/stores/list?id=7&section=places&place_group=2')
    expect(screen.getByText('Group Terrace')).toBeTruthy()
    expect(mocks.addQueryToUrl).not.toHaveBeenCalled()
  })

  it('while loading it shows busy rows and no link to add', () => {
    mount({ placeGroupList: { loading: true, placeGroups: [] } })
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true')
    expect(screen.getAllByRole('button', { name: 'Add places' })).toHaveLength(1)
  })
})
