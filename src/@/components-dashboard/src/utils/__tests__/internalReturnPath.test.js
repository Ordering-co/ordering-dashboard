import { describe, expect, it } from 'vitest'

import { safeInternalReturnPath } from '../internalReturnPath'

describe('safeInternalReturnPath', () => {
  it('keeps an internal path, with its query', () => {
    const path = '/delivery/drivers-list?id=3&tab=driver_group'
    expect(safeInternalReturnPath(path)).toBe(path)
  })

  it.each([
    ['protocol-relative', '//evil.com'],
    ['backslash', '/\\evil.com'],
    ['https', 'https://evil.com'],
    ['javascript:', 'javascript:alert(1)'],
    ['javascript: in mixed case', 'JaVaScRiPt:alert(1)'],
    ['data:', 'data:text/html,<script>alert(1)</script>'],
    ['a leading space', ' /delivery/drivers-list'],
    ['a tab that the browser strips', '/\t/evil.com'],
    ['a malformed escape', '/delivery/%E0%A4%A'],
    ['empty', ''],
    ['null', null],
    ['undefined', undefined],
    ['a number', 42]
  ])('rejects %s', (_name, value) => {
    expect(safeInternalReturnPath(value)).toBeNull()
  })

  it('rejects a path that turns protocol-relative once decoded', () => {
    expect(safeInternalReturnPath('/%2Fevil.com')).toBeNull()
    expect(safeInternalReturnPath('/%5Cevil.com')).toBeNull()
    expect(safeInternalReturnPath('/%2F%2Fevil.com')).toBeNull()
  })

  it('rejects an encoded tab or carriage return that the browser strips once decoded', () => {
    expect(safeInternalReturnPath('/%09/evil.com')).toBeNull()
    expect(safeInternalReturnPath('/%0d/evil.com')).toBeNull()
  })
})
