// (point 3): what each product of the project says about the project's settings.
//
// A product declares, in the schema its theme follows, which settings of the project it respects:
//   schema.site.$extensions['co.ordering.settings'] = { version: 1, settings: [{ key, support, note?, note_key? }] }
// The settings stay the project's; the declaration only says whether the product follows them. Pure functions, no
// network: the loader lives in contexts/SettingsSupportContext.

export const SETTINGS_SUPPORT_EXTENSION = 'co.ordering.settings'
export const SETTINGS_SUPPORT_VERSION = 1

export const SETTINGS_SUPPORT_STATES = ['none', 'partial', 'not_declared', 'full']

// The order the line lists the products in: what the owner has to read first goes first.
const STATE_ORDER = { none: 0, partial: 1, not_declared: 2, full: 3 }

const SUPPORT_VALUES = ['full', 'partial', 'none']
const KEY_PATTERN = /^[a-z0-9_]+$/
const NOTE_KEY_PATTERN = /^[A-Z0-9_]+$/

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * The declaration of a theme schema as `Map<settingKey, { support, note, noteKey }>`, or `null` when the schema has no valid
 * block (absent, another version, malformed). An invalid entry (unknown support, a key that is not a string, a repeated key)
 * is skipped; it never throws. A valid block with no valid entry is an empty map: the product did declare, about nothing.
 */
export const readSettingsDeclaration = (schema) => {
  const block = isObject(schema) && isObject(schema.site) && isObject(schema.site.$extensions)
    ? schema.site.$extensions[SETTINGS_SUPPORT_EXTENSION]
    : null
  if (!isObject(block) || block.version !== SETTINGS_SUPPORT_VERSION || !Array.isArray(block.settings)) return null

  const declaration = new Map()
  block.settings.forEach((entry) => {
    if (!isObject(entry)) return
    const { key, support } = entry
    if (typeof key !== 'string' || !KEY_PATTERN.test(key) || declaration.has(key)) return
    if (!SUPPORT_VALUES.includes(support)) return
    const hasNote = support !== 'full' && typeof entry.note === 'string'
    declaration.set(key, {
      support,
      note: hasNote ? entry.note.trim() : '',
      noteKey: hasNote && typeof entry.note_key === 'string' && NOTE_KEY_PATTERN.test(entry.note_key) ? entry.note_key : ''
    })
  })
  return declaration
}

/**
 * The «Applies in» line of one setting: `[{ productLabel, state, note, noteKey }]` ordered Not supported, Partial, Not
 * declared, Supported (then by label), or `null` when no product declares that key (nothing is shown then: the Dashboard
 * never says «Not declared» about a setting nobody speaks of).
 *
 * `products` is `[{ label, declaration }]`, `declaration` being the result of `readSettingsDeclaration` (`null` for a
 * product with no valid block). A product without an entry for the key is `not_declared`.
 */
export const buildAppliesIn = (settingKey, products) => {
  if (!settingKey || !Array.isArray(products)) return null
  let anyDeclares = false
  const items = products.map(({ label, declaration }) => {
    const entry = declaration instanceof Map ? declaration.get(settingKey) : null
    if (!entry) return { productLabel: label, state: 'not_declared', note: '', noteKey: '' }
    anyDeclares = true
    return { productLabel: label, state: entry.support, note: entry.note, noteKey: entry.noteKey }
  })
  if (!anyDeclares) return null
  return items.sort((a, b) => (
    STATE_ORDER[a.state] - STATE_ORDER[b.state] ||
    String(a.productLabel).localeCompare(String(b.productLabel))
  ))
}
