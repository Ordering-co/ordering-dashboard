// The default email template is HTML a project sends to its customers, so it must come out byte for byte as main built it.
// campaignEmailContent.original.fixture.js is CampaignEmail/utils.js as it was in main; it is only a reference.
import { describe, it, expect } from 'vitest'
import { getUtils as currentGetUtils } from '../../ui/src/components/Marketing/CampaignEmail/utils'
import * as content from '../campaignEmailContent'
import { getUtils as originalGetUtils } from './campaignEmailContent.original.fixture'

describe('CampaignEmail default template', () => {
  it('keeps the body and the subject byte for byte', () => {
    const original = originalGetUtils()
    expect(currentGetUtils().defaultBodyContent).toBe(original.defaultBodyContent)
    expect(currentGetUtils().defaultSubjectContent).toBe(original.defaultSubjectContent)
    expect(content.defaultBodyContent).toBe(original.defaultBodyContent)
    expect(content.defaultSubjectContent).toBe(original.defaultSubjectContent)
  })

  it('still carries what the original had (the colour and the size of its button)', () => {
    expect(content.defaultBodyContent).toContain('background: #2C7BE5')
    expect(content.defaultBodyContent).toContain('font-size: 9px')
    expect(Object.keys(currentGetUtils()).sort()).toEqual(Object.keys(originalGetUtils()).sort())
  })
})
