// redesign UC-B4 (decision 1, auditor #3): the sections of the customer panel and the map from main's deep links.
import { describe, expect, it } from 'vitest'

import { customerSectionIds, fromLegacyQuery } from '../customerSections'

describe('customerSectionIds', () => {
  it.each([
    { cash: true, points: false },
    { cash: false, points: true },
    { cash: true, points: true }
  ])('shows Wallet with an enabled type %j', (walletAvailability) => {
    expect(customerSectionIds({ walletAvailability })).toEqual(['overview', 'orders', 'wallet', 'addresses', 'profile', 'push_tokens'])
  })

  it.each([null, { cash: false, points: false }])('omits Wallet when neither type is available %j', (walletAvailability) => {
    expect(customerSectionIds({ walletAvailability })).toEqual(['overview', 'orders', 'addresses', 'profile', 'push_tokens'])
  })

  it('the Schools module adds school students at the end independently of Wallet', () => {
    expect(customerSectionIds({ isSchoolsOn: true })).toEqual(['overview', 'orders', 'addresses', 'profile', 'push_tokens', 'school_students'])
  })
})

describe('fromLegacyQuery (analysis §8: main links to the new sections)', () => {
  const to = (section, extra = {}) => ({ section, wallet: null, customFields: false, ...extra })

  it.each([
    [{ section: 'user_details' }, to('profile')],
    [{ section: 'user_details', tab: 'profile' }, to('profile')],
    [{ section: 'user_details', tab: 'saved_places' }, to('addresses')],
    [{ section: 'user_details', tab: 'orders' }, to('orders')],
    [{ section: 'user_details', tab: 'push_tokens' }, to('push_tokens')],
    [{ section: 'user_details', tab: 'school_students' }, to('school_students')],
    [{ section: 'user_details', tab: 'something_else' }, to('profile')],
    [{ section: 'cash_wallet' }, to('wallet', { wallet: 'cash' })],
    [{ section: 'cash_wallet', tab: 'cash_wallet' }, to('wallet', { wallet: 'cash' })],
    [{ section: 'cash_wallet', tab: 'history' }, to('wallet', { wallet: 'cash' })],
    [{ section: 'points_wallet' }, to('wallet', { wallet: 'points' })],
    [{ section: 'points_wallet', tab: 'history' }, to('wallet', { wallet: 'points' })],
    [{ section: 'metafields' }, to('overview', { customFields: true })]
  ])('%j', (query, expected) => {
    expect(fromLegacyQuery(query)).toEqual(expected)
  })

  it.each(['overview', 'orders', 'wallet', 'addresses', 'profile', 'push_tokens', 'school_students'])('the new id %s passes through', (id) => {
    expect(fromLegacyQuery({ section: id })).toEqual(to(id))
    expect(fromLegacyQuery({ section: id, tab: 'profile' })).toEqual(to(id))
  })

  it.each([undefined, null, '', 'nope', 'businesses_opened'])('unknown section %j goes to the overview', (section) => {
    expect(fromLegacyQuery({ section })).toEqual(to('overview'))
  })

  it('no query at all is the overview', () => {
    expect(fromLegacyQuery()).toEqual(to('overview'))
    expect(fromLegacyQuery({})).toEqual(to('overview'))
  })
})
