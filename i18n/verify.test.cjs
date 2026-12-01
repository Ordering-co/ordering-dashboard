'use strict'

const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')

test('verify rejects the machine-translated Spanish pickup label', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'dashboard-i18n-verify-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))

  const i18n = join(root, 'i18n')
  mkdirSync(i18n)
  mkdirSync(join(root, 'src'))
  for (const file of [
    'config.json', 'scanKeys.cjs', 'loadConfig.cjs', 'isRuntimeVariable.cjs',
    'translateKeysHint.cjs', 'prefixedKeys.cjs', 'verify.cjs'
  ]) {
    copyFileSync(join(__dirname, file), join(i18n, file))
  }

  const fullCatalog = JSON.parse(readFileSync(join(__dirname, 'translations.json'), 'utf8'))
  const { DYNAMIC_ADDED } = require('./scanKeys.cjs')
  const keys = [...Object.keys(DYNAMIC_ADDED), 'PICKUP']
  const catalog = Object.fromEntries(keys.map(key => [key, fullCatalog[key]]))
  const catalogPath = join(i18n, 'translations.json')
  writeFileSync(join(i18n, 'glossary.json'), JSON.stringify({ PICKUP: { es: 'Recoger' } }))
  writeFileSync(join(root, 'src', 'pickup.js'), "t('PICKUP', 'Pickup')\n")

  function verify (value) {
    catalog.PICKUP.es = value
    writeFileSync(catalogPath, JSON.stringify(catalog))
    return spawnSync(process.execPath, [join(i18n, 'verify.cjs')], { cwd: root, encoding: 'utf8' })
  }

  const matching = verify('Recoger')
  assert.equal(matching.status, 0, matching.stderr)

  const regressed = verify('Levantar')
  assert.equal(regressed.status, 1, regressed.stdout + regressed.stderr)
  assert.match(regressed.stderr, /glossary mismatch for PICKUP \(es\)/)
})
