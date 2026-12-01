import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

// Review implementation and reference inputs together before refreshing these checksums.
// Run with ONBOARDING_PREVIEW_WWW_DIR pointing at the current www checkout to check upstream as well as the port.
const WWW_DIR = process.env.ONBOARDING_PREVIEW_WWW_DIR
const PUBLIC_FONTS = 'public/assets/fonts/onboarding-preview'
const upstream = [
  ['src/onboarding/components/StorePreview.tsx', 'function LogoCard(', "/** The app's store screen", 'a9250890daa8bdd8488c847b7b95406d1409791c8fc72a4cf7b3aa25b40ca617'],
  ['src/onboarding/components/preview-kit.tsx', 'export function StoreImage(', null, '921d1baa3a2ad55e362720c6356af39a84cf55202ddd29f611547d2f3c4bba4f'],
  ['src/onboarding/components/preview-shared.tsx', 'export const ORDER_TYPES', 'export const slugOf', '529fa75564053bdb8fc8a990afd2564ee34388680bde2df47c5016a5c3458a15'],
  ['src/onboarding/styles/tailwind.css', '@font-face { font-family: "OD Preview Montserrat"', '@font-face { font-family: "OD Preview Poppins"', '4867a9441a6ee0fff813d4d7840ddbc093db3126ce552e4d69414e30f50204ab']
]
const fonts = [
  ['archivo-latin-variable.woff2', '8f704806dbedeaaeca334b11ec348bc3ac3a439d6431544b3afb54f534ee4967'],
  ['montserrat-latin-600.woff2', 'd857325c360f7128b347ca924c1974967aaa886ba47dad22e4042d6c38b26a83'],
  ['OFL.txt', '3811ccc25eab60bc5ecdf3c1fc9a82a44a5446c6242f9f516451f46ed78da8a0', '52de571a86c68f2c4a67644cb314b390566e601ea0c18042ff072fc6c06c41bb']
]

const hash = data => createHash('sha256').update(data).digest('hex')
const local = name => readFileSync(join(__dirname, '..', name))
const extract = (body, start, end) => {
  const from = body.indexOf(start)
  const to = end ? body.indexOf(end, from) : body.length
  expect(from, start).toBeGreaterThanOrEqual(0)
  expect(to, end).toBeGreaterThan(from)
  return body.slice(from, to)
}

describe('Storefront preview consistency', () => {
  it.each([
    ['WebStorePreview.jsx', '0420b25693ca5322d0ca0b9f97d263f51a09fc71981ff0df813d4ed101f4f9b9'],
    ['web-store-preview.css', 'f84a47cacc17deea2d84e72fc985e13ee43879435b03365c2724fba80259762a']
  ])('pins the reviewed Dashboard adaptation in %s', (name, checksum) => {
    const content = local(name)
    expect(hash(content), 'Review Dashboard and www together before updating their pins').toBe(checksum)
  })

  it('keeps the reviewed font-face declarations byte-for-byte', () => {
    const css = readFileSync(join(PUBLIC_FONTS, 'font-faces.css'), 'utf8')
    const faces = css.slice(css.indexOf('@font-face'))
    expect(hash(faces)).toBe('4867a9441a6ee0fff813d4d7840ddbc093db3126ce552e4d69414e30f50204ab')
  })

  it.each(fonts)('keeps the pinned www bytes of %s', (name, checksum, referenceChecksum = checksum) => {
    const content = readFileSync(join(PUBLIC_FONTS, name))
    expect(hash(content)).toBe(checksum)
    if (name === 'OFL.txt') expect(content.toString()).toContain('Archivo v2.001: Copyright 2020 The Archivo Project Authors')
    if (WWW_DIR) expect(hash(readFileSync(join(WWW_DIR, PUBLIC_FONTS, name)))).toBe(referenceChecksum)
  })

  it.skipIf(!WWW_DIR).each(upstream)('detects upstream changes to the ported section of %s', (name, start, end, checksum) => {
    const content = readFileSync(join(WWW_DIR, name), 'utf8')
    expect(hash(extract(content, start, end)), `Compare ${name} with the reference and review the adaptation`).toBe(checksum)
  })
})
