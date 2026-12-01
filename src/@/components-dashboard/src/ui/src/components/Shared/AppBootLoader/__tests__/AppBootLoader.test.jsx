import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'

import { defaultTheme, renderWithProviders } from '~/__tests__/helpers/testUtils'
import { AppBootLoader, resolveBootDensity, resolveBootVariant } from '../index'
import { Bone } from '../styles'

// the layout lives in app-boot-loader.css now, a plain stylesheet Vitest never injects into
// document.styleSheets (vite.config.js `test.css: false`, same reason the styled-components era used
// document.styleSheets instead of computed style). Reading its source is the equivalent check: which
// selector carries which token, not a resolved pixel.
const bootCss = readFileSync(resolve(__dirname, '../app-boot-loader.css'), 'utf8')
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const ruleFor = (selector) => bootCss.match(new RegExp(`${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`))?.[1] ?? ''

describe('AppBootLoader', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('renders the current spinner when variant is spinner', () => {
    renderWithProviders(
      <AppBootLoader variant='spinner' content='Loading…' />
    )

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(document.querySelector('.spinner')).toBeTruthy()
    expect(screen.queryByTestId('boot-home')).not.toBeInTheDocument()
  })

  it('defaults to the current spinner when variant is omitted or invalid', () => {
    const { unmount } = renderWithProviders(
      <AppBootLoader content='Loading…' />
    )

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(document.querySelector('.spinner')).toBeTruthy()

    unmount()
    renderWithProviders(
      <AppBootLoader variant='nope' content='Loading…' />
    )

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(document.querySelector('.spinner')).toBeTruthy()
    expect(screen.queryByTestId('boot-home')).not.toBeInTheDocument()
  })

  it('does not render spinner chrome when variant is home', () => {
    renderWithProviders(
      <AppBootLoader variant='home' content='Loading…' />
    )

    expect(screen.getByTestId('boot-home')).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
    expect(document.querySelector('.spinner')).toBeNull()
  })

  it('ignores density when variant is spinner (and never forwards it to the spinner)', () => {
    renderWithProviders(
      <AppBootLoader variant='spinner' density='full' content='Loading…' />
    )

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(document.querySelector('.spinner')).toBeTruthy()
    expect(screen.queryByTestId('boot-home')).not.toBeInTheDocument()
  })

  // the redesigned Home (HomeHeader, SetupGuide, TodaySummary) draws the same shape
  // regardless of density; density stays an accepted (unused) prop so App.js/AutologinParams keep working.
  it('renders the same Home shape (header, guide card, four metrics) for every density', () => {
    for (const density of [undefined, 'light', 'full', 'heavy']) {
      const { unmount } = renderWithProviders(<AppBootLoader variant='home' density={density} />)

      const status = screen.getByRole('status')
      expect(status).toHaveAttribute('aria-busy', 'true')
      expect(status).toHaveAttribute('aria-live', 'polite')
      expect(screen.getByText('Loading dashboard')).toBeInTheDocument()
      expect(screen.getByTestId('boot-sidebar')).toBeInTheDocument()
      expect(screen.getByTestId('boot-sidebar-footer')).toBeInTheDocument()
      expect(screen.getByTestId('boot-sidebar-user')).toBeInTheDocument()
      expect(screen.getByTestId('boot-sidebar-nav').querySelectorAll('.odc-boot-sidebar-row')).toHaveLength(10)
      expect(screen.getByTestId('boot-home-header')).toBeInTheDocument()
      expect(screen.getByTestId('boot-guide')).toBeInTheDocument()
      expect(screen.getByTestId('boot-metrics').children).toHaveLength(4)

      unmount()
    }
  })

  it('maps auth to full density and guests or unknown to light', () => {
    expect(resolveBootDensity(true)).toBe('full')
    expect(resolveBootDensity(false)).toBe('light')
    expect(resolveBootDensity(undefined)).toBe('light')
  })

  it('uses a persisted session token when auth is still unknown', () => {
    window.localStorage.setItem('token', 'persisted-token')

    expect(resolveBootDensity(undefined)).toBe('full')
    expect(resolveBootDensity(null)).toBe('full')
    expect(resolveBootDensity(false)).toBe('light')
  })

  it('shows the index.html splash, not the dashboard, while nobody is signed in', () => {
    renderWithProviders(<AppBootLoader variant='auth' />)

    const splash = screen.getByTestId('boot-auth')
    expect(splash).toHaveAttribute('role', 'status')
    // Same classes as the HTML splash, without its fade-in, so the hand-over does not flicker
    expect(splash.className).toContain('od-boot--auto')
    expect(splash.querySelector('.od-boot__inner--static')).not.toBeNull()
    // jsdom runs on localhost: the Ordering.co mark shows
    expect(splash.className).toContain('od-boot--brand')
    expect(screen.queryByTestId('boot-home')).toBeNull()
    expect(screen.queryByTestId('boot-sidebar')).toBeNull()
  })

  it('picks the dashboard shell only with a session', () => {
    expect(resolveBootVariant(true)).toBe('home')
    expect(resolveBootVariant(false)).toBe('auth')
    expect(resolveBootVariant(undefined)).toBe('auth')
    window.localStorage.setItem('token', 'persisted-token')
    expect(resolveBootVariant(undefined)).toBe('home')
    expect(resolveBootVariant(false)).toBe('auth')
  })

  it('hides the sidebar below 768px, at the real sidebar width above it (Shared/SideBar/sidebar.css)', () => {
    expect(ruleFor('.odc-boot-sidebar')).toMatch(/inline-size:\s*var\(--od-x-sidebar\)/)
    expect(bootCss).toMatch(/@media \(max-width: 767px\) \{\s*\.odc-boot-sidebar \{\s*display: none;/)
  })

  // every size below is the same token the real page uses for that role (home.css, blocks.css,
  // Shared/Product/metric.css), not a guess: the guide head's button-sized ghost, the guide bar track, a
  // step's round mark and the metric grid's 2-then-4-column breakpoint.
  it('wires the guide card and the metric grid to the real Home tokens', () => {
    expect(ruleFor('.odc-boot-home')).toMatch(/padding:\s*var\(--od-space-6\)/)
    expect(ruleFor('.odc-boot-guide-bar')).toMatch(/block-size:\s*var\(--od-x-space-1-5\)/)
    expect(ruleFor('.odc-boot-guide-step')).toMatch(/border-block-start:\s*var\(--od-x-hairline\) solid var\(--od-border\)/)
    expect(ruleFor('.odc-boot-metrics')).toMatch(/grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/)
    expect(bootCss).toMatch(/@media \(min-width: 1024px\) \{\s*\.odc-boot-metrics \{\s*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/)
  })

  // the scroll region between the sidebar's head and foot is flex: 1 (as the real
  // .odc-nav-scroll is), so the account row sits at the bottom without a literal margin-top.
  it('pins the account row to the bottom of the sidebar via the scroll region, not a margin hack', () => {
    renderWithProviders(<AppBootLoader variant='home' density='full' />)

    const footer = screen.getByTestId('boot-sidebar-footer')
    expect(footer).toBeInTheDocument()
    expect(screen.getByTestId('boot-sidebar-user')).toBeInTheDocument()
    expect(ruleFor('.odc-boot-sidebar-scroll')).toMatch(/flex:\s*1/)
  })

  // the bones are Product's Skeleton (.odc-skeleton), which reads the design-system gray
  // (--od-x-skeleton) and never a theme color, primary included. Bone (kept only for the WhatsApp
  // translations modal, ) now reads the same token directly, with no theme.colors fallback left
  // to leak a tenant's primary into a skeleton.
  it('renders bones as Product Skeleton elements, decoupled from any theme primary color', () => {
    renderWithProviders(
      <AppBootLoader variant='home' density='light' />,
      { theme: { ...defaultTheme, colors: { ...defaultTheme.colors, primary: '#2C7BE5' } } }
    )

    const bones = document.querySelectorAll('.odc-skeleton')
    expect(bones.length).toBeGreaterThan(0)

    const rules = [...document.styleSheets].flatMap((sheet) => {
      try {
        return [...sheet.cssRules].map((rule) => rule.cssText)
      } catch {
        return []
      }
    }).join(' ')

    expect(rules).not.toMatch(/#2C7BE5|rgb\(\s*44,\s*123,\s*229\s*\)/)
  })

  it('keeps Bone exported from styles.js for the WhatsApp translations modal, on the design-system gray', () => {
    renderWithProviders(<Bone $width='14px' $height='14px' />)

    const rules = [...document.styleSheets].flatMap((sheet) => {
      try {
        return [...sheet.cssRules].map((rule) => rule.cssText)
      } catch {
        return []
      }
    }).join(' ')

    expect(rules).toMatch(/background:\s*var\(--od-x-skeleton\)/)
  })

  // bugs H #76a: the route skeleton renders inside the shell's <main id='main-content'>
  it('draws its own main landmark only when it draws its own shell', () => {
    const { unmount } = renderWithProviders(<AppBootLoader variant='home' />)
    expect(screen.getByRole('main')).toBeInTheDocument()
    unmount()

    renderWithProviders(<AppBootLoader variant='home' route='/orders' shell={false} />)
    expect(screen.queryByRole('main')).not.toBeInTheDocument()
  })
})
