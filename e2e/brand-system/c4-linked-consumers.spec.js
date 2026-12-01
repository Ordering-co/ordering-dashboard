import { test, expect, fixtureUrl } from './fixtures'
// Copy decision 4 (user, 2026-10-06): shared labels in sentence case; only the names this spec looks up changed.

const campaignState = page => page.getByTestId('c4-campaign-events').evaluate(element => JSON.parse(element.textContent))

test('real CampaignSignUpOption preserves single withTime payloads and prop resync', async ({ page }) => {
  await page.goto(fixtureUrl('surface=c4-linked-consumers&consumer=campaign&condition=single&mode=light&fixtureUserLevel=0'))
  await expect(page.getByRole('heading', { name: 'Customer sign-up date', exact: true })).toBeVisible()
  await expect(page.getByText('Before', { exact: true })).toBeVisible()
  // P/DatePicker: a combobox named by its hidden label ("Date") and its visible day text (the project format, here YYYY-MM-DD).
  const trigger = page.getByRole('combobox', { name: 'Date 2024-06-15', exact: true })
  await trigger.click()
  const calendar = page.getByRole('dialog', { name: 'Select a date', exact: true })
  await expect(calendar).toBeVisible()
  // P/DatePicker closes itself on pick (no Done needed), same as the legacy calendar's single-click-and-close.
  await calendar.locator('button.odc-dr-day[data-day="2024-06-18"]').click()

  await expect.poll(async () => (await campaignState(page)).events).toEqual([
    { kind: 'single', args: ['2024-06-18 00:00:00'] }
  ])
  expect((await campaignState(page)).ruleFormState.changes).toEqual({
    type: 'signup_date',
    date_condition: '<',
    date: '2024-06-18 00:00:00',
    max_date: null
  })

  await page.getByRole('button', { name: 'Resync campaign date props', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Date 2024-07-20', exact: true })).toBeVisible()
  await expect.poll(async () => (await campaignState(page)).ruleFormState.changes).toEqual({
    type: 'signup_date',
    date_condition: '<',
    date: '2024-07-20T12:00:00',
    max_date: null
  })
  expect((await campaignState(page)).events).toEqual([{ kind: 'single', args: ['2024-06-18 00:00:00'] }])
})

test('real CampaignSignUpOption preserves range payload arity and prop resync', async ({ page }) => {
  await page.goto(fixtureUrl('surface=c4-linked-consumers&consumer=campaign&condition=range&mode=dark&fixtureUserLevel=0'))
  await expect(page.getByText('Date range', { exact: true })).toBeVisible()
  const trigger = page.getByRole('button', { name: '2024-06-10 – 2024-06-12', exact: true })
  await trigger.click()
  const calendar = page.getByRole('dialog', { name: 'Select Date Range', exact: true })
  await expect(calendar).toBeVisible()
  const day18 = calendar.locator('button.odc-dr-day[data-day="2024-06-18"]')
  // one pick reports a one-day range at once, as the legacy calendar's first click did
  await day18.click()

  await expect.poll(async () => (await campaignState(page)).events).toEqual([
    { kind: 'range', args: ['2024-06-18', '2024-06-18'] }
  ])
  expect((await campaignState(page)).ruleFormState.changes).toEqual({
    type: 'signup_date',
    date_condition: '><',
    date: '2024-06-18 00:00:00',
    max_date: '2024-06-18 00:00:00'
  })

  // the range is already applied: Escape just leaves the popover so its backdrop does not cover the resync control
  await page.keyboard.press('Escape')
  await expect(calendar).toBeHidden()
  await page.getByRole('button', { name: 'Resync campaign date props', exact: true }).click()
  await expect(page.getByRole('button', { name: '2024-07-21 – 2024-07-23', exact: true })).toBeVisible()
  await expect.poll(async () => (await campaignState(page)).ruleFormState.changes).toEqual({
    type: 'signup_date',
    date_condition: '><',
    date: '2024-07-21T12:00:00',
    max_date: '2024-07-23T12:00:00'
  })
  expect((await campaignState(page)).events).toEqual([{ kind: 'range', args: ['2024-06-18', '2024-06-18'] }])
})
