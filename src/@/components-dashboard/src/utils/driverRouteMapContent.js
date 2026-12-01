// redesign content values, not design tokens. These are options the Google Maps API reads for the markers of the
// «Driver route by order» map (AnalyticsDriverOrderRoute/DriverRouteMap): the size of a marker's label, its stacking among the other
// markers of the canvas (not CSS z-index) and the SVG of a cluster, which is serialized into a data URL, so it cannot read var().
// Per docs/REDESIGN_PLAYBOOK.md §5 («Guarda de literales») they live here, outside the UI tree the literal guard scans. The colors are
// not here: the map reads them from the tokens (--od-white and the marker colors) and passes them in.
// Kept byte for byte as main built them (test: __tests__/driverRouteMapContent.test.js).
export const STOP_LABEL_SIZE = '11px'
export const PIN_LABEL_SIZE = '13px'
export const STOP_LAYER = 2
export const PIN_LAYER = 1

export const clusterIconUrl = (size, fill, stroke) => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 2}" fill="${fill}" stroke="${stroke}" stroke-width="2"/></svg>`
)}`
