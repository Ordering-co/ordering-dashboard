import { describe, expect, it } from 'vitest'
import { FEATURE_ANNOUNCEMENTS, getActiveAnnouncements, getNewFeatureUrls } from '../featureAnnouncements'

const NOW = Date.parse('2026-11-20T12:00:00Z')
const entry = (id, extra = {}) => ({ id, url: `/${id}`, until: '2026-12-31', when: () => true, ...extra })

describe('getActiveAnnouncements', () => {
  it('keeps the order of the list (newest first) and leaves out what is dismissed', () => {
    const list = [entry('b'), entry('a')]
    expect(getActiveAnnouncements({ now: NOW, list }).map(item => item.id)).toEqual(['b', 'a'])
    expect(getActiveAnnouncements({ now: NOW, list, dismissed: ['b'] }).map(item => item.id)).toEqual(['a'])
  })

  it('ends on its last day, and offers only what the project has and the person can open', () => {
    const list = [
      entry('past', { until: '2026-11-19' }),
      entry('last_day', { until: '2026-11-20' }),
      entry('not_offered', { when: () => false }),
      entry('closed')
    ]
    const ids = getActiveAnnouncements({ now: NOW, list, canOpen: url => url !== '/closed' }).map(item => item.id)
    expect(ids).toEqual(['last_day'])
  })
})

describe('getNewFeatureUrls', () => {
  it('tags the Builder through its expiry without announcing it on Home', () => {
    const now = Date.parse('2026-12-25T23:59:59Z')
    expect(getNewFeatureUrls({ now })).toContain('/builder')
    expect(getNewFeatureUrls({ now: now + 1000 })).not.toContain('/builder')
    expect(getActiveAnnouncements({ now }).map(item => item.url)).not.toContain('/builder')
  })

  it('tags the page of a running announcement, dismissed or not', () => {
    const list = [entry('a'), entry('b', { until: '2026-01-01' })]
    expect(getNewFeatureUrls({ now: NOW, list })).toEqual(['/a'])
  })
})

describe('Delivery pricing by distance', () => {
  const distance = FEATURE_ANNOUNCEMENTS.find(item => item.id === 'delivery_distance_pricing')

  it('is the newest announcement and leads to the stores list', () => {
    expect(FEATURE_ANNOUNCEMENTS[0].id).toBe('delivery_distance_pricing')
    expect(distance.url).toBe('/stores/list')
    expect(distance.when({})).toBe(true)
    expect(distance.texts((_key, text) => text)).toEqual({
      title: 'Delivery pricing by distance',
      description: 'Charge a base price plus a fee per extra km or by tiers, from a single delivery zone.',
      action: 'Set it up'
    })
  })

  it('is on the Home through the last day of February 2027 and gone after', () => {
    const ids = (now) => getActiveAnnouncements({ now }).map(item => item.id)
    expect(ids(Date.parse('2027-02-28T23:59:59Z'))).toContain('delivery_distance_pricing')
    expect(ids(Date.parse('2027-03-01T00:00:00Z'))).not.toContain('delivery_distance_pricing')
  })

  it('reaches only a person who can open the stores list, and tags it in the sidebar', () => {
    const shown = (open) => getActiveAnnouncements({ now: NOW, canOpen: () => open }).map(item => item.id)
    expect(shown(true)).toContain('delivery_distance_pricing')
    expect(shown(false)).not.toContain('delivery_distance_pricing')
    expect(getNewFeatureUrls({ now: NOW })).toContain('/stores/list')
  })
})

describe('Invite and earn', () => {
  const referral = FEATURE_ANNOUNCEMENTS.find(item => item.id === 'referral_program')

  it('leads administrators to the referral program', () => {
    expect(referral.url).toBe('/marketing/referrals')
    expect(referral.until).toBe('2027-02-28')
    expect(referral.when({})).toBe(true)
    const texts = referral.texts((_key, text) => text)
    expect(texts).toEqual({
      title: 'Invite and earn',
      description: 'Choose what a customer and their friend receive, then turn the referral program on.',
      action: 'Set it up'
    })
  })

  it('reaches the Home only for a person who can open Marketing → Referral program', () => {
    const shown = (level) => getActiveAnnouncements({
      now: NOW,
      canOpen: (url) => url === '/marketing/referrals' && level === 0
    }).map(item => item.id)
    expect(shown(0)).toContain('referral_program')
    expect(shown(2)).not.toContain('referral_program')
  })
})

describe('Deliverect', () => {
  const deliverect = FEATURE_ANNOUNCEMENTS.find(item => item.id === 'deliverect_pos')

  it('runs until the end of February 2027 and leads to POS & menu sync', () => {
    expect(deliverect.url).toBe('/connect/pos-menu')
    expect(deliverect.until).toBe('2027-02-28')
    const texts = deliverect.texts((_key, text) => text)
    expect(texts).toEqual({
      title: 'Deliverect',
      description: 'Connect your stores to Deliverect yourself from POS & menu sync. No setup call needed.',
      action: 'Set it up'
    })
  })

  it('is announced only to a project that shows POS & menu sync (without it the page sends the person to the Home)', () => {
    expect(deliverect.when({ connectPosMenuSync: true })).toBe(true)
    expect(deliverect.when({ connectPosMenuSync: false })).toBe(false)
    expect(deliverect.when({})).toBe(false)
  })

  it('tags POS & menu sync in the sidebar while it runs, and not after', () => {
    expect(getNewFeatureUrls({ now: NOW, context: { connectPosMenuSync: true } })).toContain('/connect/pos-menu')
    expect(getNewFeatureUrls({ now: NOW, context: { connectPosMenuSync: false } })).not.toContain('/connect/pos-menu')
    expect(getNewFeatureUrls({ now: Date.parse('2027-03-01T00:00:00Z'), context: { connectPosMenuSync: true } })).not.toContain('/connect/pos-menu')
  })
})

describe('WhatsApp bots', () => {
  const whatsapp = FEATURE_ANNOUNCEMENTS.find(item => item.id === 'whatsapp_bots')

  it('leads to its Connect page on every project', () => {
    expect(whatsapp.url).toBe('/connect/whatsapp-bots')
    expect(whatsapp.until).toBe('2027-02-28')
    expect(whatsapp.when({})).toBe(true)
  })

  it('reaches the Home only for a person who can open the page', () => {
    const shown = (level) => getActiveAnnouncements({
      now: NOW,
      canOpen: (url) => url === '/connect/whatsapp-bots' && level === 0
    }).map(item => item.id)
    expect(shown(0)).toContain('whatsapp_bots')
    expect(shown(2)).not.toContain('whatsapp_bots')
  })
})

describe('Order with Google', () => {
  const google = FEATURE_ANNOUNCEMENTS.find(item => item.id === 'order_with_google')

  it('is announced only to a project that can activate it, and leads to its Connect page', () => {
    expect(google.url).toBe('/connect/order-with-google')
    expect(google.when({ googleActions: { can_activate: true } })).toBe(true)
    expect(google.when({ googleActions: { can_activate: false, counts: { sent: 3 } } })).toBe(false)
    expect(google.when({})).toBe(false)
  })
})
