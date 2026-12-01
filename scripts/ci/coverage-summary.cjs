#!/usr/bin/env node
// Prints the CI coverage average (lines, functions, branches and statements, averaged) from
// coverage/coverage-final.json and fails below the threshold. Same formula as
// `pnpm test:coverage:summary`. Used by .github/workflows/coverage.yml.
const fs = require('fs')

const THRESHOLD = 70
const file = process.argv[2] || 'coverage/coverage-final.json'
if (!fs.existsSync(file)) {
  console.error(`Coverage report not found: ${file}`)
  process.exit(1)
}

const totals = { statements: [0, 0], branches: [0, 0], functions: [0, 0], lines: [0, 0] }
const count = (key, hits) => hits.forEach((v) => { totals[key][0]++; if (v > 0) totals[key][1]++ })
for (const data of Object.values(JSON.parse(fs.readFileSync(file, 'utf8')))) {
  if (!data) continue
  if (data.s) count('statements', Object.values(data.s))
  if (data.b) Object.values(data.b).forEach((branch) => count('branches', branch))
  if (data.f) count('functions', Object.values(data.f))
  if (data.l) count('lines', Object.values(data.l))
  else if (data.s) count('lines', Object.values(data.s))
}

const pct = ([total, covered]) => (total > 0 ? (covered / total) * 100 : 0)
const metrics = Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, pct(v)]))
const average = Math.round(((metrics.statements + metrics.branches + metrics.functions + metrics.lines) / 4) * 100) / 100
const passed = average >= THRESHOLD
const breakdown = `Lines: ${Math.round(metrics.lines)}%, Functions: ${Math.round(metrics.functions)}%, Branches: ${Math.round(metrics.branches)}%, Statements: ${Math.round(metrics.statements)}%`
const line = `${passed ? '✅' : '❌'} Average coverage ${average}% (threshold ${THRESHOLD}%). ${breakdown}`

console.log(line)
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Coverage\n\n${line}\n`)
if (!passed) process.exit(1)
