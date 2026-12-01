import { describe, expect, it } from 'vitest'
import {
  getLinkableWebsites,
  getWebsiteDomain,
  getWebsiteOptionLabel,
  isStorefrontWebsite,
  parseWebsiteValue,
  toWebsiteOptions
} from '../storefrontWebsite'

describe('isStorefrontWebsite', () => {
  it.each(['marketplace_website', 'franchise_website'])('accepts product_type %s', (productType) => {
    expect(isStorefrontWebsite({ product_type: productType, type: 'app' })).toBe(true)
  })

  it.each([null, undefined, ''])('falls back to type when product_type is %j', (productType) => {
    expect(isStorefrontWebsite({ product_type: productType, type: 'orderingweb' })).toBe(true)
    expect(isStorefrontWebsite({ product_type: productType, type: 'franchiseweb' })).toBe(true)
    expect(isStorefrontWebsite({ product_type: productType, type: 'web_marketplace_26' })).toBe(true)
    expect(isStorefrontWebsite({ product_type: productType, type: 'app' })).toBe(false)
  })

  it('ignores type when product_type is set', () => {
    expect(isStorefrontWebsite({ product_type: 'marketplace_app', type: 'orderingweb' })).toBe(false)
    expect(isStorefrontWebsite({ product_type: 'dashboard', type: 'web_marketplace_26' })).toBe(false)
  })

  it('rejects empty input', () => {
    expect(isStorefrontWebsite(null)).toBe(false)
    expect(isStorefrontWebsite(undefined)).toBe(false)
    expect(isStorefrontWebsite({})).toBe(false)
  })
})

describe('website options', () => {
  const sites = [
    { id: 1, name: 'Shop', url: 'https://shop.example.com/', product_type: 'marketplace_website' },
    { id: 2, name: 'Franchise', domain: { name: 'fr.example.com' }, product_type: 'franchise_website' },
    { id: 3, name: 'Legacy', product_type: null, type: 'orderingweb' },
    { id: 4, name: 'App', product_type: 'marketplace_app' },
    { id: 5, name: 'Self', product_type: 'marketplace_website' }
  ]

  it('builds the domain from domain or url', () => {
    expect(getWebsiteDomain(sites[0])).toBe('shop.example.com')
    expect(getWebsiteDomain(sites[1])).toBe('fr.example.com')
    expect(getWebsiteDomain(sites[2])).toBe('')
  })

  it('labels with the name and, when there is one, the domain', () => {
    expect(getWebsiteOptionLabel(sites[0])).toBe('Shop (shop.example.com)')
    expect(getWebsiteOptionLabel(sites[2])).toBe('Legacy')
  })

  it('lists only storefront websites and never the site itself', () => {
    expect(getLinkableWebsites(sites, 5).map(site => site.id)).toEqual([1, 2, 3])
    expect(getLinkableWebsites(sites, '1').map(site => site.id)).toEqual([2, 3, 5])
  })

  it('puts None first with an empty value', () => {
    const options = toWebsiteOptions(sites, 5, 'None')
    expect(options[0]).toEqual({ value: '', label: 'None' })
    expect(options.slice(1).map(option => option.value)).toEqual([1, 2, 3])
  })

  it('parses the chosen value', () => {
    expect(parseWebsiteValue('')).toBeNull()
    expect(parseWebsiteValue(null)).toBeNull()
    expect(parseWebsiteValue('12')).toBe(12)
    expect(parseWebsiteValue(12)).toBe(12)
  })
})
