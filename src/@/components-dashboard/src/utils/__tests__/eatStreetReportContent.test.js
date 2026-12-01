import { expect, it } from 'vitest'
import { RESPONSIVE_CSS } from '../eatStreetReportContent'

it('preserves the EatStreet report iframe CSS byte for byte', () => {
  expect(RESPONSIVE_CSS).toBe('body,html{width:100%!important;max-width:100%!important;margin:0;padding:0}table{width:100%!important;table-layout:auto!important}td,th{word-break:break-word}')
})
