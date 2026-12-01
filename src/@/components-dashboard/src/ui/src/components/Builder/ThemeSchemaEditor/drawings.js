import React, { useId } from 'react'

import { useLanguage } from '../../../../../index'
import { useProductDir } from '../../Shared/Product/useProductDir'

import './theme-controls.css'

// The pictures an option names in the schema (`options[].drawing`, "Name:variant"
// or "NAME.variant"). An unknown name draws nothing: the option still reads.
// redesign B3b: the same pieces, painted by classes of theme-controls.css (odc-tc-drawing-*) in tokens; a variant
// is a `data-variant` the CSS reads instead of a literal size or colour in an inline style.

const svg = (children, { width = 20, height = 20, viewBox = '0 0 24 24' } = {}) => (
  <svg width={width} height={height} viewBox={viewBox} fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' aria-hidden='true'>{children}</svg>
)

const EASING_CURVES = {
  linear: 'M2 28 L42 2',
  ease: 'M2 28 C12 26 14 4 42 2',
  ease_in: 'M2 28 C22 28 34 14 42 2',
  ease_out: 'M2 28 C10 14 22 2 42 2',
  ease_in_out: 'M2 28 C18 28 26 2 42 2'
}

const SHADOW_DIRECTIONS = {
  down: <path d='M12 5v14M6 13l6 6 6-6' />,
  down_right: <path d='M7 7l10 10M9 17h8V9' />,
  down_left: <path d='M17 7L7 17M15 17H7V9' />,
  around: <><circle cx='12' cy='12' r='4' /><circle cx='12' cy='12' r='9' /></>
}

const LINE_LENGTHS = ['full', 'medium', 'small']
const NESTING = ['line', 'indent', 'none']

const LayoutMode = ({ variant }) => (
  <span aria-hidden='true' className='odc-tc-drawing-layout'>
    {variant === 'appointments' && (
      <span className='odc-tc-drawing-layout-chips'>
        {[0, 1, 2].map(index => <span key={index} className='odc-tc-drawing-layout-chip' />)}
      </span>
    )}
    <span className='odc-tc-drawing-layout-grid'>
      {[0, 1, 2].map(item => (
        <span key={item} className='odc-tc-drawing-layout-item'>
          <span className='odc-tc-drawing-layout-picture' data-variant={variant === 'appointments' ? 'round' : undefined} />
          <span className='odc-tc-drawing-layout-line' />
        </span>
      ))}
    </span>
  </span>
)

const TabsSample = ({ variant }) => (
  <span aria-hidden='true' className='odc-tc-drawing-tabs' data-variant={variant}>
    {['A', 'B'].map((name, index) => (
      <span key={name} className='odc-tc-drawing-tab' data-active={index === 0 ? '' : undefined}>
        {name}
        {variant === 'underline' && index === 0 && <span className='odc-tc-drawing-tab-line' />}
      </span>
    ))}
  </span>
)

// Screen designs: a computer and a phone side by side, painted by odc-tc-screen-* classes in tokens.
const DESK = { x: 2, y: 8, w: 160, h: 98 }
const PHONE = { x: 176, y: 2, w: 54, h: 108 }
const rect = (x, y, width, height, className, extra) => <rect x={x} y={y} width={width} height={height} className={className} {...extra} />
const line = (x, y, w, faint) => rect(x, y, w, 3, faint ? 'odc-tc-screen-line' : 'odc-tc-screen-line odc-tc-screen-strong', { rx: 1.5 })
const button = (x, y, w, h = 7) => rect(x, y, w, h, 'odc-tc-screen-action', { rx: 2 })
const ghost = (x, y, w, h = 7) => rect(x, y, w, h, 'odc-tc-screen-ghost', { rx: 2 })
const surface = (x, y, w, h, rx = 0) => rect(x, y, w, h, 'odc-tc-screen-surface', { rx })
const picture = (x, y, w, h) => rect(x, y, w, h, 'odc-tc-screen-accent', { rx: 3 })
const chips = (x, y, missing) => [0, 1, 2].map(i => rect(x + i * 15, y, 13, 5, missing && i === 1 ? 'odc-tc-screen-missing' : i === 0 ? 'odc-tc-screen-fill' : 'odc-tc-screen-chip', { rx: 2.5 }))
const arrowUp = (x, y1, y2) => <path d={`M${x} ${y1} V${y2} M${x - 3} ${y2 + 3} L${x} ${y2} L${x + 3} ${y2 + 3}`} className='odc-tc-screen-stroke' />
const chevron = (x, y) => <path d={`M${x} ${y} l2.5 2 -2.5 2`} className='odc-tc-screen-on-action' />
// A store page under the window, dimmed by the scrim
const pageBehind = (f) => {
  const rows = []
  for (let y = f.y + 16; y < f.y + f.h - 6; y += 12) rows.push(line(f.x + 6, y, f.w * 0.55), line(f.x + 6, y + 5, f.w * 0.35, true))
  return [rect(f.x + 1, f.y + 1, f.w - 2, 8, 'odc-tc-screen-bar'), ...rows, rect(f.x, f.y, f.w, f.h, 'odc-tc-screen-scrim')]
}
const sheet = (p, top) => [...pageBehind(p), surface(p.x, p.y + top, p.w, p.h - top, 7)]
// Children as arguments, so a list needs no keys
const group = (...items) => React.createElement('g', null, ...items.flat())

// Reflect the contents around this frame's center, keeping the device and its label in place.
const reflect = (frame, content, rtl) => rtl
  ? <g transform={`matrix(-1 0 0 1 ${2 * frame.x + frame.w} 0)`}>{content}</g>
  : content

const Device = ({ frame, phone, children }) => {
  const clip = `odc-tc-screen-${useId().replace(/:/g, '')}`
  return (
    <g>
      {rect(frame.x, frame.y, frame.w, frame.h, 'odc-tc-screen-frame', { rx: phone ? 8 : 4 })}
      <clipPath id={clip}>{rect(frame.x + 1, frame.y + 1, frame.w - 2, frame.h - 2, undefined, { rx: phone ? 7 : 3 })}</clipPath>
      <g clipPath={`url(#${clip})`}>{children}</g>
    </g>
  )
}

const ScreenPair = ({ desk, phone }) => {
  const [, t] = useLanguage()
  return (
    <span aria-hidden='true' className='odc-tc-drawing-screens'>
      <svg viewBox='0 0 232 112' className='odc-tc-drawing-screens-picture'>
        <Device frame={DESK}>{desk}</Device>
        <Device frame={PHONE} phone>{phone}</Device>
      </svg>
      <span className='odc-tc-drawing-screens-names' dir='ltr'>
        <span dir='auto'>{t('BUILDER_THEME_DRAWING_COMPUTER', 'Computer')}</span>
        <span dir='auto'>{t('BUILDER_THEME_DRAWING_PHONE', 'Phone')}</span>
      </span>
    </span>
  )
}

const modalPhoto = (x, y, w, h) => rect(x, y, w, h, 'odc-tc-screen-accent')

const modalClose = (x, y) => [
  surface(x - 3, y - 3, 6, 6, 3),
  <path key='close' d={`M${x - 1.2} ${y - 1.2} l2.4 2.4 m0 -2.4 l-2.4 2.4`} className='odc-tc-screen-stroke' />
]

const modalDetails = (x, y, w, showcase) => {
  const groupTop = y + (showcase ? 19 : 12)
  const commentTop = groupTop + 24
  const navigation = showcase
    ? [line(x, y + 11, w * 0.34), line(x + w * 0.43, y + 11, w * 0.27, true), rect(x, y + 15, w * 0.36, 1, 'odc-tc-screen-fill')]
    : []
  return [
    line(x, y, w * 0.57),
    line(x + w * 0.79, y, w * 0.21),
    line(x, y + 5, w * 0.68, true),
    ...navigation,
    line(x, groupTop + 1, w * 0.48),
    rect(x + w * 0.73, groupTop, w * 0.27, 5, 'odc-tc-screen-chip', { rx: 2.5 }),
    ...[7, 15].flatMap(offset => [
      rect(x, groupTop + offset, w, 6, 'odc-tc-screen-option', { rx: 2 }),
      <circle key={offset} cx={x + 4} cy={groupTop + offset + 3} r={1.25} className='odc-tc-screen-option' />,
      line(x + 8, groupTop + offset + 1.5, w * 0.56, true)
    ]),
    rect(x, commentTop, w, 6, 'odc-tc-screen-option', { rx: 2 }),
    line(x + 3, commentTop + 1.5, w * 0.54, true),
    <path key='expand' d={`M${x + w - 8} ${commentTop + 2} l2 2 2 -2`} className='odc-tc-screen-stroke' />
  ]
}

const modalActions = (x, bottom, w) => {
  const y = bottom - 12
  return [
    rect(x, y, w, 1, 'odc-tc-screen-track'),
    rect(x + 4, y + 3, 14, 7, 'odc-tc-screen-option', { rx: 2 }),
    <path key='quantity' d={`M${x + 6} ${y + 6.5} h3 m4 0 h3 m-1.5 -1.5 v3`} className='odc-tc-screen-stroke' />,
    button(x + 21, y + 3, w - 25),
    <path key='add-and-price' d={`M${x + 24} ${y + 6.5} h4 M${x + w - 11} ${y + 6.5} h4`} className='odc-tc-screen-on-action' />
  ]
}

const PhotoProductModal = ({ showcase }) => {
  const d = DESK
  const p = PHONE
  const left = d.x + (showcase ? 16 : 39)
  const top = d.y + 8
  const width = showcase ? 128 : 82
  const height = 82
  const photoWidth = showcase ? 62 : width
  const detailLeft = left + (showcase ? photoWidth : 0)
  const detailWidth = left + width - detailLeft
  // The showcase photo fills the dialog's height. The card photo is a band across its width.
  const photo = showcase
    ? modalPhoto(left, top, photoWidth, height)
    : modalPhoto(left, top, width, 23)
  const phoneTop = p.y + 14
  const phoneBottom = p.y + p.h
  return (
    <ScreenPair
      desk={group(
        pageBehind(d), surface(left, top, width, height, 4),
        photo,
        modalDetails(detailLeft + 5, top + (showcase ? 14 : 27), detailWidth - (showcase ? 11 : 10), showcase),
        showcase && rect(left + width - 4, top + 24, 1.5, 22, 'odc-tc-screen-scrollbar', { rx: 0.75 }),
        modalActions(detailLeft, top + height, detailWidth),
        modalClose(left + width - 6, top + 6)
      )}
      phone={group(
        sheet(p, phoneTop - p.y), modalPhoto(p.x, phoneTop + 5, p.w, showcase ? 18 : 26),
        rect(p.x + p.w / 2 - 6, phoneTop + 1.5, 12, 2, 'odc-tc-screen-handle', { rx: 1 }),
        modalClose(p.x + p.w - 6, phoneTop + 11),
        modalDetails(p.x + 4, phoneTop + (showcase ? 26 : 34), p.w - 8, showcase),
        modalActions(p.x, phoneBottom, p.w)
      )}
    />
  )
}

const ProductModalLayout = ({ variant }) => {
  if (variant === 'card' || variant === 'showcase') return <PhotoProductModal showcase={variant === 'showcase'} />
  const d = DESK
  const p = PHONE
  if (variant === 'steps') {
    const progress = (x, y, w, done) => [rect(x, y, w, 2, 'odc-tc-screen-track'), rect(x, y, done, 2, 'odc-tc-screen-fill')]
    const options = (x, y, w, h, gap) => [0, 1, 2].map(i => rect(x, y + i * gap, w, h, i === 0 ? 'odc-tc-screen-accent' : 'odc-tc-screen-option', { rx: 2 }))
    return (
      <ScreenPair
        desk={group(pageBehind(d), surface(d.x + 92, d.y, 68, d.h), chips(d.x + 98, d.y + 8), progress(d.x + 98, d.y + 17, 56, 19), line(d.x + 98, d.y + 26, 36), options(d.x + 98, d.y + 35, 56, 8, 11), button(d.x + 98, d.y + 84, 56, 8))}
        phone={group(surface(p.x, p.y, p.w, p.h), chips(p.x + 5, p.y + 12), progress(p.x + 5, p.y + 21, p.w - 10, 15), line(p.x + 5, p.y + 30, 30), options(p.x + 5, p.y + 39, p.w - 10, 9, 12), button(p.x + 5, p.y + 96, p.w - 10, 8))}
      />
    )
  }
  return (
    <ScreenPair
      desk={group(pageBehind(d), surface(d.x + 22, d.y + 12, 116, 76, 4), picture(d.x + 28, d.y + 18, 48, 64), line(d.x + 82, d.y + 20, 40), line(d.x + 82, d.y + 27, 30, true), chips(d.x + 82, d.y + 38), line(d.x + 82, d.y + 50, 44, true), line(d.x + 82, d.y + 56, 36, true), button(d.x + 82, d.y + 74, 50))}
      phone={group(sheet(p, 30), rect(p.x + p.w / 2 - 6, p.y + 33, 12, 2, 'odc-tc-screen-handle', { rx: 1 }), picture(p.x + 5, p.y + 39, p.w - 10, 24), line(p.x + 5, p.y + 67, 30), chips(p.x + 5, p.y + 74), line(p.x + 5, p.y + 84, 36, true), button(p.x + 5, p.y + 96, p.w - 10, 8))}
    />
  )
}

const ProductModalMissing = ({ variant }) => {
  const d = DESK
  const p = PHONE
  // guide: the button names the next choice (a chevron); jump: it adds and takes the customer up to what is missing
  const guide = variant === 'guide'
  const missingRow = (x, y, w, h) => guide ? [] : [rect(x, y, w, h, 'odc-tc-screen-soft', { rx: 2 }), line(x + 3, y + h / 2 - 1.5, w * 0.6)]
  return (
    <ScreenPair
      desk={group(pageBehind(d), surface(d.x + 22, d.y + 12, 124, 76, 4), picture(d.x + 28, d.y + 18, 48, 64), line(d.x + 82, d.y + 20, 40), missingRow(d.x + 82, d.y + 28, 52, 6), chips(d.x + 82, d.y + 38, true), line(d.x + 82, d.y + 50, 44, true), button(d.x + 82, d.y + 74, 50), guide ? chevron(d.x + 124, d.y + 75.5) : arrowUp(d.x + 140, d.y + 76, d.y + 41))}
      phone={group(sheet(p, 30), line(p.x + 5, p.y + 38, 30), missingRow(p.x + 5, p.y + 46, p.w - 10, 8), chips(p.x + 5, p.y + 66, true), line(p.x + 5, p.y + 78, 30, true), guide ? [button(p.x + 5, p.y + 96, p.w - 10, 8), chevron(p.x + p.w - 12, p.y + 98)] : [button(p.x + 5, p.y + 96, p.w - 18, 8), arrowUp(p.x + p.w - 7, p.y + 98, p.y + 70)])}
    />
  )
}

const HeaderScroll = ({ variant }) => {
  // reveal: the bar slides partly out (dashed) and the arrows say it comes back on scrolling up
  const reveal = variant === 'reveal'
  const screenOf = (f, phone) => {
    const height = phone ? 12 : 11
    const rows = []
    for (let y = f.y + 6; y < f.y + f.h; y += 12) rows.push(rect(f.x + 6, y, phone ? 14 : 22, 9, 'odc-tc-screen-thumb', { rx: 2 }), line(f.x + (phone ? 24 : 32), y + 1, f.w * 0.4), line(f.x + (phone ? 24 : 32), y + 6, f.w * 0.25, true))
    const top = reveal ? f.y - height + 4 : f.y
    const back = f.x + f.w / 2
    return group(
      surface(f.x, f.y, f.w, f.h), rows, rect(f.x + f.w - 4, f.y + 30, 2, 22, 'odc-tc-screen-scrollbar', { rx: 1 }),
      rect(f.x, top, f.w, height, reveal ? 'odc-tc-screen-header odc-tc-screen-dashed' : 'odc-tc-screen-header'),
      rect(f.x + 5, top + 3.5, phone ? 10 : 18, height - 7, 'odc-tc-screen-fill', { rx: 1 }),
      rect(f.x + f.w - 14, top + 3.5, 8, height - 7, 'odc-tc-screen-cart', { rx: 1.5 }),
      reveal ? [<path key='back' d={`M${back - 6} ${f.y + 14} l3 -3 3 3 M${back + 2} ${f.y + 11} l3 3 3 -3`} className='odc-tc-screen-stroke' />] : []
    )
  }
  return <ScreenPair desk={screenOf(DESK)} phone={screenOf(PHONE, true)} />
}

const AccountInvite = ({ variant }) => {
  const d = DESK
  const p = PHONE
  // in_window: a password field in the window; signup_form: a button that opens the sign-up form (beside it on computers)
  const inWindow = variant === 'in_window'
  const body = (x, y, w) => group(
    <circle cx={x + w / 2} cy={y + 7} r={5} className='odc-tc-screen-accent' />,
    <path d={`M${x + w / 2 - 2.2} ${y + 7} l1.6 1.6 3 -3`} className='odc-tc-screen-stroke' />,
    line(x + w * 0.2, y + 16, w * 0.6), line(x + w * 0.28, y + 22, w * 0.44, true),
    inWindow
      ? [rect(x + 3, y + 30, w - 6, 9, 'odc-tc-screen-option', { rx: 2 }), ...[0, 1, 2, 3, 4].map(i => <circle key={i} cx={x + 8 + i * 4} cy={y + 34.5} r={1.1} className='odc-tc-screen-dot' />), button(x + 3, y + 43, w - 6, 8)]
      : [button(x + 3, y + 31, w - 6, 8), <path key='out' d={`M${x + w - 11} ${y + 37} l3 -3 m-2 0 h2 v2`} className='odc-tc-screen-on-action' />, ghost(x + 3, y + 43, w - 6, 8)]
  )
  const form = inWindow ? [] : [<path key='link' d={`M${d.x + 117} ${d.y + 57} h14`} className='odc-tc-screen-stroke odc-tc-screen-dashed' />, surface(d.x + 133, d.y + 40, 22, 34, 2), ...[0, 1, 2, 3].map(i => rect(d.x + 136, d.y + 44 + i * 7, 16, 4, 'odc-tc-screen-option', { rx: 1 }))]
  return (
    <ScreenPair
      desk={group(pageBehind(d), surface(d.x + 45, d.y + 18, 70, 62, 4), body(d.x + 47, d.y + 22, 66), form)}
      phone={group(sheet(p, 44), body(p.x + 2, p.y + 50, p.w - 4))}
    />
  )
}

// A store page's top bar, and a card of a grid: a picture over a name and a line
const topBar = (f) => rect(f.x + 1, f.y + 1, f.w - 2, 7, 'odc-tc-screen-bar')
const card = (x, y, w, h, faded) => [rect(x, y, w, h, faded ? 'odc-tc-screen-thumb' : 'odc-tc-screen-chip', { rx: 2 }), line(x, y + h + 2, w * 0.7, faded), line(x, y + h + 7, w * 0.45, true)]
const cards = (x, y, columns, rows, w, h, gapX, gapY, faded) => {
  const items = []
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) items.push(...card(x + column * (w + gapX), y + row * (h + gapY), w, h, faded))
  return items
}
const logo = (x, y, size) => [surface(x, y, size, size, 3), rect(x + size * 0.25, y + size * 0.25, size * 0.5, size * 0.5, 'odc-tc-screen-fill', { rx: 1.5 })]
const search = (x, y, w) => [ghost(x, y, w, 7), line(x + 4, y + 2, Math.min(w * 0.4, 24), true)]
// The phone's cart bar: the count and the total as two marks on the button
const cartBar = (p) => [button(p.x + 5, p.y + 96, p.w - 10, 8), <path key='cart' d={`M${p.x + 8} ${p.y + 99.5} h4 M${p.x + p.w - 15} ${p.y + 99.5} h4`} className='odc-tc-screen-on-action' />]
const plus = (x, y) => [<circle key='plus-bg' cx={x} cy={y} r={3} className='odc-tc-screen-action' />, <path key='plus' d={`M${x - 1.5} ${y} h3 M${x} ${y - 1.5} v3`} className='odc-tc-screen-on-action' />]
// A cover with the store name over it; the first chip is the active one
const cover = (x, y, w, h, named) => [picture(x, y, w, h), ...(named ? [line(x + 6, y + h - 14, w * 0.3), line(x + 6, y + h - 8, w * 0.2, true)] : [])]
const chipRow = (x, y, count, width, pitch) => Array.from({ length: count }, (_, i) => rect(x + i * pitch, y, width, 5, i === 0 ? 'odc-tc-screen-fill' : 'odc-tc-screen-chip', { rx: 2.5 }))

const StorePage = ({ variant }) => {
  const d = DESK
  const p = PHONE
  if (variant === 'menu_index' || variant === 'menu_index_no_cart') {
    // Direct menu: a short cover, then the categories down the side, the search and the dishes in rows (text, photo and a +), and (on computers) the cart beside them; without the cart column the dishes take its width
    const noCart = variant === 'menu_index_no_cart'
    const categories = (x, y, w) => [rect(x - 2, y - 2, w + 4, 7, 'odc-tc-screen-soft', { rx: 2 }), line(x, y, w * 0.8), ...[1, 2, 3, 4, 5].map(i => line(x, y + i * 8, w * (i % 2 ? 0.65 : 0.9), true))]
    const dish = (x, y, w, h) => [line(x, y + 1, w * 0.45), line(x, y + 6, w * 0.6, true), rect(x + w - h, y, h, h, 'odc-tc-screen-thumb', { rx: 2 })]
    const dishes = (x, y, columns, count, w, h, gapX, gapY) => Array.from({ length: count }, (_, i) => dish(x + (i % columns) * (w + gapX), y + Math.floor(i / columns) * gapY, w, h)).flat()
    return (
      <ScreenPair
        desk={group(topBar(d), cover(d.x, d.y + 8, d.w, 14), line(d.x + 6, d.y + 26, 30), line(d.x + 40, d.y + 26, 20, true), categories(d.x + 8, d.y + 40, 24), search(d.x + 38, d.y + 37, noCart ? 116 : 74), ...(noCart ? [dishes(d.x + 38, d.y + 50, 3, 9, 36, 10, 4, 14)] : [dishes(d.x + 38, d.y + 50, 2, 6, 35, 10, 4, 14), surface(d.x + 118, d.y + 36, 38, 58, 3), line(d.x + 123, d.y + 42, 20), line(d.x + 123, d.y + 51, 28, true), line(d.x + 123, d.y + 57, 22, true), line(d.x + 123, d.y + 63, 26, true), button(d.x + 123, d.y + 82, 28)]))}
        phone={group(topBar(p), cover(p.x, p.y + 8, p.w, 14), search(p.x + 5, p.y + 26, p.w - 10), line(p.x + 5, p.y + 37, 8), line(p.x + 17, p.y + 37, 10, true), line(p.x + 31, p.y + 37, 8, true), rect(p.x + 3, p.y + 42, p.w - 6, 0.75, 'odc-tc-screen-track'), rect(p.x + 3, p.y + 41.5, 13, 1.5, 'odc-tc-screen-fill'), dishes(p.x + 5, p.y + 47, 1, 4, p.w - 10, 10, 0, 12), [0, 1, 2, 3].map(i => plus(p.x + p.w - 6, p.y + 55 + i * 12)), cartBar(p))}
      />
    )
  }
  if (variant === 'showcase') {
    // Visual showcase: a large cover with the name on it, a row of chips and a grid of big square photos
    const chipsWithSearch = (x, y, count, width, pitch) => [<circle key='lens' cx={x + 2.5} cy={y + 2.5} r={2} className='odc-tc-screen-stroke' />, ...chipRow(x + 9, y, count, width, pitch)]
    return (
      <ScreenPair
        desk={group(topBar(d), cover(d.x, d.y + 8, d.w, 30, true), chipsWithSearch(d.x + 10, d.y + 43, 6, 18, 21), cards(d.x + 10, d.y + 54, 4, 1, 32, 32, 4, 0))}
        phone={group(topBar(p), cover(p.x, p.y + 8, p.w, 26, true), chipsWithSearch(p.x + 5, p.y + 38, 3, 10, 12), cards(p.x + 5, p.y + 47, 2, 2, 20, 20, 4, 12), rect(p.x - 2, p.y + 93, p.w + 4, 20, 'odc-tc-screen-frame'), cartBar(p))}
      />
    )
  }
  // classic: a cover the width of the page, the logo over its edge, the categories as tabs and the products in a grid
  const tabs = (x, y, w) => [rect(x, y + 7, w, 0.75, 'odc-tc-screen-track'), rect(x, y, 16, 5, 'odc-tc-screen-fill', { rx: 2.5 }), ...[1, 2, 3].map(i => rect(x + i * 19, y, 16, 5, 'odc-tc-screen-chip', { rx: 2.5 }))]
  return (
    <ScreenPair
      desk={group(topBar(d), picture(d.x, d.y + 8, d.w, 26), logo(d.x + 10, d.y + 26, 16), line(d.x + 30, d.y + 37, 36), tabs(d.x + 10, d.y + 46, d.w - 20), cards(d.x + 10, d.y + 58, 3, 2, 42, 9, 7, 13))}
      phone={group(topBar(p), picture(p.x, p.y + 8, p.w, 22), logo(p.x + 5, p.y + 24, 12), line(p.x + 20, p.y + 32, 20), tabs(p.x + 5, p.y + 42, p.w - 10), cards(p.x + 5, p.y + 54, 2, 3, 20, 8, 4, 12))}
    />
  )
}

// The store list: three designs that read apart at a glance. List is rows with a small logo and columns of figures, grid is cards with a cover, showcase is large featured cards with dishes above a list.
// A store as a card: the cover, the logo over its lower edge, then the name and a detail line
const coverCard = (x, y, w, coverH, logoSize) => [
  picture(x, y, w, coverH),
  ...logo(x + 3, y + coverH - logoSize / 2, logoSize),
  line(x, y + coverH + logoSize / 2 + 2, w * 0.6),
  line(x, y + coverH + logoSize / 2 + 7.5, w * 0.4, true)
]
// A store as a row: a small logo, the name with its details, and the figures in fixed columns on the right (columns are x offsets from the row's left)
const storeRow = (x, y, w, columns, withRule, nameWidth) => [
  ...logo(x, y, 9),
  line(x + 13, y + 0.5, nameWidth),
  line(x + 13, y + 5.5, nameWidth * 0.65, true),
  ...columns.map(([offset, size, strong, top = 3]) => line(x + offset, y + top, size, !strong)),
  ...(withRule ? [rect(x, y + 11, w, 0.75, 'odc-tc-screen-track')] : [])
]
// A store as a row with a photo: the name and details beside it
const photoRow = (x, y, w, size) => [
  rect(x, y, size, size, 'odc-tc-screen-thumb', { rx: 2 }),
  line(x + size + 4, y + size / 2 - 4.5, w * 0.4),
  line(x + size + 4, y + size / 2 + 0.5, w * 0.26, true),
  line(x + w - 12, y + size / 2 - 1.5, 12, true)
]
// A featured store: its cover with the name, then three of its dishes
const featuredCard = (x, y, w, coverH, dishH) => {
  const dish = (w - 6 - 2 * 3) / 3
  return [
    surface(x, y, w, coverH + dishH + 15, 3),
    picture(x + 3, y + 3, w - 6, coverH),
    line(x + 7, y + coverH - 8, w * 0.35),
    line(x + 7, y + coverH - 2.5, w * 0.22, true),
    ...[0, 1, 2].flatMap(i => [
      rect(x + 3 + i * (dish + 3), y + coverH + 7, dish, dishH, 'odc-tc-screen-accent', { rx: 2 }),
      line(x + 3 + i * (dish + 3), y + coverH + dishH + 9, dish * 0.7, true)
    ])
  ]
}

const BusinessListing = ({ variant }) => {
  const d = DESK
  const p = PHONE
  if (variant === 'showcase') {
    // Featured showcase: large featured stores with a row of their dishes, then the other stores in a list
    return (
      <ScreenPair
        desk={group(
          topBar(d), featuredCard(d.x + 6, d.y + 12, 71, 17, 11), featuredCard(d.x + 83, d.y + 12, 71, 17, 11),
          line(d.x + 6, d.y + 59, 30), photoRow(d.x + 6, d.y + 66, 148, 9), photoRow(d.x + 6, d.y + 78, 148, 9)
        )}
        phone={group(
          topBar(p), featuredCard(p.x + 4, p.y + 12, p.w - 8, 18, 10),
          line(p.x + 4, p.y + 58, 20), photoRow(p.x + 4, p.y + 65, p.w - 8, 10), photoRow(p.x + 4, p.y + 79, p.w - 8, 10), photoRow(p.x + 4, p.y + 93, p.w - 8, 10)
        )}
      />
    )
  }
  if (variant === 'grid') {
    // Refined grid: store cards, each with its cover and logo (the last row is cut off, as the page keeps going)
    return (
      <ScreenPair
        desk={group(topBar(d), line(d.x + 6, d.y + 13, 40), ...[0, 1, 2].flatMap(row => [0, 1, 2, 3].map(column => coverCard(d.x + 6 + column * 38.7, d.y + 22 + row * 35, 32, 15, 9))))}
        phone={group(topBar(p), line(p.x + 5, p.y + 13, 24), ...[0, 1, 2].map(row => coverCard(p.x + 4, p.y + 21 + row * 40, p.w - 8, 22, 11)))}
      />
    )
  }
  // list, the default: a small logo on each row, and the time, fee and rating in columns that line up down the page
  const deskColumns = [[84, 14, true], [108, 14, false], [132, 12, false]]
  const phoneColumns = [[30, 12, true, 1], [30, 10, false, 6.5]]
  return (
    <ScreenPair
      desk={group(
        topBar(d), line(d.x + 6, d.y + 13, 40),
        ...deskColumns.map(([offset, size]) => line(d.x + 6 + offset, d.y + 13, size, true)),
        rect(d.x + 6, d.y + 20, 148, 0.75, 'odc-tc-screen-track'),
        ...Array.from({ length: 6 }, (_, i) => storeRow(d.x + 6, d.y + 24 + i * 12.5, 148, deskColumns, i < 5, 36)).flat()
      )}
      phone={group(
        topBar(p), chips(p.x + 4, p.y + 12),
        ...Array.from({ length: 6 }, (_, i) => storeRow(p.x + 4, p.y + 24 + i * 14, p.w - 8, phoneColumns, i < 5, 14)).flat()
      )}
    />
  )
}

const BusinessListingClosedStores = ({ variant }) => {
  const rtl = useProductDir() === 'rtl'
  const listing = (frame, phone) => {
    const x = frame.x + 5
    const y = frame.y + 23
    const columns = phone ? 1 : 3
    const gap = 6
    const width = (frame.w - 10 - (columns - 1) * gap) / columns
    const results = Array.from({ length: phone ? 3 : 6 }, (_, index) => {
      const left = x + (index % columns) * (width + gap)
      const top = y + Math.floor(index / columns) * 26
      const closed = variant === 'mixed' ? index % 3 === 1 : index >= (phone ? 2 : 4)
      return [
        ...card(left, top, width, 13, closed),
        closed && <circle cx={left + width - 7} cy={top + 6.5} r={3} className='odc-tc-screen-stroke' />,
        closed && <path d={`M${left + width - 7} ${top + 4.5} v2 h1.5`} className='odc-tc-screen-stroke' />
      ]
    }).flat()
    return reflect(frame, group(topBar(frame), line(x, frame.y + 13, phone ? 24 : 37), results), rtl)
  }
  return <ScreenPair desk={listing(DESK, false)} phone={listing(PHONE, true)} />
}

const BusinessListingFilters = ({ variant }) => {
  const rtl = useProductDir() === 'rtl'
  const listing = (frame, phone) => {
    const x = frame.x + 5
    const y = frame.y + 12
    const width = frame.w - 10
    const columns = phone ? 1 : 3
    const gap = 6
    const cardWidth = (width - (columns - 1) * gap) / columns
    const searchWidth = phone ? width : width * 0.4
    const searchX = x + width - searchWidth
    const shortcutY = y + (phone ? 12 : 0)
    const showSheet = variant === 'sheet'
    const panelX = phone ? frame.x : frame.x + 98
    const panelY = phone ? frame.y + 57 : frame.y
    const panelWidth = frame.x + frame.w - panelX
    const content = group(
      topBar(frame),
      ghost(searchX, y, searchWidth, 8),
      line(searchX + 4, y + 2.5, phone ? 21 : 34, true),
      showSheet
        ? [ghost(x, shortcutY, 23, 8), <path key='filter' d={`M${x + 3} ${shortcutY + 2.5} h5 l-2 2 v1.5`} className='odc-tc-screen-stroke' />, line(x + 10, shortcutY + 2.5, 9)]
        : chips(x, shortcutY + 1.5),
      cards(x, shortcutY + 13, columns, phone ? 3 : 2, cardWidth, 13, gap, 12),
      showSheet && [
        rect(frame.x, frame.y, frame.w, frame.h, 'odc-tc-screen-scrim'),
        surface(panelX, panelY, panelWidth, frame.y + frame.h - panelY, phone ? 7 : 0),
        phone && rect(panelX + panelWidth / 2 - 6, panelY + 3, 12, 2, 'odc-tc-screen-handle', { rx: 1 }),
        line(panelX + 5, panelY + 12, 20),
        ...modalClose(panelX + panelWidth - 7, panelY + 13.5),
        ...chips(panelX + 5, panelY + 23),
        ...chips(panelX + 5, panelY + 32)
      ]
    )
    return reflect(frame, content, rtl)
  }
  return <ScreenPair desk={listing(DESK, false)} phone={listing(PHONE, true)} />
}

// The order page: the customer's order after placing it, and while it is on its way
const avatar = (x, y, r) => <circle key='avatar' cx={x} cy={y} r={r} className='odc-tc-screen-accent' />
// A step of a timeline: done (filled), current (ring) or still to come (outline)
const stepDot = (x, y, state) => [
  <circle key='dot' cx={x} cy={y} r={2.5} className={state === 'done' ? 'odc-tc-screen-action' : state === 'now' ? 'odc-tc-screen-accent' : 'odc-tc-screen-option'} />,
  ...(state === 'done' ? [<path key='tick' d={`M${x - 1.1} ${y} l0.9 0.9 l1.6 -1.8`} className='odc-tc-screen-on-action' />] : [])
]
// Steps down a line, each with its label and, once it happened, the time on the right
const timeline = (x, y, count, gap, width, current) => [
  rect(x - 0.4, y, 0.8, gap * (count - 1), 'odc-tc-screen-track'),
  ...Array.from({ length: count }, (_, i) => [
    ...stepDot(x, y + i * gap, i < current ? 'done' : i === current ? 'now' : 'todo'),
    line(x + 7, y + i * gap - 1.5, width * (i === current ? 0.42 : 0.34), i !== current),
    ...(i <= current ? [line(x + width - 10, y + i * gap - 1.5, 10, true)] : [])
  ]).flat()
]
const statusBand = (x, y, w, h) => [
  picture(x, y, w, h),
  <circle key='check' cx={x + 8} cy={y + h / 2} r={3.5} className='odc-tc-screen-action' />,
  <path key='check-mark' d={`M${x + 6.4} ${y + h / 2} l1.2 1.2 l2.2 -2.4`} className='odc-tc-screen-on-action' />,
  line(x + 15, y + h / 2 - 5, w * 0.45),
  line(x + 15, y + h / 2 + 1, w * 0.3, true)
]
// The customer's name stands out: taller than the other lines
const customer = (x, y, w, h, withAddress) => [
  surface(x, y, w, h, 3),
  avatar(x + 8, y + 8, 3.5),
  rect(x + 15, y + 4, Math.min(w * 0.5, 32), 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }),
  line(x + 15, y + 10, w * 0.32, true),
  ...(withAddress ? [line(x + 6, y + 17, w * 0.72, true)] : [])
]
const receiptRow = (x, y, w, size) => [
  rect(x, y, size, size, 'odc-tc-screen-accent', { rx: 2 }),
  line(x + size + 4, y + (size > 6 ? 0.5 : (size - 3) / 2), w * 0.38),
  ...(size > 6 ? [line(x + size + 4, y + size - 3, w * 0.24, true)] : []),
  line(x + w - 12, y + (size - 3) / 2, 12, true)
]
// A rule, then the subtotal and the total (the total alone when short of room)
const receiptTotals = (x, y, w, compact) => [
  rect(x, y, w, 0.75, 'odc-tc-screen-track'),
  ...(compact ? [] : [line(x, y + 4, w * 0.32, true), line(x + w * 0.7, y + 4, w * 0.3, true)]),
  line(x, y + (compact ? 3 : 9), w * 0.36), line(x + w * 0.7, y + (compact ? 3 : 9), w * 0.3)
]
// Order progress as four marks on a bar; the first ones are done
const progressBar = (x, y, w, current) => {
  const gap = w / 3
  return [
    rect(x, y, w, 0.8, 'odc-tc-screen-track'),
    rect(x, y - 0.3, gap * current, 1.4, 'odc-tc-screen-fill'),
    ...[0, 1, 2, 3].flatMap(i => [...stepDot(x + i * gap, y + 0.4, i < current ? 'done' : i === current ? 'now' : 'todo'), line(x + i * gap - gap * 0.3, y + 5, gap * 0.6, true)])
  ]
}
const textButton = (x, y, w, solid) => solid
  ? [button(x, y, w, 8), <path key='label' d={`M${x + 4} ${y + 4} h${w - 8}`} className='odc-tc-screen-on-action' />]
  : [ghost(x, y, w, 8), line(x + 4, y + 2.5, w - 8, true)]
const mapBackground = (x, y, w, h, roads) => [
  rect(x, y, w, h, 'odc-tc-screen-soft'),
  ...roads.map(([rx, ry, rw, rh]) => rect(rx, ry, rw, rh, 'odc-tc-screen-track'))
]
// A sheet over the map: the status with its progress, and the customer's name
const liveSheet = (x, y, w, round, phone) => [
  surface(x, y, w, 48, round),
  ...(phone ? [rect(x + w / 2 - 6, y + 3, 12, 2, 'odc-tc-screen-handle', { rx: 1 })] : []),
  avatar(x + 10, y + (phone ? 13 : 10), 3.5),
  line(x + 17, y + (phone ? 9 : 6), w * 0.3),
  line(x + 17, y + (phone ? 15 : 12), w * 0.2, true),
  rect(x + w - 6 - w * 0.26, y + (phone ? 10 : 7), w * 0.26, 5, 'odc-tc-screen-chip', { rx: 2.5 }),
  rect(x + 6, y + (phone ? 23 : 20), w - 12, 1.2, 'odc-tc-screen-track'),
  rect(x + 6, y + (phone ? 23 : 20), (w - 12) * 0.6, 1.2, 'odc-tc-screen-fill'),
  avatar(x + 10, y + (phone ? 33 : 30), 3.5),
  rect(x + 17, y + (phone ? 29.5 : 26.5), Math.min(w * 0.4, 34), 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }),
  line(x + 17, y + (phone ? 35.5 : 32.5), w * 0.24, true),
  <circle key='call' cx={x + w - 11} cy={y + (phone ? 33 : 30)} r={4} className='odc-tc-screen-action' />
]

const OrderDetails = ({ variant }) => {
  const d = DESK
  const p = PHONE
  if (variant === 'classic') {
    // Classic cards: stacked cards, a four-step progress bar, and buttons with text
    const deskCards = (x, w) => [
      surface(x, d.y + 12, w, 30, 3), line(x + 6, d.y + 16, 34), rect(x + w - 30, d.y + 16, 24, 5, 'odc-tc-screen-chip', { rx: 2.5 }), progressBar(x + 14, d.y + 28, w - 28, 2),
      surface(x, d.y + 46, w, 20, 3), line(x + 6, d.y + 50, 36), line(x + 6, d.y + 55.5, 62, true), line(x + 6, d.y + 60.5, 44, true), textButton(x + w - 58, d.y + 50, 26), textButton(x + w - 30, d.y + 50, 24, true),
      surface(x, d.y + 70, w, 26, 3), line(x + 6, d.y + 74, 40), line(x + w - 24, d.y + 74, 18, true), line(x + 6, d.y + 80, 30, true), line(x + w - 24, d.y + 80, 18, true), rect(x + 6, d.y + 85.5, w - 12, 0.75, 'odc-tc-screen-track'), line(x + 6, d.y + 88, 22), line(x + w - 24, d.y + 88, 18)
    ]
    const phoneCards = (x, w) => [
      surface(x, p.y + 12, w, 30, 3), line(x + 4, p.y + 16, 20), rect(x + w - 17, p.y + 16, 13, 5, 'odc-tc-screen-chip', { rx: 2.5 }), progressBar(x + 7, p.y + 27, w - 14, 2),
      surface(x, p.y + 46, w, 32, 3), line(x + 4, p.y + 50, 22), line(x + 4, p.y + 56, 32, true), line(x + 4, p.y + 61.5, 24, true), textButton(x + 4, p.y + 67, 18), textButton(x + 24, p.y + 67, 18, true),
      surface(x, p.y + 82, w, 24, 3), line(x + 4, p.y + 86, 22), line(x + w - 14, p.y + 86, 10, true), line(x + 4, p.y + 92, 16, true), line(x + w - 14, p.y + 92, 10, true), rect(x + 4, p.y + 97.5, w - 8, 0.75, 'odc-tc-screen-track'), line(x + 4, p.y + 100, 14), line(x + w - 14, p.y + 100, 10)
    ]
    return (
      <ScreenPair
        desk={group(topBar(d), deskCards(d.x + 6, 148))}
        phone={group(topBar(p), phoneCards(p.x + 4, p.w - 8))}
      />
    )
  }
  if (variant === 'live') {
    // Live tracking: a map behind with the route (done so far solid, what is left dashed), and a sheet with the status and the customer
    const roads = (x, y, w, h) => [[x, y + 14, w, 3], [x, y + 32, w, 3], [x + 29, y, 3, h], [x + 89, y, 3, h], [x + 127, y, 3, h]]
    return (
      <ScreenPair
        desk={group(
          topBar(d), mapBackground(d.x + 1, d.y + 8, d.w - 2, d.h - 8, roads(d.x + 1, d.y + 8, d.w - 2, d.h - 8)),
          <path key='done' d={`M${d.x + 31.5} ${d.y + 41.5} H${d.x + 91.5}`} className='odc-tc-screen-stroke' />,
          <path key='left' d={`M${d.x + 91.5} ${d.y + 41.5} V${d.y + 23.5} H${d.x + 129.5}`} className='odc-tc-screen-stroke odc-tc-screen-dashed' />,
          avatar(d.x + 31.5, d.y + 41.5, 3), <circle key='halo' cx={d.x + 91.5} cy={d.y + 41.5} r={6} className='odc-tc-screen-accent' />, <circle key='driver' cx={d.x + 91.5} cy={d.y + 41.5} r={2.5} className='odc-tc-screen-action' />, <circle key='home' cx={d.x + 129.5} cy={d.y + 23.5} r={3.5} className='odc-tc-screen-action' />,
          liveSheet(d.x + 28, d.y + 56, 104, 4, false)
        )}
        phone={group(
          topBar(p), mapBackground(p.x + 1, p.y + 8, p.w - 2, 70, [[p.x + 1, p.y + 22, p.w - 2, 3], [p.x + 1, p.y + 42, p.w - 2, 3], [p.x + 13, p.y + 8, 3, 70], [p.x + 35, p.y + 8, 3, 70]]),
          <path key='done' d={`M${p.x + 14.5} ${p.y + 58} V${p.y + 43.5}`} className='odc-tc-screen-stroke' />,
          <path key='left' d={`M${p.x + 14.5} ${p.y + 43.5} H${p.x + 36.5} V${p.y + 23.5}`} className='odc-tc-screen-stroke odc-tc-screen-dashed' />,
          avatar(p.x + 14.5, p.y + 58, 3), <circle key='halo' cx={p.x + 14.5} cy={p.y + 43.5} r={6} className='odc-tc-screen-accent' />, <circle key='driver' cx={p.x + 14.5} cy={p.y + 43.5} r={2.5} className='odc-tc-screen-action' />, <circle key='home' cx={p.x + 36.5} cy={p.y + 23.5} r={3.5} className='odc-tc-screen-action' />,
          liveSheet(p.x, p.y + 64, p.w, 7, true)
        )}
      />
    )
  }
  // receipt, Status and receipt: a status strip on top, a timeline with the time of each step, the customer's details and a receipt with the products
  const rows = (x, y, w, size, gap, count) => Array.from({ length: count }, (_, i) => receiptRow(x, y + i * gap, w, size)).flat()
  return (
    <ScreenPair
      desk={group(
        topBar(d), statusBand(d.x + 6, d.y + 13, 76, 15), timeline(d.x + 10, d.y + 38, 4, 12, 68, 2),
        customer(d.x + 90, d.y + 13, 64, 28, true),
        surface(d.x + 90, d.y + 45, 64, 51, 3), rows(d.x + 95, d.y + 49, 54, 9, 11, 3), receiptTotals(d.x + 95, d.y + 83, 54)
      )}
      phone={group(
        topBar(p), statusBand(p.x + 4, p.y + 12, 46, 14), timeline(p.x + 8, p.y + 33, 4, 9, 40, 2),
        customer(p.x + 4, p.y + 66, 46, 16, false),
        surface(p.x + 4, p.y + 84, 46, 24, 3), rows(p.x + 8, p.y + 87, 38, 4, 7.5, 2), receiptTotals(p.x + 8, p.y + 99, 38, true)
      )}
    />
  )
}

// The checkout: the same details and payment, in two steps, on one page, or one question at a time
// A step mark under a key of its own, so several in one drawing do not repeat keys
const mark = (id, x, y, state) => stepDot(x, y, state).map(piece => React.cloneElement(piece, { key: `${id}-${piece.key}` }))
// A field: its label above, the box below and, when filled, the value
const field = (x, y, w, filled = true) => [
  line(x, y, w * 0.34, true),
  rect(x, y + 4, w, 6, 'odc-tc-screen-option', { rx: 2 }),
  ...(filled ? [rect(x + 3, y + 6.2, w * 0.42, 1.6, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 0.8 })] : [])
]
const lock = (x, y) => [
  rect(x, y + 2.5, 5, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 1 }),
  <path key='shackle' d={`M${x + 1} ${y + 2.5} v-1 a1.5 1.5 0 0 1 3 0 v1`} className='odc-tc-screen-option' />
]
// Two named steps with a bar each: the first is the current one
const checkoutSteps = (x, y, w) => {
  const half = (w - 4) / 2
  return [0, 1].flatMap(i => [
    ...mark(`step-${i}`, x + i * (half + 4) + 2.5, y + 1.5, i === 0 ? 'now' : 'todo'),
    line(x + i * (half + 4) + 7, y, half * 0.5, i !== 0),
    rect(x + i * (half + 4), y + 6, half, 1.5, i === 0 ? 'odc-tc-screen-fill' : 'odc-tc-screen-track', { rx: 0.75 })
  ])
}
// Payment choices side by side, the first one selected
const payChoices = (x, y, w, count) => {
  const each = (w - 3 * (count - 1)) / count
  return Array.from({ length: count }, (_, i) => [
    rect(x + i * (each + 3), y, each, 8, i === 0 ? 'odc-tc-screen-accent' : 'odc-tc-screen-option', { rx: 2 }),
    rect(x + i * (each + 3) + 3, y + 3, each * 0.4, 2, 'odc-tc-screen-line', { rx: 1 })
  ]).flat()
}
const rule = (x, y, w) => rect(x, y, w, 0.75, 'odc-tc-screen-track')
// What the store will ask for: the customer's name as they typed it
const askedFor = (x, y, w, h) => [rect(x, y, w, h, 'odc-tc-screen-soft', { rx: 2 }), line(x + 4, y + 2, w * 0.5), line(x + 4, y + 6.5, w * 0.34, true)]
// A fixed bar at the foot of the screen
const footBar = (x, y, w, h) => rect(x, y, w, h, 'odc-tc-screen-frame')

const Checkout = ({ variant }) => {
  const d = DESK
  const p = PHONE
  if (variant === 'single_page') {
    // One page: a single sheet with When, Who and Payment, the order as a ticket on the right, one wide button; on the phone a fixed bar says what is missing
    const x = d.x + 6
    const y = d.y
    const tx = x + 106
    const px = p.x + 4
    const pw = 46
    return (
      <ScreenPair
        desk={group(
          topBar(d), surface(x, y + 11, 102, 84, 3),
          line(x + 6, y + 15, 24), mark('when', x + 95, y + 16.5, 'done'), rect(x + 6, y + 20, 60, 6, 'odc-tc-screen-option', { rx: 2 }), ghost(x + 70, y + 20, 26, 6), rule(x + 6, y + 29, 90),
          line(x + 6, y + 32, 30), field(x + 6, y + 37, 42), field(x + 54, y + 37, 42), field(x + 6, y + 50, 42), field(x + 54, y + 50, 42), rule(x + 6, y + 63, 90),
          line(x + 6, y + 66, 22), payChoices(x + 6, y + 71, 90, 3), textButton(x + 6, y + 83, 90, true),
          surface(tx, y + 11, 44, 84, 3), line(tx + 5, y + 16, 24), [0, 1, 2].flatMap(i => receiptRow(tx + 5, y + 25 + i * 10, 34, 7)),
          <path key='perforation' d={`M${tx + 5} ${y + 58} h34`} className='odc-tc-screen-option odc-tc-screen-dashed' />, receiptTotals(tx + 5, y + 62, 34), askedFor(tx + 5, y + 78, 34, 11)
        )}
        phone={group(
          topBar(p),
          line(px + 1, p.y + 12, 18), mark('when', px + pw - 3, p.y + 13.5, 'done'), rect(px, p.y + 18, 30, 7, 'odc-tc-screen-option', { rx: 2 }), ghost(px + 33, p.y + 18, 13, 7), rule(px, p.y + 28, pw),
          line(px + 1, p.y + 31, 22), field(px, p.y + 36, 22), field(px + 24, p.y + 36, 22), field(px, p.y + 49, pw), askedFor(px, p.y + 62, pw, 11), rule(px, p.y + 76, pw),
          line(px + 1, p.y + 79, 16), payChoices(px, p.y + 84, pw, 2),
          footBar(p.x + 1, p.y + 95, p.w - 2, 15), line(px + 1, p.y + 97, 28, true), textButton(px, p.y + 101, pw, true)
        )}
      />
    )
  }
  if (variant === 'steps') {
    // Guided steps: three named steps on top, one big question with large answers, and a bar below with the total and the next step
    const cx = [d.x + 40, d.x + 80, d.x + 120]
    const pcx = [p.x + 10, p.x + 27, p.x + 44]
    const states = ['done', 'now', 'todo']
    const steps = (xs, y, span) => [
      rect(xs[0], y - 0.4, span, 0.8, 'odc-tc-screen-track'),
      ...xs.flatMap((x, i) => [...mark(`step-${i}`, x, y, states[i]), line(x - 9, y + 5, 18, i !== 1)])
    ]
    return (
      <ScreenPair
        desk={group(
          topBar(d), steps(cx, d.y + 16, 80),
          rect(d.x + 46, d.y + 34, 68, 6, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 3 }), line(d.x + 56, d.y + 44, 48, true),
          [0, 1, 2].flatMap(i => [rect(d.x + 29 + i * 36, d.y + 56, 30, 20, i === 0 ? 'odc-tc-screen-accent' : 'odc-tc-screen-option', { rx: 3 }), line(d.x + 37 + i * 36, d.y + 62, 14), line(d.x + 37 + i * 36, d.y + 68, 10, true)]),
          footBar(d.x + 1, d.y + 85, d.w - 2, 12), line(d.x + 10, d.y + 87, 14, true), line(d.x + 10, d.y + 91, 22), textButton(d.x + 110, d.y + 87, 44, true)
        )}
        phone={group(
          topBar(p), steps(pcx, p.y + 14, 34),
          rect(p.x + 6, p.y + 30, 36, 6, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 3 }), line(p.x + 6, p.y + 40, 28, true),
          [0, 1, 2].flatMap(i => [rect(p.x + 5, p.y + 48 + i * 13, 44, 10, i === 0 ? 'odc-tc-screen-accent' : 'odc-tc-screen-option', { rx: 3 }), line(p.x + 10, p.y + 51.5 + i * 13, 18)]),
          footBar(p.x + 1, p.y + 90, p.w - 2, 19), line(p.x + 5, p.y + 92, 12, true), line(p.x + 5, p.y + 96.5, 16), textButton(p.x + 27, p.y + 95, 22, true)
        )}
      />
    )
  }
  // classic, Two steps: the details in an open card, payment locked until they are complete, the order on the side (a collapsed summary on top on the phone)
  const x = d.x + 6
  const y = d.y
  const ax = d.x + 112
  const px = p.x + 4
  const pw = 46
  return (
    <ScreenPair
      desk={group(
        topBar(d), line(x, y + 11, 34), checkoutSteps(x, y + 17, 100),
        surface(x, y + 28, 100, 36, 3), line(x + 6, y + 32, 22), field(x + 6, y + 37, 42), field(x + 52, y + 37, 42), field(x + 6, y + 50, 42), field(x + 52, y + 50, 42),
        surface(x, y + 68, 100, 26, 3), lock(x + 6, y + 72), line(x + 15, y + 72.5, 22), line(x + 6, y + 82, 70, true), line(x + 6, y + 87.5, 40, true),
        surface(ax, y + 11, 44, 83, 3), line(ax + 5, y + 16, 22), [0, 1, 2].flatMap(i => receiptRow(ax + 5, y + 24 + i * 10, 34, 7)), receiptTotals(ax + 5, y + 58, 34), textButton(ax + 5, y + 80, 34, true)
      )}
      phone={group(
        topBar(p),
        surface(px, p.y + 11, pw, 11, 3), [0, 1, 2].flatMap(i => rect(px + 4 + i * 7, p.y + 14, 5, 5, 'odc-tc-screen-accent', { rx: 1.5 })), line(px + pw - 14, p.y + 15.5, 10),
        checkoutSteps(px + 1, p.y + 26, pw - 2),
        surface(px, p.y + 37, pw, 38, 3), line(px + 4, p.y + 41, 20), field(px + 4, p.y + 46, pw - 8), field(px + 4, p.y + 59, pw - 8),
        surface(px, p.y + 79, pw, 16, 3), lock(px + 4, p.y + 83), line(px + 13, p.y + 83.5, 16), line(px + 4, p.y + 90, 30, true),
        footBar(p.x + 1, p.y + 98, p.w - 2, 11), textButton(px, p.y + 99.5, pw, true)
      )}
    />
  )
}

// The home: the same stores and the same address, as a photo banner, a compact band over the stores, or a big headline over a mosaic of types
// The address bar: a pin, the placeholder and a search mark; the search mark is the button when `withButton` is false
const addressBar = (x, y, w, h, withButton) => [
  surface(x, y, w, h, 3),
  <circle key='pin' cx={x + 5} cy={y + h / 2} r={1.6} className='odc-tc-screen-action' />,
  line(x + 10, y + h / 2 - 1.5, w * 0.34, true),
  ...(withButton
    ? [button(x + w - 31, y + 1.5, 29, h - 3), <path key='go' d={`M${x + w - 27} ${y + h / 2} h21`} className='odc-tc-screen-on-action' />]
    : [<circle key='lens' cx={x + w - 6} cy={y + h / 2 - 0.4} r={1.9} className='odc-tc-screen-stroke' />, <path key='handle' d={`M${x + w - 4.6} ${y + h / 2 + 1} l1.6 1.6`} className='odc-tc-screen-stroke' />])
]
// Delivery and Pickup side by side, the first one chosen; over a photo the other one is a light pill
const modeToggle = (x, y, w, overPhoto) => [
  rect(x, y, w, 5, 'odc-tc-screen-action', { rx: 2.5 }),
  rect(x + 3, y + 2, w - 6, 1, 'odc-tc-screen-on-action', { rx: 0.5 }),
  rect(x + w + 2, y, w, 5, overPhoto ? 'odc-tc-screen-surface' : 'odc-tc-screen-chip', { rx: 2.5 })
]
// The photo with its scrim, and the title in light type over it
const veiledPhoto = (x, y, w, h) => [picture(x, y, w, h), rect(x, y, w, h, 'odc-tc-screen-scrim', { rx: 3 })]
const lightLine = (x, y, w, h = 3.5) => rect(x, y, w, h, 'odc-tc-screen-surface', { rx: h / 2 })
// Store types: a photo over its name, in rows
const typeTiles = (x, y, count, w, gap, rows = 1, pitch = w + 10, h = w) => Array.from({ length: count * rows }, (_, i) => {
  const left = x + (i % count) * (w + gap)
  const top = y + Math.floor(i / count) * pitch
  return [picture(left, top, w, h), line(left, top + h + 2, w * 0.8, true)]
}).flat()
// A store row: its logo, the name, a line under it and the delivery time on the right
const nearbyStoreRow = (x, y, w, faded) => [
  rect(x, y, 9, 9, faded ? 'odc-tc-screen-thumb' : 'odc-tc-screen-chip', { rx: 2.5 }),
  line(x + 13, y + 0.5, w * 0.5, faded),
  line(x + 13, y + 5.5, w * 0.3, true),
  rect(x + w - 11, y + 2, 11, 4, 'odc-tc-screen-chip', { rx: 2 })
]

// The account pages: the profile as one form or as an account sheet, and the addresses as a list or as a map beside the list
// The account tabs are always on top of the profile: the first one is the current one
const accountTabs = (x, y, w, count, width, pitch) => [...chipRow(x, y, count, width, pitch), rect(x - 2, y + 8, w, 0.75, 'odc-tc-screen-track')]
// A row of the account sheet: its name, its value and the action that changes it in place; a missing value is dashed and its action solid
const sheetRow = (x, y, w, missing, narrow) => [
  line(x, y, narrow ? 14 : 18, true),
  missing ? rect(x, y + 4, narrow ? 22 : 30, 3, 'odc-tc-screen-missing', { rx: 1.5 }) : line(x, y + 4.5, narrow ? 22 : 32),
  missing ? button(x + w - (narrow ? 15 : 22), y + 1.5, narrow ? 13 : 20, 6) : ghost(x + w - (narrow ? 15 : 22), y + 1.5, narrow ? 13 : 20, 6)
]
const moreDots = (x, y) => [0, 1, 2].map(i => <circle key={`more-${x}-${y}-${i}`} cx={x} cy={y + i * 2.6} r={0.8} className='odc-tc-screen-dot' />)
// A map pin; the chosen one is solid and bigger
const pin = (x, y, chosen) => <path key={`pin-${x}-${y}`} d={chosen ? `M${x} ${y} l-3.2 -5 a3.8 3.8 0 1 1 6.4 0 z` : `M${x} ${y} l-2.4 -3.8 a2.9 2.9 0 1 1 4.8 0 z`} className={chosen ? 'odc-tc-screen-action' : 'odc-tc-screen-accent'} />

const HomeHero = ({ variant }) => {
  const d = DESK
  const p = PHONE
  if (variant === 'nearby') {
    // Stores nearby: a compact band with the address as the main bar and Delivery / Pickup, and under it the types on the left and the stores as rows with their logo
    const typeList = (x, y) => [rect(x - 2, y - 2.5, 28, 7, 'odc-tc-screen-soft', { rx: 2 }), ...[0, 1, 2, 3, 4].flatMap(i => [rect(x, y + i * 9 - 0.5, 4, 4, i === 0 ? 'odc-tc-screen-fill' : 'odc-tc-screen-chip', { rx: 1 }), line(x + 7, y + i * 9 - 1, 14 + (i % 3) * 3, i !== 0)])]
    const rows = (x, y, w, count, gap) => Array.from({ length: count }, (_, i) => nearbyStoreRow(x, y + i * gap, w, false)).flat()
    return (
      <ScreenPair
        desk={group(
          topBar(d), rect(d.x + 1, d.y + 8, d.w - 2, 25, 'odc-tc-screen-soft'),
          line(d.x + 8, d.y + 13, 46), addressBar(d.x + 8, d.y + 20, 104, 9), modeToggle(d.x + 117, d.y + 22, 18),
          typeList(d.x + 8, d.y + 42), line(d.x + 40, d.y + 36, 30),
          rows(d.x + 40, d.y + 43, 56, 5, 10), rows(d.x + 100, d.y + 43, 56, 5, 10)
        )}
        phone={group(
          topBar(p), rect(p.x + 1, p.y + 8, p.w - 2, 34, 'odc-tc-screen-soft'),
          line(p.x + 5, p.y + 12, 30), addressBar(p.x + 5, p.y + 19, p.w - 10, 9), modeToggle(p.x + 5, p.y + 31, 20),
          chipRow(p.x + 5, p.y + 48, 3, 13, 15), line(p.x + 5, p.y + 58, 30),
          [0, 1, 2, 3].flatMap(i => nearbyStoreRow(p.x + 5, p.y + 65 + i * 11, p.w - 10, false))
        )}
      />
    )
  }
  if (variant === 'explore') {
    // Explore: a big headline in type, a line under it and a mosaic of types with their photo
    return (
      <ScreenPair
        desk={group(
          topBar(d), rect(d.x + 8, d.y + 15, 104, 8, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 4 }), rect(d.x + 8, d.y + 26, 72, 8, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 4 }),
          line(d.x + 8, d.y + 38, 56, true), ghost(d.x + 116, d.y + 24, 36, 8), line(d.x + 121, d.y + 26.5, 18, true),
          typeTiles(d.x + 8, d.y + 48, 4, 33, 4, 2, 24, 15)
        )}
        phone={group(
          topBar(p), rect(p.x + 5, p.y + 14, 40, 7, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 3.5 }), rect(p.x + 5, p.y + 24, 28, 7, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 3.5 }),
          line(p.x + 5, p.y + 35, 30, true),
          typeTiles(p.x + 5, p.y + 44, 2, 20, 4, 3, 21, 14)
        )}
      />
    )
  }
  // hero, Banner: the photo with its veil, the title, Delivery / Pickup, the address and a button, and under it the types
  return (
    <ScreenPair
      desk={group(
        topBar(d), veiledPhoto(d.x + 1, d.y + 8, d.w - 2, 44),
        lightLine(d.x + 36, d.y + 15, 88, 4), lightLine(d.x + 52, d.y + 22, 56, 4), modeToggle(d.x + 60, d.y + 29, 19, true), addressBar(d.x + 28, d.y + 38, 104, 9, true),
        line(d.x + 8, d.y + 58, 34), typeTiles(d.x + 8, d.y + 65, 8, 14, 5)
      )}
      phone={group(
        topBar(p), veiledPhoto(p.x + 1, p.y + 8, p.w - 2, 54),
        lightLine(p.x + 8, p.y + 15, 38, 4), lightLine(p.x + 14, p.y + 22, 26, 4), modeToggle(p.x + 7, p.y + 29, 19, true), addressBar(p.x + 5, p.y + 38, p.w - 10, 9), button(p.x + 5, p.y + 50, p.w - 10, 8), rect(p.x + 12, p.y + 53.5, p.w - 24, 1, 'odc-tc-screen-on-action'),
        line(p.x + 5, p.y + 68, 26), typeTiles(p.x + 5, p.y + 75, 4, 8, 4, 2, 17)
      )}
    />
  )
}

const Profile = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const px = p.x + 4
  const pw = 46
  if (variant === 'record') {
    // Account sheet: who the store sees on top, what is missing to order, and each detail as a row changed in place
    const x = d.x + 44
    const y = d.y
    return (
      <ScreenPair
        desk={group(
          topBar(d), accountTabs(d.x + 8, y + 12, 150, 4, 16, 19),
          avatar(d.x + 16, y + 31, 7), rect(d.x + 28, y + 25, 38, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }), line(d.x + 28, y + 31, 52, true), line(d.x + 28, y + 36, 40, true),
          rect(d.x + 8, y + 42, 146, 9, 'odc-tc-screen-soft', { rx: 2 }), line(d.x + 13, y + 45, 60), button(d.x + 120, y + 43.5, 30, 6),
          rect(d.x + 6, y + 54, 34, 7, 'odc-tc-screen-soft', { rx: 2 }), [0, 1, 2, 3, 4].map(i => line(d.x + 9, y + 56 + i * 8, i === 0 ? 24 : 22, i !== 0)),
          surface(x, y + 55, 112, 41, 3), [0, 1, 2, 3].flatMap(i => sheetRow(x + 6, y + 58 + i * 9.5, 100, i === 2)), [1, 2, 3].map(i => rule(x + 6, y + 56.5 + i * 9.5, 100))
        )}
        phone={group(
          topBar(p), accountTabs(p.x + 5, p.y + 12, 52, 4, 14, 17),
          avatar(p.x + 12, p.y + 31, 6.5), rect(p.x + 22, p.y + 26, 24, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }), line(p.x + 22, p.y + 32, 28, true), line(p.x + 22, p.y + 37, 20, true),
          rect(px, p.y + 44, pw, 13, 'odc-tc-screen-soft', { rx: 2 }), line(px + 4, p.y + 47, 28), line(px + 4, p.y + 52, 20, true), button(px + 31, p.y + 47.5, 12, 6),
          surface(px, p.y + 61, pw, 43, 3), [0, 1, 2, 3].flatMap(i => sheetRow(px + 4, p.y + 64 + i * 10, pw - 8, i === 2, true)), [1, 2, 3].map(i => rule(px + 4, p.y + 62.5 + i * 10, pw - 8))
        )}
      />
    )
  }
  // classic, One form: the photo on the side, one card with a labelled field for each detail, and one Save button; on the phone Save is a fixed bar
  const x = d.x + 58
  const y = d.y
  return (
    <ScreenPair
      desk={group(
        topBar(d), accountTabs(d.x + 8, y + 12, 150, 4, 16, 19),
        avatar(d.x + 28, y + 38, 12), textButton(d.x + 11, y + 55, 34), line(d.x + 14, y + 66, 28, true),
        surface(d.x + 52, y + 25, 102, 72, 3), line(x, y + 29, 22),
        field(x, y + 34, 42), field(x + 50, y + 34, 42), field(x, y + 47, 42), field(x + 50, y + 47, 42),
        askedFor(x, y + 59, 92, 10), field(x, y + 71, 42), field(x + 50, y + 71, 42), textButton(x, y + 85, 36, true), textButton(x + 40, y + 85, 28)
      )}
      phone={group(
        topBar(p), accountTabs(p.x + 5, p.y + 12, 52, 4, 14, 17),
        avatar(p.x + 12, p.y + 31, 7), textButton(p.x + 23, p.y + 26, 26),
        field(px, p.y + 41, 22), field(px + 24, p.y + 41, 22), field(px, p.y + 54, pw), askedFor(px, p.y + 67, pw, 10), field(px, p.y + 80, pw),
        footBar(p.x + 1, p.y + 95, p.w - 2, 15), textButton(px, p.y + 99, pw, true)
      )}
    />
  )
}

const AddressList = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const px = p.x + 4
  const pw = 46
  const y = d.y
  if (variant === 'map_list') {
    // Map and list: a panel with the addresses and a pin for each on a map beside it (above the list on the phone); the chosen address is marked on both
    const roads = (f, h) => [[f.x, f.y + h * 0.38, f.w, 4], [f.x + f.w * 0.34, f.y, 4, h], [f.x + f.w * 0.72, f.y, 3, h], [f.x, f.y + h * 0.78, f.w, 3]]
    const mapD = { x: d.x + 72, y: y + 24, w: 88, h: 73 }
    const mapP = { x: p.x + 1, y: p.y + 9, w: p.w - 2, h: 40 }
    const addresses = (x, top, count, pitch, w) => Array.from({ length: count }, (_, i) => [
      ...(i === 0 ? [rect(x - 3, top + i * pitch - 2.5, w + 6, pitch - 1, 'odc-tc-screen-soft', { rx: 2 })] : []),
      rect(x, top + i * pitch, 6, 6, i === 0 ? 'odc-tc-screen-accent' : 'odc-tc-screen-thumb', { rx: 2 }),
      line(x + 10, top + i * pitch - 0.5, 22, i !== 0), line(x + 10, top + i * pitch + 4.5, w - 22, true),
      ...moreDots(x + w - 2, top + i * pitch)
    ]).flat()
    return (
      <ScreenPair
        desk={group(
          topBar(d), line(d.x + 6, y + 12, 40), line(d.x + 6, y + 17.5, 24, true),
          surface(d.x + 6, y + 24, 62, 73, 3), line(d.x + 11, y + 28, 28), button(d.x + 44, y + 27, 18, 6),
          addresses(d.x + 12, y + 41, 4, 13.5, 50),
          mapBackground(mapD.x, mapD.y, mapD.w, mapD.h, roads(mapD, mapD.h)), pin(d.x + 98, y + 56), pin(d.x + 140, y + 74), pin(d.x + 112, y + 82),
          pin(d.x + 124, y + 46, true), surface(d.x + 108, y + 26, 32, 9, 2), line(d.x + 112, y + 27.5, 16), line(d.x + 112, y + 31.5, 22, true)
        )}
        phone={group(
          topBar(p), mapBackground(mapP.x, mapP.y, mapP.w, mapP.h, roads(mapP, mapP.h)), pin(p.x + 14, p.y + 32), pin(p.x + 36, p.y + 24, true), pin(p.x + 44, p.y + 36),
          surface(p.x + 2, p.y + 44, p.w - 4, 70, 5), line(px + 1, p.y + 50, 26), button(px + 29, p.y + 49, 17, 6),
          addresses(px + 1, p.y + 63, 3, 15, pw - 3)
        )}
      />
    )
  }
  // classic, List: a title and Add on top, then one card per address: the circle chooses it, Edit and Delete are words; the map only shows when adding or editing
  const rowOf = (x, top, w, i, narrow) => [
    surface(x, top, w, narrow ? 25 : 19, 3),
    <circle key={`radio-${i}`} cx={x + 7} cy={top + (narrow ? 8 : 9.5)} r={3} className={i === 0 ? 'odc-tc-screen-accent' : 'odc-tc-screen-option'} />,
    ...(i === 0 ? [<circle key={`radio-on-${i}`} cx={x + 7} cy={top + (narrow ? 8 : 9.5)} r={1.3} className='odc-tc-screen-dot' />] : []),
    line(x + 15, top + 4, narrow ? 14 : 26), ...(i === 0 ? [rect(x + (narrow ? 32 : 45), top + 3.5, narrow ? 12 : 24, 4.5, 'odc-tc-screen-chip', { rx: 2.25 })] : []),
    line(x + 15, top + (narrow ? 9.5 : 10), narrow ? 28 : 58, true), ...(narrow ? [line(x + 15, top + 14.5, 20, true)] : []),
    line(x + (narrow ? 15 : w - 40), top + (narrow ? 20 : 8.5), 11), line(x + (narrow ? 30 : w - 24), top + (narrow ? 20 : 8.5), 12, true)
  ]
  const x = d.x + 20
  return (
    <ScreenPair
      desk={group(
        topBar(d), line(x, y + 13, 40), line(x, y + 19, 26, true), button(x + 88, y + 12, 32),
        [0, 1, 2].flatMap(i => rowOf(x, y + 28 + i * 22, 120, i, false))
      )}
      phone={group(
        topBar(p), line(px + 1, p.y + 12, 24), button(px + 29, p.y + 11, 17, 6), line(px + 1, p.y + 17, 20, true),
        [0, 1, 2].flatMap(i => rowOf(px, p.y + 25 + i * 27, pw, i, true))
      )}
    />
  )
}

// The home page of Full Website: the restaurant's own page before its menu, in three layouts
const nameWords = (x, y, widths, h, gap) => {
  let left = x
  return widths.map(w => {
    const word = rect(left, y, w, h, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 })
    left += w + gap
    return word
  })
}
// "Open now" mark: a dot and a short line
const openNow = (x, y, w) => [<circle key='open-dot' cx={x + 1.5} cy={y + 1.5} r={1.5} className='odc-tc-screen-action' />, line(x + 5, y, w, true)]
// The top bar: the name's mark at the start and the order button at the end; computers also show the anchors
const landingHeader = (f, phone, anchors = 2) => [
  topBar(f),
  rect(f.x + 5, f.y + 2.8, phone ? 6 : 9, 3.4, 'odc-tc-screen-fill', { rx: 1 }),
  ...(phone ? [] : Array.from({ length: anchors }, (_, i) => line(f.x + 22 + i * 14, f.y + 3.5, 9, true))),
  rect(f.x + f.w - (phone ? 15 : 21), f.y + 2.2, phone ? 10 : 16, 4.6, 'odc-tc-screen-action', { rx: 2.3 })
]
// A label on a solid button
const buttonLabel = (x, y, w, h) => <path key={`label-${x}-${y}`} d={`M${x + 4} ${y + h / 2} h${w - 8}`} className='odc-tc-screen-on-action' />
const solidButton = (x, y, w, h = 6.5) => [button(x, y, w, h), buttonLabel(x, y, w, h)]
// The order bar that stays at the bottom of the phone: open now, and the button
const orderBar = (p) => [
  surface(p.x - 1, p.y + 95, p.w + 2, 16),
  ...openNow(p.x + 5, p.y + 100.5, 12),
  button(p.x + p.w - 27, p.y + 98, 22, 7),
  buttonLabel(p.x + p.w - 27, p.y + 98, 22, 7)
]
// A photo that stands on its own, with no text over it
const photoBlock = (x, y, w, h) => [picture(x, y, w, h), <circle key='sun' cx={x + w * 0.7} cy={y + h * 0.34} r={Math.min(w, h) * 0.12} className='odc-tc-screen-soft' />]
const dishTile = (x, y, w, h) => [rect(x, y, w, h, 'odc-tc-screen-chip', { rx: 2 }), line(x, y + h + 2, w * 0.7)]
// A row of the menu: name, a line of description, the price and a +
const menuRow = (x, y, w) => [
  line(x, y, w * 0.42),
  line(x, y + 5, w * 0.62, true),
  line(x + w - 24, y, 12, true),
  ...plus(x + w - 4, y + 3),
  rect(x, y + 9, w, 0.75, 'odc-tc-screen-track')
]
// Numbered headlines: the number in the action colour, the title and a price
const numberedRow = (x, y, w, index) => [
  rect(x, y + 0.2, 4, 2.6, 'odc-tc-screen-fill', { rx: 1 }),
  line(x + 8, y, w * (index % 2 ? 0.5 : 0.6)),
  line(x + w - 10, y, 10, true)
]
// The moving strip of dishes: a band in the action colour with the names in the page's background colour
const dishStrip = (x, y, w, h) => [
  rect(x, y, w, h, 'odc-tc-screen-action'),
  ...[[6, 26], [38, 22], [66, 30], [102, 18], [126, 28]].map(([left, width]) => surface(x + left, y + (h - 3) / 2, width, 3, 1.5))
]

const Landing = ({ variant }) => {
  const d = DESK
  const p = PHONE
  if (variant === 'classic') {
    // Refined showcase: the name and the photo in a block of its own, the services, the dishes with one large, the gallery as a mosaic and the visit
    const mosaic = (x, y) => [[0, 0, 28, 10], [31, 0, 18, 4.5], [31, 5.5, 18, 4.5], [52, 0, 34, 10], [89, 0, 24, 10], [116, 0, 26, 10]].map(([left, top, w, h]) => rect(x + left, y + top, w, h, 'odc-tc-screen-track', { rx: 1.5 }))
    const services = (x, y, w, h) => [rect(x, y, w, h, 'odc-tc-screen-soft'), ...[0, 1, 2].flatMap(i => [<circle key={`service-${i}`} cx={x + 12 + i * 48} cy={y + h / 2} r={2} className='odc-tc-screen-accent' />, line(x + 17 + i * 48, y + h / 2 - 1.5, 22)])]
    return (
      <ScreenPair
        desk={group(
          landingHeader(d, false),
          openNow(d.x + 6, d.y + 11, 14), ...nameWords(d.x + 6, d.y + 17, [26, 18], 4.5, 3), ...nameWords(d.x + 6, d.y + 24, [20, 14], 4.5, 3), line(d.x + 6, d.y + 31, 40, true), solidButton(d.x + 6, d.y + 35, 24), ghost(d.x + 33, d.y + 35, 24, 6.5),
          photoBlock(d.x + 86, d.y + 9, 68, 32),
          services(d.x, d.y + 44, d.w, 7),
          rect(d.x + 6, d.y + 54, 40, 24, 'odc-tc-screen-chip', { rx: 2 }),
          [0, 1, 2, 3, 4, 5].flatMap(i => dishTile(d.x + 51 + (i % 3) * 35, d.y + 54 + Math.floor(i / 3) * 14, 31, 8)),
          mosaic(d.x + 6, d.y + 83),
          rect(d.x, d.y + 96, d.w, 8, 'odc-tc-screen-soft')
        )}
        phone={group(
          landingHeader(p, true),
          photoBlock(p.x, p.y + 9, p.w, 20),
          openNow(p.x + 5, p.y + 33, 12), ...nameWords(p.x + 5, p.y + 38, [22, 14], 4.5, 3), ...nameWords(p.x + 5, p.y + 45, [18, 10], 4.5, 3), solidButton(p.x + 5, p.y + 53, 25), ghost(p.x + 32, p.y + 53, 17, 6.5),
          services(p.x, p.y + 63, p.w, 7),
          rect(p.x + 5, p.y + 74, p.w - 10, 13, 'odc-tc-screen-chip', { rx: 2 }),
          [0, 1].flatMap(i => dishTile(p.x + 5 + i * 24, p.y + 89, 20, 4)),
          orderBar(p)
        )}
      />
    )
  }
  if (variant === 'magazine') {
    // Restaurant magazine: the name across the whole width, four numbered headlines beside the photo, a strip of dishes and dishes with a description
    const headlines = (x, y, w, pitch, count) => Array.from({ length: count }, (_, i) => numberedRow(x, y + i * pitch, w, i)).flat()
    return (
      <ScreenPair
        desk={group(
          landingHeader(d, false, 0),
          ...nameWords(d.x + 6, d.y + 11, [34, 18, 36, 24, 12], 11, 4),
          photoBlock(d.x + 6, d.y + 28, 84, 46),
          openNow(d.x + 96, d.y + 28, 14), line(d.x + 96, d.y + 34, 54), line(d.x + 96, d.y + 39, 40), solidButton(d.x + 96, d.y + 44, 26, 6), ghost(d.x + 125, d.y + 44, 26, 6),
          headlines(d.x + 96, d.y + 56, 58, 5, 4),
          dishStrip(d.x, d.y + 77, d.w, 9),
          [0, 1].flatMap(i => [rect(d.x + 6 + i * 78, d.y + 89, 14, 9, 'odc-tc-screen-chip', { rx: 2 }), line(d.x + 24 + i * 78, d.y + 89, 28), line(d.x + 24 + i * 78, d.y + 94, 44, true)])
        )}
        phone={group(
          landingHeader(p, true),
          ...nameWords(p.x + 5, p.y + 12, [26, 14], 9, 3), ...nameWords(p.x + 5, p.y + 23, [30, 8], 9, 3),
          openNow(p.x + 5, p.y + 35, 12), line(p.x + 5, p.y + 41, 40), solidButton(p.x + 5, p.y + 47, 25), ghost(p.x + 32, p.y + 47, 17, 6.5),
          photoBlock(p.x, p.y + 58, p.w, 15),
          headlines(p.x + 5, p.y + 76, p.w - 10, 5, 2),
          dishStrip(p.x, p.y + 87, p.w, 7),
          orderBar(p)
        )}
      />
    )
  }
  // menu, The menu first: the name with the way to order, and a board of dishes with prices beside it; the categories as tabs and the dishes as rows below
  const choice = (x, y, w, selected) => [rect(x, y, w, 7, selected ? 'odc-tc-screen-accent' : 'odc-tc-screen-option', { rx: 2 }), line(x + 4, y + 2, w - 8, !selected)]
  const board = (x, y, w, rows, pitch) => [
    surface(x, y, w, rows * pitch + 4, 3),
    ...Array.from({ length: rows }, (_, i) => [rect(x + 4, y + 3 + i * pitch, pitch - 2, pitch - 2, 'odc-tc-screen-chip', { rx: 1.5 }), line(x + pitch + 4, y + 3 + i * pitch + (pitch - 5) / 2, w * 0.4, i !== 0), line(x + w - 15, y + 3 + i * pitch + (pitch - 5) / 2, 11, true)]).flat()
  ]
  return (
    <ScreenPair
      desk={group(
        landingHeader(d, false),
        openNow(d.x + 6, d.y + 11, 14), ...nameWords(d.x + 6, d.y + 17, [28, 20], 4.5, 3), ...nameWords(d.x + 6, d.y + 24, [22, 14], 4.5, 3),
        <circle key='pin' cx={d.x + 7.5} cy={d.y + 32.5} r={1.4} className='odc-tc-screen-option' />, line(d.x + 11, d.y + 31, 40, true),
        choice(d.x + 6, d.y + 35, 25, true), choice(d.x + 33, d.y + 35, 25, false), solidButton(d.x + 6, d.y + 44, 52, 6),
        board(d.x + 92, d.y + 10, 62, 4, 9),
        chipRow(d.x + 6, d.y + 55, 5, 18, 21),
        [0, 1].flatMap(column => [0, 1, 2].flatMap(row => menuRow(d.x + 6 + column * 78, d.y + 66 + row * 11, 70)))
      )}
      phone={group(
        landingHeader(p, true),
        openNow(p.x + 5, p.y + 10, 12), ...nameWords(p.x + 5, p.y + 14, [24, 16], 4.5, 3), ...nameWords(p.x + 5, p.y + 21, [20, 12], 4.5, 3),
        choice(p.x + 5, p.y + 28, 21, true), choice(p.x + 28, p.y + 28, 21, false), solidButton(p.x + 5, p.y + 37, p.w - 10, 6),
        board(p.x + 5, p.y + 46, p.w - 10, 3, 6),
        chipRow(p.x + 5, p.y + 70, 3, 12, 14),
        [0, 1].flatMap(row => menuRow(p.x + 5, p.y + 78 + row * 9.5, p.w - 10)),
        orderBar(p)
      )}
    />
  )
}

// The wallet and the promotions: the wallet in tabs or all in one page, the offers as cards or as coupons
// A balance: the amount, what it is for and, when asked, the level bar; the chosen one is tinted
const balanceCard = (x, y, w, h, chosen, level) => [
  rect(x, y, w, h, chosen ? 'odc-tc-screen-accent' : 'odc-tc-screen-surface', { rx: 3 }),
  rect(x + 4, y + 4.5, w * 0.5, 6, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 3 }),
  line(x + 4, y + 14, w * 0.7, true),
  ...(level ? [rect(x + 4, y + h - 5, w - 8, 1.5, 'odc-tc-screen-track', { rx: 0.75 }), rect(x + 4, y + h - 5, (w - 8) * 0.55, 1.5, 'odc-tc-screen-fill', { rx: 0.75 })] : [])
]
// Movements: what it was and when on the left, the signed amount on the right
const movementRows = (x, y, w, count, pitch, narrow) => Array.from({ length: count }, (_, i) => [
  line(x, y + i * pitch, narrow ? 18 : 40), line(x, y + i * pitch + 4.5, narrow ? 12 : 24, true),
  rect(x + w - (narrow ? 13 : 20), y + i * pitch + 1.5, narrow ? 13 : 20, 3, i === 1 ? 'odc-tc-screen-line odc-tc-screen-strong' : 'odc-tc-screen-line', { rx: 1.5 }),
  ...(i > 0 ? [rule(x, y + i * pitch - 3, w)] : [])
]).flat()
// A gift card: its picture, its name and the action on it
const giftTile = (x, y, w) => [
  rect(x, y, w, 20, 'odc-tc-screen-soft', { rx: 3 }), picture(x + 3, y + 3, 14, 14),
  line(x + 21, y + 4, w - 28), line(x + 21, y + 9, w * 0.3, true), ghost(x + w - 20, y + 12, 17, 5)
]

const Wallets = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const px = p.x + 4
  const pw = 46
  const y = d.y
  if (variant === 'single_page') {
    // All in one page: the two balances on top choose the movements below; gift cards (redeem, gift, bought) beside the list, and below it on the phone
    const x = d.x + 6
    return (
      <ScreenPair
        desk={group(
          topBar(d),
          balanceCard(x, y + 12, 46, 27, true, true), balanceCard(x + 49, y + 12, 46, 27),
          line(x, y + 45, 30), movementRows(x, y + 53, 95, 4, 11),
          line(d.x + 108, y + 13, 32), surface(d.x + 108, y + 19, 48, 21, 3), field(d.x + 111, y + 22, 42, false), button(d.x + 111, y + 33, 20, 5),
          giftTile(d.x + 108, y + 47, 48), giftTile(d.x + 108, y + 71, 48)
        )}
        phone={group(
          topBar(p),
          balanceCard(px, p.y + 12, 22, 25, true), balanceCard(px + 24, p.y + 12, 22, 25),
          line(px, p.y + 42, 22), movementRows(px, p.y + 49, pw, 3, 10, true),
          rule(px, p.y + 79, pw), line(px, p.y + 82, 28), giftTile(px, p.y + 88, pw)
        )}
      />
    )
  }
  // classic, Tabs: a tab for each wallet, one balance card and its movements; the gift card is a view of its own
  const x = d.x + 8
  return (
    <ScreenPair
      desk={group(
        topBar(d), accountTabs(x, y + 12, 150, 2, 24, 28),
        balanceCard(x, y + 25, 146, 26), ghost(x + 112, y + 33, 28, 7),
        line(x, y + 57, 30), movementRows(x, y + 66, 146, 3, 10)
      )}
      phone={group(
        topBar(p), accountTabs(px, p.y + 12, 50, 2, 20, 23),
        balanceCard(px, p.y + 26, pw, 26), ghost(px + pw - 18, p.y + 44, 14, 5),
        line(px, p.y + 58, 24), movementRows(px, p.y + 66, pw, 4, 10, true)
      )}
    />
  )
}

// An offer card: its value first, then its name, how long it lasts and the code to copy
const offerCard = (x, y, w, h) => [
  surface(x, y, w, h, 3), rect(x + 3, y + 3, w - 6, 11, 'odc-tc-screen-soft', { rx: 2 }), rect(x + 7, y + 6, w * 0.35, 5, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2.5 }),
  line(x + 4, y + 17, w * 0.7), line(x + 4, y + 21.5, w * 0.5, true), ghost(x + 4, y + h - 8, w * 0.4, 6), line(x + w * 0.55, y + h - 6.5, w * 0.3, true)
]
// A coupon: the value on the stub, a perforation, then the name, the code and its action; two notches mark the cut
const couponTile = (x, y, w, h, stub) => [
  surface(x, y, w, h, 3), rect(x + 1, y + 1, stub, h - 2, 'odc-tc-screen-soft', { rx: 2.5 }),
  rect(x + 4, y + h * 0.33, stub - 7, 5, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2.5 }), line(x + 5, y + h * 0.33 + 8, stub - 9, true),
  <path key={`cut-${x}-${y}`} d={`M${x + stub + 2} ${y + 3} V${y + h - 3}`} className='odc-tc-screen-stroke odc-tc-screen-dashed' />,
  <circle key={`notch-top-${x}-${y}`} cx={x + stub + 2} cy={y} r={1.4} className='odc-tc-screen-frame' />, <circle key={`notch-bottom-${x}-${y}`} cx={x + stub + 2} cy={y + h} r={1.4} className='odc-tc-screen-frame' />,
  line(x + stub + 7, y + 4, (w - stub) * 0.5), line(x + stub + 7, y + 9, (w - stub) * 0.35, true),
  rect(x + stub + 7, y + h - 8, (w - stub) * 0.3, 4.5, 'odc-tc-screen-missing', { rx: 2 }), button(x + w - (w - stub) * 0.34 - 3, y + h - 9, (w - stub) * 0.34, 6)
]

const Promotions = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const px = p.x + 4
  const pw = 46
  const y = d.y
  if (variant === 'coupon') {
    // Coupons: filter chips on top and each offer as a coupon, value on the stub; two columns on the computer, one on the phone
    return (
      <ScreenPair
        desk={group(
          topBar(d), line(d.x + 8, y + 13, 34), chipRow(d.x + 92, y + 11, 3, 16, 19),
          [0, 1, 2].flatMap(row => [0, 1].flatMap(column => couponTile(d.x + 8 + column * 76, y + 26 + row * 24, 70, 21, 22)))
        )}
        phone={group(
          topBar(p), chipRow(px, p.y + 12, 3, 14, 16),
          [0, 1, 2, 3].flatMap(row => couponTile(px, p.y + 26 + row * 25, pw, 21, 15))
        )}
      />
    )
  }
  // classic, Offer cards: a title and the search, then a grid of cards that start with their value; one column on the phone
  return (
    <ScreenPair
      desk={group(
        topBar(d), line(d.x + 8, y + 13, 34), ghost(d.x + 102, y + 10, 52, 7), line(d.x + 107, y + 12.5, 20, true),
        [0, 1].flatMap(row => [0, 1, 2].flatMap(column => offerCard(d.x + 8 + column * 49, y + 24 + row * 37, 46, 34)))
      )}
      phone={group(
        topBar(p), ghost(px, p.y + 12, pw, 7), line(px + 4, p.y + 14.5, 20, true),
        [0, 1, 2].flatMap(row => offerCard(px, p.y + 24 + row * 38, pw, 34))
      )}
    />
  )
}

// My orders and Messages: the account navigation is a rail on the computer and a row of chips on the phone, as in Profile
// Every helper returns a flat list, so group() needs no keys
const accountRail = (x, y, w, active) => Array.from({ length: 5 }, (_, i) => [
  ...(i === active ? [rect(x, y + i * 8 - 2, w, 7, 'odc-tc-screen-soft', { rx: 2 })] : []),
  line(x + 3, y + i * 8, w - 9, i !== active)
]).flat()
const accountChips = (p) => chipRow(p.x + 4, p.y + 11, 4, 10, 12)
const sectionTitle = (x, y, w) => [line(x, y, w), rect(x + w + 3, y - 0.5, 5, 4, 'odc-tc-screen-thumb', { rx: 2 })]
const chevronRight = (x, y) => <path key={`chevron-${x}-${y}`} d={`M${x} ${y} l2.5 2 -2.5 2`} className='odc-tc-screen-stroke' />
// Tabs with a counter: the current one is underlined
const tabsWithCount = (x, y, w, pitch) => [
  rect(x, y + 7, w, 0.75, 'odc-tc-screen-track'),
  rect(x, y + 6.5, pitch - 4, 1.5, 'odc-tc-screen-fill'),
  ...[0, 1, 2].flatMap(i => [line(x + i * pitch, y, pitch * 0.4, i !== 0), rect(x + i * pitch + pitch * 0.4 + 2, y - 0.5, 5, 4, i === 0 ? 'odc-tc-screen-soft' : 'odc-tc-screen-thumb', { rx: 2 })])
]
// Four steps of an order: the first ones are done
const segments = (x, y, w, done) => [0, 1, 2, 3].map(i => rect(x + i * (w / 4), y, w / 4 - 1.5, 1.5, i < done ? 'odc-tc-screen-fill' : 'odc-tc-screen-track', { rx: 0.75 }))
// A card of the refined list: the store, the price, the state as a label, the dishes and the actions in words
const orderCard = (x, y, w, live) => [
  surface(x, y, w, 40, 3),
  ...logo(x + 4, y + 4, 8),
  line(x + 16, y + 4.5, w * 0.3), line(x + 16, y + 9.5, w * 0.22, true),
  line(x + w - 15, y + 4.5, 8), chevronRight(x + w - 6, y + 8.5),
  rect(x + 4, y + 15, 16, 4.5, 'odc-tc-screen-soft', { rx: 2.25 }), line(x + 23, y + 15.8, w * 0.3, true),
  ...(live ? segments(x + 4, y + 22, w - 8, 2) : []),
  line(x + 4, y + (live ? 26 : 23.5), w - 16, true),
  live ? button(x + 4, y + 30, 22, 7) : ghost(x + 4, y + 30, 18, 7),
  ghost(x + (live ? 29 : 25), y + 30, 18, 7)
]
// A card of Now: the status band with the hour and the four steps, then the dishes and the way to follow it
const nowCard = (x, y, w) => [
  surface(x, y, w, 40, 3),
  rect(x + 0.5, y + 0.5, w - 1, 22, 'odc-tc-screen-soft', { rx: 2.5 }),
  ...logo(x + 3, y + 3, 6), line(x + 12, y + 4.5, w * 0.34), line(x + w - 10, y + 4.5, 7, true),
  line(x + 4, y + 10, w * 0.4),
  rect(x + 4, y + 14.5, 14, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }), line(x + 21, y + 15, w * 0.3, true),
  ...segments(x + 4, y + 20.5, w - 8, 2),
  rect(x + 4, y + 25, 6, 6, 'odc-tc-screen-accent', { rx: 1.5 }), rect(x + 12, y + 25, 6, 6, 'odc-tc-screen-accent', { rx: 1.5 }), line(x + 21, y + 26.5, w * 0.34, true),
  ...solidButton(x + 4, y + 33, w - 8, 5)
]

const MyOrders = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const px = p.x + 4
  const pw = 46
  const y = d.y
  if (variant === 'timeline') {
    // Now and history: no tabs. Orders in progress on top, then Order again with photos and, below, the history with a search; on a computer the chosen order opens beside
    const x = d.x + 26
    const side = d.x + 112
    const tile = (left, top, w) => [...dishTile(left, top, w, 8), ghost(left, top + 15, w, 4)]
    return (
      <ScreenPair
        desk={group(
          topBar(d), accountRail(d.x + 4, y + 14, 18, 2),
          sectionTitle(x, y + 12, 16), nowCard(x, y + 17, 38), nowCard(x + 42, y + 17, 38),
          line(x, y + 60, 26), ghost(x + 66, y + 58.5, 5, 5), ghost(x + 74, y + 58.5, 5, 5),
          [0, 1, 2, 3].flatMap(i => tile(x + i * 20.5, y + 65, 18)),
          line(x, y + 87, 20), ghost(x, y + 92, 80, 5),
          surface(side, y + 12, 44, 82, 3), ...logo(side + 4, y + 16, 7), line(side + 14, y + 16.5, 20), rect(side + 14, y + 22, 14, 4, 'odc-tc-screen-soft', { rx: 2 }),
          receiptRow(side + 4, y + 33, 36, 6), receiptRow(side + 4, y + 42, 36, 6), receiptTotals(side + 4, y + 53, 36, true),
          solidButton(side + 4, y + 63, 36, 7), ghost(side + 4, y + 73, 17, 7), ghost(side + 23, y + 73, 17, 7)
        )}
        phone={group(
          topBar(p), accountChips(p), sectionTitle(px, p.y + 20, 16), nowCard(px, p.y + 25, pw),
          line(px, p.y + 69, 26), ghost(px + 35, p.y + 67.5, 5, 5), ghost(px + 41, p.y + 67.5, 5, 5),
          [0, 1, 2].flatMap(i => tile(px + i * 16.5, p.y + 74, 13)),
          line(px, p.y + 97, 20), ghost(px, p.y + 102, pw, 5)
        )}
      />
    )
  }
  // classic, Tabs and cards: the list of today with its groups, cards that answer at a glance and tabs with counters; on a computer, two columns of cards
  const x = d.x + 28
  return (
    <ScreenPair
      desk={group(
        topBar(d), accountRail(d.x + 4, y + 14, 18, 2),
        rect(x, y + 11, 34, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }), tabsWithCount(x, y + 20, 126, 24),
        sectionTitle(x, y + 33, 28), orderCard(x, y + 39, 61, false), orderCard(x + 65, y + 39, 61, true),
        sectionTitle(x, y + 84, 24), orderCard(x, y + 90, 61, true)
      )}
      phone={group(
        topBar(p), accountChips(p), rect(px, p.y + 20, 26, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }),
        tabsWithCount(px, p.y + 29, pw, 15), sectionTitle(px, p.y + 41, 28), orderCard(px, p.y + 46, pw, false),
        sectionTitle(px, p.y + 90, 24), orderCard(px, p.y + 96, pw, true)
      )}
    />
  )
}

// The state of a row: a small label and the time of the last message (the SDK gives no text of it); the time stands out when there is news
const statusLine = (x, y, read) => [rect(x, y, 14, 3.5, 'odc-tc-screen-chip', { rx: 1.75 }), line(x + 17, y + 0.2, 9, read)]
// A row of the inbox: the store, the state with the time of the last message and the unread counter
const inboxRow = (x, y, w, i) => [
  ...(i === 0 ? [rect(x - 1.5, y - 1.5, w + 3, 12.5, 'odc-tc-screen-soft', { rx: 2 })] : []),
  ...logo(x, y, 8),
  line(x + 11, y + 0.5, w * 0.34),
  ...statusLine(x + 11, y + 5.5, i === 1),
  ...(i !== 1 ? [<circle key={`unread-${x}-${y}`} cx={x + w - 3} cy={y + 8} r={2.2} className='odc-tc-screen-action' />] : [])
]
// A person's row: the driver has a round photo with a badge, the store its logo; the four steps of the order sit under its state and time
const personRow = (x, y, w, i) => [
  ...(i === 0 ? [rect(x - 1.5, y - 1.5, w + 3, 15.5, 'odc-tc-screen-soft', { rx: 2 })] : []),
  ...(i === 0
    ? [<circle key={`driver-${x}-${y}`} cx={x + 4.5} cy={y + 4.5} r={4.2} className='odc-tc-screen-accent' />, <circle key={`badge-${x}-${y}`} cx={x + 8.5} cy={y + 8.5} r={1.8} className='odc-tc-screen-action' />]
    : logo(x, y, 8)),
  line(x + 11, y + 0.5, w * 0.34),
  ...statusLine(x + 11, y + 5.5, i === 1),
  ...segments(x + 11, y + 10.5, w - 13, i === 3 ? 2 : 3),
  ...(i === 0 ? [<circle key={`unread-${x}-${y}`} cx={x + w - 3} cy={y + 8} r={2.2} className='odc-tc-screen-action' />] : [])
]
const bubble = (x, y, w, h, own) => [
  rect(x, y, w, h, own ? 'odc-tc-screen-accent' : 'odc-tc-screen-thumb', { rx: 2.5 }),
  line(x + 3, y + 2, w * 0.7, !own), ...(h > 8 ? [line(x + 3, y + 6, w * 0.45, true)] : [])
]
// What is under the chat: quick replies, then the attachment, the text box and the send button
const composer = (x, y, w) => [
  rect(x, y, 16, 6, 'odc-tc-screen-chip', { rx: 3 }), rect(x + 19, y, 10, 6, 'odc-tc-screen-chip', { rx: 3 }), rect(x + 32, y, 16, 6, 'odc-tc-screen-chip', { rx: 3 }),
  rect(x, y + 10, 6, 6, 'odc-tc-screen-option', { rx: 1.5 }), rect(x + 9, y + 9.5, w - 24, 7, 'odc-tc-screen-option', { rx: 2 }), button(x + w - 12, y + 9.5, 12, 7)
]

const Messages = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const px = p.x + 4
  const pw = 46
  const y = d.y
  if (variant === 'context') {
    // Chat with the order: one row per person (the store and the driver apart), the chat with a link to the other person, and the order beside it
    const list = d.x + 22
    const chat = d.x + 72
    const order = d.x + 127
    const lw = 44
    return (
      <ScreenPair
        desk={group(
          topBar(d), accountRail(d.x + 3, y + 14, 16, 4),
          rect(list, y + 11, 22, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }), ghost(list + lw - 14, y + 10.5, 14, 6.5),
          sectionTitle(list, y + 23, 16), [0, 1, 2].flatMap(i => personRow(list, y + 29 + i * 16, lw, i)),
          rect(list - 2, y + 80, lw + 4, 9, 'odc-tc-screen-thumb'), line(list + 2, y + 83, 22), chevronRight(list + lw - 6, y + 82),
          rect(d.x + 69, y + 9, 0.75, 88, 'odc-tc-screen-track'), rect(d.x + 124, y + 9, 0.75, 88, 'odc-tc-screen-track'),
          <circle key='chat-person' cx={chat + 5} cy={y + 16} r={4.5} className='odc-tc-screen-accent' />, line(chat + 13, y + 11.5, 24), line(chat + 13, y + 16.5, 28, true),
          rect(chat, y + 23, 40, 6, 'odc-tc-screen-option', { rx: 3 }), line(chat + 4, y + 24.5, 26, true), chevronRight(chat + 33, y + 24),
          bubble(chat + 2, y + 35, 34, 10), bubble(chat + 2, y + 48, 26, 8), bubble(chat + 14, y + 59, 34, 8, true),
          composer(chat, y + 78, 50),
          surface(order, y + 10, 31, 86, 3), ...logo(order + 3, y + 13, 6), line(order + 11, y + 14, 16), line(order + 11, y + 18.5, 10, true),
          rect(order + 3, y + 23, 25, 17, 'odc-tc-screen-soft', { rx: 2 }), line(order + 6, y + 25.5, 14), rect(order + 6, y + 30, 11, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }), segments(order + 6, y + 36, 19, 2),
          line(order + 3, y + 43, 12, true), line(order + 3, y + 47.5, 16), <circle key='call' cx={order + 24} cy={y + 48.5} r={3} className='odc-tc-screen-option' />,
          receiptRow(order + 3, y + 55, 25, 5), receiptRow(order + 3, y + 63, 25, 5), receiptTotals(order + 3, y + 71, 25, true),
          solidButton(order + 3, y + 79, 25, 6), ghost(order + 3, y + 87, 25, 6)
        )}
        phone={group(
          topBar(p), accountChips(p), rect(px, p.y + 20, 22, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }), ghost(px + 32, p.y + 18.5, 14, 6.5),
          sectionTitle(px, p.y + 30, 16), [0, 1, 2, 3].flatMap(i => personRow(px, p.y + 36 + i * 16, pw, i)),
          rect(p.x + 1, p.y + 100, p.w - 2, 9, 'odc-tc-screen-thumb'), line(px, p.y + 103, 22), chevronRight(px + pw - 5, p.y + 102)
        )}
      />
    )
  }
  // classic, Inbox: an order is a row with its last message; on a computer the chat is beside it, with the store and the driver as two choices on top
  const list = d.x + 28
  const chat = d.x + 86
  const lw = 50
  const cw = 70
  return (
    <ScreenPair
      desk={group(
        topBar(d), accountRail(d.x + 4, y + 14, 18, 4),
        rect(list, y + 11, 24, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }), ghost(list + lw - 16, y + 10.5, 16, 6.5),
        sectionTitle(list, y + 23, 16), [0, 1, 2].flatMap(i => inboxRow(list, y + 29 + i * 16, lw, i)),
        sectionTitle(list, y + 82, 18), inboxRow(list, y + 88, lw, 1),
        rect(d.x + 82, y + 9, 0.75, 88, 'odc-tc-screen-track'),
        ...logo(chat, y + 11, 8), line(chat + 11, y + 12, 26), line(chat + 11, y + 17, 18, true), ghost(chat + cw - 20, y + 12, 20, 6.5),
        rect(chat, y + 25, cw, 7, 'odc-tc-screen-thumb', { rx: 2 }), rect(chat + cw / 2, y + 26, cw / 2 - 1, 5, 'odc-tc-screen-surface', { rx: 1.5 }),
        line(chat + cw * 0.18, y + 27.5, 12, true), line(chat + cw * 0.56, y + 27.5, 16), <circle key='segment-unread' cx={chat + cw * 0.56 + 19} cy={y + 29} r={1.4} className='odc-tc-screen-action' />,
        bubble(chat + 2, y + 38, 38, 10), bubble(chat + 2, y + 51, 30, 8), bubble(chat + cw - 38, y + 62, 36, 8, true),
        composer(chat, y + 78, cw)
      )}
      phone={group(
        topBar(p), accountChips(p), rect(px, p.y + 20, 22, 4, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2 }), ghost(px + 32, p.y + 18.5, 14, 6.5),
        sectionTitle(px, p.y + 30, 16), [0, 1, 2, 3].flatMap(i => inboxRow(px, p.y + 36 + i * 15, pw, i)),
        sectionTitle(px, p.y + 98, 18), inboxRow(px, p.y + 104, pw, 1)
      )}
    />
  )
}

// Saved cards and Sessions: the account pages where the customer looks after their money and their access
// A card brand, drawn small: a rounded card with its stripe
const cardMark = (x, y, w = 11, h = 7.5) => [rect(x, y, w, h, 'odc-tc-screen-accent', { rx: 1.5 }), rect(x + 0.5, y + h * 0.3, w - 1, h * 0.2, 'odc-tc-screen-line odc-tc-screen-strong')]
// A saved card as a row: its brand, its name and expiry with a badge (the first is the default, the last one expired) and Remove in words
const cardRow = (x, y, w, state, narrow) => [
  ...cardMark(x, y + 2),
  line(x + 15, y + 1.5, narrow ? 22 : 30), line(x + 15, y + 6.5, narrow ? 10 : 18, true),
  ...(state === 1 ? [] : [rect(x + 15 + (narrow ? 12 : 21), y + 6, narrow ? 10 : 16, 4.5, state === 0 ? 'odc-tc-screen-chip' : 'odc-tc-screen-missing', { rx: 2.25 })]),
  ...(narrow ? textButton(x + 15, y + 12, 20) : textButton(x + w - 24, y + 2, 24))
]
// A card drawn as a card: its brand, digits and expiry on its face. default takes the store's colour, expired is crossed out, add is the blank one that opens the form
const walletCard = (x, y, w, h, kind) => {
  if (kind === 'add') return [rect(x, y, w, h, 'odc-tc-screen-missing', { rx: 3 }), ...plus(x + w / 2, y + h / 2)]
  const solid = kind === 'default'
  const compact = h < 20
  const digitsX = x + (compact ? 17 : 4)
  const digitsY = y + (compact ? h / 2 - 1.5 : h - 7)
  const digitsW = w * (compact ? 0.28 : 0.5)
  // Text on the face: a line, or a stroke when the face is the action colour
  const bar = (bx, bw) => solid ? <path key={`bar-${bx}`} d={`M${bx} ${digitsY + 1.5} h${bw}`} className='odc-tc-screen-on-action' /> : line(bx, digitsY, bw, true)
  return [
    rect(x, y, w, h, solid ? 'odc-tc-screen-action' : 'odc-tc-screen-surface', { rx: 3 }),
    ...cardMark(x + 4, compact ? y + h / 2 - 3 : y + 3.5, 9, 6),
    bar(digitsX, digitsW), bar(x + w - 13, 9),
    ...(kind === 'expired' ? [rect(x, y, w, h, 'odc-tc-screen-missing', { rx: 3 }), <path key={`crossed-${x}-${y}`} d={`M${digitsX - 1} ${digitsY + 1.5} h${digitsW + 2}`} className='odc-tc-screen-stroke' />] : [])
  ]
}

const SavedCards = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const px = p.x + 4
  const pw = 46
  const y = d.y
  if (variant === 'wallet') {
    // Wallet: a warning for what expired, the cards drawn as cards with the add card last, and the chosen one's sheet beside them (a sheet rising from the bottom on the phone)
    const x = d.x + 8
    const side = d.x + 110
    return (
      <ScreenPair
        desk={group(
          topBar(d), line(x, y + 13, 36), line(x, y + 19, 24, true),
          rect(x, y + 24, 94, 8, 'odc-tc-screen-soft', { rx: 2 }), <circle key='warning' cx={x + 5} cy={y + 28} r={2} className='odc-tc-screen-missing' />, line(x + 10, y + 26.5, 50, true),
          walletCard(x, y + 37, 44, 25, 'default'), walletCard(x + 50, y + 37, 44, 25, 'normal'), walletCard(x, y + 66, 44, 25, 'expired'), walletCard(x + 50, y + 66, 44, 25, 'add'),
          rect(x - 1.5, y + 64.5, 47, 28, 'odc-tc-screen-ghost', { rx: 4 }),
          surface(side, y + 24, 46, 72, 3), walletCard(side + 4, y + 29, 38, 20, 'expired'),
          line(side + 4, y + 54, 26), line(side + 4, y + 60, 32, true), line(side + 4, y + 65, 22, true), rule(side + 4, y + 74, 38), textButton(side + 4, y + 82, 38)
        )}
        phone={group(
          topBar(p), line(px + 1, p.y + 12, 24), rect(px, p.y + 19, pw, 7, 'odc-tc-screen-soft', { rx: 2 }), line(px + 4, p.y + 21.5, 30, true),
          walletCard(px, p.y + 30, pw, 16, 'default'), walletCard(px, p.y + 49, pw, 16, 'expired'), rect(px - 1.5, p.y + 47.5, pw + 3, 19, 'odc-tc-screen-ghost', { rx: 4 }),
          surface(p.x + 1, p.y + 70, p.w - 2, 38, 7), rect(p.x + p.w / 2 - 6, p.y + 72.5, 12, 2, 'odc-tc-screen-handle', { rx: 1 }),
          line(px + 1, p.y + 78, 24), line(px + 1, p.y + 83, 30, true), textButton(px, p.y + 92, pw)
        )}
      />
    )
  }
  // list: the rows of today, each card told apart by its brand and expiry, with a line on where it is kept and Remove in words
  const x = d.x + 20
  const w = 120
  return (
    <ScreenPair
      desk={group(
        topBar(d), line(x, y + 13, 40), line(x, y + 19, 26, true), button(x + 88, y + 12, 32),
        rect(x, y + 27, w, 9, 'odc-tc-screen-soft', { rx: 2 }), lock(x + 4, y + 28.5), line(x + 13, y + 30.5, 72, true),
        surface(x, y + 40, w, 55, 3), [0, 1, 2].flatMap(i => cardRow(x + 6, y + 44 + i * 17, w - 12, i, false)), [1, 2].map(i => rule(x + 6, y + 40.5 + i * 17, w - 12))
      )}
      phone={group(
        topBar(p), line(px + 1, p.y + 12, 24), button(px + 29, p.y + 11, 17, 6), line(px + 1, p.y + 17, 20, true),
        rect(px, p.y + 24, pw, 9, 'odc-tc-screen-soft', { rx: 2 }), lock(px + 3, p.y + 25.5), line(px + 11, p.y + 27.5, 30, true),
        surface(px, p.y + 37, pw, 69, 3), [0, 1, 2].flatMap(i => cardRow(px + 4, p.y + 40 + i * 22, pw - 8, i, true)), [1, 2].map(i => rule(px + 4, p.y + 38 + i * 22, pw - 8))
      )}
    />
  )
}

// A device, drawn small: a phone or a laptop in a tile
const deviceTile = (x, y, phone) => [
  rect(x, y, 9, 9, 'odc-tc-screen-thumb', { rx: 2 }),
  ...(phone
    ? [rect(x + 3.2, y + 1.7, 2.6, 5.6, 'odc-tc-screen-option', { rx: 0.8 })]
    : [rect(x + 1.8, y + 2.2, 5.4, 3.6, 'odc-tc-screen-option', { rx: 0.6 }), rect(x + 1, y + 6.5, 7, 0.9, 'odc-tc-screen-line odc-tc-screen-strong')])
]
// A session in the list: the device or the date it started, "this device" on the current one, and Close session in words
const sessionRow = (x, y, w, current, narrow) => [
  line(x, y + 1.5, narrow ? 22 : 28), ...(current ? [rect(x + (narrow ? 25 : 31), y + 1, narrow ? 14 : 24, 4.5, 'odc-tc-screen-chip', { rx: 2.25 })] : []),
  line(x, y + 6.5, narrow ? 30 : 50, true),
  ...(narrow ? textButton(x, y + 11, 24) : textButton(x + w - 34, y + 2.5, 34))
]

const Sessions = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const px = p.x + 4
  const pw = 46
  const y = d.y
  if (variant === 'device') {
    // This device and the others: this one in a sheet of its own on top (Close here, and closing everywhere folded below it), the others by when they started, and help beside them (below on the phone)
    const x = d.x + 8
    const side = d.x + 114
    const other = (rx, ry, w) => [...deviceTile(rx, ry + 0.5, false), line(rx + 12, ry + 1, 28), line(rx + 12, ry + 5.5, 42, true), ...textButton(rx + w - 24, ry, 24)]
    return (
      <ScreenPair
        desk={group(
          topBar(d), rect(x, y + 12, 98, 29, 'odc-tc-screen-accent', { rx: 3 }),
          deviceTile(x + 5, y + 16, false), line(x + 20, y + 16, 30), rect(x + 53, y + 15.5, 24, 4.5, 'odc-tc-screen-chip', { rx: 2.25 }), line(x + 20, y + 22, 50, true),
          button(x + 5, y + 30, 40, 7), line(x + 52, y + 32, 28, true), <path key='unfold' d={`M${x + 88} ${y + 32} l2.5 2.5 2.5 -2.5`} className='odc-tc-screen-stroke' />,
          line(x, y + 46, 38), textButton(x + 60, y + 43.5, 38),
          line(x, y + 55, 20, true), other(x, y + 60, 98), other(x, y + 71, 98), line(x, y + 82, 20, true), other(x, y + 87, 98),
          rect(side, y + 12, 44, 52, 'odc-tc-screen-soft', { rx: 3 }), avatar(side + 8, y + 20, 3.5), line(side + 14, y + 18.5, 22),
          line(side + 5, y + 28, 34, true), line(side + 5, y + 33, 30, true), line(side + 5, y + 38, 26, true), textButton(side + 5, y + 47, 34)
        )}
        phone={group(
          topBar(p), rect(px, p.y + 11, pw, 46, 'odc-tc-screen-accent', { rx: 3 }),
          deviceTile(px + 4, p.y + 15, true), line(px + 17, p.y + 15, 20), rect(px + 17, p.y + 21, 18, 4.5, 'odc-tc-screen-chip', { rx: 2.25 }),
          button(px + 4, p.y + 30, 38, 8), line(px + 4, p.y + 43, 24, true), <path key='unfold' d={`M${px + pw - 9} ${p.y + 43} l2.5 2.5 2.5 -2.5`} className='odc-tc-screen-stroke' />,
          line(px + 1, p.y + 62, 26), textButton(px + 28, p.y + 59.5, 18),
          line(px + 1, p.y + 72, 18, true),
          [0, 1].flatMap(i => [...deviceTile(px, p.y + 77.5 + i * 13, true), line(px + 12, p.y + 78 + i * 13, 14), line(px + 12, p.y + 82.5 + i * 13, 14, true), ...textButton(px + pw - 17, p.y + 77 + i * 13, 17)])
        )}
      />
    )
  }
  // list: the rows of today, this device first, the others below, and the two group actions at the end: the main one solid, the drastic one quiet
  const x = d.x + 20
  const w = 120
  return (
    <ScreenPair
      desk={group(
        topBar(d), line(x, y + 13, 40), line(x, y + 19, 26, true),
        surface(x, y + 26, w, 54, 3), rect(x + 2, y + 28, w - 4, 14, 'odc-tc-screen-soft', { rx: 2 }),
        [0, 1, 2].flatMap(i => sessionRow(x + 6, y + 30 + i * 16, w - 12, i === 0, false)), [1, 2].map(i => rule(x + 6, y + 25.5 + i * 16, w - 12)),
        textButton(x, y + 85, 56, true), line(x + 62, y + 87.5, 44)
      )}
      phone={group(
        topBar(p), line(px + 1, p.y + 12, 24), line(px + 1, p.y + 17, 20, true),
        surface(px, p.y + 24, pw, 65, 3), rect(px + 1.5, p.y + 25.5, pw - 3, 19, 'odc-tc-screen-soft', { rx: 2 }),
        [0, 1, 2].flatMap(i => sessionRow(px + 4, p.y + 27 + i * 20, pw - 8, i === 0, true)), [1, 2].map(i => rule(px + 4, p.y + 26.5 + i * 20, pw - 8)),
        textButton(px, p.y + 93, pw, true), line(px + 8, p.y + 103, 30)
      )}
    />
  )
}

// Favorites and search: favorites as tabs or as one page with sections; search as stores with their dishes or as dishes and stores
// A filled heart: the mark of a saved store or dish
const heart = (x, y) => <path key={`heart-${x}-${y}`} d={`M${x} ${y + 2.6} l-2.6 -2.7 a1.5 1.5 0 0 1 2.6 -1.7 a1.5 1.5 0 0 1 2.6 1.7 z`} className='odc-tc-screen-action' />
// A store row with its figures in columns and the heart at the end
const savedStore = (x, y, w, columns, nameWidth) => [...storeRow(x, y, w, columns, false, nameWidth), heart(x + w - 3.5, y + 4.5)]
// A section's heading: its name, its count and See all at the end
const sectionHead = (x, y, w, nameWidth = 28) => [line(x, y, nameWidth), rect(x + nameWidth + 3, y - 0.5, 6, 4, 'odc-tc-screen-chip', { rx: 2 }), line(x + w - 14, y, 14, true)]
// A card of a past order: the store, what was ordered and a button to repeat it
const favoriteOrderCard = (x, y, w, h) => [
  surface(x, y, w, h, 3), ...logo(x + 3, y + 3, 8), line(x + 14, y + 3.5, w * 0.4), line(x + 14, y + 8.5, w * 0.28, true),
  ghost(x + 3, y + h - 6, w - 6, 4)
]
// A dish with a heart; a store's dishes in a row
const savedDish = (x, y, w, h) => [...card(x, y, w, h), heart(x + w - 3.5, y + 3.5)]
const dishRow = (x, y, count, w, pitch, h) => Array.from({ length: count }, (_, i) => card(x + i * pitch, y, w, h)).flat()
const deskStoreColumns = [[70, 12, true], [90, 12, false], [108, 12, false], [126, 10, false]]
const phoneStoreColumns = [[27, 10, true, 1], [27, 8, false, 6.5]]

const Favorites = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const y = d.y
  const px = p.x + 4
  const pw = p.w - 8
  if (variant === 'sections') {
    // One page, the default: orders to repeat, stores and dishes in sections with their count and See all; on computers an index on the left, on the phone chips to jump to a section
    const x = d.x + 50
    const w = 106
    const columns = [[66, 10, true], [82, 10, false]]
    const index = [0, 1].map(i => line(d.x + 6, y + 14 + i * 8, 14 + i * 3, true))
    const inPage = [0, 1, 2].flatMap(i => [...(i === 0 ? [rect(d.x + 4, y + 36.5, 38, 7, 'odc-tc-screen-soft', { rx: 2 })] : []), line(d.x + 10, y + 38 + i * 8, 18, i !== 0), rect(d.x + 33, y + 37.5 + i * 8, 6, 4, 'odc-tc-screen-chip', { rx: 2 })])
    return (
      <ScreenPair
        desk={group(
          topBar(d), index, line(d.x + 6, y + 30, 26), inPage,
          line(x, y + 11, 36),
          sectionHead(x, y + 19, w), favoriteOrderCard(x, y + 25, 51, 18), favoriteOrderCard(x + 55, y + 25, 51, 18),
          sectionHead(x, y + 47, w), savedStore(x, y + 53, w, columns, 26), savedStore(x, y + 63, w, columns, 26),
          sectionHead(x, y + 76, w), [0, 1, 2, 3].flatMap(i => savedDish(x + i * 28, y + 82, 24, 6))
        )}
        phone={group(
          topBar(p), chipRow(px, p.y + 12, 3, 13, 15),
          sectionHead(px, p.y + 23, pw, 14), favoriteOrderCard(px, p.y + 29, 34, 20), favoriteOrderCard(px + 38, p.y + 29, 34, 20),
          sectionHead(px, p.y + 54, pw, 14), savedStore(px, p.y + 60, pw, phoneStoreColumns, 10), savedStore(px, p.y + 71, pw, phoneStoreColumns, 10),
          sectionHead(px, p.y + 84, pw, 14), [0, 1].flatMap(i => savedDish(px + i * 24, p.y + 90, 20, 6))
        )}
      />
    )
  }
  // classic, Tabs: a tab for each kind of favorite with its count (the first is the current one), and its list under them
  const tabs = (x, top, w, widths, gap) => [
    rect(x, top + 8, w, 0.75, 'odc-tc-screen-track'),
    ...widths.flatMap((tabWidth, i) => {
      const left = x + widths.slice(0, i).reduce((sum, each) => sum + each + 7 + gap, 0)
      return [line(left, top, tabWidth, i !== 0), rect(left + tabWidth + 2, top - 0.5, 5, 4, 'odc-tc-screen-chip', { rx: 2 }), ...(i === 0 ? [rect(left, top + 7.25, tabWidth + 7, 1.5, 'odc-tc-screen-fill')] : [])]
    })
  ]
  return (
    <ScreenPair
      desk={group(
        topBar(d), line(d.x + 6, y + 12, 36), tabs(d.x + 6, y + 24, 148, [22, 16, 18], 8),
        [0, 1, 2, 3, 4].flatMap(i => savedStore(d.x + 6, y + 38 + i * 11.5, 148, deskStoreColumns, 36))
      )}
      phone={group(
        topBar(p), line(px, p.y + 12, 24), tabs(px, p.y + 23, pw, [7, 7, 7], 3),
        [0, 1, 2, 3, 4].flatMap(i => savedStore(px, p.y + 36 + i * 13, pw, phoneStoreColumns, 10))
      )}
    />
  )
}

const BusinessSearch = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const y = d.y
  const px = p.x + 4
  const pw = p.w - 8
  const phoneColumns = [[28, 9, true, 1], [28, 7, false, 6.5]]
  if (variant === 'dishes') {
    // Dishes and stores, the default: chips All, Dishes and Stores over a grid of dishes from every store, then the stores in rows; on computers the filters sit on the left
    const x = d.x + 48
    const columns = [[72, 10, true], [88, 10, false]]
    const checks = (top, count, lengths) => Array.from({ length: count }, (_, i) => [rect(d.x + 6, top + i * 7, 4, 4, i === 0 && count === 3 ? 'odc-tc-screen-fill' : 'odc-tc-screen-option', { rx: 1 }), line(d.x + 13, top + i * 7 + 0.5, lengths[i % lengths.length], true)]).flat()
    return (
      <ScreenPair
        desk={group(
          topBar(d), line(d.x + 6, y + 13, 22), checks(y + 21, 4, [14, 20]), rule(d.x + 6, y + 50, 34), line(d.x + 6, y + 53, 18), checks(y + 60, 3, [12, 15, 18]),
          chipRow(x, y + 13, 3, 18, 21), ghost(x + 84, y + 12, 22, 7),
          [0, 1].flatMap(row => [0, 1, 2, 3].flatMap(i => savedDish(x + i * 28, y + 26 + row * 22, 24, 10))),
          savedStore(x, y + 72, 106, columns, 26), savedStore(x, y + 83, 106, columns, 26)
        )}
        phone={group(
          topBar(p), search(px, p.y + 12, pw), chipRow(px, p.y + 23, 3, 10, 12), ghost(px + pw - 10, p.y + 22, 10, 7),
          [0, 1].flatMap(row => [0, 1].flatMap(i => savedDish(px + i * 25, p.y + 34 + row * 24, 21, 12))),
          storeRow(px, p.y + 83, pw, phoneColumns, false, 14), storeRow(px, p.y + 93, pw, phoneColumns, false, 14)
        )}
      />
    )
  }
  // classic, Stores with dishes: each store once with the dishes that match under it, and the filters as chips
  const deskColumns = [[84, 14, true], [108, 14, false]]
  return (
    <ScreenPair
      desk={group(
        topBar(d), search(d.x + 6, y + 12, 148), chipRow(d.x + 6, y + 24, 5, 18, 21),
        [0, 1].flatMap(i => [...savedStore(d.x + 6, y + 36 + i * 32, 148, deskColumns, 36), ...dishRow(d.x + 6, y + 48 + i * 32, 5, 25, 29, 8)])
      )}
      phone={group(
        topBar(p), search(px, p.y + 12, pw), chipRow(px, p.y + 23, 3, 13, 15),
        [0, 1].flatMap(i => [...savedStore(px, p.y + 35 + i * 36, pw, phoneColumns, 14), ...dishRow(px, p.y + 47 + i * 36, 3, 13, 16, 10)])
      )}
    />
  )
}

// Access: sign in and sign up in a window over the page that asked for them, or on a page of its own with the store and the order beside it
// A social button: the provider's mark and its name
const socialButton = (x, y, w, h) => [ghost(x, y, w, h), <circle key={`social-${x}-${y}`} cx={x + 6} cy={y + h / 2} r={2} className='odc-tc-screen-accent' />, line(x + 12, y + h / 2 - 1.5, w * 0.4, true)]
// A field: its label above, the box below with the value; `error` adds the message under it
const labeledField = (x, y, w, error) => [
  line(x, y, 14, true), rect(x, y + 5, w, 8, 'odc-tc-screen-option', { rx: 2 }), line(x + 3, y + 7.5, w * 0.45, true),
  ...(error ? [<path key={`error-${x}-${y}`} d={`M${x} ${y + 16} h${w * 0.4}`} className='odc-tc-screen-stroke odc-tc-screen-dashed' />] : [])
]
// A divider with a word in it
const orRule = (x, y, w) => [rule(x, y, w * 0.4), line(x + w * 0.45, y - 1.5, w * 0.1, true), rule(x + w * 0.6, y, w * 0.4)]

const AuthPage = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const px = p.x + 4
  const pw = p.w - 8
  if (variant === 'page') {
    // Page, the default: the store and the order on one side (a strip on the phone), and on the other social buttons on top, then a single email field with Continue
    const x = d.x + 84
    const w = 66
    const orderRows = [0, 1, 2].flatMap(i => [rect(d.x + 9, d.y + 34 + i * 13, 8, 8, 'odc-tc-screen-thumb', { rx: 2 }), line(d.x + 21, d.y + 34 + i * 13, 24), line(d.x + 21, d.y + 39 + i * 13, 14, true), line(d.x + 52, d.y + 36 + i * 13, 9, true)])
    return (
      <ScreenPair
        desk={group(
          topBar(d), rect(d.x + 4, d.y + 11, 62, 85, 'odc-tc-screen-soft', { rx: 3 }),
          logo(d.x + 9, d.y + 16, 9), line(d.x + 22, d.y + 17, 26), line(d.x + 22, d.y + 22, 18, true),
          rule(d.x + 9, d.y + 30, 52), orderRows, rule(d.x + 9, d.y + 76, 52), line(d.x + 9, d.y + 82, 18), line(d.x + 49, d.y + 82, 12),
          line(x, d.y + 16, 36), line(x, d.y + 22, 50, true),
          socialButton(x, d.y + 32, w, 10), socialButton(x, d.y + 46, w, 10),
          orRule(x, d.y + 65, w),
          rect(x, d.y + 71, w, 9, 'odc-tc-screen-option', { rx: 2 }), line(x + 3, d.y + 74, 30, true),
          solidButton(x, d.y + 84, w, 9)
        )}
        phone={group(
          topBar(p), rect(px, p.y + 11, pw, 14, 'odc-tc-screen-soft', { rx: 3 }),
          logo(px + 3, p.y + 13.5, 9), line(px + 15, p.y + 14, 18), line(px + 15, p.y + 19, 12, true), chevronRight(px + pw - 6, p.y + 16),
          line(px + 1, p.y + 32, 28), line(px + 1, p.y + 38, 38, true),
          socialButton(px, p.y + 46, pw, 9), socialButton(px, p.y + 58, pw, 9),
          orRule(px, p.y + 73, pw),
          rect(px, p.y + 78, pw, 9, 'odc-tc-screen-option', { rx: 2 }), line(px + 3, p.y + 81, 24, true),
          solidButton(px, p.y + 91, pw, 9)
        )}
      />
    )
  }
  // classic, Window: over the dimmed page, Email | Phone as a segmented control, labels above and the error under, the networks in a row, then Create account
  const body = (x, y, w, compact) => group(
    rect(x, y, w, 8, 'odc-tc-screen-soft', { rx: 2 }), rect(x + 1, y + 1, w / 2 - 1, 6, 'odc-tc-screen-fill', { rx: 1.5 }), buttonLabel(x + 1, y + 1, w / 2 - 1, 6), line(x + w / 2 + 6, y + 2.5, w * 0.25, true),
    labeledField(x, y + 12, w, !compact), labeledField(x, y + (compact ? 28 : 34), w),
    solidButton(x, y + (compact ? 46 : 54), w, 8),
    [0, 1, 2].flatMap(i => {
      const sw = (w - 4) / 3
      return [ghost(x + i * (sw + 2), y + (compact ? 57 : 66), sw, 7), <circle key={`net-${x}-${i}`} cx={x + i * (sw + 2) + sw / 2} cy={y + (compact ? 60.5 : 69.5)} r={1.8} className='odc-tc-screen-accent' />]
    }),
    line(x + w * 0.25, y + (compact ? 68 : 77), w * 0.5, true)
  )
  return (
    <ScreenPair
      desk={group(pageBehind(d), surface(d.x + 45, d.y + 8, 70, 88, 4), body(d.x + 51, d.y + 14, 58))}
      phone={group(sheet(p, 28), body(px + 2, p.y + 34, pw - 4, true))}
    />
  )
}

// Verification and New password. Verification: one column with the code in boxes, or the checklist with what the site asks for beside the order the customer goes back to.
// New password: the banner beside the form, or the page that checks the link first.
// The store the customer goes back to: its logo and what it says, as a panel (computer) or a strip (phone)
const contextPanel = (x, y, w, h, strip) => strip
  ? [surface(x, y, w, h, 3), ...logo(x + 3, y + (h - 8) / 2, 8), line(x + 14, y + h / 2 - 3, w * 0.5), line(x + 14, y + h / 2 + 2, w * 0.34, true)]
  : [surface(x, y, w, h, 3), ...logo(x + 6, y + 6, 12), line(x + 6, y + 24, w - 22), line(x + 6, y + 30, w - 12, true), line(x + 6, y + 35, w - 24, true)]
// The code as one row of boxes, `count` of them across `w`
const codeBoxes = (x, y, w, count, h = 9) => {
  const gap = 1.5
  const each = (w - gap * (count - 1)) / count
  return Array.from({ length: count }, (_, i) => rect(x + i * (each + gap), y, each, h, 'odc-tc-screen-option', { rx: 2 }))
}
// The code as ONE field drawn as boxes: a single rounded frame with a box for each digit
const codeField = (x, y, w, count) => {
  const each = (w - 6 - 1.5 * (count - 1)) / count
  return [rect(x, y, w, 9, 'odc-tc-screen-soft', { rx: 3 }), ...Array.from({ length: count }, (_, i) => rect(x + 3 + i * (each + 1.5), y + 2, each, 5, i < 2 ? 'odc-tc-screen-chip' : 'odc-tc-screen-option', { rx: 1.5 }))]
}
// A row of the checklist: its mark (done, now or still to come), what it is and its state
const checkRow = (x, y, w, h, state) => [
  surface(x, y, w, h, 3), ...mark(`row-${x}-${y}`, x + 6, y + 6, state),
  line(x + 12, y + 3.5, w * 0.3, state !== 'now'), line(x + 12, y + 8.5, w * 0.42, true)
]
// A password rule and whether it is met
const passwordRule = (x, y, w, met) => [...mark(`rule-${x}-${y}`, x + 2.5, y + 1.5, met ? 'done' : 'todo'), line(x + 8, y, w, true)]
// The strength of the password: four bars, the first `filled` of them painted
const strengthBars = (x, y, w, filled) => Array.from({ length: 4 }, (_, i) => rect(x + i * (w / 4), y, w / 4 - 1.5, 1.8, i < filled ? 'odc-tc-screen-fill' : 'odc-tc-screen-track', { rx: 0.9 }))

const UserVerification = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const y = d.y
  const px = p.x + 4
  const pw = 46
  if (variant === 'checklist') {
    // Checklist, the default: the order to go back to on one side; on the other what the site asks for, a row each, only the current one open with its one field of boxes
    const x = d.x + 68
    return (
      <ScreenPair
        desk={group(
          topBar(d), contextPanel(d.x + 6, y + 12, 56, 82),
          line(x, y + 13, 38), line(x, y + 19, 54, true),
          checkRow(x, y + 26, 86, 14, 'done'),
          surface(x, y + 44, 86, 44, 3), mark('open', x + 6, y + 50, 'now'), line(x + 12, y + 48, 30), line(x + 12, y + 53, 40, true),
          codeField(x + 6, y + 60, 74, 6), line(x + 6, y + 74, 28, true), ghost(x + 56, y + 72, 24, 6),
          line(x, y + 91, 18, true)
        )}
        phone={group(
          topBar(p), contextPanel(px, p.y + 11, pw, 13, true),
          line(px, p.y + 29, 28), line(px, p.y + 35, 38, true),
          checkRow(px, p.y + 42, pw, 13, 'done'),
          surface(px, p.y + 59, pw, 36, 3), mark('open', px + 6, p.y + 65, 'now'), line(px + 12, p.y + 63, 22), line(px + 12, p.y + 68, 28, true),
          codeField(px + 4, p.y + 74, pw - 8, 6), line(px + 4, p.y + 87, 22, true),
          line(px, p.y + 100, 16, true)
        )}
      />
    )
  }
  // classic, Code boxes: today's page refined: one narrow column with its step, the destination in full, a box for each digit, when it expires and when it can be sent again, and the way out
  const x = d.x + 52
  return (
    <ScreenPair
      desk={group(
        topBar(d), line(x + 17, y + 13, 22, true), line(x + 10, y + 19, 36), line(x + 6, y + 25, 44, true),
        askedFor(x, y + 32, 56, 11), line(x + 15, y + 48, 26, true),
        codeBoxes(x, y + 54, 56, 6), line(x + 11, y + 68, 34, true), ghost(x + 12, y + 74, 32, 6),
        line(x + 9, y + 87, 38, true)
      )}
      phone={group(
        topBar(p), line(px + 14, p.y + 13, 18, true), line(px + 7, p.y + 19, 32), line(px + 3, p.y + 25, 40, true),
        askedFor(px, p.y + 32, pw, 11), line(px + 10, p.y + 48, 26, true),
        codeBoxes(px, p.y + 54, pw, 6, 8), line(px + 6, p.y + 67, 34, true), ghost(px + 8, p.y + 73, 30, 6),
        line(px + 5, p.y + 90, 36, true)
      )}
    />
  )
}

const ResetPassword = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const y = d.y
  const px = p.x + 4
  const pw = 46
  if (variant === 'link_check') {
    // Link check first: the link is checked on arrival (its result on top), then the password with its strength, its rules and Show; one button that saves and signs in
    const x = d.x + 68
    return (
      <ScreenPair
        desk={group(
          topBar(d), contextPanel(d.x + 6, y + 12, 56, 82),
          mark('link', x + 2.5, y + 14, 'done'), line(x + 8, y + 12.5, 44, true),
          field(x, y + 22, 86, false), ghost(x + 66, y + 27, 16, 5), strengthBars(x, y + 38, 86, 3),
          passwordRule(x, y + 44, 36, true), passwordRule(x, y + 50, 30, true), passwordRule(x, y + 56, 40, false),
          field(x, y + 64, 86, false), textButton(x, y + 80, 86, true)
        )}
        phone={group(
          topBar(p), contextPanel(px, p.y + 11, pw, 13, true),
          mark('link', px + 2.5, p.y + 31, 'done'), line(px + 8, p.y + 29.5, 30, true),
          field(px, p.y + 37, pw, false), strengthBars(px, p.y + 52, pw, 3),
          passwordRule(px, p.y + 58, 26, true), passwordRule(px, p.y + 64, 22, false),
          field(px, p.y + 72, pw, false), textButton(px, p.y + 88, pw, true)
        )}
      />
    )
  }
  // classic, Form: the banner beside the form as the store set them, the 8-character rule in view and an expired link answered where the form was
  const x = d.x + 98
  return (
    <ScreenPair
      desk={group(
        topBar(d), picture(d.x + 1, y + 1 + 8, 86, 80), lightLine(d.x + 10, y + 42, 44), lightLine(d.x + 10, y + 50, 62, 2.5),
        line(x, y + 16, 30), field(x, y + 24, 56, false), field(x, y + 38, 56, false), passwordRule(x, y + 54, 36, true), textButton(x, y + 66, 56, true), line(x + 14, y + 82, 28, true)
      )}
      phone={group(
        topBar(p), picture(p.x + 1, p.y + 9, p.w - 2, 14), lightLine(px + 4, p.y + 14, 30, 3),
        line(px, p.y + 30, 26), field(px, p.y + 38, pw, false), field(px, p.y + 52, pw, false), passwordRule(px, p.y + 68, 30, true), textButton(px, p.y + 80, pw, true)
      )}
    />
  )
}

// Help and content pages: help as a topic list or as one help center; content as clean reading or as a document with an index
const chevronDown = (x, y) => <path key={`down-${x}-${y}`} d={`M${x} ${y} l2 2 2 -2`} className='odc-tc-screen-stroke' />
// A text column: lines of one width and a shorter last one
const textLines = (x, y, w, count, pitch = 5.5) => Array.from({ length: count }, (_, i) => line(x, y + i * pitch, i === count - 1 ? w * 0.6 : w, true))
// The index of a page: its entries with the first one current
const pageIndex = (x, y, count, w = 30) => Array.from({ length: count }, (_, i) => [
  ...(i === 0 ? [rect(x - 3, y + i * 8 - 2, w + 6, 7, 'odc-tc-screen-soft', { rx: 2 })] : []),
  line(x, y + i * 8, w - (i % 2) * 8, i !== 0)
]).flat()
// A topic of the list: its icon, its name with a line that says what is inside and a chevron
const topicRow = (x, y, w) => [...logo(x, y, 9), line(x + 13, y, w * 0.34), line(x + 13, y + 5, w * 0.58, true), chevronRight(x + w - 3, y + 3), rule(x, y + 12.5, w)]
// An accordion topic: its name and a chevron; the open one shows its text and the others a rule
const accordionRow = (x, y, w, open, lines = 2) => [
  line(x, y, w * 0.4), chevronDown(x + w - 5, y + 0.5),
  ...(open ? textLines(x, y + 6, w, lines, 5) : []),
  rule(x, y + (open ? 6 + lines * 5 + 0.5 : 6), w)
]
// The contact: a soft band with its phone, email and hours
const contactBand = (x, y, w, h) => [rect(x, y, w, h, 'odc-tc-screen-soft', { rx: 2 }), ...[0, 1, 2].map(i => line(x + 4 + i * (w / 3), y + h / 2 - 1.5, w / 3 - 8, i !== 0))]

const Help = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const y = d.y
  const px = p.x + 4
  const pw = p.w - 8
  if (variant === 'center') {
    // Help center, the default: the search first, the last order, the topics as an accordion with the first open, and the contact; on computers an index sits on the left
    const x = d.x + 50
    const w = 106
    const index = pageIndex(d.x + 8, y + 14, 4, 26)
    const order = (left, top, width, height) => [surface(left, top, width, height, 3), ...logo(left + 3, top + 3, 8), line(left + 14, top + 3, width * 0.3), line(left + 14, top + 8, width * 0.2, true), ghost(left + width - 24, top + 3, 21, 6)]
    return (
      <ScreenPair
        desk={group(
          topBar(d), index, line(x, y + 11, 40), search(x, y + 17, w), order(x, y + 27, w, 14),
          accordionRow(x, y + 46, w, true), accordionRow(x, y + 65, w), accordionRow(x, y + 74, w), contactBand(x, y + 85, w, 9)
        )}
        phone={group(
          topBar(p), line(px, p.y + 12, 30), search(px, p.y + 19, pw), order(px, p.y + 30, pw, 17),
          accordionRow(px, p.y + 53, pw, true), accordionRow(px, p.y + 72, pw), accordionRow(px, p.y + 81, pw), contactBand(px, p.y + 93, pw, 11)
        )}
      />
    )
  }
  // topics: the title under the breadcrumbs, a row for each topic with its icon, and the contact at the end; a topic opens on its own page
  const x = d.x + 26
  const w = 108
  return (
    <ScreenPair
      desk={group(
        topBar(d), line(x, y + 11, 10, true), line(x + 14, y + 11, 14), line(x, y + 18, 44),
        [0, 1, 2, 3].flatMap(i => topicRow(x, y + 27 + i * 13.5, w)), contactBand(x, y + 83, w, 9)
      )}
      phone={group(
        topBar(p), line(px, p.y + 12, 8, true), line(px + 11, p.y + 12, 12), line(px, p.y + 19, 28),
        [0, 1, 2, 3].flatMap(i => topicRow(px, p.y + 28 + i * 14, pw)), contactBand(px, p.y + 88, pw, 12)
      )}
    />
  )
}

const CmsPage = ({ variant }) => {
  const d = DESK
  const p = PHONE
  const y = d.y
  const px = p.x + 4
  const pw = p.w - 8
  const title = (x, top, w) => rect(x, top, w, 5, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 2.5 })
  // A paragraph and the next one after a gap
  const body = (x, top, w, pitch = 5.5) => [...textLines(x, top, w, 5, pitch), ...textLines(x, top + 5 * pitch + 3, w, 4, pitch)]
  if (variant === 'document') {
    // Document with index, the default: breadcrumbs, a large title, the date and minutes of reading, and the text with a fixed index at its side; on the phone the index folds into a bar
    const x = d.x + 50
    const w = 100
    return (
      <ScreenPair
        desk={group(
          topBar(d), line(x, y + 11, 10, true), line(x + 14, y + 11, 12, true), line(x + 30, y + 11, 18),
          title(x, y + 18, 66), line(x, y + 27, 20, true), line(x + 24, y + 27, 12, true),
          pageIndex(d.x + 8, y + 38, 5, 26), body(x, y + 37, w)
        )}
        phone={group(
          topBar(p), line(px, p.y + 12, 8, true), line(px + 11, p.y + 12, 18), title(px, p.y + 19, 38), line(px, p.y + 28, 18, true), line(px + 22, p.y + 28, 10, true),
          ghost(px, p.y + 36, pw, 8), line(px + 4, p.y + 38.5, 20), chevronDown(px + pw - 6, p.y + 39),
          body(px, p.y + 50, pw, 5)
        )}
      />
    )
  }
  // reading: a title with its date over one centered column of text
  const x = d.x + 28
  const w = 104
  return (
    <ScreenPair
      desk={group(
        topBar(d), title(x + 18, y + 15, 68), line(x + 36, y + 24, 32, true), body(x, y + 35, w)
      )}
      phone={group(
        topBar(p), title(px, p.y + 14, 38), line(px, p.y + 23, 22, true), body(px, p.y + 34, pw, 5.5)
      )}
    />
  )
}

// A franchise's own screens: the home page and the store selector. Coordinates are those of the frame (as in the proposal), so they read the same.
const inFrame = (f) => ({
  rect: (x, y, w, h, className, extra) => rect(f.x + x, f.y + y, w, h, className, extra),
  line: (x, y, w, faint) => line(f.x + x, f.y + y, w, faint),
  dot: (x, y, r, className) => <circle cx={f.x + x} cy={f.y + y} r={r} className={className} />,
  bar: () => topBar(f),
  brand: () => rect(f.x + 5, f.y + 3.5, 14, 3, 'odc-tc-screen-line odc-tc-screen-strong', { rx: 1.5 })
})

const FranchiseHome = ({ variant }) => {
  const rtl = useProductDir() === 'rtl'
  const screen = (frame, phone) => {
    const f = inFrame(frame)
    const store = (x, y, w) => [f.rect(x, y, w, 34, 'odc-tc-screen-surface', { rx: 3 }), f.rect(x + 3, y + 3, w - 6, 14.3, 'odc-tc-screen-accent', { rx: 2 }), f.line(x + 3, y + 22.3, w * 0.55), f.rect(x + 3, y + 29, w * 0.4, 6, 'odc-tc-screen-action', { rx: 2 })]
    if (variant === 'my_store') {
      // Your store first: a hero for the visitor's store with its order button, and the other stores in chips under it
      return phone
        ? group(f.bar(), f.brand(), f.rect(1, 8, 52, 34, 'odc-tc-screen-accent'), f.line(6, 16, 30), f.rect(6, 30, 18, 6, 'odc-tc-screen-action', { rx: 2 }), f.line(6, 50, 26), f.rect(5, 58, 44, 8, 'odc-tc-screen-surface', { rx: 3 }), f.rect(5, 70, 44, 8, 'odc-tc-screen-surface', { rx: 3 }))
        : group(
          f.bar(), f.brand(), f.rect(1, 9, 158, 52, 'odc-tc-screen-accent'), f.line(10, 22, 62), f.line(10, 29, 40, true), f.rect(10, 38, 28, 7, 'odc-tc-screen-action', { rx: 2 }),
          f.rect(104, 16, 46, 38, 'odc-tc-screen-surface', { rx: 3 }), f.line(10, 70, 36),
          [10, 44, 78].map(x => f.rect(x, 77, 30, 6, 'odc-tc-screen-surface', { rx: 3 }))
        )
    }
    if (variant === 'editorial') {
      // Editorial: header with its menu, a dark full-bleed hero with a block headline and a light button, a thin accent band, a photo grid (one large, several small) and a dark block at the end
      const dark = 'odc-tc-screen-dot'
      const light = 'odc-tc-screen-surface'
      return phone
        ? group(
          f.bar(), f.brand(), f.rect(1, 9, 52, 34, dark), f.rect(5, 16, 34, 6, light), f.rect(5, 24, 24, 6, light), f.rect(5, 33, 16, 6, 'odc-tc-screen-frame'),
          f.rect(1, 43, 52, 2.5, 'odc-tc-screen-action'),
          f.rect(1, 47, 52, 24, 'odc-tc-screen-accent'), f.rect(1, 72, 25.5, 16, 'odc-tc-screen-accent'), f.rect(27.5, 72, 25.5, 16, 'odc-tc-screen-accent'),
          f.rect(1, 89, 52, 19, dark), f.rect(6, 95, 24, 3, light, { rx: 1.5 })
        )
        : group(
          f.bar(), f.brand(), [90, 106, 122].map(x => f.line(x, 3, 12, true)),
          f.rect(1, 9, 158, 38, dark), f.rect(8, 16, 70, 7, light), f.rect(8, 25, 48, 7, light), f.rect(8, 35, 24, 7, 'odc-tc-screen-frame'),
          f.rect(1, 47, 158, 3, 'odc-tc-screen-action'),
          f.rect(1, 52, 64, 30, 'odc-tc-screen-accent'), f.rect(66, 52, 45, 14, 'odc-tc-screen-accent'), f.rect(112, 52, 47, 14, 'odc-tc-screen-accent'),
          f.rect(66, 67, 45, 15, 'odc-tc-screen-accent'), f.rect(112, 67, 47, 15, 'odc-tc-screen-accent'),
          f.rect(1, 83, 158, 15, dark), f.rect(8, 88, 30, 3, light, { rx: 1.5 })
        )
    }
    if (variant === 'party_shoppe') {
      // Party Shoppe: a hero with the headline and a white order panel (Pickup or Delivery, the nearest shop and its button), a striped edge, three dish cards, a dark band with a map of dots beside the shops by county, and a row of tickets; on a phone, the order bar fixed at the bottom
      const dark = 'odc-tc-screen-dot'
      const light = 'odc-tc-screen-surface'
      const dots = (x, y) => [[0, 3], [5, 0], [9, 5], [13, 2], [7, 9], [16, 8], [3, 11]].map(([dx, dy]) => f.dot(x + dx, y + dy, 1.2, light))
      return phone
        ? group(
          f.bar(), f.brand(), f.rect(1, 8, 52, 36, 'odc-tc-screen-accent'), f.rect(5, 11, 34, 4, light), f.rect(5, 17, 22, 4, light),
          f.rect(5, 24, 44, 17, light, { rx: 3 }), f.rect(8, 26, 38, 3, 'odc-tc-screen-frame', { rx: 1.5 }), f.rect(8, 31, 38, 3, 'odc-tc-screen-frame', { rx: 1.5 }), f.rect(8, 36, 38, 3, 'odc-tc-screen-action', { rx: 1.5 }),
          f.rect(1, 44, 52, 1.8, 'odc-tc-screen-action'),
          [49, 58, 67].map(y => f.rect(5, y, 44, 7, light, { rx: 2 })),
          f.rect(1, 77, 52, 20, dark), dots(8, 80),
          f.rect(1, 99, 52, 8, dark), f.rect(33, 101, 17, 4, 'odc-tc-screen-action', { rx: 2 })
        )
        : group(
          f.bar(), f.brand(), [96, 110, 124].map(x => f.line(x, 3, 10, true)), f.rect(140, 2.5, 16, 4, 'odc-tc-screen-action', { rx: 2 }),
          f.rect(1, 9, 158, 36, 'odc-tc-screen-accent'), f.rect(8, 15, 60, 6, light), f.rect(8, 23, 40, 6, light),
          f.rect(100, 13, 52, 28, light, { rx: 3 }), f.rect(105, 17, 42, 4, 'odc-tc-screen-frame', { rx: 2 }), f.rect(105, 24, 42, 6, 'odc-tc-screen-frame', { rx: 2 }), f.rect(105, 33, 42, 5, 'odc-tc-screen-action', { rx: 2 }),
          f.rect(1, 45, 158, 1.8, 'odc-tc-screen-action'),
          [8, 59, 110].map(x => f.rect(x, 51, 42, 21, light, { rx: 2 })),
          f.rect(1, 75, 158, 22, dark), dots(10, 80), [92, 116].map(x => f.rect(x, 80, 22, 4, light, { rx: 1.5 })), [92, 116].map(x => f.rect(x, 87, 22, 4, light, { rx: 1.5 }))
        )
    }
    if (variant === 'deals') {
      // Deals: a dark bar with the shop the order starts at, a dark hero with a white order box (switch, field, button) beside the headline, a row of coupons with the price as the largest mark (the last one runs past the edge), and the menu as compact rows of a small photo and a line
      const dark = 'odc-tc-screen-dot'
      const light = 'odc-tc-screen-surface'
      const coupon = (x, y, w, h) => [f.rect(x, y, w, h, light, { rx: 2 }), f.rect(x + 4, y + 4, w * 0.6, h * 0.34, 'odc-tc-screen-accent', { rx: 1.5 }), f.rect(x + 4, y + h - 6, w - 8, 2.5, 'odc-tc-screen-action', { rx: 1 })]
      const rows = (x, ys, w) => ys.flatMap(y => [f.rect(x, y, 7, 5, light, { rx: 1 }), f.line(x + 10, y + 2, w, true)])
      return phone
        ? group(
          f.rect(1, 1, 52, 7, dark), f.rect(5, 3, 10, 2, light, { rx: 1 }), f.dot(21, 4.5, 1.2, 'odc-tc-screen-action'), f.rect(24, 3.5, 12, 2, light, { rx: 1 }), f.rect(40, 2, 12, 4, 'odc-tc-screen-action', { rx: 2 }),
          f.rect(1, 8, 52, 40, dark), f.rect(5, 11, 34, 4, 'odc-tc-screen-accent'), f.rect(5, 17, 24, 4, 'odc-tc-screen-accent'),
          f.rect(5, 24, 44, 21, light, { rx: 3 }), f.rect(8, 26, 38, 4, 'odc-tc-screen-frame', { rx: 2 }), f.rect(8, 32, 38, 3, 'odc-tc-screen-frame', { rx: 1.5 }), f.rect(8, 37, 38, 5, 'odc-tc-screen-action', { rx: 2 }),
          coupon(5, 52, 30, 26), coupon(39, 52, 30, 26),
          rows(5, [84, 91, 98], 26)
        )
        : group(
          f.rect(1, 1, 158, 8, dark), f.rect(5, 3.5, 14, 3, light, { rx: 1.5 }), f.dot(27, 5, 1.4, 'odc-tc-screen-action'), f.rect(31, 3.8, 22, 2.5, light, { rx: 1.2 }), f.rect(128, 3.8, 10, 2.5, light, { rx: 1.2 }), f.rect(142, 2.5, 14, 4, 'odc-tc-screen-action', { rx: 2 }),
          f.rect(1, 9, 158, 34, dark), f.rect(8, 13, 52, 26, light, { rx: 3 }), f.rect(12, 16, 44, 6, 'odc-tc-screen-frame', { rx: 2 }), f.rect(12, 24, 44, 4, 'odc-tc-screen-frame', { rx: 2 }), f.rect(12, 31, 44, 5, 'odc-tc-screen-action', { rx: 2 }),
          f.rect(80, 16, 60, 7, 'odc-tc-screen-accent'), f.rect(80, 25, 44, 7, 'odc-tc-screen-accent'), f.rect(80, 34, 26, 3, light, { rx: 1.5 }),
          [5, 44, 83, 122].flatMap(x => coupon(x, 47, 36, 28)),
          [6, 58, 110].flatMap(x => rows(x, [80, 86, 92], 32))
        )
    }
    if (variant === 'hospitality') {
      // Hospitality: a thin bar over a white header (logo, links, order button), a wide photo with a white panel that holds a short headline and three equal buttons (the slide dots under them), the menu's categories as text in columns, a quiet band with two trays and a panel to find a location (a field, its button and the closest ones)
      const light = 'odc-tc-screen-surface'
      const strong = 'odc-tc-screen-line odc-tc-screen-strong'
      return phone
        ? group(
          f.rect(1, 1, 52, 3, light), f.rect(4, 2, 8, 1, 'odc-tc-screen-line', { rx: 0.5 }), f.rect(41, 2, 9, 1, 'odc-tc-screen-line', { rx: 0.5 }),
          f.rect(4, 5.5, 10, 2.5, strong, { rx: 1.2 }), f.rect(38, 5, 12, 3.5, 'odc-tc-screen-action', { rx: 1.8 }),
          f.rect(1, 10, 52, 22, 'odc-tc-screen-accent'),
          f.rect(5, 35, 30, 2.5, 'odc-tc-screen-frame', { rx: 1.2 }), [40, 46, 52].map(y => f.rect(5, y, 44, 4.5, 'odc-tc-screen-action', { rx: 2 })), f.rect(5, 58, 5, 1, 'odc-tc-screen-frame', { rx: 0.5 }), f.rect(12, 58, 5, 1, 'odc-tc-screen-line', { rx: 0.5 }),
          f.rect(5, 64, 24, 3, strong, { rx: 1.2 }), [70, 75, 80].map(y => f.line(5, y, 26, true)),
          f.rect(1, 86, 52, 13, light), f.rect(5, 89, 44, 7, 'odc-tc-screen-accent', { rx: 2 }),
          f.rect(5, 102, 44, 6, light, { rx: 2 })
        )
        : group(
          f.rect(1, 1, 158, 4, light), f.rect(5, 2.2, 12, 1.6, 'odc-tc-screen-line', { rx: 0.8 }), f.rect(140, 2.2, 14, 1.6, 'odc-tc-screen-line', { rx: 0.8 }),
          f.rect(5, 7.5, 14, 3, strong, { rx: 1.5 }), [40, 54, 68].map(x => f.line(x, 9, 9, true)), f.rect(138, 6.5, 18, 5, 'odc-tc-screen-action', { rx: 2.5 }),
          f.rect(1, 13, 158, 32, 'odc-tc-screen-accent'),
          f.rect(8, 25, 60, 18, light, { rx: 2 }), f.rect(12, 28, 38, 3, 'odc-tc-screen-frame', { rx: 1.5 }), [12, 31, 50].map(x => f.rect(x, 34, 16, 4.5, 'odc-tc-screen-action', { rx: 2 })), f.rect(12, 40.5, 5, 1, 'odc-tc-screen-frame', { rx: 0.5 }), f.rect(19, 40.5, 5, 1, 'odc-tc-screen-line', { rx: 0.5 }),
          f.rect(8, 52, 26, 3, strong, { rx: 1.5 }), f.line(8, 58, 30, true), [70, 100, 130].flatMap(x => [52, 57, 62].map(y => f.line(x, y, 22, true))),
          f.rect(1, 68, 158, 17, light), f.rect(8, 71, 54, 11, 'odc-tc-screen-accent', { rx: 2 }), f.rect(68, 71, 40, 11, 'odc-tc-screen-accent', { rx: 2 }),
          f.rect(8, 88, 144, 10, light, { rx: 2 }), f.rect(12, 91, 28, 3, 'odc-tc-screen-frame', { rx: 1.5 }), f.rect(42, 90.5, 10, 4, 'odc-tc-screen-action', { rx: 2 }), [70, 100].map(x => f.line(x, 92, 24, true))
        )
    }
    if (variant === 'mosaic') {
      // Mosaic: a white header (logo, a pill of links, order button), a photo with a panel (headline, button) and a slide indicator, four big squares of the menu, a dark story band, two blocks side by side (gift card, catering) and a locator (a list and a map of dots)
      const light = 'odc-tc-screen-surface'
      const dark = 'odc-tc-screen-dot'
      const strong = 'odc-tc-screen-line odc-tc-screen-strong'
      return phone
        ? group(
          f.rect(4, 3, 10, 2.5, strong, { rx: 1.2 }), f.rect(36, 2.5, 14, 4, 'odc-tc-screen-action', { rx: 2 }),
          f.rect(1, 9, 52, 28, 'odc-tc-screen-accent'), f.rect(5, 20, 36, 14, 'odc-tc-screen-frame', { rx: 2.5 }), f.rect(8, 27, 11, 3.5, light, { rx: 1.8 }), f.rect(18, 35, 18, 1.2, light, { rx: 0.6 }),
          [1, 27.5].flatMap(x => [40, 57].map(y => f.rect(x, y, 25.5, 15.5, 'odc-tc-screen-accent', { rx: 3 }))),
          f.rect(1, 75, 52, 14, dark), f.rect(5, 79, 24, 2.5, light, { rx: 1.2 }), f.rect(5, 83, 18, 2.5, light, { rx: 1.2 }),
          f.rect(1, 92, 52, 7, 'odc-tc-screen-action', { rx: 3 }),
          f.rect(1, 101, 52, 7, light, { rx: 2 }), [10, 17, 24, 31, 38].map(x => f.dot(x, 104.5, 1, 'odc-tc-screen-dot'))
        )
        : group(
          f.rect(1, 1, 158, 6, light), f.rect(5, 2.5, 12, 3, strong, { rx: 1.5 }), f.rect(70, 2, 52, 4, 'odc-tc-screen-line', { rx: 2 }), f.rect(138, 1.8, 18, 4.4, 'odc-tc-screen-action', { rx: 2.2 }),
          f.rect(1, 8, 158, 27, 'odc-tc-screen-accent'), f.rect(8, 18, 50, 15, 'odc-tc-screen-frame', { rx: 3 }), f.rect(12, 28, 12, 3.5, light, { rx: 1.8 }), f.rect(128, 31, 22, 1.8, light, { rx: 0.9 }),
          [1, 41, 81, 121].map(x => f.rect(x, 38, 38, 17, 'odc-tc-screen-accent', { rx: 3 })),
          f.rect(1, 58, 158, 12, dark), f.rect(8, 61, 36, 3, light, { rx: 1.5 }), f.rect(8, 65.5, 26, 2, light, { rx: 1 }), f.rect(100, 59.5, 50, 9, 'odc-tc-screen-accent', { rx: 2 }),
          f.rect(1, 73, 78, 12, 'odc-tc-screen-action', { rx: 3 }), f.rect(81, 73, 78, 12, dark, { rx: 3 }),
          f.rect(1, 88, 158, 12, 'odc-tc-screen-surface', { rx: 2 }), [91, 94, 97].map(y => f.line(5, y, 40, true)), [96, 104, 112, 120, 128, 112, 100].map((x, i) => f.dot(x, 92 + (i % 3) * 2.5, 1, 'odc-tc-screen-dot'))
        )
    }
    if (variant === 'neighborhood') {
      // Neighborhood: a thin dark bar and a header, a photo inset with rounded corners (headline at the bottom left, buttons at the right), a row of square dishes, a band of cards, a dark catering band and city chips over shop cards
      const light = 'odc-tc-screen-surface'
      const dark = 'odc-tc-screen-dot'
      const strong = 'odc-tc-screen-line odc-tc-screen-strong'
      return phone
        ? group(
          f.rect(1, 1, 52, 3, dark), f.rect(4, 7, 10, 2.5, strong, { rx: 1.2 }), f.rect(36, 6.5, 14, 4, 'odc-tc-screen-action', { rx: 2 }),
          f.rect(4, 13, 46, 30, 'odc-tc-screen-accent', { rx: 4 }), f.rect(8, 33, 22, 2.5, light, { rx: 1.2 }), f.rect(8, 37, 14, 2, light, { rx: 1 }),
          f.rect(4, 47, 20, 2.5, strong, { rx: 1.2 }), [4, 20, 36].map(x => f.rect(x, 52, 14, 14, 'odc-tc-screen-accent', { rx: 3 })),
          f.rect(1, 71, 52, 10, 'odc-tc-screen-action'),
          [4, 28].map(x => f.rect(x, 85, 22, 14, light, { rx: 3 })),
          f.rect(1, 102, 52, 6, dark)
        )
        : group(
          f.rect(1, 1, 158, 3, dark), f.rect(5, 6, 12, 3, strong, { rx: 1.5 }), f.rect(26, 6.8, 34, 1.8, 'odc-tc-screen-line', { rx: 0.9 }), f.rect(138, 5.6, 18, 4.4, 'odc-tc-screen-action', { rx: 2.2 }),
          f.rect(5, 12, 150, 26, 'odc-tc-screen-accent', { rx: 4 }), f.rect(10, 28, 40, 3.5, light, { rx: 1.8 }), f.rect(128, 27, 22, 4, light, { rx: 2 }), f.rect(128, 32.5, 22, 3, 'odc-tc-screen-frame', { rx: 1.5 }),
          f.rect(5, 41, 26, 3, strong, { rx: 1.5 }), [5, 38, 71, 104, 137].map(x => f.rect(x, 46, 18, 14, 'odc-tc-screen-accent', { rx: 3 })),
          f.rect(1, 63, 158, 8, 'odc-tc-screen-action'),
          [5, 55, 105].map(x => f.rect(x, 74, 48, 11, light, { rx: 3 })),
          f.rect(1, 87, 158, 6, dark),
          [5, 22, 39, 56].map(x => f.rect(x, 95, 14, 3.5, light, { rx: 1.8 }))
        )
    }
    if (variant === 'daypart') {
      // Daypart: a minimal header (menu, centered logo, account and cart), a greeting line, a huge round headline with two stacked buttons beside a photo on a colored plate, a dark app panel with a phone, a row of round photos and a sheet of shops
      const light = 'odc-tc-screen-surface'
      const dark = 'odc-tc-screen-dot'
      const strong = 'odc-tc-screen-line odc-tc-screen-strong'
      return phone
        ? group(
          [4, 6.3, 8.6].map(y => f.line(4, y, 6, true)), f.rect(21, 4.5, 12, 3, strong, { rx: 1.5 }), f.dot(44, 6, 1.8, 'odc-tc-screen-line'), f.dot(49, 6, 1.8, 'odc-tc-screen-line'),
          f.line(5, 13, 24, true), f.rect(5, 17, 40, 6, strong, { rx: 3 }), f.rect(5, 25, 30, 6, strong, { rx: 3 }),
          f.rect(5, 33, 44, 8, 'odc-tc-screen-action', { rx: 4 }), f.rect(5, 43, 44, 8, 'odc-tc-screen-frame', { rx: 4 }),
          f.rect(9, 54, 36, 22, 'odc-tc-screen-accent', { rx: 6 }), f.dot(27, 65, 8, light),
          f.rect(3, 79, 48, 14, dark, { rx: 4 }), f.rect(36, 83, 10, 10, light, { rx: 2 }),
          [10, 22, 34, 46].map(x => f.dot(x, 99, 4, 'odc-tc-screen-accent')),
          f.rect(1, 105, 52, 3, light)
        )
        : group(
          [4, 6.3, 8.6].map(y => f.line(5, y, 8, true)), f.rect(72, 3.5, 16, 3.5, strong, { rx: 1.75 }), f.dot(144, 5.3, 2, 'odc-tc-screen-line'), f.dot(151, 5.3, 2, 'odc-tc-screen-line'),
          f.line(8, 13, 30, true), f.rect(8, 18, 66, 8, strong, { rx: 4 }), f.rect(8, 28, 48, 8, strong, { rx: 4 }),
          f.rect(8, 40, 34, 7, 'odc-tc-screen-action', { rx: 3.5 }), f.rect(8, 49, 34, 7, 'odc-tc-screen-frame', { rx: 3.5 }),
          f.rect(98, 15, 52, 42, 'odc-tc-screen-accent', { rx: 9 }), f.dot(124, 36, 14, light), f.dot(146, 50, 5, 'odc-tc-screen-action'),
          f.rect(5, 61, 150, 17, dark, { rx: 5 }), f.rect(11, 66, 32, 3, 'odc-tc-screen-accent', { rx: 1.5 }), f.rect(11, 71, 22, 3, light, { rx: 1.5 }), f.rect(118, 64, 14, 14, light, { rx: 2 }),
          [14, 32, 50, 68, 86, 104, 122, 140].map(x => f.dot(x, 85, 4.5, 'odc-tc-screen-accent')),
          f.rect(1, 92, 158, 8, light, { rx: 0 }), [8, 60, 112].map(x => f.line(x, 96, 38, true))
        )
    }
    // Brand with store finder: the brand's cover and headline, and its stores below
    return phone
      ? group(f.bar(), f.brand(), f.rect(1, 8, 52, 26, 'odc-tc-screen-accent'), f.line(6, 15, 30), f.rect(6, 24, 18, 6, 'odc-tc-screen-action', { rx: 2 }), f.line(6, 40, 26), f.rect(5, 47, 44, 20, 'odc-tc-screen-surface', { rx: 3 }), f.rect(5, 71, 44, 20, 'odc-tc-screen-surface', { rx: 3 }))
      : group(
        f.bar(), f.brand(), f.rect(1, 9, 158, 36, 'odc-tc-screen-accent'), f.line(10, 18, 70), f.line(10, 25, 46, true), f.rect(10, 33, 28, 7, 'odc-tc-screen-action', { rx: 2 }),
        f.line(10, 52, 40), store(10, 60, 42), store(59, 60, 42), store(108, 60, 42)
      )
  }
  return <ScreenPair desk={reflect(DESK, screen(DESK, false), rtl)} phone={reflect(PHONE, screen(PHONE, true), rtl)} />
}

const StoreSelector = ({ variant }) => {
  const rtl = useProductDir() === 'rtl'
  const screen = (frame, phone) => {
    const f = inFrame(frame)
    const storeCard = (x, y, w, h) => [f.rect(x, y, w, h, 'odc-tc-screen-surface', { rx: 3 }), f.rect(x + 3, y + 3, w - 6, h * 0.42, 'odc-tc-screen-accent', { rx: 2 }), f.line(x + 3, y + 3 + h * 0.42 + 5, w * 0.55), f.rect(x + 3, y + h - 11, w * 0.4, 6, 'odc-tc-screen-action', { rx: 2 })]
    if (variant === 'nearest') {
      // The nearest store, found from where the customer is, with Change store beside it
      return phone
        ? group(f.bar(), f.rect(1, 8, 52, 30, 'odc-tc-screen-accent'), f.dot(27, 22, 3, 'odc-tc-screen-action'), f.rect(5, 44, 44, 26, 'odc-tc-screen-surface', { rx: 4 }), f.line(9, 50, 26), f.line(9, 57, 18, true), f.rect(30, 60, 17, 7, 'odc-tc-screen-ghost', { rx: 2 }), f.rect(5, 76, 44, 8, 'odc-tc-screen-action', { rx: 2 }))
        : group(
          f.bar(), f.rect(1, 9, 158, 44, 'odc-tc-screen-accent'), f.dot(80, 44, 4, 'odc-tc-screen-action'), f.line(60, 54, 40),
          f.rect(30, 62, 100, 26, 'odc-tc-screen-surface', { rx: 4 }), f.line(38, 68, 50), f.line(38, 75, 34, true), f.rect(96, 68, 28, 12, 'odc-tc-screen-ghost', { rx: 3 })
        )
    }
    if (variant === 'steps') {
      // Step by step: one question at a time, with the steps' dots on top
      return phone
        ? group(f.bar(), f.rect(14, 14, 8, 3, 'odc-tc-screen-action', { rx: 1.5 }), f.rect(24, 14, 8, 3, 'odc-tc-screen-line', { rx: 1.5 }), f.rect(34, 14, 8, 3, 'odc-tc-screen-line', { rx: 1.5 }), f.line(10, 26, 34), f.rect(5, 36, 44, 10, 'odc-tc-screen-surface', { rx: 3 }), f.rect(10, 54, 34, 8, 'odc-tc-screen-action', { rx: 2 }))
        : group(
          f.bar(), f.rect(62, 17, 10, 4, 'odc-tc-screen-action', { rx: 2 }), f.rect(76, 17, 10, 4, 'odc-tc-screen-line', { rx: 2 }), f.rect(90, 17, 10, 4, 'odc-tc-screen-line', { rx: 2 }),
          f.line(52, 32, 56), f.rect(40, 44, 80, 11, 'odc-tc-screen-surface', { rx: 3 }), f.rect(62, 62, 36, 8, 'odc-tc-screen-action', { rx: 2 }), f.line(52, 78, 56, true)
        )
    }
    if (variant === 'list_map') {
      // List and map: the stores in a list, and where they are on the map
      const row = (y) => [f.rect(6, y, 50, 12, 'odc-tc-screen-surface', { rx: 3 }), f.line(10, y + 4, 30)]
      return phone
        ? group(
          f.bar(), f.rect(4, 11, 46, 38, 'odc-tc-screen-accent', { rx: 3 }), f.dot(18, 26, 3, 'odc-tc-screen-action'), f.dot(34, 36, 3, 'odc-tc-screen-action'),
          [54, 70, 86].map(y => f.rect(4, y, 46, 13, 'odc-tc-screen-surface', { rx: 3 }))
        )
        : group(
          f.bar(), f.rect(6, 14, 50, 8, 'odc-tc-screen-surface', { rx: 3 }), [26, 41, 56, 71, 86].flatMap(row),
          f.rect(62, 14, 94, 80, 'odc-tc-screen-accent', { rx: 3 }), f.dot(110, 30, 3, 'odc-tc-screen-action'), f.dot(130, 48, 3, 'odc-tc-screen-action'), f.dot(118, 66, 3, 'odc-tc-screen-action'), f.dot(140, 26, 3, 'odc-tc-screen-action')
        )
    }
    // Store cards, the default: a card for each store with its photo and an order button
    return phone
      ? group(f.bar(), f.line(6, 14, 30), storeCard(5, 22, 44, 40), storeCard(5, 66, 44, 40))
      : group(f.bar(), f.line(10, 16, 56), storeCard(10, 26, 42, 60), storeCard(59, 26, 42, 60), storeCard(108, 26, 42, 60))
  }
  return <ScreenPair desk={reflect(DESK, screen(DESK, false), rtl)} phone={reflect(PHONE, screen(PHONE, true), rtl)} />
}

const DRAWINGS = {
  FranchiseHome: (variant) => <FranchiseHome variant={variant} />,
  StoreSelector: (variant) => <StoreSelector variant={variant} />,
  EASING_CURVES: (variant) => (
    <svg width='44' height='30' viewBox='0 0 44 30' aria-hidden='true'><path d={EASING_CURVES[variant] || EASING_CURVES.linear} fill='none' stroke='currentColor' strokeWidth='2' /></svg>
  ),
  SHADOW_DIRECTION_ICONS: (variant) => SHADOW_DIRECTIONS[variant] ? svg(SHADOW_DIRECTIONS[variant]) : null,
  LineLength: (variant) => <i aria-hidden='true' className='odc-tc-drawing-line' data-variant={LINE_LENGTHS.includes(variant) ? variant : 'medium'} />,
  ItemStyle: (variant) => <i aria-hidden='true' className='odc-tc-drawing-item' data-variant={variant === 'inset' ? 'inset' : undefined} />,
  NESTING_DRAWINGS: (variant) => <i aria-hidden='true' className='odc-tc-drawing-nesting' data-variant={NESTING.includes(variant) ? variant : undefined} />,
  LevelOption: () => <span aria-hidden='true' className='odc-tc-drawing-level' />,
  LayoutModeDrawing: (variant) => <LayoutMode variant={variant} />,
  TabsSample: (variant) => <TabsSample variant={variant} />,
  ProductModalLayout: (variant) => <ProductModalLayout variant={variant} />,
  ProductModalMissing: (variant) => <ProductModalMissing variant={variant} />,
  HeaderScroll: (variant) => <HeaderScroll variant={variant} />,
  AccountInvite: (variant) => <AccountInvite variant={variant} />,
  AuthPage: (variant) => <AuthPage variant={variant} />,
  StorePage: (variant) => <StorePage variant={variant} />,
  BusinessListing: (variant) => <BusinessListing variant={variant} />,
  BusinessListingClosedStores: (variant) => <BusinessListingClosedStores variant={variant} />,
  BusinessListingFilters: (variant) => <BusinessListingFilters variant={variant} />,
  OrderDetails: (variant) => <OrderDetails variant={variant} />,
  Checkout: (variant) => <Checkout variant={variant} />,
  HomeHero: (variant) => <HomeHero variant={variant} />,
  Profile: (variant) => <Profile variant={variant} />,
  AddressList: (variant) => <AddressList variant={variant} />,
  Landing: (variant) => <Landing variant={variant} />,
  Wallets: (variant) => <Wallets variant={variant} />,
  Promotions: (variant) => <Promotions variant={variant} />,
  MyOrders: (variant) => <MyOrders variant={variant} />,
  Messages: (variant) => <Messages variant={variant} />,
  SavedCards: (variant) => <SavedCards variant={variant} />,
  Sessions: (variant) => <Sessions variant={variant} />,
  Favorites: (variant) => <Favorites variant={variant} />,
  BusinessSearch: (variant) => <BusinessSearch variant={variant} />,
  UserVerification: (variant) => <UserVerification variant={variant} />,
  ResetPassword: (variant) => <ResetPassword variant={variant} />,
  Help: (variant) => <Help variant={variant} />,
  CmsPage: (variant) => <CmsPage variant={variant} />
}

/** The drawing an option names, or null. */
export const Drawing = ({ name }) => {
  if (!name) return null
  const [, base, variant] = /^([A-Za-z_]+)[:.]?(.*)$/.exec(name) || []
  const draw = DRAWINGS[base]
  return draw ? draw(variant) : null
}
