import { buildBusinessDetailPath } from '../../../../../utils/commandPaletteBusinesses'

const POS_NAMES = { square: 'Square', toast: 'Toast', clover: 'Clover' }

const withoutQuery = (path) => String(path ?? '').split('?')[0]

/**
 * The launch checklist of a restaurant demo. Pure: it returns what each row is and where it leads; the
 * component writes the words. `canOpen` is Home's own (the menu and the route guard decide), so a row only links to a
 * destination the person can open. A row with `path: null` has no action.
 *
 * Only two rows are known done: the demo (always) and the menu (when it is not waiting for the customer, or when the store
 * already has products of its own: `hasMenu`). «Try a demo order» is done once the business has a test order. The rest are not persisted in this release, so they stay open.
 * `session` may be null (the data was deleted after the demo was applied): the defaults are «menu imported», no answers.
 */
export const buildChecklist = ({ session, business, hasTestOrder = false, hasMenu = false, canOpen = () => false, bookingUrl = null, menuBusy = false } = {}) => {
  const answers = session?.answers || {}
  const fulfill = Array.isArray(answers.fulfill) ? answers.fulfill : []
  // `menuBusy`: a late menu is being added (or failed): the menu is not in yet even though the session says imported.
  // `hasMenu`: the owner already put products in the store, so a pending session menu no longer blocks the menu or the test order.
  const sessionPending = session?.menu?.status === 'pending' && !hasMenu
  const menuPending = sessionPending || menuBusy
  // A pending menu nobody asked for by email is not «our agent is on it»: the owner adds it from the dashboard (same as the notice).
  // With the email requested the row stays a «waiting» badge (LaunchChecklist draws no link on a waiting row); the import link is in the notice.
  const menuToAdd = sessionPending && session.menu.emailRequested !== true && !menuBusy
  const delivery = fulfill.length === 0 || fulfill.includes('delivery')
  const pos = answers.pos && answers.pos !== 'none' ? answers.pos : null

  const open = (path) => (canOpen(withoutQuery(path)) ? path : null)
  const detail = (extra) => (business?.id != null
    ? open(buildBusinessDetailPath(business.id, extra))
    : open('/stores/list'))

  return [
    { id: 'built', done: true },
    { id: 'menu', done: !menuPending, waiting: menuPending && !menuToAdd, ...(menuToAdd && { path: open('/connect/importers') || open('/stores/products') }) },
    { id: 'test_order', done: hasTestOrder, waiting: menuPending && !hasTestOrder, action: hasTestOrder || menuPending ? null : 'test-order' },
    { id: 'payments', done: false, path: detail({ section: 'payment_methods' }) },
    ...(delivery ? [{ id: 'zones', done: false, path: detail({ section: 'delivery_pickup_more', tab: 'delivery' }) }] : []),
    ...(pos ? [{ id: 'pos', done: false, pos, posName: POS_NAMES[pos] || null, path: open('/connect/pos-menu') || open('/settings') }] : []),
    { id: 'team', done: false, path: open('/users/business-owners?add=1') },
    { id: 'live', done: false, action: bookingUrl ? 'book' : null }
  ]
}
