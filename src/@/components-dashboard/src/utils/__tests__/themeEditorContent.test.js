// The theme editor's color text must come out byte for byte as main built it (they were literals in ThemeSchemaEditor/colors.js and imageResize.js).
import { describe, it, expect } from 'vitest'
import { PICKER_FALLBACK_COLOR, JPEG_BACKGROUND_COLOR, rgbaText } from '../themeEditorContent'
import { toPickerColor, fromPickerColor, withAlpha, formatColor } from '../../ui/src/components/Builder/ThemeSchemaEditor/colors'

describe('theme editor content', () => {
  it('keeps the literals byte for byte', () => {
    expect(PICKER_FALLBACK_COLOR).toBe('#000000')
    expect(JPEG_BACKGROUND_COLOR).toBe('#FFFFFF')
    expect(rgbaText(1, 2, 3, 0.5)).toBe('rgba(1,2,3,0.5)')
  })
  it('colors.js still writes the same text', () => {
    expect(toPickerColor('nonsense')).toBe('#000000')
    expect(fromPickerColor('#ff0000', 'rgba(0,0,0,0.4)')).toBe('rgba(255,0,0,0.4)')
    expect(withAlpha('#336699', 0.5)).toBe('rgba(51,102,153,0.5)')
    expect(withAlpha('#336699', 0.123)).toBe('rgba(51,102,153,0.12)')
    expect(formatColor('rgba(10, 20, 30, 0.25)')).toBe('rgba(10,20,30,0.25)')
  })
})
