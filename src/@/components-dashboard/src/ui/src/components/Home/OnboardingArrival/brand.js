const HEX = /^#[0-9a-f]{6}$/i

const channel = (value) => {
  const c = value / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

/**
 * The brand color of the demo storefront (`session.branding.color`, `#RRGGBB` or null) and the text that reads on it.
 * Only a six digit hex is accepted: the value reaches a CSS custom property, so anything else is dropped and the
 * mock falls back to the action token. `on` is `light` (white text) or `dark`, whichever has the better contrast.
 */
export const readBrand = (value) => {
  if (typeof value !== 'string' || !HEX.test(value.trim())) return null
  const color = value.trim()
  const l = luminance(color)
  return { color, on: 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? 'light' : 'dark' }
}
