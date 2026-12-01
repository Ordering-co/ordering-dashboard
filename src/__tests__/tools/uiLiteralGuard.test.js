// redesign
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  BASELINE_PATH,
  check,
  formatReport,
  loadBaseline,
  scanFiles,
  writeBaseline
} from '../../../scripts/redesign/ui-literal-guard.mjs'

const UI = 'src/@/components-dashboard/src/ui/src/components'
const file = `${UI}/Stores/SomeNewThing/index.js`
const cssFile = `${UI}/Stores/SomeNewThing/thing.css`

describe('ui literal guard: the check', () => {
  it('fails a new file (not in the baseline) with a literal', () => {
    const result = check({ sources: { [file]: "const s = { color: '#266DF0', padding: '12px' }\n" }, baseline: {} })
    expect(result.ok).toBe(false)
    expect(result.violations).toHaveLength(2)
    expect(formatReport(result)).toContain(`FAIL ${file}:1`)
  })

  it('passes a new file that reads only tokens', () => {
    const result = check({ sources: { [file]: "const s = { color: 'var(--od-text)', padding: 'var(--od-space-2)' }\n" }, baseline: {} })
    expect(result.ok).toBe(true)
    expect(formatReport(result)).toMatch(/ui-literal-guard: OK/)
  })

  it('allows viewport and percentage dimensions while retaining fixed and numeric JSX styles', () => {
    const source = [
      'const Box = styled.div`',
      '  width: 100%; min-height: 100vh; max-width: 12.5dvw;',
      '  max-height: 42.0svh; inline-size: 100lvh; top: 100%;',
      '  border: 12px solid #fff;',
      '`',
      'const el = <Box style={{ width: 12, height: 100%steps }} />'
    ].join('\n')
    const result = check({ sources: { [file]: source }, baseline: {} })
    expect(result.violations.map(({ property, reason }) => [property, reason])).toEqual([
      ['string', 'hex color'], ['width', 'numeric inline style'], ['height', 'numeric inline style']
    ])
    expect(check({ sources: { [file]: 'const Box = styled.div`width: 100%; top: 100%;`' }, baseline: {} }).ok).toBe(true)
  })

  it('allows media and container breakpoints but retains literals in styled declarations and interpolations', () => {
    const source = [
      'const Responsive = styled.div`',
      '  @media (min-width: 1024px) and (max-height: 80rem) { display: block; }',
      '  @container list (24rem <= width) { display: flex; }',
      '`',
      'const Mixed = styled.div`',
      '  @media (min-width: 768px) { padding: calc(50% - 23px); }',
      '  ${' + 'props => props.open && css`padding: 12px;`}',
      '  color: #fff;',
      '`',
      'const el = <Mixed style={{ padding: 12 }} />'
    ].join('\n')
    const result = check({ sources: { [file]: source }, baseline: {} })
    expect(result.violations.map(({ line, property, reason }) => [line, property, reason])).toEqual([
      [5, 'string', 'literal length'], [7, 'string', 'hex color'],
      [7, 'padding', 'numeric inline style'], [10, 'padding', 'numeric inline style']
    ])
  })

  it.each([
    ['transition: opacity 180ms', 'literal length or duration', 1],
    ['font-weight: 600', 'literal font-weight', 1],
    ['line-height: 1.45', 'literal line-height', 2]
  ])('retains findings for %s when its breakpoint is exempt', (declaration, reason, count) => {
    const source = `const Box = styled.div\`@media (max-width: 768px) { ${declaration}; }\``
    const result = check({ sources: { [file]: source }, baseline: {} })
    expect(result.violations).toHaveLength(count)
    expect(result.violations[0]).toMatchObject({ line: 1, property: 'string', reason })
  })

  it('retains an @page print margin alongside a permitted media breakpoint', () => {
    const source = 'const Print = styled.div`@media (min-width: 768px) { display: block; } @page { size: A4; margin: 15mm; }`'
    const result = check({ sources: { [file]: source }, baseline: {} })
    expect(result.violations).toEqual([
      expect.objectContaining({ line: 1, property: 'string', reason: 'literal length or duration' }),
      expect.objectContaining({ line: 1, property: 'margin', value: 'margin: 15' })
    ])
  })

  it.each(['property', 'select({ enabled: true, nested: { property } })', 'select(css`display: block;`)'])(
    'review: retains a literal duration after the interpolation %s',
    expression => {
      const declaration = `transition: \${${expression}} 180ms; width: 100%;`
      const source = `const Box = styled.div\`@media (max-width: 768px) { ${declaration} }\``
      const result = check({ sources: { [file]: source }, baseline: {} })
      expect(result.violations).toEqual([
        expect.objectContaining({
          line: 1,
          property: 'string',
          value: expect.stringContaining(declaration),
          reason: 'literal length or duration'
        })
      ])
    }
  )

  it('review: exempts balanced size comparisons while still checking their declarations', () => {
    const source = [
      'const Box = styled.div`',
      '  @media(width >= calc(40rem + 1px)) { width: 100%; }',
      '  @media (calc(40rem + min(1px, 2px)) <= width) { width: 100%; }',
      '  @container pane (calc(20rem + 1px) < inline-size <= max(60rem, 80rem)) { width: 100%; }',
      '  @media (width >= calc(40rem + 1px)) { margin: 12px; }',
      '  @media(max-width:760px) { display: block; }',
      '`'
    ].join('\n')
    const result = check({ sources: { [file]: source }, baseline: {} })
    expect(result.violations).toEqual([
      expect.objectContaining({ line: 1, property: 'string', reason: 'literal length' }),
      expect.objectContaining({ line: 5, property: 'margin', value: 'margin: 12' })
    ])
    expect(check({ sources: { [file]: source.replace('margin: 12px', 'margin: var(--od-space-2)') }, baseline: {} }).ok).toBe(true)
  })

  it('follow-up: retains a literal duration inside an interpolated css template', () => {
    const declaration = 'transition: opacity 180ms;'
    const source = `const Box = styled.div\`@media(max-width: 768px) { \${css\`${declaration}\`} }\``
    const checkSource = text => check({ sources: { [file]: text }, baseline: {} }).violations
    expect(checkSource(source)).toEqual([
      expect.objectContaining({
        line: 1,
        property: 'string',
        value: expect.stringContaining(declaration),
        reason: 'literal length or duration'
      })
    ])
    expect(checkSource(source.replace('css`', '`'))).toEqual([])
  })

  it('follow-up: retains literals before a dangling media connector', () => {
    for (const connector of [' and', ' or', ' not', ',']) {
      const source = `const Box = styled.div\`@media (min-width: 768px)${connector} { display: block; }\``
      const result = check({ sources: { [file]: source }, baseline: {} })
      expect(result.violations, connector).toContainEqual(expect.objectContaining({
        line: 1, property: 'string', reason: 'literal length'
      }))
    }
  })

  it.each(['min-width: 768px garbage 24px', 'width >= calc(40rem + 1px', 'width >= notcalc(40rem + 1px)'])(
    'review: rejects literals in a malformed size feature %s',
    feature => {
      const source = `const Box = styled.div\`@media (${feature}) { width: 100%; }\``
      const result = check({ sources: { [file]: source }, baseline: {} })
      expect(result.violations).toContainEqual(expect.objectContaining({ line: 1, property: 'string', reason: 'literal length' }))
    }
  )

  it('a baselined file may not exceed its count: one more finding fails, the same count passes', () => {
    const source = '.a { color: #fff; padding: 12px; }\n'
    expect(check({ sources: { [cssFile]: source }, baseline: { [cssFile]: 2 } }).ok).toBe(true)
    const result = check({ sources: { [cssFile]: `${source}.b { margin: 4px; }\n` }, baseline: { [cssFile]: 2 } })
    expect(result.ok).toBe(false)
    expect(result.violations).toHaveLength(1)
    expect(result.violations[0]).toMatchObject({ file: cssFile, property: 'margin', value: '4px' })
  })

  // review: a hand-raised count (or a fix not reflected in the baseline) must not pass silently.
  it('a baseline count above the real findings fails as loose', () => {
    const source = '.a { color: #fff; }\n'
    const result = check({ sources: { [cssFile]: source }, baseline: { [cssFile]: 999 } })
    expect(result.ok).toBe(false)
    expect(result.loose).toEqual([{ file: cssFile, allowed: 999, found: 1 }])
    expect(formatReport(result)).toContain('loose baseline entry')
  })

  it('a baseline entry whose file is gone fails as stale', () => {
    const ghost = `${UI}/Stores/GhostThatWasDeleted/index.js`
    const result = check({ baseline: { ...loadBaseline(), [ghost]: 3 } })
    expect(result.ok).toBe(false)
    expect(result.stale).toContain(ghost)
    expect(formatReport(result)).toContain('stale baseline entry')
  })

  it('with `files`/`sources`, only a baseline entry within reach can be judged stale', () => {
    const other = `${UI}/Users/AlsoGoneButOutOfReach/index.js`
    const result = check({ sources: { [file]: 'const s = 1\n' }, baseline: { [file]: 0, [other]: 5 } })
    expect(result.ok).toBe(true)
    expect(result.stale).toEqual([])
  })
})

describe('ui literal guard: writeBaseline (fixture root)', () => {
  let root
  afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }) })

  const setUp = (css, baseline) => {
    root = mkdtempSync(join(tmpdir(), 'ui-literal-guard-'))
    const dir = join(root, 'src/@/components-dashboard/src/ui/src/components/Stores/Thing')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'thing.css'), css)
    const baselinePath = join(root, 'baseline.json')
    writeFileSync(baselinePath, JSON.stringify(baseline))
    return baselinePath
  }

  it('seeds freely when the committed baseline is empty', () => {
    const baselinePath = setUp('.a { color: #fff; }\n', {})
    const result = writeBaseline({ root, baselinePath })
    expect(result.ok).toBe(true)
    expect(Object.values(result.baseline).reduce((n, c) => n + c, 0)).toBe(1)
  })

  it('refuses to raise an existing count', () => {
    const file = 'src/@/components-dashboard/src/ui/src/components/Stores/Thing/thing.css'
    const baselinePath = setUp('.a { color: #fff; padding: 12px; }\n', { [file]: 1 })
    const result = writeBaseline({ root, baselinePath })
    expect(result.ok).toBe(false)
    expect(result.problems[0]).toMatch(/baseline has 1, found 2/)
  })

  it('refuses a brand new file with findings once the baseline is no longer empty', () => {
    const baselinePath = setUp('.a { color: #fff; }\n', { 'some/other/file.css': 1 })
    const result = writeBaseline({ root, baselinePath })
    expect(result.ok).toBe(false)
    expect(result.problems[0]).toMatch(/not already in the baseline/)
  })

  it('allows a count to shrink, and drops an entry whose file is gone', () => {
    const file = 'src/@/components-dashboard/src/ui/src/components/Stores/Thing/thing.css'
    const baselinePath = setUp('.a { color: #fff; }\n', { [file]: 3, 'src/gone.css': 2 })
    const result = writeBaseline({ root, baselinePath })
    expect(result.ok).toBe(true)
    expect(result.baseline).toEqual({ [file]: 1 })
  })
})

describe('ui literal guard: the real repository', () => {
  it('passes today with its committed baseline', () => {
    const result = check()
    expect(formatReport(result)).toMatch(/ui-literal-guard: OK/)
    expect(result.ok).toBe(true)
  })

  it('the baseline only lists files this guard still scans, each with a positive count', () => {
    const baseline = loadBaseline()
    const scanned = new Set(scanFiles())
    for (const [f, count] of Object.entries(baseline)) {
      expect(scanned.has(f), `${f} is not scanned`).toBe(true)
      expect(count, f).toBeGreaterThan(0)
    }
    expect(Object.keys(baseline).length).toBeGreaterThan(0)
    expect(BASELINE_PATH).toMatch(/ui-literal-baseline\.json$/)
  })

  it('mutation: a literal added to a real, currently-clean file turns the guard red at that line', () => {
    const clean = `${UI}/Shared/Product/menu.css`
    const baseline = loadBaseline()
    expect(baseline[clean]).toBeUndefined()
    const original = scanFiles().includes(clean)
    expect(original).toBe(true)
    const result = check({ sources: { [clean]: '.odc-mutation { padding: 12px; }\n' }, baseline })
    expect(result.ok).toBe(false)
    expect(result.violations).toEqual([{ file: clean, line: 1, property: 'padding', value: '12px', reason: 'literal length or duration' }])
  })
})
