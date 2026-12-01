import { expect, test } from './fixtures'

// browser evidence for Connect/InfoHelpBox (Product Dialog/Button) and the importer rows whose tiles read --od-x-importer-*.
// The fixture mounts the real components; every external URL (YouTube frame, mp4) is answered here, so nothing leaves the harness.
const url = (box) => `/scripts/brand-system/harness/connect-info-help-box.html?case=${box}`
const WIDTHS = [1440, 390]
const BRAND_TILES = { doordash: 'rgb(255, 48, 8)', ubereats: 'rgb(6, 193, 103)', gloriafood: 'rgb(241, 90, 36)', ordering: null }

test.beforeEach(async ({ page }) => {
  page.consoleErrors = []
  page.on('console', message => { if (message.type() === 'error') page.consoleErrors.push(message.text()) })
  page.on('response', r => { if (r.status() >= 400) page.consoleErrors.push(r.status() + ' ' + r.url()) })
  page.on('pageerror', error => page.consoleErrors.push(error.message))
  await page.route('https://www.youtube.com/**', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>video</title><p>video</p>' }))
  await page.route('**/help-video.mp4', route => route.fulfill({ contentType: 'video/mp4', body: '' }))
  await page.addInitScript(() => {
    window.__opened = []
    window.open = (...args) => { window.__opened.push(args); return null }
    window.__plays = 0
    HTMLMediaElement.prototype.play = function () { window.__plays += 1; return Promise.resolve() }
  })
})
test.afterEach(async ({ page }) => { expect(page.consoleErrors, 'console errors').toEqual([]) })

const overflow = (page) => page.evaluate(() => {
  const dialog = document.querySelector('[role="dialog"]')
  return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, dialog: dialog ? dialog.scrollWidth - dialog.clientWidth : null }
})
const open = async (page, width, box) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(url(box))
  const dialog = page.getByRole('dialog', { name: 'Importers' })
  await expect(dialog).toBeVisible()
  return dialog
}

for (const width of WIDTHS) {
  test.describe(`${width}px`, () => {
    for (const box of ['youtube', 'mp4', 'plain']) {
      test(`${box}: cards and dialog render inside the viewport with token styles`, async ({ page }, testInfo) => {
        const dialog = await open(page, width, box)
        // importer cards: four rows, each logo tile resolves to a real colour (the three third-party ones to their token value)
        const tiles = await page.locator('.isp-logo').evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor))
        expect(tiles).toHaveLength(Object.keys(BRAND_TILES).length)
        Object.values(BRAND_TILES).forEach((expected, index) => {
          expect(tiles[index]).not.toBe('')
          expect(tiles[index]).not.toBe('rgba(0, 0, 0, 0)')
          if (expected) expect(tiles[index]).toBe(expected)
        })
        // the dialog takes its font and spacing from the tokens: compare with probes that resolve the same var()
        const probe = await page.evaluate(() => {
          const read = (css) => { const node = document.createElement('div'); node.style.cssText = css; document.body.append(node); const value = getComputedStyle(node); const out = { family: value.fontFamily, pad: value.paddingInlineStart, size: value.fontSize }; node.remove(); return out }
          const family = read('font-family: var(--od-font-sans)').family
          const pad = read('padding-inline-start: var(--od-space-5)').pad
          const size = read('font-size: var(--od-x-type-section-size)').size
          const dialog = document.querySelector('[role="dialog"]')
          const title = dialog.querySelector('.odc-overlay-title')
          const body = dialog.querySelector('.odc-overlay-body')
          return { family, pad, size, got: { family: getComputedStyle(dialog).fontFamily, pad: getComputedStyle(body).paddingInlineStart, size: getComputedStyle(title).fontSize } }
        })
        expect(probe.family).not.toBe('')
        expect(probe.pad).not.toBe('0px')
        expect(probe.got).toEqual({ family: probe.family, pad: probe.pad, size: probe.size })
        // no horizontal overflow of the page or the dialog
        const gap = await overflow(page)
        expect(gap.page).toBeLessThanOrEqual(0)
        expect(gap.dialog).toBeLessThanOrEqual(0)
        if (box === 'youtube') {
          const frame = dialog.locator('iframe.odc-ihb-frame')
          await expect(frame).toHaveAttribute('src', 'https://www.youtube.com/embed/abc123?autoplay=1&mute=1')
          expect((await frame.boundingBox()).width).toBeLessThanOrEqual((await dialog.boundingBox()).width)
          await page.screenshot({ path: testInfo.outputPath(`connect-info-help-box-${width}.png`) })
        }
        if (box === 'mp4') await expect(dialog.getByRole('button', { name: 'Play video' })).toBeVisible()
        if (box === 'plain') {
          await expect(dialog.locator('iframe, video')).toHaveCount(0)
          await expect(dialog.getByRole('button', { name: 'More info' })).toBeVisible()
          await expect(dialog.getByRole('button', { name: 'Tech support' })).toBeVisible()
        }
      })
    }

    test('Escape and the close button report { open: false, data: null }', async ({ page }) => {
      const dialog = await open(page, width, 'plain')
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      expect(await page.evaluate(() => window.__ihbClosed)).toEqual([{ open: false, data: null }])
      await page.reload()
      await page.getByRole('dialog', { name: 'Importers' }).getByRole('button', { name: 'Close' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      expect(await page.evaluate(() => window.__ihbClosed)).toEqual([{ open: false, data: null }])
    })

    test('More info and Tech support open their url in a new tab without opener', async ({ page }) => {
      const dialog = await open(page, width, 'plain')
      await dialog.getByRole('button', { name: 'More info' }).click()
      await dialog.getByRole('button', { name: 'Tech support' }).click()
      expect(await page.evaluate(() => window.__opened)).toEqual([
        ['https://docs.example.test/importers', '_blank', 'noopener,noreferrer'],
        ['https://support.example.test/importers', '_blank', 'noopener,noreferrer']
      ])
    })

    test('play of a mp4 calls video.play()', async ({ page }) => {
      const dialog = await open(page, width, 'mp4')
      await dialog.getByRole('button', { name: 'Play video' }).click()
      expect(await page.evaluate(() => window.__plays)).toBe(1)
    })
  })
}
