/* eslint-disable import/first */
// redesign bugs E (row 42 D18): a failed save showed the editor's alert and its Information form's alert, both titled
// «Business type». The editor shows it once, in the Product AlertDialog named Category, and tells the form not to.
import React from 'react'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import themeJson from '~/theme.json'

const mocks = vi.hoisted(() => ({ infoProps: [] }))

vi.mock('~components', () => ({
  useLanguage: () => [{}, (_key, text) => text]
}))
vi.mock('../../../../../../components/BusinessProductsCategoyDetails', () => ({
  BusinessProductsCategoyDetails: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))
vi.mock('../../SeoOptions', () => ({ SeoOptions: () => null }))
vi.mock('../../BusinessCategoryInfoSettingList', () => ({ BusinessCategoryInfoSettingList: () => null }))
vi.mock('../../BusinessProductsCategoyInfo', () => ({
  BusinessProductsCategoyInfo: (props) => {
    mocks.infoProps.push(props)
    return null
  }
}))
vi.mock('../../SnoozeComponent', () => ({ SnoozeComponent: () => null }))

import { BusinessProductsCategoyDetails } from '../index'

afterEach(() => {
  cleanup()
  mocks.infoProps.length = 0
})

describe('BusinessProductsCategoyDetails · API error', () => {
  it('shows a failed save once, in an alert named Category, and the Information form is told not to', async () => {
    renderWithProviders(
      <BusinessProductsCategoyDetails
        businessState={{ loading: false, business: {} }}
        formState={{ changes: { name: 'Pizzas' }, result: { error: true, result: ['The name is taken'] } }}
        categorySelected={{ id: 5, name: 'Pizzas' }}
        handleChangeItem={vi.fn()}
        handleChangeCheckBox={vi.fn()}
        handleUpdateClick={vi.fn()}
      />,
      { initialEntries: ['/stores/list'], theme: themeJson }
    )
    expect(await screen.findAllByRole('alertdialog')).toHaveLength(1)
    expect(screen.getByRole('alertdialog', { name: 'Category' })).toHaveTextContent('The name is taken')
    expect(mocks.infoProps.at(-1)).toMatchObject({ resultErrorShownByHost: true })
  })

  it('OK closes the alert', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <BusinessProductsCategoyDetails
        businessState={{ loading: false, business: {} }}
        formState={{ changes: { name: 'Pizzas' }, result: { error: true, result: ['The name is taken'] } }}
        categorySelected={{ id: 5, name: 'Pizzas' }}
        handleChangeItem={vi.fn()}
        handleChangeCheckBox={vi.fn()}
        handleUpdateClick={vi.fn()}
      />,
      { initialEntries: ['/stores/list'], theme: themeJson }
    )
    await user.click(await screen.findByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('asks before deleting a category and runs the delete only when Accept is pressed', async () => {
    const user = userEvent.setup()
    const handleDeleteCategory = vi.fn()
    renderWithProviders(
      <BusinessProductsCategoyDetails
        businessState={{ loading: false, business: {} }}
        formState={{ changes: { name: 'Pizzas', enabled: true } }}
        categorySelected={{ id: 5, name: 'Pizzas' }}
        handleChangeItem={vi.fn()}
        handleChangeCheckBox={vi.fn()}
        handleUpdateClick={vi.fn()}
        handleDeleteCategory={handleDeleteCategory}
      />,
      { initialEntries: ['/stores/list'], theme: themeJson }
    )
    await user.click(screen.getByRole('button', { name: 'More actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('Are you sure that you want to delete this category?')
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(handleDeleteCategory).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())

    await user.click(screen.getByRole('button', { name: 'More actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Accept' }))
    expect(handleDeleteCategory).toHaveBeenCalledTimes(1)
  })
})
