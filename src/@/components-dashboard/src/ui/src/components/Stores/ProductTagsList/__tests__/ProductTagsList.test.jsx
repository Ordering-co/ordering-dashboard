/* eslint-disable import/first */
// redesign Product › Labels on Product pieces. Covered: the search still waits for the user to stop typing before it
// asks the controller (the legacy SearchBar lazyLoad), a checkbox toggles its label without opening the panel, a row opens the
// panel of its label in a Sheet that closes with its button, and «Add new label» opens it empty.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const probe = vi.hoisted(() => ({ tags: [], selected: [], handlers: {}, details: [] }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  ProductTagsList: ({ UIComponent, ...props }) => (
    <UIComponent
      {...props}
      tagsState={{ loading: false, tags: probe.tags }}
      searchValue={null}
      selectedTagIds={probe.selected}
      actionState={{ loading: false }}
      {...probe.handlers}
    />
  )
}))
vi.mock('../../ProductTagDetails', () => ({
  ProductTagDetails: (props) => {
    probe.details.push(props.tag)
    return <div data-testid='tag-details'>{props.tag ? `editing ${props.tag.name}` : 'new label'}</div>
  }
}))
vi.mock('../../../../utils', async (importOriginal) => ({
  ...(await importOriginal()),
  addQueryToUrl: vi.fn(),
  removeQueryToUrl: vi.fn()
}))

import { ProductTagsList } from '../index'

beforeEach(() => {
  probe.tags = [{ id: 1, name: 'Vegan', image: null }, { id: 2, name: 'Spicy', image: 'https://img.test/s.png' }]
  probe.selected = [2]
  probe.details = []
  probe.handlers = {
    onSearch: vi.fn(),
    setIsExtendExtraOpen: vi.fn(),
    handleSuccessUpdate: vi.fn(),
    handleSuccessDelete: vi.fn(),
    handleSuccessAdd: vi.fn(),
    handleChangeProductTag: vi.fn(),
    handleSelectNoneTags: vi.fn(),
    handleSelectAllTags: vi.fn()
  }
})

afterEach(() => {
  vi.useRealTimers()
})

describe('ProductTagsList', () => {
  it('lists the labels with their checkbox state and runs select all and none', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductTagsList />)
    expect(screen.getByRole('checkbox', { name: 'Vegan' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('checkbox', { name: 'Spicy' })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('button', { name: 'Select all' }))
    await user.click(screen.getByRole('button', { name: 'Select none' }))
    expect(probe.handlers.handleSelectAllTags).toHaveBeenCalledTimes(1)
    expect(probe.handlers.handleSelectNoneTags).toHaveBeenCalledTimes(1)
  })

  it('waits for the user to stop typing before searching, and clearing searches at once', () => {
    vi.useFakeTimers()
    renderWithProviders(<ProductTagsList />)
    const field = screen.getByRole('searchbox', { name: 'Search' })
    fireEvent.change(field, { target: { value: 've' } })
    act(() => { vi.advanceTimersByTime(700) })
    expect(probe.handlers.onSearch).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(100) })
    expect(probe.handlers.onSearch).toHaveBeenCalledWith('ve')
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(probe.handlers.onSearch).toHaveBeenLastCalledWith('')
  })

  it('a checkbox toggles its label and does not open the panel', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductTagsList />)
    await user.click(screen.getByRole('checkbox', { name: 'Vegan' }))
    expect(probe.handlers.handleChangeProductTag).toHaveBeenCalledWith(true, 1)
    expect(screen.queryByTestId('tag-details')).not.toBeInTheDocument()
  })

  it('a row opens the panel of its label in a titled sheet that closes with its button', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductTagsList />)
    await user.click(screen.getByText('Vegan'))
    expect(await screen.findByRole('dialog', { name: 'Vegan' })).toBeInTheDocument()
    expect(screen.getByTestId('tag-details')).toHaveTextContent('editing Vegan')
    expect(probe.handlers.setIsExtendExtraOpen).toHaveBeenCalledWith(true)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByTestId('tag-details')).not.toBeInTheDocument()
    expect(probe.handlers.setIsExtendExtraOpen).toHaveBeenLastCalledWith(false)
  })

  it('Add new label opens the panel with no label', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductTagsList />)
    await user.click(screen.getByRole('button', { name: 'Add new label' }))
    expect(await screen.findByRole('dialog', { name: 'Add new label' })).toBeInTheDocument()
    expect(screen.getByTestId('tag-details')).toHaveTextContent('new label')
  })
})
