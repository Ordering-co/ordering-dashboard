import { afterEach, describe, expect, it } from 'vitest'
import { reverseGeocode } from '../geo'

afterEach(() => {
  delete window.google
})

describe('reverseGeocode', () => {
  const withGeocoder = (results, status = 'OK') => {
    window.google = {
      maps: {
        Geocoder: class {
          geocode (request, callback) { callback(results, status) }
        }
      }
    }
  }

  it('gives the formatted address and the postal code of the point', async () => {
    withGeocoder([{ formatted_address: 'Gran Vía 2, Madrid', address_components: [{ types: ['postal_code'], short_name: '28014' }] }])
    expect(await reverseGeocode({ lat: 40.42, lng: -3.71 })).toEqual({ ok: true, address: 'Gran Vía 2, Madrid', zipcode: '28014' })
  })

  it('answers { ok: false } without Maps, with no result or a failed status', async () => {
    expect(await reverseGeocode({ lat: 1, lng: 2 })).toEqual({ ok: false })
    withGeocoder([], 'ZERO_RESULTS')
    expect(await reverseGeocode({ lat: 1, lng: 2 })).toEqual({ ok: false })
  })
})
