import { describe, expect, it } from 'vitest'
import bootstrapHtml from '../../../../index.html?raw'

describe('public Dashboard bootstrap', () => {
  it('keeps the project analytics container and its loader out of the public HTML', () => {
    expect(bootstrapHtml).not.toMatch(/googletagmanager\.com|\bGTM-[A-Z0-9]+\b/i)
  })

  it('leaves support widget initialization to the authenticated application wrapper', () => {
    expect(bootstrapHtml).not.toMatch(/widget\.intercom\.io|api-iam\.intercom\.io|\bwindow\.Intercom\b|\bintercomSettings\b/i)
  })
})
