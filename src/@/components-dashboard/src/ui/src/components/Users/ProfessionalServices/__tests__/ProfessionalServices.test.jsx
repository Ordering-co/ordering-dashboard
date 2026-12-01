/* eslint-disable import/first */
// the services tree of a professional (Product SearchField, Skeleton, Checkbox and AlertDialog). The controller is a
// stand-in that mounts the UIComponent with fake props; NOTHING here reaches a server.
import React from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'styled-components'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{ loading: false, dictionary: {} }, (_key, fallback) => fallback]
}))
vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {} }, (_key, text) => text],
  ProfessionalServices: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

import { ProfessionalServices } from '..'

const categories = [
  { id: 1, rank: 1, name: 'Hair', products: [{ id: 11, name: 'Cut' }, { id: 12, name: 'Color' }], subcategories: [] },
  { id: 2, rank: 2, name: 'Nails', products: [{ id: 21, name: 'Manicure' }], subcategories: [] }
]
const subCategoriesList = [{ id: 1, productIds: [11, 12] }, { id: 2, productIds: [21] }]

const renderServices = (props = {}) => {
  const spies = { handleCreateService: vi.fn(), handleDeleteService: vi.fn() }
  const view = render(
    <ThemeProvider theme={{ colors: {}, images: {} }}>
      <ProfessionalServices
        businessState={{ loading: false, business: { categories } }}
        selectedProductsIds={[12]}
        subCategoriesList={subCategoriesList}
        {...spies}
        {...props}
      />
    </ThemeProvider>
  )
  return { ...spies, ...view }
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('ProfessionalServices', () => {
  it('while loading it shows skeleton rows, marks the tree busy and renders no category', () => {
    const { container } = renderServices({ businessState: { loading: true } })
    expect(container.querySelectorAll('.odc-skeleton').length).toBe(30)
    expect(container.querySelector('[aria-busy="true"]')).toHaveTextContent('Loading')
    expect(screen.queryByRole('button', { name: 'Hair' })).toBeNull()
  })

  it('ticks a service that is off and unticks one that is on', async () => {
    const user = userEvent.setup()
    const spies = renderServices()
    await user.click(screen.getByRole('button', { name: 'Hair' }))
    expect(screen.getByRole('checkbox', { name: 'Color' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('checkbox', { name: 'Cut' })).toHaveAttribute('aria-checked', 'false')
    await user.click(screen.getByRole('checkbox', { name: 'Cut' }))
    expect(spies.handleCreateService).toHaveBeenCalledWith(11)
    await user.click(screen.getByRole('checkbox', { name: 'Color' }))
    expect(spies.handleDeleteService).toHaveBeenCalledWith(12)
  })

  it('the search filters the tree after its wait, and the clear button filters at once', () => {
    vi.useFakeTimers()
    renderServices()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: 'manic' } })
    expect(screen.getByRole('button', { name: 'Hair' })).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(800) })
    expect(screen.queryByRole('button', { name: 'Hair' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Nails' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(screen.getByRole('button', { name: 'Hair' })).toBeInTheDocument()
  })

  it('a folded category keeps its content inert and its button collapsed; a click expands both', async () => {
    const user = userEvent.setup()
    const { container } = renderServices()
    const button = screen.getByRole('button', { name: 'Hair' })
    const content = container.querySelector('[inert]')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(content).toHaveTextContent('Cut')
    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(content).not.toHaveAttribute('inert')
  })

  it('an API error from an action opens the alert, and Accept closes it', async () => {
    const user = userEvent.setup()
    renderServices({ actionState: { result: { error: true, result: ['Could not save'] } } })
    const alert = await screen.findByRole('alertdialog')
    expect(alert).toHaveTextContent('Could not save')
    await user.click(screen.getByRole('button', { name: 'Accept' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})
