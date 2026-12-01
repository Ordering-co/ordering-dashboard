import React, { useContext, useId, useRef } from 'react'

import { useLanguage } from '../../../../../index'
import { ConfigFileContext } from '../../../contexts/ConfigFileContext'
import { Mail } from '../../Shared/Icon'
import { ArrivalHeader } from './ArrivalHeader'
import { DemoCard } from './DemoCard'
import { LaunchChecklist } from './LaunchChecklist'
import { MarketplaceStoresCard } from './MarketplaceStoresCard'
import { MenuUpdateNotice } from './MenuUpdateNotice'
import { LiveOrdersCard } from './LiveOrdersCard'
import { TestOrderCard } from './TestOrderCard'
import { WebsitePreviewCard } from './WebsitePreviewCard'
import { isTestOrder } from '../../../../../utils/onboardingTestOrder'
import { readBrand } from './brand'
import { buildChecklist } from './checklist'
import { useTestOrders } from './useTestOrders'
import '../HomePage/blocks.css'
import './onboarding-arrival.css'

/**
 * The booking page of «Talk to a launch specialist» and «Plan launch»: `onboarding.booking_url` of `src/config.json`, and
 * until it has one, the `trial_extension.booking_url` the trial offer already uses. Only an https link is opened.
 */
export const getBookingUrl = (configFile) => {
  const value = configFile?.onboarding?.booking_url || configFile?.trial_extension?.booking_url
  try {
    return new URL(value).protocol === 'https:' ? String(value) : null
  } catch {
    return null
  }
}

const IMPORTERS_PATH = '/connect/importers'
const PRODUCTS_PATH = '/stores/products'
const isPlainClick = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/** The import link of the pending-menu notice: a real anchor that navigates in-app on a plain click. */
const MenuAction = ({ menuPath, onNavigate }) => (
  <div className='odc-arrival-notice-actions'>
    <a
      className='odc-btn'
      data-variant='secondary'
      data-size='md'
      href={menuPath.path}
      onClick={(event) => {
        if (event.defaultPrevented || !isPlainClick(event) || !onNavigate) return
        event.preventDefault()
        onNavigate(menuPath.path)
      }}
    >
      {menuPath.label}
    </a>
  </div>
)

/** `:email:` inside the sentence in its own left-to-right node, as the figures are. */
const withEmail = (template, email) => template.split(':email:').flatMap((part, index) => (index === 0
  ? [part]
  : [<bdi key={index} dir='ltr' className='odc-mono'>{email}</bdi>, part]))

/**
 * The arrival screen of a project that comes from the website onboarding (restaurant): the demo is ready.
 * It replaces Home's setup guide, announcements, today's figures and sales split; Home keeps its header and support.
 * `arrival` is the `useOnboardingArrival()` result with `status: 'ready'`; `session` may be null (the data was deleted after
 * the demo was applied), and then the defaults are an imported menu and no answers.
 */
export const OnboardingArrival = ({ arrival, canOpen, onNavigate }) => {
  const [, t] = useLanguage()
  const configFile = useContext(ConfigFileContext)?.[0]
  const titleId = useId()
  const testOrderHeading = useRef(null)

  const { session, business, websiteUrl, menuUpdate, marketplace } = arrival
  // A marketplace: the title is the marketplace's, `business` is the sample store to try (the first one with a menu), and the menu
  // is in when that store has one: the session's own menu is the marketplace's and stays pending.
  const title = marketplace ? session?.business?.name : business?.name
  // A late menu (contract v1.1) counts as not in yet while it is added or failed; the products reload when it is done. `skipped` does not count.
  const menuBusy = menuUpdate?.status === 'applying' || menuUpdate?.status === 'error'
  const email = session?.business?.email
  const bookingUrl = getBookingUrl(configFile)
  // Without an emailed request, the menu comes from the dashboard: the importers first, then adding products by hand.
  const menuPath = canOpen?.(IMPORTERS_PATH)
    ? { path: IMPORTERS_PATH, label: t('IMPORT_YOUR_MENU', 'Import your menu') }
    : canOpen?.(PRODUCTS_PATH) ? { path: PRODUCTS_PATH, label: t('ONBOARDING_ARRIVAL_MENU_ADD_PRODUCTS', 'Add your products') } : null
  // The products load unless the late menu is being added, so a menu the owner imported meanwhile is seen and unlocks the demo.
  const state = useTestOrders({ businessId: business?.id, enabled: !menuBusy })
  const sessionPending = marketplace ? !marketplace.stores.some(store => store.id === business?.id && store.hasMenu) : session?.menu?.status === 'pending'
  const ownMenu = sessionPending && state.products.status === 'ready' && state.products.items.length > 0
  const menuPending = (sessionPending && !ownMenu) || menuBusy
  // The pending notice waits for the products read, so it does not flash on a store that already has a menu.
  const productsKnown = ['ready', 'error'].includes(state.products.status)
  const brand = readBrand(session?.branding?.color)

  // + a marketplace counts its sample store's menu; an own menu (products already in the store) also unlocks.
  const items = buildChecklist({ session: marketplace ? { ...session, menu: { ...session?.menu, status: sessionPending && !ownMenu ? 'pending' : 'imported' } } : session, business, hasTestOrder: state.orders.items.some(isTestOrder), hasMenu: ownMenu, canOpen, bookingUrl, menuBusy })

  const startTestOrder = () => {
    const heading = testOrderHeading.current
    heading?.scrollIntoView?.({ block: 'start' })
    heading?.focus()
  }

  return (
    <section className='odc-arrival' data-slot='home-onboarding-arrival' aria-labelledby={titleId}>
      <ArrivalHeader
        titleId={titleId}
        name={title}
        marketplace={Boolean(marketplace)}
        websiteUrl={websiteUrl}
        bookingUrl={bookingUrl}
        privacy={arrival.privacy}
        onPreview={arrival.updatePreview}
        onRevoke={arrival.revokePreview}
        onDismiss={arrival.dismiss}
      />

      <MenuUpdateNotice menuUpdate={menuUpdate} canOpen={canOpen} onNavigate={onNavigate} onRetry={arrival.retryMenu} onAdd={arrival.addMenu} onDismiss={arrival.dismissMenu} />

      {!marketplace && sessionPending && !ownMenu && productsKnown && (
        <div className='odc-arrival-notice' data-slot='arrival-menu-pending' role='note'>
          <Mail className='odc-icon odc-arrival-notice-icon' />
          <div className='odc-arrival-notice-text'>
            {session.menu.emailRequested === true
              ? (
                <>
                  <p className='odc-arrival-notice-title'>{t('ONBOARDING_ARRIVAL_MENU_TITLE', 'Our agent is waiting for your menu.')}</p>
                  <p className='odc-arrival-text'>
                    {email
                      ? withEmail(t('ONBOARDING_ARRIVAL_MENU_TEXT', 'Reply to the email we sent to :email: with photos, a PDF, or a link. We will import it and let you know when it is in your demo.'), email)
                      : t('ONBOARDING_ARRIVAL_MENU_TEXT_NO_EMAIL', 'Reply to the email we sent with photos, a PDF, or a link. We will import it and let you know when it is in your demo.')}
                  </p>
                  {menuPath && (
                    <>
                      <p className='odc-arrival-text'>
                        {t('ONBOARDING_ARRIVAL_MENU_IMPORT_INSTEAD', 'Prefer not to wait? Import it yourself. If you do, we will not add the emailed menu, so nothing is duplicated.')}
                      </p>
                      <MenuAction menuPath={menuPath} onNavigate={onNavigate} />
                    </>
                  )}
                </>
                )
              : (
                <>
                  <p className='odc-arrival-notice-title'>{t('ONBOARDING_ARRIVAL_MENU_MISSING_TITLE', 'We have not received your menu yet.')}</p>
                  <p className='odc-arrival-text'>
                    {t('ONBOARDING_ARRIVAL_MENU_MISSING_TEXT', 'Import it from another platform or add your products yourself. If you need a hand, contact our support team.')}
                  </p>
                  {menuPath && <MenuAction menuPath={menuPath} onNavigate={onNavigate} />}
                </>
                )}
          </div>
        </div>
      )}

      {marketplace && <MarketplaceStoresCard stores={marketplace.stores} canOpen={canOpen} onNavigate={onNavigate} />}

      <WebsitePreviewCard
        name={title}
        websiteUrl={websiteUrl}
        frameHosts={configFile?.onboarding?.website_preview_hosts}
        brand={brand}
        store={business}
        answers={session?.answers}
        menu={menuPending ? undefined : state.products}
      />

      <div className='odc-arrival-grid'>
        <TestOrderCard
          name={business?.name}
          brand={brand}
          menuPending={menuPending}
          state={state}
          canOpen={canOpen}
          onNavigate={onNavigate}
          headingRef={testOrderHeading}
        />
        <LiveOrdersCard state={state} canOpen={canOpen} onNavigate={onNavigate} onStartTestOrder={menuPending ? undefined : startTestOrder} />
        <LaunchChecklist items={items} bookingUrl={bookingUrl} onNavigate={onNavigate} onStartTestOrder={startTestOrder} />
        <DemoCard websiteUrl={websiteUrl} />
      </div>
    </section>
  )
}
