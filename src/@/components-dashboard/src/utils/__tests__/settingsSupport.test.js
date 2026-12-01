import { describe, expect, it } from 'vitest'
import { buildAppliesIn, readSettingsDeclaration } from '../settingsSupport'

const schemaWith = (block) => ({ site: { $extensions: { 'co.ordering.settings': block }, title: { type: 'text' } } })

const validBlock = () => ({
  version: 1,
  settings: [
    { key: 'guest_checkout_enabled', support: 'full' },
    {
      key: 'order_types_allowed',
      support: 'partial',
      note_key: 'SETTING_SUPPORT_NOTE_WEB_SEAT_DELIVERY',
      note: 'Seat delivery is never offered, even if you allow it.'
    },
    { key: 'driver_tip_options', support: 'none', note: 'Tips are not offered.' }
  ]
})

describe('readSettingsDeclaration', () => {
  it('reads a valid version 1 block into a map by key', () => {
    const declaration = readSettingsDeclaration(schemaWith(validBlock()))
    expect(declaration).toBeInstanceOf(Map)
    expect(Array.from(declaration.keys())).toEqual(['guest_checkout_enabled', 'order_types_allowed', 'driver_tip_options'])
    expect(declaration.get('guest_checkout_enabled')).toEqual({ support: 'full', note: '', noteKey: '' })
    expect(declaration.get('order_types_allowed')).toEqual({
      support: 'partial',
      note: 'Seat delivery is never offered, even if you allow it.',
      noteKey: 'SETTING_SUPPORT_NOTE_WEB_SEAT_DELIVERY'
    })
    expect(declaration.get('driver_tip_options')).toEqual({ support: 'none', note: 'Tips are not offered.', noteKey: '' })
  })

  it.each([
    ['no schema', undefined],
    ['null', null],
    ['a string', 'schema'],
    ['no site group', { other: {} }],
    ['no $extensions', { site: {} }],
    ['another namespace only', { site: { $extensions: { 'co.other.thing': { version: 1, settings: [] } } } }],
    ['an unknown version', schemaWith({ version: 2, settings: [{ key: 'a', support: 'full' }] })],
    ['a missing version', schemaWith({ settings: [] })],
    ['settings that is not a list', schemaWith({ version: 1, settings: { a: 'full' } })],
    ['a block that is not an object', schemaWith('full')]
  ])('is null for %s', (_, schema) => {
    expect(readSettingsDeclaration(schema)).toBeNull()
  })

  it('skips invalid entries without throwing and keeps the valid ones', () => {
    const declaration = readSettingsDeclaration(schemaWith({
      version: 1,
      settings: [
        null,
        'guest_checkout_enabled',
        { key: 42, support: 'full' },
        { key: 'Bad Key', support: 'full' },
        { key: 'unknown_support', support: 'maybe' },
        { key: 'no_support' },
        { key: 'ok_setting', support: 'full' },
        { key: 'ok_setting', support: 'none', note: 'second one is ignored' }
      ]
    }))
    expect(Array.from(declaration.keys())).toEqual(['ok_setting'])
    expect(declaration.get('ok_setting').support).toBe('full')
  })

  it('keeps a block with no valid entry as an empty map: the product did declare, about nothing', () => {
    const declaration = readSettingsDeclaration(schemaWith({ version: 1, settings: [{ key: 7, support: 'full' }] }))
    expect(declaration).toBeInstanceOf(Map)
    expect(declaration.size).toBe(0)
  })

  it('ignores a note on full and a malformed note_key', () => {
    const declaration = readSettingsDeclaration(schemaWith({
      version: 1,
      settings: [
        { key: 'a', support: 'full', note: 'not allowed on full', note_key: 'SOME_KEY' },
        { key: 'b', support: 'partial', note: 'Only some.', note_key: 'not a key' }
      ]
    }))
    expect(declaration.get('a')).toEqual({ support: 'full', note: '', noteKey: '' })
    expect(declaration.get('b')).toEqual({ support: 'partial', note: 'Only some.', noteKey: '' })
  })
})

describe('buildAppliesIn', () => {
  const website = { label: 'Website', declaration: readSettingsDeclaration(schemaWith(validBlock())) }
  const kiosk = {
    label: 'Kiosk',
    declaration: readSettingsDeclaration(schemaWith({ version: 1, settings: [{ key: 'driver_tip_options', support: 'none', note: 'No tips on a kiosk.' }] }))
  }
  const legacy = { label: 'Ordering Web', declaration: null }

  it('is null when no product declares the key', () => {
    expect(buildAppliesIn('wallet_cash_enabled', [website, kiosk, legacy])).toBeNull()
    expect(buildAppliesIn('guest_checkout_enabled', [legacy])).toBeNull()
    expect(buildAppliesIn('guest_checkout_enabled', [])).toBeNull()
    expect(buildAppliesIn('guest_checkout_enabled', undefined)).toBeNull()
    expect(buildAppliesIn('', [website])).toBeNull()
  })

  it('says not_declared for a product with no block, and for one with a block that skips the key', () => {
    expect(buildAppliesIn('guest_checkout_enabled', [website, kiosk, legacy])).toEqual([
      { productLabel: 'Kiosk', state: 'not_declared', note: '', noteKey: '' },
      { productLabel: 'Ordering Web', state: 'not_declared', note: '', noteKey: '' },
      { productLabel: 'Website', state: 'full', note: '', noteKey: '' }
    ])
  })

  it('carries the note and its key', () => {
    const [first] = buildAppliesIn('order_types_allowed', [website])
    expect(first).toEqual({
      productLabel: 'Website',
      state: 'partial',
      note: 'Seat delivery is never offered, even if you allow it.',
      noteKey: 'SETTING_SUPPORT_NOTE_WEB_SEAT_DELIVERY'
    })
  })

  it('orders Not supported, Partial, Not declared, Supported, and by label inside each', () => {
    const declare = (support) => readSettingsDeclaration(schemaWith({
      version: 1,
      settings: [{ key: 'x', support, ...(support === 'full' ? {} : { note: 'n' }) }]
    }))
    const items = buildAppliesIn('x', [
      { label: 'Zed full', declaration: declare('full') },
      { label: 'Alpha full', declaration: declare('full') },
      { label: 'Undeclared', declaration: null },
      { label: 'Zed partial', declaration: declare('partial') },
      { label: 'Beta partial', declaration: declare('partial') },
      { label: 'Zed none', declaration: declare('none') },
      { label: 'Alpha none', declaration: declare('none') }
    ])
    expect(items.map(item => `${item.state}:${item.productLabel}`)).toEqual([
      'none:Alpha none',
      'none:Zed none',
      'partial:Beta partial',
      'partial:Zed partial',
      'not_declared:Undeclared',
      'full:Alpha full',
      'full:Zed full'
    ])
  })
})
