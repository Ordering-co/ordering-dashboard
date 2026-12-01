/**
 * «What's new»: the features the dashboard announces on the Home, newest first, and the «New» tag their page gets in
 * the sidebar while the announcement runs. Announcing a feature is adding an entry here; the Home and the sidebar need no change.
 *
 * Each entry:
 *  - `id`: stable; the dismissal is kept under it.
 *  - `texts(t)`: the card's `title`, `description` and `action`, through the translator of useLanguage (literal keys, so the
 *    catalog generator finds them).
 *  - `url`: where its button leads; the card shows only when the person's level can open it. The sidebar item with this url
 *    gets the «New» tag.
 *  - `until` (`YYYY-MM-DD`, inclusive, UTC): after it the card and the tag go by themselves.
 *  - `when(context)`: whether this project offers it; `context` is what the hook knows (see `useFeatureAnnouncements`):
 *    `googleActions` and `connectPosMenuSync`.
 */
export const FEATURE_ANNOUNCEMENTS = [
  {
    // delivery zones can charge a base price plus a fee per km or by tiers (Stores → delivery zone editor)
    id: 'delivery_distance_pricing',
    texts: (t) => ({
      title: t('FEATURE_DISTANCE_PRICING_TITLE', 'Delivery pricing by distance'),
      description: t('FEATURE_DISTANCE_PRICING_DESCRIPTION', 'Charge a base price plus a fee per extra km or by tiers, from a single delivery zone.'),
      action: t('FEATURE_SET_IT_UP', 'Set it up')
    }),
    url: '/stores/list',
    until: '2027-02-28',
    when: () => true
  },
  {
    // merchants turn Invite and earn on from Marketing → Referral program
    id: 'referral_program',
    texts: (t) => ({
      title: t('FEATURE_REFERRAL_TITLE', 'Invite and earn'),
      description: t('FEATURE_REFERRAL_DESCRIPTION', 'Choose what a customer and their friend receive, then turn the referral program on.'),
      action: t('FEATURE_SET_IT_UP', 'Set it up')
    }),
    url: '/marketing/referrals',
    // Same window as the other Home cards. Marketing can change it before this draft is merged.
    until: '2027-02-28',
    // The page itself is limited to administrator level 0 (App.js). No extra project flag.
    when: () => true
  },
  {
    // #579: Deliverect is no longer a «Book setup call» card on POS & menu sync; its integration connects like any other POS
    id: 'deliverect_pos',
    texts: (t) => ({
      title: t('FEATURE_DELIVERECT_TITLE', 'Deliverect'),
      description: t('FEATURE_DELIVERECT_DESCRIPTION', 'Connect your stores to Deliverect yourself from POS & menu sync. No setup call needed.'),
      action: t('FEATURE_SET_IT_UP', 'Set it up')
    }),
    url: '/connect/pos-menu',
    until: '2027-02-28',
    // without POS & menu sync the page sends the person back to the Home (App.js)
    when: ({ connectPosMenuSync }) => connectPosMenuSync === true
  },
  {
    id: 'whatsapp_bots',
    texts: (t) => ({
      title: t('CONNECT_WHATSAPP_BOTS', 'WhatsApp bots'),
      description: t('FEATURE_WHATSAPP_BOTS_DESCRIPTION', 'Take orders on WhatsApp through a guided chat that finishes on your website.'),
      action: t('FEATURE_SET_IT_UP', 'Set it up')
    }),
    url: '/connect/whatsapp-bots',
    until: '2027-02-28',
    when: () => true
  },
  {
    id: 'order_with_google',
    texts: (t) => ({
      title: t('ORDER_WITH_GOOGLE', 'Order with Google'),
      description: t('FEATURE_ORDER_WITH_GOOGLE_DESCRIPTION', 'Show an “Order online” button for your stores on Google Search and Maps.'),
      action: t('FEATURE_SET_IT_UP', 'Set it up')
    }),
    url: '/connect/order-with-google',
    until: '2027-02-28',
    when: ({ googleActions }) => googleActions?.can_activate === true
  }
]

// Sidebar-only announcement. Set the expiry to 30 days after the Sites & apps rollout.
const SIDEBAR_ANNOUNCEMENTS = [
  { url: '/builder', until: '2026-12-25', when: () => true }
]

const isRunning = (announcement, now) => !announcement.until || now <= Date.parse(`${announcement.until}T23:59:59Z`)

/**
 * The announcements running for this project and person, newest first: not past `until`, offered (`when`), with a page the
 * person can open (`canOpen(url)`) and not dismissed.
 */
export const getActiveAnnouncements = ({ now = Date.now(), context = {}, canOpen = () => true, dismissed = [], list = FEATURE_ANNOUNCEMENTS } = {}) =>
  list.filter(announcement =>
    isRunning(announcement, now) &&
    announcement.when(context) &&
    canOpen(announcement.url) &&
    !dismissed.includes(announcement.id))

/**
 * The urls whose sidebar item carries «New»: every running and offered announcement, dismissed or not (dismissing hides the
 * Home card, the tag stays until `until`).
 */
export const getNewFeatureUrls = ({ now = Date.now(), context = {}, list = [...FEATURE_ANNOUNCEMENTS, ...SIDEBAR_ANNOUNCEMENTS] } = {}) =>
  list.filter(announcement => isRunning(announcement, now) && announcement.when(context)).map(announcement => announcement.url)
