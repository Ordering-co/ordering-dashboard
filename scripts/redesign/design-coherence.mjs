// redesign
/**
 * Per-ROUTE design coherence check. The existing gates judge pieces of a route (the residue
 * ratchet judges legacy imports; the literal guards judge a file in isolation), but none of them
 * asks the combined question a reviewer actually cares about: does this route's OWN code look
 * designed? /connect/whatsapp-bots is the calibration case: every existing gate passes it today,
 * yet Connect/WhatsAppBots/WhatsAppBotTranslations.styles.js alone has ~184 literal px/hex
 * findings and nothing under that route's own code imports a Shared/Product piece.
 *
 * First cut judged every file a route's import graph reaches, own or not. That double-counted
 * shared debt against every route that happens to reach it (legacy-button alone reached 38 of 64
 * routes through the shared shell chrome) and marked already-redesigned routes like /orders
 * incoherent for debt that is not theirs. This version judges a route by its OWN files only — the
 * owner's decision after seeing that split: panels, modals and subscreens a route itself reaches
 * ARE that route's real debt, kept in the verdict, just tagged "sub" (see "main vs sub" below) so
 * a reviewer can tell first-level code from a nested screen without changing the verdict.
 *
 *   (a) a file under the dirs the route's family owns in families.json, or
 *   (b) a file reached by this route and NO OTHER route (genuinely route-specific, even if it
 *       sits outside any family's listed dirs).
 *
 * Shared/Product and the shell family's dirs are never "own" (they are the shared, supposedly
 * clean, foundation every route draws on) — unless the route itself belongs to the shell family,
 * which today never happens (shell mounts every route but owns none exclusively; see
 * scripts/redesign/gates.mjs loadFamilies). (a) and (b) both still require the route to actually
 * reach the file; a family owning many routes (stores, catalog…) does not make every file under
 * its dirs "own" for EVERY one of those routes unless that specific route's graph reaches it.
 *
 * Reuses residue-scan.mjs's route import graph (scan(), check()): no second walker. Exclusivity
 * (b) needs every route's reachability, so analyze() always runs a full scan() even when the
 * caller asks for one route; `routes` only filters which routes are reported and fed into the
 * shared-debt aggregation below. The '/' route is excluded everywhere (routes list, report,
 * shared debt): it is a redirect gate, not a page to judge.
 *
 *   - literal findings (scripts/product-ui/literal-guard.mjs's scanSource) in own .js/.jsx/.css
 *     files under the UI tree (excluding __tests__ and .test./.spec. files);
 *   - Product: some own file's import statement resolves into Shared/Product directly (reuses
 *     orders-import-guard.mjs's extractImports/resolveSpecifier; being reachable through some
 *     OTHER file's import is not enough — that is shared debt, not this route's own usage);
 *   - legacy: a legacy module (scripts/redesign/legacy-modules.json) directly imported by an own
 *     file, post-exception (the same verdict the residue ratchet uses).
 * A route is INCOHERENT when it has any own literal finding, OR no own file uses Product, OR an
 * own file directly imports a legacy module.
 *
 * Main vs sub: every own file this check names (a literal finding, or a file that directly
 * imports a legacy module) is tagged `level: 'main' | 'sub'`. This is informational — it never
 * changes the verdict — so a reviewer can see "is this the page itself, or a panel/modal/subscreen
 * it opens" at a glance. The heuristic is deliberately cheap (a path check, not a walk of the
 * import chain from the page): a file is "sub" when its own path contains a segment matching
 * GATE_RE (Panel, Modal, Dialog, Sheet, Drawer, SideBar/Sidebar, Details(?), Form, Wizard, Create,
 * Add, Edit — the component-naming convention this codebase already uses for that kind of
 * screen); anything else is "main". shortcut: a nested helper with a plain name used only inside
 * such a screen (e.g. a bare "Selector" folder) is not caught by its own path and reads as
 * "main"; upgrade to walking the real import chain from the page (residue-scan's `chainTo`-style
 * parent map) if that distinction ever needs to be exact rather than a quick signal.
 *
 * Shared debt: every file that is NOT own for some route that reaches it, grouped by its
 * directory (one level up from the file; "UI/Shared/SideBar", …), plus every legacy module id
 * with the routes that reach it at all (own or not — that reachability already exists in the
 * residue ratchet; this view just surfaces it per piece instead of per route). Noise is dropped:
 * a piece with a literal count of 0 (clean shared code — most of it), and any piece that is pure
 * context/utils infrastructure (a path segment of "context", "contexts" or "utils"; it has no
 * markup to be incoherent about). Each entry carries every route reaching it and a `count`: for a
 * file-group (`kind: 'file'`), the total literal findings in the files that make it up (a
 * property of the files, not of any one route); for a legacy id (`kind: 'legacy'`), the number of
 * routes reaching it (a package reference has no literal count). Sorted by `routes.length`
 * either way, so the ranking always means "how many routes this piece touches."
 *
 * Closing the shared-debt hole (a red/green probe found it): a NEW file in an unowned folder,
 * reached by more than one route, is "shared" by definition above and was not checked by
 * anything — not the per-route ratchet (not own to any route), not the per-file ui-literal-guard
 * (covers component folders broadly, but a genuinely new, never-baselined shared file
 * with findings already fails THAT guard; this is the backstop for shared DEBT specifically, by
 * piece rather than by file). Two more ratchets on the SAME baseline close it, cheaply (no new
 * scanning, both read data this file already computed):
 *   - sharedDebt: a `kind: 'file'` piece's literal count may never rise, and a new piece (not in
 *     the baseline) with count > 0 fails outright. `kind: 'legacy'` pieces are not ratcheted here
 *     (their count is a route tally, not a debt measure) — the next point covers them precisely.
 *   - legacyImporters: for every legacy id, the FULL set of UI files (own or shared, any route)
 *     that import it directly may never grow; a file importing it for the first time fails,
 *     named explicitly. This is what actually catches the probe: Shared/Modal gets a brand-new
 *     direct importer the moment the probe file exists, regardless of which route(s) reach it.
 *
 * Baseline (scripts/redesign/design-coherence-baseline.json): { routes: { [path]: { literalCount,
 * hasProduct, legacyCount } }, sharedDebt: { [piece]: count } (kind: 'file' pieces only),
 * legacyImporters: { [id]: file[] } }. A route missing from `routes` must be fully coherent (no
 * grace for a route nobody has looked at yet). `--write-baseline` refuses to raise any count,
 * drop hasProduct from true to false, add a new shared-debt piece with findings, or add a new
 * legacy importer — unless the committed baseline is empty (the one-time seed, same rule as
 * ui-literal-baseline.json).
 *
 * The baseline must equal reality, not just bound it (review finding, mirrors the `loose` check
 * ui-literal-guard.mjs added, commit c794fa8cd): a metric BETTER than reality — a route's
 * literalCount/legacyCount above the real finding, hasProduct recorded false while an own file
 * now imports Product, a shared-debt piece's count above the real literal total, or a legacy id's
 * baselined importer set containing a file that no longer imports it directly — fails as "loose"
 * too, with the same fix (`--write-baseline`). Otherwise a hand-raised count, or a fix whose
 * author forgot to lower the baseline, would pass silently forever.
 *
 * CLI: node scripts/redesign/design-coherence.mjs [--check | --write-baseline | --report [md] [json]]
 * API: analyze({ routes?, root?, legacyPath? }), checkCoherence({ baseline?, result?, root? }),
 *      writeBaseline({ root?, baselinePath? }), buildMarkdown(result, generatedAt), buildJson(result, generatedAt)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadFamilies } from './gates.mjs'
import { extractImports, resolveSpecifier } from './orders-import-guard.mjs'
import { check as checkResidue, loadExceptions, loadLegacy, scan } from './residue-scan.mjs'
import { scanSource } from '../product-ui/literal-guard.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(HERE, '../..')
export const BASELINE_PATH = path.join(HERE, 'design-coherence-baseline.json')
export const REPORT_MD_PATH = path.resolve(ROOT, 'docs/DESIGN_COHERENCE_AUDIT.md')
export const REPORT_JSON_PATH = path.resolve(ROOT, 'docs/design-coherence-audit.json')
// Relative to src/ (how residue-scan's ctx.rel() reports files).
export const UI_REL = '@/components-dashboard/src/ui/src/components'
export const PRODUCT_REL = `${UI_REL}/Shared/Product`
const CONTROLLERS_REL = '@/components-dashboard/src/components'
const PAGES_REL = 'pages'
// Repo-root-relative (how families.json's expanded dirs and orders-import-guard's resolver report files).
const PRODUCT_FULL = `src/${PRODUCT_REL}`
// A redirect gate, not a page; excluded from routes, the report and shared debt everywhere.
const EXCLUDED_ROUTE = '/'

const SCANNED_EXT = /\.(?:js|jsx|css)$/
const TEST_FILE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[jt]sx?$/
const underUi = file => file === UI_REL || file.startsWith(`${UI_REL}/`)
const underProduct = file => file === PRODUCT_REL || file.startsWith(`${PRODUCT_REL}/`)
const fullOf = relToSrc => `src/${relToSrc}`
const underAny = (full, dirs) => dirs.some(d => full === d || full.startsWith(`${d}/`))

// "UI/Shared/SideBar", "C/Messages", "PAGES/OrdersList", or the raw path for anything else (e2e specs, utils…).
const shortPrefix = relToSrc => {
  if (underUi(relToSrc)) return `UI/${relToSrc.slice(UI_REL.length + 1)}`
  if (relToSrc === CONTROLLERS_REL || relToSrc.startsWith(`${CONTROLLERS_REL}/`)) return `C/${relToSrc.slice(CONTROLLERS_REL.length + 1)}`
  if (relToSrc === PAGES_REL || relToSrc.startsWith(`${PAGES_REL}/`)) return `PAGES/${relToSrc.slice(PAGES_REL.length + 1)}`
  return relToSrc
}
// The directory one level up from the file, in the short form above.
const dirOf = relToSrc => {
  const short = shortPrefix(relToSrc)
  const at = short.lastIndexOf('/')
  return at === -1 ? short : short.slice(0, at)
}

// "main vs sub" — see the header. A path check, not a chain walk: cheap, and documented there.
const GATE_RE = /(Panel|Modal|Dialog|Sheet|Drawer|SideBar|Sidebar|Details?|Form|Wizard|Create|Add|Edit)/
const levelOf = file => (GATE_RE.test(shortPrefix(file)) ? 'sub' : 'main')

// Shared-debt noise: no findings at all, or pure context/utils infrastructure (no markup to judge).
const NOISE_SEGMENT = /^(contexts?|utils)$/i
const isNoisyPiece = piece => piece.split('/').some(seg => NOISE_SEGMENT.test(seg))

const topFiles = (findings, n = 3) => {
  const counts = new Map()
  for (const f of findings) counts.set(f.file, (counts.get(f.file) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([file, count]) => ({ file, count, level: levelOf(file) }))
}

/**
 * -> { routes: { [path]: { path, family, ownFiles: { count, dirs }, literalCount,
 *      literalFindings, hasProduct, legacyCount, legacyIds, reasons, coherent } }, scanned,
 *      sharedDebt: [{ piece, kind, routes, count }], legacyImporters: { [id]: file[] } }
 */
export function analyze ({ routes, root = ROOT, legacyPath } = {}) {
  // Exclusivity (b) needs every route's reachability, so this is always a full scan; `routes`
  // only filters what gets reported and what feeds the shared-debt aggregation below.
  const result = scan({ root, legacyPath })
  const legacy = loadLegacy({ root, legacyPath })
  const exceptions = loadExceptions({ legacy })
  const verdict = checkResidue(result, exceptions)
  const families = loadFamilies({ root })
  const shellDirs = families.shell.dirs

  const ownerFamily = routePath => {
    for (const f of Object.values(families)) {
      if (f.name === 'shell') continue // mounts every route; never a route's exclusive owner (see loadFamilies)
      if (f.routes.includes(routePath)) return f.name
    }
    return null
  }

  // file (relative to src/) -> Set(route paths) that reach it, across the WHOLE app. Also the
  // GLOBAL, unfiltered-by-exception direct importers of each legacy id (closes the shared-debt
  // hole — see the header): both come from the same pass over every route, no extra scanning.
  const reachedByRoutes = new Map()
  const legacyImportersAll = new Map() // id -> Set(UI file)
  for (const r of Object.values(result.routes)) {
    for (const file of r.files) {
      if (!reachedByRoutes.has(file)) reachedByRoutes.set(file, new Set())
      reachedByRoutes.get(file).add(r.path)
    }
    for (const hit of r.legacy) {
      if (!legacyImportersAll.has(hit.id)) legacyImportersAll.set(hit.id, new Set())
      for (const imp of hit.importers) if (underUi(imp)) legacyImportersAll.get(hit.id).add(imp)
    }
  }
  const legacyImporters = {}
  for (const [id, files] of legacyImportersAll) legacyImporters[id] = [...files].sort()

  const textCache = new Map()
  const textOf = relToSrc => {
    if (!textCache.has(relToSrc)) {
      const abs = path.join(root, 'src', relToSrc)
      textCache.set(relToSrc, existsSync(abs) ? readFileSync(abs, 'utf8') : null)
    }
    return textCache.get(relToSrc)
  }
  const literalCache = new Map()
  const literalsOf = relToSrc => {
    if (!underUi(relToSrc) || !SCANNED_EXT.test(relToSrc) || TEST_FILE.test(relToSrc)) return []
    if (!literalCache.has(relToSrc)) {
      const text = textOf(relToSrc)
      literalCache.set(relToSrc, text === null ? [] : scanSource(text, relToSrc))
    }
    return literalCache.get(relToSrc)
  }
  const importsProduct = relToSrc => {
    const text = textOf(relToSrc)
    if (text === null) return false
    const full = fullOf(relToSrc)
    for (const { specifier } of extractImports(text)) {
      const target = resolveSpecifier(full, specifier)
      if (target && (target === PRODUCT_FULL || target.startsWith(`${PRODUCT_FULL}/`))) return true
    }
    return false
  }

  const wantedPaths = (routes ?? Object.keys(result.routes)).filter(p => p !== EXCLUDED_ROUTE).sort()
  const sharedFiles = new Map() // dir -> { routes: Set, files: Set }
  const sharedLegacy = new Map() // legacy id -> Set(routes)
  const addSharedFile = (dir, routePath, file) => {
    if (!sharedFiles.has(dir)) sharedFiles.set(dir, { routes: new Set(), files: new Set() })
    const info = sharedFiles.get(dir)
    info.routes.add(routePath)
    info.files.add(file)
  }

  const out = {}
  for (const routePath of wantedPaths) {
    const route = result.routes[routePath]
    if (!route) continue // a redirect-only route has no page to judge

    const family = ownerFamily(routePath)
    const famDirs = family && families[family] ? families[family].dirs : []
    const isShellRoute = family === 'shell' // never true today; kept so a future shell route is handled correctly

    const own = []
    for (const file of route.files) {
      const full = fullOf(file)
      if (underProduct(file) || (!isShellRoute && underAny(full, shellDirs))) {
        addSharedFile(dirOf(file), routePath, file)
        continue
      }
      if (underAny(full, famDirs) || (reachedByRoutes.get(file)?.size ?? 0) === 1) own.push(file)
      else addSharedFile(dirOf(file), routePath, file)
    }
    const ownSet = new Set(own)

    const literalFindings = []
    for (const file of own) for (const finding of literalsOf(file)) literalFindings.push({ file, level: levelOf(file), ...finding })
    const hasProduct = own.some(importsProduct)

    const exceptedIds = new Set(verdict.residue.filter(r => r.route === routePath).map(r => r.legacy))
    const legacyOwn = []
    const legacyOwnFiles = new Map() // own importer file -> Set(legacy id) it imports directly
    for (const hit of route.legacy) {
      if (!exceptedIds.has(hit.id)) continue // excepted: not residue, never counted (own or shared)
      if (!sharedLegacy.has(hit.id)) sharedLegacy.set(hit.id, new Set())
      sharedLegacy.get(hit.id).add(routePath)
      const ownImporters = hit.importers.filter(imp => ownSet.has(imp))
      if (!ownImporters.length) continue
      legacyOwn.push({ id: hit.id, importerCount: ownImporters.length })
      for (const f of ownImporters) {
        if (!legacyOwnFiles.has(f)) legacyOwnFiles.set(f, new Set())
        legacyOwnFiles.get(f).add(hit.id)
      }
    }

    const reasons = []
    if (literalFindings.length) reasons.push({ kind: 'literals', count: literalFindings.length, topFiles: topFiles(literalFindings) })
    if (!hasProduct) reasons.push({ kind: 'no-product', count: 0, topFiles: [] })
    if (legacyOwn.length) {
      const legacyTopFiles = [...legacyOwnFiles.entries()]
        .sort((a, b) => b[1].size - a[1].size)
        .slice(0, 3)
        .map(([file, ids]) => ({ file, count: ids.size, level: levelOf(file) }))
      reasons.push({ kind: 'legacy', count: legacyOwn.length, topFiles: legacyTopFiles })
    }

    out[routePath] = {
      path: routePath,
      family,
      ownFiles: { count: own.length, dirs: [...new Set(own.map(dirOf))].sort() },
      literalCount: literalFindings.length,
      literalFindings,
      hasProduct,
      legacyCount: legacyOwn.length,
      legacyIds: legacyOwn.map(h => h.id).sort(),
      reasons,
      coherent: reasons.length === 0
    }
  }

  // Sorted by how many routes a piece touches; `count` is a literal total for a file-group, a
  // route count for a legacy id (there is no literal count for a package reference) — see header.
  // Noise (no findings, or pure context/utils infrastructure) is dropped.
  const sharedDebt = [
    ...[...sharedFiles].map(([dir, info]) => ({
      piece: dir,
      kind: 'file',
      routes: [...info.routes].sort(),
      count: [...info.files].reduce((n, f) => n + literalsOf(f).length, 0)
    })),
    ...[...sharedLegacy].map(([id, routeSet]) => ({ piece: id, kind: 'legacy', routes: [...routeSet].sort(), count: routeSet.size }))
  ].filter(d => d.count > 0 && !isNoisyPiece(d.piece))
    .sort((a, b) => b.routes.length - a.routes.length || a.piece.localeCompare(b.piece))

  return { routes: out, scanned: Object.keys(out).length, sharedDebt, legacyImporters }
}

const EMPTY_BASELINE = { routes: {}, sharedDebt: {}, legacyImporters: {} }
export const loadBaseline = (file = BASELINE_PATH) => ({ ...EMPTY_BASELINE, ...JSON.parse(readFileSync(file, 'utf8')) })

/**
 * -> { ok, violations: [{kind, ...}], stale: [route], loose: [{kind, ...}], scanned }
 *
 * `loose` (review finding, mirrors ui-literal-guard.mjs's check()): the baseline must equal
 * reality, not just bound it from above. A metric BETTER than reality — a count above the real
 * findings, hasProduct recorded false while an own file now imports Product, a legacy importer
 * the baseline still lists that no longer imports that id directly — is a hand-raised or stale
 * entry hiding real progress (or a fix that forgot to lower the baseline), and fails just like a
 * regression does. The fix is the same: `--write-baseline`.
 */
export function checkCoherence ({ baseline, result, root = ROOT } = {}) {
  const base = baseline ?? loadBaseline()
  const r = result ?? analyze({ root })
  const violations = []
  const loose = []

  for (const [routePath, route] of Object.entries(r.routes)) {
    const prior = base.routes?.[routePath]
    if (!prior) {
      if (!route.coherent) violations.push({ kind: 'new-incoherent', route: routePath, reasons: route.reasons })
      continue
    }
    if (route.literalCount > prior.literalCount) violations.push({ kind: 'literals-up', route: routePath, from: prior.literalCount, to: route.literalCount })
    else if (route.literalCount < prior.literalCount) loose.push({ kind: 'route-loose', route: routePath, metric: 'literalCount', allowed: prior.literalCount, found: route.literalCount })
    if (route.legacyCount > prior.legacyCount) violations.push({ kind: 'legacy-up', route: routePath, from: prior.legacyCount, to: route.legacyCount })
    else if (route.legacyCount < prior.legacyCount) loose.push({ kind: 'route-loose', route: routePath, metric: 'legacyCount', allowed: prior.legacyCount, found: route.legacyCount })
    if (prior.hasProduct && !route.hasProduct) violations.push({ kind: 'lost-product', route: routePath })
    else if (!prior.hasProduct && route.hasProduct) loose.push({ kind: 'route-loose', route: routePath, metric: 'hasProduct', allowed: false, found: true })
  }
  const stale = Object.keys(base.routes ?? {}).filter(routePath => !Object.hasOwn(r.routes, routePath))

  // Closes the shared-debt hole (header): a shared piece's literal count may not rise, and a new
  // piece with findings fails outright. Legacy pieces are not judged here (count is a route
  // tally, not debt) — the legacyImporters ratchet right below is the precise check for them.
  for (const d of r.sharedDebt) {
    if (d.kind !== 'file') continue
    const prior = base.sharedDebt?.[d.piece]
    if (prior === undefined) {
      if (d.count > 0) violations.push({ kind: 'shared-debt-new', piece: d.piece, count: d.count })
    } else if (d.count > prior) {
      violations.push({ kind: 'shared-debt-up', piece: d.piece, from: prior, to: d.count })
    } else if (d.count < prior) {
      loose.push({ kind: 'shared-debt-loose', piece: d.piece, allowed: prior, found: d.count })
    }
  }

  // Global: a legacy module's set of direct UI importers may only shrink. Catches a brand-new
  // shared file that imports legacy code even though it is nobody's "own" debt by route. The
  // union of ids covers one baselined but no longer reached by anything (every file on it is loose).
  const allLegacyIds = new Set([...Object.keys(r.legacyImporters), ...Object.keys(base.legacyImporters ?? {})])
  for (const id of allLegacyIds) {
    const files = r.legacyImporters[id] ?? []
    const currentSet = new Set(files)
    const priorFiles = base.legacyImporters?.[id] ?? []
    const priorSet = new Set(priorFiles)
    const added = files.filter(f => !priorSet.has(f))
    if (added.length) violations.push({ kind: 'legacy-importer-new', legacy: id, files: added })
    const goneFiles = priorFiles.filter(f => !currentSet.has(f))
    if (goneFiles.length) loose.push({ kind: 'legacy-importer-loose', legacy: id, files: goneFiles })
  }

  return { ok: violations.length === 0 && stale.length === 0 && loose.length === 0, violations, stale, loose, scanned: r.scanned }
}

const FIX = 'node scripts/redesign/design-coherence.mjs --write-baseline'

export function formatCoherence (r) {
  const lines = []
  for (const v of r.violations) {
    if (v.kind === 'new-incoherent') lines.push(`INCOHERENT ${v.route}: ${v.reasons.map(x => `${x.kind}${x.count ? ` (${x.count})` : ''}`).join(', ')}, and no baseline entry (new routes must start clean)`)
    else if (v.kind === 'literals-up') lines.push(`REGRESSION ${v.route}: own literal findings ${v.from} -> ${v.to}`)
    else if (v.kind === 'legacy-up') lines.push(`REGRESSION ${v.route}: legacy modules its own files import ${v.from} -> ${v.to}`)
    else if (v.kind === 'lost-product') lines.push(`REGRESSION ${v.route}: no own file imports a Shared/Product piece anymore`)
    else if (v.kind === 'shared-debt-new') lines.push(`NEW SHARED DEBT ${v.piece}: ${v.count} literal findings in a shared piece not seen before`)
    else if (v.kind === 'shared-debt-up') lines.push(`REGRESSION shared ${v.piece}: literal findings ${v.from} -> ${v.to}`)
    else if (v.kind === 'legacy-importer-new') lines.push(`NEW LEGACY IMPORT ${v.legacy}: ${v.files.join(', ')} now imports it directly (was not in scripts/redesign/design-coherence-baseline.json)`)
  }
  for (const s of r.stale) lines.push(`STALE BASELINE ${s}: route is gone from src/App.js; lower scripts/redesign/design-coherence-baseline.json (${FIX})`)
  for (const l of r.loose) {
    if (l.kind === 'route-loose') lines.push(`LOOSE ${l.route}: ${l.metric} baseline says ${JSON.stringify(l.allowed)} but found ${JSON.stringify(l.found)} (fix: ${FIX})`)
    else if (l.kind === 'shared-debt-loose') lines.push(`LOOSE shared ${l.piece}: baseline says ${l.allowed} but found ${l.found} (fix: ${FIX})`)
    else if (l.kind === 'legacy-importer-loose') lines.push(`LOOSE legacy ${l.legacy}: ${l.files.join(', ')} no longer import it directly (fix: ${FIX})`)
  }
  lines.push(r.ok
    ? `design-coherence: OK (${r.scanned} routes)`
    : `design-coherence: FAILED (${r.violations.length} violations, ${r.stale.length} stale, ${r.loose.length} loose)`)
  return lines.join('\n')
}

const sortedObj = obj => { const s = {}; for (const k of Object.keys(obj).sort()) s[k] = obj[k]; return s }

/** Fail-closed regeneration, same refuse-to-raise rule as ui-literal-guard.mjs (now across all three sections). */
export function writeBaseline ({ root = ROOT, baselinePath = BASELINE_PATH } = {}) {
  const current = loadBaseline(baselinePath)
  const seeding = Object.keys(current.routes).length === 0 && Object.keys(current.sharedDebt).length === 0 && Object.keys(current.legacyImporters).length === 0
  const result = analyze({ root })
  const problems = []

  const nextRoutes = {}
  for (const [routePath, route] of Object.entries(result.routes)) {
    const prior = current.routes[routePath]
    if (prior && !seeding) {
      if (route.literalCount > prior.literalCount) problems.push(`route ${routePath}: literals ${prior.literalCount} -> ${route.literalCount} (would raise it)`)
      if (route.legacyCount > prior.legacyCount) problems.push(`route ${routePath}: legacy ${prior.legacyCount} -> ${route.legacyCount} (would raise it)`)
      if (prior.hasProduct && !route.hasProduct) problems.push(`route ${routePath}: would lose its Shared/Product usage`)
    }
    nextRoutes[routePath] = { literalCount: route.literalCount, hasProduct: route.hasProduct, legacyCount: route.legacyCount }
  }

  const nextShared = {}
  for (const d of result.sharedDebt) {
    if (d.kind !== 'file') continue
    const prior = current.sharedDebt[d.piece]
    if (!seeding) {
      if (prior === undefined && d.count > 0) problems.push(`shared ${d.piece}: new piece with ${d.count} findings`)
      else if (prior !== undefined && d.count > prior) problems.push(`shared ${d.piece}: ${prior} -> ${d.count} (would raise it)`)
    }
    nextShared[d.piece] = d.count
  }

  const nextLegacyImporters = {}
  for (const [id, files] of Object.entries(result.legacyImporters)) {
    const priorFiles = new Set(current.legacyImporters[id] ?? [])
    const added = files.filter(f => !priorFiles.has(f))
    if (added.length && !seeding) problems.push(`legacy ${id}: new direct importer(s) ${added.join(', ')}`)
    nextLegacyImporters[id] = files
  }

  if (problems.length) return { ok: false, problems, baseline: current }
  const baseline = { routes: sortedObj(nextRoutes), sharedDebt: sortedObj(nextShared), legacyImporters: sortedObj(nextLegacyImporters) }
  writeFileSync(baselinePath, `${JSON.stringify(baseline, null, 2)}\n`)
  return { ok: true, problems: [], baseline }
}

// ---------------------------------------------------------------- report

/** Deterministic markdown, sorted by route path, with a Shared debt section. */
export function buildMarkdown (result, generatedAt = '1970-01-01') {
  const routes = Object.values(result.routes).sort((a, b) => a.path.localeCompare(b.path))
  const incoherent = routes.filter(r => !r.coherent)
  const lines = [
    '<!-- Generated by `node scripts/redesign/design-coherence.mjs --report`. Do not edit by hand. -->',
    '# Design coherence audit',
    '',
    `Generated: ${generatedAt}`,
    '',
    'Judges a route by its OWN files only (its family\'s dirs in families.json, or a file no other',
    'route reaches). Shared/Product and the shell\'s dirs are never "own". A panel, modal or',
    'subscreen the route itself reaches is real debt and counts (see "main vs sub" in the script',
    'header for the level tag on each offending file). The \'/\' redirect gate is excluded. See',
    '"Shared debt" below for what every route draws on instead.',
    '',
    `${routes.length} routes scanned, ${incoherent.length} incoherent.`,
    '',
    '| Route | Family | Own files | Literals | Product pieces | Legacy | Reasons |',
    '| --- | --- | --- | --- | --- | --- | --- |'
  ]
  for (const r of routes) {
    const reasons = r.reasons.map(x => x.kind).join(', ') || '—'
    lines.push(`| ${r.path} | ${r.family ?? '—'} | ${r.ownFiles.count} | ${r.literalCount} | ${r.hasProduct ? 'yes' : 'no'} | ${r.legacyCount} | ${reasons} |`)
  }
  lines.push(
    '',
    '## Shared debt',
    '',
    'Pieces that are not any one route\'s own, with every route that reaches them. Noise (no',
    'findings, or pure context/utils infrastructure) is dropped. `Count` is a literal total for a',
    'file piece, or a route count for a legacy module id (a package reference has no literal',
    'count); either way the ranking below is by number of routes.',
    '',
    '| Piece | Kind | Routes | Count |',
    '| --- | --- | --- | --- |'
  )
  for (const d of result.sharedDebt) lines.push(`| ${d.piece} | ${d.kind} | ${d.routes.length} | ${d.count} |`)
  return `${lines.join('\n')}\n`
}

/** Deterministic JSON: one object per route, sorted by path, the shared-debt list, plus a header. */
export function buildJson (result, generatedAt = '1970-01-01') {
  const routes = Object.values(result.routes).sort((a, b) => a.path.localeCompare(b.path)).map(r => ({
    route: r.path,
    family: r.family,
    ownFiles: r.ownFiles,
    coherent: r.coherent,
    reasons: r.reasons.map(x => ({ kind: x.kind, count: x.count, topFiles: x.topFiles }))
  }))
  return {
    generatedBy: 'node scripts/redesign/design-coherence.mjs --report',
    generatedAt,
    totalRoutes: routes.length,
    incoherent: routes.filter(r => !r.coherent).length,
    routes,
    sharedDebt: result.sharedDebt
  }
}

// ---------------------------------------------------------------- CLI

const main = () => {
  const args = process.argv.slice(2)
  if (args[0] === '--write-baseline') {
    const result = writeBaseline()
    if (!result.ok) {
      console.error('design-coherence: baseline not written')
      result.problems.forEach(p => console.error(`  - ${p}`))
      process.exit(1)
    }
    console.log(`wrote ${path.relative(ROOT, BASELINE_PATH)}: ${Object.keys(result.baseline.routes).length} routes, ${Object.keys(result.baseline.sharedDebt).length} shared pieces, ${Object.keys(result.baseline.legacyImporters).length} legacy ids`)
    process.exit(0)
  }
  if (args[0] === '--report') {
    const mdPath = args[1] ?? REPORT_MD_PATH
    const jsonPath = args[2] ?? REPORT_JSON_PATH
    const result = analyze()
    const generatedAt = new Date().toISOString().slice(0, 10)
    writeFileSync(mdPath, buildMarkdown(result, generatedAt))
    writeFileSync(jsonPath, `${JSON.stringify(buildJson(result, generatedAt), null, 2)}\n`)
    console.log(`wrote ${mdPath} and ${jsonPath}`)
    process.exit(0)
  }
  const result = checkCoherence({})
  console.log(formatCoherence(result))
  process.exit(result.ok ? 0 : 1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
