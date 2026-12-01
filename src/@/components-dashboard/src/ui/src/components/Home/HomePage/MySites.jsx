import React, { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { useApi, useLanguage, useSession } from '../../../../../index'
import { readBuilderSiteShareImage, readBuilderThumbnailTheme } from '../../../../../utils/builderSiteShareImage'
import { builderPreviewUnavailableLabel, builderSiteScopeLabel, builderSiteStatusLabel, builderSiteUrl } from '../../../../../utils/builderSites'
import { CircleAlert, ExternalLink, Globe } from '../../Shared/Icon'
import { Button, CatalogCard, EmptyState, Menu, Skeleton, StatusBadge } from '../../Shared/Product'
import { StoreVisibilityLink } from '../../Settings/StoreVisibility/StoreVisibilityLink'
import './my-sites.css'

export const MySitesAction = ({ sites, preview }) => {
  const [, t] = useLanguage()
  const label = t('BUILDER_MY_SITES_VIEW', 'View my site')
  if (preview.loading) return <Button disabled>{label}</Button>
  const items = sites.filter(site => preview.getUrl(site.url)).map(site => ({
    key: site.id,
    label: site.name,
    description: builderSiteStatusLabel(site, t),
    href: preview.getUrl(site.url),
    onSelect: () => preview.open(site.url)
  }))
  if (!items.length) return null
  if (items.length > 1) return <Menu label={label} items={items} />
  return <a className='odc-btn' data-variant='secondary' href={items[0].href} target='_blank' rel='noopener noreferrer'>{label}<ExternalLink className='odc-icon' /></a>
}

const SiteThumbnail = ({ site }) => {
  const [, t] = useLanguage()
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const { root, appInternalName } = ordering
  const siteKey = JSON.stringify([site.id, site.code, site.published, site.url, site.updated_at])
  const ref = useRef(null)
  const [thumbnail, setThumbnail] = useState(null)
  const [failedImage, setFailedImage] = useState(null)
  const [failedLogo, setFailedLogo] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const load = async () => {
      const api = { root, appInternalName }
      const theme = await readBuilderThumbnailTheme(api, token, site, signal)
      if (signal.aborted) return
      const primary = theme.values?.tokens?.color?.primary
      const color = /^#[\da-f]{6}$/i.test(primary ?? '') ? primary : undefined
      const logo = builderSiteUrl(theme.values?.images?.logotype)
      const image = await readBuilderSiteShareImage(api, site, theme, signal)
      if (!signal.aborted) setThumbnail({ siteKey, root, color, logo, image })
    }

    let observer
    if (typeof IntersectionObserver === 'undefined') load()
    else {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        load()
      })
      observer.observe(ref.current)
    }
    return () => { controller.abort(); observer?.disconnect() }
  }, [root, appInternalName, token, siteKey])

  const brand = thumbnail?.siteKey === siteKey && thumbnail.root === root ? thumbnail : null
  const shareImage = brand?.image
  const showShare = shareImage && failedImage !== shareImage
  return (
    <div className='odc-my-site-thumbnail' ref={ref} data-share={showShare ? '' : undefined} style={{ '--odc-site-brand': brand?.color }}>
      {showShare
        ? <img key={shareImage} alt='' src={shareImage} onError={() => setFailedImage(shareImage)} loading='lazy' referrerPolicy='no-referrer' />
        : brand?.logo && failedLogo !== brand.logo
          ? <img key={brand.logo} alt='' src={brand.logo} onError={() => setFailedLogo(brand.logo)} loading='lazy' />
          : <Globe className='odc-icon' aria-hidden='true' />}
      {!site.published && <StatusBadge className='odc-my-site-draft' family='pending' label={builderSiteStatusLabel(site, t)} />}
    </div>
  )
}

const SiteLink = ({ site, preview }) => {
  const [, t] = useLanguage()
  const label = t('BUILDER_OPEN_WEBSITE', 'Open website')
  const descriptionId = useId()
  const href = preview.getUrl(site.url)
  const unavailableReason = preview.getUnavailableReason(site.url) || (site.previewUnavailable && builderPreviewUnavailableLabel(t))
  if (unavailableReason) {
    return (
      <div className='odc-my-site-unavailable'>
        <Button variant='ghost' iconEnd={ExternalLink} disabled focusableWhenDisabled aria-describedby={descriptionId}>{label}</Button>
        <span id={descriptionId}>{unavailableReason}</span>
      </div>
    )
  }
  if (!href) return <Button variant='ghost' iconEnd={ExternalLink} disabled>{label}</Button>
  return <a className='odc-btn' data-variant='ghost' href={href} target='_blank' rel='noopener noreferrer'>{label}<ExternalLink className='odc-icon' /></a>
}

export const MySites = ({ catalog, preview }) => {
  const [, t] = useLanguage()
  const headingId = useId()
  const heading = useRef(null)
  if (catalog.status === 'unavailable') return null
  const loading = catalog.status === 'loading'
  const manage = t('BUILDER_MY_SITES_MANAGE', 'Manage in Builder')
  return (
    <section className='odc-home-block odc-my-sites' aria-labelledby={headingId} aria-busy={loading || undefined}>
      <div className='odc-my-sites-head'>
        <h2 className='odc-home-block-title' id={headingId} ref={heading} tabIndex={-1}>{t('BUILDER_MY_SITES', 'My sites')}</h2>
        <div className='odc-my-sites-actions'>
          <StoreVisibilityLink />
          {catalog.sites.length > 0 && <Link className='odc-btn' data-variant='ghost' to='/builder'>{manage}</Link>}
        </div>
      </div>
      {loading && <Skeleton size='100%' block='calc(var(--od-space-9) * 2)' shape='box' />}
      {catalog.status === 'error' && (
        <EmptyState size='inline' tone='error' icon={CircleAlert} title={t('BUILDER_MY_SITES_ERROR', 'Couldn’t load sites')} action={
          <Button onClick={() => { heading.current.focus(); catalog.retry() }}>{t('RETRY', 'Retry')}</Button>
        }
        />
      )}
      {catalog.status === 'ready' && (catalog.sites.length
        ? <ul className='odc-my-sites-grid'>
          {catalog.sites.map(site => (
            <CatalogCard
              key={site.id}
              title={site.name}
              titleAs='h3'
              meta={builderSiteScopeLabel(site, t)}
              mediaKind='picture'
              media={<SiteThumbnail site={site} />}
              footer={
                <>
                  {(site.url || site.previewUnavailable) && <SiteLink site={site} preview={preview} />}
                  {!site.url && <Link className='odc-btn' data-variant='ghost' to={`/builder/${site.id}`}>{manage}</Link>}
                </>
              }
            />
          ))}
          </ul>
        : <EmptyState size='inline' icon={Globe} title={t('BUILDER_MY_SITES_EMPTY', 'You don’t have a site yet')} action={
          <Link className='odc-btn' data-variant='primary' to='/builder?add=1'>{t('BUILDER_MY_SITES_CREATE', 'Create my site')}</Link>
        }
          />)}
    </section>
  )
}
