// redesign CA-B5 (decision 3, decision 7; M-CA2, M-CA7, M-CA9, M-CA12, M-CA13; auditor #3, #5, #6): the pure side of the create form. No React,
// no context. The draft is READ from what the controller (K/CampaignDetail) holds; nothing here writes. Words go through the `t` the
// caller passes, one LITERAL `t()` call per value.
import { shiftDay, todayDay } from '../../../../../utils/dateRange'
import { getDateTimeFormats } from '../../../../../utils/settingsCustomSections'
import { businessIdsOf, businessesKey, cleanConditions } from '../../../../../utils/campaignAudience'
import { ruleOf } from './campaignData'

/** The time a scheduled campaign (and the end of a dynamic one) proposes. `main` sent 00:00 without showing it; 09:00 is a time to be
 * read (row 39, campaign P-4, D-52). A stamp that already has a time keeps it. */
export const DEFAULT_TIME = '09:00'

const present = (value) => value !== null && value !== undefined && value !== ''

const text = (value) => (typeof value === 'string' ? value : '')

/**
 * Whether an HTML or plain text holds anything to read. The email editor leaves `<p><br></p>` (or `&nbsp;`) when it is empty, which is
 * truthy: main sent it as a message. An image, a video or a frame alone is content. A number is a value.
 */
export const hasText = (value) => {
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value !== 'string') return false
  if (/<(img|video|audio|iframe)\b/i.test(value)) return true
  return value.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;/gi, ' ').trim() !== ''
}

// ---- dates and times ---------------------------------------------------------------------------------------------------------
// The API takes `YYYY-MM-DD HH:mm:ss` written as local wall time without a zone (auditor #2). The days that travel through the form are
// `YYYY-MM-DD` strings (what P/DatePicker gives), joined here, so there is no date format to spell out in this file.

/** The day and the time of a stored `YYYY-MM-DD HH:mm:ss` stamp, or nulls. A time off the 30-minute grid is kept as it is. */
export const splitStamp = (stamp) => {
  if (typeof stamp !== 'string' || stamp.length < 16) return { day: null, time: null }
  return { day: stamp.slice(0, 10), time: stamp.slice(11, 16) }
}

/** The stamp the API takes for a day and a `HH:mm` time. */
export const stampOf = (day, time) => `${day} ${time || DEFAULT_TIME}:00`

/** The half-hour slots of a day, `00:00` … `23:30` (decision 6). */
export const timeSlots = () => Array.from({ length: 48 }, (_, index) => {
  const hour = String(Math.floor(index / 2)).padStart(2, '0')
  return `${hour}:${index % 2 === 0 ? '00' : '30'}`
})

/** The first day a fixed campaign can be scheduled for: tomorrow (today's `getMinDate`). */
export const minScheduleDay = () => shiftDay(todayDay(), 1)

/** The first day a dynamic campaign can end on: today (main's `minDate={new Date()}`). */
export const minEndDay = () => todayDay()

/** The project's date format and whether it writes the hours on a 12-hour clock (as `ScheduleEditor` decides), from `useConfig()`. */
export const dateSettings = (configs) => ({
  dateFormat: getDateTimeFormats(configs?.dates_general_format?.value).dateFormat,
  is12Hours: !!configs?.general_hour_format?.value?.includes('hh:mm')
})

/** One slot written for the eye: `09:30`, or `9:30 AM` on a 12-hour clock. */
export const slotLabel = (slot, is12Hours, t) => {
  if (!is12Hours) return slot
  const hour = Number(slot.slice(0, 2))
  const half = hour < 12 ? t('AM', 'AM') : t('PM', 'PM')
  return `${hour % 12 === 0 ? 12 : hour % 12}:${slot.slice(3, 5)} ${half}`
}

/** The words of P/DatePicker. `clearable` adds «Clear» (the optional end date). */
export const pickerLabels = (t, { clearable = false } = {}) => ({
  title: t('SELECT_DATE', 'Select a date'),
  close: t('CLOSE', 'Close'),
  today: t('TODAY', 'Today'),
  goToToday: t('DATE_RANGE_GO_TO_TODAY', 'Go to today'),
  previousMonth: t('PREVIOUS_MONTH', 'Previous month'),
  nextMonth: t('NEXT_MONTH', 'Next month'),
  invalidDate: (format) => t('DATE_RANGE_INVALID', 'Enter a real date as _format_.').replace('_format_', () => format),
  outOfRange: t('CAMPAIGNS_DATE_UNAVAILABLE', 'That date is not available.'),
  ...(clearable ? { clear: t('CLEAR', 'Clear') } : {})
})

// ---- rules -------------------------------------------------------------------------------------------------------------------

const START_OF_DAY = '00:00:00'
// The last second of a day. A window or a date range that ends on a day includes the WHOLE day, so its end is this, not 00:00:00 (which
// left out every order placed during the day it names).
const END_OF_DAY = '23:59:59'

/** The stamp the API takes for the first second of a `YYYY-MM-DD` day, or null. */
export const startOfDay = (day) => (day ? `${day} ${START_OF_DAY}` : null)

/** The stamp the API takes for the last second of a `YYYY-MM-DD` day, or null. */
export const endOfDay = (day) => (day ? `${day} ${END_OF_DAY}` : null)

/** The `YYYY-MM-DD` day of a stored stamp, or null. */
export const dayOfStamp = (stamp) => (typeof stamp === 'string' && stamp.length >= 10 ? stamp.slice(0, 10) : null)

// The operator a new rule starts on: the one most audiences want. The numbers and dates start empty, so nothing counts until chosen.
const DEFAULT_OPERATORS = { count: '>=', money: '>=', entity: '=', birthday: '<=' }
const DEFAULT_DATE_OPERATORS = { user_created_at: '>=', user_last_order_at: '<', user_last_open_cart_at: '>=' }

/** A new, unfinished rule of a type of RULE_TYPES (`rule`). No key is null: a key that is not set is not there. */
export const newRule = (rule) => {
  if (rule.kind === 'date') return { type: rule.type, date_condition: DEFAULT_DATE_OPERATORS[rule.type] ?? '<' }
  return { type: rule.type, condition: rule.birthday ? DEFAULT_OPERATORS.birthday : DEFAULT_OPERATORS[rule.kind] }
}

const wholeInRange = (value, min, max) => {
  const number = present(value) ? Number(value) : NaN
  return Number.isInteger(number) && number >= min && number <= (max ?? Infinity)
}

// The most days back the API takes («days» and «max_days»)
const MAX_DAYS = 3650

/**
 * Why the date of a rule (or the window of its orders) is not finished, or null. `relative`: the audience counts back from the moment it
 * is taken (`days` / `max_days`); else the days are fixed (`date` / `max_date`).
 */
const dateProblem = (condition, relative) => {
  if (!present(condition.date_condition)) return 'operator'
  const range = condition.date_condition === '><'
  if (relative) {
    if (!wholeInRange(condition.days, 1, MAX_DAYS)) return range ? 'days_range' : 'days'
    if (range) {
      if (!wholeInRange(condition.max_days, 0, MAX_DAYS)) return 'days_range'
      if (Number(condition.max_days) >= Number(condition.days)) return 'days_order'
    }
    return null
  }
  if (!present(condition.date)) return range ? 'range' : 'date'
  if (range) {
    if (!present(condition.max_date)) return 'range'
    // the whole instant, not the day: a single day (from 00:00:00 to 23:59:59) is a real range
    if (String(condition.max_date) <= String(condition.date)) return 'range_order'
  }
  return null
}

/**
 * Why a rule is not finished, or null: `operator` (nothing chosen), `number` (a whole number is missing or out of its limits),
 * `number_range` (a between with half its numbers), `number_order` (the second number is not above the first), `entity` (nothing
 * picked), `date` / `range` (a fixed date, or both ends of a fixed range, missing), `range_order` (the end is not after the start),
 * `days` / `days_range` (the days of a dynamic audience missing), `days_order` (the near end is not under the far one) or `unknown`
 * (a type this form cannot edit). `audience` is `fixed`, `dynamic` or empty (counted as fixed: it only chooses between dates and days).
 */
export const ruleProblem = (condition, audience) => {
  const rule = ruleOf(condition?.type)
  if (!rule) return 'unknown'
  const relative = audience === 'dynamic'

  if (rule.kind === 'date') return dateProblem(condition, relative)

  if (!present(condition.condition)) return 'operator'

  if (rule.kind === 'entity') {
    if (!wholeInRange(condition.value, 1)) return 'entity'
  } else {
    const value = present(condition.value) ? Number(condition.value) : NaN
    // a count is never negative, «less than 0» is never a rule (main cleared it), and a birthday is within a year
    const min = condition.condition === '<' && !rule.birthday ? 1 : 0
    if (!wholeInRange(value, min, rule.birthday ? 365 : undefined)) return 'number'
    if (condition.condition === '><') {
      if (!present(condition.max_value)) return 'number_range'
      if (!wholeInRange(condition.max_value, min, rule.birthday ? 365 : undefined)) return 'number'
      if (Number(condition.max_value) <= value) return 'number_order'
    }
  }

  // the optional window over the orders: absent is fine, begun has to be finished
  if (rule.window && present(condition.date_condition)) return dateProblem(condition, relative)
  return null
}

/**
 * The dates of a rule when the audience changes between fixed and dynamic: a fixed audience writes days of the calendar, a dynamic one
 * counts days back, and the two are never mixed in a request. Rows of the other kind lose their dates (the operator stays), so they
 * ask for them again. Rows are copied; the same list comes back when nothing changes.
 */
export const convertRulesForAudience = (rows, from, to) => {
  if ((from === 'dynamic') === (to === 'dynamic')) return rows
  return rows.map(row => {
    if (!present(row?.date_condition)) return row
    const { date, max_date: maxDate, days, max_days: maxDays, ...rest } = row
    return rest
  })
}

/**
 * The checks the form keeps for a FIXED audience: a date written as an exact instant (`=` or `<>`) is never what a person means. The
 * API takes it, and the dates the form writes are «since», «before» and «between», so this only guards a row that arrives some other
 * way. An id rule's `=` is its main operator, and `>` over a window is a start: neither is a problem.
 */
export const fixedOperatorProblem = (condition) => {
  if (condition?.date_condition === '=' || condition?.date_condition === '<>') return 'date'
  return null
}

/**
 * The identity of a list of rules, for comparing the one that was counted with the one in the form. The controller deletes the keys
 * that are null IN PLACE before it counts (`getAudience`), so null keys and the order of the keys do not count.
 */
export const conditionsKey = (conditions) => JSON.stringify(
  cleanConditions(conditions).map(condition => Object.keys(condition).sort().map(key => [key, condition[key]]))
)

/**
 * The identity of what the audience is asked of: the rules and the business limit. What the controller counted is compared with what
 * the form holds by this key, so a count is only shown for the audience it was taken for.
 */
export const audienceKey = (conditions, businesses, exclude) => `${conditionsKey(conditions)}|${businessesKey(businesses, exclude)}`

// ---- the draft ---------------------------------------------------------------------------------------------------------------

/**
 * The draft of the campaign, read from the controller's state. `extra` is what only the form knows: `when` (`asap` | `later`, which
 * lives in the form so it survives a change of channel or section, M-CA12), `scheduledTime` / `endTime` (a time can be chosen before
 * its day), `conditions` (the rows of the form, the unfinished ones included) and `isConfigured` (what the channel editor reported:
 * `true`, `false`, or `null` while unknown).
 */
export const toDraft = (formState, contactState, extra = {}) => {
  const changes = formState?.changes || {}
  const contact = contactState?.changes || {}
  // the message is mirrored in two states in add mode; the form state is the one the next POST is built from
  const pick = (name) => text(changes.contact_data?.[name] ?? contact.contact_data?.[name])

  const scheduledAt = present(changes.scheduled_at) ? changes.scheduled_at : null
  const endAt = present(changes.end_at) ? changes.end_at : null
  const conditions = extra.conditions ?? changes.conditions
  const when = extra.when === 'asap' || extra.when === 'later' ? extra.when : (scheduledAt ? 'later' : 'asap')

  return {
    name: text(changes.name),
    channel: changes.contact_type || contact.contact_type || '',
    audience: changes.audience_type === 'fixed' || changes.audience_type === 'dynamic' ? changes.audience_type : '',
    conditions: Array.isArray(conditions) ? conditions : [],
    // the limit to businesses: the ids and whether they are the ones LEFT OUT; no ids is «all businesses»
    businesses: { ids: businessIdsOf(changes.businesses), exclude: changes.exclude_businesses === true },
    // how many customers the audience reaches NOW, or null when it is not known or not fresh (the form decides)
    reach: typeof extra.reach === 'number' && Number.isFinite(extra.reach) ? extra.reach : null,
    title: pick('title'),
    body: pick('body'),
    when,
    scheduledAt,
    scheduledTime: splitStamp(scheduledAt).time ?? extra.scheduledTime ?? DEFAULT_TIME,
    enabled: changes.enabled === undefined ? true : !!changes.enabled,
    endAt,
    endTime: splitStamp(endAt).time ?? extra.endTime ?? DEFAULT_TIME,
    isConfigured: extra.isConfigured === undefined ? null : extra.isConfigured
  }
}

/** The first rule of the draft that is not finished, or null. */
export const incompleteRule = (draft) => (draft?.conditions || []).find(condition => ruleProblem(condition, draft.audience)) || null

/**
 * What stops «Send», in the order of the form (ids; the caller writes them with `t`): `name`, `channel`, `setup`, `audience`, `title`,
 * `body`, `schedule_date`, `end_date`, `rules`, `rule_incomplete`, `rule_fixed_operator`, `no_match`. The API refuses a campaign without
 * a name, without a rule, dynamic without an end date, and a fixed one whose rules reach nobody (`no_match`: the reach is known and 0;
 * a dynamic audience may be empty now, people match later).
 */
export const missingForSend = (draft) => {
  const missing = []
  if (!hasText(draft.name)) missing.push('name')
  if (!draft.channel) missing.push('channel')
  else if (draft.isConfigured === false) missing.push('setup')
  if (!draft.audience) missing.push('audience')
  if (!hasText(draft.title)) missing.push('title')
  if (!hasText(draft.body)) missing.push('body')
  if (draft.audience === 'fixed' && draft.when === 'later' && !draft.scheduledAt) missing.push('schedule_date')
  if (draft.audience === 'dynamic' && !draft.endAt) missing.push('end_date')
  const conditions = draft.conditions || []
  if (conditions.length === 0) missing.push('rules')
  if (conditions.some(condition => ruleProblem(condition, draft.audience))) missing.push('rule_incomplete')
  if (draft.audience === 'fixed' && conditions.some(condition => fixedOperatorProblem(condition))) missing.push('rule_fixed_operator')
  if (draft.audience === 'fixed' && conditions.length > 0 && draft.reach === 0) missing.push('no_match')
  return missing
}

/**
 * What the one button does: `send` (fixed, as soon as possible: the confirmation applies), `schedule` (fixed, later) or `create`
 * (dynamic, or no audience yet).
 */
export const actionOf = (draft) => {
  if (draft.audience !== 'fixed') return 'create'
  return draft.when === 'later' ? 'schedule' : 'send'
}

/**
 * The overrides of the one POST (M-CA13): only the fields of the chosen audience, and `enabled` always (auditor #6). A key set to
 * `undefined` is dropped from the body by the controller, so a value the form still holds (a scheduled date of a campaign turned
 * dynamic, an end date of a fixed one) never travels. The business limit rides along (no ids is «all businesses»: neither key goes) and
 * `force: true` only when the person confirmed «Send anyway» to an audience of more than 10,000.
 */
export const buildOverrides = (draft, { force = false } = {}) => {
  const limit = draft.businesses?.ids?.length > 0
    ? { businesses: draft.businesses.ids, exclude_businesses: draft.businesses.exclude === true }
    : { businesses: undefined, exclude_businesses: undefined }
  const forced = force ? { force: true } : {}
  if (draft.audience === 'fixed') {
    const when = draft.when === 'later'
      ? { scheduled_at: draft.scheduledAt || undefined, status: 'scheduled' }
      : { scheduled_at: undefined, status: 'pending' }
    return { end_at: undefined, enabled: true, ...when, ...limit, ...forced }
  }
  if (draft.audience === 'dynamic') {
    return { scheduled_at: undefined, status: 'pending', end_at: draft.endAt || undefined, enabled: draft.enabled !== false, ...limit, ...forced }
  }
  return { ...limit, ...forced }
}

// ---- what the API refused ------------------------------------------------------------------------------------------------------
// A refusal carries `result` (the messages, already translated by the API) and `error_codes` (one per message). The text is the API's;
// the code says WHERE it belongs: the field, the rule, the audience, the delivery… or a dialog.

/** The code the API answers when a fixed audience has more than 10,000 customers and the request was not forced. */
export const AUDIENCE_TOO_LONG = 'marketing_campaign.audience_too_long'

/** The code the API answers when a fixed audience reaches nobody. `force` does not get past it. */
export const AUDIENCE_EMPTY = 'marketing_campaign.audience_empty'

/**
 * Where an `error_code` belongs: `{ section, index? }`. `section` is `force` (the confirmation of a large audience), `audience`
 * (the audience reaches nobody), `rules` (with `index`: the position in the list that was sent), `businesses`, `name`, `channel`,
 * `delivery`, `message`, or `general` (anything else: shown as the API wrote it, in the dialog). Codes are compared by prefix, never
 * whole (`conditions.2.condition.in`, `conditions.2.condition.app\\rules\\…`).
 */
export const errorTarget = (code) => {
  const text = String(code ?? '').toLowerCase()
  if (text === AUDIENCE_TOO_LONG) return { section: 'force' }
  if (text === AUDIENCE_EMPTY) return { section: 'audience' }
  const rule = /^conditions\.(\d+)\./.exec(text)
  if (rule) return { section: 'rules', index: Number(rule[1]) }
  if (/^conditions(\.|$)/.test(text)) return { section: 'rules' }
  if (/^(businesses|exclude_businesses)(\.|$)/.test(text)) return { section: 'businesses' }
  if (/^audience_type(\.|$)/.test(text)) return { section: 'audience' }
  if (/^name(\.|$)/.test(text)) return { section: 'name' }
  if (/^contact_type(\.|$)/.test(text) || /^marketing_campaign\.(email|sms|notification)_settings_missing$/.test(text)) return { section: 'channel' }
  if (/^(end_at|scheduled_at|status|enabled)(\.|$)/.test(text)) return { section: 'delivery' }
  if (/^contact_data(\.|$)/.test(text)) return { section: 'message' }
  return { section: 'general' }
}

const messageList = (error) => {
  if (typeof error === 'string') return error.trim() ? [error] : []
  if (!Array.isArray(error)) return []
  return error.flat(Infinity).filter(item => typeof item === 'string' && item.trim())
}

/**
 * What a refusal says, sorted by where it belongs: `{ force, general, sections, rules }`.
 *   - `force`: the only thing the API objected to is the size of the audience: the form asks «Send anyway»;
 *   - `general`: messages that go in the dialog (no code, no match, or codes that do not line up with the messages);
 *   - `sections`: `{ name: [text], channel: [...], audience: [...], businesses: [...], delivery: [...], message: [...] }`;
 *   - `rules`: `{ general: [text], byIndex: { 2: [text] } }` for the rules, by position in the list that was sent.
 * The messages and the codes line up one to one when the API validates; when they do not, everything goes to `general`.
 */
export const readFailure = (error, codes) => {
  const messages = messageList(error)
  const list = Array.isArray(codes) ? codes.filter(code => typeof code === 'string') : []
  const result = { force: false, general: [], sections: {}, rules: { general: [], byIndex: {} } }
  if (list.length === 0 || list.length !== messages.length) {
    // the only code is the one of a large audience: ask, whatever the text
    if (list.length > 0 && list.every(code => code === AUDIENCE_TOO_LONG)) result.force = true
    else result.general = messages
    return result
  }
  list.forEach((code, position) => {
    const target = errorTarget(code)
    const text = messages[position]
    if (target.section === 'force') {
      result.force = true
    } else if (target.section === 'general') {
      result.general.push(text)
    } else if (target.section === 'rules') {
      if (target.index === undefined) result.rules.general.push(text)
      else result.rules.byIndex[target.index] = [...(result.rules.byIndex[target.index] || []), text]
    } else {
      result.sections[target.section] = [...(result.sections[target.section] || []), text]
    }
  })
  // «Send anyway» only answers a refusal that is nothing else
  const others = result.general.length + Object.keys(result.sections).length + result.rules.general.length + Object.keys(result.rules.byIndex).length
  if (others > 0) result.force = false
  return result
}

/** Whether any field holds a value (name, title, body, a rule, a date): the form is dirty. A choice alone is not typing. */
export const isDirty = (draft) => !!(
  draft && (
    text(draft.name).trim() !== '' ||
    hasText(draft.title) ||
    hasText(draft.body) ||
    (draft.conditions || []).length > 0 ||
    present(draft.scheduledAt) ||
    present(draft.endAt)
  )
)
