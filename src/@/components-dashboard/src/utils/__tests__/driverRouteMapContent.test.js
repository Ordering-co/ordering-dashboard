// The marker options of the driver route map must come out byte for byte as main built them. driverRouteMapContent.original.fixture.js is that original.
import { describe, it, expect } from 'vitest'
import { variables } from '~/brand/ordering.tokens.generated'
import { clusterIconUrl, STOP_LABEL_SIZE, PIN_LABEL_SIZE, STOP_LAYER, PIN_LAYER } from '../driverRouteMapContent'
import { WHITE, CLUSTER_SIZES, clusterStyles, MARKER_LABEL_SIZE, PIN_LABEL_SIZE as ORIGINAL_PIN_LABEL_SIZE, STOP_Z_INDEX, PIN_Z_INDEX } from './driverRouteMapContent.original.fixture'

describe('driver route map content', () => {
  it('builds the cluster icon of every size identical to main', () => {
    CLUSTER_SIZES.forEach((size, index) => {
      expect(clusterIconUrl(size, '#123456', WHITE)).toBe(clusterStyles('#123456')[index].url)
    })
  })
  it('keeps the label sizes and the marker layers of main', () => {
    expect(STOP_LABEL_SIZE).toBe(MARKER_LABEL_SIZE)
    expect(PIN_LABEL_SIZE).toBe(ORIGINAL_PIN_LABEL_SIZE)
    expect(STOP_LAYER).toBe(STOP_Z_INDEX)
    expect(PIN_LAYER).toBe(PIN_Z_INDEX)
  })
  it('the white of the markers, read from --od-white, is the white main wrote out', () => {
    expect(variables.root['--od-white']).toBe(WHITE)
  })
})
