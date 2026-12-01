import { describe, expect, it } from 'vitest'
import { planSiteTracking } from './trackingDedup'

const ids = { ga4: 'G-X', gtm: 'GTM-X', meta: '123456789' }
const cases = [
  {
    name: 'removes only the dedicated GA4 call and SDK',
    head: '<script src="https://www.googletagmanager.com/gtag/js?id=G-X"></script><script>gtag("config","G-X"); gtag("config","AW-1");</script>',
    expectedHead: '<script> gtag("config","AW-1");</script>',
    duplicates: ['ga4']
  },
  {
    name: 'preserves the other pixel and the shared Meta SDK',
    body: '<script src="https://connect.facebook.net/en_US/fbevents.js"></script><script>fbq("init","987654321"); fbq("init","123456789");</script>',
    expectedBody: '<script src="https://connect.facebook.net/en_US/fbevents.js"></script><script>fbq("init","987654321"); </script>',
    duplicates: ['meta'],
    metaSdk: true
  },
  {
    name: 'preserves an ambiguous script and its separate SDK',
    head: '<script src="https://www.googletagmanager.com/gtag/js?id=G-X"></script>',
    body: '<script>if (ready) gtag("config","G-X"); else report();</script>',
    duplicates: ['ga4'],
    fromCustom: ['ga4']
  },
  {
    name: 'preserves the published GTM bootstrap as a unit',
    head: '<script>load("https://www.googletagmanager.com/gtm.js?id=" + "GTM-X");</script>',
    duplicates: ['gtm'],
    fromCustom: ['gtm']
  },
  {
    name: 'ignores comments, placeholders and a different ID',
    head: '<!-- <script>gtag("config","G-X")</script> --><script>const help = "gtag(\'config\',\'G-X\')";</script>',
    body: '<script>window.id = "GTM-X"; gtag("config","G-XY");</script><img alt="123456789"><script src="https://connect.facebook.net/en_US/fbevents.js"></script>',
    duplicates: [],
    metaSdk: true
  },
  {
    name: 'ignores script text inside HTML attributes and templates',
    body: '<div data-code=\'<script>gtag("config","G-X")</script>\'></div><template><script>fbq("init","123456789")</script></template>',
    duplicates: []
  },
  {
    name: 'removes the exact GTM SDK and leaves other container URLs',
    head: '<script src="https://www.googletagmanager.com/gtm.js?id=GTM-X"></script><script src="https://www.googletagmanager.com/gtm.js?id=GTM-XY"></script>',
    expectedHead: '<script src="https://www.googletagmanager.com/gtm.js?id=GTM-XY"></script>',
    duplicates: ['gtm']
  }
]

describe('Website tracking deduplication contract', () => {
  it.each(cases)('$name', ({ head = '', body = '', expectedHead = head, expectedBody = body, duplicates, fromCustom = [], metaSdk = false }) => {
    const result = planSiteTracking({ head, body }, ids)
    expect(result.head).toBe(expectedHead)
    expect(result.body).toBe(expectedBody)
    expect([...result.duplicates]).toEqual(duplicates)
    expect([...result.fromCustom]).toEqual(fromCustom)
    expect(result.metaSdk).toBe(metaSdk)
  })
})
