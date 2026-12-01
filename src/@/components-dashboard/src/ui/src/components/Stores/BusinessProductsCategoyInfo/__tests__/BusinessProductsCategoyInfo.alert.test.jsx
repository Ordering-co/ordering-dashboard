// redesign bugs E (row 42 D18): a failed save of a category showed two alerts, both titled «Business type»: this form's and
// the category editor's. Inside the editor the form leaves the API error to its host; alone (store onboarding) it still shows it.
import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from 'styled-components'
import theme from '~/theme.json'
import { BusinessProductsCategoyInfo } from '../index'

vi.mock('../../../../../../contexts/LanguageContext', () => ({ useLanguage: () => [{}, (_, fallback) => fallback] }))
vi.mock('../../../../../../contexts/ConfigContext', () => ({ useConfig: () => [{ configs: {} }] }))
vi.mock('../../../Shared/ImageCrop', () => ({ ImageCrop: () => null }))
vi.mock('../../../Shared/ColorPicker', () => ({ ColorPicker: () => null }))

afterEach(cleanup)

const failed = { changes: { name: 'Pizzas' }, result: { error: true, result: ['The name is taken'] } }
const draw = (props = {}) => render(
  <ThemeProvider theme={theme}>
    <BusinessProductsCategoyInfo formState={failed} category={{ id: 5, name: 'Pizzas' }} parentCategories={[]} handleChangeItem={vi.fn()} {...props} />
  </ThemeProvider>
)

describe('BusinessProductsCategoyInfo · API error', () => {
  it('alone, shows the API error in an alert named Category', async () => {
    draw()
    expect(await screen.findByRole('alertdialog', { name: 'Category' })).toHaveTextContent('The name is taken')
  })

  it('inside the category editor, leaves the API error to the editor (one alert, not two)', () => {
    draw({ resultErrorShownByHost: true })
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})

describe('BusinessProductsCategoyInfo · the form keeps its contract with the controller', () => {
  const quiet = { changes: { name: 'Pizzas', description: 'Hot', external_id: '12' }, loading: false, result: {} }

  it('hands the change event of the name, the description and the external id to handleChangeInput, with their names', async () => {
    // the controller reads name and value while handling the event (a controlled input is put back after it)
    const events = []
    const handleChangeInput = vi.fn(event => events.push({ name: event.target.name, value: event.target.value }))
    draw({ formState: quiet, handleChangeInput, resultErrorShownByHost: true })
    // typing the name also asks for the slug (its own effect): look at the last event of the field that was typed in
    const seen = (field) => events.filter(event => event.name === field).at(-1)
    fireEvent.change(screen.getByRole('textbox', { name: 'Category name' }), { target: { value: 'Pasta' } })
    expect(seen('name')).toMatchObject({ name: 'name', value: 'Pasta' })
    fireEvent.change(screen.getByRole('textbox', { name: 'Description' }), { target: { value: 'Cold' } })
    expect(seen('description')).toMatchObject({ name: 'description', value: 'Cold' })
    fireEvent.change(screen.getByRole('textbox', { name: 'External ID' }), { target: { value: '99' } })
    expect(seen('external_id')).toMatchObject({ name: 'external_id', value: '99' })
  })

  it('saves with the same handler, and Skip in the tutorial calls handleTutorialSkip', async () => {
    const user = userEvent.setup()
    const handleUpdateClick = vi.fn()
    const handleTutorialSkip = vi.fn()
    draw({ formState: quiet, handleUpdateClick, handleTutorialSkip, isTutorialMode: true, resultErrorShownByHost: true })
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(handleTutorialSkip).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Save and continue' }))
    expect(handleUpdateClick).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })
})
