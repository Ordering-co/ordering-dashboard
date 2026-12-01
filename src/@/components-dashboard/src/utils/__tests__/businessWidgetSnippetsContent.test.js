// The snippets are code a store pastes into its own website, so they must come out byte for byte as main built them.
// businessWidgetSnippetsContent.original.fixture.js is BusinessWidgets/snippets.js as it was in main; it is only a reference.
import { describe, it, expect } from 'vitest'
import * as current from '../businessWidgetSnippetsContent'
import * as original from './businessWidgetSnippetsContent.original.fixture'

const urls = [
  'https://shop.example.com/store/demo',
  'https://shop.example.com/store?a=1&b=2&c=<x>',
  'https://shop.example.com/$&/$1/$$/$`/$\'/$<name>',
  'https://shop.example.com/{{color}}/{{url}}/{x}/{{',
  '',
  undefined,
  null,
  'https://ünï.example.com/ñ?q="quoted"&r=\'single\'\\back/slash\nnewline'
]
const colors = ['#2C7BE5', '#fff', 'rgb(1,2,3)', '$&', '$1$$', '{{url}}', '', undefined, 'red']

describe('BusinessWidgets snippets', () => {
  it('exports the same names', () => {
    expect(Object.keys(current).sort()).toEqual(Object.keys(original).sort())
  })

  it('keeps the plain text constants', () => {
    expect(current.PAYPAL_SCRIPT).toBe(original.PAYPAL_SCRIPT)
    expect(current.HTACCESS).toBe(original.HTACCESS)
  })

  it.each(urls.map(url => [String(url), url]))('widgetPopup and widgetInline match the original for url %s', (_, url) => {
    expect(current.widgetPopup(url)).toBe(original.widgetPopup(url))
    expect(current.widgetInline(url)).toBe(original.widgetInline(url))
  })

  it.each(urls.flatMap(url => colors.map(color => [String(url), String(color), url, color])))(
    'widgetBot matches the original for url %s and color %s',
    (_u, _c, url, color) => {
      expect(current.widgetBot(url, color)).toBe(original.widgetBot(url, color))
    }
  )

  it('leaves no marker behind', () => {
    const all = current.widgetPopup('u') + current.widgetBot('u', 'c') + current.widgetInline('u')
    expect(all).not.toMatch(/\{\{(url|color)\}\}/)
  })
})
