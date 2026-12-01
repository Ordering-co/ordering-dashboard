// redesign content values, not design tokens. These are the colors the Builder's theme editor writes into the app's theme
// and into the images it uploads (the customer's app, not the Dashboard), so a token would change what the customer receives. Per
// docs/REDESIGN_PLAYBOOK.md §5 («Guarda de literales») they live here, outside the UI tree the literal guard scans. Kept byte for byte
// as main built them (test: __tests__/themeEditorContent.test.js).

/** What the color picker shows for a value it cannot read. */
export const PICKER_FALLBACK_COLOR = '#000000'

/** The background laid under a transparent image saved as JPEG (a JPEG has no transparency). */
export const JPEG_BACKGROUND_COLOR = '#FFFFFF'

/** `rgba(r,g,b,a)` as the theme stores it: no spaces. */
export const rgbaText = (r, g, b, a) => `rgba(${r},${g},${b},${a})`
