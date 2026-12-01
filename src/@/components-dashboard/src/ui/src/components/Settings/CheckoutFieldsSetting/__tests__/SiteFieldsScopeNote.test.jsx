// (point 2, option A): the note of «Sign-up, profile and address fields». It says the screen does not control the checkout
// and links to the two sections that do. Real Product pieces and a real router; only the language hook is the neighbours' one
// (the key's fallback), as in the other Settings tests of this folder.
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { Route } from 'react-router-dom'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {} }, (_key, fallback) => fallback]
}))

import { SiteFieldsScopeNote, SITE_FIELDS_CHECKOUT_LINKS } from '../SiteFieldsScopeNote'

const NOTE = 'These fields control sign-up, profile, addresses and card details, for each website or app. They don\'t control checkout. Checkout fields are set per order type:'

describe('SiteFieldsScopeNote', () => {
  it('says what the screen controls and that it does not control the checkout, as a note (not a live region)', () => {
    renderWithProviders(<SiteFieldsScopeNote />)
    const note = screen.getByRole('note')
    expect(note).toHaveTextContent(NOTE)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('links to the two checkout field sections with real hrefs', () => {
    renderWithProviders(<SiteFieldsScopeNote />)
    const note = screen.getByRole('note')
    const account = within(note).getByRole('link', { name: 'Customers with an account' })
    const guests = within(note).getByRole('link', { name: 'Guests' })
    expect(account).toHaveAttribute('href', '/settings?group=orders&category=checkout_fields')
    expect(guests).toHaveAttribute('href', '/settings?group=orders&category=pro_guest_checkout')
    expect(SITE_FIELDS_CHECKOUT_LINKS).toEqual({
      account: '/settings?group=orders&category=checkout_fields',
      guest: '/settings?group=orders&category=pro_guest_checkout'
    })
    // the Product link variant, so it keeps the 44 px touch area of the design system
    expect(account).toHaveClass('odc-btn')
    expect(account).toHaveAttribute('data-variant', 'link')
  })

  it('navigates inside the app (the router location changes, no reload) when a link is clicked', () => {
    const Probe = () => <Route render={({ location }) => <output data-testid='location'>{`${location.pathname}${location.search}`}</output>} />
    renderWithProviders(<><SiteFieldsScopeNote /><Probe /></>, { initialEntries: ['/settings?group=orders&category=user_information'] })
    fireEvent.click(screen.getByRole('link', { name: 'Guests' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/settings?group=orders&category=pro_guest_checkout')
    fireEvent.click(screen.getByRole('link', { name: 'Customers with an account' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/settings?group=orders&category=checkout_fields')
  })

  it('lists the four places the screen is used in, named by «Used in»', () => {
    renderWithProviders(<SiteFieldsScopeNote />)
    const list = screen.getByRole('list', { name: 'Used in' })
    expect(within(list).getAllByRole('listitem').map(item => item.textContent)).toEqual(['Sign-up', 'Profile', 'Addresses', 'Card ZIP code'])
  })

  it('says the cart still reads coupon, tip and comments from here', () => {
    renderWithProviders(<SiteFieldsScopeNote />)
    expect(screen.getByText('The cart also reads coupon, tip and comments from here until they move to checkout fields.')).toBeInTheDocument()
  })
})
