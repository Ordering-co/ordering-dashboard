// tanda O row 19 (b, d): at phone width (390) three targets of /my-products/dashboard and the domain helps were under 44px:
//  b1 · the Name field, seen at 40px (a Product TextField now; its frame carries the 44px phone area);
//  b2 · the «Visit: <url>» link of the temporal domain (TemporalDomail > a), a 24px line;
//  d  · the «customer support team» link of the domain help, in the legacy form (CustomDomainInfoContent a) and in the sections
//       editor (.odc-ows-hint a).
// The links reach 44px through a centered ::after (the visible box does not move, the pattern of .odc-ows-link::after). The
// media preludes of styles.js are the named ones of utils/breakpoints.js, interpolated (the literal guard allows no px there).
// The source as text: vitest does not give a ?raw CSS import its content.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const HERE = path.join(__dirname, '..')
const read = (file) => readFileSync(path.join(HERE, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

// the css template of one `export const NAME = styled…` in styles.js
const template = (source, name) => {
  const start = source.indexOf(`export const ${name} = `)
  if (start < 0) return null
  const end = source.indexOf('\nexport const ', start + 1)
  return source.slice(start, end < 0 ? undefined : end)
}

// the body of the first block opened by `prelude`, nested braces kept
const blockOf = (text, prelude) => {
  const start = text.indexOf(prelude)
  if (start < 0) return null
  const open = text.indexOf('{', start + prelude.length)
  let depth = 0
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1
    if (text[i] === '}') {
      depth -= 1
      if (depth === 0) return text.slice(open + 1, i)
    }
  }
  return null
}

// eslint-disable-next-line no-template-curly-in-string
const PHONE_OR_COARSE = '@media ${TOUCH_OR_PHONE}'
const CSS_PHONE_OR_COARSE = '@media (pointer: coarse), (max-width: 767px)' // the stylesheet repeats the numbers as literals
const squash = (text) => text.replace(/\s+/g, ' ')

describe('b1 · the Name field reaches 44px at phone width', () => {
  const styles = read('styles.js')
  const fieldCss = readFileSync(path.join(HERE, '..', '..', 'Shared', 'Product', 'field.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

  it('styles.js no longer sizes the input (the Product field owns its box)', () => {
    expect(squash(template(styles, 'FormGroup'))).not.toMatch(/> input/)
  })

  it('the Product field frame gets the centered 44px area on a coarse pointer or a phone', () => {
    const phone = blockOf(fieldCss, '@media (pointer: coarse), (max-width: 767px)')
    expect(phone).not.toBeNull()
    expect(squash(phone)).toMatch(/inset: var\(--od-x-target-inset\)/)
  })
})

describe.each([
  ['b2 · TemporalDomail > a («Visit: url»)', 'styles.js', (css) => template(css, 'TemporalDomail'), '> a'],
  ['d · CustomDomainInfoContent a (legacy form help)', 'styles.js', (css) => template(css, 'CustomDomainInfoContent'), 'a']
])('%s', (_, file, pick, anchor) => {
  const source = pick(read(file))
  const phone = blockOf(source, PHONE_OR_COARSE)

  it('has a coarse-pointer or phone-width block', () => {
    expect(phone, `no ${PHONE_OR_COARSE}`).not.toBeNull()
  })

  it('positions the link and gives it a centered ::after that reaches the coarse target (the visible box is untouched)', () => {
    const body = squash(phone)
    expect(body).toMatch(new RegExp(`${anchor} \\{[^}]*position: relative`))
    expect(body).toMatch(/::after \{[^}]*content: ''[^}]*position: absolute[^}]*inset: var\(--od-x-target-inset\)/)
  })

  it('declares none of that outside the block', () => {
    const outside = squash(source.replace(phone ?? '', ''))
    expect(outside).not.toMatch(/::after/)
  })
})

describe('d · .odc-ows-hint a (sections editor help)', () => {
  const css = read('SectionsEditor/sections-editor.css')
  const phone = blockOf(css, CSS_PHONE_OR_COARSE)

  it('the phone block positions the link and gives it the ::after of the existing .odc-ows-link pattern', () => {
    expect(phone).not.toBeNull()
    const body = squash(phone)
    expect(body).toMatch(/\.odc-ows-hint a \{[^}]*position: relative/)
    expect(body).toMatch(/\.odc-ows-hint a::after[^{]*\{[^}]*content: ''[^}]*position: absolute[^}]*inset: var\(--od-x-target-inset\)/)
  })

  it('has no ::after on the help link outside the phone block', () => {
    const outside = squash(css.replace(phone ?? '', ''))
    expect(outside).not.toMatch(/\.odc-ows-hint a::after/)
  })
})
