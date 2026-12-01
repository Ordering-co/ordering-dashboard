import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const state = vi.hoisted(() => ({ showToast: vi.fn() }))

vi.mock('../../../../../index', () => ({
  ToastType: { Success: 'SUCCESS', Error: 'ERROR' },
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useToast: () => [{}, { showToast: state.showToast }]
}))

import { BuilderAppGeneral } from '../BuilderProductDetail/BuilderAppGeneral'

const app = { id: 310, name: 'Store', description: '', version: '1.0.0', package: 'com.acme.app', platforms: [] }
const product = { id: 41, name: 'Marketplace App', product_type: 'marketplace_app', web_site_id: null }
const sites = [
  { id: 1, name: 'Shop', domain: 'shop.acme.com', product_type: 'marketplace_website' },
  { id: 2, name: 'Franchise', product_type: 'franchise_website' }
]

let updateApp
let linkWebsite
let loadWebsites

const draw = (props = {}) => renderWithProviders(
  <BuilderAppGeneral
    app={app}
    product={product}
    updateApp={updateApp}
    updatePlatform={vi.fn()}
    websitesState={{ loading: false, loaded: true, sites, error: false }}
    loadWebsites={loadWebsites}
    linkWebsite={linkWebsite}
    {...props}
  />
)

const select = () => screen.queryByRole('combobox', { name: /^Linked website/ })

beforeEach(() => {
  state.showToast.mockReset()
  updateApp = vi.fn(async () => ({ ok: true, errorCodes: [] }))
  linkWebsite = vi.fn(async () => ({ ok: true, errorCodes: [] }))
  loadWebsites = vi.fn()
})

describe('BuilderAppGeneral · linked website', () => {
  it('is shown for an app and loads the websites', () => {
    draw()
    expect(select()).toBeTruthy()
    expect(loadWebsites).toHaveBeenCalled()
  })

  it('is not shown for a website product', () => {
    draw({ product: { ...product, product_type: 'marketplace_website' } })
    expect(select()).toBeNull()
    expect(loadWebsites).not.toHaveBeenCalled()
  })

  it('lists None and the storefront websites with their domain', async () => {
    const user = userEvent.setup()
    draw()
    await user.click(select())
    const labels = (await screen.findAllByRole('option')).map(option => option.textContent)
    expect(labels).toEqual(['None', 'Shop (shop.acme.com)', 'Franchise'])
  })

  it('saves only the link with the form Save, without touching the app', async () => {
    const user = userEvent.setup()
    draw()
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull()
    await user.click(select())
    await user.click(await screen.findByRole('option', { name: /Shop/ }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(linkWebsite).toHaveBeenCalledWith(1))
    expect(updateApp).not.toHaveBeenCalled()
  })

  it('saves the app fields and the link together', async () => {
    const user = userEvent.setup()
    draw()
    const name = screen.getByLabelText(/Name in the stores/)
    await user.clear(name)
    await user.type(name, 'Store 2')
    await user.click(select())
    await user.click(await screen.findByRole('option', { name: /Franchise/ }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(linkWebsite).toHaveBeenCalledWith(2))
    expect(updateApp).toHaveBeenCalledWith({ name: 'Store 2' })
  })

  it('unlinks with null', async () => {
    const user = userEvent.setup()
    draw({ product: { ...product, web_site_id: 1 } })
    await user.click(select())
    await user.click(await screen.findByRole('option', { name: 'None' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(linkWebsite).toHaveBeenCalledWith(null))
  })

  it('shows the refusal under the select', async () => {
    linkWebsite = vi.fn(async () => ({ ok: false, errorCodes: ['web_site.not_web'] }))
    const user = userEvent.setup()
    draw()
    await user.click(select())
    await user.click(await screen.findByRole('option', { name: /Shop/ }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Only a storefront website can be linked.')).toBeTruthy()
  })

  it('discard puts the saved value back', async () => {
    const user = userEvent.setup()
    draw()
    await user.click(select())
    await user.click(await screen.findByRole('option', { name: /Shop/ }))
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(select()).toHaveTextContent('None')
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull()
  })
})
