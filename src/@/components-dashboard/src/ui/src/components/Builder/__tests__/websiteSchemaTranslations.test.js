import { describe, expect, it } from 'vitest'
import catalog from '../../../../../../../../../i18n/translations.json'
import { sourceLanguage, supportedLocales } from '../../../../../../../../../i18n/config.json'
import schemaLabels from './websiteSchemaLabelKeysFixture.json'

// The fixture contains the unique BUILDER_THEME_* text keys from the indicated
// product schema revision, so CI needs neither the website checkout nor its API.
describe('Builder website schema translations', () => {
  it.each([sourceLanguage, ...supportedLocales])('has readable text for every schema key in %s', (locale) => {
    const missing = schemaLabels.keys.filter(key => {
      const text = catalog[key]?.[locale]?.trim()
      return !text || text.startsWith('BUILDER_THEME_')
    })

    expect(missing).toEqual([])
  })
})
