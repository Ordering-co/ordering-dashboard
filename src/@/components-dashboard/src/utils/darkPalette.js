// shortcut: copia de website-marketplace-theming src/utils/darkPalette.mjs @ a7afda4b; mover al motor ordering-theme-engine cuando se comparta
// Only what the theme editor's palette samples need (`darkColors` and its helpers), copied as is.
// utils/__tests__/darkPalette.test.js holds the web's answers, to catch the copy drifting.
import { contrast, isLight, legible, mix, onColor, rgbOf, shade } from '@orderingco/ordering-theme-engine/colors'

export const BASES = ['background', 'surface', 'surface_alt', 'text', 'text_muted', 'text_disabled', 'border', 'border_strong',
  'primary', 'on_primary', 'secondary', 'on_secondary', 'overlay', 'on_overlay', 'inverse_surface', 'on_inverse',
  'success', 'on_success', 'warning', 'on_warning', 'danger', 'on_danger', 'info', 'on_info', 'disabled', 'rating', 'favorite']
const ACCENTS = ['primary', 'secondary', 'success', 'warning', 'danger', 'info', 'rating', 'favorite']
const WITH_ON = ['primary', 'secondary', 'success', 'warning', 'danger', 'info'] // rating and favorite have no on_*

const hex = (...channels) => '#' + channels.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase()

// OKLCH (Björn Ottosson). fromOklch clips to sRGB by lowering the chroma, with L and hue fixed.
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const gam = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

export function toOklch (color) {
  const { r, g, b } = rgbOf(color)
  const [R, G, B] = [r, g, b].map((v) => lin(v / 255))
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(a, bb), ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360]
}

const oklchLinear = (L, C, h) => {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}

export function fromOklch (L, C, h) {
  const inGamut = (chroma) => oklchLinear(L, chroma, h).every((v) => v >= -1e-4 && v <= 1 + 1e-4)
  let chroma = C
  if (!inGamut(C)) {
    let low = 0
    let high = C
    for (let i = 0; i < 30; i++) {
      const mid = (low + high) / 2
      if (inGamut(mid)) low = mid
      else high = mid
    }
    chroma = low
  }
  return hex(...oklchLinear(L, chroma, h).map((v) => 255 * gam(Math.max(0, Math.min(1, v)))))
}

// Lightness of each neutral in dark; their hue stays and their chroma is capped.
const NEUTRAL_LIGHTNESS = { background: 0.17, surface: 0.21, surface_alt: 0.25, border: 0.32, disabled: 0.38, border_strong: 0.58, text_disabled: 0.52, text_muted: 0.78, text: 0.95 }

/** The dark bases of a light theme's colors (the 27 of BASES). */
export function deriveDarkBases (light) {
  const dark = {}
  for (const [key, lightness] of Object.entries(NEUTRAL_LIGHTNESS)) {
    const [, chroma, hue] = toOklch(light[key])
    dark[key] = fromOklch(lightness, Math.min(chroma, 0.02), hue)
  }
  dark.inverse_surface = dark.text
  dark.on_inverse = dark.background
  for (const key of ACCENTS) {
    const [l, chroma, hue] = toOklch(light[key])
    let accent = fromOklch(Math.max(0.68, Math.min(0.82, l)), chroma, hue)
    accent = legible(accent, dark.surface, 3.0) ?? accent
    // pure black or white always reaches 4.5:1 on a color, so the fill needs no second pass
    if (WITH_ON.includes(key)) dark[`on_${key}`] = onColor(accent)
    dark[key] = accent
  }
  dark.overlay = 'rgba(0,0,0,0.6)'
  dark.on_overlay = '#FFFFFF'
  return Object.fromEntries(BASES.map((key) => [key, dark[key]]))
}

/**
 * The value of an expression of the dark map over a palette: a token name, or
 * `['shade', e, amount]`, `['mix', e, over, amount]`,
 * `['legible', e, over, ratio, step]` (the schema's derive and matrix rules).
 */
export function evaluate (expression, palette) {
  if (!Array.isArray(expression)) return palette[expression] ?? null
  const [op, from, ...rest] = expression
  const color = evaluate(from, palette)
  if (op === 'shade') return shade(color, rest[0])
  if (op === 'mix') return mix(color, evaluate(rest[0], palette), rest[1])
  if (op === 'legible') return legible(color, evaluate(rest[0], palette), rest[1], rest[2])
  return color
}

/** A schema derive rule (`{ op, from: '{color.x}', … }`) as an expression. */
export function ruleExpression ({ op, from, over, amount, contrast: ratio = 4.5, step = 0.01 }) {
  const name = (value) => value.slice('{color.'.length, -1)
  if (op === 'shade') return ['shade', name(from), amount]
  if (op === 'mix') return ['mix', name(from), name(over), amount]
  if (op === 'legible') return ['legible', name(from), name(over), ratio, step]
  return name(from)
}

/**
 * Every color of the dark mode from the light ones (resolved, the whole
 * `tokens.color`): the derived bases, the theme's `modes.dark.color` over
 * them, and the derived colors (pressed, subtle, text) by the schema's
 * `rules` over that palette. A theme that is already dark is its own dark.
 */
export function darkColors (light, override, rules) {
  const own = override ?? {}
  const identity = isLight(light.background) === false
  const dark = { ...light, ...(identity ? null : deriveDarkBases(light)), ...own }
  // a fill the override moves without its text keeps that text only while it reads on it
  for (const [fill, on] of [...WITH_ON.map((key) => [key, `on_${key}`]), ['inverse_surface', 'on_inverse']]) {
    if (fill in own && !(on in own) && contrast(dark[on], dark[fill]) < 4.5) dark[on] = onColor(dark[fill]) ?? dark[on]
  }
  const pending = new Set(Object.keys(rules).filter((key) => !(key in own)))
  const inputs = (expression) => Array.isArray(expression)
    ? [...inputs(expression[1]), ...(expression[0] === 'mix' || expression[0] === 'legible' ? inputs(expression[2]) : [])]
    : [expression]
  while (pending.size) {
    const ready = [...pending].filter((key) => inputs(ruleExpression(rules[key])).every((input) => !pending.has(input)))
    // (a cycle, which the engine refuses, would stop here instead of looping)
    if (!ready.length) break
    for (const key of ready) {
      const expression = ruleExpression(rules[key])
      // in a dark theme what the override does not move keeps the theme's own value
      if (!identity || inputs(expression).some((input) => dark[input] !== light[input])) {
        dark[key] = evaluate(expression, dark) ?? dark[key]
      }
      pending.delete(key)
    }
  }
  return dark
}
