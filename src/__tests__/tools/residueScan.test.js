// redesign W0-8a (T0-30)
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { formatRatchet, loadFamilies, ratchet } from '../../../scripts/redesign/gates.mjs'
import {
  ALIASES,
  BASELINE_PATH,
  REPO_ROOT,
  ScanError,
  check,
  loadExceptions,
  loadLegacy,
  parseModule,
  scan
} from '../../../scripts/redesign/residue-scan.mjs'

const fixtureRoot = resolve(__dirname, 'fixtures/residue')
const fixture = name => resolve(fixtureRoot, name)
const run = routes => scan({ routes, root: fixtureRoot, legacyPath: fixture('legacy-modules.json') })
const ids = result => Object.fromEntries(Object.entries(result.routes).map(([path, r]) => [path, r.legacy.map(l => l.id).sort()]))

describe('residue scan: barrels (fixture)', () => {
  it('follows the imported NAME through the barrel, not the whole barrel', () => {
    // The barrel also exports Wanted, whose component imports the legacy Button, and Starred, which
    // imports a legacy package. /clean imports only Other and must see none of it.
    const result = run(['/good', '/clean', '/pkg'])
    expect(ids(result)).toEqual({
      '/good': ['legacy-button'],
      '/clean': [],
      '/pkg': ['pkg-legacy']
    })
  })

  it('reports the chains and importing files for module and package hits', () => {
    const { routes } = run(['/good', '/pkg'])
    const [hit] = routes['/good'].legacy
    expect(hit.importers).toEqual(['@/components-dashboard/src/ui/components/Wanted/index.js'])
    expect(hit.importerCount).toBe(1)
    expect(hit.chain).toEqual([
      'pages/Good/index.js',
      '@/components-dashboard/src/ui/components/Wanted/index.js',
      '@/components-dashboard/src/ui/styles/Buttons/index.js'
    ])
    const [pkg] = routes['/pkg'].legacy
    const importer = '@/components-dashboard/src/ui/components/Starred/index.js'
    expect(pkg.importers).toEqual([importer])
    expect(pkg.importerCount).toBe(1)
    expect(pkg.chain).toEqual(['pages/Pkg/index.js', importer])
  })

  it('does not enter the barrel file itself (reached files = page + the defining module + its imports)', () => {
    const result = run(['/clean'])
    expect(result.routes['/clean'].reachedFiles).toBe(2) // pages/Clean + components/Other
  })

  it('a namespace import, a dynamic import and component={X} enter the module whole', () => {
    const result = run(['/ns', '/lazy'])
    expect(ids(result)).toEqual({
      '/ns': ['legacy-button', 'pkg-legacy'],
      '/lazy': ['pkg-legacy']
    })
  })

  it('lists redirect-only routes apart and fails on an unknown route', () => {
    const result = run()
    expect(result.redirects).toEqual([{ path: '/', via: ['Redirect'] }])
    expect(Object.keys(result.routes).sort()).toEqual(['/clean', '/good', '/lazy', '/ns', '/pkg'])
    expect(() => run(['/nope'])).toThrow(ScanError)
  })
})

describe('residue scan: the gate (fixture)', () => {
  const exceptions = path => loadExceptions({ legacy: loadLegacy({ root: fixtureRoot, legacyPath: fixture('legacy-modules.json') }), exceptionsPath: path })

  it('residue not covered by an exception fails; a declared one passes', () => {
    const result = run()
    const withNone = check(result, [])
    expect(withNone.ok).toBe(false)
    expect(withNone.residue.map(r => `${r.route} ${r.legacy}`).sort()).toEqual([
      '/good legacy-button', '/lazy pkg-legacy', '/ns legacy-button', '/ns pkg-legacy', '/pkg pkg-legacy'
    ])
    const covered = check(run(['/good']), exceptions(fixture('exceptions.json')))
    expect(covered).toMatchObject({ ok: true, residue: [], stale: [] })
  })

  it('keeps a clean route below the fixture maximum and reports a regression at that limit', () => {
    const result = run(['/clean', '/good', '/pkg'])
    const comparisonDebt = Math.max(...['/good', '/pkg'].map(path => result.routes[path].legacy.length))
    expect(result.routes['/clean'].legacy.length).toBeLessThan(comparisonDebt)
    expect(result.routes['/good'].legacy.length).toBe(comparisonDebt)
    const baseline = { routes: { '/clean': [], '/good': [], '/pkg': ['pkg-legacy'] } }
    const verdict = ratchet({ result, baseline, exceptions: [], full: true })
    expect(verdict.ok).toBe(false)
    expect(verdict.regressions).toEqual([
      expect.objectContaining({ route: '/good', legacy: 'legacy-button' })
    ])
  })

  it('an exception that is no longer reachable FAILS (it expired)', () => {
    const exception = { route: '/clean', legacy: 'legacy-button', reason: 'fixture: used to be reachable' }
    const verdict = check(run(['/clean']), [exception])
    expect(verdict.ok).toBe(false)
    expect(verdict.stale).toEqual([{ route: '/clean', legacy: 'legacy-button', why: 'no longer reachable from the route' }])
  })

  it('an exception for a route that is not in App.js, or is a redirect, FAILS', () => {
    const verdict = check(run(['/clean']), [
      { route: '/gone', legacy: 'legacy-button', reason: 'x' },
      { route: '/', legacy: 'legacy-button', reason: 'x' }
    ])
    expect(verdict.stale.map(s => s.why)).toEqual(['route is not in App.js', 'route is a pure redirect'])
    expect(verdict.ok).toBe(false)
  })

  it('an exception is only judged for the routes that were scanned', () => {
    const verdict = check(run(['/clean']), exceptions(fixture('exceptions.json')))
    expect(verdict).toMatchObject({ ok: true, stale: [] })
  })

  it('a legacy entry that matches nothing fails the scanner (closed)', () => {
    expect(() => scan({ root: fixtureRoot, legacyPath: fixture('legacy-unmatched.json') })).toThrow(/ghost.*matches nothing/)
  })

  it('an exception that names an unknown legacy id fails to load', () => {
    const legacy = loadLegacy({ root: fixtureRoot, legacyPath: fixture('legacy-modules.json') })
    expect(() => loadExceptions({ legacy, exceptionsPath: fixture('legacy-modules.json') })).toThrow(ScanError)
  })
})

describe('residue scan: the real repo', () => {
  const legacyOf = (result, route, id) => result.routes[route].legacy.find(l => l.id === id)

  it('the aliases are the ones in vite.config.js', () => {
    const vite = readFileSync(resolve(REPO_ROOT, 'vite.config.js'), 'utf8')
    for (const [alias, target] of ALIASES) {
      const expected = target ? `'${alias}': resolve(__dirname, 'src/${target}')` : `'${alias}': resolve(__dirname, 'src')`
      expect(vite).toContain(expected)
    }
  })

  it('legacy-modules.json: required entries and exceptions resolve and retired IDs stay absent', () => {
    const legacy = loadLegacy()
    const legacyIds = legacy.map(l => l.id)
    expect(legacyIds).toEqual(expect.arrayContaining([
      'legacy-modal', 'legacy-confirm', 'legacy-sidebar-panel', 'pkg-meronex-icons'
    ]))
    expect(legacyIds).not.toContain('legacy-pagination')
    expect(legacyIds).not.toContain('legacy-searchbar')
    expect(() => loadExceptions({ legacy })).not.toThrow()
  })

  it('scans live Orders routes and traces real legacy hits whenever the scan finds them', () => {
    const result = scan()
    const { routes: ordersPaths, dirs: ordersDirs } = loadFamilies({ appRoutes: new Set(result.knownRoutes) }).orders
    expect(ordersPaths.length, 'no Orders routes are configured').toBeGreaterThan(0)
    for (const path of ordersPaths) {
      const route = result.routes[path]
      expect(route, `Orders route ${path} was not scanned`).toBeDefined()
      expect(route.reachedFiles, path).toBeLessThan(1000)
      expect(route.unresolved, path).toEqual([])
      const ownLegacyImporters = route.legacy
        .flatMap(hit => hit.importers)
        .filter(file => ordersDirs.some(dir => `src/${file}`.startsWith(`${dir}/`)))
      expect(ownLegacyImporters, path).toEqual([])
    }
    const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'))
    const exceptions = loadExceptions({ legacy: result.legacy })
    const verdict = ratchet({ result, baseline, exceptions, full: true })
    expect(verdict.ok, formatRatchet(verdict)).toBe(true)
    for (const route of Object.values(result.routes)) {
      // The fixture above covers both chain shapes even when the live scan has no hits.
      for (const hit of route.legacy) {
        expect(route.reachedFiles, route.path).toBeLessThan(1000)
        expect(route.unresolved, route.path).toEqual([])
        expect(hit.importerCount).toBe(hit.importers.length)
        expect(route.entries.map(entry => entry.file.replace(/^src\//, ''))).toContain(hit.chain[0])
        // Module hits terminate in a source file. Package hits end at the importing file.
        expect(hit.chain.slice(-2).some(file => hit.importers.includes(file))).toBe(true)
      }
    }
    const sidebarImporters = Object.values(result.routes).flatMap(route => legacyOf(result, route.path, 'legacy-sidebar-panel')?.importers ?? [])
    expect(sidebarImporters).not.toContain('@/components-dashboard/src/ui/src/components/Shared/SideBar/SidebarNav.jsx')
  }, 60000)

  it('every route of App.js resolves to a page or is listed as a redirect', () => {
    const result = scan({ routes: ['/orders'] })
    const resolved = Object.keys(result.routes).length + result.redirects.length
    expect(result.knownRoutes.length).toBeGreaterThan(70)
    expect(result.knownRoutes).toContain('/orders')
    expect(resolved).toBeLessThan(result.knownRoutes.length) // only /orders was scanned, plus every redirect
    const full = scan()
    expect(Object.keys(full.routes).length + full.redirects.length).toBe(full.knownRoutes.length)
    expect(full.redirects.map(r => r.path)).toContain('/settings/basic')
  }, 120000)
})

// redesign tramo B r3 (W0-PB2-01): `lazyWithReload(() => import('spec'))` is read as the import it wraps.
describe('residue scan: lazy bindings (parseModule)', () => {
  const bindingsOf = (code) => {
    const dir = mkdtempSync(join(tmpdir(), 'residue-lazy-'))
    const file = join(dir, 'App.js')
    writeFileSync(file, code)
    try { return parseModule(file).bindings } finally { rmSync(dir, { recursive: true, force: true }) }
  }

  it('reads the three shapes of a lazy page, with and without lazyWithReload', () => {
    const bindings = bindingsOf([
      "const A = lazy(() => import('./pages/A').then(m => ({ default: m.A })))",
      "const B = lazy(() => lazyWithReload(() => import('./pages/B')).then(m => ({ default: m.B })))",
      "const C = lazy(() => lazyWithReload(() => import('./pages/C')))",
      "const D = lazy(() => import('./pages/D'))"
    ].join('\n'))
    expect(Object.fromEntries(bindings)).toEqual({
      A: { spec: './pages/A', imported: 'A' },
      B: { spec: './pages/B', imported: 'B' },
      C: { spec: './pages/C', imported: 'default' },
      D: { spec: './pages/D', imported: 'default' }
    })
  })

  it('does not unwrap any other wrapper', () => {
    expect(bindingsOf("const E = lazy(() => other(() => import('./pages/E')))").size).toBe(0)
  })
})
