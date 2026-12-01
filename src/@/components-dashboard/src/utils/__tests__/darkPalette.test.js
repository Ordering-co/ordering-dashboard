import { describe, expect, it } from 'vitest'
import { contrast, isLight } from '@orderingco/ordering-theme-engine/colors'
import { darkColors } from '../darkPalette'
// What the web module answers at website-marketplace-theming a7afda4b (`source`, `golden`): a difference
// here means the copy drifted. The cases are the web's (src/utils/__tests__/darkPalette.test.js, darkColors).
import fixture from './darkPaletteFixture.json'

const { light, grill, cafe, derive, golden } = fixture

describe('darkColors: the tonal OKLCH palette', () => {
  const dark = darkColors(light, undefined, derive)

  it('turns a light theme dark and answers as the web does', () => {
    expect(isLight(dark.background)).toBe(false)
    expect(dark).toEqual(golden.light)
    expect(darkColors(cafe, undefined, derive)).toEqual(golden.cafe)
    expect(darkColors(cafe, { surface: '#101828', primary: '#FFAA00' }, derive)).toEqual(golden.cafeOverride)
  })

  it('keeps a theme that is already dark as it is', () => {
    expect(darkColors(grill, {}, derive)).toEqual(grill)
  })

  it('puts a color of modes.dark.color in place of the derived one, and derives from it', () => {
    const own = darkColors(light, { primary: '#FFAA00', text: '#EEEEEE' }, derive)
    expect(own.primary).toBe('#FFAA00')
    expect(own.text).toBe('#EEEEEE')
    expect(own.background).toBe(dark.background)
    expect(own.primary_subtle).not.toBe(dark.primary_subtle)
    // a derived color the theme sets is not derived over it
    expect(darkColors(light, { primary_text: '#ABCDEF' }, derive).primary_text).toBe('#ABCDEF')
  })

  it.each(['primary', 'secondary', 'success', 'warning', 'danger', 'info', 'inverse_surface'])('an override of %s alone keeps the text on it readable', (fill) => {
    const on = fill === 'inverse_surface' ? 'on_inverse' : `on_${fill}`
    for (const color of ['#1A237E', '#7A0019', '#FFF3B0']) {
      const own = darkColors(light, { [fill]: color }, derive)
      expect(contrast(own[on], own[fill]), color).toBeGreaterThanOrEqual(4.5)
      // the theme's own text wins, readable or not
      expect(darkColors(light, { [fill]: color, [on]: color }, derive)[on]).toBe(color)
    }
  })

  it('the override also applies to a theme that is already dark', () => {
    const own = darkColors(grill, { danger: '#FF8080' }, derive)
    expect(own.danger).toBe('#FF8080')
    expect(own.danger_subtle).not.toBe(grill.danger_subtle)
    expect(own.primary_text).toBe(grill.primary_text)
  })
})
