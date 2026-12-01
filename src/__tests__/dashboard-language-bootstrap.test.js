import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'

it('does not seed the Dashboard boot configuration from the shared language storage', () => {
  const entry = readFileSync(resolve('src/index.js'), 'utf8')
  expect(entry).not.toContain('getStoredLanguageCode')
})
