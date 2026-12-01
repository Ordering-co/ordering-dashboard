// The origin of a campaign (`manual` or `ai`): the labels the filter and the tag use, and the one rule that marks a campaign as AI's.
import { describe, expect, it } from 'vitest'

import { isAiCampaign, originLabel, originOptions, ORIGINS } from '../campaignOrigin'

const t = (_key, text) => text

describe('campaignOrigin', () => {
  it('knows the two origins the API stores, Manual first', () => {
    expect(ORIGINS).toEqual(['manual', 'ai'])
    expect(originOptions(t)).toEqual([{ id: 'manual', name: 'Manual' }, { id: 'ai', name: 'AI' }])
  })

  it('writes an origin in the words of the catalog, never the raw value', () => {
    expect(originLabel((key, text) => ({ CAMPAIGNS_ORIGIN_AI: 'IA' }[key] ?? text), 'ai')).toBe('IA')
    expect(originLabel(t, 'manual')).toBe('Manual')
  })

  it('shows a value this build does not know as it came, and a missing one as a dash', () => {
    expect(originLabel(t, 'import')).toBe('import')
    expect(originLabel(t, undefined)).toBe('—')
  })

  it('marks only an AI campaign', () => {
    expect(isAiCampaign({ origin: 'ai' })).toBe(true)
    expect(isAiCampaign({ origin: 'manual' })).toBe(false)
    expect(isAiCampaign({})).toBe(false)
    expect(isAiCampaign(null)).toBe(false)
    expect(isAiCampaign(undefined)).toBe(false)
  })
})
