// redesign content values, not design tokens. The two defaults are the colours the WhatsApp bot's webview uses when a project
// saves none: the API stores them (`webview_primary_color`, `webview_secondary_color`) and the customer's phone paints them, so they have no
// --od-* variable and changing one changes the bot's webview, not the Dashboard's look. The swatch fallback is the value a native
// <input type='color'> needs (it only takes a #rrggbb) while the text typed beside it is not a valid colour yet. The UI literal guard does not
// reach this file on purpose — see docs/REDESIGN_PLAYBOOK.md §5, «Literales en toda la UI». Kept byte for byte (test:
// utils/__tests__/whatsAppBotContent.test.js).

export const DEFAULT_BOT_PRIMARY = '#c4271b'
export const DEFAULT_BOT_SECONDARY = '#ffc72c'
export const INVALID_SWATCH_COLOR = '#ffffff'
