// redesign the marker options of the «Driver route by order» map as main built them (AnalyticsDriverOrderRoute/DriverRouteMap.js),
// with the white written out. Only a reference for driverRouteMapContent.test.js: nothing imports it.
export const WHITE = '#FFFFFF'
export const CLUSTER_SIZES = [26, 34, 44, 56]

export const clusterStyles = (color) => CLUSTER_SIZES.map((size) => ({
  url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 2}" fill="${color}" stroke="#FFFFFF" stroke-width="2"/></svg>`
  )}`,
  width: size,
  height: size,
  textColor: '#FFFFFF',
  textSize: 11,
  fontWeight: '600'
}))

export const MARKER_LABEL_SIZE = '11px'
export const PIN_LABEL_SIZE = '13px'
export const STOP_Z_INDEX = 2
export const PIN_Z_INDEX = 1
