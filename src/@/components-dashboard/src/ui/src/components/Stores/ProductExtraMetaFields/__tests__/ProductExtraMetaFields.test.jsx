/* eslint-disable import/first */
// redesign the three custom-fields editors (product extra, option and modifier) share one shape; each deletes through
// a named Product icon button, adds through a submit one, and reports an API error in the Product alert dialog.
import React from 'react'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import themeJson from '~/theme.json'

// The translation hook and the session hook answer with the same objects on every call, as the real ones do: the legacy select
// re-reads them in an effect, and a new one each render would never settle.
const mocks = vi.hoisted(() => ({ language: null, session: [{ user: { level: 0 } }] }))
mocks.language = [{}, (key, text) => text ?? key]

vi.mock('../../../../../../index', () => {
  const controller = ({ UIComponent, ...props }) => <UIComponent {...props} />
  return {
    useSession: () => mocks.session,
    useLanguage: () => mocks.language,
    ProductExtraMetaFields: controller,
    ProductExtraOptionMetaFields: controller,
    ProductExtraSubOptionMetaFields: controller
  }
})
vi.mock('../../../Shared', () => ({ SpinnerLoader: () => null }))
vi.mock('jsoneditor-react', () => ({ JsonEditor: () => null }))

import { ProductExtraMetaFields } from '../index'
import { ProductExtraOptionMetaFields } from '../../ProductExtraOptionMetaFields'
import { ProductExtraSubOptionMetaFields } from '../../ProductExtraSubOptionMetaFields'

const FIELD = { id: 4, key: 'sku', value: 'A-1', value_type: 'text' }

const draw = (Component, over = {}) => {
  const props = {
    businessId: 1,
    extraId: 2,
    optionId: 3,
    metaFieldsList: { loading: false, metaFields: [FIELD] },
    actionState: { loading: false, result: {} },
    handleDeleteMetaField: vi.fn(),
    handeAddMetaField: vi.fn(),
    ...over
  }
  renderWithProviders(<Component {...props} />, { initialEntries: ['/stores/list'], theme: themeJson })
  return props
}

afterEach(cleanup)

describe.each([
  ['ProductExtraMetaFields', ProductExtraMetaFields, { extra_id: 2 }],
  ['ProductExtraOptionMetaFields', ProductExtraOptionMetaFields, { extra_id: 2, option_id: 3 }],
  ['ProductExtraSubOptionMetaFields', ProductExtraSubOptionMetaFields, { extra_id: 2, option_id: 3 }]
])('%s', (_name, Component, ids) => {
  it('deletes a field by its id through a named button', async () => {
    const user = userEvent.setup()
    const props = draw(Component)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(props.handleDeleteMetaField).toHaveBeenCalledWith(4)
  })

  it('adds a text field with the business, extra and option it belongs to', async () => {
    const user = userEvent.setup()
    const props = draw(Component)
    await user.type(screen.getByPlaceholderText('key'), 'color')
    await user.type(screen.getByPlaceholderText('Value'), 'red')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(props.handeAddMetaField).toHaveBeenCalledWith({ key: 'color', business_id: 1, value: 'red', value_type: 'text', ...ids }))
  })

  it('names the missing key in the alert dialog and does not add', async () => {
    const user = userEvent.setup()
    const props = draw(Component)
    await user.click(screen.getByRole('button', { name: 'Add' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getAllByText(/is required/).length).toBeGreaterThan(0)
    await user.click(within(dialog).getByRole('button', { name: 'ACCEPT' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(props.handeAddMetaField).not.toHaveBeenCalled()
  })

  it('shows what the API answered with in the alert dialog, and closes it with accept', async () => {
    const user = userEvent.setup()
    draw(Component, { actionState: { loading: false, result: { error: true, result: ['Duplicated key'] } } })
    const dialog = await screen.findByRole('alertdialog', { name: 'ERROR' })
    expect(within(dialog).getByText('Duplicated key')).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'ACCEPT' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('draws the loading state as Product skeletons, without the list', () => {
    draw(Component, { metaFieldsList: { loading: true, metaFields: [] } })
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
    expect(document.querySelectorAll('.odc-skeleton').length).toBe(12)
  })
})
