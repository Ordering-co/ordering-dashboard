/* eslint-disable import/first */
// Settings › Language Manager › list view in Product pieces: the Product pagination pages the translations (10 by default, the
// URL's page and pageSize kept), «Add new key» is a Product button that opens the creation row, the loading state is Product
// skeletons, and the alert of a failed creation is the Product alert, which a click on it does not count as a click outside the row.
import React from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const ctl = vi.hoisted(() => ({ props: null }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  LanguageTransTable: ({ UIComponent, ...props }) => <UIComponent {...props} {...ctl.props} />
}))
vi.mock('../../../../utils', () => ({ addQueryToUrl: vi.fn() }))

import { LanguageTransTable } from '../index'

const translations = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, key: `KEY_${i + 1}`, text: `Text ${i + 1}` }))

const render = (extra = {}) => {
  ctl.props = {
    translationList: { loading: false, translations },
    searchValue: '',
    handleChangeText: vi.fn(),
    creationFormState: { changes: {}, loading: false },
    handleChangeInput: vi.fn(),
    handleUpdateClick: vi.fn(),
    textEditState: {},
    ...extra
  }
  return renderWithProviders(<LanguageTransTable />)
}

describe('LanguageTransTable · Product pieces', () => {
  it('pages the translations with the Product pagination, 10 at a time', async () => {
    const user = userEvent.setup()
    render()
    expect(screen.getByText('KEY_10')).toBeInTheDocument()
    expect(screen.queryByText('KEY_11')).toBeNull()
    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(within(nav).getByText(/Showing/)).toHaveTextContent('Showing 1–10 of 12')

    await user.click(within(nav).getByRole('button', { name: 'Next page' }))
    expect(screen.getByText('KEY_11')).toBeInTheDocument()
    expect(screen.queryByText('KEY_1')).toBeNull()
  })

  it('«Add new key» is a Product link button that opens the creation row', async () => {
    const user = userEvent.setup()
    render()
    const add = screen.getByRole('button', { name: 'Add new key' })
    expect(add).toHaveClass('odc-btn')
    await user.click(add)
    expect(screen.getByPlaceholderText('Write a key')).toBeInTheDocument()
  })

  it('shows Product skeletons while it loads, with no pagination', () => {
    const { container } = render({ translationList: { loading: true, translations: [] } })
    expect(container.querySelectorAll('.odc-skeleton').length).toBeGreaterThan(0)
    expect(container.querySelector('.react-loading-skeleton')).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).toBeNull()
  })

  it('a failed creation opens the Product alert, and accepting it does not send the new row again', async () => {
    const user = userEvent.setup()
    const handleUpdateClick = vi.fn()
    const view = render({ handleUpdateClick })
    await user.click(screen.getByRole('button', { name: 'Add new key' }))
    ctl.props = { ...ctl.props, creationFormState: { changes: { key: 'A', text: 'B' }, loading: false, result: { error: true, result: ['Key already exists'] } } }
    view.rerender(<LanguageTransTable />)

    const alert = await screen.findByRole('alertdialog')
    expect(alert).toHaveTextContent('Key already exists')
    await user.click(within(alert).getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(handleUpdateClick).not.toHaveBeenCalled()
  })
})
