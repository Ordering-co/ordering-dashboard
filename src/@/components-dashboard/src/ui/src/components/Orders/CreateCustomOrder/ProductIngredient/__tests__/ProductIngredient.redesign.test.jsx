/* eslint-disable import/first */
import React from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// redesign the ingredient row is still one native button that says whether it is kept.
const mocks = vi.hoisted(() => ({ toggleSelect: vi.fn(), state: { selected: true } }))

vi.mock('../../../../../../../index', () => ({
  ProductIngredient: ({ UIComponent, ...props }) => <UIComponent state={mocks.state} toggleSelect={mocks.toggleSelect} {...props} />
}))

import { ProductIngredient } from '..'

beforeEach(() => {
  mocks.toggleSelect.mockClear()
  mocks.state = { selected: true }
})

describe('ProductIngredient · row', () => {
  it('is pressed while the ingredient is kept and toggles on press', async () => {
    renderWithProviders(<ProductIngredient ingredient={{ id: 1, name: 'Onion' }} />)
    const row = screen.getByRole('button', { name: 'Onion' })
    expect(row).toHaveAttribute('aria-pressed', 'true')
    await userEvent.setup().click(row)
    expect(mocks.toggleSelect).toHaveBeenCalledTimes(1)
  })

  it('is not pressed when removed, nor when the product is sold out', () => {
    mocks.state = { selected: false }
    const { unmount } = renderWithProviders(<ProductIngredient ingredient={{ id: 1, name: 'Onion' }} />)
    expect(screen.getByRole('button', { name: 'Onion' })).toHaveAttribute('aria-pressed', 'false')
    unmount()
    mocks.state = { selected: true }
    renderWithProviders(<ProductIngredient ingredient={{ id: 1, name: 'Onion' }} isSoldOut />)
    expect(screen.getByRole('button', { name: 'Onion' })).toHaveAttribute('aria-pressed', 'false')
  })
})
