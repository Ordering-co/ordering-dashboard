// redesign content values, not design tokens. The storefront and the emails that render the saved HTML
// (and the preview iframe's own document) have no --od-* variables: changing any value here changes the saved HTML or
// the preview document, not the Dashboard's look. The UI literal guard does not reach this file on purpose — see
// docs/REDESIGN_PLAYBOOK.md §5, «Literales en toda la UI».

// The campaign button Summernote wrote, kept byte for byte so old content round-trips unchanged (see RichHtmlEditor/richHtml.js,
// editorContextOf › editor.createLink with isButton).
export const CTA_BUTTON_STYLE = 'font-size: 9px;color: white;padding: 6px 11px; cursor: pointer; border-radius: 4px; background: #2C7BE5; border: none;'

// `tidyHtml` rewrites a `style` attribute's hex colors to the `rgb()` form the DOM itself would serialize, so a
// round trip through the visual editor doesn't flip-flop between the two.
export const hexToRgb = (hex) => {
  const full = hex.length === 3 ? [...hex].map(char => char + char).join('') : hex
  return `rgb(${parseInt(full.slice(0, 2), 16)}, ${parseInt(full.slice(2, 4), 16)}, ${parseInt(full.slice(4, 6), 16)})`
}

// The toolbar's color pickers open already pointed at black text and yellow highlight, as Summernote's did; the
// color they hold is written into the saved HTML the moment it is used.
export const TOOLBAR_TEXT_COLOR = '#000000'
export const TOOLBAR_BACKGROUND_COLOR = '#FFFF00'

// The storefront injects these fields with innerHTML, so the preview is a document of its own: a sandboxed iframe
// with no scripts. The base target makes link clicks do nothing instead of navigating the frame.
export const PREVIEW_BASE_STYLE = `body { margin: 16px; font: 14px/1.5 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #212529; background: #fff; }
img, iframe, video { max-width: 100%; }`

export const previewDocument = (html) => `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base target="_blank">
<style>${PREVIEW_BASE_STYLE}</style>
</head>
<body>
${html ?? ''}
</body>
</html>`
