// The preview frame's <head> must come out byte for byte as main built it (it was FRAME_HEAD in EmailPreviewFrame.jsx).
import { describe, it, expect } from 'vitest'
import { EMAIL_PREVIEW_FRAME_HEAD } from '../emailPreviewFrameContent'
import { buildEmailPreviewDoc } from '../../ui/src/components/CartRecovery/RecoveryRules/EmailPreviewFrame'

const MAIN_HEAD = '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="script-src \'none\'; object-src \'none\'"><base target="_blank"><style>body{margin:0;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style>'

describe('email preview frame content', () => {
  it('keeps the head byte for byte', () => {
    expect(EMAIL_PREVIEW_FRAME_HEAD).toBe(MAIN_HEAD)
  })
  it('builds the same document as main', () => {
    expect(buildEmailPreviewDoc('<p>x</p>')).toBe(`<!doctype html><html><head>${MAIN_HEAD}</head><body><p>x</p></body></html>`)
    expect(buildEmailPreviewDoc()).toBe(`<!doctype html><html><head>${MAIN_HEAD}</head><body></body></html>`)
  })
})
