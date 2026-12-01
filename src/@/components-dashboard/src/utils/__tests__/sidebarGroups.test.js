import { describe, expect, it } from 'vitest'

import { canOpenDashboardRoute, getDashboardNavSections } from '../dashboardNavigation'
import { getCurrentSectionKey, getSidebarGroups } from '../sidebarGroups'

const admin = { level: 0, name: 'Ada', lastname: 'Admin', user_system_id: 7 }
// redesign (D1–D3, owner 2026-10-11): the sidebar no longer offers a section entry its route guard denies
// (M-06 Devices at 2, M-07 Messages at 5, M-11 Gift card manager at 5), so no mismatch is inherited any more.
const PROFILES = [
  admin,
  { level: 0, readOnlyAdmin: true, user_system_id: 7 },
  { level: 0, readOnlyDeliveryManager: true },
  { level: 2 },
  { level: 2, readOnlyBusinessOwner: true },
  { level: 5 },
  { level: 5, readOnlyDeliveryManager: true },
  { level: 5, readOnlyAdmin: true },
  { level: 8 }
]
const ADDONS = { web_dashboard_x: { value: '1' }, web_marketplace_26: { value: '1' }, web_franchises_x: { value: '1' } }
const at = pathname => ({ pathname, search: '', state: null })
const all = result => result.groups.flatMap(group => group.items)
const flat = result => all(result).flatMap(item => item.kind === 'section' ? [item, ...item.items] : [item]).concat(result.account)
const builderGroup = result => result.groups.find(group => group.key === 'sites-and-apps')
const currents = result => flat(result).filter(item => item.current).map(item => item.key)

describe('sidebar groups (C11)', () => {
  it('groups the admin sections by job, in order, with no empty group', () => {
    const result = getSidebarGroups({
      user: admin,
      location: at('/home'),
      plan: { upgrade_plan_id: 3 },
      configs: { school_module_enabled: { value: '1' } }
    })
    expect(result.groups.map(group => group.key)).toEqual(['operate', 'catalog', 'grow', 'sites-and-apps', 'platform'])
    expect(result.groups.map(group => group.items.map(item => item.key))).toEqual([
      ['home', 'orders', 'delivery', 'schools'],
      ['stores', 'myProducts'],
      ['marketing', 'users', 'intelligence', 'aiAgents'],
      ['manage-builder'],
      ['connect', 'billing', 'upgrade', 'settings', 'logs'] // main: Apps & add-ons retired
    ])
    expect(result.account.map(item => item.key)).toEqual(['profile', 'free_products', 'open_source_code', 'share_ideas', 'help'])
    expect(result.showLanguage).toBe(true)
  })

  it('offers a single Builder entry in Sites & apps to an administrator', () => {
    const result = getSidebarGroups({ user: admin, location: at('/builder/4'), newFeatureUrls: ['/builder'] })
    expect(result.groups.find(group => group.key === 'catalog').items.map(item => item.key)).toEqual(['stores', 'myProducts'])
    expect(builderGroup(result).items).toEqual([expect.objectContaining({
      kind: 'link', url: '/builder', page: 'builder', icon: 'LayoutTemplate', current: true, badge: 'New'
    })])
    expect(currents(result)).toEqual(['manage-builder'])
    expect(builderGroup(getSidebarGroups({ user: admin })).items[0].badge).toBeUndefined()
    for (const user of [{ level: 2 }, { ...admin, readOnlyAdmin: true }]) {
      expect(builderGroup(getSidebarGroups({ user }))).toBeUndefined()
    }
  })

  // main: administrators only
  it('offers Open Source Code in the account menu to level 0, read-only or not, through the router', () => {
    for (const user of [{ level: 0 }, { level: 0, readOnlyAdmin: true }]) {
      const item = getSidebarGroups({ user, location: at('/open-source-code') }).account.find(entry => entry.key === 'open_source_code')
      expect(item).toMatchObject({ kind: 'link', url: '/open-source-code', route: '/open-source-code', current: true })
    }
    for (const user of [undefined, { level: 1 }, { level: 2 }, { level: 2, readOnlyBusinessOwner: true }, { level: 5 }, { level: 8 }, { level: '2' }]) {
      expect(getSidebarGroups({ user, location: at('/home') }).account.map(item => item.key)).not.toContain('open_source_code')
    }
  })

  it('keeps every section item the command palette offers, in the order', () => {
    const configs = {}
    const sections = getDashboardNavSections({ user: admin, configs })
    const result = getSidebarGroups({ user: admin, configs, location: at('/home') })
    const byKey = Object.fromEntries(all(result).filter(item => item.kind === 'section').map(item => [item.key, item]))
    for (const key of ['orders', 'delivery', 'stores', 'users', 'marketing', 'intelligence']) {
      expect(byKey[key].items.map(item => item.url)).toEqual(sections[key].items.filter(item => item.enabled).map(item => item.url))
    }
  })

  // owner decision 33: the active item follows the pathname, so both tabs of the page keep Promotions current
  it.each(['', '?view=journeys', '?view=advanced_offers'])('marks Promotions current on /marketing/promotions-enterprise%s', search => {
    const result = getSidebarGroups({ user: admin, location: { pathname: '/marketing/promotions-enterprise', search, state: null } })
    expect(currents(result)).toEqual(['enterprise_promotions'])
    const marketing = all(result).find(item => item.key === 'marketing')
    expect(marketing.containsCurrent).toBe(true)
    expect(marketing.items.find(item => item.current)).toMatchObject({ label: 'Promotions', url: '/marketing/promotions-enterprise' })
    expect(getCurrentSectionKey(result.groups)).toBe('marketing')
  })

  it.each([
    ['/home', ['home'], null],
    ['/orders', ['orders'], 'orders'],
    ['/messages', ['messages'], 'orders'],
    ['/delivery/drivers-list', ['delivery_drivers'], 'delivery'],
    ['/stores/list', ['businesses'], 'stores'],
    ['/intelligence/reviews', ['reviews'], 'intelligence'],
    ['/settings', ['settings'], null],
    ['/profile', ['profile'], null]
  ])('on %s exactly one entry is current, and its section opens', (pathname, expected, open) => {
    const result = getSidebarGroups({ user: admin, location: at(pathname) })
    expect(currents(result)).toEqual(expected)
    expect(getCurrentSectionKey(result.groups)).toBe(open)
  })

  it('marks the parent of the current page as containing it, never as current', () => {
    const result = getSidebarGroups({ user: admin, location: at('/orders') })
    const orders = all(result).find(item => item.key === 'orders')
    expect(orders.containsCurrent).toBe(true)
    expect(orders.current).toBeUndefined()
  })

  // main: Logs audit opens its only page straight from the sidebar
  it('makes Logs audit a direct link, current on /settings/logs', () => {
    const result = getSidebarGroups({ user: admin, location: at('/settings/logs') })
    const logs = all(result).find(item => item.key === 'logs')
    expect(logs.kind).toBe('link')
    expect(logs.url).toBe('/settings/logs')
    expect(logs.current).toBe(true)
  })

  it('offers only routes the user can open, for every profile, with and without add-ons', () => {
    const mismatches = []
    for (const user of PROFILES) {
      for (const configs of [{}, ADDONS]) {
        const result = getSidebarGroups({ user, configs, location: at('/home'), plan: { upgrade_plan_id: 3 } })
        // /home has no ProtectedRoute in App.js, so it is not in DASHBOARD_ROUTE_LEVELS.
        flat(result)
          .filter(item => item.kind === 'link' && item.url !== '/home')
          .filter(item => !canOpenDashboardRoute(item.url, user.level))
          .forEach(item => mismatches.push(`${JSON.stringify(user)} ${item.url}`))
      }
    }
    expect(mismatches).toEqual([])
  })

  it('still offers what each level can open in the sections it had (no capability lost)', () => {
    const urls = user => flat(getSidebarGroups({ user, location: at('/home') })).filter(item => item.kind === 'link').map(item => item.url)
    expect(urls({ level: 2 })).toEqual(expect.arrayContaining(['/home', '/orders', '/messages', '/appointments', '/stores/list', '/stores/products']))
    expect(urls({ level: 2 })).not.toContain('/stores/devices')
    expect(urls({ level: 5 })).toEqual(expect.arrayContaining(['/orders', '/deliveries', '/drivers-dashboard', '/delivery/drivers-list']))
    expect(urls({ level: 5 })).not.toContain('/messages')
    expect(urls({ level: 5 })).not.toContain('/gift-cards')
    expect(urls(admin)).toEqual(expect.arrayContaining(['/stores/devices', '/messages', '/gift-cards']))
  })

  // Owner decision 30 A (2026-10-21): AI agents takes the session to ai.ordering.co; a read-only admin is not offered it until
  // gives the token a safe transport. Any other level 0 keeps it, as main.
  it('offers AI agents to level 0 but not to a read-only one (owner decision 30)', () => {
    const keys = user => all(getSidebarGroups({ user, location: at('/home') })).map(item => item.key)
    expect(keys(admin)).toContain('aiAgents')
    for (const user of [{ level: 0, readOnlyAdmin: true }, { level: 0, readOnlyDeliveryManager: true }, { level: 2 }, { level: 5 }, { level: 8 }]) {
      expect(keys(user)).not.toContain('aiAgents')
    }
  })

  it('applies the level and read-only gates of the old sidebar', () => {
    const driverManager = getSidebarGroups({ user: { level: 5 }, location: at('/orders') })
    expect(all(driverManager).map(item => item.key)).toEqual(['orders', 'delivery'])
    expect(driverManager.account.map(item => item.key)).toEqual(['profile', 'help'])
    expect(driverManager.showLanguage).toBe(true)

    const readOnly = getSidebarGroups({ user: { level: 0, readOnlyAdmin: true, user_system_id: 1 }, location: at('/orders') })
    expect(all(readOnly).map(item => item.key)).toEqual(['orders', 'delivery'])
    expect(readOnly.account.map(item => item.key)).toEqual(['profile', 'free_products', 'open_source_code', 'help'])
    expect(readOnly.showLanguage).toBe(false)

    const whiteLabelOwner = getSidebarGroups({ user: { level: 2 }, configs: { white_label_module: { value: '1' } }, location: at('/home') })
    expect(whiteLabelOwner.account.map(item => item.key)).toEqual(['profile'])
  })

  it('hides billing, apps and upgrade without a system user, and the website without destinations', () => {
    const result = getSidebarGroups({ user: { level: 0 }, location: at('/home'), website: { loading: false, hasProduct: true, destinations: [] } })
    const keys = all(result).map(item => item.key)
    expect(keys).not.toContain('billing')
    expect(keys).not.toContain('upgrade')
    expect(keys).not.toContain('website')
  })

  it('shows a direct link for one Builder site and one row per site with status for several', () => {
    const site = { id: 42, name: 'Main storefront', url: 'https://shop.example', published: true }
    const draft = { id: 43, name: 'Next storefront', url: 'https://draft.example', published: false }
    const destinations = [{ key: 'live', url: 'https://old.example' }]
    const result = (sites) => getSidebarGroups({ user: admin, builderSites: { status: 'ready', sites }, website: { hasProduct: true, destinations } })
    expect(all(result([site])).find(item => item.key === 'site-42')).toMatchObject({
      kind: 'external', href: site.url, label: site.name, status: { published: true, label: 'Published' }
    })
    const several = all(result([site, draft]))
    expect(several.find(item => item.key === 'site-43')).toMatchObject({ label: draft.name, status: { published: false, label: 'Draft' } })
    expect(several.find(item => item.href === destinations[0].url)).toBeUndefined()
  })

  it('offers creation, loading and retry in Sites & apps, and only uses the older URLs when Builder is unavailable', () => {
    const getSites = status => getSidebarGroups({
      user: admin,
      builderSites: { status, sites: [] },
      website: { hasProduct: true, destinations: [{ key: 'live', url: 'https://old.example' }] }
    }).groups.find(group => group.key === 'sites-and-apps').items
    expect(getSites('ready')).toMatchObject([{ label: 'Create my site', url: '/builder?add=1' }])
    expect(getSites('loading')).toMatchObject([{ kind: 'status' }, { url: '/builder' }])
    expect(getSites('error')).toMatchObject([{ action: 'retrySites', description: 'Couldn’t load sites' }, { url: '/builder' }])
    expect(getSites('unavailable')).toMatchObject([{ href: 'https://old.example' }, { url: '/builder' }])
  })

  it('orders the five newest sites by creation date, then ID, and keeps the current site visible', () => {
    const sites = [
      { id: 7 },
      { id: 4, created_at: '2026-11-23' },
      { id: 2, created_at: '2026-11-25' },
      { id: 3, created_at: '2026-11-23' },
      { id: 1, created_at: '2026-11-20' },
      { id: 5, created_at: '2026-11-19' }
    ].map(site => ({ ...site, name: `Site ${site.id}`, url: `https://site-${site.id}.test/` }))
    const getItems = (sites, pathname = '/home') => builderGroup(getSidebarGroups({
      user: admin, location: at(pathname), builderSites: { status: 'ready', sites }
    })).items
    const five = getItems(sites.slice(1))
    expect(five.map(item => item.key)).toEqual(['site-2', 'site-4', 'site-3', 'site-1', 'site-5', 'manage-builder'])
    expect(five.at(-1).label).toBe('Manage in Builder')
    const six = getItems(sites)
    expect(six.map(item => item.key)).toEqual(five.map(item => item.key))
    expect(six.at(-1).label).toBe('See all in Builder (6)')
    const withCurrent = getItems(sites, '/builder/7')
    expect(withCurrent[4]).toMatchObject({ key: 'site-7', current: true, href: 'https://site-7.test/' })
    expect(withCurrent.filter(item => item.current)).toHaveLength(1)
  })

  it('orders sites and apps together and applies one limit and total', () => {
    const product = id => ({ id, name: `Product ${id}`, created_at: `2026-11-0${id}` })
    const sites = [1, 3, 5].map(id => ({ ...product(id), url: 'https://site.test/' }))
    const apps = [2, 4, 6].map(id => ({ ...product(id), product_status: id === 6 ? 'draft' : 'active' }))
    const getItems = (rows, user = admin, sitesToDisplay = sites) => builderGroup(getSidebarGroups({
      user, builderSites: { status: 'ready', sites: sitesToDisplay, appCatalog: { status: 'ready', apps: rows } }
    }))?.items
    expect(getItems(apps).map(item => item.label)).toEqual([
      'Product 6', 'Product 5', 'Product 4', 'Product 3', 'Product 2', 'See all in Builder (6)'
    ])
    expect(getItems(apps)[0]).toMatchObject({ url: '/builder/6', route: '/builder/6', icon: 'Smartphone', status: { label: 'Draft' } })
    expect(getItems(apps)[2]).toMatchObject({ status: { label: 'Active' } })
    expect(getItems(apps.slice(0, 2)).at(-1).label).toBe('Manage in Builder')
    expect(getItems(apps, admin, []).map(item => item.label)).toEqual(['Product 6', 'Product 4', 'Product 2', 'Manage in Builder'])
    expect(getItems([], admin, []).map(item => item.label)).toEqual(['Create my site'])
    expect(getItems(apps, { ...admin, readOnlyAdmin: true }).map(item => item.label)).toEqual(['Product 5', 'Product 3', 'Product 1'])
    expect(getItems(apps, { level: 2 })).toBeUndefined()
  })

  it('waits for preview privacy before showing the combined ranking and total', () => {
    const builderSites = {
      status: 'ready',
      sites: [{ id: 1, name: 'Site', url: 'https://site.test/' }],
      appCatalog: {
        status: 'ready',
        apps: Array.from({ length: 6 }, (_, index) => ({ id: index + 2, product_status: 'active' }))
      }
    }
    const getItems = (loading) => builderGroup(getSidebarGroups({
      user: admin, builderSites, websitePreview: { loading, getUrl: url => url }
    })).items

    expect(getItems(true).map(item => item.key)).toEqual(['loading-sites', 'manage-builder'])
    expect(getItems(false).at(-1).label).toBe('See all in Builder (7)')
  })

  it('keeps sites visible while apps load or fail and offers a separate retry', () => {
    const sites = [{ id: 1, name: 'Site', url: 'https://site.test/' }]
    const getItems = (status) => builderGroup(getSidebarGroups({
      user: admin, builderSites: { status: 'ready', sites, appCatalog: { status, apps: [] } }
    })).items
    expect(getItems('loading')).toMatchObject([{ kind: 'status' }, { href: 'https://site.test/' }, { url: '/builder' }])
    expect(getItems('error')).toMatchObject([{ action: 'retryApps' }, { href: 'https://site.test/' }, { url: '/builder' }])
  })

  it('adds product apps under My products with the old go_to_page payload', () => {
    const result = getSidebarGroups({ user: admin, location: { pathname: '/my-products', search: '?id=12', state: null }, productApps: [{ id: 12, title: 'Kiosk', type: 'app' }] })
    const app = all(result).find(item => item.key === 'myProducts').items.find(item => item.key === 'app-12')
    expect(app).toMatchObject({ kind: 'link', url: '/my-products?id=12', page: 'products', search: '?id=12', state: { productId: 12, type: 'app' } })
  })
})

describe('· Order with Google in the sidebar', () => {
  const connectItems = (result) => all(result).find(item => item.key === 'connect')?.items || []

  it('is listed under Connect while the project shows it, with «New» while its announcement runs', () => {
    const hidden = getSidebarGroups({ user: admin, configs: ADDONS, location: at('/home') })
    expect(connectItems(hidden).map(item => item.url)).not.toContain('/connect/order-with-google')

    const shown = getSidebarGroups({ user: admin, configs: ADDONS, location: at('/home'), googleActionsVisible: true, newFeatureUrls: ['/connect/order-with-google'] })
    const google = connectItems(shown).find(item => item.url === '/connect/order-with-google')
    expect(google).toMatchObject({ kind: 'link', page: 'order_with_google', badge: 'New' })
    expect(connectItems(shown).filter(item => item.badge).map(item => item.url)).toEqual(['/connect/order-with-google'])
  })
})
