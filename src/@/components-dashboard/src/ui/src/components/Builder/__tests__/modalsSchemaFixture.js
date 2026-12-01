// the part of the website's schema (1.31.0) the Modals tab reads, written from the contract's table: `site.modals.m1…m3`
// with the same nodes in each slot, plus the app IDs the App template needs. The rules (`pattern`, `max_length`) are copied from the
// website's own product.schema.json (`site.modals.m1`). The real schema comes from the website; this is a test copy.

const node = (type, value, engine = {}, editor = {}) => ({
  $type: type,
  $value: value,
  $extensions: { 'co.ordering': engine, 'co.ordering.editor': editor }
})

const option = (value, values) => node('option', value, { options: values })

const slot = () => ({
  enabled: node('boolean', false),
  name: node('string', '', { max_length: 60 }),
  template: option('none', ['none', 'app', 'offer', 'announcement']),
  variant: option('a', ['a', 'b']),
  image: node('image', '', {}, { control: 'image' }),
  eyebrow: node('string', '', { max_length: 40 }),
  title: node('string', '', { max_length: 120 }),
  text: node('string', '', { max_length: 600 }),
  cta_label: node('string', '', { max_length: 40 }),
  cta_target: option('url', ['app_store', 'promotions', 'url']),
  cta_url: node('string', '', { pattern: '^(https?://[!-\\[\\]-~]+|/(?![/\\\\])[!-\\[\\]-~]*)$' }),
  code: node('string', '', { max_length: 40, pattern: '^[A-Za-z0-9_-]+$' }),
  trigger: option('on_enter', ['on_enter', 'delay', 'scroll', 'exit_intent']),
  delay_seconds: node('number', 5, {}, { min: 0, max: 120 }),
  scroll_percent: node('number', 50, {}, { min: 10, max: 100 }),
  page_home: node('boolean', true),
  page_store: node('boolean', true),
  page_other: node('boolean', false),
  devices: option('all', ['all', 'mobile', 'desktop']),
  only_without_app: node('boolean', false),
  frequency: option('visitor', ['visitor', 'session', 'days_7']),
  starts_on: node('string', '', { max_length: 10, pattern: '^\\d{4}-\\d{2}-\\d{2}$' }),
  ends_on: node('string', '', { max_length: 10, pattern: '^\\d{4}-\\d{2}-\\d{2}$' })
})

/** `site.modals` of the schema; `withModals: false` is a website that doesn't publish them yet. */
export const modalsSchema = ({ withModals = true, groups = [] } = {}) => ({
  site: {
    name: node('string', '', { max_length: 60 }, { label: { default: 'Website name' }, control: 'text', group: 'name_description' }),
    smart_banner: {
      apple_id: node('string', '', { pattern: '^\\d{6,12}$' }, { label: { default: 'App Store app ID' }, control: 'text' }),
      android_id: node('string', '', {}, { label: { default: 'Google Play app ID' }, control: 'text' })
    },
    ...(withModals ? { modals: { m1: slot(), m2: slot(), m3: slot() } } : {})
  },
  editor: {
    sections: [
      { key: 'site', store: 'site', label: { default: 'Website' }, groups: [{ key: 'name_description', label: { default: 'Name' }, paths: ['site.name'] }, ...groups] }
    ]
  }
})

/** Saved settings (`product.settings`) for the three slots. */
export const modalsSettings = (m1, m2, m3, extra = {}) => ({
  ...extra,
  modals: { ...(m1 ? { m1 } : {}), ...(m2 ? { m2 } : {}), ...(m3 ? { m3 } : {}) }
})
