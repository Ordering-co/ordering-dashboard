/* eslint-disable import/first */
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// bugs E D17a: the duration options said `{('HOUR', 'hour')}`, a comma expression that never called t()
vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (key) => `T(${key})`],
  useConfig: () => [{ configs: { appointments: { value: true } } }],
  DragAndDrop: ({ children }) => <div>{children}</div>,
  ExamineClick: ({ children }) => <div>{children}</div>,
  BusinessProductCreator: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))
vi.mock('../../../Shared/ImageCrop', () => ({ ImageCrop: () => null }))
vi.mock('../../../../styles/Select/FirstSelect', () => ({
  Select: ({ options }) => (
    <ul>{options.map(option => <li key={option.value}>{option.content}</li>)}</ul>
  )
}))

import { BusinessProductAddFormUI } from '../index'

describe('BusinessProductAddForm duration options (D17a)', () => {
  it('translates the hour and custom options through t()', () => {
    renderWithProviders(
      <BusinessProductAddFormUI
        formState={{ loading: false, changes: { enabled: true, type: 'service' }, result: { error: false } }}
        business={{ id: 1 }}
        handleChangeInput={() => {}}
        handleChangeItem={() => {}}
        handleUpdateClick={() => {}}
        handlechangeImage={() => {}}
      />
    )
    expect(screen.getByText('T(HOUR)')).toBeInTheDocument()
    expect(screen.getByText('T(CUSTOM)')).toBeInTheDocument()
    expect(screen.queryByText('hour')).not.toBeInTheDocument()
    expect(screen.queryByText('custom')).not.toBeInTheDocument()
  })
})

// the fields are Product fields now; the controller still gets the change event with the field's name and value,
// and Skip / Save keep their handlers.
describe('BusinessProductAddForm fields and actions', () => {
  const draw = (props = {}) => renderWithProviders(
    <BusinessProductAddFormUI
      formState={{ loading: false, changes: { enabled: true, name: 'Soup' }, result: { error: false } }}
      business={{ id: 1 }}
      handleChangeInput={() => {}}
      handleChangeItem={() => {}}
      handleUpdateClick={() => {}}
      handlechangeImage={() => {}}
      {...props}
    />
  )

  it('hands name, price and description events to handleChangeInput', () => {
    const events = []
    draw({ handleChangeInput: event => events.push({ name: event.target.name, value: event.target.value }) })
    fireEvent.change(screen.getByRole('textbox', { name: 'T(PRODUCT_NAME)' }), { target: { value: 'Stew' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'T(PRICE)' }), { target: { value: '9.5' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'T(DESCRIPTION)' }), { target: { value: 'Hot' } })
    expect(events).toEqual([
      { name: 'name', value: 'Stew' },
      { name: 'price', value: '9.5' },
      { name: 'description', value: 'Hot' }
    ])
  })

  it('Save runs handleUpdateClick once and Skip runs handleTutorialSkip', async () => {
    const user = userEvent.setup()
    const handleUpdateClick = vi.fn()
    const handleTutorialSkip = vi.fn()
    draw({ handleUpdateClick, handleTutorialSkip, isTutorialMode: true })
    await user.click(screen.getByRole('button', { name: 'T(TUTORIAL_SKIP)' }))
    expect(handleTutorialSkip).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'T(SAVE_AND_CONTINUE)' }))
    expect(handleUpdateClick).toHaveBeenCalledTimes(1)
  })
})
