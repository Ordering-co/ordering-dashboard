// redesign
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { GatesError, checkOwnership, formatOwnership, loadFamilies } from '../../../scripts/redesign/gates.mjs'

const UI = 'src/@/components-dashboard/src/ui/src/components'
const PAGES = 'src/pages'
const repoRoot = resolve(__dirname, '../../..')

// Whole: owned bare, like UI/Shared (every subdirectory beneath it is covered). Stores: split
// per-child, like the real UI/Stores (each child needs its own owner). Leaf: a top-level
// directory with no subdirectories at all, like AiAgentsUpgradeModal.
function mktree () {
  const root = mkdtempSync(join(tmpdir(), 'family-ownership-'))
  const touch = dir => { mkdirSync(join(root, dir), { recursive: true }); writeFileSync(join(root, dir, 'index.js'), 'export default {}\n') }
  touch(`${UI}/Whole`)
  touch(`${UI}/Whole/SubOfWhole`)
  touch(`${UI}/Stores/Owned`)
  touch(`${UI}/Stores/NotOwned`)
  touch(`${UI}/Leaf`)
  touch(`${PAGES}/NotOwnedPage`)
  return root
}

const writeAllow = (root, allow) => {
  const file = join(root, 'allow.json')
  writeFileSync(file, JSON.stringify(allow))
  return file
}

const families = () => ({
  stores: { dirs: [`${UI}/Stores/Owned`] },
  shell: { dirs: [`${UI}/Whole`] }
})

describe('family ownership: a fixture tree', () => {
  let root
  afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }) })

  it('a bare-owned top directory covers every subdirectory beneath it; an unowned child does not', () => {
    root = mktree()
    const allowPath = writeAllow(root, [
      { dir: `${UI}/Leaf`, reason: 'fixture: a leaf with no family' },
      { dir: `${PAGES}/NotOwnedPage`, reason: 'fixture: a page with no family' }
    ])
    const r = checkOwnership({ families: families(), root, allowPath })
    expect(r.ok).toBe(false)
    expect(r.violations).toEqual([`${UI}/Stores/NotOwned`])
    expect(formatOwnership(r)).toContain(`UNOWNED ${UI}/Stores/NotOwned`)
    // UI/Whole/SubOfWhole never shows up: the bare "UI/Whole" entry owns it transitively.
    expect(formatOwnership(r)).not.toContain('SubOfWhole')
  })

  it('passes once every gap is in the allowlist', () => {
    root = mktree()
    const allowPath = writeAllow(root, [
      { dir: `${UI}/Leaf`, reason: 'fixture' },
      { dir: `${PAGES}/NotOwnedPage`, reason: 'fixture' },
      { dir: `${UI}/Stores/NotOwned`, reason: 'fixture' }
    ])
    const r = checkOwnership({ families: families(), root, allowPath })
    expect(r.ok, formatOwnership(r)).toBe(true)
    expect(r.allowed.sort()).toEqual([`${UI}/Leaf`, `${UI}/Stores/NotOwned`, `${PAGES}/NotOwnedPage`].sort())
  })

  it('an allowlist entry for a directory that is owned, or gone, fails as stale', () => {
    root = mktree()
    const allowPath = writeAllow(root, [
      { dir: `${UI}/Leaf`, reason: 'fixture' },
      { dir: `${PAGES}/NotOwnedPage`, reason: 'fixture' },
      { dir: `${UI}/Stores/NotOwned`, reason: 'fixture' },
      { dir: `${UI}/Stores/Owned`, reason: 'fixture: wrong, this one is owned' },
      { dir: `${UI}/GoneNow`, reason: 'fixture: this directory does not exist' }
    ])
    const r = checkOwnership({ families: families(), root, allowPath })
    expect(r.ok).toBe(false)
    expect(r.stale.sort()).toEqual([`${UI}/GoneNow`, `${UI}/Stores/Owned`])
  })

  it('fails closed on an invalid allowlist (missing reason, duplicate entry)', () => {
    root = mktree()
    const noReason = writeAllow(root, [{ dir: `${UI}/Leaf` }])
    expect(() => checkOwnership({ families: families(), root, allowPath: noReason })).toThrow(/missing "reason"/)
    const dup = writeAllow(root, [{ dir: `${UI}/Leaf`, reason: 'a' }, { dir: `${UI}/Leaf`, reason: 'b' }])
    expect(() => checkOwnership({ families: families(), root, allowPath: dup })).toThrow(GatesError)
  })
})

describe('family ownership: the real repository', () => {
  const allowPath = resolve(repoRoot, 'scripts/redesign/ownership-allow.json')

  it('passes today with its small frozen allowlist', () => {
    const r = checkOwnership({ families: loadFamilies() })
    expect(r.violations, formatOwnership(r)).toEqual([])
    expect(r.stale, formatOwnership(r)).toEqual([])
    expect(r.allowed.length).toBeGreaterThan(0)
  })

  it('every real entry is load-bearing: removing it turns the guard red, naming that directory', () => {
    const allow = JSON.parse(readFileSync(allowPath, 'utf8'))
    const families = loadFamilies()
    const dir = mkdtempSync(join(tmpdir(), 'ownership-mutate-'))
    allow.forEach((removed, index) => {
      const tmp = join(dir, `${index}.json`)
      writeFileSync(tmp, JSON.stringify(allow.filter((_, i) => i !== index)))
      expect(checkOwnership({ families, allowPath: tmp }).violations).toContain(removed.dir)
    })
    rmSync(dir, { recursive: true, force: true })
  })
})
