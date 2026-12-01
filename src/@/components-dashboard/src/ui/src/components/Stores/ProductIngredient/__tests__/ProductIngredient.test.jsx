/* eslint-disable import/first */
// redesign Product › Ingredients on Product pieces. Covered: the list marks the open ingredient (aria-pressed), a
// click opens its panel beside the list on a wide window and in a titled dialog below 1000px (the panel then leaves the title
// and the close button to the dialog), and «Add ingredient» opens it empty.
import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const probe = vi.hoisted(() => ({ width: 1280, details: [] }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))
vi.mock('../../../../hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: probe.width }) }))
vi.mock('../../ProductIngredientDetails', () => ({
  ProductIngredientDetails: (props) => {
    probe.details.push(props)
    return <div data-testid='ingredient-details'>{props.ingredient ? `editing ${props.ingredient.name}` : 'new ingredient'}</div>
  }
}))
vi.mock('../../../../utils', async (importOriginal) => ({
  ...(await importOriginal()),
  addQueryToUrl: vi.fn(),
  removeQueryToUrl: vi.fn()
}))

import { ProductIngredient } from '../index'

const product = { ingredients: [{ id: 1, name: 'Salt' }, { id: 2, name: 'Pepper' }] }

beforeEach(() => {
  probe.width = 1280
  probe.details = []
})

const renderList = () => {
  const setIsExtendExtraOpen = vi.fn()
  renderWithProviders(<ProductIngredient product={product} setIsExtendExtraOpen={setIsExtendExtraOpen} />)
  return { setIsExtendExtraOpen }
}

describe('ProductIngredient', () => {
  it('on a wide window the ingredient opens beside the list and is marked as pressed', async () => {
    const user = userEvent.setup()
    const { setIsExtendExtraOpen } = renderList()
    await user.click(screen.getByRole('button', { name: /Pepper/ }))
    expect(screen.getByTestId('ingredient-details')).toHaveTextContent('editing Pepper')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Pepper/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Salt/ })).toHaveAttribute('aria-pressed', 'false')
    expect(setIsExtendExtraOpen).toHaveBeenCalledWith(true)
    expect(probe.details.at(-1).embedded).toBeUndefined()
  })

  it('below 1000px the ingredient opens in a titled dialog that closes with its button', async () => {
    probe.width = 800
    const user = userEvent.setup()
    const { setIsExtendExtraOpen } = renderList()
    await user.click(screen.getByRole('button', { name: /Salt/ }))
    expect(await screen.findByRole('dialog', { name: 'Salt' })).toBeInTheDocument()
    expect(probe.details.at(-1).embedded).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByTestId('ingredient-details')).not.toBeInTheDocument()
    expect(setIsExtendExtraOpen).toHaveBeenLastCalledWith(false)
  })

  it('Add ingredient opens the panel with no ingredient', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(screen.getAllByRole('button', { name: 'Add ingredient' })[0])
    expect(screen.getByTestId('ingredient-details')).toHaveTextContent('new ingredient')
  })
})
