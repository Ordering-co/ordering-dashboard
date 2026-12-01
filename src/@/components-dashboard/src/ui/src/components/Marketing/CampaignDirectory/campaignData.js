// redesign CA-B3 (decisions 1 and 2; M-CA6, M-CA7, auditor #2, #8, #9, #16): the pure side of the campaigns directory. No React, no context.
// Every word goes through the `t` the caller passes, one LITERAL `t()` call per value (a map of functions, never a built key), and a
// value the API sends that we do not know is shown as a word («Other», «Unknown», «—»), never as the raw text.

// Own property only: a raw value such as `constructor` must not find a function on the prototype of the map
const own = (map, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(map, key)

const NONE = '—'

/** The three channels `main` lets you create (M/CampaignDetailGeneral: whatsapp, webhook and popup are `enabled: false` there). */
export const CREATABLE_CHANNELS = ['email', 'sms', 'notification']

// The channels the list can hold, creatable first. The Channel pill offers all of them: the API may return the other three.
const FILTER_CHANNELS = [...CREATABLE_CHANNELS, 'whatsapp', 'webhook', 'popup']

/**
 * Whether the orders and the revenue of a campaign are known. An email is attributed through its tagged links and a push
 * notification (stored as «notification») through the customer opening it in the app. SMS and the other channels carry nothing the
 * storefront can send back, so the API answers 0 for them and the figure would be a lie: they read «N/A».
 */
export const hasOrderStats = (campaign) => ['email', 'notification'].includes(campaign?.contact_type)

/** The two audiences of a campaign. */
export const AUDIENCE_TYPES = ['fixed', 'dynamic']

const CHANNEL_LABELS = {
  email: (t) => t('EMAIL', 'Email'),
  sms: (t) => t('SMS', 'SMS'),
  notification: (t) => t('PUSH_NOTIFICATION', 'Push notification'),
  // WHATSAPP says «Whatsapp» in the catalog: the brand is written WhatsApp
  whatsapp: (t) => t('CAMPAIGNS_CHANNEL_WHATSAPP', 'WhatsApp'),
  webhook: (t) => t('WEBHOOK', 'Webhook'),
  popup: (t) => t('POPUP', 'Popup')
}

/** The name of a channel (`contact_type`). Never the raw value. */
export const channelLabel = (t, type) => (
  own(CHANNEL_LABELS, type) ? CHANNEL_LABELS[type](t) : t('CAMPAIGNS_CHANNEL_UNKNOWN', 'Other')
)

const AUDIENCE_LABELS = {
  fixed: (t) => t('FIXED', 'Fixed'),
  dynamic: (t) => t('DYNAMIC', 'Dynamic')
}

/** The name of an audience (`audience_type`); «—» when the campaign has none. Never the raw value. */
export const audienceLabel = (t, type) => (own(AUDIENCE_LABELS, type) ? AUDIENCE_LABELS[type](t) : NONE)

// The status of a campaign that is not a dynamic one: its raw `status`, as a family of P/Status and a word
const STATUS_BY_RAW = {
  ended: { family: 'done', label: (t) => t('CAMPAIGNS_STATUS_ENDED', 'Ended') },
  active: { family: 'progress', label: (t) => t('ACTIVE', 'Active') },
  canceled: { family: 'cancel', label: (t) => t('CAMPAIGNS_STATUS_CANCELED', 'Canceled') },
  scheduled: { family: 'pending', label: (t) => t('CAMPAIGNS_STATUS_SCHEDULED', 'Scheduled') },
  pending: { family: 'pending', label: (t) => t('PENDING', 'Pending') },
  draft: { family: 'pending', label: (t) => t('DRAFT', 'Draft') }
}

const isEnabled = (value) => value === true || value === 1 || value === '1' || value === 'true'

/**
 * What the table, the card and the panel say about a campaign: `{ family, label, toggle }`. `family` is always one of P/Status's
 * STATUS_FAMILIES (the component throws on any other). A dynamic that is not ended is `toggle: true`: its Active/Paused comes from
 * `enabled`, not from `status`, and the row draws the Switch with that label.
 */
export const campaignStatus = (campaign, t) => {
  const unknown = { family: 'pending', label: t('CAMPAIGNS_STATUS_UNKNOWN', 'Unknown'), toggle: false }
  if (!campaign || typeof campaign !== 'object' || Array.isArray(campaign)) return unknown
  const { status } = campaign
  if (status === 'ended') return { family: STATUS_BY_RAW.ended.family, label: STATUS_BY_RAW.ended.label(t), toggle: false }
  // A canceled campaign is over whatever its audience: it never shows the Active/Paused switch
  if (status === 'canceled') return { family: STATUS_BY_RAW.canceled.family, label: STATUS_BY_RAW.canceled.label(t), toggle: false }
  if (campaign.audience_type === 'dynamic') {
    return isEnabled(campaign.enabled)
      ? { family: 'progress', label: t('ACTIVE', 'Active'), toggle: true }
      : { family: 'pending', label: t('CAMPAIGNS_STATUS_PAUSED', 'Paused'), toggle: true }
  }
  if (!own(STATUS_BY_RAW, status)) return unknown
  return { family: STATUS_BY_RAW[status].family, label: STATUS_BY_RAW[status].label(t), toggle: false }
}

/** The `scheduled_at` of a campaign (a `YYYY-MM-DD HH:mm:ss` string), or null. */
export const scheduledAt = (campaign) => {
  const value = campaign?.scheduled_at
  return typeof value === 'string' && value !== '' ? value : null
}

/**
 * A stored date as the project writes it (date and time), or null. `utc: false`: `scheduled_at` and `end_at` are written as local
 * wall time without a zone (the campaign date pickers, M/CampaignDetailGeneral and M/CampaignSignUpOption), so the default
 * `utc: true` of `parseDate` would shift them (auditor #2).
 */
export const formatWhen = (value, parseDate) => {
  if (typeof value !== 'string' || value === '' || typeof parseDate !== 'function') return null
  return parseDate(value, { utc: false })
}

// redesign CA-R1 (live check): a count in the number format of the person's language, with that language's own grouping rule (CLDR):
// English «1,240»; Spanish does not group four digits («1240») but does five («12.400»). Forcing the grouping would break that rule.
const countFormat = (locale) => {
  const options = { maximumFractionDigits: 0 }
  try {
    return new Intl.NumberFormat(locale || undefined, options)
  } catch (error) {
    return new Intl.NumberFormat(undefined, options) // a code the runtime does not know still writes the number
  }
}

/**
 * A count as the person reads numbers («1,240» in English, «1.240» in Spanish). `null`/`undefined` give `null`, so the caller keeps its
 * N/A and «no count» paths; anything that is not a number reads 0. Format at render: plural choice still uses the number.
 */
export const formatCount = (value, locale) => (
  value === null || value === undefined ? null : countFormat(locale).format(Number(value) || 0)
)

const parseJson = (value) => {
  try {
    return JSON.parse(value)
  } catch (error) {
    return undefined
  }
}

/** The conditions (rules) of a campaign as an array: the API sends an array or its JSON text (auditor #16). Anything else is `[]`. */
export const asConditions = (value) => {
  const list = typeof value === 'string' ? parseJson(value) : value
  return Array.isArray(list) ? list : []
}

/** The `contact_data` of a campaign as an object: the API sends an object or its JSON text (auditor #16). Anything else is `{}`. */
export const asContactData = (value) => {
  const data = typeof value === 'string' ? parseJson(value) : value
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
}

// ---- the rules of an audience --------------------------------------------------------------------------------------------------
// One condition per type (the API keys them by `type`). `kind` says which controls and which shape a rule has:
//   count   { condition, value[, max_value] }        a whole number (orders, days to a birthday)
//   money   { condition, value[, max_value] }        whole units of the project's currency, no cents
//   entity  { condition: '=' | '<>', value: id }     the id of a business, a product, a category, a delivery zone or a loyalty level
//   date    { date_condition, date | days[, max_date | max_days] }
// `window: true` types take an optional date window over the orders they count (the same date fields, in the same condition).
// `entity` names the list the id is picked from (`getAudienceOptions`). The sections of the «Add filter» menu are RULE_GROUPS. `counts` says
// what the rule counts (`orders` or `carts`): the form tells the person that canceled and deleted orders, and carts that became an order,
// are left out.

/** The rules a campaign's audience can hold, in the order they are drawn. The four of the first form keep their place. */
export const RULE_TYPES = [
  { type: 'orders_count', kind: 'count', window: true, counts: 'orders', label: (t) => t('CAMPAIGNS_RULE_ORDERS', 'Orders') },
  { type: 'user_created_at', kind: 'date', label: (t) => t('CAMPAIGNS_RULE_SIGN_UP', 'Sign-up date') },
  { type: 'user_last_order_at', kind: 'date', counts: 'orders', label: (t) => t('CAMPAIGNS_RULE_LAST_ORDER', 'Last order date') },
  { type: 'user_last_open_cart_at', kind: 'date', counts: 'carts', label: (t) => t('CAMPAIGNS_RULE_LAST_CART', 'Last open cart') },
  { type: 'orders_total', kind: 'money', window: true, counts: 'orders', label: (t) => t('CAMPAIGNS_RULE_TOTAL_SPENT', 'Total spent') },
  { type: 'average_ticket', kind: 'money', window: true, counts: 'orders', label: (t) => t('CAMPAIGNS_RULE_AVERAGE_TICKET', 'Average ticket') },
  // «in the next N days» is the only question worth asking of a birthday: it has no operator to choose
  { type: 'days_to_birthday', kind: 'count', birthday: true, label: (t) => t('CAMPAIGNS_RULE_BIRTHDAY', 'Birthday') },
  {
    type: 'ordered_at_business',
    kind: 'entity',
    entity: 'business',

    window: true,
    counts: 'orders',
    label: (t) => t('CAMPAIGNS_RULE_AT_BUSINESS', 'Ordered at business'),
    labelNot: (t) => t('CAMPAIGNS_RULE_NOT_AT_BUSINESS', 'Did not order at business')
  },
  {
    type: 'ordered_product',
    kind: 'entity',
    entity: 'product',

    window: true,
    counts: 'orders',
    label: (t) => t('CAMPAIGNS_RULE_PRODUCT', 'Ordered product'),
    labelNot: (t) => t('CAMPAIGNS_RULE_NOT_PRODUCT', 'Did not order product')
  },
  {
    type: 'ordered_category',
    kind: 'entity',
    entity: 'category',

    window: true,
    counts: 'orders',
    label: (t) => t('CAMPAIGNS_RULE_CATEGORY', 'Ordered from category'),
    labelNot: (t) => t('CAMPAIGNS_RULE_NOT_CATEGORY', 'Did not order from category')
  },
  {
    type: 'ordered_in_delivery_zone',
    kind: 'entity',
    entity: 'zone',

    window: true,
    counts: 'orders',
    label: (t) => t('CAMPAIGNS_RULE_ZONE', 'Ordered in delivery zone'),
    labelNot: (t) => t('CAMPAIGNS_RULE_NOT_ZONE', 'Did not order in delivery zone')
  },
  {
    type: 'loyalty_level',
    kind: 'entity',
    entity: 'loyalty_level',

    label: (t) => t('CAMPAIGNS_RULE_LOYALTY', 'Loyalty level'),
    labelNot: (t) => t('CAMPAIGNS_RULE_NOT_LOYALTY', 'Not in loyalty level')
  }
]

/** The sections of the «Add filter» menu, in order, with the types of each in the order they are offered. */
export const RULE_GROUPS = [
  {
    id: 'orders',
    label: (t) => t('CAMPAIGNS_RULE_GROUP_ORDERS', 'Orders and spending'),
    types: ['orders_count', 'orders_total', 'average_ticket', 'user_last_order_at', 'user_last_open_cart_at']
  },
  {
    id: 'bought',
    label: (t) => t('CAMPAIGNS_RULE_GROUP_BOUGHT', 'What they ordered'),
    types: ['ordered_at_business', 'ordered_product', 'ordered_category', 'ordered_in_delivery_zone']
  },
  {
    id: 'customer',
    label: (t) => t('CAMPAIGNS_RULE_GROUP_CUSTOMER', 'Who they are'),
    types: ['days_to_birthday', 'loyalty_level', 'user_created_at']
  }
]

/** The rule of a type, or undefined. */
export const ruleOf = (type) => RULE_TYPES.find(rule => rule.type === type)

/** The operators of a count or a money rule, in the order they are offered. `<>` is the API's «not equal». */
export const NUMBER_OPERATORS = ['>=', '<=', '=', '>', '<', '<>', '><']

/** The operators of an id rule: has / has not. */
export const ENTITY_OPERATORS = ['=', '<>']

/**
 * The operators of the date of a rule, in the order they are offered. The API takes seven, but only these three mean something for a
 * date: from a day on, before a day, between two days (`=` and `<>` on an exact instant never match what a person means).
 */
export const DATE_OPERATORS = ['>=', '<', '><']

const NUMBER_OPERATOR_LABELS = {
  '>=': (t) => t('CAMPAIGNS_OP_AT_LEAST', 'At least'),
  '<=': (t) => t('CAMPAIGNS_OP_AT_MOST', 'At most'),
  '=': (t) => t('CAMPAIGNS_OP_EXACTLY', 'Exactly'),
  '>': (t) => t('MORE_THAN', 'More than'),
  '<': (t) => t('LESS_THAN', 'Less than'),
  '<>': (t) => t('CAMPAIGNS_OP_OTHER_THAN', 'Other than'),
  '><': (t) => t('CAMPAIGNS_OP_BETWEEN', 'Between')
}

/** The options of the operator of a count or money rule, as `{ value, label }`. */
export const numberOperatorOptions = (t) => NUMBER_OPERATORS.map(value => ({ value, label: NUMBER_OPERATOR_LABELS[value](t) }))

const ENTITY_OPERATOR_LABELS = {
  business: { '=': (t) => t('CAMPAIGNS_OP_ORDERED_AT', 'Ordered at'), '<>': (t) => t('CAMPAIGNS_OP_NOT_ORDERED_AT', 'Has not ordered at') },
  product: { '=': (t) => t('CAMPAIGNS_OP_ORDERED', 'Ordered'), '<>': (t) => t('CAMPAIGNS_OP_NOT_ORDERED', 'Has not ordered') },
  category: { '=': (t) => t('CAMPAIGNS_OP_ORDERED_FROM', 'Ordered from'), '<>': (t) => t('CAMPAIGNS_OP_NOT_ORDERED_FROM', 'Has not ordered from') },
  zone: { '=': (t) => t('CAMPAIGNS_OP_ORDERED_IN', 'Ordered in'), '<>': (t) => t('CAMPAIGNS_OP_NOT_ORDERED_IN', 'Has not ordered in') },
  loyalty_level: { '=': (t) => t('CAMPAIGNS_OP_IS_IN_LEVEL', 'Is in level'), '<>': (t) => t('CAMPAIGNS_OP_IS_NOT_IN_LEVEL', 'Is not in level') }
}

/** The options of the operator of an id rule (`entity`: business, product, category, zone, loyalty_level), as `{ value, label }`. */
export const entityOperatorOptions = (t, entity) => {
  const labels = own(ENTITY_OPERATOR_LABELS, entity) ? ENTITY_OPERATOR_LABELS[entity] : ENTITY_OPERATOR_LABELS.business
  return ENTITY_OPERATORS.map(value => ({ value, label: labels[value](t) }))
}

/**
 * The options of the operator of a date, as `{ value, label }`. A dynamic audience counts back from the moment it is taken («in the
 * last», «more than … ago»); a fixed one uses the days chosen («since», «before»).
 */
export const dateOperatorOptions = (t, audience) => {
  const relative = audience === 'dynamic'
  return [
    { value: '>=', label: relative ? t('CAMPAIGNS_WHEN_LAST', 'In the last') : t('CAMPAIGNS_WHEN_SINCE', 'Since') },
    { value: '<', label: relative ? t('CAMPAIGNS_WHEN_OLDER', 'More than') : t('CAMPAIGNS_WHEN_BEFORE', 'Before') },
    { value: '><', label: t('CAMPAIGNS_WHEN_BETWEEN', 'Between') }
  ]
}

const hasValue = (value) => value !== null && value !== undefined && value !== ''

// `$` in a replacement is special for String.replace: a function keeps the figure as it is
const fill = (text, values) => Object.keys(values).reduce((out, name) => out.replace(`_${name}_`, () => values[name]), text)

// The phrase of a number against an operator: `more than 3`, `between 2 and 5`. Every word is a literal t() call.
const NUMBER_PHRASES = {
  '>': (t) => t('CAMPAIGNS_RULE_MORE_THAN', 'more than _value_'),
  '<': (t) => t('CAMPAIGNS_RULE_LESS_THAN', 'less than _value_'),
  '>=': (t) => t('CAMPAIGNS_RULE_AT_LEAST', 'at least _value_'),
  '<=': (t) => t('CAMPAIGNS_RULE_AT_MOST', 'at most _value_'),
  '=': (t) => t('CAMPAIGNS_RULE_EXACTLY', 'exactly _value_'),
  '<>': (t) => t('CAMPAIGNS_RULE_OTHER_THAN', 'other than _value_')
}

/**
 * `{ text, values }` for a number (or two, for `><`) against an operator, or null when the operator or the figures are not usable.
 * `format(n)` writes a figure (money, a locale); it defaults to the number as text.
 */
const numberPhrase = (t, operator, value, max, format) => {
  const write = (number) => (typeof format === 'function' ? format(Number(number)) : String(number))
  if (!hasValue(value)) return null
  if (operator === '><') {
    if (!hasValue(max)) return null
    const from = write(value)
    const to = write(max)
    return { text: fill(t('CAMPAIGNS_RULE_BETWEEN', 'between _from_ and _to_'), { from, to }), values: [from, to] }
  }
  if (!own(NUMBER_PHRASES, operator)) return null
  const figure = write(value)
  return { text: fill(NUMBER_PHRASES[operator](t), { value: figure }), values: [figure] }
}

// A count of days: «1 day» is never «1 days». One literal key per number, not a built one.
const daysPhrase = (t, kind, days, max) => {
  const far = String(days)
  if (kind === 'last') {
    return Number(days) === 1
      ? { text: t('CAMPAIGNS_RULE_LAST_DAY', 'in the last day'), values: [] }
      : { text: fill(t('CAMPAIGNS_RULE_LAST_DAYS', 'in the last _days_ days'), { days: far }), values: [far] }
  }
  if (kind === 'older') {
    return Number(days) === 1
      ? { text: t('CAMPAIGNS_RULE_OLDER_DAY', 'more than a day ago'), values: [] }
      : { text: fill(t('CAMPAIGNS_RULE_OLDER_DAYS', 'more than _days_ days ago'), { days: far }), values: [far] }
  }
  const near = String(max)
  return { text: fill(t('CAMPAIGNS_RULE_BETWEEN_DAYS', 'between _from_ and _to_ days ago'), { from: far, to: near }), values: [far, near] }
}

/**
 * The date of a rule (or the window of the orders it counts) in words: `{ text, values }`, or null when it is not complete or the
 * operator is not one we write. `days` / `max_days` (a dynamic audience) are relative to the moment it is taken; `date` / `max_date`
 * (a fixed one) are days of the project's calendar, written with `formatDate(stamp)`.
 */
export const whenSummary = (t, condition, formatDate) => {
  const operator = condition?.date_condition
  if (hasValue(condition?.days)) {
    if (operator === '>=') return daysPhrase(t, 'last', condition.days)
    if (operator === '<') return daysPhrase(t, 'older', condition.days)
    if (operator === '><' && hasValue(condition.max_days)) return daysPhrase(t, 'between', condition.days, condition.max_days)
    return null
  }
  if (typeof formatDate !== 'function' || !hasValue(condition?.date)) return null
  const from = formatDate(condition.date)
  if (!from) return null
  const single = {
    '<': (t) => t('CAMPAIGNS_RULE_BEFORE', 'before _value_'),
    '>=': (t) => t('CAMPAIGNS_RULE_SINCE', 'since _value_'),
    '>': (t) => t('CAMPAIGNS_RULE_AFTER', 'after _value_'),
    '<=': (t) => t('CAMPAIGNS_RULE_UNTIL', 'until _value_'),
    '=': (t) => t('CAMPAIGNS_RULE_ON', 'on _value_')
  }
  if (own(single, operator)) return { text: fill(single[operator](t), { value: from }), values: [from] }
  if (operator === '><') {
    const to = hasValue(condition.max_date) ? formatDate(condition.max_date) : null
    if (!to) return null
    return { text: fill(t('CAMPAIGNS_RULE_BETWEEN', 'between _from_ and _to_'), { from, to }), values: [from, to] }
  }
  return null
}

/**
 * One rule as a line: `{ label, text, values }`, written «label: text» by the caller (`Orders: more than 2`). `values` are the figures
 * the text holds, in order, so the caller can put each in an `odc-figure`. `condition` is the API shape (see the kinds above).
 * `formatDate(stamp)` writes a stored date in the project format. `options` (all optional):
 *   - `formatMoney(number)`: a money figure in the project's currency; without it the number is written as it is;
 *   - `nameOf(type, id)`: the name of the business, product, category, zone or level a rule points at; without it (or without an
 *     answer) the id is written as «#id», never left out.
 * An operator or a value we do not know is «—» (the label stays); a type we do not know is «Rule: —». A window over the orders is
 * written after the text («Orders: at least 3, placed since 01 Aug 2026»).
 */
export const ruleSummary = (t, condition, formatDate, options = {}) => {
  const rule = RULE_TYPES.find(item => item.type === condition?.type)
  if (!rule) return { label: t('CAMPAIGNS_RULE_UNKNOWN', 'Rule'), text: NONE, values: [] }
  const label = rule.label(t)
  const unknown = { label, text: NONE, values: [] }

  // The window, when the rule has one: its text is joined to the main text, its figures follow the main ones
  const windowed = (main) => {
    if (!rule.window || !hasValue(condition.date_condition)) return main
    const when = whenSummary(t, condition, formatDate)
    if (!when) return null
    return {
      label: main.label ?? label,
      text: `${main.text}${fill(t('CAMPAIGNS_RULE_WINDOW', ', placed _when_'), { when: when.text })}`,
      values: [...main.values, ...when.values]
    }
  }

  if (rule.kind === 'count' || rule.kind === 'money') {
    const format = rule.kind === 'money' ? options.formatMoney : undefined
    if (rule.birthday && condition.condition === '<=' && hasValue(condition.value)) {
      const days = String(Number(condition.value))
      if (Number(condition.value) === 0) return { label, text: t('CAMPAIGNS_RULE_BIRTHDAY_TODAY', 'today'), values: [] }
      return { label, text: fill(t('CAMPAIGNS_RULE_BIRTHDAY_NEXT', 'in the next _days_ days'), { days }), values: [days] }
    }
    const phrase = numberPhrase(t, condition.condition, condition.value, condition.max_value, format)
    if (!phrase) return unknown
    const main = windowed({ label, ...phrase })
    return main ?? unknown
  }

  if (rule.kind === 'entity') {
    if (condition.condition !== '=' && condition.condition !== '<>') return unknown
    if (!hasValue(condition.value)) return unknown
    const known = typeof options.nameOf === 'function' ? options.nameOf(rule.type, condition.value) : null
    const name = hasValue(known) ? String(known) : `#${condition.value}`
    const main = windowed({ label: condition.condition === '<>' ? rule.labelNot(t) : label, text: name, values: [name] })
    return main ?? { label: condition.condition === '<>' ? rule.labelNot(t) : label, text: NONE, values: [] }
  }

  const when = whenSummary(t, condition, formatDate)
  return when ? { label, text: when.text, values: when.values } : unknown
}

// ---- the audience in one sentence ------------------------------------------------------------------------------------------------
// «Customers who ordered at least 3 times in the last 30 days and last ordered more than 14 days ago, only at Downtown.» The live line
// under «Reaches N customers». Every phrase is a literal t() call; the lists are joined by the language's own conjunction.

const SENTENCE_ORDERED_TIMES = (t) => t('CAMPAIGNS_SENT_ORDERED_TIMES', 'ordered _count_ times')
const SENTENCE_ORDERED_TIME = (t) => t('CAMPAIGNS_SENT_ORDERED_TIME', 'ordered _count_ time')

const SENTENCE_ENTITY = {
  ordered_at_business: {
    '=': (t) => t('CAMPAIGNS_SENT_AT_BUSINESS', 'ordered at _name_'),
    '<>': (t) => t('CAMPAIGNS_SENT_NOT_AT_BUSINESS', 'have not ordered at _name_')
  },
  ordered_product: {
    '=': (t) => t('CAMPAIGNS_SENT_PRODUCT', 'ordered _name_'),
    '<>': (t) => t('CAMPAIGNS_SENT_NOT_PRODUCT', 'have not ordered _name_')
  },
  ordered_category: {
    '=': (t) => t('CAMPAIGNS_SENT_CATEGORY', 'ordered from _name_'),
    '<>': (t) => t('CAMPAIGNS_SENT_NOT_CATEGORY', 'have not ordered from _name_')
  },
  ordered_in_delivery_zone: {
    '=': (t) => t('CAMPAIGNS_SENT_ZONE', 'ordered in _name_'),
    '<>': (t) => t('CAMPAIGNS_SENT_NOT_ZONE', 'have not ordered in _name_')
  },
  loyalty_level: {
    '=': (t) => t('CAMPAIGNS_SENT_LOYALTY', 'are in loyalty level _name_'),
    '<>': (t) => t('CAMPAIGNS_SENT_NOT_LOYALTY', 'are not in loyalty level _name_')
  }
}

const SENTENCE_DATE = {
  user_created_at: (t) => t('CAMPAIGNS_SENT_SIGNED_UP', 'signed up _when_'),
  user_last_order_at: (t) => t('CAMPAIGNS_SENT_LAST_ORDER', 'last ordered _when_'),
  user_last_open_cart_at: (t) => t('CAMPAIGNS_SENT_LAST_CART', 'last opened a cart _when_')
}

// A list in the language's own words («A, B and C»); a runtime without Intl.ListFormat joins with commas
export const listOf = (items, locale) => {
  try {
    return new Intl.ListFormat(locale || undefined, { style: 'long', type: 'conjunction' }).format(items)
  } catch (error) {
    return items.join(', ')
  }
}

/**
 * One rule as the middle of a sentence («ordered at least 3 times in the last 30 days»), or null while it is not finished.
 * `context`: `{ formatDate, formatMoney, nameOf }` as for ruleSummary.
 */
export const ruleSentence = (t, condition, context = {}) => {
  const rule = ruleOf(condition?.type)
  if (!rule) return null
  const { formatDate, formatMoney, nameOf } = context
  const window = () => {
    if (!rule.window || !hasValue(condition.date_condition)) return ''
    const when = whenSummary(t, condition, formatDate)
    return when ? ` ${when.text}` : null
  }

  if (rule.kind === 'count' || rule.kind === 'money') {
    if (rule.birthday) {
      if (!hasValue(condition.value)) return null
      return Number(condition.value) === 0
        ? t('CAMPAIGNS_SENT_BIRTHDAY_TODAY', 'have a birthday today')
        : fill(t('CAMPAIGNS_SENT_BIRTHDAY', 'have a birthday in the next _days_ days'), { days: String(Number(condition.value)) })
    }
    const phrase = numberPhrase(t, condition.condition, condition.value, condition.max_value, rule.kind === 'money' ? formatMoney : undefined)
    const tail = window()
    if (!phrase || tail === null) return null
    if (rule.type === 'orders_count') {
      const once = condition.condition === '=' && Number(condition.value) === 1
      return `${fill((once ? SENTENCE_ORDERED_TIME : SENTENCE_ORDERED_TIMES)(t), { count: phrase.text })}${tail}`
    }
    const head = rule.type === 'orders_total'
      ? fill(t('CAMPAIGNS_SENT_SPENT', 'spent _amount_'), { amount: phrase.text })
      : fill(t('CAMPAIGNS_SENT_AVERAGE_TICKET', 'have an average ticket of _amount_'), { amount: phrase.text })
    return `${head}${tail}`
  }

  if (rule.kind === 'entity') {
    if (!hasValue(condition.value) || !own(SENTENCE_ENTITY, rule.type) || !own(SENTENCE_ENTITY[rule.type], condition.condition)) return null
    const known = typeof nameOf === 'function' ? nameOf(rule.type, condition.value) : null
    const tail = window()
    if (tail === null) return null
    return `${fill(SENTENCE_ENTITY[rule.type][condition.condition](t), { name: hasValue(known) ? String(known) : `#${condition.value}` })}${tail}`
  }

  const when = whenSummary(t, condition, formatDate)
  return when && own(SENTENCE_DATE, rule.type) ? fill(SENTENCE_DATE[rule.type](t), { when: when.text }) : null
}

/**
 * The audience in one sentence, or null when no rule is finished. `businesses`: `{ ids, exclude, nameOf }` (the limit to businesses).
 * `context` as for ruleSentence, plus `locale` for the list of rules and of business names.
 */
export const audienceSentence = (t, conditions, businesses, context = {}) => {
  const parts = (Array.isArray(conditions) ? conditions : [])
    .map(condition => ruleSentence(t, condition, context))
    .filter(Boolean)
  if (parts.length === 0) return null
  const rules = listOf(parts, context.locale)

  const ids = Array.isArray(businesses?.ids) ? businesses.ids : []
  if (ids.length === 0) return fill(t('CAMPAIGNS_SENT_WHO', 'Customers who _rules_.'), { rules })
  const names = ids.length <= 2
    ? listOf(ids.map(id => {
      const known = typeof businesses.nameOf === 'function' ? businesses.nameOf(id) : null
      return hasValue(known) ? String(known) : `#${id}`
    }), context.locale)
    : fill(t('CAMPAIGNS_SENT_N_BUSINESSES', '_count_ businesses'), { count: String(ids.length) })
  const limit = businesses.exclude === true
    ? fill(t('CAMPAIGNS_SENT_EXCEPT_AT', 'at every business except _names_'), { names })
    : fill(t('CAMPAIGNS_SENT_ONLY_AT', 'only at _names_'), { names })
  return fill(t('CAMPAIGNS_SENT_WHO_AT', 'Customers who _rules_, _limit_.'), { rules, limit })
}

/**
 * The options of the Channel and Audience pills, as `{ id, name }` for ChecklistPopover. No Status: the raw `status` does not match
 * what the table shows for a dynamic (Active/Paused come from `enabled`), so a Status filter would mislead (auditor #8).
 */
export const filterOptions = (t) => ({
  channel: FILTER_CHANNELS.map(id => ({ id, name: channelLabel(t, id) })),
  audience: AUDIENCE_TYPES.map(id => ({ id, name: audienceLabel(t, id) }))
})
