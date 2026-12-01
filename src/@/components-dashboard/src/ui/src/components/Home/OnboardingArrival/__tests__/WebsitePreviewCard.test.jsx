/* eslint-disable import/first */
import React from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ language: { code: 'en' }, dictionary: {} }, (key, fallback) => fallback || key]
}))

import { WebsitePreviewCard, canFrameWebsite } from '../WebsitePreviewCard'

const SITE = 'https://sample-kitchen.sites.example.test'
const HOSTS = ['.sites.example.test']

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('canFrameWebsite', () => {
  it('matches a suffix entry (leading dot) and an exact host', () => {
    expect(canFrameWebsite(SITE, ['.sites.example.test'])).toBe(true)
    expect(canFrameWebsite('https://a.b.sites.example.test/x', ['.sites.example.test'])).toBe(true)
    expect(canFrameWebsite('https://sampletenant.example.test', ['sampletenant.example.test'])).toBe(true)
    expect(canFrameWebsite('https://SaMpLeTeNaNt.Example.test', ['sampletenant.example.test'])).toBe(true)
  })

  it('does not match the bare suffix as an exact host, nor a different host', () => {
    expect(canFrameWebsite('https://sites.example.test', ['.sites.example.test'])).toBe(false)
    expect(canFrameWebsite('https://other.example.test', ['sampletenant.example.test'])).toBe(false)
    expect(canFrameWebsite('https://sub.sampletenant.example.test', ['sampletenant.example.test'])).toBe(false)
  })

  it('never frames without a list, with an empty one, or with junk entries', () => {
    expect(canFrameWebsite(SITE, undefined)).toBe(false)
    expect(canFrameWebsite(SITE, [])).toBe(false)
    expect(canFrameWebsite(SITE, 'sites.example.test')).toBe(false)
    expect(canFrameWebsite(SITE, ['', null, 42])).toBe(false)
  })

  it('refuses http, look-alike hosts and invalid urls', () => {
    expect(canFrameWebsite('http://sample-kitchen.sites.example.test', HOSTS)).toBe(false)
    expect(canFrameWebsite('https://x.sites.example.test.evil.com', HOSTS)).toBe(false)
    expect(canFrameWebsite('https://evilsites.example.test', HOSTS)).toBe(false)
    expect(canFrameWebsite('not a url', HOSTS)).toBe(false)
    expect(canFrameWebsite(null, HOSTS)).toBe(false)
  })
})

describe('WebsitePreviewCard', () => {
  it('without a website: the store name and the «appears when ready» text, no link and no iframe', () => {
    const { container } = render(<WebsitePreviewCard name='Sample Kitchen' websiteUrl={null} frameHosts={HOSTS} />)
    expect(screen.getByText('Sample Kitchen')).toBeInTheDocument()
    expect(screen.getByText('The link appears here when your website is ready.')).toBeInTheDocument()
    expect(screen.getByText(/white label/)).toBeInTheDocument()
    expect(screen.queryByRole('link')).toBeNull()
    expect(container.querySelector('[data-slot="arrival-store-site"]')).toBeInTheDocument()
    expect(container.querySelector('iframe')).toBeNull()
  })

  it('a host that cannot be framed: the domain and «Open website» in a new tab, no iframe', () => {
    const { container } = render(<WebsitePreviewCard name='Sample Kitchen' websiteUrl={SITE} frameHosts={undefined} />)
    const link = screen.getByRole('link', { name: 'Open website' })
    expect(link).toHaveAttribute('href', SITE)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
    expect(screen.getByText('sample-kitchen.sites.example.test')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="arrival-store-site"]')).toBeInTheDocument()
    expect(container.querySelector('iframe')).toBeNull()
  })

  it('renders a configured logo, drops a broken one and updates when the URL changes', () => {
    const first = 'https://cdn.example.test/first.jpg'
    const second = 'https://cdn.example.test/second.jpg'
    const { container, rerender } = render(<WebsitePreviewCard name='Sample Kitchen' websiteUrl={SITE} store={{ logo: first }} />)
    const logo = () => container.querySelector('[data-logo="site"]')
    expect(logo()).toHaveAttribute('src', first)
    fireEvent.error(logo())
    expect(logo()).toBeNull()
    expect(container.querySelector('.odc-arrival-logo')).toBeNull()
    rerender(<WebsitePreviewCard name='Sample Kitchen' websiteUrl={SITE} store={{ logo: second }} />)
    expect(logo()).toHaveAttribute('src', second)
  })

  it('a host that can be framed: the iframe loads only after the frame is seen', () => {
    let notify
    const disconnect = vi.fn()
    vi.stubGlobal('IntersectionObserver', class {
      constructor (callback) { notify = callback }
      observe () {}
      disconnect () { disconnect() }
    })
    const { container } = render(<WebsitePreviewCard name='Sample Kitchen' websiteUrl={SITE} frameHosts={HOSTS} />)
    expect(container.querySelector('iframe')).toBeNull()

    act(() => notify([{ isIntersecting: false }]))
    expect(container.querySelector('iframe')).toBeNull()

    act(() => notify([{ isIntersecting: true }]))
    const frame = container.querySelector('iframe')
    expect(container.querySelector('[data-slot="arrival-store-site"]')).toBeNull()
    expect(frame).toHaveAttribute('src', SITE)
    expect(frame).toHaveAttribute('title', 'Preview of Sample Kitchen website')
    expect(frame).toHaveAttribute('tabindex', '-1')
    expect(frame).toHaveAttribute('sandbox', 'allow-scripts allow-same-origin')
    expect(frame).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(disconnect).toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Open website' })).toHaveAttribute('href', SITE)
  })

  it('puts the store name in the iframe title as written, even with $& or $$', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const { container } = render(<WebsitePreviewCard name='Pho $& $$ Lan' websiteUrl={SITE} frameHosts={HOSTS} />)
    expect(container.querySelector('iframe')).toHaveAttribute('title', 'Preview of Pho $& $$ Lan website')
  })

  it('without IntersectionObserver the iframe is mounted at once', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const { container } = render(<WebsitePreviewCard name='Sample Kitchen' websiteUrl={SITE} frameHosts={HOSTS} />)
    expect(container.querySelector('iframe')).toHaveAttribute('src', SITE)
  })
})
