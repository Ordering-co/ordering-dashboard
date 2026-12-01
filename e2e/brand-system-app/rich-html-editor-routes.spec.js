import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { expect, test } from '@playwright/test'

// redesign browser evidence for the shared rich HTML editor (Shared/RichHtmlEditor and its insert dialogs on
// Product pieces and --od-* tokens) on real routes, at 1440x900 and 390x844, against a synthetic API on its own port (5187).
// Every request that is not a local asset or a /fixture-api read is aborted; every write is answered here and recorded, so
// nothing leaves for a real backend. Screenshots go to RICH_EDITOR_SHOTS_DIR (outside the repo) or the test output folder.
const APP_ORIGIN = 'http://127.0.0.1:5187'
const API_ROOT = '/fixture-api/v1/en/brand-fixture'
const appDocuments = new Set(['/login', '/stores/list', '/cart-recovery/recovery-actions', '/settings/pages', '/marketing/campaign'])
const publicFiles = new Set(['/config.json', '/default-favicon.png', '/default-logo.png', '/env.js', '/favicon.ico', '/favicon.png', '/manifest.json'])
const localAssetPath = pathname =>
  /^\/(src\/|node_modules\/|i18n\/|@vite\/|@id\/|@fs\/|brand\/ordering\/)/.test(pathname) ||
  pathname === '/@react-refresh' ||
  publicFiles.has(pathname)

const user = { id: 999999, name: 'Synthetic', lastname: 'Operator', email: 'operator@example.invalid', level: 0, enabled: true }
const language = { id: 1, code: 'en', name: 'English', default: true, enabled: true, rtl: false }

const page = id => ({ id, name: `Synthetic page ${id}`, slug: `synthetic-page-${id}`, enabled: true, seo_title: '', seo_description: '', seo_image: null, body: '<p>Synthetic page body.</p>' })
const rule = { id: 801, name: 'Synthetic abandoned cart reminder', description: 'Reminds a customer about the cart', enabled: true, type: 'abandoned_cart', launch_type: 'times', times: [3600], channels: [] }

// SMTP keys the campaign email gate asks for (CampaignEmail `generalList`): every one filled, so the editor is shown.
const smtpConfigs = ['email_smtp_use_default', 'email_smtp_host', 'email_smtp_username', 'email_smtp_password', 'email_smtp_encryption', 'email_smtp_port']
  .map((key, index) => ({ id: 700 + index, key, value: '1', name: key }))

const fixtureResults = new Map([
  ['/validationfields', []],
  ['/checkoutfields', []],
  ['/validation_field_sites', []],
  ['/languages', [language]],
  ['/translations', {}],
  ['/current', { code: 'brand-fixture', name: 'Synthetic test tenant', status: 'active' }],
  ['/configs', {}],
  ['/order_options', { carts: [] }],
  ['/billing/subscriptions', []],
  ['/sites', []],
  ['/builder/apps', []],
  ['/plugins/key/braintree', null],
  ['/orders', []],
  ['/controls/orders', {}],
  [`/users/${user.id}`, user],
  ['/users/me', user],
  ['/business', []],
  ['/countries', []],
  ['/plugins', []],
  ['/business_types', []],
  ['/backoffice/businesses', []],
  ['/offers', []],
  ['/paymethods', []],
  ['/config_categories', [{ id: 1, key: 'pro_white_labeling', name: 'White labeling', configs: smtpConfigs }]],
  ['/pages', [page(501), page(502)]],
  ['/pages/501', page(501)],
  ['/event_rules', [rule]],
  ['/event_rules/801', rule],
  ['/event_rules/801/channels', []]
])

// main's StoreOnboardingGate asks GET /business?params=id&page_size=1; with no store it replaces the route with onboarding.
const isOnboardingDiscovery = url =>
  url.pathname.endsWith('/business') && url.searchParams.get('params') === 'id' && url.searchParams.get('page_size') === '1'

const envelope = (result, size) => ({
  error: false,
  result,
  pagination: { current_page: 1, page_size: 10, total_pages: 1, total: Array.isArray(result) ? result.length : size ?? 0 }
})

async function installBoundary (context) {
  const log = { localAssets: [], fixtureReads: [], unknownReads: [], apiWrites: [], blockedExternal: [], blockedWebSockets: [], unknownLocalReads: [] }

  await context.route('**/*', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const label = `${method} ${url.origin}${url.pathname}`

    if (url.origin === APP_ORIGIN && url.pathname.startsWith('/fixture-api/')) {
      if (method !== 'GET') {
        // Answered here, never forwarded: the synthetic backend accepts the write and nothing else happens.
        log.apiWrites.push(label)
        await route.fulfill({ json: { error: false, result: {} } })
        return
      }
      const key = url.pathname.slice(API_ROOT.length)
      log.fixtureReads.push(label)
      if (isOnboardingDiscovery(url)) {
        await route.fulfill({ json: envelope([{ id: 1 }]) })
        return
      }
      if (!fixtureResults.has(key)) log.unknownReads.push(label)
      await route.fulfill({ json: envelope(fixtureResults.get(key) ?? []) })
      return
    }
    if (url.origin === APP_ORIGIN && method === 'GET' && (appDocuments.has(url.pathname) || localAssetPath(url.pathname))) {
      log.localAssets.push(label)
      await route.continue()
      return
    }
    if (url.origin === APP_ORIGIN && method === 'GET') log.unknownLocalReads.push(label)
    else log.blockedExternal.push(label)
    await route.abort('blockedbyclient')
  })
  await context.routeWebSocket(/.*/, socket => {
    log.blockedWebSockets.push(socket.url())
    socket.close()
  })
  return log
}

async function installSyntheticSession (context) {
  await context.addInitScript(({ language, user }) => {
    window.__CONFIG__ = {
      project: 'brand-fixture',
      use_project_domain: false,
      use_project_subdomain: false,
      api: { url: 'http://127.0.0.1:5187/fixture-api', version: 'v1', language: 'en' },
      socket: { url: 'http://127.0.0.1:5187/fixture-socket' },
      billing_url: '',
      google_maps_key: '',
      google_tag_manager: '',
      posthog_api_key: '',
      posthog_analytics_enabled: false
    }
    localStorage.clear()
    localStorage.setItem('project', 'brand-fixture')
    localStorage.setItem('language', JSON.stringify(language))
    localStorage.setItem('token', 'synthetic-not-a-credential')
    localStorage.setItem('user', JSON.stringify(user))
  }, { language, user })
}

// Each route gets the editor on screen its own way; `label` is the editor's accessible name there.
const ROUTES = [
  {
    slug: 'recovery-actions',
    path: '/cart-recovery/recovery-actions?add=1',
    label: 'Message',
    video: true,
    open: async page => {
      await page.getByRole('button', { name: 'Email' }).click()
    }
  },
  {
    slug: 'settings-pages',
    path: '/settings/pages',
    label: 'Content',
    video: true,
    open: async page => {
      await page.getByRole('row', { name: /Synthetic page 501/ }).click()
    }
  },
  {
    slug: 'marketing-campaign',
    path: '/marketing/campaign',
    label: 'Messages',
    video: false,
    open: async page => {
      await page.getByRole('button', { name: 'New campaign' }).first().click()
      await page.getByRole('radio', { name: 'Email' }).click()
    }
  }
]

const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

// The buttons the toolbar must name (Product IconButton label = accessible name).
const TOOLBAR_BUTTONS = [
  'Bold', 'Italic', 'Underline', 'Clear formatting', 'Bulleted list', 'Numbered list', 'Align left', 'Center', 'Align right',
  'Justify', 'Decrease indent', 'Increase indent', 'Insert table', 'Insert link', 'Insert image', 'Edit as HTML'
]

// Only the custom properties the CSS reads (`var(--od-...)`), not the ones its comments mention.
const tokensIn = file => [...new Set([...readFileSync(resolve(__dirname, file), 'utf8').matchAll(/var\((--od-[a-z0-9-]+)/g)].map(match => match[1]))]
const EDITOR_DIR = '../../src/@/components-dashboard/src/ui/src/components/Shared/'
const SHELL_TOKENS = tokensIn(`${EDITOR_DIR}RichHtmlEditor/styles.js`)
const DIALOG_TOKENS = ['insert-link.css', 'insert-image.css'].flatMap(name => tokensIn(`${EDITOR_DIR}UI/HtmlEditor/${name}`))

const fitsViewport = async (page, locator) => {
  const box = await locator.boundingBox()
  const size = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }))
  expect(box, 'element is rendered').not.toBeNull()
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(size.width + 0.5)
  expect(box.y + box.height).toBeLessThanOrEqual(size.height + 0.5)
}

const noPageOverflow = page =>
  expect.poll(() => page.evaluate(() => document.scrollingElement.scrollWidth <= window.innerWidth)).toBe(true)

for (const route of ROUTES) {
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`${route.slug} ${name}: rich HTML editor and its link dialog`, async ({ context, page }, testInfo) => {
      const shots = process.env.RICH_EDITOR_SHOTS_DIR ?? testInfo.outputDir
      const shot = suffix => page.screenshot({ path: `${shots}/${route.slug}-${viewport.width}${suffix}.png` })
      const log = await installBoundary(context)
      await installSyntheticSession(context)
      const pageErrors = []
      const hosts = new Set()
      const respondedHosts = new Set()
      page.on('pageerror', error => pageErrors.push(error.message))
      // A response from anywhere but the synthetic origin would mean a request reached something real (data: and blob: have no host).
      page.on('request', request => hosts.add(new URL(request.url()).host))
      page.on('response', response => { if (new URL(response.url()).host) respondedHosts.add(new URL(response.url()).host) })
      await page.setViewportSize(viewport)

      await page.goto(route.path, { waitUntil: 'domcontentloaded' })
      await route.open(page)

      // The toolbar renders with every button named; nothing is clipped (it wraps) and nothing overflows the page.
      const toolbar = page.getByRole('toolbar', { name: 'Formatting' })
      await expect(toolbar).toBeVisible()
      await toolbar.scrollIntoViewIfNeeded()
      for (const button of TOOLBAR_BUTTONS) await expect(toolbar.getByRole('button', { name: button, exact: true })).toBeVisible()
      if (route.video) await expect(toolbar.getByRole('button', { name: 'Insert video', exact: true })).toBeVisible()
      else await expect(toolbar.getByRole('button', { name: 'Insert video', exact: true })).toHaveCount(0)
      for (const select of ['Text style', 'Font size']) await expect(toolbar.getByRole('combobox', { name: select })).toBeVisible()
      for (const color of ['Text color', 'Background color']) await expect(toolbar.getByLabel(color)).toHaveCount(1)
      const clipped = await toolbar.evaluate(bar => {
        const barBox = bar.getBoundingClientRect()
        return {
          scrolls: bar.scrollWidth > bar.clientWidth + 1,
          outside: [...bar.querySelectorAll('button')].filter(button => {
            const box = button.getBoundingClientRect()
            return box.left < barBox.left - 1 || box.right > barBox.right + 1 || box.left < 0 || box.right > window.innerWidth
          }).map(button => button.getAttribute('aria-label') ?? button.textContent)
        }
      })
      expect(clipped, 'toolbar scrolls or has buttons outside its bar / the viewport').toEqual({ scrolls: false, outside: [] })

      // The editor is editable: type, select it all, Bold reads pressed.
      const textbox = page.getByRole('textbox', { name: route.label, exact: true })
      await expect(textbox).toBeVisible()
      await textbox.click()
      await page.keyboard.type('Rich editor evidence')
      await expect(textbox).toContainText('Rich editor evidence')
      await page.keyboard.press('ControlOrMeta+A')
      const bold = toolbar.getByRole('button', { name: 'Bold', exact: true })
      await expect(bold).toHaveAttribute('aria-pressed', 'false')
      await bold.click()
      await expect(bold).toHaveAttribute('aria-pressed', 'true')
      await expect(textbox.locator('strong')).toContainText('Rich editor evidence')
      await shot('')

      // Brand values: no editor element has a black border (an undefined var), and every token its CSS names resolves.
      const shell = toolbar.locator('xpath=..')
      const styles = await shell.evaluate((element, tokens) => {
        const blackBorders = [element, ...element.querySelectorAll('*')].filter(node => {
          const computed = getComputedStyle(node)
          return ['Top', 'Right', 'Bottom', 'Left'].some(side =>
            parseFloat(computed[`border${side}Width`]) > 0 && computed[`border${side}Style`] !== 'none' && computed[`border${side}Color`] === 'rgb(0, 0, 0)')
        }).map(node => node.tagName.toLowerCase() + '.' + String(node.className).slice(0, 40))
        const button = element.querySelector('button')
        const barStyle = getComputedStyle(element.querySelector('[role="toolbar"]'))
        const shellStyle = getComputedStyle(element)
        return {
          blackBorders,
          shellBorder: shellStyle.borderTopColor,
          toolbarBackground: barStyle.backgroundColor,
          toolbarBorder: barStyle.borderBottomColor,
          buttonColor: getComputedStyle(button).color,
          buttonBackground: getComputedStyle(button).backgroundColor,
          buttonBorder: getComputedStyle(button).borderTopColor,
          undefinedTokens: tokens.filter(token => getComputedStyle(element).getPropertyValue(token).trim() === '')
        }
      }, SHELL_TOKENS)
      expect(styles.blackBorders).toEqual([])
      for (const key of ['shellBorder', 'toolbarBackground', 'toolbarBorder', 'buttonColor', 'buttonBackground', 'buttonBorder']) {
        expect(styles[key], key).not.toBe('')
      }
      expect(styles.shellBorder).not.toBe('rgba(0, 0, 0, 0)')
      expect(styles.toolbarBackground).not.toBe('rgba(0, 0, 0, 0)')
      expect.soft(styles.undefinedTokens, 'tokens the editor CSS uses that resolve to nothing').toEqual([])

      // Insert link: a named dialog with labelled fields; Esc closes it and the focus is back on its toolbar button.
      const insertLink = toolbar.getByRole('button', { name: 'Insert link', exact: true })
      await insertLink.click()
      const dialog = page.getByRole('dialog', { name: 'Insert link' })
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('textbox', { name: 'Text to display' })).toBeVisible()
      await expect(dialog.getByRole('textbox', { name: 'Url' })).toBeVisible()
      await expect(dialog.getByRole('checkbox', { name: 'Open in a new window' })).toBeChecked()
      await expect(dialog.getByRole('button', { name: 'Insert', exact: true })).toBeVisible()
      await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible()
      await fitsViewport(page, dialog)
      const dialogStyles = await dialog.evaluate((element, tokens) => ({
        undefinedTokens: tokens.filter(token => getComputedStyle(element).getPropertyValue(token).trim() === ''),
        border: getComputedStyle(element).borderTopColor,
        background: getComputedStyle(element).backgroundColor,
        blackBorders: [...element.querySelectorAll('*')].filter(node => {
          const computed = getComputedStyle(node)
          return ['Top', 'Right', 'Bottom', 'Left'].some(side =>
            parseFloat(computed[`border${side}Width`]) > 0 && computed[`border${side}Style`] !== 'none' && computed[`border${side}Color`] === 'rgb(0, 0, 0)')
        }).map(node => node.tagName.toLowerCase())
      }), DIALOG_TOKENS)
      expect.soft(dialogStyles.undefinedTokens, 'tokens the insert dialogs CSS uses that resolve to nothing').toEqual([])
      expect(dialogStyles.blackBorders).toEqual([])
      expect(dialogStyles.background).not.toBe('rgba(0, 0, 0, 0)')
      await shot('-link-dialog')
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(insertLink).toBeFocused()
      // The route is still there (Esc closed the dialog, not the panel/modal that hosts the editor).
      await expect(toolbar).toBeVisible()

      // Edit as HTML and back: the formatting tools go dark in code view and the content survives the round trip.
      const codeToggle = toolbar.getByRole('button', { name: 'Edit as HTML', exact: true })
      await codeToggle.click()
      await expect(codeToggle).toHaveAttribute('aria-pressed', 'true')
      await expect(bold).toBeDisabled()
      const code = page.getByRole('textbox', { name: route.label, exact: true }).filter({ visible: true })
      await expect(code).toHaveValue(/<strong>[^<]*Rich editor evidence<\/strong>/)
      await shot('-html')
      await codeToggle.click()
      await expect(codeToggle).toHaveAttribute('aria-pressed', 'false')
      await expect(bold).toBeEnabled()
      await expect(textbox.locator('strong')).toContainText('Rich editor evidence')

      await noPageOverflow(page)

      // Network: every write was answered by the fixture handler; every request stayed on the synthetic origin.
      testInfo.annotations.push(
        { type: 'api-writes', description: JSON.stringify(log.apiWrites) },
        { type: 'unknown-reads', description: JSON.stringify(log.unknownReads) },
        { type: 'hosts-attempted', description: [...hosts].join(',') },
        { type: 'external-aborted', description: JSON.stringify(log.blockedExternal) }
      )
      expect(log.apiWrites.every(label => label.includes(`${APP_ORIGIN}/fixture-api/`)), 'a write left the fixture API').toBe(true)
      expect([...respondedHosts].filter(host => host !== '127.0.0.1:5187'), 'a response came from outside the synthetic origin').toEqual([])
      expect(log.unknownLocalReads).toEqual([])
      expect(pageErrors).toEqual([])
    })
  }
}
