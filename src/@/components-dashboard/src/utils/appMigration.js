/**
 * A legacy Builder app moves to the base that replaces it (api-core
 * `builder/apps/{app_id}/migration`). The old editor (`/my-products?id=`)
 * answers a moved app with `app.migrated` and an empty one with
 * `app.retired`; these read what that answer says.
 */

export const APP_MIGRATED_CODE = 'app.migrated'
export const APP_RETIRED_CODE = 'app.retired'
export const APP_ALREADY_MIGRATED_CODE = 'app_migration.already_migrated'
// The legacy build request of an app refused after its base's last build day (the preview's `build_until`)
export const APP_BUILD_DEADLINE_CODE = 'app.build_deadline_passed'

/** The warnings the report can carry, which the UI words for a person. */
export const APP_MIGRATION_WARNINGS = [
  'app_migration.logotype_derived',
  'app_migration.splash_logo_derived',
  'app_migration.splash_logo_default',
  'app_migration.image_converted',
  'app_migration.required_missing'
]

/**
 * The warnings the report words with a block of its own (the list of `missing`), so they are not worded again as a notice:
 * the block says it, with what is missing.
 */
export const APP_MIGRATION_BLOCK_WARNINGS = ['app_migration.required_missing']

/** The error codes of a response body (`error_codes`), always a list. */
export const getErrorCodes = (body) => (Array.isArray(body?.error_codes) ? body.error_codes : [])

/**
 * The Builder product an answer names: `product_id` of the response (its
 * extra data), or of its `result` when that is an object.
 */
export const getMovedProductId = (body) => {
  const result = body?.result && typeof body.result === 'object' && !Array.isArray(body.result) ? body.result : null
  return body?.product_id ?? result?.product_id ?? null
}

/**
 * What the load of a legacy app says about it: `{ kind: 'migrated',
 * productId }` for a moved app, `{ kind: 'retired' }` for an empty one of a
 * deprecated base, null for any other answer (an app, or a plain failure).
 */
export const getMovedApp = (body) => {
  if (!body?.error) return null
  const codes = getErrorCodes(body)
  if (codes.includes(APP_MIGRATED_CODE)) return { kind: 'migrated', productId: getMovedProductId(body) }
  if (codes.includes(APP_RETIRED_CODE)) return { kind: 'retired', productId: null }
  return null
}

/** The warnings of a report the UI knows, once each. */
export const getKnownWarnings = (warnings) => [...new Set((Array.isArray(warnings) ? warnings : []).filter(code => APP_MIGRATION_WARNINGS.includes(code)))]

/** `moved` or `not_moved` of a report as a list, whatever the API sent. */
export const getReportItems = (items) => (Array.isArray(items) ? items.filter(Boolean) : [])

/**
 * What the new app requires and this app will not have once moved (`missing` of the preview and of the result), as a list of
 * `{ kind, code, name, platform }`: empty when the API has none (an older one does not send it). Its `kind` is not read.
 */
export const getMissingItems = (migration) => getReportItems(migration?.missing).filter(item => typeof item === 'object' && !Array.isArray(item))

/**
 * What the preview says about building the legacy app: `{ buildUntil, open }`. `buildUntil` is the last day it can be built
 * (`2027-01-10`, a calendar day) and `open` whether that day has not passed. null when the base has no deadline.
 */
export const getBuildDeadline = (migration) => {
  const buildUntil = typeof migration?.build_until === 'string' && migration.build_until ? migration.build_until : null
  if (!buildUntil) return null
  return { buildUntil, open: migration.builds_open !== false }
}
