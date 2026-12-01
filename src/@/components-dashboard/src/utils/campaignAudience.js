// The audience of a marketing campaign as the API takes it. Pure helpers shared by the controller (what travels) and the create form
// (what is counted and compared). Nothing here mutates its input: the form keeps the rows it draws, the request gets copies.

// The only keys of a condition the API stores; every other key (an id, a timestamp the API sent back) is dropped
const CONDITION_KEYS = ['type', 'condition', 'value', 'max_value', 'date_condition', 'date', 'max_date', 'days', 'max_days']

// The API validates a key that is present with a null value (only `max_date` accepts it), so a blank key must not travel
const isBlank = (value) => value === null || value === undefined || value === ''

/**
 * One condition as it travels: only the keys the API stores, with no null, undefined or empty key. A copy; the row is not touched.
 * A bound is a fixed date or relative days, never both: `days` / `max_days` win, as they do in the API.
 */
export const cleanCondition = (condition) => {
  if (!condition || typeof condition !== 'object' || Array.isArray(condition)) return {}
  const clean = {}
  CONDITION_KEYS.forEach(key => {
    if (!isBlank(condition[key])) clean[key] = condition[key]
  })
  if ('days' in clean) delete clean.date
  if ('max_days' in clean) delete clean.max_date
  return clean
}

/** The conditions as they travel: an array of clean copies (anything that is not an array is `[]`). */
export const cleanConditions = (conditions) => (
  Array.isArray(conditions) ? conditions.filter(item => item && typeof item === 'object').map(cleanCondition) : []
)

/**
 * The ids of a list of businesses: ids as they are, or the `{ id, name, slug }` objects the API sends back. Whole numbers only, no
 * repeats (the API refuses a repeated id).
 */
export const businessIdsOf = (list) => {
  const ids = []
  ;(Array.isArray(list) ? list : []).forEach(item => {
    const id = Number(item !== null && typeof item === 'object' ? item.id : item)
    if (Number.isInteger(id) && id > 0 && !ids.includes(id)) ids.push(id)
  })
  return ids
}

/**
 * The business limit of a request: `{}` for «all businesses» (an empty list, whatever the mode), else `businesses` (an array, not its
 * JSON text) and `exclude_businesses`.
 */
export const businessesBody = (businesses, exclude) => {
  const ids = businessIdsOf(businesses)
  return ids.length > 0 ? { businesses: ids, exclude_businesses: exclude === true } : {}
}

/** The key of a business limit, for comparing the one that was counted with the one in the form. Empty for «all businesses». */
export const businessesKey = (businesses, exclude) => {
  const body = businessesBody(businesses, exclude)
  return body.businesses ? JSON.stringify([body.businesses, body.exclude_businesses]) : ''
}
