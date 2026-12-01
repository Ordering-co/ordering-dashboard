import { test, expect, fixtureUrl } from './fixtures'

test('isolated fixture renders actual boot and unrelated page with no service access', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(fixtureUrl('density=full'))
  await expect(page.getByRole('status')).toHaveAttribute('aria-busy', 'true')
  // boot-chart no longer exists (the redesigned Home draws the same shape at every density);
  // boot-metrics is the equivalent always-there proof that the Home boot loader actually rendered.
  await expect(page.getByTestId('boot-metrics')).toBeVisible()
  await page.goto(fixtureUrl('surface=control'))
  await expect(page.getByRole('heading', { name: "This page isn't available", level: 1 })).toBeVisible()
  expect(errors).toEqual([])
})
