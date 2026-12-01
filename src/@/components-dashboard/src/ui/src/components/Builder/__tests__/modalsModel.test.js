import { describe, expect, it } from 'vitest'

import { modalsSchema } from './modalsSchemaFixture'
import {
  firstFreeSlot,
  hasAppIds,
  isModalsPath,
  linesOf,
  offered,
  readSlot,
  rulesOf,
  schemaHasModals,
  slotsInvalid,
  stateOf,
  todayIso,
  validateSlot
} from '../BuilderWebModals/modalsModel'
import { getWebDetailTabs } from '../utils'

const schema = modalsSchema()
const values = (extra) => ({ ...readSlot({ current: {}, edits: {} }, schema, 'm1'), ...extra })

describe('modals model', () => {
  it('knows the modals paths and whether a schema has them', () => {
    expect(isModalsPath('site.modals')).toBe(true)
    expect(isModalsPath('site.modals.m2.title')).toBe(true)
    expect(isModalsPath('site.modals_other')).toBe(false)
    expect(isModalsPath('site.name')).toBe(false)
    expect(schemaHasModals(schema)).toBe(true)
    expect(schemaHasModals(modalsSchema({ withModals: false }))).toBe(false)
    expect(schemaHasModals(null)).toBe(false)
  })

  it('reads a slot from the edit, else the saved value, else the schema’s default', () => {
    const site = { current: { site: { modals: { m1: { title: 'Saved', delay_seconds: 9 } } } }, edits: { site: { modals: { m1: { title: 'Edit', text: null } } } } }
    expect(readSlot({ current: site.current.site ? { site: site.current.site } : {}, edits: site.edits }, schema, 'm1')).toMatchObject({ title: 'Edit', delay_seconds: 9, template: 'none', trigger: 'on_enter', text: '' })
  })

  it('uses the first slot with no template', () => {
    expect(firstFreeSlot({ m1: { template: 'app' }, m2: { template: 'none' }, m3: { template: 'none' } })).toBe('m2')
    expect(firstFreeSlot({ m1: { template: 'app' }, m2: { template: 'offer' }, m3: { template: 'announcement' } })).toBeNull()
  })

  it('gives the status the contract says: draft, scheduled, ended, active', () => {
    expect(stateOf({ enabled: false, starts_on: '2999-01-01' }, '2026-11-30')).toBe('draft')
    expect(stateOf({ enabled: true, starts_on: '2026-12-01', ends_on: '' }, '2026-11-30')).toBe('scheduled')
    expect(stateOf({ enabled: true, starts_on: '', ends_on: '2026-11-29' }, '2026-11-30')).toBe('ended')
    expect(stateOf({ enabled: true, starts_on: '2026-11-30', ends_on: '2026-11-30' }, '2026-11-30')).toBe('active')
    expect(stateOf({ enabled: true, starts_on: '', ends_on: '' }, '2026-11-30')).toBe('active')
    expect(todayIso(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('reads the rules and options from the schema', () => {
    expect(rulesOf(schema, 'm1', 'title')).toMatchObject({ maxLength: 120 })
    expect(rulesOf(schema, 'm1', 'delay_seconds')).toMatchObject({ min: 0, max: 120 })
    expect(rulesOf(schema, 'm1', 'code').pattern.test('PARTY-10')).toBe(true)
    expect(offered(schema, 'm1', 'frequency', ['visitor', 'session', 'days_7', 'never'])).toEqual(['visitor', 'session', 'days_7'])
  })

  it('validates what the modal uses, with the schema’s rules', () => {
    expect(validateSlot(schema, 'm1', values({ template: 'offer', code: 'bad code' }))).toEqual({ code: { code: 'code' } })
    // a code only counts in an offer, a link only when the button goes to a link, the seconds only on the delay trigger
    expect(validateSlot(schema, 'm1', values({ template: 'app', code: 'bad code', cta_target: 'app_store', cta_url: 'nope', delay_seconds: 999 }))).toEqual({})
    expect(validateSlot(schema, 'm1', values({ cta_target: 'url', cta_url: 'catering' }))).toEqual({ cta_url: { code: 'link' } })
    expect(validateSlot(schema, 'm1', values({ cta_target: 'url', cta_url: '/catering' }))).toEqual({})
    expect(validateSlot(schema, 'm1', values({ cta_target: 'url', cta_url: 'https://example.com/x' }))).toEqual({})
    // the schema's pattern is the rule: no protocol-relative links, no backslashes, no spaces
    ;['//evil.com', '/\\evil.com', 'https://exa mple.com', '/a b', 'javascript:alert(1)'].forEach(link => {
      expect(validateSlot(schema, 'm1', values({ cta_target: 'url', cta_url: link })), link).toEqual({ cta_url: { code: 'link' } })
    })
    expect(validateSlot(schema, 'm1', values({ starts_on: '2026-12-011' }))).toEqual({ starts_on: { code: 'too_long', params: { max: 10 } } })
    expect(validateSlot(schema, 'm1', values({ trigger: 'delay', delay_seconds: 121 }))).toEqual({ delay_seconds: { code: 'range', params: { min: 0, max: 120 } } })
    expect(validateSlot(schema, 'm1', values({ trigger: 'scroll', scroll_percent: 5 }))).toEqual({ scroll_percent: { code: 'range', params: { min: 10, max: 100 } } })
    expect(validateSlot(schema, 'm1', values({ title: 'x'.repeat(121) }))).toEqual({ title: { code: 'too_long', params: { max: 120 } } })
    expect(validateSlot(schema, 'm1', values({ starts_on: '2026-12-10', ends_on: '2026-12-01' }))).toEqual({ ends_on: { code: 'before_start' } })
    expect(validateSlot(schema, 'm1', values({ starts_on: '1 dic' }))).toEqual({ starts_on: { code: 'format' } })
  })

  it('asks for a link when the button has text and goes to a link, except in the App template', () => {
    expect(validateSlot(schema, 'm1', values({ template: 'offer', cta_target: 'url', cta_label: 'Order now', cta_url: '' }))).toEqual({ cta_url: { code: 'link_missing' } })
    expect(validateSlot(schema, 'm1', values({ template: 'announcement', cta_target: 'url', cta_label: '  ', cta_url: '' }))).toEqual({})
    expect(validateSlot(schema, 'm1', values({ template: 'offer', cta_target: 'url', cta_label: '', cta_url: '' }))).toEqual({})
    expect(validateSlot(schema, 'm1', values({ template: 'offer', cta_target: 'promotions', cta_label: 'Order now', cta_url: '' }))).toEqual({})
    expect(validateSlot(schema, 'm1', values({ template: 'app', cta_target: 'url', cta_label: 'Open the App', cta_url: '' }))).toEqual({})
  })

  it('tells when a slot in use can’t be saved, and ignores a free one', () => {
    const slots = { m1: values({ template: 'offer', code: 'no no' }), m2: values({ template: 'none', code: 'no no' }), m3: values() }
    expect(slotsInvalid(schema, slots)).toBe(true)
    expect(slotsInvalid(schema, { ...slots, m1: values({ template: 'offer', code: 'ok' }) })).toBe(false)
  })

  it('says whether the site has an app ID, from the edit or the saved settings', () => {
    expect(hasAppIds({ current: { site: {} }, edits: {} }, schema)).toBe(false)
    expect(hasAppIds({ current: { site: { smart_banner: { apple_id: ' ', android_id: '' } } }, edits: {} }, schema)).toBe(false)
    expect(hasAppIds({ current: { site: { smart_banner: { android_id: 'com.shop' } } }, edits: {} }, schema)).toBe(true)
    expect(hasAppIds({ current: { site: { smart_banner: { apple_id: '123456789' } } }, edits: { site: { smart_banner: { apple_id: null } } } }, schema)).toBe(false)
  })

  it('checks each app ID with the pattern of the schema', () => {
    const site = (banner) => ({ current: { site: { smart_banner: banner } }, edits: {} })
    expect(hasAppIds(site({ apple_id: 'abc' }), schema)).toBe(false)
    expect(hasAppIds(site({ apple_id: '12345' }), schema)).toBe(false)
    expect(hasAppIds(site({ apple_id: '123456789' }), schema)).toBe(true)
    // an invalid one doesn't count, but a valid other one does
    expect(hasAppIds(site({ apple_id: 'abc', android_id: 'com.shop' }), schema)).toBe(true)
  })

  it('splits a text into its lines', () => {
    expect(linesOf('Mon · 9-5\n\n  Tue · closed \n')).toEqual(['Mon · 9-5', 'Tue · closed'])
    expect(linesOf(undefined)).toEqual([])
  })

  it('puts the Modals tab last, only when the schema has modals', () => {
    const values = (tabs) => tabs.map(tab => tab.value)
    expect(values(getWebDetailTabs(true))).toEqual(['general', 'site', 'theme'])
    expect(values(getWebDetailTabs(true, false, true))).toEqual(['general', 'site', 'theme', 'modals'])
    expect(values(getWebDetailTabs(true, true, true))).toEqual(['general', 'site', 'pages', 'navigation', 'theme', 'modals'])
  })
})
