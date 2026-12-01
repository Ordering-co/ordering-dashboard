// the words of the modals' tab that both the list and the editor say. Each text is `t(KEY, 'Default')` so
// `pnpm i18n:generate` finds it; the values (`app`, `offer`, `delay`…) are the schema's.

export const templateLabel = (template, t) => ({
  app: t('BUILDER_MODALS_TEMPLATE_APP', 'App with discount'),
  offer: t('BUILDER_MODALS_TEMPLATE_OFFER', 'Promotion or coupon'),
  announcement: t('BUILDER_MODALS_TEMPLATE_ANNOUNCEMENT', 'Announcement')
}[template] || '')

export const templateHelp = (template, t) => ({
  app: t('BUILDER_MODALS_TEMPLATE_APP_HELP', 'Takes people to the App Store or Google Play, by phone. On a computer, a QR code.'),
  offer: t('BUILDER_MODALS_TEMPLATE_OFFER_HELP', 'An image, the offer and a code to copy or a link to it.'),
  announcement: t('BUILDER_MODALS_TEMPLATE_ANNOUNCEMENT_HELP', 'Special hours, news or catering, with a button.')
}[template] || '')

export const appNeedsSetup = (t) => t('BUILDER_MODALS_APP_NEEDS_SETUP', 'Set up the app in Settings › Your app.')

/** The status of a modal as the list says it. `family` is the Status family. */
export const stateLabel = (state, t) => ({
  draft: { family: 'cancel', label: t('BUILDER_MODALS_STATE_DRAFT', 'Draft') },
  scheduled: { family: 'pending', label: t('BUILDER_MODALS_STATE_SCHEDULED', 'Scheduled') },
  ended: { family: 'cancel', label: t('BUILDER_MODALS_STATE_ENDED', 'Ended') },
  active: { family: 'done', label: t('BUILDER_MODALS_STATE_ACTIVE', 'Active') }
}[state])

export const triggerLabel = (trigger, t) => ({
  on_enter: t('BUILDER_MODALS_TRIGGER_ON_ENTER', 'As soon as they arrive'),
  delay: t('BUILDER_MODALS_TRIGGER_DELAY', 'After some seconds'),
  scroll: t('BUILDER_MODALS_TRIGGER_SCROLL', 'After scrolling'),
  exit_intent: t('BUILDER_MODALS_TRIGGER_EXIT', 'When they try to leave (computer)')
}[trigger] || trigger)

export const frequencyLabel = (frequency, t) => ({
  visitor: t('BUILDER_MODALS_FREQUENCY_VISITOR', 'Once per visitor'),
  session: t('BUILDER_MODALS_FREQUENCY_SESSION', 'Once per session'),
  days_7: t('BUILDER_MODALS_FREQUENCY_DAYS_7', 'Every 7 days')
}[frequency] || frequency)

export const devicesLabel = (devices, t) => ({
  all: t('BUILDER_MODALS_DEVICES_ALL', 'All devices'),
  mobile: t('BUILDER_MODALS_DEVICES_MOBILE', 'Phones'),
  desktop: t('BUILDER_MODALS_DEVICES_DESKTOP', 'Computers')
}[devices] || devices)

export const targetLabel = (target, t) => ({
  app_store: t('BUILDER_MODALS_TARGET_APP', 'App Store or Google Play (by phone)'),
  promotions: t('BUILDER_MODALS_TARGET_PROMOTIONS', 'The promotions page (/promotions)'),
  url: t('BUILDER_MODALS_TARGET_URL', 'Another link')
}[target] || target)

/** What the list calls a modal: the name given to it, else its headline, else its template. */
export const modalName = (values, t) => values.name || values.title || templateLabel(values.template, t)

const pagesText = (values, t) => {
  const pages = [
    values.page_home && t('BUILDER_MODALS_PAGE_HOME', 'Home'),
    values.page_store && t('BUILDER_MODALS_PAGE_STORE', 'Store and menu'),
    values.page_other && t('BUILDER_MODALS_PAGE_OTHER', 'Other pages')
  ].filter(Boolean)
  if (pages.length === 3) return t('BUILDER_MODALS_PAGES_ALL', 'All pages')
  return pages.length ? pages.join(', ') : t('BUILDER_MODALS_PAGES_NONE', 'No pages')
}

const triggerText = (values, t) => {
  if (values.trigger === 'delay') return t('BUILDER_MODALS_WHEN_DELAY', 'After _n_ s').replace('_n_', values.delay_seconds)
  if (values.trigger === 'scroll') return t('BUILDER_MODALS_WHEN_SCROLL', 'At _n_% scroll').replace('_n_', values.scroll_percent)
  if (values.trigger === 'exit_intent') return t('BUILDER_MODALS_WHEN_EXIT', 'On exit intent')
  return t('BUILDER_MODALS_WHEN_ENTER', 'On arrival')
}

const devicesText = (devices, t) => ({
  all: t('BUILDER_MODALS_WHERE_ALL', 'Phone and computer'),
  mobile: t('BUILDER_MODALS_WHERE_MOBILE', 'Phone'),
  desktop: t('BUILDER_MODALS_WHERE_DESKTOP', 'Computer')
}[devices] || devices)

/** «When and where» of a list row: the trigger, the pages and, when it isn't every device, the devices. */
export const whenWhere = (values, t) => [triggerText(values, t), pagesText(values, t), values.devices === 'all' ? null : devicesText(values.devices, t)].filter(Boolean).join(' · ')

/** The one-line help of the text field: what its lines mean in a variant that reads them. */
export const textHelp = (values, t) => {
  if (values.template === 'app' && values.variant === 'b') return t('BUILDER_MODALS_TEXT_POINTS', 'Each line is a point of the list.')
  if (values.template === 'announcement' && values.variant === 'b') return t('BUILDER_MODALS_TEXT_ROWS', 'Each line is a row: day · hours.')
  return t('BUILDER_MODALS_TEXT_PLAIN', 'Plain text. It shows as you write it, in every language of the website.')
}

/** The words for a rule the model found broken (`validateSlot`'s codes). */
export const errorText = (error, t) => {
  if (!error) return undefined
  const { code, params = {} } = error
  if (code === 'too_long') return t('BUILDER_MODALS_ERROR_TOO_LONG', 'Use up to _max_ characters.').replace('_max_', params.max)
  if (code === 'link_missing') return t('BUILDER_MODALS_ERROR_LINK_MISSING', 'Add a link or clear the button text.')
  if (code === 'link') return t('BUILDER_MODALS_ERROR_LINK', 'Start with / for a page of the website, or with https:// for another site.')
  if (code === 'code') return t('BUILDER_MODALS_ERROR_CODE', 'Use only letters, numbers, - and _.')
  if (code === 'range') return t('BUILDER_MODALS_ERROR_RANGE', 'Enter a number from _min_ to _max_.').replace('_min_', params.min).replace('_max_', params.max)
  if (code === 'before_start') return t('BUILDER_MODALS_ERROR_BEFORE_START', 'The end can’t be before the start.')
  if (code === 'api') return t('BUILDER_MODALS_ERROR_API', 'The website didn’t take this value. Change it and save again.')
  return t('BUILDER_MODALS_ERROR_FORMAT', 'This doesn’t look right. Check it.')
}
