import { createContext, useContext } from 'react'

/**
 * Opt-in surface of the legacy pickers (MultiSelect, FirstSelect) for the orders filters sheet.
 * A screen wraps its pickers in `SelectSurfaceContext.Provider` (or passes the same keys as props):
 *   placement   'auto' | 'top'  flip the list up when there is no room below, scroll inside the room left
 *   fitTrigger  boolean         list aligned to the trigger's start with the trigger's width, brand rows
 *                               (32px, 44px with a coarse pointer), no pager inside the list
 * Without either, a picker is laid out exactly as before.
 */
export const SelectSurfaceContext = createContext({})

export const useSelectSurface = ({ placement, fitTrigger } = {}) => {
  const surface = useContext(SelectSurfaceContext)
  return {
    placement: placement ?? surface.placement,
    fitTrigger: fitTrigger ?? surface.fitTrigger
  }
}

// Gap = the margin of the upward list (--od-space-2), edge = breathing room kept to the boundary,
// floor = the smallest scrolling area worth showing.
export const PLACEMENT_GAP = 8
export const PLACEMENT_EDGE = 8
export const PLACEMENT_MIN_HEIGHT = 96
export const PLACEMENT_MODES = ['auto', 'top']

const CLIPS = /auto|scroll|hidden|clip|overlay/
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(value, maximum))

const getVisualViewport = () => {
  const viewport = window.visualViewport
  return Number.isFinite(viewport?.height) && viewport.height > 0 ? viewport : null
}

const getViewportBounds = (useVisualViewport) => {
  const viewport = useVisualViewport ? getVisualViewport() : null
  if (viewport) {
    const top = viewport.offsetTop || 0
    return { top, bottom: top + viewport.height }
  }
  return { top: 0, bottom: document.documentElement.clientHeight || window.innerHeight }
}

export function * clippingAncestors (element) {
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    const style = window.getComputedStyle(node)
    if (style.display !== 'contents' && CLIPS.test(style.overflowY)) yield node
  }
}

/**
 * Vertical bounds a list has to stay inside: the viewport, narrowed by every ancestor that clips or
 * scrolls its content (the body of a sheet, which ends above its footer).
 */
export const getClippingBounds = (element, useVisualViewport = false) => {
  const { top: viewportTop, bottom: viewportBottom } = getViewportBounds(useVisualViewport)
  let top = viewportTop
  let bottom = viewportBottom
  for (const node of clippingAncestors(element)) {
    const rect = node.getBoundingClientRect()
    top = Math.max(top, rect.top)
    bottom = Math.min(bottom, rect.bottom)
  }
  return { top, bottom }
}

const chooseSide = ({ room, mode, natural, minimumHeight, lockedSide }) => {
  const preferred = lockedSide || (mode === 'top' ? 'top' : 'bottom')
  const other = preferred === 'top' ? 'bottom' : 'top'
  if (lockedSide) {
    return room[preferred] < minimumHeight && room[other] >= minimumHeight ? other : preferred
  }
  return natural <= room[preferred] || room[preferred] >= room[other] ? preferred : other
}

const chooseVisualViewportFloating = ({ triggerRect, bounds, natural, chrome, mode, minimumOptionHeight, lockedSide }) => {
  const boundsHeight = bounds.bottom - bounds.top
  const triggerOutsideBounds = triggerRect.top < bounds.top || triggerRect.bottom > bounds.bottom
  const visibleTriggerTop = clamp(triggerRect.top, bounds.top, bounds.bottom)
  const visibleTriggerBottom = clamp(triggerRect.bottom, bounds.top, bounds.bottom)
  const room = {
    bottom: bounds.bottom - visibleTriggerBottom - PLACEMENT_GAP - PLACEMENT_EDGE,
    top: visibleTriggerTop - bounds.top - PLACEMENT_GAP - PLACEMENT_EDGE
  }
  const minimumHeight = Math.min(natural, chrome + minimumOptionHeight)
  const side = chooseSide({ room, mode, natural, minimumHeight, lockedSide })
  const fitsNaturally = natural <= room[side]
  if (fitsNaturally && !triggerOutsideBounds) return { side, maxHeight: null }

  const usableOptionHeight = Math.max(0, Math.ceil(minimumOptionHeight || 0))
  const chromeHeight = Math.max(0, chrome)
  const sideFitsUsableRow = Math.floor(room[side] - chromeHeight) >= usableOptionHeight
  const edge = PLACEMENT_EDGE
  const panelSpace = Math.floor(boundsHeight - 2 * edge)

  if (sideFitsUsableRow && !triggerOutsideBounds) {
    return { side, maxHeight: Math.max(0, Math.floor(room[side] - chromeHeight)) }
  }

  const panelMaxHeight = Math.min(Math.max(0, Math.floor(natural)), panelSpace)
  const maxHeight = Math.max(0, Math.floor(panelMaxHeight - chromeHeight))
  const anchoredTop = side === 'top'
    ? triggerRect.top - PLACEMENT_GAP - panelMaxHeight
    : triggerRect.bottom + PLACEMENT_GAP
  const minTop = bounds.top + edge
  const maxTop = Math.max(minTop, bounds.bottom - edge - panelMaxHeight)
  const panelTop = Math.max(minTop, Math.min(anchoredTop, maxTop))

  return {
    side,
    maxHeight,
    panelMaxHeight,
    shiftY: panelTop - anchoredTop,
    clamped: true
  }
}

/**
 * Pick the side of the trigger with room and, when the list is taller than that room, how tall its
 * options may be (they scroll inside it). `natural` is the list height uncapped, `chrome` what the
 * list has besides its options (the search box). With `fit` the room is measured against the clipping
 * ancestors too, not only the viewport.
 */
export const chooseFloating = ({ trigger, natural, chrome, mode, fit, useVisualViewport = false, minimumOptionHeight = 0, lockedSide = null, touchBrowse = false }) => {
  const triggerRect = trigger.getBoundingClientRect()
  const visualViewport = useVisualViewport ? getVisualViewport() : null
  const layoutHeight = window.innerHeight || document.documentElement.clientHeight
  const clientHeight = document.documentElement.clientHeight || layoutHeight
  const constrainedVisualViewport = visualViewport && (
    clientHeight - visualViewport.height > 1 || Math.abs(visualViewport.offsetTop || 0) > 1
  )
  const bounds = fit
    ? getClippingBounds(trigger, !!constrainedVisualViewport)
    : { top: 0, bottom: layoutHeight }
  if (fit && useVisualViewport) {
    const panelSpace = Math.floor(bounds.bottom - bounds.top - 2 * PLACEMENT_EDGE)
    if (panelSpace <= 0 || panelSpace < chrome + minimumOptionHeight) {
      return { side: null, maxHeight: null, unavailable: true }
    }
    const fullyOutside = triggerRect.bottom <= bounds.top || triggerRect.top >= bounds.bottom
    if (constrainedVisualViewport || fullyOutside) {
      return chooseVisualViewportFloating({ triggerRect, bounds, natural, chrome, mode, minimumOptionHeight, lockedSide })
    }
  }
  const room = {
    bottom: bounds.bottom - triggerRect.bottom - PLACEMENT_GAP - PLACEMENT_EDGE,
    top: triggerRect.top - bounds.top - PLACEMENT_GAP - PLACEMENT_EDGE
  }
  const minimumHeight = Math.min(natural, chrome + minimumOptionHeight)
  const side = chooseSide({ room, mode, natural, minimumHeight, lockedSide })
  if (fit && useVisualViewport && room[side] < minimumHeight) {
    if (touchBrowse) {
      return chooseVisualViewportFloating({ triggerRect, bounds, natural, chrome, mode, minimumOptionHeight, lockedSide })
    }
    return { side: null, maxHeight: null, unavailable: true }
  }
  if (natural <= room[side]) return { side, maxHeight: null }
  const partiallyClipped = triggerRect.top < bounds.top || triggerRect.bottom > bounds.bottom
  const minimum = fit && useVisualViewport && (partiallyClipped || touchBrowse) ? 0 : PLACEMENT_MIN_HEIGHT
  return { side, maxHeight: Math.max(Math.floor(room[side] - chrome), minimum) }
}
