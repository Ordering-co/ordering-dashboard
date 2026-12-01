import { describe, expect, it } from 'vitest'

import { getBuildDeadline, getErrorCodes, getKnownWarnings, getMissingItems, getMovedApp, getMovedProductId, getReportItems } from '../appMigration'

describe('app migration', () => {
  it('knows a moved app by `app.migrated`, with its product from the extra data', () => {
    expect(getMovedApp({ error: true, result: ['App moved'], error_codes: ['app.migrated'], product_id: 31 })).toEqual({ kind: 'migrated', productId: 31 })
    // the id may come inside an object `result`, and a moved app with no id is still a moved app
    expect(getMovedApp({ error: true, result: { product_id: 8 }, error_codes: ['app.migrated'] })).toEqual({ kind: 'migrated', productId: 8 })
    expect(getMovedApp({ error: true, result: ['App moved'], error_codes: ['app.migrated'] })).toEqual({ kind: 'migrated', productId: null })
  })

  it('knows an empty app of a deprecated base by `app.retired`', () => {
    expect(getMovedApp({ error: true, result: ['gone'], error_codes: ['app.retired'], product_type: 'store_app' })).toEqual({ kind: 'retired', productId: null })
  })

  it('knows nothing else: an app, another failure, or a code with no error', () => {
    expect(getMovedApp({ error: false, result: { id: 1 } })).toBeNull()
    expect(getMovedApp({ error: true, result: ['Not found'], error_codes: ['app.not_found'] })).toBeNull()
    expect(getMovedApp({ error: true, result: ['Not found'] })).toBeNull()
    expect(getMovedApp({ error: false, error_codes: ['app.migrated'] })).toBeNull()
    expect(getMovedApp(undefined)).toBeNull()
  })

  it('reads the pieces of an answer whatever its shape', () => {
    expect(getErrorCodes({ error_codes: 'nope' })).toEqual([])
    expect(getMovedProductId({ result: ['text'] })).toBeNull()
    expect(getReportItems(undefined)).toEqual([])
    expect(getReportItems([null, { code: 'a' }])).toEqual([{ code: 'a' }])
  })

  it('keeps the warnings it can word, once each', () => {
    expect(getKnownWarnings(['app_migration.logotype_derived', 'other', 'app_migration.logotype_derived'])).toEqual(['app_migration.logotype_derived'])
    expect(getKnownWarnings(null)).toEqual([])
  })

  it('knows the warnings of converted images and of what is missing, and still ignores any other', () => {
    expect(getKnownWarnings(['app_migration.image_converted', 'app_migration.required_missing', 'app_migration.something_new'])).toEqual(['app_migration.image_converted', 'app_migration.required_missing'])
  })

  it('reads what is missing as a list, whatever the API sent', () => {
    const items = [{ kind: 'image', code: 'app_icon', name: 'App icon', platform: 'ios' }, { kind: 'brand_new_kind', code: 'maps_key', name: 'Maps key', platform: null }]
    expect(getMissingItems({ missing: items })).toEqual(items)
    expect(getMissingItems({ missing: [] })).toEqual([])
    expect(getMissingItems({})).toEqual([])
    expect(getMissingItems(null)).toEqual([])
    expect(getMissingItems({ missing: 'nope' })).toEqual([])
    expect(getMissingItems({ missing: [null, 'text', items[0]] })).toEqual([items[0]])
  })

  it('reads the build deadline of the preview: the day and whether builds are still open', () => {
    expect(getBuildDeadline({ build_until: '2027-01-10', builds_open: true })).toEqual({ buildUntil: '2027-01-10', open: true })
    expect(getBuildDeadline({ build_until: '2027-01-10', builds_open: false })).toEqual({ buildUntil: '2027-01-10', open: false })
    // an API that sends the day and not the flag still has builds open
    expect(getBuildDeadline({ build_until: '2027-01-10' })).toEqual({ buildUntil: '2027-01-10', open: true })
    expect(getBuildDeadline({ build_until: null, builds_open: true })).toBeNull()
    expect(getBuildDeadline({ builds_open: false })).toBeNull()
    expect(getBuildDeadline(null)).toBeNull()
  })
})
