import { editorOf, engineOf, getAt, isNode, readTheme } from '../ThemeSchemaEditor/schemaNodes'

// the website's modals are three fixed slots in the site's settings (`site.modals.m1…m3`, the engine takes no lists).
// The schema the website publishes names every key, its default and its rules; this file only reads them. `MODAL_FALLBACKS` are
// the contract's defaults, used for a key the schema doesn't carry (an older schema, a test) and never to decide what is valid.

export const MODAL_SLOTS = ['m1', 'm2', 'm3']

export const MODAL_FALLBACKS = {
  enabled: false,
  name: '',
  template: 'none',
  variant: 'a',
  image: '',
  eyebrow: '',
  title: '',
  text: '',
  cta_label: '',
  cta_target: 'url',
  cta_url: '',
  code: '',
  trigger: 'on_enter',
  delay_seconds: 5,
  scroll_percent: 50,
  page_home: true,
  page_store: true,
  page_other: false,
  devices: 'all',
  only_without_app: false,
  frequency: 'visitor',
  starts_on: '',
  ends_on: ''
}

export const MODAL_KEYS = Object.keys(MODAL_FALLBACKS)

/** The templates a modal can use (`none` is an empty slot). */
export const MODAL_TEMPLATES = ['app', 'offer', 'announcement']

export const slotPath = (slot, key) => ['site', 'modals', slot, key]

/** A path of the website's modals: the generic settings editor leaves them to their own tab. */
export const isModalsPath = (path) => /^site\.modals(\.|$)/.test(String(path || ''))

/** Whether the website's schema has modals to edit. */
export const schemaHasModals = (schema) => MODAL_SLOTS.some(slot => getAt(schema, ['site', 'modals', slot]) !== undefined)

/** Every key of a slot with its value (the change not saved, else the saved one, else the schema's default) and whether it is set. */
export const readSlotRaw = (site, schema, slot) => Object.fromEntries(MODAL_KEYS.map(key => {
  const node = getAt(schema, slotPath(slot, key))
  const fallback = isNode(node) ? node.$value : MODAL_FALLBACKS[key]
  const { value, own } = readTheme(site, slotPath(slot, key), fallback)
  return [key, { value: value ?? fallback, own }]
}))

export const readSlot = (site, schema, slot) => Object.fromEntries(Object.entries(readSlotRaw(site, schema, slot)).map(([key, { value }]) => [key, value]))

export const isUsed = (values) => values.template !== 'none'

/** The first slot with no template, where a new modal goes. */
export const firstFreeSlot = (slots) => MODAL_SLOTS.find(slot => !isUsed(slots[slot])) ?? null

/** Today as the date fields write it (the visitor's calendar day, YYYY-MM-DD). */
export const todayIso = (now = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Draft (off), Scheduled (starts later), Ended (ended before today), else Active. Dates are compared as YYYY-MM-DD text. */
export const stateOf = (values, today = todayIso()) => {
  if (!values.enabled) return 'draft'
  if (values.starts_on && values.starts_on > today) return 'scheduled'
  if (values.ends_on && values.ends_on < today) return 'ended'
  return 'active'
}

/** The rules the schema gives a key: `max_length`, `pattern`, a number's range, and the values an option takes. */
export const rulesOf = (schema, slot, key) => {
  const node = getAt(schema, slotPath(slot, key))
  const engine = engineOf(node)
  const meta = editorOf(node)
  let pattern = null
  try {
    pattern = engine.pattern ? new RegExp(engine.pattern) : null
  } catch {
    pattern = null
  }
  const options = Array.isArray(meta.options) ? meta.options.map(option => option.value) : Array.isArray(engine.options) ? engine.options : null
  return {
    maxLength: typeof engine.max_length === 'number' ? engine.max_length : undefined,
    pattern,
    min: typeof meta.min === 'number' ? meta.min : typeof engine.min === 'number' ? engine.min : undefined,
    max: typeof meta.max === 'number' ? meta.max : typeof engine.max === 'number' ? engine.max : undefined,
    options
  }
}

/** The options to offer: those of `wanted` the schema takes (all of them when it doesn't list its options). */
export const offered = (schema, slot, key, wanted) => {
  const { options } = rulesOf(schema, slot, key)
  return options ? wanted.filter(value => options.includes(value)) : wanted
}

const ROUTE_OR_URL = /^(\/|https?:\/\/)/

/**
 * What stops a slot from saving, by key: a text over its `max_length` or off its `pattern`, a number out of its range, and an end
 * date before its start. Only what the modal uses is checked (the link when its button goes to a link, the code in an offer, the
 * seconds or the scroll its trigger reads). Values are the codes `{ key: { code, params } }`; the screen words them.
 */
export const validateSlot = (schema, slot, values) => {
  const errors = {}
  const check = (key, extra) => {
    const rules = rulesOf(schema, slot, key)
    const value = values[key]
    if (typeof value === 'string' && value !== '') {
      if (rules.maxLength !== undefined && value.length > rules.maxLength) return (errors[key] = { code: 'too_long', params: { max: rules.maxLength } })
      if (rules.pattern && !rules.pattern.test(value)) return (errors[key] = { code: key === 'cta_url' ? 'link' : key === 'code' ? 'code' : 'format' })
      if (extra && !extra(value)) errors[key] = { code: 'format' }
    }
    return null
  }
  ;['name', 'eyebrow', 'title', 'text', 'cta_label'].forEach(key => check(key))
  // The App template's button always goes to the stores: its link is never read
  if (values.cta_target === 'url' && values.template !== 'app') {
    check('cta_url', value => ROUTE_OR_URL.test(value))
    // A button with text and nowhere to go
    if (!errors.cta_url && String(values.cta_label || '').trim() !== '' && String(values.cta_url || '').trim() === '') errors.cta_url = { code: 'link_missing' }
  }
  if (values.template === 'offer') check('code')
  ;['starts_on', 'ends_on'].forEach(key => check(key))
  const range = (key, fallback) => {
    const rules = rulesOf(schema, slot, key)
    const min = rules.min ?? fallback[0]
    const max = rules.max ?? fallback[1]
    const value = values[key]
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) errors[key] = { code: 'range', params: { min, max } }
  }
  if (values.trigger === 'delay') range('delay_seconds', [0, 120])
  if (values.trigger === 'scroll') range('scroll_percent', [10, 100])
  if (!errors.starts_on && !errors.ends_on && values.starts_on && values.ends_on && values.ends_on < values.starts_on) errors.ends_on = { code: 'before_start' }
  return errors
}

/** Whether any slot in use has something that can't be saved. */
export const slotsInvalid = (schema, slots) => MODAL_SLOTS.some(slot => isUsed(slots[slot]) && Object.keys(validateSlot(schema, slot, slots[slot])).length > 0)

/**
 * Whether the site has an app ID to send people to (the template App needs one): each ID is checked with its pattern in the schema.
 * shortcut: the website also falls back to the project's store_apple_id / store_android_id, which this controller doesn't have; with
 * only those set the App template stays blocked here, until the controller reads the project's config.
 */
export const hasAppIds = (site, schema) => ['apple_id', 'android_id'].some(key => {
  const id = String(readTheme(site, ['site', 'smart_banner', key], '').value ?? '').trim()
  if (id === '') return false
  const pattern = engineOf(getAt(schema, ['site', 'smart_banner', key])).pattern
  try {
    return !pattern || new RegExp(pattern).test(id)
  } catch {
    return true
  }
})

/** The values a new modal starts with, by template, on top of an empty slot. */
export const newModalValues = (template) => ({
  template,
  cta_target: template === 'app' ? 'app_store' : template === 'offer' ? 'promotions' : 'url'
})

/** The URL of an image a modal shows: only http(s) links draw. */
export const imageUrl = (value) => (/^https?:\/\/\S+$/i.test(String(value || '').trim()) ? String(value).trim() : '')

/** The lines of a text, without the empty ones: points in the app's variant B, rows `day · hours` in the announcement's B. */
export const linesOf = (text) => String(text || '').split('\n').map(line => line.trim()).filter(Boolean)
