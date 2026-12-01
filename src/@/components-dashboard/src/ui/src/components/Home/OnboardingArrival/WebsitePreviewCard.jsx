import React, { useEffect, useId, useRef, useState } from 'react'

import { useLanguage } from '../../../../../index'
import { ExternalLink } from '../../Shared/Icon'
import { WebStorePreview } from './WebStorePreview'
import '../HomePage/blocks.css'
import './onboarding-arrival.css'

// The thumbnail is a desktop page (1280 × 800) scaled down to the width of its frame
const PAGE_WIDTH = 1280
const PAGE_HEIGHT = 800
const FALLBACK_SCALE = 0.3

const hostOf = (url) => {
  try {
    return new URL(url).hostname
  } catch {
    return ''
  }
}

/**
 * Whether the website can be shown in an iframe. The hosts come from `onboarding.website_preview_hosts` of the config file: an
 * entry that starts with a dot is a suffix (`.my-sites.app` matches `abc.my-sites.app`, not `my-sites.app.evil.com`), any other is an exact
 * host. No list, an empty one or a non https url never frames. Why it is a list: *.my-sites.app answers `X-Frame-Options: SAMEORIGIN`
 * (verified 2026-11-19) and the parent page cannot tell that a cross-origin iframe was refused; add '.my-sites.app' to the list
 * when the Builder allows framing from the dashboard.
 */
export const canFrameWebsite = (url, hosts) => {
  if (!Array.isArray(hosts) || hosts.length === 0) return false
  try {
    const { protocol, hostname } = new URL(url)
    if (protocol !== 'https:' || !hostname) return false
    return hosts.some((entry) => {
      const host = typeof entry === 'string' ? entry.trim().toLowerCase() : ''
      if (!host) return false
      return host.startsWith('.') ? hostname.length > host.length && hostname.endsWith(host) : hostname === host
    })
  } catch {
    return false
  }
}

/** The iframe is not mounted until the frame is on screen; without IntersectionObserver it is mounted at once. */
const useWhenVisible = (ref, enabled) => {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!enabled || visible) return undefined
    if (typeof IntersectionObserver === 'undefined' || !ref.current) {
      setVisible(true)
      return undefined
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true)
        observer.disconnect()
      }
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref, enabled, visible])
  return visible
}

/** The width of the frame, to scale the page; the fallback scale is used while it is unknown (or without ResizeObserver). */
const useScale = (ref, enabled) => {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const node = ref.current
    if (!enabled || !node) return undefined
    setWidth(node.clientWidth)
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => setWidth(node.clientWidth))
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref, enabled])
  return width > 0 ? width / PAGE_WIDTH : FALLBACK_SCALE
}

/**
 * «Your website»: a live thumbnail for declared hosts, or the white-label StorePreview above the demo order.
 * While the website is being prepared the preview is available and the link is replaced by a note.
 */
export const WebsitePreviewCard = ({ name, websiteUrl, frameHosts, brand, store, answers, menu }) => {
  const [, t] = useLanguage()
  const headingId = useId()
  const frameRef = useRef(null)
  const host = websiteUrl ? hostOf(websiteUrl) : ''
  const framed = Boolean(websiteUrl) && canFrameWebsite(websiteUrl, frameHosts)
  const visible = useWhenVisible(frameRef, framed)
  const scale = useScale(frameRef, framed)
  const style = brand ? { '--odc-arrival-brand': brand.color } : undefined

  return (
    <section className='odc-home-block odc-arrival-card odc-arrival-website' data-slot='arrival-website' aria-labelledby={headingId}>
      <div className='odc-arrival-website-copy'>
        <h3 className='odc-home-block-title odc-arrival-website-title' id={headingId}>{t('ONBOARDING_ARRIVAL_WEBSITE_TITLE', 'Your website')}</h3>
        <p className='odc-arrival-text'>
          {t('ONBOARDING_ARRIVAL_WEBSITE_WHITE_LABEL', 'Use your own domain whenever you want. Everything is white label: your customers only see your brand.')}
        </p>
        {websiteUrl && (
          <div>
            <a className='odc-btn' data-variant='primary' data-size='md' href={websiteUrl} target='_blank' rel='noopener noreferrer'>
              {t('ONBOARDING_ARRIVAL_WEBSITE_OPEN', 'Open website')}
              <ExternalLink className='odc-icon' />
            </a>
          </div>
        )}
      </div>

      <div className='odc-arrival-browser' style={style} data-on={brand?.on} dir='ltr'>
        <div className='odc-arrival-browser-bar'>
          <span className='odc-arrival-browser-dots' aria-hidden='true'><i /><i /><i /></span>
          <bdi dir='ltr' className='odc-mono odc-arrival-browser-url' data-empty={host ? undefined : ''}>{host}</bdi>
        </div>
        {framed
          ? (
            <div className='odc-arrival-browser-page' ref={frameRef}>
              {visible && (
                <iframe
                  src={websiteUrl}
                  title={t('ONBOARDING_ARRIVAL_WEBSITE_PREVIEW', 'Preview of :name: website').replace(':name:', () => name || host)}
                  tabIndex={-1}
                  sandbox='allow-scripts allow-same-origin'
                  referrerPolicy='no-referrer'
                  className='odc-arrival-browser-frame'
                  style={{ inlineSize: PAGE_WIDTH, blockSize: PAGE_HEIGHT, transform: `scale(${scale})` }}
                />
              )}
            </div>
            )
          : (
            <>
              <WebStorePreview name={name} store={store} answers={answers} menu={menu} />
              {!websiteUrl && <p className='odc-arrival-browser-note' dir='auto'>{t('ONBOARDING_ARRIVAL_DEMO_NO_URL', 'The link appears here when your website is ready.')}</p>}
            </>
            )}
      </div>
    </section>
  )
}
