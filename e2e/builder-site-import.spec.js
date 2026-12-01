import { mkdirSync } from 'node:fs'

import { APP_ORIGIN, expect as baseExpect, installAppNetworkBoundary, installSyntheticSession, test } from './brand-system-app/fixtures'

// browser check of «Import your current website» in the Builder of a Full Website, at 1440 and 390 px.
// Like builder-pages-navigation.spec.js, the app runs on a synthetic session (its origin is the local dev server of
// the checkout), the API of the project is answered here and any write the mocks don't know is refused and recorded. The site import
// service is answered here too, from the contract (menu-import `docs/SITE_IMPORT_CONTRACT.md`): its address is the one the app was
// built with (VITE_MENU_IMPORT_API_URL), nothing real is read or written.
// BUILDER_SHOTS_DIR=<dir> saves one screenshot per route and width into it.

// The config runs the tests in parallel against one dev server that compiles the Builder on demand: the default 5 s of an assertion
// is not enough for the first paint of a worker that arrives while the others load
const expect = baseExpect.configure({ timeout: 30000 })

const API = '/fixture-api/v1/en/brand-fixture'
const SITE = 45
const BUSINESS = 41
const SERVICE = (process.env.VITE_MENU_IMPORT_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')
const SERVICE_ORIGIN = new URL(SERVICE).origin
const SHOTS = process.env.BUILDER_SHOTS_DIR
const NEXT_IMPORT_AT = '2099-01-01T10:00:00Z'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS' }

const ok = (result, extra = {}) => ({ json: { error: false, result, ...extra } })

const LANGUAGES = [{ id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }]

// what the service read of the site (9 pages in the usage, here the ones it names), the videos and the PDFs it found
const WEBSITE_DETAILS = {
  pagesRead: ['https://old.example/', 'https://old.example/about', 'https://old.example/our-team', 'https://old.example/menu/'],
  videos: ['https://www.youtube.com/watch?v=abc123', 'https://vimeo.com/76979871'],
  documents: [{ url: 'https://old.example/files/dinner-menu.pdf', label: 'Dinner menu' }]
}
// The pictures of the page: the service sends addresses of the old site; the fourth one fails to load
const PICTURES = Array.from({ length: 8 }, (_, i) => `https://old.example/img/${i}.jpg`)

const SOURCES = [
  { id: 'website', status: 'used', url: 'https://old.example/', name: 'Sample Diner', details: WEBSITE_DETAILS },
  { id: 'google', status: 'used', url: 'https://maps.google.com/?cid=1', name: 'Sample Diner' },
  { id: 'yelp', status: 'discarded', url: 'https://www.yelp.com/biz/sample-diner-mariscos', name: 'Sample Diner Mariscos', reason: 'no_phone_or_address_match', match: { nameScore: 0.82, phoneMatch: false, distanceM: 5120 } },
  { id: 'opentable', status: 'disabled', reason: 'disabled' }
]
const SCHEDULE = Array.from({ length: 7 }, (_, day) => (day === 0 ? { enabled: false, lapses: [] } : { enabled: true, lapses: [{ open: { hour: 9, minute: 0 }, close: { hour: 22, minute: 30 } }] }))
const ITEMS = [
  { id: 'page:our-story', kind: 'page', source: 'website', sourceUrl: 'https://old.example/about', sourceUrls: ['https://old.example/about', 'https://old.example/our-team', 'https://old.example/history/our-long-family-story'], images: PICTURES, value: { slug: 'our-story', name: 'Our Story', sections: [{ type: 'rich_text' }, { type: 'video', settings: { url: 'https://www.youtube.com/watch?v=abc123' } }, { type: 'order_cta' }], translations: { en: {} } }, checked: true },
  { id: 'page:contact', kind: 'page', source: 'website', sourceUrl: 'https://old.example/contact', value: { slug: 'contact', name: 'Contact', sections: [{ type: 'rich_text' }] }, current: { id: 7, name: 'Contact us' }, checked: false },
  { id: 'navigation', kind: 'navigation', source: 'website', sourceUrl: 'https://old.example/', value: { header: [{ type: 'page', target: 'our-story', labels: { en: 'Our Story' } }, { type: 'order', target: '/order', labels: { en: 'Order now' } }], footer: [{ type: 'page', target: 'contact', labels: { en: 'Contact' } }] }, checked: true },
  { id: 'faq', kind: 'faq', source: 'website', sourceUrl: 'https://old.example/faq', value: [{ order: 0, question: { en: 'Do you deliver?' }, answer: { en: 'Yes, within 5 km.' } }, { order: 1, question: { en: 'Do you take reservations?' }, answer: { en: 'Yes.' } }], checked: true },
  { id: 'store_field:description', kind: 'store_field', source: 'google', sourceUrl: 'https://maps.google.com/?cid=1', value: { field: 'description', value: 'Family-run tacos and grill since 1998, a few steps from the beach.' }, checked: true },
  { id: 'store_field:phone', kind: 'store_field', source: 'google', sourceUrl: 'https://maps.google.com/?cid=1', value: { field: 'phone', value: '+52 555 0100' }, current: '+52 555 0199', checked: false },
  { id: 'hours', kind: 'hours', source: 'google', sourceUrl: null, value: { schedule: SCHEDULE }, checked: true }
]
const READY = { project: 'brand-fixture', id: 'imp-1', status: 'ready', error: null, siteId: SITE, businessId: BUSINESS, url: 'https://old.example/', language: 'en', createdAt: '2026-11-26T10:00:00Z', nextImportAt: NEXT_IMPORT_AT, sources: SOURCES, items: ITEMS, usage: { pagesRead: 9, maxPages: 12 } }

// an import of the first importer (no version) already applied, and the one a reimport reads: the same items compared with it
const APPLIED_V1 = { ...READY, id: 'imp-0', status: 'applied', nextImportAt: null }
const DIFFS = { 'page:our-story': { diff: 'new' }, 'page:contact': { diff: 'changed', checked: true }, 'store_field:description': { diff: 'removed', checked: false }, 'store_field:phone': { diff: 'edited', checked: false } }
const REIMPORT = { ...READY, importerVersion: '2.0.0', items: ITEMS.map(item => ({ ...item, ...DIFFS[item.id] })), unchanged: ['store_field:logo', 'store_field:email'] }
const HISTORY = [
  { id: 'imp-0', status: 'applied', createdAt: '2026-11-20T10:00:00Z', importerVersion: '1.0.0', url: 'https://old.example/', itemCount: 7, appliedCount: 5 },
  { id: 'imp-x', status: 'failed', createdAt: '2026-11-19T10:00:00Z', importerVersion: '1.0.0', url: 'https://old.example/', itemCount: 0, appliedCount: 0 }
]
const LATEST_APPLIED = { import: APPLIED_V1, nextImportAt: null, importerVersion: '2.0.0', importsLeft: 1, history: HISTORY }

// the website settings the import proposes; what comes from the old site (tracking IDs, form recipients) arrives unchecked
const setting = (path, value, extra = {}) => ({ id: `site_setting:${path}`, kind: 'site_setting', source: 'website', sourceUrl: 'https://old.example/', value: { path, value }, checked: true, ...extra })
const SETTINGS = [
  setting('description', 'Family-run tacos and grill since 1998, a few steps from the beach.'),
  setting('home_title', 'Sample Diner | Tacos and grill in Sample City'),
  setting('seo.title_template', '{name} | {cuisine} in {city}'),
  setting('seo.description_template', 'Order {cuisine} from {name} in {city}. Pickup and delivery.', { current: 'Order online' }),
  setting('smart_banner.apple_id', '123456789'),
  setting('smart_banner.android_id', 'com.example.samplediner'),
  setting('tracking.ga4_id', 'G-ABC1234567', { review: 'old_site', checked: false, candidates: ['G-ABC1234567', 'G-XYZ7654321'] }),
  setting('tracking.gtm_id', 'GTM-ABC1234', { review: 'old_site', checked: false, current: 'GTM-MINE123' }),
  setting('tracking.meta_pixel_id', '123456789012345', { review: 'old_site', checked: false }),
  setting('footer_html', '<p>&copy; Sample Diner Tacos &amp; Grill. <b>All rights reserved</b>.</p>'),
  { id: 'form_recipients', kind: 'form_recipients', source: 'website', sourceUrl: null, value: { include_store: true, emails: ['owner@old.example', 'orders@old.example'] }, review: 'old_site', checked: false }
]
const WITH_SETTINGS = { ...READY, storeName: 'Sample Diner', items: [ITEMS[4], ...SETTINGS] }

// the logo of the theme for light and dark backgrounds; the one for light backgrounds is the AI's recoloring of the site's white logo
const LOGO = {
  id: 'theme_logo',
  kind: 'theme_logo',
  source: 'website',
  sourceUrl: 'https://old.example/',
  value: { logotype: 'https://files.example/logo/light.svg', logotype_inverse: 'https://old.example/logo/white.svg', generated: 'logotype', original: 'https://old.example/logo/white.svg', storeLogoSkipped: true },
  checked: true
}
const WITH_LOGO = { ...READY, items: [LOGO, ...ITEMS] }
const LOGO_HAVING = { ...LOGO, value: { ...LOGO.value, storeLogoSkipped: undefined }, current: { logotype: 'https://files.example/logo/mine.svg', logotype_inverse: null }, checked: false }
const WITH_LOGO_HAVING = { ...READY, items: [LOGO_HAVING, ...ITEMS] }

// the hero of the home page; the site has a carousel of four slides, and the import proposes it as a carousel
const SLIDES = [1, 2, 3, 4].map(n => `https://old.example/hero/${n}.jpg`)
const HERO = {
  id: 'theme_hero',
  kind: 'theme_hero',
  source: 'website',
  sourceUrl: 'https://old.example/',
  value: { style: 'carousel', detected: 'carousel', slides: SLIDES, image: SLIDES[0], video: null },
  images: SLIDES,
  checked: true
}
const WITH_HERO = { ...READY, items: [LOGO, HERO, ...ITEMS] }
// A site whose hero is a video: the import does not host it, so it proposes the poster as an image and leaves the video to upload in Theme
const HERO_VIDEO = {
  ...HERO,
  value: { style: 'image', detected: 'video', slides: [], image: 'https://old.example/hero/poster.jpg', video: { url: 'https://old.example/media/hero.mp4', poster: 'https://old.example/hero/poster.jpg' } },
  images: ['https://old.example/hero/poster.jpg'],
  current: { style: 'carousel', slides: SLIDES.slice(0, 3) },
  checked: false
}
const WITH_HERO_VIDEO = { ...READY, items: [HERO_VIDEO, ...ITEMS] }

/** Answers the project's API for one Full Website; the pages and the product are all it is asked for. */
async function installApi (page, { experience = 'full_website' } = {}) {
  const product = { id: SITE, name: 'Burger Town website', product_type: 'marketplace_website', product_status: 'active', business_id: BUSINESS, settings: { experience } }
  const stray = []
  const reads = []
  await page.route(url => url.pathname.startsWith('/fixture-api/'), async (route) => {
    const request = route.request()
    const method = request.method()
    const path = new URL(request.url()).pathname.slice(API.length)
    if (method === 'GET') reads.push(path)
    if (path === '/languages' && method === 'GET') return route.fulfill(ok(LANGUAGES))
    if (/\/builder\/products\/45$/.test(path) && method === 'GET') return route.fulfill(ok(product))
    if (path === `/sites/${SITE}/pages` && method === 'GET') {
      return route.fulfill(ok([], { pagination: { current_page: 1, page_size: 50, total_pages: 1, total: 0 } }))
    }
    if (/\/builder\/products\/45\/theme\/schema$/.test(path) && method === 'GET') return route.fulfill(ok({ schema: {} }))
    if (method !== 'GET') {
      stray.push(`${method} ${path}`)
      return route.fulfill({ status: 405, json: { error: true, result: ['fixture.write_refused'], error_codes: ['fixture.write_refused'] } })
    }
    return route.fallback()
  })
  return { stray, reads }
}

/**
 * Answers the site import service. `latest` is what `GET /api/site-import?siteId=` says; the poll of a started import answers
 * `polls` in order (the last one repeats; 'down' is a service that doesn't answer); `apply` answers the applies in order (the last one repeats).
 */
async function installService (page, { latest = { import: null, nextImportAt: null }, start = { status: 202, body: { importId: 'imp-1', status: 'running' } }, polls = [READY], apply = [{ status: 200, body: { status: 'applied', results: [] } }] } = {}) {
  const log = { starts: [], applies: [], reads: [], stray: [], authorization: new Set() }
  const withPreviews = record => record && ({
    ...record,
    thumbnailTickets: Object.fromEntries([...PICTURES, ...SLIDES, HERO_VIDEO.value.image, LOGO.value.logotype, LOGO.value.logotype_inverse, LOGO_HAVING.current.logotype].map(url => [url, 'fixture']))
  })
  let polled = 0
  let applied = 0
  await page.route(url => url.origin === SERVICE_ORIGIN, async (route) => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const reply = (status, body) => route.fulfill({ status, headers: CORS, json: body })
    if (method === 'GET' && url.pathname === '/api/site-import/preview/image') {
      const source = url.searchParams.get('url')
      if (url.searchParams.get('ticket') !== 'fixture' || !source || request.headers().referer) return reply(403, {})
      if (source.endsWith('/img/3.jpg')) return reply(404, {})
      return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#c9d6e8"/></svg>' })
    }
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    if (request.headers().authorization) log.authorization.add(request.headers().authorization)
    if (method === 'GET' && url.pathname === '/api/site-import') {
      log.reads.push(`${url.pathname}?${url.searchParams}`)
      return reply(200, { ...latest, import: withPreviews(latest.import) })
    }
    if (method === 'GET' && url.pathname === '/api/site-import/imp-1') {
      log.reads.push(url.pathname)
      const next = polls[Math.min(polled++, polls.length - 1)]
      return next === 'down' ? reply(503, { detail: 'down' }) : reply(200, withPreviews(next))
    }
    if (method === 'POST' && url.pathname === '/api/site-import') {
      log.starts.push(request.postDataJSON())
      return reply(start.status, start.body)
    }
    if (method === 'POST' && url.pathname === '/api/site-import/imp-1/apply') {
      log.applies.push(request.postDataJSON())
      const answer = apply[Math.min(applied++, apply.length - 1)]
      return reply(answer.status, answer.body)
    }
    log.stray.push(`${method} ${url.pathname}`)
    return reply(405, { detail: 'refused by the check' })
  })
  return log
}

async function open (page, context, { tab = 'pages', api: apiOptions, service: serviceOptions } = {}) {
  await installSyntheticSession(context, { authenticated: true })
  await installAppNetworkBoundary(context, { paths: [`/builder/${SITE}`] })
  const api = await installApi(page, apiOptions)
  const service = await installService(page, serviceOptions)
  const problems = []
  page.on('request', request => {
    if (request.resourceType() === 'image' && ['files.example', 'old.example'].includes(new URL(request.url()).hostname)) problems.push('Direct source image request')
  })
  page.on('pageerror', error => problems.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|^\[vite\]/.test(message.text())) problems.push(message.text()) })
  await page.goto(`${APP_ORIGIN}/builder/${SITE}?tab=${tab}`)
  return { api, service, problems }
}

async function expectSound (page, scene, { api, service, problems }) {
  expect(api.stray, `${scene}: writes to the API the mocks don't know`).toEqual([])
  expect(service.stray, `${scene}: calls to the service the mocks don't know`).toEqual([])
  expect(problems, `${scene}: page errors`).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${scene}: horizontal overflow`).toBeLessThanOrEqual(0)
}

async function shoot (page, name, width) {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  // The viewport grows to the page, so the sticky foot stays where a long window would show it
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  await page.setViewportSize({ width, height: Math.min(height, 3000) })
  await page.screenshot({ path: `${SHOTS}/${name}-${width}.png` })
  await page.setViewportSize({ width, height: 900 })
}

const urlField = (page) => page.getByRole('textbox', { name: 'Your current website’s address' })
const row = (page, name) => page.getByRole('checkbox', { name, exact: true }).locator('xpath=ancestor::li[1]')

async function startAndReview (page) {
  await urlField(page).fill('old.example')
  await page.getByRole('button', { name: 'Import', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Reading your site…' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'We found 7 things to bring over' })).toBeVisible({ timeout: 15000 })
}

for (const width of [1440, 390]) {
  test.describe(`Builder import of the current website at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, baseURL: APP_ORIGIN })

    test('banner, import, ready, review, marked items, apply: the apply carries only what was marked', async ({ page, context }) => {
      const scene = await open(page, context)
      const { service } = scene
      // The first load of the dev server compiles the Builder
      await expect(page.getByRole('heading', { name: 'Import your current website' })).toBeVisible({ timeout: 30000 })
      await expect(page.getByText('Paste your old site’s address. We read it and Google, Yelp and OpenTable, and you choose what to keep.')).toBeVisible()
      await shoot(page, 'import-banner', width)
      // The banner is above every tab of the site, and the tabs stay usable while it reads
      await page.getByRole('tab', { name: 'Navigation' }).click()
      await expect(page.getByRole('heading', { name: 'Import your current website' })).toBeVisible()
      await page.getByRole('tab', { name: 'Pages' }).click()

      await startAndReview(page)
      expect(service.starts).toEqual([{
        project: 'brand-fixture',
        orderingApiBaseUrl: `${APP_ORIGIN}${API}`,
        siteId: SITE,
        businessId: BUSINESS,
        url: 'https://old.example/',
        language: 'en',
        builderInternalName: 'dashboard'
      }])
      expect([...service.authorization]).toEqual(['Bearer synthetic-not-a-credential'])
      expect(service.reads.some(read => read.startsWith('/api/site-import?') && read.includes(`siteId=${SITE}`))).toBe(true)
      await expectSound(page, 'banner ready', scene)

      await page.getByRole('button', { name: 'Review' }).click()
      await expect(page).toHaveURL(/[?&]import=imp-1/)
      await expect(page.getByRole('heading', { name: 'Review what we found' })).toBeVisible()
      // The review takes the tabs’ place
      await expect(page.getByRole('tab', { name: 'Pages' })).toHaveCount(0)
      const sources = page.getByRole('region', { name: 'Where it came from' })
      const yelp = sources.getByRole('listitem').filter({ hasText: 'Yelp' })
      await expect(yelp).toContainText('Sample Diner Mariscos')
      await expect(yelp).toContainText('Not used')
      await expect(yelp).toContainText('Looks like a different restaurant: the phone and address don’t match yours.')
      await expect(yelp.getByRole('link', { name: /yelp\.com/ })).toHaveAttribute('href', 'https://www.yelp.com/biz/sample-diner-mariscos')
      await expect(sources.getByRole('listitem').filter({ hasText: 'OpenTable' })).toContainText('Turned off')
      for (const group of ['Pages', 'Navigation', 'FAQ', 'Store details', 'Hours']) await expect(page.getByRole('region', { name: group })).toBeVisible()
      await expect(row(page, 'Our Story')).toContainText('3 sections: Rich text, Video, Order cta')
      await expect(row(page, 'Our Story').getByRole('link', { name: /Your website/ })).toHaveAttribute('href', 'https://old.example/about')
      await expect(row(page, 'Opening hours')).toContainText('Mon 09:00–22:30')

      // the pages a page was read from, its pictures, and what the website read
      const story = row(page, 'Our Story')
      await story.scrollIntoViewIfNeeded()
      const from = story.locator('.odc-wimp-from')
      await expect(from).toContainText('From 3 pages of your site')
      await expect(from.getByRole('link')).toHaveCount(3)
      await expect(from.getByRole('link').nth(2)).toHaveAttribute('href', 'https://old.example/history/our-long-family-story')
      await expect(from.getByRole('link').nth(2)).toHaveAttribute('target', '_blank')
      await expect(row(page, 'Contact').locator('.odc-wimp-from')).toHaveCount(0)
      // Six pictures are tried, the one that fails drops out, and the strip says how many more there are
      const thumbs = story.locator('.odc-wimp-thumb')
      await expect(thumbs).toHaveCount(5)
      await expect(story.locator('.odc-wimp-thumb-more')).toContainText('+2')
      await expect.poll(() => thumbs.first().evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
      const thumb = await thumbs.first().boundingBox()
      expect(thumb.width, 'a picture is a square of fixed size').toBeCloseTo(thumb.height, 0)
      const website = sources.locator('.odc-wimp-source').filter({ hasText: 'Your website' })
      await expect(website).toContainText('Read 4 pages · 2 videos · 1 document')
      await expect(website.getByRole('link', { name: /Dinner menu/ })).toBeHidden()
      await website.getByText('Read 4 pages').click()
      await expect(website.getByRole('link', { name: /Dinner menu/ })).toHaveAttribute('href', 'https://old.example/files/dinner-menu.pdf')
      await expect(website.getByRole('link', { name: /vimeo\.com/ })).toBeVisible()
      await expect(website.getByRole('link')).toHaveCount(1 + 4 + 2 + 1)
      await expectSound(page, 'review of a site read in depth', scene)
      await shoot(page, '1784-review', width)

      // An item with something there stays out until «Replace what I have» is on
      await expect(page.getByRole('checkbox', { name: 'Contact', exact: true })).toBeDisabled()
      await expect(row(page, 'Contact')).toContainText('You already have this')
      await expect(row(page, 'Contact')).toContainText('Contact us')
      await expect(page.getByRole('button', { name: 'Apply 5 selected' })).toBeVisible()

      await page.getByRole('checkbox', { name: 'Frequently asked questions' }).click()
      await row(page, 'Phone').getByRole('switch', { name: 'Replace what I have' }).click()
      await expect(page.getByRole('checkbox', { name: 'Phone', exact: true })).toHaveAttribute('aria-checked', 'true')
      await expect(row(page, 'Phone')).toContainText('+52 555 0199')
      await expect(row(page, 'Phone')).toContainText('+52 555 0100')

      // The foot stays in reach of the thumb: both buttons are inside the window and big enough to press
      const apply = page.getByRole('button', { name: 'Apply 5 selected' })
      const cancel = page.getByRole('button', { name: 'Cancel' })
      for (const button of [apply, cancel]) {
        const box = await button.boundingBox()
        expect(box.y + box.height, 'the foot is inside the window').toBeLessThanOrEqual(900)
        expect(box.height).toBeGreaterThanOrEqual(32)
      }
      if (width === 390) expect((await apply.boundingBox()).width, 'the apply button is wide on a phone').toBeGreaterThan(120)
      await expectSound(page, 'review', scene)
      await shoot(page, 'import-review', width)

      await apply.click()
      await expect(page.getByText('Done. Here is what happened to each item.')).toBeVisible()
      expect(service.applies).toEqual([{
        project: 'brand-fixture',
        orderingApiBaseUrl: `${APP_ORIGIN}${API}`,
        siteId: SITE,
        approvals: [
          { itemId: 'page:our-story', expectedCurrent: null },
          { itemId: 'navigation', expectedCurrent: null },
          { itemId: 'store_field:description', expectedCurrent: null },
          { itemId: 'store_field:phone', expectedCurrent: '+52 555 0199', confirmOverwrite: true },
          { itemId: 'hours', expectedCurrent: null }
        ]
      }])
      await page.getByRole('group', { name: 'Import actions' }).getByRole('button', { name: 'Back to the website' }).click()
      await expect(page).not.toHaveURL(/import=/)
      await expect(page.getByRole('heading', { name: 'Imported from old.example' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Pages' })).toBeVisible()
      await expectSound(page, 'applied', scene)
    })

    test('website settings: grouped, the ones from the old site unchecked with their help, a search preview, plain footer, and the apply carries only what was ticked', async ({ page, context }) => {
      const scene = await open(page, context, { service: { latest: { import: WITH_SETTINGS, nextImportAt: NEXT_IMPORT_AT } } })
      const { service } = scene
      await expect(page.getByRole('heading', { name: 'We found 12 things to bring over' })).toBeVisible({ timeout: 30000 })
      await page.getByRole('button', { name: 'Review' }).click()
      const group = page.getByRole('region', { name: 'Website settings' })
      await expect(group).toBeVisible()
      // After the groups the service sent first and before Store details
      const headings = await page.getByRole('heading', { level: 3 }).allTextContents()
      expect(headings.indexOf('Website settings')).toBeLessThan(headings.indexOf('Store details'))
      await expect(group.locator('.odc-wimp-item-title')).toHaveText(['Site description', 'Home page title', 'Search title template', 'Search description template', 'App Store app ID', 'Google Play app ID', 'GA4 measurement ID', 'Google Tag Manager container ID', 'Meta Pixel ID', 'Footer content', 'Form recipients'])

      await expect(row(page, 'Search title template')).toContainText('Preview: Sample Diner | {cuisine} in {city}')
      // The footer is its text: no tags, no entities, no HTML element of its own
      await expect(row(page, 'Footer content').locator('.odc-wimp-preview')).toHaveText('© Sample Diner Tacos & Grill. All rights reserved.')
      await expect(row(page, 'Footer content').locator('b')).toHaveCount(0)
      await expect(row(page, 'GA4 measurement ID')).toContainText('Also found: G-XYZ7654321')
      await expect(row(page, 'Form recipients')).toContainText('Your store’s email + owner@old.example, orders@old.example')
      for (const name of ['GA4 measurement ID', 'Google Tag Manager container ID', 'Meta Pixel ID']) {
        await expect(row(page, name)).toContainText('From your old site')
        await expect(row(page, name)).toContainText('Check it’s yours: your old provider may have added its own.')
        await expect(page.getByRole('checkbox', { name, exact: true })).toHaveAttribute('aria-checked', 'false')
      }
      await expect(row(page, 'Form recipients')).toContainText('We’ll email each address to confirm before it gets messages.')
      await expect(page.getByRole('checkbox', { name: 'Form recipients', exact: true })).toHaveAttribute('aria-checked', 'false')
      await expect(page.getByRole('checkbox', { name: 'Site description', exact: true })).toHaveAttribute('aria-checked', 'true')
      await expect(page.getByRole('button', { name: 'Apply 7 selected' })).toBeVisible()
      await expectSound(page, 'review with website settings', scene)
      await group.scrollIntoViewIfNeeded()
      await shoot(page, '1789-review', width)

      await page.getByRole('checkbox', { name: 'Meta Pixel ID', exact: true }).click()
      await page.getByRole('checkbox', { name: 'Form recipients', exact: true }).click()
      await page.getByRole('button', { name: 'Apply 9 selected' }).click()
      await expect(page.getByText('Done. Here is what happened to each item.')).toBeVisible()
      expect(service.applies.map(apply => apply.approvals.map(approval => approval.itemId))).toEqual([[
        'store_field:description',
        'site_setting:description',
        'site_setting:home_title',
        'site_setting:seo.title_template',
        'site_setting:smart_banner.apple_id',
        'site_setting:smart_banner.android_id',
        'site_setting:tracking.meta_pixel_id',
        'site_setting:footer_html',
        'form_recipients'
      ]])
      await expectSound(page, 'website settings applied', scene)
    })

    test('logo for light and dark backgrounds: first group, two swatches on their own surfaces, the AI one marked, and the draft result', async ({ page, context }) => {
      const scene = await open(page, context, {
        service: {
          latest: { import: WITH_LOGO, nextImportAt: NEXT_IMPORT_AT },
          apply: [{ status: 200, body: { status: 'applied', results: [{ itemId: 'theme_logo', status: 'applied', code: 'saved_to_draft' }] } }]
        }
      })
      const { service } = scene
      await expect(page.getByRole('heading', { name: 'We found 8 things to bring over' })).toBeVisible({ timeout: 30000 })
      await page.getByRole('button', { name: 'Review' }).click()
      const group = page.getByRole('region', { name: 'Logo' })
      await expect(group).toBeVisible()
      // The first group, after where it came from
      const headings = await page.getByRole('heading', { level: 3 }).allTextContents()
      expect(headings.slice(headings.indexOf('Where it came from') + 1, headings.indexOf('Where it came from') + 3)).toEqual(['Logo', 'Pages'])

      const light = group.getByRole('img', { name: 'Logo for light backgrounds' })
      const dark = group.getByRole('img', { name: 'Logo for dark backgrounds' })
      await expect.poll(() => light.evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
      await expect.poll(() => dark.evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
      const stages = group.locator('.odc-wimp-logo-stage')
      await expect(stages).toHaveCount(2)
      // Each picture sits on the surface it is made for, at the same fixed height
      expect(await stages.nth(0).evaluate(node => getComputedStyle(node).backgroundColor)).toBe('rgb(255, 255, 255)')
      expect(await stages.nth(1).evaluate(node => getComputedStyle(node).backgroundColor)).toBe('rgb(11, 12, 13)')
      expect((await light.boundingBox()).height).toBe(48)
      expect((await dark.boundingBox()).height).toBe(48)
      const [a, b] = [await stages.nth(0).boundingBox(), await stages.nth(1).boundingBox()]
      if (width === 390) {
        expect(b.y, 'stacked on a phone').toBeGreaterThan(a.y + a.height - 1)
        expect(Math.abs(a.x - b.x)).toBeLessThan(1)
      } else {
        expect(Math.abs(a.y - b.y), 'side by side on a desktop').toBeLessThan(1)
        expect(b.x).toBeGreaterThan(a.x + a.width - 1)
      }
      const swatches = group.locator('.odc-wimp-logo')
      await expect(swatches.nth(0)).toContainText('On light backgrounds')
      await expect(swatches.nth(0)).toContainText('Made with AI')
      await expect(swatches.nth(0)).toContainText('We recolored your logo for this background. Check it before applying.')
      await expect(swatches.nth(1)).toContainText('On dark backgrounds')
      await expect(swatches.nth(1)).toContainText('From your site')
      await expect(swatches.nth(1)).not.toContainText('Made with AI')
      await expect(group).toContainText('Your logo is light, so we didn’t use it as the store logo.')
      await expect(page.getByRole('button', { name: 'Apply 6 selected' })).toBeVisible()
      await expectSound(page, 'review with the logo', scene)
      await group.scrollIntoViewIfNeeded()
      await shoot(page, '1783-review', width)

      await page.getByRole('button', { name: 'Apply 6 selected' }).click()
      await expect(page.getByText('Done. Here is what happened to each item.')).toBeVisible()
      expect(service.applies.map(apply => apply.approvals[0])).toEqual([{ itemId: 'theme_logo', expectedCurrent: null }])
      const result = page.getByRole('region', { name: 'What happened' }).getByRole('listitem').filter({ hasText: 'Logo for light and dark backgrounds' })
      await expect(result).toContainText('Applied')
      await expect(result).toContainText('Saved to your theme draft. Publish it in Theme.')
      await expectSound(page, 'logo applied to the draft', scene)
    })

    test('logo with one already in the theme: both compared in miniature, nothing replaced until asked, and no theme says so', async ({ page, context }) => {
      const scene = await open(page, context, {
        service: {
          latest: { import: WITH_LOGO_HAVING, nextImportAt: NEXT_IMPORT_AT },
          apply: [{ status: 200, body: { status: 'partial', results: [{ itemId: 'theme_logo', status: 'skipped', code: 'no_theme' }] } }]
        }
      })
      const { service } = scene
      await expect(page.getByRole('heading', { name: 'We found 8 things to bring over' })).toBeVisible({ timeout: 30000 })
      await page.getByRole('button', { name: 'Review' }).click()
      const item = row(page, 'Logo for light and dark backgrounds')
      await expect(item).toContainText('You already have this')
      await expect(page.getByRole('checkbox', { name: 'Logo for light and dark backgrounds', exact: true })).toBeDisabled()
      const [have, found] = [item.locator('dd').nth(0), item.locator('dd').nth(1)]
      await expect(have.locator('.odc-wimp-logo[data-size="mini"]')).toHaveCount(2)
      await expect(found.locator('.odc-wimp-logo[data-size="mini"]')).toHaveCount(2)
      await expect.poll(() => have.getByRole('img', { name: 'Logo for light backgrounds' }).evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
      await expect(have.locator('.odc-wimp-logo[data-side="dark"]')).toContainText('Not available')
      await expect(have).not.toContainText('Made with AI')
      await expect(found).toContainText('Made with AI')
      expect((await have.getByRole('img', { name: 'Logo for light backgrounds' }).boundingBox()).height).toBe(24)
      await expectSound(page, 'review comparing the logo', scene)
      await shoot(page, '1783-review-current', width)

      await item.getByRole('switch', { name: 'Replace what I have' }).click()
      await page.getByRole('button', { name: 'Apply 6 selected' }).click()
      await expect(page.getByText('This website has no theme yet.')).toBeVisible()
      expect(service.applies.map(apply => apply.approvals[0])).toEqual([{ itemId: 'theme_logo', expectedCurrent: LOGO_HAVING.current, confirmOverwrite: true }])
      await expectSound(page, 'logo skipped without a theme', scene)
    })

    test('hero: a group after the logo, a one-click style (carousel or image) with the detected one marked, and the option travels with the approval', async ({ page, context }) => {
      const scene = await open(page, context, {
        service: {
          latest: { import: WITH_HERO, nextImportAt: NEXT_IMPORT_AT },
          apply: [{ status: 200, body: { status: 'applied', results: [{ itemId: 'theme_hero', status: 'applied', code: 'saved_to_draft' }] } }]
        }
      })
      const { service } = scene
      await expect(page.getByRole('heading', { name: 'We found 9 things to bring over' })).toBeVisible({ timeout: 30000 })
      await page.getByRole('button', { name: 'Review' }).click()
      const group = page.getByRole('region', { name: 'Hero' })
      await expect(group).toBeVisible()
      const headings = await page.getByRole('heading', { level: 3 }).allTextContents()
      expect(headings.slice(headings.indexOf('Where it came from') + 1, headings.indexOf('Where it came from') + 4)).toEqual(['Logo', 'Hero', 'Pages'])

      const styles = group.getByRole('radiogroup', { name: 'Hero style' })
      const carousel = styles.getByRole('radio', { name: /^Carousel/ })
      const image = styles.getByRole('radio', { name: /^Image/ })
      await expect(carousel).toHaveAttribute('aria-checked', 'true')
      await expect(carousel).toContainText('Detected on your site')
      await expect(image).toHaveAttribute('aria-checked', 'false')
      await expect(image).not.toContainText('Detected on your site')
      // One row of two cards on a desktop, stacked on a phone; the target is the whole card
      const [a, b] = [await carousel.boundingBox(), await image.boundingBox()]
      if (width === 390) expect(b.y, 'stacked on a phone').toBeGreaterThan(a.y + a.height - 1)
      else expect(Math.abs(a.y - b.y), 'side by side on a desktop').toBeLessThan(1)
      expect(a.height).toBeGreaterThanOrEqual(44)

      // The carousel: the slides in order, one tile each at the same fixed size, nothing moving
      const tiles = group.locator('.odc-wimp-hero-strip .odc-wimp-hero-tile')
      await expect(tiles).toHaveCount(4)
      await expect.poll(() => tiles.locator('img').evaluateAll(images => images.every(img => img.naturalWidth > 0))).toBe(true)
      expect(await tiles.locator('img').evaluateAll(images => images.map(img => new URL(img.src).searchParams.get('url')))).toEqual(SLIDES)
      const sizes = await tiles.evaluateAll(nodes => nodes.map(node => `${Math.round(node.getBoundingClientRect().width)}x${node.getBoundingClientRect().height}`))
      expect(new Set(sizes).size, 'same size tiles').toBe(1)
      expect(sizes[0].endsWith('x48')).toBe(true)
      expect(await tiles.locator('img').first().getAttribute('alt')).toBe('')
      await expectSound(page, 'review with the hero carousel', scene)
      await group.scrollIntoViewIfNeeded()
      await shoot(page, '1786-review', width)

      // One click changes the style; the item stays marked and the preview is one wide picture
      await image.click()
      await expect(image).toHaveAttribute('aria-checked', 'true')
      await expect(group.locator('.odc-wimp-hero-strip')).toHaveCount(0)
      const wide = group.locator('.odc-wimp-hero-wide .odc-wimp-hero-tile')
      await expect.poll(() => wide.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
      const box = await wide.boundingBox()
      expect(Math.abs(box.width / box.height - 16 / 9)).toBeLessThan(0.02)
      await expect(group.getByRole('checkbox', { name: 'Home page hero' })).toHaveAttribute('aria-checked', 'true')
      // And with the keyboard: the arrows move the choice inside the group
      await image.focus()
      await page.keyboard.press('ArrowLeft')
      await expect(carousel).toHaveAttribute('aria-checked', 'true')
      await page.keyboard.press('ArrowRight')
      await expect(image).toHaveAttribute('aria-checked', 'true')
      await expectSound(page, 'hero as an image', scene)

      await page.getByRole('button', { name: 'Apply 7 selected' }).click()
      await expect(page.getByText('Done. Here is what happened to each item.')).toBeVisible()
      expect(service.applies.map(apply => apply.approvals.find(approval => approval.itemId === 'theme_hero'))).toEqual([{ itemId: 'theme_hero', expectedCurrent: null, option: 'image' }])
      const result = page.getByRole('region', { name: 'What happened' }).getByRole('listitem').filter({ hasText: 'Home page hero' })
      await expect(result).toContainText('Saved to your theme draft. Publish it in Theme.')
      await expectSound(page, 'hero applied to the draft', scene)
    })

    test('hero from a video: a notice with the link and the poster, never a choice, and compared with the hero the theme has', async ({ page, context }) => {
      const scene = await open(page, context, {
        service: {
          latest: { import: WITH_HERO_VIDEO, nextImportAt: NEXT_IMPORT_AT },
          apply: [{ status: 200, body: { status: 'partial', results: [{ itemId: 'theme_hero', status: 'skipped', code: 'not_empty' }] } }]
        }
      })
      const { service } = scene
      await expect(page.getByRole('heading', { name: 'We found 8 things to bring over' })).toBeVisible({ timeout: 30000 })
      await page.getByRole('button', { name: 'Review' }).click()
      const item = row(page, 'Home page hero')
      await expect(item).toContainText('You already have this')
      await expect(item.locator('dd').nth(0)).toHaveText('Carousel · 3 images')
      await expect(page.getByRole('checkbox', { name: 'Home page hero', exact: true })).toBeDisabled()
      // Only the poster is a choice: no carousel (no slides) and no video (the import doesn't host it)
      const styles = item.getByRole('radiogroup', { name: 'Hero style' })
      await expect(styles.getByRole('radio')).toHaveCount(1)
      await expect(styles.getByRole('radio', { name: 'Image' })).toHaveAttribute('aria-checked', 'true')
      await expect(item).not.toContainText('Detected on your site')
      const notice = item.locator('.odc-wimp-hero-video')
      await expect(notice).toContainText('We found a video in your hero. Upload it in Theme to use it.')
      const link = notice.getByRole('link', { name: /Watch the video/ })
      await expect(link).toHaveAttribute('href', 'https://old.example/media/hero.mp4')
      await expect(link).toHaveAttribute('target', '_blank')
      await expect.poll(() => notice.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
      await expectSound(page, 'review with a hero video', scene)
      await shoot(page, '1786-review-video', width)

      await item.getByRole('switch', { name: 'Replace what I have' }).click()
      await page.getByRole('button', { name: 'Apply 6 selected' }).click()
      await expect(page.getByText('You already had a value here, so it stays.')).toBeVisible()
      expect(service.applies.map(apply => apply.approvals.find(approval => approval.itemId === 'theme_hero'))).toEqual([{ itemId: 'theme_hero', expectedCurrent: HERO_VIDEO.current, option: 'image', confirmOverwrite: true }])
      await expectSound(page, 'hero skipped, theme had one', scene)
    })

    test('images pending: the progress shows, nothing is written, and Try again repeats the same apply', async ({ page, context }) => {
      const scene = await open(page, context, {
        service: {
          latest: { import: READY, nextImportAt: NEXT_IMPORT_AT },
          apply: [
            { status: 409, body: { status: 'images_pending', imageProgress: { total: 4, stored: 3, pending: 1 }, itemIds: ['page:our-story'] } },
            { status: 200, body: { status: 'partial', results: [{ itemId: 'page:our-story', status: 'applied' }, { itemId: 'store_field:description', status: 'skipped', code: 'not_empty' }, { itemId: 'hours', status: 'failed', code: 'hours.invalid' }] } }
          ]
        }
      })
      const { service } = scene
      await expect(page.getByRole('heading', { name: 'We found 7 things to bring over' })).toBeVisible()
      await page.getByRole('button', { name: 'Review' }).click()
      await page.getByRole('button', { name: 'Apply 5 selected' }).click()
      await expect(page.getByText('Still saving the images: 3 of 4 are ready. Nothing has been changed yet. Waiting on: Our Story. Untick them to apply the rest.')).toBeVisible()
      await expect(row(page, 'Our Story')).toContainText('Images saving')
      await expectSound(page, 'images pending', scene)
      await page.getByRole('button', { name: 'Try again' }).click()
      await expect(page.getByRole('region', { name: 'What happened' })).toBeVisible()
      expect(service.applies).toHaveLength(2)
      expect(service.applies[1]).toEqual(service.applies[0])
      const results = page.getByRole('region', { name: 'What happened' })
      await expect(results.getByRole('listitem').filter({ hasText: 'Our Story' })).toContainText('Applied')
      await expect(results.getByRole('listitem').filter({ hasText: 'Description' })).toContainText('You already had a value here, so it stays.')
      await expect(results.getByRole('listitem').filter({ hasText: 'Opening hours' })).toContainText('Failed')
      await expectSound(page, 'results', scene)
      // The import is not applied as a whole: back to the review for what is left, with what was written marked and closed
      await page.getByRole('button', { name: 'Review what’s left' }).click()
      await expect(row(page, 'Our Story')).toContainText('Applied')
      await expect(page.getByRole('checkbox', { name: 'Our Story', exact: true })).toBeDisabled()
      await expect(page.getByRole('button', { name: 'Apply 4 selected' })).toBeVisible()
      await expectSound(page, 'review of what is left', scene)
    })

    test('a service that stops answering does not fail the import: it says so, offers no new import, and follows it again on retry', async ({ page, context }) => {
      const scene = await open(page, context, { service: { polls: [...Array(5).fill('down'), READY] } })
      await urlField(page).fill('https://old.example/')
      await page.getByRole('button', { name: 'Import', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'We can’t reach the import right now' })).toBeVisible({ timeout: 30000 })
      await expect(page.getByRole('button', { name: 'Import', exact: true })).toHaveCount(0)
      await expect(urlField(page)).toHaveCount(0)
      await expectSound(page, 'unreachable', scene)
      await page.getByRole('button', { name: 'Try again' }).click()
      await expect(page.getByRole('heading', { name: 'We found 7 things to bring over' })).toBeVisible({ timeout: 15000 })
      expect(scene.service.starts).toHaveLength(1)
    })

    test('no_source_read: the address is asked for again, with the form ready', async ({ page, context }) => {
      const scene = await open(page, context, { service: { latest: { import: { ...READY, status: 'failed', error: 'no_source_read', items: [], sources: [] }, nextImportAt: null } } })
      await expect(page.getByText('We couldn’t read that address. Check it and try again.')).toBeVisible({ timeout: 30000 })
      await expect(urlField(page)).toHaveValue('https://old.example/')
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
      await expectSound(page, 'no_source_read', scene)
    })

    test('429 says when it can run again, and nothing is applied', async ({ page, context }) => {
      const scene = await open(page, context, {
        service: { start: { status: 429, body: { detail: { code: 'site_import.rate_limited', retryAt: NEXT_IMPORT_AT } } } }
      })
      await urlField(page).fill('https://old.example/')
      await page.getByRole('button', { name: 'Import', exact: true }).click()
      await expect(page.getByText(/This site already had an import in the last 24 hours\. You can import again after/)).toBeVisible()
      expect(scene.service.applies).toEqual([])
      await expectSound(page, '429', scene)
    })

    test('reimport: the improved importer is suggested, the history folds, and the review shows what changed against the first import', async ({ page, context }) => {
      const scene = await open(page, context, { service: { latest: LATEST_APPLIED, polls: [REIMPORT] } })
      const { service } = scene
      await expect(page.getByRole('heading', { name: 'Imported from old.example' })).toBeVisible({ timeout: 30000 })
      await expect(page.getByText('We’ve improved the importer since this import. Run it again to catch what it missed. 1 import left today.')).toBeVisible()
      await page.getByText('Import history').click()
      const history = page.locator('.odc-wimp-history-row')
      await expect(history).toHaveCount(2)
      await expect(history.nth(0)).toContainText('5 of 7 applied')
      await expect(history.nth(0)).toContainText('Version 1.0.0')
      await expect(history.nth(1)).toContainText('Failed')
      await expectSound(page, 'reimport banner', scene)
      await shoot(page, 'import-reimport-banner', width)

      await page.getByRole('button', { name: 'Reimport with the improved importer' }).click()
      await expect(page.getByRole('heading', { name: 'We found 7 things to bring over' })).toBeVisible({ timeout: 15000 })
      expect(service.starts.map(start => start.url)).toEqual(['https://old.example/'])
      await page.getByRole('button', { name: 'Review' }).click()
      await expect(page.getByRole('heading', { name: 'Review what we found' })).toBeVisible()
      await expect(page.getByText('2 things you already brought over haven’t changed, so they’re not listed.')).toBeVisible()
      await expect(row(page, 'Our Story')).toContainText('New')
      await expect(row(page, 'Contact')).toContainText('Updated on your site')
      await expect(row(page, 'Description')).toContainText('You removed this')
      await expect(row(page, 'Phone')).toContainText('You edited this')
      // A page that changed on the site waits for «Replace what I have», like what the owner edited or removed
      await expect(page.getByRole('checkbox', { name: 'Contact', exact: true })).toHaveAttribute('aria-checked', 'false')
      await expect(row(page, 'Contact').getByRole('switch', { name: 'Replace what I have' })).toHaveAttribute('aria-checked', 'false')
      await expect(page.getByRole('checkbox', { name: 'Phone', exact: true })).toHaveAttribute('aria-checked', 'false')
      await expect(page.getByRole('checkbox', { name: 'Description', exact: true })).toHaveAttribute('aria-checked', 'false')
      await expectSound(page, 'review with diff', scene)
      await shoot(page, 'import-review-diff', width)

      await row(page, 'Contact').getByRole('switch', { name: 'Replace what I have' }).click()
      await page.getByRole('button', { name: 'Apply 5 selected' }).click()
      await expect(page.getByText('Done. Here is what happened to each item.')).toBeVisible()
      expect(service.applies.map(apply => apply.approvals)).toEqual([[
        { itemId: 'page:our-story', expectedCurrent: null },
        { itemId: 'page:contact', expectedCurrent: { id: 7, name: 'Contact us' }, confirmOverwrite: true },
        { itemId: 'navigation', expectedCurrent: null },
        { itemId: 'faq', expectedCurrent: null },
        { itemId: 'hours', expectedCurrent: null }
      ]])
      await expectSound(page, 'reimport applied', scene)
    })

    test('reimport waits for the next import time: the button is disabled and says when', async ({ page, context }) => {
      const scene = await open(page, context, { service: { latest: { ...LATEST_APPLIED, nextImportAt: NEXT_IMPORT_AT, importsLeft: 0 } } })
      await expect(page.getByRole('heading', { name: 'Imported from old.example' })).toBeVisible({ timeout: 30000 })
      await expect(page.getByRole('button', { name: 'Reimport', exact: true })).toBeDisabled()
      await expect(page.getByText(/You can import again after/)).toBeVisible()
      expect(scene.service.starts).toEqual([])
      await expectSound(page, 'reimport waiting', scene)
    })

    test('a site that opens on the menu has no banner', async ({ page, context }) => {
      const scene = await open(page, context, { tab: 'general', api: { experience: 'ordering_only' } })
      await expect(page.getByRole('tab', { name: 'General' })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Import your current website' })).toHaveCount(0)
      expect(scene.service.reads).toEqual([])
      await expectSound(page, 'ordering_only', scene)
    })
  })
}
