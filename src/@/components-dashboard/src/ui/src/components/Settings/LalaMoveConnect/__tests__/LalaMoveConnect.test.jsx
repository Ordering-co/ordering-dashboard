/* eslint-disable import/first */
// the LalaMoveConnect panel on Product (Sheet + Dialog). The "more info" dialog still follows ?more=settings and closing it
// takes that param out of the URL; the panel's close button still calls onClose.
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Route } from 'react-router-dom'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const translate = (key, fallback) => fallback ?? key

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {} }, translate],
  ApiKeysList: ({ UIComponent, ...props }) => <UIComponent {...props} actionState={{ error: null }} />
}))

import { LalaMoveConnect } from '../index'

const renderPanel = (search, onClose = vi.fn()) => {
  renderWithProviders(
    <>
      <LalaMoveConnect onClose={onClose} />
      <Route render={({ location }) => <output data-testid='search'>{location.search}</output>} />
    </>,
    { initialEntries: [`/settings${search}`] }
  )
  return onClose
}

describe('LalaMoveConnect', () => {
  it('shows the panel and opens the more info dialog from the button, putting more=settings in the URL', async () => {
    renderPanel('?id=7')
    expect(screen.queryByRole('dialog', { name: 'More Info' })).toBeNull()
    await userEvent.click(await screen.findByRole('button', { name: 'All settings' }))
    expect(await screen.findByRole('dialog', { name: 'More Info' })).toBeTruthy()
    expect(screen.getByTestId('search').textContent).toBe('?id=7&more=settings')
  })

  it('opens the more info dialog from ?more=settings and closing it clears the param', async () => {
    renderPanel('?id=7&more=settings')
    const dialog = await screen.findByRole('dialog', { name: 'More Info' })
    await userEvent.click(dialog.querySelector('.odc-overlay-close'))
    expect(screen.getByTestId('search').textContent).toBe('?id=7')
  })

  it('calls onClose from the panel close button', async () => {
    const onClose = renderPanel('?id=7')
    const sheet = await screen.findByRole('dialog', { name: /Connect with Lalamove/ })
    await userEvent.click(sheet.querySelector('.odc-overlay-close'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
