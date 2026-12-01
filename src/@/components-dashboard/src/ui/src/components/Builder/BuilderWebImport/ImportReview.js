import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'

import { ChevronDown, ChevronLeft, CircleAlert, ExternalLink, Info, Sparkles, TriangleAlert } from '../../Shared/Icon'
import { Button, Checkbox, InlineNotice, RadioGroup, StatusBadge, Switch } from '../../Shared/Product'
import '../../Shared/Product/timeline.css' // the fold of «What we read» is the timeline's (odc-feed-*)
import '../ThemeSchemaEditor/theme-editor.css'
import {
  IMPORT_GROUPS,
  appliedIds,
  buildApprovals,
  candidatesOf,
  currentOf,
  diffBadge,
  hasCurrent,
  heroOf,
  hostOf,
  initialReplacing,
  initialSelection,
  itemTitle,
  logoSides,
  oldSiteBadge,
  oldSiteHelp,
  previewOf,
  providerAppWarning,
  readOf,
  resultReason,
  resultStatus,
  safeUrl,
  seoPreview,
  sourceLinksOf,
  sourceName,
  sourceReason,
  sourceStatus,
  thumbsOf
} from './reviewModel'

const NewTab = ({ t }) => <span className='odc-sr-only'>{t('BUILDER_IMPORT_NEW_TAB', '(opens in a new tab)')}</span>

/** Where an item comes from: the source, linked to the page it was read from. */
const SourceChip = ({ t, item }) => {
  const href = safeUrl(item.sourceUrl)
  const name = sourceName(item.source, t)
  return href
    ? (
      <a className='odc-wimp-chip' href={href} target='_blank' rel='noopener noreferrer'>
        {name}
        <ExternalLink className='odc-icon' aria-hidden='true' />
        <NewTab t={t} />
      </a>
      )
    : <span className='odc-wimp-chip'>{name}</span>
}

/** An address of the old site, in a new tab. */
const OutLink = ({ t, href, children }) => (
  <a className='odc-wimp-link' href={href} target='_blank' rel='noopener noreferrer'>
    {children}
    <ExternalLink className='odc-icon' aria-hidden='true' />
    <NewTab t={t} />
  </a>
)

/** What the website source read, folded under its row: the pages, the videos it found and the documents. */
const ReadDetails = ({ t, read }) => {
  const { pages, videos, documents } = read
  const summary = [
    pages.length === 1 && t('BUILDER_IMPORT_READ_ONE', 'Read 1 page'),
    pages.length > 1 && t('BUILDER_IMPORT_READ_OTHER', 'Read _count_ pages').replace('_count_', pages.length),
    videos.length === 1 && t('BUILDER_IMPORT_VIDEOS_ONE', '1 video'),
    videos.length > 1 && t('BUILDER_IMPORT_VIDEOS_OTHER', '_count_ videos').replace('_count_', videos.length),
    documents.length === 1 && t('BUILDER_IMPORT_DOCUMENTS_ONE', '1 document'),
    documents.length > 1 && t('BUILDER_IMPORT_DOCUMENTS_OTHER', '_count_ documents').replace('_count_', documents.length)
  ].filter(Boolean).join(' · ')
  const groups = [
    ['pages', t('BUILDER_TAB_PAGES', 'Pages'), pages],
    ['videos', t('BUILDER_IMPORT_VIDEOS', 'Videos'), videos],
    ['documents', t('BUILDER_IMPORT_DOCUMENTS', 'Documents'), documents]
  ].filter(([, , links]) => links.length)
  return (
    <details className='odc-feed-details odc-wimp-read'>
      <summary className='odc-feed-summary'>
        <ChevronDown className='odc-icon odc-feed-chevron' aria-hidden='true' />
        {summary}
      </summary>
      {groups.map(([key, title, links]) => (
        <div key={key} className='odc-wimp-read-group'>
          <p className='odc-wimp-read-title'>{title}</p>
          <ul className='odc-wimp-read-list'>
            {links.map(link => <li key={link.href}><OutLink t={t} href={link.href}>{link.label}</OutLink></li>)}
          </ul>
        </div>
      ))}
    </details>
  )
}

const Sources = ({ t, sources }) => (
  <section className='odc-te-card' aria-labelledby='builder-import-sources'>
    <div className='odc-te-card-head'>
      <h3 id='builder-import-sources'>{t('BUILDER_IMPORT_SOURCES', 'Where it came from')}</h3>
      <p>{t('BUILDER_IMPORT_SOURCES_HELP', 'We only use Google, Yelp or OpenTable when it is the same restaurant as yours.')}</p>
    </div>
    <ul className='odc-wimp-sources'>
      {sources.map(source => {
        const href = safeUrl(source.url)
        const status = sourceStatus(source.status, t)
        const reason = source.status === 'used' ? '' : sourceReason(source, t)
        const read = readOf(source)
        return (
          <li key={source.id} className='odc-wimp-source' data-status={source.status}>
            <div className='odc-wimp-source-main'>
              <span className='odc-wimp-source-name'>{sourceName(source.id, t)}</span>
              {source.name && <span className='odc-wimp-source-found'>{source.name}</span>}
              {href && <OutLink t={t} href={href}>{hostOf(href)}</OutLink>}
            </div>
            <StatusBadge family={status.family} label={status.label} />
            {reason && <p className='odc-wimp-reason'>{reason}</p>}
            {read && <ReadDetails t={t} read={read} />}
          </li>
        )
      })}
    </ul>
  </section>
)

/** The pages of the old site a page was put together from (more than one). */
const FromPages = ({ t, links }) => (
  <div className='odc-wimp-from'>
    <p>{t('BUILDER_IMPORT_FROM_PAGES', 'From _count_ pages of your site').replace('_count_', links.length)}</p>
    <ul>
      {links.map(link => <li key={link.href}><OutLink t={t} href={link.href}>{link.label}</OutLink></li>)}
    </ul>
  </div>
)

const PreviewContext = createContext(null)

const PreviewImage = ({ src, ...props }) => {
  const { serviceUrl, tickets } = useContext(PreviewContext)
  const ticket = tickets?.[src]
  const url = src.startsWith('data:image/png;base64,')
    ? src
    : ticket && serviceUrl
      ? serviceUrl + '/api/site-import/preview/image?' + new URLSearchParams({ url: src, ticket })
      : null
  return url ? <img {...props} src={url} referrerPolicy='no-referrer' /> : null
}

/** A compact strip of the pictures an item brings; a picture that doesn’t load drops out. */
const Thumbs = ({ t, item }) => {
  const { shown, more } = thumbsOf(item)
  const [failed, setFailed] = useState(() => new Set())
  const visible = shown.filter(src => !failed.has(src))
  if (!visible.length) return null
  return (
    <div className='odc-wimp-thumbs'>
      {visible.map(src => (
        <PreviewImage
          key={src}
          className='odc-wimp-thumb'
          src={src}
          alt=''
          loading='lazy'
          decoding='async'
          referrerPolicy='no-referrer'
          onError={() => setFailed(prev => new Set(prev).add(src))}
        />
      ))}
      {more > 0 && (
        <span className='odc-wimp-thumb-more'>
          <span aria-hidden='true'>+{more}</span>
          <span className='odc-sr-only'>{t('BUILDER_IMPORT_IMAGES_MORE', '_count_ more images').replace('_count_', more)}</span>
        </span>
      )}
    </div>
  )
}

/**
 * one side of the theme's logo on a surface of its own (light or dark), the picture at a fixed height so one that loads
 * late or fails moves nothing. What the import brings says where it comes from; what the theme has now does not (`provenance`).
 */
const LogoSwatch = ({ t, side, url, generated, provenance, mini }) => {
  const [failed, setFailed] = useState(false)
  const light = side === 'light'
  const shown = url && !failed
  return (
    <figure className='odc-wimp-logo' data-side={side} data-size={mini ? 'mini' : undefined}>
      <figcaption>{light ? t('BUILDER_IMPORT_LOGO_LIGHT', 'On light backgrounds') : t('BUILDER_IMPORT_LOGO_DARK', 'On dark backgrounds')}</figcaption>
      <div className='odc-wimp-logo-stage'>
        {shown
          ? (
            <PreviewImage
              src={url}
              alt={light ? t('BUILDER_IMPORT_LOGO_ALT_LIGHT', 'Logo for light backgrounds') : t('BUILDER_IMPORT_LOGO_ALT_DARK', 'Logo for dark backgrounds')}
              loading='lazy'
              decoding='async'
              referrerPolicy='no-referrer'
              onError={() => setFailed(true)}
            />
            )
          : <span>{t('BUILDER_IMPORT_LOGO_MISSING', 'Not available')}</span>}
      </div>
      {shown && provenance && (generated
        ? (
          <>
            <span className='odc-wimp-chip'><Sparkles className='odc-icon' aria-hidden='true' />{t('BUILDER_IMPORT_LOGO_AI', 'Made with AI')}</span>
            <p className='odc-wimp-hint'>{t('BUILDER_IMPORT_LOGO_AI_CHECK', 'We recolored your logo for this background. Check it before applying.')}</p>
          </>
          )
        : <span className='odc-wimp-chip'>{t('BUILDER_IMPORT_LOGO_ORIGINAL', 'From your site')}</span>)}
    </figure>
  )
}

/** The logo for light and for dark backgrounds, side by side (stacked on a narrow window): what the import brings or what the theme has. */
const LogoPair = ({ t, item, source = 'value', mini }) => (
  <div className='odc-wimp-logos'>
    {logoSides(item, source).map(logo => <LogoSwatch key={logo.side} t={t} {...logo} provenance={source === 'value'} mini={mini} />)}
  </div>
)

/** A picture of the hero in a tile of fixed size: one that loads late or fails leaves the tile empty and moves nothing. */
const HeroTile = ({ src }) => {
  const [failed, setFailed] = useState(false)
  return (
    <span className='odc-wimp-hero-tile'>
      {!failed && <PreviewImage src={src} alt='' loading='lazy' decoding='async' referrerPolicy='no-referrer' onError={() => setFailed(true)} />}
    </span>
  )
}

/**
 * how the hero of the home page will look. One click picks the style (a carousel needs two slides or more); under it,
 * the pictures of the style picked, still (no autoplay). A video is not a choice: the import does not host it, so it is a link.
 */
const HeroPicker = ({ t, item, style, disabled, onStyle }) => {
  const hero = heroOf(item)
  const names = { carousel: t('BUILDER_IMPORT_HERO_CAROUSEL', 'Carousel'), image: t('BUILDER_IMPORT_HERO_IMAGE', 'Image') }
  const options = hero.options.map(value => ({
    value,
    label: (
      <>
        {names[value]}
        {hero.detected === value && <span className='odc-wimp-chip odc-wimp-hero-detected'>{t('BUILDER_IMPORT_HERO_DETECTED', 'Detected on your site')}</span>}
      </>
    )
  }))
  return (
    <div className='odc-wimp-hero'>
      {options.length > 0 && (
        <RadioGroup
          variant='cards'
          hideLabel
          label={t('BUILDER_IMPORT_HERO_STYLE', 'Hero style')}
          options={options}
          value={style}
          disabled={disabled}
          onValueChange={onStyle}
        />
      )}
      {style === 'carousel' && (
        <div className='odc-wimp-hero-strip'>{hero.slides.map(src => <HeroTile key={src} src={src} />)}</div>
      )}
      {style === 'image' && (
        <>
          <div className='odc-wimp-hero-wide'><HeroTile src={hero.image} /></div>
          <p className='odc-wimp-hero-note'>{t('BUILDER_IMPORT_HERO_IMAGE_FALLBACK', 'If your store has no cover image yet, we’ll use this one.')}</p>
        </>
      )}
      {hero.video && (
        <div className='odc-wimp-hero-video'>
          {hero.video.poster && <HeroTile src={hero.video.poster} />}
          <p>
            {t('BUILDER_IMPORT_HERO_VIDEO', 'We found a video in your hero. Upload it in Theme to use it.')}{' '}
            <OutLink t={t} href={hero.video.href}>{t('BUILDER_IMPORT_HERO_VIDEO_LINK', 'Watch the video')}</OutLink>
          </p>
        </div>
      )}
    </div>
  )
}

const Item = ({ t, item, language, storeRecord, selected, replacing, applied, waiting, heroStyle, onToggle, onReplace, onHeroStyle }) => {
  const ctx = { language, t }
  const title = itemTitle(item, t)
  // Already written: it shows as applied and can't be marked again
  const current = hasCurrent(item) && !applied
  const found = previewOf(item, ctx)
  const have = currentOf(item, ctx)
  const hintId = `builder-import-${item.id.replace(/[^a-z0-9_-]/gi, '-')}-hint`
  const badge = diffBadge(item.diff, t)
  const fromOldSite = oldSiteBadge(item, t)
  const check = oldSiteHelp(item, t)
  const providerApp = providerAppWarning(item, t)
  const search = seoPreview(item, storeRecord)
  const others = candidatesOf(item)
  const fromPages = sourceLinksOf(item)
  const logo = item.kind === 'theme_logo'
  const hero = item.kind === 'theme_hero'
  const picker = hero && <HeroPicker t={t} item={item} style={heroStyle} disabled={applied} onStyle={(next) => onHeroStyle(item.id, next)} />
  return (
    <li className='odc-wimp-item' data-selected={selected ? 'true' : undefined}>
      <Checkbox
        label={title}
        checked={selected}
        disabled={applied || (current && !replacing)}
        aria-describedby={current && !replacing ? hintId : undefined}
        onCheckedChange={(next) => (current ? onReplace(item.id, next) : onToggle(item.id, next))}
      />
      <div className='odc-wimp-item-main'>
        <div className='odc-wimp-item-head'>
          <span className='odc-wimp-item-title'>{title}</span>
          <SourceChip t={t} item={item} />
          {fromOldSite && !applied && <StatusBadge family={fromOldSite.family} label={fromOldSite.label} />}
          {badge && !applied && <StatusBadge family={badge.family} label={badge.label} />}
          {applied && <StatusBadge family='done' label={t('BUILDER_IMPORT_RESULT_APPLIED', 'Applied')} />}
          {waiting && !applied && <StatusBadge family='pending' label={t('BUILDER_IMPORT_ITEM_IMAGES_WAIT', 'Images saving')} />}
        </div>
        {!current && (logo ? <LogoPair t={t} item={item} /> : hero ? picker : <p className='odc-wimp-preview'>{found}</p>)}
        {current && (
          <div className='odc-wimp-current'>
            <p id={hintId} className='odc-wimp-current-title'>
              <Info className='odc-icon' aria-hidden='true' />
              {t('BUILDER_IMPORT_HAVE_THIS', 'You already have this')}
            </p>
            <dl className='odc-wimp-compare'>
              <div>
                <dt>{t('BUILDER_IMPORT_YOU_HAVE', 'What you have')}</dt>
                <dd>{logo ? <LogoPair t={t} item={item} source='current' mini /> : have}</dd>
              </div>
              <div>
                <dt>{t('BUILDER_IMPORT_WE_FOUND', 'What we found')}</dt>
                <dd>{logo ? <LogoPair t={t} item={item} mini /> : hero ? picker : found}</dd>
              </div>
            </dl>
            <Switch checked={replacing} onCheckedChange={(next) => onReplace(item.id, next)}>
              {t('BUILDER_IMPORT_REPLACE', 'Replace what I have')}
            </Switch>
          </div>
        )}
        {logo && item.value?.storeLogoSkipped && !applied && <p className='odc-wimp-hint'>{t('BUILDER_IMPORT_LOGO_STORE_SKIPPED', 'Your logo is light, so we didn’t use it as the store logo.')}</p>}
        {others.length > 0 && !applied && <p className='odc-wimp-hint'>{t('BUILDER_IMPORT_ALSO_FOUND', 'Also found: _list_').replace('_list_', () => others.join(', '))}</p>}
        {search && !applied && <p className='odc-wimp-hint'>{t('BUILDER_IMPORT_SEO_PREVIEW', 'Preview: _text_').replace('_text_', () => search)}</p>}
        {check && !applied && <p className='odc-wimp-hint'>{check}</p>}
        {providerApp && !applied && <InlineNotice tone='warning' icon={TriangleAlert} live={false}>{providerApp}</InlineNotice>}
        {fromPages.length > 0 && <FromPages t={t} links={fromPages} />}
        <Thumbs t={t} item={item} />
      </div>
    </li>
  )
}

const Results = ({ t, items, results }) => {
  const byId = new Map(items.map(item => [item.id, item]))
  return (
    <section className='odc-te-card' aria-labelledby='builder-import-results'>
      <div className='odc-te-card-head'>
        <h3 id='builder-import-results'>{t('BUILDER_IMPORT_RESULTS', 'What happened')}</h3>
      </div>
      <ul className='odc-wimp-results'>
        {results.map(result => {
          const status = resultStatus(result.status, t)
          const reason = resultReason(result, t)
          const item = byId.get(result.itemId)
          return (
            <li key={result.itemId} className='odc-wimp-result'>
              <span className='odc-wimp-item-title'>{item ? itemTitle(item, t) : result.itemId}</span>
              <StatusBadge family={status.family} label={status.label} />
              {reason && <p className='odc-wimp-reason'>{reason}</p>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * The review of an import: where each thing came from and what was left out, then what to bring over, group by group.
 * Nothing is sent until «Apply»: an item that would replace something the owner has stays out unless «Replace what I have» is on,
 * and only then its approval carries `confirmOverwrite`.
 */
const Review = ({ t, record, language, applying, onApply, onBack }) => {
  const items = record.items || []
  const [selected, setSelected] = useState(() => initialSelection(items.filter(item => !record.appliedIds?.includes(item.id))))
  const [replacing, setReplacing] = useState(() => initialReplacing(items.filter(item => !record.appliedIds?.includes(item.id))))
  const [done, setDone] = useState(() => new Set(record.appliedIds))
  // the style picked for the hero, by item id; it starts as the one the service proposes
  const [heroStyles, setHeroStyles] = useState(() => Object.fromEntries(items.filter(item => item.kind === 'theme_hero').map(item => [item.id, heroOf(item).style])))
  // The owner went back from the results to the review, to apply what is left
  const [back, setBack] = useState(false)
  const grouped = useMemo(() => IMPORT_GROUPS.map(group => ({ ...group, items: items.filter(item => group.kinds.includes(item.kind)) })).filter(group => group.items.length), [items])

  const flip = (set, id, on) => {
    const next = new Set(set)
    if (on) next.add(id)
    else next.delete(id)
    return next
  }
  const toggle = (id, on) => setSelected(prev => flip(prev, id, on))
  const replace = (id, on) => {
    setReplacing(prev => flip(prev, id, on))
    setSelected(prev => flip(prev, id, on))
  }

  // What the service wrote leaves the selection and shows as applied
  useEffect(() => {
    if (!applying.results) return
    const ids = appliedIds(applying.results)
    const clear = new Set([...ids, ...applying.results.filter(r => r.status === 'conflict').map(r => r.itemId)])
    const keep = (set) => new Set([...set].filter(id => !clear.has(id)))
    setDone(prev => new Set([...prev, ...ids]))
    setSelected(keep)
    setReplacing(keep)
    setBack(false)
  }, [applying.results])

  const approvals = buildApprovals(items, selected, replacing, heroStyles)
  const waiting = new Set(applying.imagesPending?.itemIds || [])
  const waitingTitles = items.filter(item => waiting.has(item.id)).map(item => itemTitle(item, t))

  const finished = !!applying.results && !back
  const needsReview = items.some(item => item.conflict && !done.has(item.id))
  const alreadyApplied = record.status === 'applied' && !finished && !needsReview
  const locked = finished || alreadyApplied || (record.status !== 'ready' && !needsReview)
  const unchanged = (record.unchanged || []).length

  return (
    <div className='odc-wimp-review'>
      <div className='odc-wimp-review-head'>
        <Button variant='ghost' icon={ChevronLeft} onClick={onBack}>{t('BUILDER_IMPORT_BACK', 'Back to the website')}</Button>
        <div>
          <h2>{t('BUILDER_IMPORT_REVIEW_TITLE', 'Review what we found')}</h2>
          <p>
            {t('BUILDER_IMPORT_REVIEW_HELP', 'From _site_. Nothing changes until you apply. What you already have stays as it is unless you choose to replace it.').replace('_site_', hostOf(record.url))}
          </p>
        </div>
      </div>

      {alreadyApplied && (
        <InlineNotice tone='info' icon={Info} live={false}>
          {t('BUILDER_IMPORT_ALREADY_APPLIED', 'This import was already applied. Run a new import to bring over more.')}
        </InlineNotice>
      )}

      {finished && (
        <>
          <InlineNotice tone='info' icon={Info}>{t('BUILDER_IMPORT_DONE', 'Done. Here is what happened to each item.')}</InlineNotice>
          <Results t={t} items={items} results={applying.results} />
        </>
      )}

      {!finished && (
        <>
          {unchanged > 0 && (
            <InlineNotice tone='info' icon={Info} live={false}>
              {unchanged === 1
                ? t('BUILDER_IMPORT_UNCHANGED_ONE', '1 thing you already brought over hasn’t changed, so it’s not listed.')
                : t('BUILDER_IMPORT_UNCHANGED_OTHER', '_count_ things you already brought over haven’t changed, so they’re not listed.').replace('_count_', unchanged)}
            </InlineNotice>
          )}
          {(record.sources || []).length > 0 && <Sources t={t} sources={record.sources} />}
          {grouped.map(group => (
            <section key={group.kind} className='odc-te-card' aria-labelledby={`builder-import-group-${group.kind}`}>
              <div className='odc-te-card-head'>
                <h3 id={`builder-import-group-${group.kind}`}>{group.title(t)}</h3>
              </div>
              <ul className='odc-wimp-items'>
                {group.items.map(item => (
                  <Item
                    key={item.id}
                    t={t}
                    item={item}
                    language={language}
                    storeRecord={record}
                    selected={selected.has(item.id)}
                    replacing={replacing.has(item.id)}
                    applied={done.has(item.id)}
                    waiting={waiting.has(item.id)}
                    heroStyle={heroStyles[item.id]}
                    onToggle={toggle}
                    onReplace={replace}
                    onHeroStyle={(id, style) => setHeroStyles(prev => ({ ...prev, [id]: style }))}
                  />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      {applying.imagesPending && (
        <InlineNotice tone='warning' icon={TriangleAlert} action={<Button size='sm' onClick={() => onApply(approvals)}>{t('BUILDER_RETRY', 'Try again')}</Button>}>
          {t('BUILDER_IMPORT_IMAGES_PENDING', 'Still saving the images: _stored_ of _total_ are ready. Nothing has been changed yet.')
            .replace('_stored_', applying.imagesPending.stored).replace('_total_', applying.imagesPending.total)}
          {waitingTitles.length > 0 && ` ${t('BUILDER_IMPORT_IMAGES_PENDING_ITEMS', 'Waiting on: _items_. Untick them to apply the rest.').replace('_items_', waitingTitles.join(', '))}`}
        </InlineNotice>
      )}
      {applying.error && (
        <InlineNotice tone='danger' icon={CircleAlert} action={<Button size='sm' onClick={() => onApply(approvals)}>{t('BUILDER_RETRY', 'Try again')}</Button>}>
          {t('BUILDER_IMPORT_APPLY_ERROR', 'We couldn’t apply the import. Nothing was lost; try again.')}
        </InlineNotice>
      )}

      <div className='odc-wimp-foot' role='group' aria-label={t('BUILDER_IMPORT_ACTIONS', 'Import actions')}>
        {finished || alreadyApplied
          ? (
            <>
              {finished && (record.status !== 'applied' || needsReview) && <Button onClick={() => setBack(true)}>{t('BUILDER_IMPORT_REVIEW_LEFT', 'Review what’s left')}</Button>}
              <Button variant='primary' onClick={onBack}>{t('BUILDER_IMPORT_BACK', 'Back to the website')}</Button>
            </>
            )
          : (
            <>
              <Button onClick={onBack} disabled={applying.busy}>{t('CANCEL', 'Cancel')}</Button>
              <Button variant='primary' busy={applying.busy} disabled={locked || approvals.length === 0} onClick={() => onApply(approvals)}>
                {t('BUILDER_IMPORT_APPLY', 'Apply _count_ selected').replace('_count_', approvals.length)}
              </Button>
            </>
            )}
      </div>
    </div>
  )
}

export const ImportReview = props => (
  <PreviewContext.Provider value={{ serviceUrl: props.serviceUrl, tickets: props.record.thumbnailTickets }}>
    <Review {...props} />
  </PreviewContext.Provider>
)
