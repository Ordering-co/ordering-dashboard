// The bot's default webview colours are sent to the API and painted on the customer's phone, so they must stay byte for byte what the
// panels hardcoded before they moved here (WhatsAppBotCreate.js and WhatsAppBotPanel.js each had their own copy).
import { describe, expect, it } from 'vitest'
import * as content from '../whatsAppBotContent'

describe('WhatsApp bot content', () => {
  it('keeps the default webview colours byte for byte', () => {
    expect(content.DEFAULT_BOT_PRIMARY).toBe('#c4271b')
    expect(content.DEFAULT_BOT_SECONDARY).toBe('#ffc72c')
  })

  it('keeps the colour a swatch shows while the typed value is not a valid hex', () => {
    expect(content.INVALID_SWATCH_COLOR).toBe('#ffffff')
  })

  it('exports nothing else, so a new value is a decision', () => {
    expect(Object.keys(content).sort()).toEqual(['DEFAULT_BOT_PRIMARY', 'DEFAULT_BOT_SECONDARY', 'INVALID_SWATCH_COLOR'])
  })
})
