import { describe, expect, it } from 'vitest'

import {
  BUILDER_TYPE_OPTIONS,
  byKind,
  getAppDetailTabs,
  getDetailTab,
  getProductHasThemes,
  getWebDetailTab,
  getWebDetailTabs,
  getDomainErrorMessage,
  getDomainUrl,
  getOwnDomain,
  getOwnDomainError,
  getProductDomains,
  getRecordName,
  getProductKind,
  getTypeFilterLabel,
  getTypeLabel,
  isRootDomain,
  normalizeDomain,
  sortCatalogBases
} from '../utils'

describe('Builder website helpers', () => {
  it('names the website types', () => {
    expect(getTypeLabel('marketplace_website')).toBe('Marketplace website')
    expect(getTypeLabel('franchise_website')).toBe('Franchise website')
    expect(getTypeLabel('dashboard')).toBe('Dashboard')
    expect(BUILDER_TYPE_OPTIONS.filter(option => option.kind === 'web').map(option => option.value))
      .toEqual(['marketplace_website', 'franchise_website', 'dashboard'])
  })

  it('reads the kind from the product, else from its type', () => {
    expect(getProductKind({ kind: 'web', product_type: 'marketplace_app' })).toBe('web')
    expect(getProductKind({ product_type: 'dashboard' })).toBe('web')
    expect(getProductKind({ product_type: 'driver_app' })).toBe('app')
    expect(getProductKind(null)).toBe('app')
  })

  it('reads whether a product has themes from the API, else only a website has them', () => {
    expect(getProductHasThemes({ kind: 'app', product_type: 'marketplace_app', has_themes: true })).toBe(true)
    expect(getProductHasThemes({ kind: 'web', product_type: 'marketplace_website', has_themes: false })).toBe(false)
    expect(getProductHasThemes({ kind: 'web', product_type: 'marketplace_website' })).toBe(true)
    expect(getProductHasThemes({ product_type: 'marketplace_app' })).toBe(false)
    expect(getProductHasThemes(null)).toBe(false)
  })

  it('puts the Theme tab where the product has themes', () => {
    const values = (tabs) => tabs.map(tab => tab.value)
    expect(values(getAppDetailTabs(true))).toEqual(['general', 'theme', 'files', 'constants', 'credentials', 'push', 'builds'])
    expect(values(getAppDetailTabs(false))).toEqual(['general', 'appearance', 'files', 'constants', 'credentials', 'push', 'builds'])
    expect(getDetailTab('appearance', getAppDetailTabs(true))).toBe('general')
    expect(values(getWebDetailTabs(true))).toEqual(['general', 'site', 'theme'])
    expect(values(getWebDetailTabs(false))).toEqual(['general', 'site'])
    expect(getDetailTab('theme', getAppDetailTabs(true))).toBe('theme')
    expect(getDetailTab('theme', getAppDetailTabs(false))).toBe('general')
    expect(getDetailTab('theme')).toBe('general')
    expect(getWebDetailTab('theme')).toBe('theme')
    expect(getWebDetailTab('theme', getWebDetailTabs(false))).toBe('general')
  })

  it('says a text of the app for an app, and of the website otherwise', () => {
    expect(byKind('app', 'website text', 'app text')).toBe('app text')
    expect(byKind('web', 'website text', 'app text')).toBe('website text')
    expect(byKind(undefined, 'website text', 'app text')).toBe('website text')
  })

  it('reads the own domain configured, as a string or as the domain answer gives it', () => {
    expect(getOwnDomain({ domain: 'shop.brand.com' })).toBe('shop.brand.com')
    expect(getOwnDomain({ domain: { name: 'shop.brand.com', status: 'pending' } })).toBe('shop.brand.com')
    expect(getOwnDomain({ domain: { name: 'shop.brand.com', status: 'error' } })).toBe('shop.brand.com')
    expect(getOwnDomain({ domain: null })).toBeNull()
    expect(getOwnDomain({ domain: '  ' })).toBeNull()
    expect(getOwnDomain(null)).toBeNull()
  })

  it('lists its own domain before the temporary one', () => {
    expect(getProductDomains({ domain: null, temporal_domain: 'abc-stores.my-sites.app' }))
      .toEqual([{ domain: 'abc-stores.my-sites.app', temporary: true }])
    expect(getProductDomains({ domain: 'shop.brand.com', temporal_domain: 'abc-stores.my-sites.app' }).map(item => item.domain))
      .toEqual(['shop.brand.com', 'abc-stores.my-sites.app'])
    expect(getProductDomains({ domain: null, temporal_domain: null })).toEqual([])
  })

  it('offers the configured address only when the Builder reports it active', () => {
    const domains = { domain: 'shop.brand.com', temporal_domain: 'temp.example' }
    expect(getProductDomains({ ...domains, domain_status: 'active' }).map(entry => entry.domain)).toEqual(['shop.brand.com', 'temp.example'])
    for (const status of ['pending', 'error', 'none']) {
      expect(getProductDomains({ ...domains, domain_status: status })).toEqual([{ domain: 'temp.example', temporary: true }])
    }
    expect(getProductDomains({ domain: 'shop.brand.com', domain_status: 'pending' })).toEqual([])
  })

  it('links a domain over https unless it brings its scheme', () => {
    expect(getDomainUrl('abc-stores.my-sites.app')).toBe('https://abc-stores.my-sites.app')
    expect(getDomainUrl('http://localhost:8787')).toBe('http://localhost:8787')
  })

  it('says what the type filter shows', () => {
    expect(getTypeFilterLabel([])).toBe('All')
    expect(getTypeFilterLabel(['dashboard'])).toBe('Dashboard')
    expect(getTypeFilterLabel(['marketplace_website', 'franchise_website', 'dashboard'])).toBe('Websites')
    expect(getTypeFilterLabel(['marketplace_app', 'franchise_app', 'store_app', 'driver_app', 'kiosk_app'])).toBe('Apps')
    expect(getTypeFilterLabel(['driver_app', 'dashboard'])).toBe('2 types')
  })

  it('keeps the apps before the websites in the catalog', () => {
    const catalog = [
      { id: null, product_type: 'dashboard', kind: 'web' },
      { id: 14, product_type: 'driver_app', kind: 'app' },
      { id: null, product_type: 'marketplace_website', kind: 'web' },
      { id: 11, product_type: 'marketplace_app', kind: 'app' }
    ]
    expect(sortCatalogBases(catalog).map(item => item.product_type))
      .toEqual(['marketplace_app', 'driver_app', 'marketplace_website', 'dashboard'])
  })
})

describe('Builder own domain helpers', () => {
  it('keeps the host of what was typed, as the API does', () => {
    expect(normalizeDomain(' https://Shop.Example.com/menu?x=1 ')).toBe('shop.example.com')
    expect(normalizeDomain('www.brand.com.')).toBe('www.brand.com')
    expect(normalizeDomain('shop.brand.com:443')).toBe('shop.brand.com')
    expect(normalizeDomain(null)).toBe('')
  })

  it('tells a root domain from a subdomain', () => {
    expect(isRootDomain('example.test')).toBe(true)
    expect(isRootDomain('https://example.com.mx/')).toBe(true)
    expect(isRootDomain('brand.co.uk')).toBe(true)
    expect(isRootDomain('shop.example.test')).toBe(false)
    expect(isRootDomain('www.brand.com.mx')).toBe(false)
    expect(isRootDomain('localhost')).toBe(false)
  })

  it('names the CNAME record by what comes before the domain', () => {
    expect(getRecordName('shop.example.test')).toBe('shop')
    expect(getRecordName('order.shop.brand.com.mx')).toBe('order.shop')
    expect(getRecordName('example.test')).toBe('')
  })

  it('says what a refused domain needs, in the field or in a banner', () => {
    expect(getDomainErrorMessage(['domain.required'])).toEqual({ message: 'Enter a domain.', inField: true })
    expect(getDomainErrorMessage(['domain.max']).message).toBe('Enter a valid domain, like www.yourbrand.com.')
    expect(getDomainErrorMessage(['domain.taken']).message).toBe('This domain is already used by another website.')
    expect(getDomainErrorMessage(['domain.cname_missing'], 'shop.example.test').message).toBe('We couldn’t find a CNAME record for shop.example.test.')
    expect(getDomainErrorMessage(['domain.cname_missing'], 'example.test').message).toBe('example.test is a root domain, and a root domain can’t have a CNAME record.')
    expect(getDomainErrorMessage(['domain.unsupported'])).toEqual({ message: 'This website’s domain is managed by support. Contact support to change it.', inField: false })
    expect(getDomainErrorMessage(['save.failed'])).toEqual({ message: 'We couldn’t save the domain. Try again.', inField: false })
  })

  it('explains each failure of an own domain', () => {
    expect(getOwnDomainError('create_failed', 'shop.example.test').title).toBe('shop.example.test wasn’t accepted')
    expect(getOwnDomainError('hostname_not_found', 'shop.example.test').title).toBe('The setup of shop.example.test was lost')
    expect(getOwnDomainError('validation_timeout', 'shop.example.test').title).toBe('We couldn’t verify shop.example.test in time')
    expect(getOwnDomainError(null, 'shop.example.test').title).toBe('We couldn’t verify shop.example.test in time')
  })
})
