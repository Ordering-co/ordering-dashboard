import React from 'react'
import { SpinnerLoader } from '../SpinnerLoader'
import { Skeleton } from '../Product'
import './app-boot-loader.css'

const HOME_VARIANT = 'home'
const AUTH_VARIANT = 'auth'
const FULL_DENSITY = 'full'
const LIGHT_DENSITY = 'light'

export const readPersistedSessionToken = () => {
  try {
    return window?.localStorage?.getItem('token')
  } catch {
    return null
  }
}

export const resolveBootDensity = (auth, persistedToken = readPersistedSessionToken()) => {
  if (auth) return FULL_DENSITY
  if (auth === false) return LIGHT_DENSITY
  return persistedToken ? FULL_DENSITY : LIGHT_DENSITY
}
/**
 * Signed in (or a stored session while it loads): the dashboard shell.
 * Nobody signed in: the sign-in layout, since the next screen is the login.
 */
export const resolveBootVariant = (auth, persistedToken = readPersistedSessionToken()) =>
  resolveBootDensity(auth, persistedToken) === FULL_DENSITY ? HOME_VARIANT : AUTH_VARIANT

const HOME_SCREEN = 'home'
const SHELL_SCREEN = 'shell'
const WHATSAPP_BOTS_SCREEN = 'whatsapp-bots'
const HOME_PATH = /^\/?(home)?\/?$/
const WHATSAPP_BOTS_PATH = /^\/connect\/whatsapp-bots\/?$/

const readPathname = () => {
  try {
    return window.location.pathname
  } catch {
    return '/'
  }
}

/**
 * redesign F6c-5 (Q2-09): which screen the skeleton stands for. Only Home (`/`, `/home`) has Home's own shape and
 * WhatsApp bots (`/connect/whatsapp-bots`) has its own; every other route gets the shell alone (sidebar and a
 * generic title row), so a reload of /orders no longer flashes Home's content before the list's own skeleton.
 *
 * every other route family in scripts/redesign/families.json (orders, operations, stores,
 * catalog, users, settings, growth, bi) falls here. None has its own reusable shell-level skeleton today: a
 * DataTable-backed list (e.g. /orders) only draws its own loading rows once its chunk has mounted, after this
 * shell's brief header placeholder. Adding a route-shaped body here (like WhatsApp bots got) needs its own
 * design pass per family; this scan does not invent one.
 */
export const resolveBootScreen = (pathname = readPathname()) => {
  if (HOME_PATH.test(pathname)) return HOME_SCREEN
  if (WHATSAPP_BOTS_PATH.test(pathname)) return WHATSAPP_BOTS_SCREEN
  return SHELL_SCREEN
}

const OFFICIAL_HOST = /^(dashboard|dashboardcf)\.(ordering\.co|orderingplus\.com|tryordering\.com)$/

const isBrandHost = () => {
  try {
    const host = window.location.hostname.toLowerCase()
    return OFFICIAL_HOST.test(host) || host === 'localhost' || host === '127.0.0.1'
  } catch {
    return false
  }
}

/**
 * Same splash as the one in index.html, so the page keeps one
 * loading screen from the first paint until the login is ready. Styles live
 * in index.html; `od-boot__inner--static` skips the fade-in so taking over
 * from the HTML splash does not flicker. White-label hosts get the bar only.
 */
const BootSplash = () => {
  const classes = ['od-boot', 'od-boot--auto', isBrandHost() ? 'od-boot--brand' : ''].filter(Boolean).join(' ')
  return (
    <div className={classes} role='status' aria-live='polite' data-testid='boot-auth'>
      <div className='od-boot__inner od-boot__inner--static'>
        {/* identical colors to the index.html splash (not editable here), so the hand-over does not
            flicker. Each hex is the exact value of its --od-logo-* release token: tokenizing the fill keeps the
            guard clean without drifting from the HTML splash it must match. */}
        <svg className='od-boot__logo' viewBox='0 0 512 512' aria-hidden='true' focusable='false' data-testid='boot-auth-logo'>
          <path style={{ fill: 'var(--od-logo-green)' }} d='M243 46.402767A210 210 0 0 0 46.402767 243L94.522447 243A162 162 0 0 1 243 94.522447Z' />
          <path style={{ fill: 'var(--od-logo-blue)' }} d='M269 46.402767A210 210 0 0 1 465.597233 243L417.477553 243A162 162 0 0 0 269 94.522447Z' />
          <path style={{ fill: 'var(--od-logo-orange)' }} d='M243 465.597233A210 210 0 0 1 46.402767 269L94.522447 269A162 162 0 0 0 243 417.477553Z' />
          <path style={{ fill: 'var(--od-logo-pink)' }} d='M465.597233 269A210 210 0 0 1 269 465.597233L269 417.477553A162 162 0 0 0 417.477553 269Z' />
        </svg>
        <div className='od-boot__bar' />
        <span className='od-boot__sr'>Loading</span>
      </div>
    </div>
  )
}

// shape of getSidebarGroups() (Operate, Catalog, Grow): a few groups of a few rows each,
// not one flat list — the real sidebar always has more than one labelled group.
const NAV_GROUP_SIZES = [4, 3, 3]
const WHATSAPP_ROW_COUNT = 3
// SetupGuide.jsx's own loading skeleton draws 7 rows for a level-0 account (one with every step, including
// drivers and domain) and 5 for any other level; the boot loader has no level yet. 7 is the new-account case,
// the one the guide exists for in the first place; a returning account at another level briefly sees two
// extra rows before SetupGuide's own skeleton (or the real steps) replace this one.
const GUIDE_STEP_COUNT = 7

/**
 * WhatsApp bots (redesign F6c-5): the shape of Connect/WhatsAppBots/index.js's own loading rows (SKELETON_ROWS
 * = 3). That page is not on the design system yet and sizes its ghosts in px; here they are the
 * same proportions in percentages of their cell and control/badge tokens, as Skeleton asks («never a literal»).
 */
const WhatsAppBotsBootSkeleton = () => (
  <div className='odc-boot-whatsapp' data-testid='boot-whatsapp'>
    <div className='odc-boot-whatsapp-header' data-testid='boot-whatsapp-header'>
      <div className='odc-boot-whatsapp-heading'>
        <Skeleton block='calc(var(--od-x-type-title-size) * var(--od-x-leading-title))' size='40%' />
        <Skeleton block='calc(var(--od-x-type-body-size) * var(--od-x-leading-body))' size='70%' />
      </div>
      <div className='odc-boot-whatsapp-actions'>
        <Skeleton block='var(--od-x-control-height-lg)' size='calc(var(--od-x-control-height-lg) * 4)' shape='box' />
        <Skeleton block='var(--od-x-control-height-lg)' size='calc(var(--od-x-control-height-lg) * 2.5)' shape='box' />
      </div>
    </div>
    <div className='odc-boot-whatsapp-table-scroll'>
      <div className='odc-boot-whatsapp-table' data-testid='boot-whatsapp-table'>
        {/* index.js's own thead paints regardless of loading; its four column labels are caption-sized text (th:
            font-size 12px = --od-x-type-caption-size), so this row stands for it instead of skipping straight to
            the body rows. */}
        <div className='odc-boot-whatsapp-row' data-testid='boot-whatsapp-table-head' aria-hidden='true'>
          <Skeleton block='calc(var(--od-x-type-caption-size) * var(--od-x-leading-ui))' size='30%' />
          <Skeleton block='calc(var(--od-x-type-caption-size) * var(--od-x-leading-ui))' size='60%' />
          <span />
          <Skeleton block='calc(var(--od-x-type-caption-size) * var(--od-x-leading-ui))' size='var(--od-x-switch-width)' />
        </div>
        {Array.from({ length: WHATSAPP_ROW_COUNT }, (_, index) => (
          <div key={index} className='odc-boot-whatsapp-row' data-testid='boot-whatsapp-row'>
            <div className='odc-boot-whatsapp-identity'>
              <Skeleton block='var(--od-x-control-height-lg)' size='var(--od-x-control-height-lg)' shape='box' />
              <div className='odc-boot-whatsapp-copy'>
                <Skeleton block='calc(var(--od-x-type-body-size) * var(--od-x-leading-ui))' size='60%' />
                <Skeleton block='calc(var(--od-x-type-caption-size) * var(--od-x-leading-ui))' size='30%' />
              </div>
            </div>
            <Skeleton block='calc(var(--od-x-type-body-size) * var(--od-x-leading-ui))' size='70%' />
            <Skeleton block='var(--od-x-control-height)' size='calc(var(--od-x-control-height) * 5)' shape='box' />
            <div className='odc-boot-whatsapp-status'>
              <Skeleton block='var(--od-x-badge-height)' size='calc(var(--od-x-badge-height) * 3)' shape='box' />
              {/* the toggle: candidates.css's own switch tokens, not the status badge's height reused by coincidence */}
              <Skeleton block='var(--od-x-switch-height)' size='var(--od-x-switch-width)' shape='round' />
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
)

const HomeBootSkeleton = ({ screen, shell }) => {
  const isHome = screen === HOME_SCREEN
  // W0-10b (T0-41): a route that loads inside the already rendered shell (shell={false}) draws its content as
  // a plain div, not a nested <main> landmark (bugs H #76a).
  const ContentTag = shell ? 'main' : 'div'

  return (
    <div
      className='odc-boot-shell'
      role='status'
      aria-busy='true'
      aria-live='polite'
      data-testid='boot-home'
      data-screen={screen}
    >
      <span className='odc-boot-sr-only'>Loading dashboard</span>
      {shell && (
      <aside className='odc-boot-sidebar' data-testid='boot-sidebar'>
        <div className='odc-boot-sidebar-panel'>
          <div className='odc-boot-sidebar-head'>
            <Skeleton block='var(--od-x-logo-height)' size='calc(var(--od-x-logo-height) * 5)' shape='box' />
          </div>
          <div className='odc-boot-sidebar-tools'>
            <Skeleton block='var(--od-x-control-height)' size='100%' shape='box' />
          </div>
          <div className='odc-boot-sidebar-scroll' data-testid='boot-sidebar-nav'>
            {/* getSidebarGroups() always returns a few named groups (Operate, Catalog, Grow,
                Platform…), each with its own label row; a single flat list of NAV_ROW_COUNT read as one
                group, not the real sidebar's shape. */}
            {NAV_GROUP_SIZES.map((size, groupIndex) => (
              <div key={groupIndex} className='odc-boot-sidebar-group'>
                <div className='odc-boot-sidebar-label'>
                  <Skeleton size='40%' />
                </div>
                {Array.from({ length: size }, (_, index) => (
                  <div key={index} className='odc-boot-sidebar-row'>
                    <Skeleton block='var(--od-x-icon)' size='var(--od-x-icon)' shape='box' />
                    <Skeleton size={index % 3 === 0 ? '78%' : index % 3 === 1 ? '62%' : '48%'} />
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className='odc-boot-sidebar-foot' data-testid='boot-sidebar-footer'>
            <div className='odc-boot-sidebar-account' data-testid='boot-sidebar-user'>
              <Skeleton block='var(--od-x-avatar)' size='var(--od-x-avatar)' shape='round' />
              <Skeleton size='60%' />
            </div>
          </div>
        </div>
      </aside>
      )}
      {/* bugs H #76a: inside the shell the route already sits in its <main id='main-content'>; no nested landmark */}
      <ContentTag className={isHome ? 'odc-boot-main odc-boot-home' : 'odc-boot-main odc-boot-page'} data-testid='boot-content'>
        {isHome && (
          /* shape of Home/HomePage (HomeHeader, SetupGuide's own loading rows, TodaySummary's metric
             grid; home.css, blocks.css, Shared/Product/metric.css). The old welcome banner, chart and service
             cards belonged to the pre-redesign Home and no longer exist on the real page. */
          <>
            <header className='odc-boot-home-header' data-testid='boot-home-header'>
              <Skeleton block='calc(var(--od-x-type-title-size) * var(--od-x-leading-title))' size='40%' />
              <Skeleton block='calc(var(--od-x-type-body-size) * var(--od-x-leading-body))' size='22%' />
            </header>
            <section className='odc-boot-home-block odc-boot-guide' data-testid='boot-guide'>
              <div className='odc-boot-guide-head'>
                <Skeleton block='calc(var(--od-x-type-section-size) * var(--od-x-leading-title))' size='45%' />
                <Skeleton block='var(--od-x-control-height)' size='calc(var(--od-x-control-height) * 3)' shape='box' />
              </div>
              <div className='odc-boot-guide-progress' aria-hidden='true'>
                <Skeleton size='30%' />
              </div>
              <div className='odc-boot-guide-bar' />
              <div className='odc-boot-guide-steps'>
                {Array.from({ length: GUIDE_STEP_COUNT }, (_, index) => (
                  <div key={index} className='odc-boot-guide-step'>
                    <Skeleton block='var(--od-x-icon-md)' size='var(--od-x-icon-md)' shape='round' />
                    <div className='odc-boot-guide-text'>
                      <Skeleton size='55%' />
                      <Skeleton size='75%' />
                    </div>
                    <Skeleton className='odc-boot-guide-action' block='var(--od-x-control-height)' size='calc(var(--od-x-control-height) * 2)' shape='box' />
                  </div>
                ))}
              </div>
            </section>
            <div className='odc-boot-metrics' data-testid='boot-metrics'>
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className='odc-boot-metric'>
                  <Skeleton size='60%' block='calc(var(--od-x-type-body-size) * var(--od-x-leading-ui))' />
                  <Skeleton size='40%' block='calc(var(--od-x-type-display-size) * var(--od-x-leading-title))' />
                  {/* TodaySummary's cards carry 1-3 refs each (sales/orders have 3); 2 is the common middle ground,
                      not a per-card exact count the boot loader cannot know before the figures load. */}
                  <Skeleton size='80%' block='calc(var(--od-x-type-caption-size) * var(--od-x-leading-ui))' />
                  <Skeleton size='55%' block='calc(var(--od-x-type-caption-size) * var(--od-x-leading-ui))' />
                </div>
              ))}
            </div>
          </>
        )}
        {screen === SHELL_SCREEN && (
          <div className='odc-boot-header'>
            <Skeleton block='calc(var(--od-x-type-title-size) * var(--od-x-leading-title))' size='30%' />
          </div>
        )}
        {screen === WHATSAPP_BOTS_SCREEN && <WhatsAppBotsBootSkeleton />}
      </ContentTag>
    </div>
  )
}

/**
 * `shell` (default true): the skeleton draws its own sidebar column. redesign W0-10b (T0-41): a route that loads inside the
 * already rendered shell passes `shell={false}`: no sidebar column, the content takes the whole width.
 */
export const AppBootLoader = (props) => {
  // density is still accepted (App.js and AutologinParams both pass it) but no longer changes the Home shape:
  // the redesigned Home (HomeHeader, SetupGuide, TodaySummary) draws the same thing regardless of it. Kept out
  // of spinnerProps so it never reaches SpinnerLoader as a stray prop.
  const { variant, density: _density, route, shell = true, ...spinnerProps } = props

  if (variant === HOME_VARIANT) {
    return <HomeBootSkeleton screen={resolveBootScreen(route)} shell={shell} />
  }

  if (variant === AUTH_VARIANT) {
    return <BootSplash />
  }

  return <SpinnerLoader {...spinnerProps} />
}
