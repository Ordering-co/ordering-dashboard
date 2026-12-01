#!/usr/bin/env node
// Chooses which Vitest files a pull request runs (docs/CI_RUNNERS.md › Pull requests run affected tests).
//
//   node scripts/ci/select-tests.mjs plan  [base]  → mode=full|affected|none (git only, no install needed)
//   node scripts/ci/select-tests.mjs files [base]  → the affected test files, one per line (needs node_modules)
//
// base defaults to HEAD^1: on a pull_request run HEAD is GitHub's merge commit and its first parent is
// the base branch, so HEAD^1..HEAD is exactly what the PR changes. Locally pass origin/main.
//
// `vitest --changed` follows imports only. Tests that read source files as text (fs.readFileSync of a
// styles.js, App.js, a JSON catalog…) are added here: every test that walks directories, and every test
// that names a changed file. Anything this misses still fails on main, which runs the full suite.
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, relative } from 'node:path'

const [command, base = 'HEAD^1'] = process.argv.slice(2)
const root = process.cwd()

// Changing any of these can break tests no import graph points to: run everything.
const FULL_TRIGGERS = [
  /^package\.json$/,
  /^pnpm-lock\.yaml$/,
  /^\.nvmrc$/,
  /^vite\.config\.js$/,
  /^jsconfig\.json$/,
  /^src\/setupTests\.js$/,
  /^src\/__tests__\/(stubs|fixtures|helpers)\//,
  /^\.github\/workflows\/ci\.yml$/,
  /^scripts\/ci\//
]
const TEST_FILE = /\.(test|spec)\.(js|jsx|ts|tsx)$/
const TESTED_ROOTS = /^(src|worker)\//
// Text-reading tests that name these are only matched when they sit next to the change.
const GENERIC_NAMES = new Set(['index.js', 'index.jsx', 'styles.js', 'constants.js', 'utils.js'])
// Repository-wide scans: run on every PR that touches src/ or worker/.
const ALWAYS = /^src\/__tests__\/tools\//
const READS_FILES = /readFileSync|readdirSync|fs\/promises|from 'fs'|from 'node:fs'|import\.meta\.glob/
const WALKS_DIRS = /readdirSync|globSync|import\.meta\.glob|fs\/promises|readdir\(|walk/

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean)
const diff = (filter) => git('diff', '--name-only', `--diff-filter=${filter}`, base, 'HEAD')

const output = (key, value) => {
  console.log(`${key}=${value}`)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`)
}

const plan = () => {
  const changed = diff('ACMRTD')
  const removed = diff('DR').filter((f) => TESTED_ROOTS.test(f))
  const trigger = changed.find((f) => FULL_TRIGGERS.some((re) => re.test(f)))
  if (trigger) return { mode: 'full', reason: `${trigger} changed` }
  // A deleted or renamed module breaks importers that the diff itself does not touch.
  if (removed.length) return { mode: 'full', reason: `${removed[0]} was deleted or renamed` }
  if (!changed.some((f) => TESTED_ROOTS.test(f))) return { mode: 'none', reason: 'nothing under src/ or worker/ changed' }
  return { mode: 'affected', reason: `${changed.length} files changed` }
}

const files = () => {
  const changed = diff('ACMRT')
  const listFile = join(mkdtempSync(join(tmpdir(), 'select-tests-')), 'list.json')
  const vitest = spawnSync('pnpm', ['exec', 'vitest', 'list', '--changed', base, '--filesOnly', `--json=${listFile}`], {
    stdio: ['ignore', 'ignore', 'inherit']
  })
  if (vitest.status !== 0) throw new Error(`vitest list --changed ${base} exited with ${vitest.status}`)
  const selected = new Set(JSON.parse(readFileSync(listFile, 'utf8')).map(({ file }) => relative(root, file)))

  const allTests = git('ls-files').filter((f) => TESTED_ROOTS.test(f) && TEST_FILE.test(f))
  for (const test of allTests) {
    if (ALWAYS.test(test)) { selected.add(test); continue }
    const source = readFileSync(test, 'utf8')
    if (!READS_FILES.test(source)) continue
    if (WALKS_DIRS.test(source)) { selected.add(test); continue }
    const home = test.replace(/\/__tests__\/.*$|\/[^/]+$/, '/')
    const names = changed.some((f) => {
      const name = basename(f)
      if (!source.includes(name)) return false
      return !GENERIC_NAMES.has(name) || f.startsWith(home)
    })
    if (names) selected.add(test)
  }
  return [...selected].filter((f) => allTests.includes(f)).sort()
}

if (command === 'plan') {
  const { mode, reason } = plan()
  output('mode', mode)
  output('reason', reason)
} else if (command === 'files') {
  console.log(files().join('\n'))
} else {
  console.error('usage: select-tests.mjs plan|files [base]')
  process.exit(2)
}
