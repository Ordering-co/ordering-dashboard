// Reverse geocoding with the Google Maps SDK already loaded for this project.
const finite = value => typeof value === 'number' && Number.isFinite(value)

/**
 * The address at a point (reverse geocoding with the Maps SDK already loaded): its formatted text and its postal code.
 */
export const reverseGeocode = ({ lat, lng } = {}) => new Promise(resolve => {
  const Geocoder = window.google?.maps?.Geocoder
  if (!Geocoder || !finite(lat) || !finite(lng)) return resolve({ ok: false })
  try {
    new Geocoder().geocode({ location: { lat, lng } }, (results, status) => {
      const first = Array.isArray(results) ? results[0] : null
      if ((status && status !== 'OK') || !first?.formatted_address) return resolve({ ok: false })
      const postal = (first.address_components || []).find(component => component.types?.includes('postal_code'))
      resolve({ ok: true, address: first.formatted_address, zipcode: postal?.short_name ?? null })
    })
  } catch {
    resolve({ ok: false })
  }
})
