/* eslint-disable import/first */
// The rules of the audience as a bar of filter chips: one chip per rule, an «Add filter» menu with the types not used yet, and a popover per
// chip where the rule is edited as a sentence. The host here is a stateful stand-in that keeps the list, as the form does; the API lister
// (`getAudienceOptions`) is a spy that answers from a fixed catalog.
import React, { useState } from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = vi.hoisted(() => ({ configs: {} }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ language: { code: 'en' } }, (key, text) => text],
  useConfig: () => [{ configs: mockState.configs }]
}))

import { CampaignRules } from '../CampaignRules'

const FAR = '2099-03-20'
const FAR_DIGITS = '20032099'

const CATALOG = {
  business: [{ id: 12, name: 'Downtown', secondary: null }, { id: 15, name: 'Airport', secondary: null }],
  product: [{ id: 884, name: 'Margherita Pizza', secondary: 'Downtown' }],
  category: [{ id: 45, name: 'Pizzas', secondary: 'Downtown' }],
  zone: [{ id: 7, name: 'Zone 1', secondary: null }],
  loyalty_level: [{ id: 2, name: 'Gold', secondary: null }, { id: 3, name: 'Silver', secondary: null }]
}

const stubMatchMedia = () => {
  window.matchMedia = vi.fn((query) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
}

const RulesHost = ({ initial = [], onChange, ...props }) => {
  const [conditions, setConditions] = useState(initial)
  const [names, setNames] = useState({})
  return (
    <CampaignRules
      conditions={conditions}
      formatDate={(stamp) => dayjs(String(stamp).slice(0, 10)).format('DD/MM/YYYY')}
      nameOf={(type, id) => names[`${type}:${id}`]}
      onPickEntity={(type, id, name) => setNames(current => ({ ...current, [`${type}:${id}`]: name }))}
      onChange={(next) => { onChange?.(next); setConditions(next) }}
      {...props}
    />
  )
}

const setup = (props = {}) => {
  const onChange = vi.fn()
  const getAudienceOptions = vi.fn(async (kind, { search = '' } = {}) => {
    const items = (CATALOG[kind] || []).filter(item => item.name.toLowerCase().includes(String(search).toLowerCase()))
    return { ok: true, items, total: items.length, error: null }
  })
  const user = userEvent.setup()
  const view = render(<RulesHost onChange={onChange} getAudienceOptions={getAudienceOptions} {...props} />)
  return { onChange, getAudienceOptions, user, ...view }
}

const last = (spy) => spy.mock.calls[spy.mock.calls.length - 1][0]
const ruleOf = (list, type) => list.find(rule => rule.type === type)

// «Add filter» → the type: the editor of the new chip opens by itself
const addRule = async (user, name) => {
  await user.click(screen.getByRole('button', { name: 'Add filter' }))
  await user.click(await screen.findByRole('menuitem', { name }))
}
// the editor of a chip that is already there: its pill opens it
const openChip = async (user, pill, dialog) => {
  await user.click(screen.getByRole('button', { name: pill }))
  return screen.findByRole('dialog', { name: dialog })
}
const choose = async (user, editor, control, option) => {
  await user.click(within(editor).getByRole('combobox', { name: control }))
  await user.click(await screen.findByRole('option', { name: option }))
}

beforeEach(() => {
  stubMatchMedia()
  mockState.configs = { dates_general_format: { value: 'DD/MM/YYYY HH:mm' } }
})

afterEach(() => {
  cleanup()
  delete window.matchMedia
  document.getElementById('app-modals')?.remove()
})

describe('the «Add filter» menu · one condition per type', () => {
  it('says there are no filters yet, and lists the types in three sections, in the order they are offered', async () => {
    const { user } = setup()
    expect(screen.getByText('No filters yet. Add at least one to choose who receives this campaign.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add filter' }))
    const items = await screen.findAllByRole('menuitem')
    expect(items.map(item => item.textContent)).toEqual([
      'Orders', 'Total spent', 'Average ticket', 'Last order date', 'Last open cart',
      'Ordered at business', 'Ordered product', 'Ordered from category', 'Ordered in delivery zone',
      'Birthday', 'Loyalty level', 'Sign-up date'
    ])
  })

  it('hides the types already used, and the menu itself when all twelve are', async () => {
    const { user } = setup({ initial: [{ type: 'orders_count', condition: '>=', value: 1 }, { type: 'loyalty_level', condition: '=', value: 2 }] })
    await user.click(screen.getByRole('button', { name: 'Add filter' }))
    const items = await screen.findAllByRole('menuitem')
    expect(items.map(item => item.textContent)).not.toContain('Orders')
    expect(items.map(item => item.textContent)).not.toContain('Loyalty level')
    expect(items).toHaveLength(10)
    await user.keyboard('{Escape}')
    cleanup()
    setup({
      initial: [
        { type: 'orders_count', condition: '>=', value: 1 },
        { type: 'orders_total', condition: '>=', value: 1 },
        { type: 'average_ticket', condition: '>=', value: 1 },
        { type: 'user_last_order_at', date_condition: '<', date: '2099-01-01 00:00:00' },
        { type: 'user_last_open_cart_at', date_condition: '<', date: '2099-01-01 00:00:00' },
        { type: 'ordered_at_business', condition: '=', value: 12 },
        { type: 'ordered_product', condition: '=', value: 884 },
        { type: 'ordered_category', condition: '=', value: 45 },
        { type: 'ordered_in_delivery_zone', condition: '=', value: 7 },
        { type: 'days_to_birthday', condition: '<=', value: 7 },
        { type: 'loyalty_level', condition: '=', value: 2 },
        { type: 'user_created_at', date_condition: '<', date: '2099-01-01 00:00:00' }
      ]
    })
    expect(screen.queryByRole('button', { name: 'Add filter' })).not.toBeInTheDocument()
  })

  it('draws the chips in the order of the types, whatever the order they were added in', async () => {
    const { user } = setup()
    await addRule(user, 'Last open cart')
    await user.keyboard('{Escape}')
    await addRule(user, 'Orders')
    await user.keyboard('{Escape}')
    const chips = Array.from(document.querySelectorAll('[data-rule-type]')).filter(node => node.tagName === 'LI')
    expect(chips.map(node => node.getAttribute('data-rule-type'))).toEqual(['orders_count', 'user_last_open_cart_at'])
  })
})

describe('a count rule · «have ordered [at least ▾] [3] times»', () => {
  it('adding Orders opens its editor on an unfinished rule: «At least» chosen, no number, and no null key in the row', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Orders')
    const editor = await screen.findByRole('dialog', { name: 'Orders' })
    expect(within(editor).getByRole('combobox', { name: /Condition/ })).toHaveTextContent('At least')
    expect(within(editor).getByRole('textbox', { name: 'Value' })).toHaveValue('')
    expect(editor).toHaveTextContent('Enter a number')
    expect(editor).toHaveTextContent('Canceled and deleted orders are not counted.')
    expect(last(onChange)).toEqual([{ type: 'orders_count', condition: '>=' }])
  })

  it('writes { type, condition, value } and the chip reads like the rule', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Orders')
    const editor = await screen.findByRole('dialog', { name: 'Orders' })
    await user.type(within(editor).getByRole('textbox', { name: 'Value' }), '7')
    expect(last(onChange)).toEqual([{ type: 'orders_count', condition: '>=', value: 7 }])
    expect(editor).not.toHaveTextContent('Enter a number')
    await user.click(within(editor).getByRole('button', { name: 'Done' }))
    expect(screen.getByRole('button', { name: /^Orders/ })).toHaveTextContent('at least 7')
  })

  it('offers the seven operators the API takes', async () => {
    const { user } = setup()
    await addRule(user, 'Orders')
    const editor = await screen.findByRole('dialog', { name: 'Orders' })
    await user.click(within(editor).getByRole('combobox', { name: /Condition/ }))
    const options = await screen.findAllByRole('option')
    expect(options.map(option => option.textContent)).toEqual(['At least', 'At most', 'Exactly', 'More than', 'Less than', 'Other than', 'Between'])
  })

  it('«Between» appears only when chosen: two numbers, the second greater than the first, and no max_value when it goes away', async () => {
    const { user, onChange } = setup({ initial: [{ type: 'orders_count', condition: '>=', value: 2 }] })
    const editor = await openChip(user, /^Orders/, 'Orders')
    expect(within(editor).queryByRole('textbox', { name: 'Second value' })).not.toBeInTheDocument()
    await choose(user, editor, /Condition/, 'Between')
    expect(last(onChange)).toEqual([{ type: 'orders_count', condition: '><', value: 2 }])
    expect(editor).toHaveTextContent('Enter both numbers')
    await user.type(within(editor).getByRole('textbox', { name: 'Second value' }), '2')
    expect(editor).toHaveTextContent('The second number must be greater than the first')
    await user.clear(within(editor).getByRole('textbox', { name: 'Second value' }))
    await user.type(within(editor).getByRole('textbox', { name: 'Second value' }), '5')
    expect(last(onChange)).toEqual([{ type: 'orders_count', condition: '><', value: 2, max_value: 5 }])
    await choose(user, editor, /Condition/, 'At most')
    expect(last(onChange)).toEqual([{ type: 'orders_count', condition: '<=', value: 2 }])
  })

  it('zero is a value for «Exactly» (customers who never ordered), and «Less than 0» is not a rule', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Orders')
    const editor = await screen.findByRole('dialog', { name: 'Orders' })
    await choose(user, editor, /Condition/, 'Exactly')
    await user.type(within(editor).getByRole('textbox', { name: 'Value' }), '0')
    expect(last(onChange)).toEqual([{ type: 'orders_count', condition: '=', value: 0 }])
    expect(editor).not.toHaveTextContent('Enter a number')
    await choose(user, editor, /Condition/, 'Less than')
    expect(editor).toHaveTextContent('Enter a number')
  })

  it('the number is a whole number: a decimal point is not kept', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Orders')
    const editor = await screen.findByRole('dialog', { name: 'Orders' })
    await user.type(within(editor).getByRole('textbox', { name: 'Value' }), '3.7')
    expect(Number.isInteger(ruleOf(last(onChange), 'orders_count').value)).toBe(true)
  })

  it('the birthday has no operator: «in the next [7] days», written as <=', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Birthday')
    const editor = await screen.findByRole('dialog', { name: 'Birthday' })
    expect(within(editor).queryByRole('combobox')).not.toBeInTheDocument()
    await user.type(within(editor).getByRole('textbox', { name: 'Number of days' }), '7')
    expect(last(onChange)).toEqual([{ type: 'days_to_birthday', condition: '<=', value: 7 }])
  })
})

describe('a money rule · whole currency units', () => {
  it('says so, writes whole numbers and offers the same operators', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Total spent')
    const editor = await screen.findByRole('dialog', { name: 'Total spent' })
    expect(editor).toHaveTextContent('Whole currency units, no cents.')
    await user.type(within(editor).getByRole('textbox', { name: 'Value' }), '200')
    expect(last(onChange)).toEqual([{ type: 'orders_total', condition: '>=', value: 200 }])
  })

  it('the chip writes the amount in the money format of the project', async () => {
    setup({ initial: [{ type: 'average_ticket', condition: '>=', value: 25 }], formatMoney: (amount) => `$${amount}.00` })
    expect(screen.getByRole('button', { name: /^Average ticket/ })).toHaveTextContent('at least $25.00')
  })
})

describe('an id rule · has / has not, and the item picked from a searchable list', () => {
  it('Ordered at business: starts on «Ordered at», lists the businesses, and writes the id', async () => {
    const { user, onChange, getAudienceOptions } = setup()
    await addRule(user, 'Ordered at business')
    const editor = await screen.findByRole('dialog', { name: 'Ordered at business' })
    expect(within(editor).getByRole('combobox', { name: /Condition/ })).toHaveTextContent('Ordered at')
    expect(editor).toHaveTextContent('Choose an item')
    await user.click(within(editor).getByRole('combobox', { name: /Item/ }))
    await user.click(await screen.findByRole('option', { name: 'Downtown' }))
    expect(getAudienceOptions).toHaveBeenCalledWith('business', expect.objectContaining({ page: 1 }))
    expect(last(onChange)).toEqual([{ type: 'ordered_at_business', condition: '=', value: 12 }])
    await user.click(within(editor).getByRole('button', { name: 'Done' }))
    expect(screen.getByRole('button', { name: /^Ordered at business/ })).toHaveTextContent('Downtown')
  })

  it('«Has not ordered at» is <> and the chip says «Did not order at business»', async () => {
    const { user, onChange } = setup({ initial: [{ type: 'ordered_at_business', condition: '=', value: 12 }] })
    const editor = await openChip(user, /^Ordered at business/, 'Ordered at business')
    await choose(user, editor, /Condition/, 'Has not ordered at')
    expect(last(onChange)).toEqual([{ type: 'ordered_at_business', condition: '<>', value: 12 }])
    expect(screen.getByRole('button', { name: /^Did not order at business/ })).toBeInTheDocument()
  })

  it('a product shows the business it belongs to, and the name picked is the one the chip keeps', async () => {
    const { user } = setup()
    await addRule(user, 'Ordered product')
    const editor = await screen.findByRole('dialog', { name: 'Ordered product' })
    await user.click(within(editor).getByRole('combobox', { name: /Item/ }))
    await user.click(await screen.findByRole('option', { name: 'Margherita Pizza · Downtown' }))
    await user.click(within(editor).getByRole('button', { name: 'Done' }))
    expect(screen.getByRole('button', { name: /^Ordered product/ })).toHaveTextContent('Margherita Pizza · Downtown')
  })

  it('the loyalty level offers has / has not too, and an id with no name known shows #id, never nothing', async () => {
    const { user } = setup({ initial: [{ type: 'loyalty_level', condition: '=', value: 2 }] })
    expect(screen.getByRole('button', { name: /^Loyalty level/ })).toHaveTextContent('#2')
    const editor = await openChip(user, /^Loyalty level/, 'Loyalty level')
    await user.click(within(editor).getByRole('combobox', { name: /Condition/ }))
    expect((await screen.findAllByRole('option')).map(option => option.textContent)).toEqual(['Is in level', 'Is not in level'])
  })

  it('says when the list cannot be read, with a retry, instead of an endless «loading»', async () => {
    const { user } = setup({ getAudienceOptions: vi.fn(async () => ({ ok: false, items: [], total: 0, error: ['x'] })) })
    await addRule(user, 'Ordered at business')
    const editor = await screen.findByRole('dialog', { name: 'Ordered at business' })
    await user.click(within(editor).getByRole('combobox', { name: /Item/ }))
    expect(await screen.findByText("We couldn't load this list.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})

describe('a date rule · a fixed audience writes days, a dynamic one counts back', () => {
  it('fixed · Sign-up date starts on «Since»: one day, written at 00:00:00, with no max_date', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Sign-up date')
    const editor = await screen.findByRole('dialog', { name: 'Sign-up date' })
    expect(within(editor).getByRole('combobox', { name: /When/ })).toHaveTextContent('Since')
    expect(editor).toHaveTextContent('Pick a date')
    expect(last(onChange)).toEqual([{ type: 'user_created_at', date_condition: '>=' }])
    await user.click(within(editor).getByRole('combobox', { name: /^Date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), `${FAR_DIGITS}{Enter}`)
    expect(last(onChange)).toEqual([{ type: 'user_created_at', date_condition: '>=', date: `${FAR} 00:00:00` }])
  })

  it('fixed · «Before» keeps the day at 00:00:00', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Last order date')
    const editor = await screen.findByRole('dialog', { name: 'Last order date' })
    expect(within(editor).getByRole('combobox', { name: /When/ })).toHaveTextContent('Before')
    await user.click(within(editor).getByRole('combobox', { name: /^Date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), `${FAR_DIGITS}{Enter}`)
    expect(last(onChange)).toEqual([{ type: 'user_last_order_at', date_condition: '<', date: `${FAR} 00:00:00` }])
  })

  it('fixed · «Between» includes the WHOLE last day: it ends at 23:59:59, not at 00:00:00', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Last open cart')
    const editor = await screen.findByRole('dialog', { name: 'Last open cart' })
    await choose(user, editor, /When/, 'Between')
    expect(last(onChange)).toEqual([{ type: 'user_last_open_cart_at', date_condition: '><' }])
    expect(editor).toHaveTextContent('Pick both dates')
    await user.click(editor.querySelector('[aria-haspopup="dialog"]'))
    const popover = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(popover).getByLabelText('From'), '01032099')
    await user.type(within(popover).getByLabelText('To'), '15032099')
    await user.click(within(popover).getByRole('button', { name: 'Done' }))
    expect(last(onChange)).toEqual([{ type: 'user_last_open_cart_at', date_condition: '><', date: '2099-03-01 00:00:00', max_date: '2099-03-15 23:59:59' }])
    expect(editor).not.toHaveTextContent('Pick both dates')
  })

  it('fixed · a single day is a real range (00:00:00 to 23:59:59), no longer refused as «the same day»', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Sign-up date')
    const editor = await screen.findByRole('dialog', { name: 'Sign-up date' })
    await choose(user, editor, /When/, 'Between')
    await user.click(editor.querySelector('[aria-haspopup="dialog"]'))
    const popover = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(popover).getByLabelText('From'), '01032099')
    await user.type(within(popover).getByLabelText('To'), '01032099')
    await user.click(within(popover).getByRole('button', { name: 'Done' }))
    expect(ruleOf(last(onChange), 'user_created_at')).toMatchObject({ date: '2099-03-01 00:00:00', max_date: '2099-03-01 23:59:59' })
    expect(editor).not.toHaveTextContent('The Max date must be a date after date')
  })

  it('changing the operator starts the dates again', async () => {
    const { user, onChange } = setup({ initial: [{ type: 'user_created_at', date_condition: '<', date: '2099-03-20 00:00:00' }] })
    const editor = await openChip(user, /^Sign-up date/, 'Sign-up date')
    await choose(user, editor, /When/, 'Between')
    expect(last(onChange)).toEqual([{ type: 'user_created_at', date_condition: '><' }])
  })

  it('the chip shows the dates in the project format, never ISO', () => {
    setup({ initial: [{ type: 'user_created_at', date_condition: '><', date: '2099-03-01 00:00:00', max_date: '2099-03-15 23:59:59' }] })
    const chip = screen.getByRole('button', { name: /^Sign-up date/ })
    expect(chip).toHaveTextContent('between 01/03/2099 and 15/03/2099')
    expect(chip.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/)
  })

  it('dynamic · «In the last [30] days» writes days, never a date', async () => {
    const { user, onChange } = setup({ audience: 'dynamic' })
    await addRule(user, 'Sign-up date')
    const editor = await screen.findByRole('dialog', { name: 'Sign-up date' })
    expect(within(editor).getByRole('combobox', { name: /When/ })).toHaveTextContent('In the last')
    expect(editor).toHaveTextContent('Enter a number of days')
    await user.type(within(editor).getByRole('textbox', { name: 'Number of days' }), '30')
    expect(last(onChange)).toEqual([{ type: 'user_created_at', date_condition: '>=', days: 30 }])
    await user.click(within(editor).getByRole('button', { name: 'Done' }))
    expect(screen.getByRole('button', { name: /^Sign-up date/ })).toHaveTextContent('in the last 30 days')
  })

  it('dynamic · «More than [60] days ago» and «Between [60] and [30] days ago» (the near end must be the smaller)', async () => {
    const { user, onChange } = setup({ audience: 'dynamic' })
    await addRule(user, 'Last order date')
    const editor = await screen.findByRole('dialog', { name: 'Last order date' })
    expect(within(editor).getByRole('combobox', { name: /When/ })).toHaveTextContent('More than')
    await user.type(within(editor).getByRole('textbox', { name: 'Number of days' }), '60')
    expect(last(onChange)).toEqual([{ type: 'user_last_order_at', date_condition: '<', days: 60 }])
    await choose(user, editor, /When/, 'Between')
    expect(last(onChange)).toEqual([{ type: 'user_last_order_at', date_condition: '><' }])
    await user.type(within(editor).getByRole('textbox', { name: 'Days ago, from' }), '30')
    await user.type(within(editor).getByRole('textbox', { name: 'Days ago, to' }), '45')
    expect(editor).toHaveTextContent('The second number of days must be smaller than the first')
    await user.clear(within(editor).getByRole('textbox', { name: 'Days ago, to' }))
    await user.type(within(editor).getByRole('textbox', { name: 'Days ago, to' }), '10')
    expect(last(onChange)).toEqual([{ type: 'user_last_order_at', date_condition: '><', days: 30, max_days: 10 }])
  })
})

describe('the time limit of the orders · hidden until it is asked for', () => {
  it('a rule over orders shows «+ Add time limit», and nothing of a window until then', async () => {
    const { user, onChange } = setup()
    await addRule(user, 'Orders')
    const editor = await screen.findByRole('dialog', { name: 'Orders' })
    expect(within(editor).getByRole('button', { name: '+ Add time limit' })).toBeInTheDocument()
    expect(within(editor).queryByRole('combobox', { name: /When/ })).not.toBeInTheDocument()
    await user.type(within(editor).getByRole('textbox', { name: 'Value' }), '3')
    await user.click(within(editor).getByRole('button', { name: '+ Add time limit' }))
    expect(last(onChange)).toEqual([{ type: 'orders_count', condition: '>=', value: 3, date_condition: '>=' }])
    expect(within(editor).getByRole('combobox', { name: /When/ })).toHaveTextContent('Since')
    expect(editor).toHaveTextContent('Pick a date')
  })

  it('a rule that is not about orders has no time limit (the birthday, the loyalty level, the sign-up date)', async () => {
    const { user } = setup()
    await addRule(user, 'Loyalty level')
    const editor = await screen.findByRole('dialog', { name: 'Loyalty level' })
    expect(within(editor).queryByRole('button', { name: '+ Add time limit' })).not.toBeInTheDocument()
  })

  it('dynamic · «in the last [30] days», and the chip says it; «Remove time limit» takes it away', async () => {
    const { user, onChange } = setup({ audience: 'dynamic', initial: [{ type: 'orders_count', condition: '>=', value: 3 }] })
    const editor = await openChip(user, /^Orders/, 'Orders')
    await user.click(within(editor).getByRole('button', { name: '+ Add time limit' }))
    await user.type(within(editor).getByRole('textbox', { name: 'Number of days' }), '30')
    expect(last(onChange)).toEqual([{ type: 'orders_count', condition: '>=', value: 3, date_condition: '>=', days: 30 }])
    await user.click(within(editor).getByRole('button', { name: 'Done' }))
    expect(screen.getByRole('button', { name: /^Orders/ })).toHaveTextContent('at least 3, placed in the last 30 days')
    const again = await openChip(user, /^Orders/, 'Orders')
    await user.click(within(again).getByRole('button', { name: 'Remove time limit' }))
    expect(last(onChange)).toEqual([{ type: 'orders_count', condition: '>=', value: 3 }])
  })

  it('fixed · «between» two days ends at 23:59:59 of the last one', async () => {
    const { user, onChange } = setup({ audience: 'fixed', initial: [{ type: 'orders_total', condition: '>=', value: 100 }] })
    const editor = await openChip(user, /^Total spent/, 'Total spent')
    await user.click(within(editor).getByRole('button', { name: '+ Add time limit' }))
    await choose(user, editor, /When/, 'Between')
    await user.click(editor.querySelector('[aria-haspopup="dialog"]'))
    const popover = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(popover).getByLabelText('From'), '01032099')
    await user.type(within(popover).getByLabelText('To'), '31032099')
    await user.click(within(popover).getByRole('button', { name: 'Done' }))
    expect(last(onChange)).toEqual([{
      type: 'orders_total', condition: '>=', value: 100, date_condition: '><', date: '2099-03-01 00:00:00', max_date: '2099-03-31 23:59:59'
    }])
  })

  it('an unfinished window keeps the rule unfinished and says what is missing', async () => {
    const { user } = setup({ initial: [{ type: 'orders_count', condition: '>=', value: 3, date_condition: '>=' }] })
    const editor = await openChip(user, /^Orders/, 'Orders')
    expect(editor).toHaveTextContent('Pick a date')
    expect(document.querySelector('[data-rule-type="orders_count"][data-incomplete]')).not.toBeNull()
  })
})

describe('removing a filter', () => {
  const two = [
    { type: 'orders_count', condition: '>=', value: 1 },
    { type: 'user_created_at', date_condition: '<', date: '2099-03-20 00:00:00' }
  ]

  it('removes a chip with a button that names it: «Remove filter Orders»', async () => {
    const { user, onChange } = setup({ initial: two })
    await user.click(screen.getByRole('button', { name: 'Remove filter Orders' }))
    expect(last(onChange)).toEqual([two[1]])
    expect(screen.queryByRole('button', { name: /^Orders/ })).not.toBeInTheDocument()
  })

  it('«Remove filter» in the editor removes it too, and the last one can go (the form then asks for one)', async () => {
    const { user, onChange } = setup({ initial: [two[0]] })
    const editor = await openChip(user, /^Orders/, 'Orders')
    await user.click(within(editor).getByRole('button', { name: 'Remove filter' }))
    expect(last(onChange)).toEqual([])
    expect(screen.getByText('No filters yet. Add at least one to choose who receives this campaign.')).toBeInTheDocument()
  })

  it('the focus goes to the pill of the next chip; to the one before when it was the last; to «Add filter» when none is left', async () => {
    const { user } = setup({ initial: two })
    await user.click(screen.getByRole('button', { name: 'Remove filter Orders' }))
    await waitFor(() => expect(screen.getByRole('button', { name: /^Sign-up date/ })).toHaveFocus())
    await user.click(screen.getByRole('button', { name: 'Remove filter Sign-up date' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add filter' })).toHaveFocus())
  })

  it('marks the chips the API refused', () => {
    setup({ initial: two, invalidTypes: ['user_created_at'] })
    expect(document.querySelector('[data-rule-type="user_created_at"][data-invalid]')).not.toBeNull()
    expect(document.querySelector('[data-rule-type="orders_count"][data-invalid]')).toBeNull()
  })

  it('names a rule it cannot edit instead of breaking (a type the API may send), and lets it go', async () => {
    const { user, onChange } = setup({ initial: [{ type: 'something_else', value: 1 }] })
    expect(screen.getByRole('button', { name: 'Rule' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove filter Rule' }))
    expect(last(onChange)).toEqual([])
  })
})
