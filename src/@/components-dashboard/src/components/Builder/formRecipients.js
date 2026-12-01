export const FORM_RECIPIENT_LIMIT = 10

export const formRecipientEmail = (value) => value.trim().toLowerCase()

export const isFormRecipientEmail = (value) => value.length <= 254 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u.test(value)

export const formRecipientSettings = (value) => ({
  include_store: value?.include_store !== false,
  emails: Array.isArray(value?.emails) ? value.emails : []
})

export const validFormRecipients = ({ include_store: includeStore, emails }) => (
  (includeStore || emails.length > 0) &&
  emails.length <= FORM_RECIPIENT_LIMIT &&
  new Set(emails.map(formRecipientEmail)).size === emails.length &&
  emails.every(isFormRecipientEmail)
)
