// redesign
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  analyze,
  buildJson,
  buildMarkdown,
  checkCoherence,
  formatCoherence,
  loadBaseline,
  ROOT,
  UI_REL,
  writeBaseline
} from '../../../scripts/redesign/design-coherence.mjs'

import { BASELINE_PATH as RESIDUE_BASELINE_PATH } from '../../../scripts/redesign/residue-scan.mjs'

const FROZEN_DIR = path.join(import.meta.dirname, 'fixtures/whatsapp-bots-calibration')

// A synthetic analyze() result, in the shape checkCoherence() reads.
const route = (overrides = {}) => ({
  path: '/a',
  family: 'orders',
  ownFiles: { count: 1, dirs: ['UI/Orders'] },
  literalCount: 0,
  literalFindings: [],
  hasProduct: true,
  legacyCount: 0,
  legacyIds: [],
  reasons: [],
  coherent: true,
  ...overrides
})
const result = (routes, sharedDebt = [], legacyImporters = {}) => ({ routes, scanned: Object.keys(routes).length, sharedDebt, legacyImporters })
const entry = (literalCount = 0, hasProduct = true, legacyCount = 0) => ({ literalCount, hasProduct, legacyCount })
const baseline = (routes = {}, sharedDebt = {}, legacyImporters = {}) => ({ routes, sharedDebt, legacyImporters })

describe('design coherence: the rule', () => {
  it('a route with own literals, no own Product import, or an own legacy import is incoherent; a clean one is not', () => {
    expect(route({ literalCount: 3, reasons: [{ kind: 'literals', count: 3 }], coherent: false }).coherent).toBe(false)
    expect(route({ hasProduct: false, reasons: [{ kind: 'no-product', count: 0 }], coherent: false }).coherent).toBe(false)
    expect(route({ legacyCount: 1, reasons: [{ kind: 'legacy', count: 1 }], coherent: false }).coherent).toBe(false)
    expect(route().coherent).toBe(true)
  })
})

describe('design coherence: checkCoherence (the gate)', () => {
  it('a route missing from the baseline must be fully coherent; an incoherent one fails, naming its reasons', () => {
    const incoherent = route({ literalCount: 5, hasProduct: false, reasons: [{ kind: 'literals', count: 5 }, { kind: 'no-product', count: 0 }], coherent: false })
    const r = checkCoherence({ baseline: baseline(), result: result({ '/a': incoherent }) })
    expect(r.ok).toBe(false)
    expect(r.violations).toEqual([{ route: '/a', kind: 'new-incoherent', reasons: incoherent.reasons }])
    expect(formatCoherence(r)).toContain('INCOHERENT /a: literals (5), no-product')
  })

  it('a route missing from the baseline passes when it actually is coherent', () => {
    const r = checkCoherence({ baseline: baseline(), result: result({ '/a': route() }) })
    expect(r.ok).toBe(true)
  })

  it('a baselined route may not get worse: more literals, more legacy, or losing its Product piece, each fails', () => {
    const base = baseline({ '/a': entry(2, true, 1) })
    expect(checkCoherence({ baseline: base, result: result({ '/a': route({ literalCount: 2, legacyCount: 1 }) }) }).ok).toBe(true)
    const moreLiterals = checkCoherence({ baseline: base, result: result({ '/a': route({ literalCount: 3, legacyCount: 1 }) }) })
    expect(moreLiterals.ok).toBe(false)
    expect(moreLiterals.violations).toEqual([{ route: '/a', kind: 'literals-up', from: 2, to: 3 }])
    const moreLegacy = checkCoherence({ baseline: base, result: result({ '/a': route({ literalCount: 2, legacyCount: 2 }) }) })
    expect(moreLegacy.violations).toEqual([{ route: '/a', kind: 'legacy-up', from: 1, to: 2 }])
    const lostProduct = checkCoherence({ baseline: base, result: result({ '/a': route({ literalCount: 2, legacyCount: 1, hasProduct: false }) }) })
    expect(lostProduct.violations).toEqual([{ route: '/a', kind: 'lost-product' }])
  })

  it('fewer literals or legacy, without updating the baseline, is not required and does not fail — but IS loose: the baseline must equal reality', () => {
    const base = baseline({ '/a': entry(5, true, 3) })
    const r = checkCoherence({ baseline: base, result: result({ '/a': route({ literalCount: 0, legacyCount: 0 }) }) })
    expect(r.ok).toBe(false) // loose, not a violation — see the next describe block for the dedicated cases
    expect(r.violations).toEqual([])
    expect(r.loose.length).toBeGreaterThan(0)
  })

  it('a baseline entry for a route no longer in src/App.js is stale', () => {
    const r = checkCoherence({ baseline: baseline({ '/gone': entry() }), result: result({ '/a': route() }) })
    expect(r.ok).toBe(false)
    expect(r.stale).toEqual(['/gone'])
    expect(formatCoherence(r)).toContain('STALE BASELINE /gone')
  })
})

// Review finding, mirrors ui-literal-guard.mjs's `loose` (commit c794fa8cd): the baseline must
// equal reality, not just bound it from above, or a hand-raised count (or a fix that forgot to
// lower it) passes silently.
describe('design coherence: checkCoherence — loose (baseline better than reality)', () => {
  it('a route metric baselined above reality is loose: literalCount, legacyCount, and hasProduct recorded false while it is now true', () => {
    const literals = checkCoherence({ baseline: baseline({ '/a': entry(5, true, 0) }), result: result({ '/a': route({ literalCount: 2 }) }) })
    expect(literals.ok).toBe(false)
    expect(literals.loose).toEqual([{ kind: 'route-loose', route: '/a', metric: 'literalCount', allowed: 5, found: 2 }])

    const legacy = checkCoherence({ baseline: baseline({ '/a': entry(0, true, 4) }), result: result({ '/a': route({ legacyCount: 1 }) }) })
    expect(legacy.loose).toEqual([{ kind: 'route-loose', route: '/a', metric: 'legacyCount', allowed: 4, found: 1 }])

    const product = checkCoherence({ baseline: baseline({ '/a': entry(0, false, 0) }), result: result({ '/a': route({ hasProduct: true }) }) })
    expect(product.loose).toEqual([{ kind: 'route-loose', route: '/a', metric: 'hasProduct', allowed: false, found: true }])
    expect(formatCoherence(product)).toContain('LOOSE /a: hasProduct baseline says false but found true')
  })

  it('a shared-debt piece baselined above its real literal count is loose', () => {
    const base = baseline({}, { 'UI/Shared/UI': 50 })
    const r = checkCoherence({ baseline: base, result: result({}, [{ piece: 'UI/Shared/UI', kind: 'file', routes: ['/a'], count: 10 }]) })
    expect(r.ok).toBe(false)
    expect(r.loose).toEqual([{ kind: 'shared-debt-loose', piece: 'UI/Shared/UI', allowed: 50, found: 10 }])
    expect(formatCoherence(r)).toContain('LOOSE shared UI/Shared/UI: baseline says 50 but found 10')
  })

  it('a legacy id\'s baselined importer listing a file that no longer imports it directly is loose, even if the id reaches zero files now', () => {
    const gone = checkCoherence({
      baseline: baseline({}, {}, { 'legacy-button': ['UI/Stores/Old/index.js', 'UI/Stores/Still/index.js'] }),
      result: result({}, [], { 'legacy-button': ['UI/Stores/Still/index.js'] })
    })
    expect(gone.ok).toBe(false)
    expect(gone.loose).toEqual([{ kind: 'legacy-importer-loose', legacy: 'legacy-button', files: ['UI/Stores/Old/index.js'] }])

    const allGone = checkCoherence({
      baseline: baseline({}, {}, { 'legacy-modal': ['UI/Stores/Old/index.js'] }),
      result: result({}, [], {})
    })
    expect(allGone.loose).toEqual([{ kind: 'legacy-importer-loose', legacy: 'legacy-modal', files: ['UI/Stores/Old/index.js'] }])
    expect(formatCoherence(allGone)).toContain('LOOSE legacy legacy-modal: UI/Stores/Old/index.js no longer import it directly')
  })

  it('an exactly-matching baseline is neither a violation nor loose', () => {
    const base = baseline({ '/a': entry(2, true, 1) }, { p: 5 }, { 'legacy-x': ['f.js'] })
    const r = checkCoherence({
      baseline: base,
      result: result({ '/a': route({ literalCount: 2, legacyCount: 1 }) }, [{ piece: 'p', kind: 'file', routes: ['/a'], count: 5 }], { 'legacy-x': ['f.js'] })
    })
    expect(r.ok).toBe(true)
    expect(r.loose).toEqual([])
  })
})

// One full analyze() (a full scan() of every route; exclusivity needs it regardless of which
// routes a caller wants) feeds every real-repo assertion below instead of each test paying for
// its own ~7s scan — keeps this file's runtime close to a single `pnpm redesign:coherence` run.
describe('design coherence: the real repository', () => {
  let full
  beforeAll(() => { full = analyze({}) }, 30000)

  it('passes today with its committed baseline, and it is not loose (equals reality exactly)', () => {
    const r = checkCoherence({ result: full })
    expect(formatCoherence(r)).toMatch(/design-coherence: OK/)
    expect(r.ok).toBe(true)
    expect(r.loose).toEqual([])
    expect(r.scanned).toBeGreaterThan(50)
  })

  it('writeBaseline is idempotent against the committed baseline (no raise, no drop)', () => {
    const before = loadBaseline()
    const w = writeBaseline()
    expect(w.ok).toBe(true)
    expect(w.baseline).toEqual(before)
  }, 30000)

  // calibration: every older gate passed /connect/whatsapp-bots, yet its own files held
  // ~490 literal findings and imported legacy pieces. added the first Shared/Product
  // pieces (the brand quick-create), so `no-product` was gone, but the route still read as
  // incoherent; WhatsAppBots is UI/Connect/WhatsAppBots, exclusive to this route, so none of it is
  // "shared debt" dressing up as the route's fault. redesigned the real folder, so the
  // case runs on a frozen copy of it (fixtures/whatsapp-bots-calibration/README.md) put back into a
  // temporary copy of src/: the same analyze(), the same assertions.
  describe('calibration on the frozen WhatsApp bots folder', () => {
    let frozen
    let tmp
    beforeAll(() => {
      // A root of symlinks to the real repo, with real directories only along the path to the
      // frozen folder, so nothing big is copied and every other file stays the live one.
      tmp = mkdtempSync(path.join(tmpdir(), 'design-coherence-calibration-'))
      const chain = ['src', ...UI_REL.split('/'), 'Connect', 'WhatsAppBots']
      let real = ROOT
      let fake = tmp
      for (const segment of chain) {
        for (const entry of readdirSync(real)) {
          if (entry === segment || (real === ROOT && entry === 'package.json')) continue
          symlinkSync(path.join(real, entry), path.join(fake, entry))
        }
        real = path.join(real, segment)
        fake = path.join(fake, segment)
        mkdirSync(fake)
      }
      // families.json globs the Connect tests and a glob does not walk symlinked folders: the real tests come along.
      cpSync(path.join(real, '__tests__'), path.join(fake, '__tests__'), { recursive: true })
      for (const name of readdirSync(FROZEN_DIR).filter(n => n.endsWith('.js.txt'))) {
        copyFileSync(path.join(FROZEN_DIR, name), path.join(fake, name.slice(0, -'.txt'.length)))
      }
      // Resolve the retired Pagination binding in the temporary copy used by the static scan.
      const fixtureIndex = path.join(fake, 'index.js')
      const imports = "import { NotFoundSource } from '../../Shared'\nimport { Pagination } from '../../Shared/Product/Pagination'"
      writeFileSync(fixtureIndex, readFileSync(fixtureIndex, 'utf8').replace(
        "import { NotFoundSource, Pagination } from '../../Shared'",
        imports
      ))
      // Keep the legacy package used by this calibration at the fixture's c6ccf39fe version.
      const legacyPath = path.join(tmp, 'legacy-modules.json')
      writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({
        dependencies: { 'react-loading-skeleton': '3.3.1' }
      }))
      writeFileSync(legacyPath, JSON.stringify([{
        id: 'pkg-react-loading-skeleton',
        match: 'react-loading-skeleton',
        reason: 'Third-party loading skeletons outside Shared/Product'
      }]))
      frozen = analyze({ routes: ['/connect/whatsapp-bots'], root: tmp, legacyPath })
    }, 60000)
    afterAll(() => { if (tmp) rmSync(tmp, { recursive: true, force: true }) })

    it('calibration: /connect/whatsapp-bots is incoherent as literals + legacy', () => {
      const r = frozen.routes['/connect/whatsapp-bots']
      expect(r.coherent).toBe(false)
      expect(r.literalCount).toBeGreaterThan(100)
      expect(r.hasProduct).toBe(true)
      expect(r.ownFiles.dirs).toContain('UI/Connect/WhatsAppBots')
      expect(r.legacyIds).toContain('pkg-react-loading-skeleton')
      expect(frozen.legacyImporters['pkg-react-loading-skeleton']).toContain(`${UI_REL}/Connect/WhatsAppBots/index.js`)
      expect(r.reasons.map(x => x.kind)).toEqual(expect.arrayContaining(['literals', 'legacy']))

      const check = checkCoherence({ baseline: baseline(), result: { routes: { '/connect/whatsapp-bots': r }, scanned: 1, sharedDebt: [], legacyImporters: {} } })
      expect(check.ok).toBe(false)
      const violation = check.violations.find(v => v.route === '/connect/whatsapp-bots')
      expect(violation.kind).toBe('new-incoherent')
      expect(formatCoherence(check)).toMatch(/INCOHERENT \/connect\/whatsapp-bots: .*literals.*legacy/)
    })
  })

  // Negative calibration (item 4): a route the owner believes is already redesigned
  // must be coherent BY ITS OWN FILES once shared chrome and Shared/Product are excluded.
  // /stores/devices genuinely is: own files = UI/Stores/BusinessDeviceListing + BusinessDeviceDetail
  // + its controllers and page, all token-based, all importing Shared/Product, no legacy import.
  it('a genuinely redesigned route is coherent by its own files: /stores/devices', () => {
    const r = full.routes['/stores/devices']
    expect(r.coherent, JSON.stringify(r.reasons)).toBe(true)
    expect(r.hasProduct).toBe(true)
    expect(r.ownFiles.count).toBeGreaterThan(0)
  })

  // made /orders coherent by its own files (its sub-pieces are on tokens and Product, no direct legacy import).
  // The result of that issue, not a tuned rule:
  it('/orders is coherent by its own files after ', () => {
    const r = full.routes['/orders']
    expect(r.coherent, JSON.stringify(r.reasons)).toBe(true)
    expect(r.hasProduct).toBe(true)
    expect(r.literalFindings).toEqual([])
    expect(r.reasons).toEqual([])
  })

  // made the three Connect routes coherent by their own files: InfoHelpBox is on Product Dialog and Button with
  // tokens in its own css, and the third-party brand colours of the importers are --od-x-importer-* tokens.
  it.each(['/connect/importers', '/connect/pos-menu', '/connect/sales-channels'])('%s is coherent by its own files after ', (routePath) => {
    const r = full.routes[routePath]
    expect(r.coherent, JSON.stringify(r.reasons)).toBe(true)
    expect(r.hasProduct).toBe(true)
    expect(r.literalFindings).toEqual([])
    expect(r.legacyCount).toBe(0)
  })

  // The other candidates the owner named still fail by their OWN files, for real, nameable
  // reasons that are not shared-chrome mislabeling. Verified by hand (not tuned away):
  //   (/connect/sales-channels left this list in . /orders left it in its own sub-pieces moved to tokens and Product.
  //     /delivery/drivers-list left it in DriversAdvancedLogs and DriverGroupSetting moved to tokens and Product.
  //     /stores/brand and /my-products/dashboard left it in their My Products
  //     website editor moved to tokens and Product. Each keeps one finding, the hex example in the
  //     t() default of Builder/utils.js BUILDER_ERROR_COLOR, a guard false positive fixes.)
  //   (/connect/sales-channels left it in ; /drivers-dashboard, /all-in-one, /appointments and
  //     /deliveries in to each is coherent by its own files now.)
  // None of this is shared/common code leaking into the route: every file above is genuinely
  // under that route's own family dirs. Left to the owner to decide whether these count as
  // "redesigned" (if so, the sub-pieces named above are the real remaining work, not a rule bug).
  // The route is not fixed: every route that leaves the list above would make a named one fail. It is taken from the scan, the first
  // (by path) that is incoherent by its own files with a finding in a file of its own and both reasons, so the test goes on
  // proving that a real route fails for nameable reasons. If none is left, the rule has nothing live to calibrate on: say so.
  // no live route keeps legacy imports of its own any more, so the live case asks for literals only;
  // the legacy reason stays covered by the frozen WhatsApp calibration above.
  it('a route of the scan still fails by its own files today: a literal finding in a file of its own, with the literals reason', () => {
    const [routePath, r] = Object.entries(full.routes)
      .filter(([, x]) => !x.coherent && x.literalFindings.length > 0 && x.reasons.some(reason => reason.kind === 'literals'))
      .sort(([a], [b]) => a.localeCompare(b))[0] ?? []
    expect(r, 'no route of the scan is incoherent by literals of its own any more: pick another live reference or a fixture').toBeDefined()
    expect(r.coherent, routePath).toBe(false)
    expect(r.literalFindings[0].file, `${routePath}: a finding names the file it is in`).toEqual(expect.stringMatching(/\.(js|jsx|css)$/))
    // the finding hangs from one of the directories the scan gives as the route's own (ownFiles.dirs uses the UI/, C/ and PAGES/ short forms)
    const fromShort = dir => dir.replace(/^UI\//, `${UI_REL}/`).replace(/^C\//, '@/components-dashboard/src/components/').replace(/^PAGES\//, 'pages/')
    expect(r.ownFiles.dirs.some(dir => r.literalFindings[0].file.startsWith(`${fromShort(dir)}/`)), `${routePath}: ${r.literalFindings[0].file} is not under ${r.ownFiles.dirs}`).toBe(true)
    expect(r.reasons.map(x => x.kind)).toEqual(expect.arrayContaining(['literals']))
  })

  it('buildMarkdown and buildJson are deterministic, and the JSON has the per-route shape of item 3', () => {
    expect(buildMarkdown(full, '2026-01-01')).toBe(buildMarkdown(full, '2026-01-01'))
    expect(buildJson(full, '2026-01-01')).toEqual(buildJson(full, '2026-01-01'))
    const md = buildMarkdown(full, '2026-01-01')
    expect(md).toContain('/connect/whatsapp-bots')
    expect(md).toContain('| Route | Family |')
    expect(md).toContain('## Shared debt')
    const json = buildJson(full, '2026-01-01')
    expect(json.totalRoutes).toBe(full.scanned)
    for (const r of json.routes) {
      expect(Object.keys(r).sort()).toEqual(['coherent', 'family', 'ownFiles', 'reasons', 'route'].sort())
      expect(r.ownFiles).toHaveProperty('count')
      expect(r.ownFiles).toHaveProperty('dirs')
    }
    expect(Array.isArray(json.sharedDebt)).toBe(true)
  })

  it('matches the legacy shared debt to the residue baseline in both directions', () => {
    const residue = JSON.parse(readFileSync(RESIDUE_BASELINE_PATH, 'utf8'))
    const reaching = new Map()
    for (const [routePath, ids] of Object.entries(residue.routes)) {
      for (const id of ids) {
        if (!reaching.has(id)) reaching.set(id, [])
        reaching.get(id).push(routePath)
      }
    }
    const expected = new Map([...reaching].map(([id, routes]) => [id, { routes: routes.sort(), count: routes.length }]))
    const legacy = full.sharedDebt.filter(debt => debt.kind === 'legacy')
    expect(legacy).toHaveLength(expected.size)
    expect(new Map(legacy.map(({ piece, routes, count }) => [piece, { routes, count }]))).toEqual(expected)
  })

  it('matches the file shared debt to the coherence baseline and ranks shared pieces by route count', () => {
    const files = full.sharedDebt.filter(debt => debt.kind === 'file')
    const expected = loadBaseline().sharedDebt
    expect(files).toHaveLength(Object.keys(expected).length)
    expect(Object.fromEntries(files.map(({ piece, count }) => [piece, count]))).toEqual(expected)
    expect(full.sharedDebt.filter(debt => debt.kind !== 'legacy' && debt.kind !== 'file')).toEqual([])
    // Sorted by number of routes, descending.
    for (let i = 1; i < full.sharedDebt.length; i += 1) {
      expect(full.sharedDebt[i - 1].routes.length).toBeGreaterThanOrEqual(full.sharedDebt[i].routes.length)
    }
  })
})
