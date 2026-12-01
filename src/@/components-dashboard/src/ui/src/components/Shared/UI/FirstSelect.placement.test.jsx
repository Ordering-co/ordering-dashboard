/* eslint-disable import/first */
import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { ThemeProvider } from 'styled-components'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import theme from '~/theme.json'
import { createDashboardTheme } from '~/brand/adapter'

vi.mock('../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback]
}))

import { FirstSelect } from './FirstSelect'

// redesign F6h: the placement attributes live on the popup. With the C18 surface (fitTrigger) it is a group that holds
// the search field, the listbox and the footer; the legacy popup is itself the listbox (opt-in per surface, L2-09).
const popup = () => screen.getByRole('listbox').closest('.od-first-select-list')

// Geometry per element class: the select opens a list that is taller than the room under the trigger.
const geometry = { trigger: { top: 740, bottom: 780 }, list: 500, inner: 440, row: 44, clippingParent: null, viewport: 800 }

const rect = (top, height) => ({ top, bottom: top + height, height, left: 0, right: 300, width: 300, x: 0, y: top, toJSON: () => ({}) })
const pixelCap = value => {
  const match = /(-?\d+(?:\.\d+)?)px/.exec(value || '')
  return match ? Math.max(0, Number(match[1])) : null
}
const renderedHeight = (height, style) => {
  const caps = [pixelCap(style.maxHeight), pixelCap(style.maxBlockSize)].filter(Number.isFinite)
  return Math.max(0, Math.min(height, ...(caps.length ? caps : [height])))
}

const options = Array.from({ length: 30 }, (_, index) => ({ value: index, content: <span>{`Status ${index}`}</span> }))
let pendingFrames
let nextFrameId
let requestAnimationFrameMock
let cancelAnimationFrameMock

const flushAnimationFrames = () => {
  const callbacks = [...pendingFrames.values()]
  pendingFrames.clear()
  act(() => callbacks.forEach(callback => callback(performance.now())))
}

const createVisualViewport = (height = geometry.viewport, offsetTop = 0) => {
  const viewport = new EventTarget()
  Object.defineProperties(viewport, {
    height: { configurable: true, writable: true, value: height },
    offsetTop: { configurable: true, writable: true, value: offsetTop }
  })
  return viewport
}

const renderSelect = (props = {}) => render(
  <ThemeProvider theme={createDashboardTheme(theme)}>
    <FirstSelect placeholder='Change status' options={options} defaultValue={0} onChange={vi.fn()} {...props} />
  </ThemeProvider>
)

const inlineFitSelect = (props = {}) => (
  <FirstSelect
    placeholder='Change status'
    options={options}
    defaultValue={0}
    onChange={vi.fn()}
    fitTrigger
    placement='auto'
    isShowSearchBar
    searchValue=''
    handleChangeSearch={vi.fn()}
    {...props}
  />
)

const renderInlineFitSelect = ({ clippingParent = false, ...props } = {}) => {
  const select = inlineFitSelect(props)
  return render(
    <ThemeProvider theme={createDashboardTheme(theme)}>
      {clippingParent ? <div className='clipping-parent' style={{ overflowY: 'auto' }}>{select}</div> : select}
    </ThemeProvider>
  )
}

const open = () => fireEvent.keyDown(screen.getByRole('button', { name: /Status 0|Change status/ }), { key: 'Enter' })

describe('FirstSelect placement (opt-in, used by the order panel footer)', () => {
  beforeEach(() => {
    pendingFrames = new Map()
    nextFrameId = 0
    requestAnimationFrameMock = vi.fn(callback => {
      const id = ++nextFrameId
      pendingFrames.set(id, callback)
      return id
    })
    cancelAnimationFrameMock = vi.fn(id => pendingFrames.delete(id))
    vi.stubGlobal('requestAnimationFrame', requestAnimationFrameMock)
    vi.stubGlobal('cancelAnimationFrame', cancelAnimationFrameMock)
    window.innerHeight = geometry.viewport
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
      if (this.classList?.contains('od-first-select-trigger')) return rect(geometry.trigger.top, geometry.trigger.bottom - geometry.trigger.top)
      if (this.classList?.contains('od-first-select-list')) {
        const inner = this.querySelector('.od-first-select-options-inner')
        const chrome = inner ? geometry.list - geometry.inner : 0
        const natural = inner ? chrome + renderedHeight(geometry.inner, inner.style) : geometry.list
        const height = renderedHeight(natural, this.style)
        const side = this.dataset.placement
        const anchorTop = side === 'top' ? geometry.trigger.top - 8 - height : geometry.trigger.bottom + 8
        const shift = /translateY\((-?\d+(?:\.\d+)?)px\)/.exec(this.style.transform || '')
        return rect(anchorTop + (shift ? Number(shift[1]) : 0), height)
      }
      if (this.classList?.contains('od-first-select-options-inner')) return rect(0, renderedHeight(geometry.inner, this.style))
      if (this.classList?.contains('od-first-select-option')) return rect(0, geometry.row)
      if (this.classList?.contains('clipping-parent')) return rect(geometry.clippingParent.top, geometry.clippingParent.bottom - geometry.clippingParent.top)
      return rect(0, 0)
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    geometry.trigger = { top: 740, bottom: 780 }
    geometry.list = 500
    geometry.inner = 440
    geometry.row = 44
    geometry.clippingParent = null
    geometry.viewport = 800
    pendingFrames.clear()
  })

  it('without the prop nothing changes: no placement attribute, no forced height, no scroll', () => {
    renderSelect({ optionInnerMaxHeight: '50vh' })
    open()
    const list = popup()
    expect(list).not.toHaveAttribute('data-placement')
    const inner = list.querySelector('.od-first-select-options-inner')
    expect(inner.style.maxHeight).toBe('50vh')
    expect(inner.style.overflowY).toBe('')
  })

  it("'auto' near the bottom of the viewport opens upward, uncapped when it fits above", () => {
    renderSelect({ placement: 'auto' })
    open()
    const list = popup()
    expect(list).toHaveAttribute('data-placement', 'top')
    expect(list.querySelector('.od-first-select-options-inner').style.overflowY).toBe('')
  })

  it("'auto' with room below keeps the default downward list", () => {
    geometry.trigger = { top: 100, bottom: 140 }
    renderSelect({ placement: 'auto' })
    open()
    expect(popup()).toHaveAttribute('data-placement', 'bottom')
  })

  it("'auto' with too little room on both sides picks the larger one and scrolls inside it", () => {
    geometry.viewport = 500
    window.innerHeight = 500
    geometry.trigger = { top: 300, bottom: 340 }
    geometry.list = 600
    geometry.inner = 540
    renderSelect({ placement: 'auto', optionInnerMaxHeight: '50vh' })
    open()
    const list = popup()
    expect(list).toHaveAttribute('data-placement', 'top')
    const inner = list.querySelector('.od-first-select-options-inner')
    // room above = 300 - 8 (gap) - 8 (edge); the search/chrome around the options takes 60px.
    expect(inner.style.maxHeight).toBe('min(50vh, 224px)')
    expect(inner.style.overflowY).toBe('auto')
  })

  it("'top' prefers upward but flips down when the room above is smaller than below and the list does not fit", () => {
    geometry.viewport = 900
    window.innerHeight = 900
    geometry.trigger = { top: 60, bottom: 100 }
    renderSelect({ placement: 'top' })
    open()
    expect(popup()).toHaveAttribute('data-placement', 'bottom')
  })

  it('Escape closes the list and returns focus to the trigger', () => {
    renderSelect({ placement: 'auto' })
    open()
    expect(popup()).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Status 0|Change status/ }))
  })

  it('measures again when the window is resized while open', () => {
    renderSelect({ placement: 'auto' })
    open()
    expect(popup()).toHaveAttribute('data-placement', 'top')
    geometry.trigger = { top: 100, bottom: 140 }
    fireEvent(window, new Event('resize'))
    expect(popup()).toHaveAttribute('data-placement', 'bottom')
  })

  it('repositions an inline fit list when the visual viewport shrinks without a window resize', () => {
    geometry.trigger = { top: 350, bottom: 390 }
    geometry.list = 400
    geometry.inner = 340
    const visualViewport = createVisualViewport()
    vi.stubGlobal('visualViewport', visualViewport)

    renderSelect({
      fitTrigger: true,
      placement: 'auto',
      isShowSearchBar: true,
      searchValue: '',
      handleChangeSearch: vi.fn()
    })
    open()
    expect(popup()).toHaveAttribute('data-placement', 'bottom')
    expect(screen.getByRole('searchbox')).toHaveFocus()

    visualViewport.height = 400
    fireEvent(visualViewport, new Event('resize'))
    flushAnimationFrames()

    expect(popup()).toHaveAttribute('data-placement', 'top')
    expect(popup().querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(274px, var(--odc-fit-max))')
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it('keeps the layout viewport minimum when visualViewport is unavailable', () => {
    geometry.viewport = 160
    geometry.trigger = { top: 120, bottom: 160 }
    geometry.list = 400
    geometry.inner = 340
    window.innerHeight = geometry.viewport
    vi.stubGlobal('visualViewport', undefined)

    renderInlineFitSelect()
    open()

    expect(popup()).toHaveAttribute('data-placement', 'top')
    expect(popup().querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(96px, var(--odc-fit-max))')
  })

  it('keeps the historical 96px options minimum when visualViewport matches the full desktop viewport', () => {
    geometry.viewport = 300
    window.innerHeight = 300
    geometry.trigger = { top: 130, bottom: 170 }
    geometry.list = 400
    geometry.inner = 340
    geometry.row = 44
    vi.stubGlobal('visualViewport', createVisualViewport(300))

    renderInlineFitSelect()
    open()

    expect(popup().querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(96px, var(--odc-fit-max))')
  })

  it('caps fit options to the room below the former minimum so the search remains inside the viewport', () => {
    geometry.trigger = { top: 120, bottom: 160 }
    geometry.list = 400
    geometry.inner = 340
    vi.stubGlobal('visualViewport', createVisualViewport(160))

    renderInlineFitSelect()
    open()

    expect(popup()).toHaveAttribute('data-placement', 'top')
    expect(screen.getByRole('searchbox')).toHaveFocus()
    expect(popup().querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(44px, var(--odc-fit-max))')
  })

  it('shifts a 400px list above a trigger below the visual viewport', () => {
    geometry.trigger = { top: 760, bottom: 800 }
    geometry.list = 400
    geometry.inner = 340
    geometry.row = 44
    vi.stubGlobal('visualViewport', createVisualViewport(400))

    renderInlineFitSelect()
    open()

    const list = popup()
    const panel = list.getBoundingClientRect()
    expect(list).toHaveAttribute('data-viewport-clamped', '')
    expect(list.style.maxHeight).toBe('384px')
    expect(list.querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(324px, var(--odc-fit-max))')
    expect(panel.top).toBeGreaterThanOrEqual(0)
    expect(panel.bottom).toBeLessThanOrEqual(400)
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it('shifts a naturally fitting list below a trigger above the visual viewport', () => {
    geometry.trigger = { top: -800, bottom: -760 }
    geometry.list = 100
    geometry.inner = 40
    geometry.row = 40
    vi.stubGlobal('visualViewport', createVisualViewport(400))

    renderInlineFitSelect()
    open()

    const list = popup()
    const panel = list.getBoundingClientRect()
    expect(list).toHaveAttribute('data-viewport-clamped', '')
    expect(panel.top).toBeGreaterThanOrEqual(0)
    expect(panel.bottom).toBeLessThanOrEqual(400)
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it('keeps an offscreen trigger panel inside a clipped viewport with a nonzero offset', () => {
    geometry.trigger = { top: 760, bottom: 800 }
    geometry.list = 100
    geometry.inner = 40
    geometry.row = 40
    geometry.clippingParent = { top: 90, bottom: 500 }
    vi.stubGlobal('visualViewport', createVisualViewport(280, 120))

    renderInlineFitSelect({ clippingParent: true })
    open()

    const panel = popup().getBoundingClientRect()
    expect(panel.top).toBeGreaterThanOrEqual(120)
    expect(panel.bottom).toBeLessThanOrEqual(400)
  })

  it('uses the measured row minimum for an offscreen trigger in a desktop clipping parent', () => {
    geometry.trigger = { top: 760, bottom: 800 }
    geometry.list = 400
    geometry.inner = 340
    geometry.row = 44
    geometry.clippingParent = { top: 100, bottom: 220 }
    vi.stubGlobal('visualViewport', createVisualViewport(800))

    renderInlineFitSelect({ clippingParent: true })
    open()

    const list = popup()
    const panel = list.getBoundingClientRect()
    expect(list).toHaveAttribute('data-viewport-clamped', '')
    expect(list).not.toHaveAttribute('data-scroll-all')
    expect(list.style.maxHeight).toBe('104px')
    expect(list.querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(44px, var(--odc-fit-max))')
    expect(panel.top).toBeGreaterThanOrEqual(100)
    expect(panel.bottom).toBeLessThanOrEqual(220)
  })

  it('ignores a display:contents shell but keeps the menu above a partially clipped desktop trigger', () => {
    geometry.trigger = { top: 200, bottom: 240 }
    geometry.list = 300
    geometry.inner = 240
    geometry.clippingParent = { top: 0, bottom: 236 }
    vi.stubGlobal('visualViewport', createVisualViewport(799.75))
    render(
      <ThemeProvider theme={createDashboardTheme(theme)}>
        <main style={{ display: 'contents', overflowY: 'hidden' }}>
          <div className='clipping-parent' style={{ overflowY: 'auto' }}>{inlineFitSelect()}</div>
        </main>
      </ThemeProvider>
    )
    open()
    const list = popup()
    expect(list).toHaveAttribute('data-placement', 'top')
    expect(list.getBoundingClientRect().bottom).toBeLessThan(geometry.trigger.top)
    expect(list.querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(124px, var(--odc-fit-max))')
  })

  it('keeps search visible above a partially clipped desktop trigger when the options have less than 96px', () => {
    geometry.trigger = { top: 120, bottom: 160 }
    geometry.list = 300
    geometry.inner = 240
    geometry.row = 32
    geometry.clippingParent = { top: 0, bottom: 150 }
    renderInlineFitSelect({ clippingParent: true })
    open()
    const list = popup()
    expect(list).toHaveAttribute('data-placement', 'top')
    expect(list.querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(44px, var(--odc-fit-max))')
    expect(list.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    expect(list.getBoundingClientRect().bottom).toBeLessThan(geometry.trigger.top)
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it('closes if the desktop panel fits inside the sheet but search and a row fit on neither side', () => {
    geometry.trigger = { top: 50, bottom: 90 }
    geometry.list = 300
    geometry.inner = 240
    geometry.clippingParent = { top: 0, bottom: 140 }
    renderInlineFitSelect({ clippingParent: true })
    open()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('button', { name: /Status 0|Change status/ })).toHaveFocus()
  })

  it('repositions when the enclosing sheet shrinks independently of the viewport', () => {
    let onResize
    vi.stubGlobal('ResizeObserver', class {
      constructor (callback) { onResize = callback }
      observe () {}
      unobserve () {}
      disconnect () {}
    })
    geometry.trigger = { top: 250, bottom: 290 }
    geometry.list = 400
    geometry.inner = 340
    geometry.clippingParent = { top: 0, bottom: 800 }
    renderInlineFitSelect({ clippingParent: true })
    open()
    const list = popup()
    expect(list).toHaveAttribute('data-placement', 'bottom')
    const sheet = list.closest('.clipping-parent')
    geometry.clippingParent.bottom = 300
    Object.defineProperty(sheet, 'clientHeight', { configurable: true, value: 300 })
    act(() => onResize([{ target: sheet }]))
    flushAnimationFrames()
    expect(list).toHaveAttribute('data-placement', 'top')
  })

  it.each(['touch', 'touch-compatibility-click', 'touch-reported-as-mouse', 'touch-zero-detail'])('opens the list for browsing after a %s tap and lets the user focus search', kind => {
    const onChange = vi.fn()
    renderInlineFitSelect({ onChange })
    const trigger = screen.getByRole('button', { name: /Status 0|Change status/ })
    const tap = new MouseEvent('click', { bubbles: true, detail: kind === 'touch-zero-detail' ? 0 : 1 })
    if (kind === 'touch') Object.defineProperty(tap, 'pointerType', { value: 'touch' })
    else fireEvent.touchStart(trigger)
    if (kind === 'touch-reported-as-mouse') Object.defineProperty(tap, 'pointerType', { value: 'mouse' })
    fireEvent(trigger, tap)

    const search = screen.getByRole('searchbox')
    expect(screen.getByRole('option', { name: 'Status 1' })).toBeVisible()
    expect(search).not.toHaveFocus()
    act(() => search.focus())
    expect(search).toHaveFocus()
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('option', { name: 'Status 1' }))
    expect(onChange).toHaveBeenCalledWith(1)
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it.each([
    [172, 216, 'top', false],
    [86, 130, 'bottom', true],
    [4, 48, 'bottom', false]
  ])('keeps a phone tap open for browsing with the trigger at %i–%i', (top, bottom, side, clamped) => {
    geometry.clippingParent = { top: 0, bottom: 220 }
    geometry.trigger = { top, bottom }
    geometry.list = 400
    geometry.inner = 340
    const previousMatchMedia = window.matchMedia?.bind(window)
    vi.stubGlobal('matchMedia', query => query === '(pointer: coarse)' ? { matches: true } : previousMatchMedia?.(query))
    renderInlineFitSelect({ clippingParent: true })
    fireEvent.click(screen.getByRole('button', { name: /Status 0|Change status/ }))
    fireEvent.scroll(document.querySelector('.clipping-parent'))
    flushAnimationFrames()

    expect(popup()).toHaveAttribute('data-placement', side)
    expect(popup().hasAttribute('data-viewport-clamped')).toBe(clamped)
    expect(popup().getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    expect(popup().getBoundingClientRect().bottom).toBeLessThanOrEqual(220)
    expect(screen.getByRole('searchbox')).not.toHaveFocus()
  })

  it('focuses search after a trackpad click following a cancelled touch', () => {
    vi.stubGlobal('matchMedia', query => ({ matches: query === '(pointer: coarse)', addEventListener () {}, removeEventListener () {} }))
    renderInlineFitSelect()
    const trigger = screen.getByRole('button', { name: /Status 0|Change status/ })
    fireEvent.touchStart(trigger)
    fireEvent.touchCancel(trigger)
    const pointerDown = new Event('pointerdown', { bubbles: true })
    Object.defineProperty(pointerDown, 'pointerType', { value: 'mouse' })
    fireEvent(trigger, pointerDown)
    fireEvent.click(trigger, { detail: 1 })
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it.each([800, 720])('moves an open search to the usable side when pagination appears at viewport height %i', height => {
    geometry.trigger = { top: 550, bottom: 590 }
    geometry.list = 92
    geometry.inner = 44
    vi.stubGlobal('visualViewport', createVisualViewport(height))
    const handleChangeSearch = vi.fn()
    const shared = { handleChangeSearch, handleChangePage: vi.fn() }
    const view = renderInlineFitSelect({ ...shared, searchValue: 'north', options: options.slice(0, 1) })
    open()
    expect(popup()).toHaveAttribute('data-placement', 'bottom')
    const search = screen.getByRole('searchbox')
    expect(search).toHaveFocus()

    geometry.list = 360
    geometry.inner = 200
    view.rerender(
      <ThemeProvider theme={createDashboardTheme(theme)}>
        {inlineFitSelect({ ...shared, searchValue: 'no', pagination: { currentPage: 1, pageSize: 30, totalPages: 2 } })}
      </ThemeProvider>
    )
    expect(popup()).toHaveAttribute('data-placement', 'top')
    expect(search).toHaveFocus()
    expect(search).toHaveValue('no')
    expect(handleChangeSearch).not.toHaveBeenCalledWith('')
  })

  it('keeps the opening side when filtering and restoring matching options', () => {
    geometry.trigger = { top: 550, bottom: 590 }
    const view = renderInlineFitSelect()
    open()
    expect(popup()).toHaveAttribute('data-placement', 'top')

    geometry.list = 120
    geometry.inner = 60
    view.rerender(<ThemeProvider theme={createDashboardTheme(theme)}>{inlineFitSelect({ options: options.slice(0, 2), searchValue: 'jo' })}</ThemeProvider>)
    expect(popup()).toHaveAttribute('data-placement', 'top')
    expect(screen.getByRole('searchbox')).toHaveFocus()

    geometry.list = 500
    geometry.inner = 440
    view.rerender(<ThemeProvider theme={createDashboardTheme(theme)}>{inlineFitSelect()}</ThemeProvider>)
    expect(popup()).toHaveAttribute('data-placement', 'top')
  })

  it('ignores scrolling inside the list and repositions after the enclosing sheet scrolls', () => {
    geometry.trigger = { top: 50, bottom: 90 }
    geometry.clippingParent = { top: 0, bottom: 600 }
    renderInlineFitSelect({ clippingParent: true })
    open()
    const list = popup()
    expect(list).toHaveAttribute('data-placement', 'bottom')
    const frames = requestAnimationFrameMock.mock.calls.length
    fireEvent.scroll(list.querySelector('.od-first-select-options-inner'))
    expect(requestAnimationFrameMock).toHaveBeenCalledTimes(frames)
    geometry.trigger = { top: 550, bottom: 590 }
    fireEvent.scroll(list.closest('.clipping-parent'))
    flushAnimationFrames()
    expect(list).toHaveAttribute('data-placement', 'top')
  })

  it('keeps scroll position without remeasuring equivalent option and pagination objects', () => {
    const pagination = { currentPage: 1, totalPages: 3, totalItems: 90, pageSize: 30 }
    const view = renderInlineFitSelect({ pagination })
    open()
    const list = popup()
    const inner = list.querySelector('.od-first-select-options-inner')
    inner.scrollTop = 24
    const measure = vi.spyOn(list, 'getBoundingClientRect')
    view.rerender(
      <ThemeProvider theme={createDashboardTheme(theme)}>
        {inlineFitSelect({ options: options.map(option => ({ ...option })), pagination: { ...pagination } })}
      </ThemeProvider>
    )
    flushAnimationFrames()
    expect(measure).not.toHaveBeenCalled()
    expect(inner.scrollTop).toBe(24)
  })

  it('uses a nonzero visual offset even when visual and layout viewport heights match', () => {
    geometry.viewport = 400
    window.innerHeight = 400
    geometry.trigger = { top: 330, bottom: 370 }
    geometry.list = 400
    geometry.inner = 340
    vi.stubGlobal('visualViewport', createVisualViewport(400, 50))

    renderInlineFitSelect()
    open()

    expect(popup()).toHaveAttribute('data-placement', 'top')
    expect(popup().querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(204px, var(--odc-fit-max))')
  })

  it('remeasures when inline-fit options change while the list is open', () => {
    geometry.viewport = 400
    window.innerHeight = 800
    geometry.trigger = { top: 100, bottom: 140 }
    geometry.list = 100
    geometry.inner = 40
    geometry.row = 40
    vi.stubGlobal('visualViewport', createVisualViewport(400))

    const view = renderInlineFitSelect({ options: options.slice(0, 1) })
    open()
    expect(popup().querySelector('.od-first-select-options-inner').style.maxHeight).toBe('')

    geometry.list = 400
    geometry.inner = 340
    view.rerender(<ThemeProvider theme={createDashboardTheme(theme)}>{inlineFitSelect()}</ThemeProvider>)

    const list = popup()
    const panel = list.getBoundingClientRect()
    expect(list.querySelector('.od-first-select-options-inner').style.maxHeight).not.toBe('')
    expect(panel.top).toBeGreaterThanOrEqual(0)
    expect(panel.bottom).toBeLessThanOrEqual(400)
  })

  it('remeasures when search and loading content change while the list is open', () => {
    geometry.viewport = 400
    window.innerHeight = 800
    geometry.trigger = { top: 200, bottom: 240 }
    geometry.list = 180
    geometry.inner = 180
    geometry.row = 40
    vi.stubGlobal('visualViewport', createVisualViewport(400))

    const view = renderInlineFitSelect({ isShowSearchBar: false, options: options.slice(0, 1) })
    open()
    expect(popup().querySelector('.od-first-select-options-inner').style.maxHeight).toBe('')

    geometry.list = 240
    geometry.inner = 180
    view.rerender(<ThemeProvider theme={createDashboardTheme(theme)}>{inlineFitSelect({ isShowSearchBar: true, isLoading: true })}</ThemeProvider>)

    const list = popup()
    const panel = list.getBoundingClientRect()
    expect(list.querySelector('.od-first-select-options-inner').style.maxHeight).not.toBe('')
    expect(list.querySelector('[role="listbox"]')).toHaveAttribute('aria-busy', 'true')
    expect(panel.top).toBeGreaterThanOrEqual(0)
    expect(panel.bottom).toBeLessThanOrEqual(400)
  })

  it('shifts the inline panel into the full clipped visual viewport when neither side fits a usable row', () => {
    geometry.trigger = { top: 210, bottom: 250 }
    geometry.list = 400
    geometry.inner = 340
    geometry.row = 44
    geometry.clippingParent = { top: 90, bottom: 360 }
    const visualViewport = createVisualViewport(280, 120)
    vi.stubGlobal('visualViewport', visualViewport)

    renderInlineFitSelect({ clippingParent: true })
    open()

    const list = popup()
    const inner = list.querySelector('.od-first-select-options-inner')
    expect(list).toHaveAttribute('data-placement', 'bottom')
    expect(list).toHaveAttribute('data-viewport-clamped', '')
    expect(list.style.maxHeight).toBe('224px')
    expect(list.style.transform).toBe('translateY(-130px)')
    expect(inner.style.maxHeight).toBe('min(164px, var(--odc-fit-max))')
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it.each([1, 16, 96])('closes and clears the search when %i visible pixels cannot fit search and one row', height => {
    geometry.trigger = { top: 56, bottom: 96 }
    geometry.list = 400
    geometry.inner = 340
    geometry.row = 44
    const viewport = createVisualViewport(500)
    const handleChangeSearch = vi.fn()
    vi.stubGlobal('visualViewport', viewport)
    renderInlineFitSelect({ searchValue: 'jo', handleChangeSearch })
    open()
    expect(screen.getByRole('searchbox')).toHaveFocus()

    viewport.height = height
    fireEvent(viewport, new Event('resize'))
    flushAnimationFrames()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('button', { name: /Status 0|Change status/ })).toHaveFocus()
    expect(handleChangeSearch).toHaveBeenCalledWith('')
  })

  it('closes and returns focus when the clipping rectangle has zero height', () => {
    geometry.trigger = { top: 120, bottom: 160 }
    geometry.list = 400
    geometry.inner = 340
    geometry.row = 44
    geometry.clippingParent = { top: 120, bottom: 120 }
    vi.stubGlobal('visualViewport', createVisualViewport(280, 120))

    const onChange = vi.fn()
    renderInlineFitSelect({ clippingParent: true, onChange })
    const trigger = screen.getByRole('button', { name: /Status 0|Change status/ })
    const focus = vi.spyOn(trigger, 'focus')
    open()

    expect(screen.queryByRole('listbox')).toBeNull()
    expect(trigger).toHaveFocus()
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('closes and can reopen when the clipping intersection becomes empty while open', () => {
    geometry.trigger = { top: 210, bottom: 250 }
    geometry.list = 400
    geometry.inner = 340
    geometry.clippingParent = { top: 90, bottom: 360 }
    const visualViewport = createVisualViewport(280, 120)
    const onChange = vi.fn()
    vi.stubGlobal('visualViewport', visualViewport)

    renderInlineFitSelect({ clippingParent: true, onChange })
    const trigger = screen.getByRole('button', { name: /Status 0|Change status/ })
    const focus = vi.spyOn(trigger, 'focus')
    open()
    expect(screen.getByRole('searchbox')).toHaveFocus()

    geometry.clippingParent = { top: 600, bottom: 700 }
    fireEvent(visualViewport, new Event('scroll'))
    flushAnimationFrames()

    expect(screen.queryByRole('listbox')).toBeNull()
    expect(trigger).toHaveFocus()
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(onChange).not.toHaveBeenCalled()

    geometry.clippingParent = { top: 90, bottom: 360 }
    open()
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it('closes without negative height when clipping bounds are inverted', () => {
    geometry.trigger = { top: 650, bottom: 690 }
    geometry.list = 400
    geometry.inner = 340
    geometry.clippingParent = { top: 600, bottom: 700 }
    vi.stubGlobal('visualViewport', createVisualViewport(400))

    renderInlineFitSelect({ clippingParent: true })
    open()

    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('button', { name: /Status 0|Change status/ })).toHaveFocus()
  })

  it('recovers from large to small to large visual viewports without stale caps', () => {
    geometry.trigger = { top: 56, bottom: 96 }
    geometry.list = 400
    geometry.inner = 340
    geometry.row = 44
    const visualViewport = createVisualViewport(800)
    vi.stubGlobal('visualViewport', visualViewport)

    renderInlineFitSelect()
    open()
    expect(popup()).not.toHaveAttribute('data-scroll-all')

    visualViewport.height = 96
    fireEvent(visualViewport, new Event('resize'))
    flushAnimationFrames()
    expect(screen.queryByRole('listbox')).toBeNull()

    visualViewport.height = 800
    visualViewport.offsetTop = 0
    open()

    const list = popup()
    expect(list).toHaveAttribute('data-placement', 'bottom')
    expect(list).not.toHaveAttribute('data-viewport-clamped')
    expect(list).not.toHaveAttribute('data-scroll-all')
    expect(list.style.maxHeight).toBe('')
    expect(list.style.overflowY).toBe('')
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it('coalesces viewport events and preserves search focus and inner scroll in an unchanged capped mode', () => {
    geometry.trigger = { top: 120, bottom: 160 }
    geometry.list = 400
    geometry.inner = 340
    geometry.row = 44
    const visualViewport = createVisualViewport(300)
    vi.stubGlobal('visualViewport', visualViewport)

    renderInlineFitSelect()
    open()
    flushAnimationFrames()
    const list = popup()
    const search = screen.getByRole('searchbox')
    const inner = list.querySelector('.od-first-select-options-inner')
    act(() => search.focus())
    inner.scrollTop = 20
    const cappedHeight = inner.style.maxHeight
    const placement = list.dataset.placement
    expect(cappedHeight).not.toBe('')
    expect(list).not.toHaveAttribute('data-scroll-all')
    const measure = vi.spyOn(list, 'getBoundingClientRect')
    const callsBeforeEvents = measure.mock.calls.length
    const framesBeforeEvents = requestAnimationFrameMock.mock.calls.length

    fireEvent(visualViewport, new Event('resize'))
    fireEvent(visualViewport, new Event('scroll'))

    expect(requestAnimationFrameMock).toHaveBeenCalledTimes(framesBeforeEvents + 1)
    expect(measure).toHaveBeenCalledTimes(callsBeforeEvents)
    flushAnimationFrames()

    expect(measure.mock.calls.length).toBeGreaterThan(callsBeforeEvents)
    expect(list.dataset.placement).toBe(placement)
    expect(inner.style.maxHeight).toBe(cappedHeight)
    expect(list).not.toHaveAttribute('data-scroll-all')
    expect(inner.scrollTop).toBe(20)
    expect(search).toHaveFocus()
  })

  it('cancels a queued viewport measurement when the inline list closes', () => {
    vi.stubGlobal('visualViewport', createVisualViewport())
    renderInlineFitSelect()
    open()

    const framesBeforeEvent = requestAnimationFrameMock.mock.calls.length
    fireEvent(window, new Event('resize'))
    expect(requestAnimationFrameMock).toHaveBeenCalledTimes(framesBeforeEvent + 1)
    const frameId = requestAnimationFrameMock.mock.results.at(-1).value

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(cancelAnimationFrameMock).toHaveBeenCalledWith(frameId)
    flushAnimationFrames()
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('cancels a queued viewport measurement when the inline list unmounts', () => {
    vi.stubGlobal('visualViewport', createVisualViewport())
    const { unmount } = renderSelect({
      fitTrigger: true,
      placement: 'auto',
      isShowSearchBar: true,
      searchValue: '',
      handleChangeSearch: vi.fn()
    })
    open()

    const framesBeforeEvent = requestAnimationFrameMock.mock.calls.length
    fireEvent(window, new Event('resize'))
    expect(requestAnimationFrameMock).toHaveBeenCalledTimes(framesBeforeEvent + 1)
    const frameId = requestAnimationFrameMock.mock.results.at(-1).value

    unmount()

    expect(cancelAnimationFrameMock).toHaveBeenCalledWith(frameId)
    flushAnimationFrames()
  })

  it('repositions an inline fit list after the visual viewport scrolls to a nonzero offsetTop', () => {
    geometry.trigger = { top: 350, bottom: 390 }
    geometry.list = 400
    geometry.inner = 340
    const visualViewport = createVisualViewport(600)
    vi.stubGlobal('visualViewport', visualViewport)

    renderSelect({
      fitTrigger: true,
      placement: 'auto',
      isShowSearchBar: true,
      searchValue: '',
      handleChangeSearch: vi.fn()
    })
    open()
    expect(popup()).toHaveAttribute('data-placement', 'top')
    expect(popup().querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(274px, var(--odc-fit-max))')

    visualViewport.offsetTop = 200
    fireEvent(visualViewport, new Event('scroll'))
    flushAnimationFrames()

    expect(popup()).toHaveAttribute('data-placement', 'bottom')
    expect(popup().querySelector('.od-first-select-options-inner').style.maxHeight).toBe('min(334px, var(--odc-fit-max))')
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it('removes visual viewport listeners when the inline fit list closes', () => {
    const visualViewport = createVisualViewport()
    const addListener = vi.spyOn(visualViewport, 'addEventListener')
    const removeListener = vi.spyOn(visualViewport, 'removeEventListener')
    vi.stubGlobal('visualViewport', visualViewport)

    renderSelect({
      fitTrigger: true,
      placement: 'auto',
      isShowSearchBar: true,
      searchValue: '',
      handleChangeSearch: vi.fn()
    })
    open()
    const resizeListener = addListener.mock.calls.find(([type]) => type === 'resize')?.[1]
    const scrollListener = addListener.mock.calls.find(([type]) => type === 'scroll')?.[1]
    expect(resizeListener).toBeTypeOf('function')
    expect(scrollListener).toBeTypeOf('function')

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(removeListener).toHaveBeenCalledWith('resize', resizeListener)
    expect(removeListener).toHaveBeenCalledWith('scroll', scrollListener)
  })

  it('removes visual viewport listeners when the inline fit list unmounts while open', () => {
    const visualViewport = createVisualViewport()
    const addListener = vi.spyOn(visualViewport, 'addEventListener')
    const removeListener = vi.spyOn(visualViewport, 'removeEventListener')
    vi.stubGlobal('visualViewport', visualViewport)

    const { unmount } = renderSelect({
      fitTrigger: true,
      placement: 'auto',
      isShowSearchBar: true,
      searchValue: '',
      handleChangeSearch: vi.fn()
    })
    open()
    const resizeListener = addListener.mock.calls.find(([type]) => type === 'resize')?.[1]
    const scrollListener = addListener.mock.calls.find(([type]) => type === 'scroll')?.[1]
    expect(resizeListener).toBeTypeOf('function')
    expect(scrollListener).toBeTypeOf('function')

    unmount()

    expect(removeListener).toHaveBeenCalledWith('resize', resizeListener)
    expect(removeListener).toHaveBeenCalledWith('scroll', scrollListener)
  })
})
