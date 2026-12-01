import { OnboardingSessionError, sanitizeOnboardingSession } from './onboardingSession'

// Development-only fixtures for the website onboarding arrival, used while the Convex HTTP actions
// do not exist: open the dashboard with ?onboarding_fixture=imported|pending|invalid|late|marketplace. All data is synthetic.
// onboardingSession.js imports this file lazily and only in development, so it is not part of the production entry.

const day = (open, close) => ({ enabled: true, lapses: [{ open: { hour: open, minute: 0 }, close: { hour: close, minute: 0 } }] })
// Api-core order: Sunday first. Monday closed, the rest 11:00 to 21:00.
const schedule = [day(11, 21), { enabled: false, lapses: [] }, day(11, 21), day(11, 21), day(11, 21), day(11, 21), day(11, 21)]

const business = {
  name: 'Sample Kitchen Example',
  phone: '+1 512 555 0100',
  email: 'owner@example.invalid',
  address: '123 Example Street, Sample City',
  addressNotes: 'Synthetic delivery instructions.',
  location: { lat: 30.27, lng: -97.74 },
  timezone: 'America/Chicago',
  schedule,
  logoUrl: null,
  coverUrl: null,
  placeId: 'fixture-place-id'
}

const category = (id, name, rank) => ({ external_id: id, name, description: `${name} from the fixture menu`, rank, enabled: true })
const product = (id, categoryId, name, price, rank, extra = {}) => ({ external_id: id, category_external_id: categoryId, name, description: '', price, rank, enabled: true, ...extra })

const menu = {
  menus: [{ external_id: 'menu-main', name: 'Main', enabled: true, products: [] }],
  // Out of order on purpose: the draft sorts by rank.
  categories: [category('cat-drinks', 'Drinks', 3), category('cat-starters', 'Starters', 1), category('cat-noodles', 'Noodle soups', 2)],
  products: [
    product('prod-spring-rolls', 'cat-starters', 'Spring rolls', 7.5, 1, { description: 'Crispy rolls with herbs and dipping sauce.', image: 'https://images.example.test/placeholder.png' }),
    product('prod-summer-rolls', 'cat-starters', 'Summer rolls', 8, 2),
    product('prod-wings', 'cat-starters', 'Lemongrass wings', 10.5, 3),
    product('prod-pho-bo', 'cat-noodles', 'Pho bo', 14.5, 1, { description: 'Beef broth, rice noodles and rare steak.' }),
    product('prod-pho-ga', 'cat-noodles', 'Pho ga', 13.5, 2),
    product('prod-bun-bo', 'cat-noodles', 'Bun bo hue', 15, 3),
    product('prod-iced-tea', 'cat-drinks', 'Iced tea', 3.5, 1),
    product('prod-coffee', 'cat-drinks', 'Vietnamese iced coffee', 5, 2),
    product('prod-retired', 'cat-drinks', 'Retired soda', 2, 3, { enabled: false })
  ],
  extras: [{ external_id: 'prod-pho-bo:MGROUP', name: 'Extras', enabled: true }],
  options: [],
  suboptions: [],
  metafields: []
}

// Contract v1.1: the menu arrives after the store exists. Two products come in disabled (the agent flagged them for review).
const lateMenu = {
  ...menu,
  products: menu.products.map(item => item.external_id === 'prod-bun-bo' ? { ...item, enabled: false } : item)
}

const base = {
  id: 'fixture-session',
  projectCode: 'fixtureproject',
  vertical: 'restaurant',
  business,
  branding: { color: '#C2410C' },
  answers: { fulfill: ['delivery', 'pickup'], drivers: 'own_drivers', volume: '50_200', pos: 'square' },
  menu: { status: 'imported', provider: 'ubereats', sourceUrl: 'https://menu.example.test/store/sample', data: menu, currentImportId: 'fixture-import-0' },
  appliedAt: null,
  businessId: null
}

// Contract v1.3: a marketplace with three stores, the last one without a menu. `done` is true (every slot settled).
const storeOf = (key, name, menuData) => ({
  key,
  business: { ...business, name, phone: '+1 512 555 01' + key.padStart(2, '0'), email: '', placeId: `fixture-place-${key}`, location: { lat: 30.27 + Number(key) / 100, lng: -97.74 } },
  menu: menuData
    ? { status: 'imported', provider: 'ubereats', sourceUrl: 'https://menu.example.test/store/sample', data: menuData }
    : { status: 'pending', provider: null, sourceUrl: null, data: null }
})
export const onboardingSessionFixtures = {
  imported: base,
  // The menu import has not finished: no data, pickup only, no POS.
  pending: {
    ...base,
    id: 'fixture-pending',
    answers: { fulfill: ['pickup'], drivers: 'no_delivery', volume: 'under_50', pos: 'none' },
    menu: { status: 'pending', provider: 'ubereats', sourceUrl: 'https://menu.example.test/store/sample', data: null, emailRequested: true }
  },
  // The store was applied an hour ago without a menu; now the menu is here (`lateArrival`) and must be added to that store.
  late: {
    ...base,
    id: 'fixture-pending', // the pending session, later: a late menu belongs to the session its store came from
    answers: { fulfill: ['delivery', 'pickup'], drivers: 'own_drivers', volume: '50_200', pos: 'square' },
    menu: { status: 'imported', provider: 'ubereats', sourceUrl: 'https://menu.example.test/store/sample', data: lateMenu, lateArrival: true, reviewCount: 2, importId: 'fixture-import-1', currentImportId: 'fixture-import-1' },
    appliedAt: Date.now() - 60 * 60 * 1000,
    businessId: 5
  },
  // Contract v1.3: a marketplace with three stores, the last without a menu.
  marketplace: {
    ...base,
    id: 'fixture-marketplace',
    vertical: 'marketplace',
    business: { name: 'City Eats Market', phone: null, email: null, address: null, location: null, timezone: 'America/Chicago' },
    menu: { status: 'pending', provider: null, sourceUrl: null, data: null },
    marketplace: { done: true, stores: [storeOf('0', 'Sample Kitchen Example', menu), storeOf('3', 'Taco Sample', lateMenu), storeOf('7', 'Corner Cafe Sample', null)] },
    businessIds: null
  },
  // Missing phone and location: the walkthrough must take over instead of applying.
  invalid: {
    ...base,
    id: 'fixture-invalid',
    business: { ...business, phone: null, location: null, schedule: null, logoUrl: null, coverUrl: null }
  }
}

// Same shape as the HTTP source. `get` runs the fixture through the real sanitizer, as the HTTP source does.
// `applied` lives in the module so every source instance of the tab agrees on what was marked.
const applied = new Map()
// The late menu is acknowledged once per tab: sessionStorage survives a reload (a module variable would not), so a reload does not add it again.
const LATE_STORAGE_KEY = 'ordering:onboarding-fixture-late-applied'
const lateApplied = () => { try { return JSON.parse(sessionStorage.getItem(LATE_STORAGE_KEY)) || [] } catch { return [] } }
const withoutLateMenu = session => ({ ...session, menu: { ...session.menu, data: null, lateArrival: false } })
export const createFixtureOnboardingSessionSource = name => {
  const raw = onboardingSessionFixtures[name]
  return {
    get: async () => {
      if (!raw) throw new OnboardingSessionError('invalid_session')
      const session = sanitizeOnboardingSession(raw)
      if (!session) throw new OnboardingSessionError('invalid_session')
      const current = applied.has(`${name}:${session.id}`) ? { ...session, ...applied.get(`${name}:${session.id}`) } : session
      return lateApplied().includes(current.menu.importId) ? withoutLateMenu(current) : current
    },
    // A marketplace sends `businessIds`: after it, Convex has purged the stores (`stores: []`) and answers with the ids in string form.
    markApplied: async ({ sessionId, businessId, businessIds }) => {
      applied.set(`${name}:${sessionId}`, businessIds
        ? { appliedAt: Date.now(), businessId: Number(businessIds[0]), businessIds: businessIds.map(String), marketplace: { done: true, stores: [] } }
        : { appliedAt: Date.now(), businessId: Number(businessId) })
      return { ok: true }
    },
    markMenuApplied: async ({ importId }) => {
      try { sessionStorage.setItem(LATE_STORAGE_KEY, JSON.stringify([...new Set([...lateApplied(), importId])])) } catch {}
      return { ok: true }
    }
  }
}
