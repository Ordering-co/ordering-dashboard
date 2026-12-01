// redesign
/**
 * UI literal guard (ratchet). CI must reject NEW dashboard UI that does not follow the
 * Ordering.co Design System, without lowering any existing gate.
 *
 * scripts/product-ui/literal-guard.mjs already reads every color, size, space, weight and
 * duration from a variable (--od- or --od-x- prefixed): a string reports the literal with its
 * line and reason (scanSource). But src/__tests__/tools/productLiteralGuard.test.js only runs it over
 * Shared/Product and the short list in scripts/product-ui/governed-files.json: a brand new
 * component anywhere else in the UI tree (e.g. UI/Stores/NewThing) can hold `color: #fff` or
 * `padding: 12px` today and nothing in CI fails. This guard closes that gap for the whole tree,
 * old and new code alike, with a ratchet instead of an all-or-nothing rule (most of the tree
 * predates the redesign and is not token-based yet).
 *
 * Scope: every .js/.jsx/.css under src/@/components-dashboard/src/ui/src/, src/pages/ and
 * src/components/, except __tests__ directories and .test./.spec. files.
 *
 *  - A file NOT in scripts/redesign/ui-literal-baseline.json must have ZERO findings: new UI
 *    follows the tokens from day one.
 *  - A file IN the baseline may not exceed its baselined count (a ratchet, same idea as
 *    residue-baseline.json: it can only go down, never up).
 *  - A baseline entry whose file no longer exists FAILS as stale, so the list cannot rot.
 *  - A baseline count above the file's real findings FAILS as loose: lower it in the same change
 *    with `--write-baseline`. The baseline always equals reality, so a hand-raised count is caught.
 *
 * scripts/redesign/ui-literal-baseline.json was seeded by running `--write-baseline` once
 * against an empty `{}` file: that first run has nothing to compare against, so every
 * file-with-findings it found became the starting point (today's reality, not invented by
 * hand). Every run after that refuses to raise a count or add a new file with findings; it may
 * only shrink the baseline (a file fixed, or removed) or leave it unchanged.
 *
 * CLI: node scripts/redesign/ui-literal-guard.mjs [--write-baseline]
 * API: check({ files?, sources?, baseline?, root? }) -> { ok, violations, stale, scanned, totalFindings }
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { scanSource } from '../product-ui/literal-guard.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(HERE, '../..')
export const BASELINE_PATH = path.join(HERE, 'ui-literal-baseline.json')
export const SCAN_DIRS = [
  'src/@/components-dashboard/src/ui/src',
  'src/pages',
  'src/components'
]

const SCANNED_EXT = /\.(?:js|jsx|css)$/
const TEST_FILE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[jt]sx?$/

const posix = p => p.split(path.sep).join('/')
const scannable = file => SCANNED_EXT.test(file) && !TEST_FILE.test(file)

const walk = (root, dir) => {
  const abs = path.join(root, dir)
  if (!existsSync(abs)) return []
  return readdirSync(abs).flatMap(name => {
    if (name === '__tests__') return []
    const rel = `${dir}/${name}`
    return statSync(path.join(root, rel)).isDirectory() ? walk(root, rel) : [rel]
  })
}

/** Every file this guard scans, repo-relative, sorted. */
export const scanFiles = (root = ROOT) => SCAN_DIRS.flatMap(dir => walk(root, dir)).filter(scannable).sort()

export const loadBaseline = (file = BASELINE_PATH) => JSON.parse(readFileSync(file, 'utf8'))

const toRelative = (root, file) => posix(path.isAbsolute(file) ? path.relative(root, file) : file)

export const check = ({ files, sources, baseline, root = ROOT, baselinePath = BASELINE_PATH } = {}) => {
  const base = baseline ?? loadBaseline(baselinePath)

  let scanned
  if (sources) {
    scanned = sources
  } else {
    const candidates = files ? files.map(f => toRelative(root, f)) : scanFiles(root)
    scanned = {}
    for (const file of candidates) {
      if (!scannable(file) || !existsSync(path.join(root, file))) continue
      scanned[file] = readFileSync(path.join(root, file), 'utf8')
    }
  }
  const scannedFiles = new Set(Object.keys(scanned))

  const violations = []
  const loose = []
  let totalFindings = 0
  for (const [file, text] of Object.entries(scanned)) {
    const findings = scanSource(text, file)
    totalFindings += findings.length
    const allowed = Object.hasOwn(base, file) ? base[file] : 0
    for (const finding of findings.slice(allowed)) violations.push({ file, ...finding })
    if (findings.length < allowed) loose.push({ file, allowed, found: findings.length })
  }

  // A file no longer exists (or is no longer scannable) when a full scan does not find it. A
  // reduced run (files/sources) only knows about the files it was given, so it can never tell a
  // baseline file is gone from the rest of the repo; it leaves that judgement to the full scan.
  const inReach = file => (sources || files) ? scannedFiles.has(file) : true
  const stale = Object.keys(base).filter(file => inReach(file) && !scannedFiles.has(file))

  return { ok: violations.length === 0 && stale.length === 0 && loose.length === 0, violations, stale, loose, scanned: scannedFiles.size, totalFindings }
}

export const formatReport = result => {
  const lines = []
  for (const v of result.violations) lines.push(`FAIL ${v.file}:${v.line} ${v.property} ${v.value} (${v.reason})`)
  for (const file of result.stale) {
    lines.push(`FAIL stale baseline entry, the file is gone (fix: node scripts/redesign/ui-literal-guard.mjs --write-baseline): ${file}`)
  }
  for (const l of result.loose ?? []) {
    lines.push(`FAIL loose baseline entry, baseline ${l.allowed} but found ${l.found} (fix: node scripts/redesign/ui-literal-guard.mjs --write-baseline): ${l.file}`)
  }
  lines.push(result.ok
    ? `ui-literal-guard: OK (${result.scanned} files scanned, ${result.totalFindings} findings within baseline)`
    : `ui-literal-guard: FAILED (${result.violations.length} new findings over baseline, ${result.stale.length} stale entries, ${(result.loose ?? []).length} loose entries)`)
  return lines.join('\n')
}

/**
 * Regenerate the baseline. Fail-closed: refuses to write (and reports why) when a file's count
 * would rise above what is already committed, or a file with findings is not already listed —
 * unless the committed baseline is empty (the one-time seed). -> { ok, problems, baseline }
 */
export const writeBaseline = ({ root = ROOT, baselinePath = BASELINE_PATH } = {}) => {
  const current = loadBaseline(baselinePath)
  const seeding = Object.keys(current).length === 0
  const files = scanFiles(root)
  const next = {}
  const problems = []
  for (const file of files) {
    const findings = scanSource(readFileSync(path.join(root, file), 'utf8'), file)
    if (!findings.length) continue
    const prior = Object.hasOwn(current, file) ? current[file] : null
    if (prior === null && !seeding) {
      problems.push(`${file}: ${findings.length} findings, not already in the baseline (new UI must have zero; this is not the first write)`)
      continue
    }
    if (prior !== null && findings.length > prior) {
      problems.push(`${file}: baseline has ${prior}, found ${findings.length} (would raise it)`)
      continue
    }
    next[file] = findings.length
  }
  if (problems.length) return { ok: false, problems, baseline: current }
  writeFileSync(baselinePath, `${JSON.stringify(next, Object.keys(next).sort(), 2)}\n`)
  return { ok: true, problems: [], baseline: next }
}

const main = () => {
  const args = process.argv.slice(2)
  if (args.includes('--write-baseline')) {
    const result = writeBaseline()
    if (!result.ok) {
      console.error('ui-literal-guard: baseline not written')
      result.problems.forEach(p => console.error(`  - ${p}`))
      process.exit(1)
    }
    const total = Object.values(result.baseline).reduce((n, c) => n + c, 0)
    console.log(`wrote ${path.relative(ROOT, BASELINE_PATH)}: ${Object.keys(result.baseline).length} files, ${total} findings`)
    process.exit(0)
  }
  const result = check()
  console.log(formatReport(result))
  process.exit(result.ok ? 0 : 1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
