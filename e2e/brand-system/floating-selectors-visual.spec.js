import { writeFile } from 'node:fs/promises'
import { test, expect, fixtureUrl } from './fixtures'

const luminance = color => color.match(/[\d.]+/g).slice(0, 3).map(Number)
  .map(value => value / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)
const contrast = (first, second) => {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a)
  return (values[0] + 0.05) / (values[1] + 0.05)
}
const colors = locator => locator.evaluate(element => {
  let parent = element
  let background = 'rgb(255, 255, 255)'
  while (parent) {
    const value = getComputedStyle(parent).backgroundColor
    if (value !== 'transparent' && value !== 'rgba(0, 0, 0, 0)') { background = value; break }
    parent = parent.parentElement
  }
  return { text: getComputedStyle(element).color, background }
})

for (const mode of ['light', 'dark']) {
  test(`C4 picker internals retain readable text in ${mode}`, async ({ page }, testInfo) => {
    await page.goto(fixtureUrl(`surface=floating-selectors&mode=${mode}&fixtureUserLevel=0`))
    const color = page.getByTestId('color-picker-control')
    await color.getByRole('button', { name: 'Select color', exact: true }).click()
    const picker = color.locator('.sketch-picker')
    await expect(picker).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath(`color-${mode}.png`) })
    for (const field of await picker.locator('input:visible, label:visible').all()) {
      const value = await colors(field)
      expect.soft(contrast(value.text, value.background)).toBeGreaterThanOrEqual(4.5)
    }
    const white = picker.getByTitle(/^#ffffff$/i)
    const boundary = await white.evaluate(element => {
      const style = getComputedStyle(element)
      const raw = style.boxShadow.match(/rgba?\([^)]+\)/)?.[0]
      const value = raw?.match(/[\d.]+/g).map(Number)
      const base = style.backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number)
      const alpha = value?.[3] ?? 1
      return value ? `rgb(${value.slice(0, 3).map((channel, index) => channel * alpha + base[index] * (1 - alpha)).join(', ')})` : null
    })
    expect.soft(boundary).not.toBeNull()
    if (boundary) expect.soft(contrast(boundary, (await colors(picker)).background)).toBeGreaterThanOrEqual(3)
    await page.keyboard.press('Escape')
  })
}

for (const width of [320, 390]) {
  test.describe(`C4 picker internals at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true })
    test('color inputs and swatches have non-overlapping 44px targets', async ({ page }, testInfo) => {
      const viewportStates = []
      const captureViewport = async label => {
        viewportStates.push(await page.evaluate(currentLabel => {
          const bounds = selector => {
            const element = document.querySelector(selector)
            const rect = element?.getBoundingClientRect()
            const style = element && getComputedStyle(element)
            return rect && { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height, offsetLeft: element.offsetLeft, position: style.position, leftStyle: style.left, rightStyle: style.right, transform: style.transform }
          }
          return {
            label: currentLabel,
            scrollX: window.scrollX,
            scrollY: window.scrollY,
            innerWidth: window.innerWidth,
            clientWidth: document.documentElement.clientWidth,
            scrollWidth: document.documentElement.scrollWidth,
            visualViewport: window.visualViewport && {
              left: window.visualViewport.offsetLeft,
              top: window.visualViewport.offsetTop,
              width: window.visualViewport.width,
              height: window.visualViewport.height,
              scale: window.visualViewport.scale
            },
            fixture: bounds('[data-testid="floating-selectors"]'),
            main: bounds('main')
          }
        }, label))
      }
      await page.goto(fixtureUrl('surface=floating-selectors&mode=dark&rtl=true&fixtureUserLevel=0'))
      await captureViewport('loaded')
      const color = page.getByTestId('color-picker-control')
      await color.getByRole('button', { name: 'Select color', exact: true }).click()
      const picker = color.locator('.sketch-picker')
      await picker.scrollIntoViewIfNeeded()
      await captureViewport('color-scrolled-into-view')
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
      await page.screenshot({ path: testInfo.outputPath(`color-${width}.png`) })
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
      const swatches = picker.locator('[title][tabindex="0"]')
      expect(await swatches.count()).toBeGreaterThan(0)
      for (const target of [...await picker.locator('input:visible').all(), ...await swatches.all(), ...await picker.locator('.hue-horizontal').all()]) {
        const box = await target.boundingBox()
        expect.soft(box.width).toBeGreaterThanOrEqual(44)
        expect.soft(box.height).toBeGreaterThanOrEqual(44)
      }
      const swatchBoxes = await Promise.all([...await swatches.all(), ...await picker.locator('input:visible').all(), ...await picker.locator('.hue-horizontal').all()].map(target => target.boundingBox()))
      for (let first = 0; first < swatchBoxes.length; first++) {
        for (let second = first + 1; second < swatchBoxes.length; second++) {
          const a = swatchBoxes[first]; const b = swatchBoxes[second]
          expect.soft(a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 || a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5).toBe(true)
        }
      }
      await page.keyboard.press('Escape')
      await captureViewport('color-closed')
      await writeFile(testInfo.outputPath(`viewport-pan-${width}.json`), JSON.stringify(viewportStates, null, 2))
    })
  })
}
