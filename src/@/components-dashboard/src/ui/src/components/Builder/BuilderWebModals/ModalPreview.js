import React, { useLayoutEffect, useRef, useState } from 'react'
import QRCode from 'react-qr-code'

import { ChevronDown, Image as ImageIcon, Megaphone, X } from '../../Shared/Icon'
import { imageUrl, linesOf } from './modalsModel'

// the live preview of a modal inside the editor. Not the website: a facsimile of the six variants on the Dashboard's own
// tokens (phone: bottom sheet; computer: centered), drawn at the device's natural size and scaled to the room the panel has. It reads
// the same values the editor writes; what is empty shows its example in a quiet tone, so a new modal doesn't look broken.
// The whole preview is decorative (aria-hidden, nothing focusable): the editor beside it is what people use.

/** Scales the screen (its natural width) down to the width the stage has; never up. */
const useFit = (device) => {
  const stage = useRef(null)
  const screen = useRef(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const fit = () => {
      const available = stage.current?.clientWidth
      const natural = screen.current?.offsetWidth
      setScale(available && natural ? Math.min(1, available / natural) : 1)
    }
    fit()
    if (typeof ResizeObserver === 'undefined' || !stage.current) return undefined
    const observer = new ResizeObserver(fit)
    observer.observe(stage.current)
    return () => observer.disconnect()
  }, [device])
  return { stage, screen, scale }
}

/** A text the person wrote, or its example while it is empty. */
const Said = ({ as: Tag = 'span', value, example, ...props }) => (
  <Tag data-empty={value ? undefined : 'true'} {...props}>{value || example}</Tag>
)

const Picture = ({ url, className }) => (
  <div className={`odc-bm-pic ${className || ''}`}>
    {url ? <img src={url} alt='' /> : <ImageIcon className='odc-icon' aria-hidden='true' />}
  </div>
)

const Cta = ({ values, example }) => (
  <span className='odc-bm-cta' data-empty={values.cta_label ? undefined : 'true'}>{values.cta_label || example}</span>
)

const Stores = ({ t }) => (
  <span className='odc-bm-stores'>
    <span>App Store</span>
    <span>Google Play</span>
    <span className='odc-bm-fine'>{t('BUILDER_MODALS_PV_SCAN', 'Scan to download')}</span>
  </span>
)

/** The body of each template and variant. `desktop` changes only the app's: a QR and both stores instead of «Open the App». */
const Body = ({ values, desktop, t }) => {
  const { template, variant } = values
  const url = imageUrl(values.image)
  const title = <Said as='h3' value={values.title} example={t('BUILDER_MODALS_PV_TITLE', 'Your headline goes here')} />
  const text = <Said as='p' value={values.text} example={t('BUILDER_MODALS_PV_TEXT', 'Write a short message for your customers.')} className='odc-bm-text' />
  const eyebrow = values.eyebrow ? <span className='odc-bm-eyebrow'>{values.eyebrow}</span> : null
  const exit = (label) => <span className='odc-bm-link'>{label}</span>
  const cta = <Cta values={values} example={t('BUILDER_MODALS_PV_CTA', 'Button text')} />

  if (template === 'app') {
    const action = desktop
      ? (
        <span className='odc-bm-qr'>
          <QRCode value='modal-preview' className='odc-bm-qr-code' />
          <Stores t={t} />
        </span>
        )
      : <>{cta}{exit(t('BUILDER_MODALS_PV_KEEP', 'Keep ordering on the web'))}</>
    if (variant === 'b') {
      const points = linesOf(values.text)
      return (
        <div className='odc-bm-split'>
          <Picture url={url} className='odc-bm-side' />
          <div className='odc-bm-pad'>
            {eyebrow}
            {title}
            {points.length > 0
              ? <ul className='odc-bm-points'>{points.map((point, index) => <li key={index}>{point}</li>)}</ul>
              : text}
            {action}
          </div>
        </div>
      )
    }
    return (
      <>
        <Picture url={url} className='odc-bm-top' />
        <div className='odc-bm-pad' data-center='true'>{eyebrow}{title}{text}{action}</div>
      </>
    )
  }

  if (template === 'offer') {
    if (variant === 'b') {
      return (
        <div className='odc-bm-ticket'>
          <div className='odc-bm-ticket-head'>{eyebrow}{title}</div>
          <div className='odc-bm-pad' data-center='true'>
            {text}
            <span className='odc-bm-perf' />
            <span className='odc-bm-code'>
              <Said value={values.code} example='CODE10' />
              <span className='odc-bm-copy'>{t('BUILDER_MODALS_PV_COPY', 'Copy code')}</span>
            </span>
            {cta}
            {exit(t('BUILDER_MODALS_PV_NO_THANKS', 'No thanks'))}
          </div>
        </div>
      )
    }
    return (
      <>
        <Picture url={url} className='odc-bm-strip' />
        <div className='odc-bm-pad'>{eyebrow}{title}{text}{cta}{exit(t('BUILDER_MODALS_PV_NO_THANKS', 'No thanks'))}</div>
      </>
    )
  }

  if (variant === 'b') {
    const rows = linesOf(values.text).map(line => line.split(/\s*·\s*/))
    return (
      <div className='odc-bm-pad'>
        <span className='odc-bm-badge'><Megaphone className='odc-icon' aria-hidden='true' /></span>
        {eyebrow}
        {title}
        {rows.length > 0
          ? <dl className='odc-bm-rows'>{rows.map(([day, hours], index) => <div key={index}><dt>{day}</dt>{hours && <dd>{hours}</dd>}</div>)}</dl>
          : text}
        {cta}
        {exit(t('BUILDER_MODALS_PV_NOT_NOW', 'Not now'))}
      </div>
    )
  }
  return (
    <>
      <Picture url={url} className='odc-bm-top' />
      <div className='odc-bm-pad'>{eyebrow}{title}{text}{cta}{exit(t('BUILDER_MODALS_PV_NOT_NOW', 'Not now'))}</div>
    </>
  )
}

/** The modal as it looks on a phone (`mobile`) or a computer (`desktop`). `values` are the slot's, read by the editor. */
export const ModalPreview = ({ values, device, t }) => {
  const { stage, screen, scale } = useFit(device)
  const desktop = device === 'desktop'
  return (
    <div ref={stage} className='odc-bm-stage' data-device={device}>
      <div className='odc-bm-frame' style={{ '--bm-scale': scale }}>
        <div ref={screen} className='odc-bm-screen' aria-hidden='true'>
          <div className='odc-bm-site'>
            <span className='odc-bm-site-bar' />
            <span className='odc-bm-site-hero' />
            <span className='odc-bm-site-line' />
            <span className='odc-bm-site-line' />
            <span className='odc-bm-site-line' />
          </div>
          <div className='odc-bm-scrim' />
          <div className='odc-bm-modal' data-template={values.template} data-variant={values.variant} data-device={device} data-wide={values.template === 'app' && values.variant === 'b' ? 'true' : undefined}>
            <span className='odc-bm-x'>{desktop ? <X className='odc-icon' /> : <ChevronDown className='odc-icon' />}</span>
            <Body values={values} desktop={desktop} t={t} />
          </div>
        </div>
      </div>
    </div>
  )
}
