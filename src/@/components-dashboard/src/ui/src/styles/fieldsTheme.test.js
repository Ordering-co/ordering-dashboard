import { describe, expect, it } from 'vitest'

import theme from '~/theme.json'
import { createDashboardTheme } from '~/brand/adapter'
import { tenantAccentContrast, tenantAccentPaint } from '~/utils/bootTheme'

import { resolveFieldTheme } from './fieldsTheme'

const baseTheme = createDashboardTheme(theme)

const tenantTheme = (action, primaryContrast) => ({
  ...baseTheme,
  ordering: { ...baseTheme.ordering, actionOverride: action },
  colors: { ...baseTheme.colors, primary: action, primaryContrast }
})

// b: selectionFill/selectionForeground reuse tenantAccentPaint (decision 42, ) so a
// checked checkbox/radio/switch never draws a dark mark on the tenant color, the way the primary button
// already avoids it.
describe('resolveFieldTheme selection roles', () => {
  it('always paints a white mark and an AA-safe fill for a tenant action with dark primaryContrast', () => {
    const roles = resolveFieldTheme(tenantTheme('#3B6CE6', '#111111'))
    expect(roles.selectionForeground).toBe('#FFFFFF')
    expect(roles.selectionFill).toBe(tenantAccentPaint('#3B6CE6').background)
    expect(tenantAccentContrast(roles.selectionFill)?.passesAA).toBe(true)
    // The bug this fixes: the raw tenant action is dark enough that its own contrast pair is black.
    expect(roles.actionForeground).toBe('#111111')
  })

  it('darkens the fill when white fails AA on the stored tenant color', () => {
    const lightBlue = '#5B8DEF'
    expect(tenantAccentContrast(lightBlue)?.passesAA).toBe(false)
    const roles = resolveFieldTheme(tenantTheme(lightBlue, '#111111'))
    expect(roles.selectionFill).not.toBe(lightBlue)
    expect(roles.selectionFill).toBe(tenantAccentPaint(lightBlue).background)
    expect(tenantAccentContrast(roles.selectionFill)?.passesAA).toBe(true)
    expect(roles.selectionForeground).toBe('#FFFFFF')
  })

  it('keeps every existing role unchanged and selectionFill/selectionForeground aliased to action/actionForeground for the default Ordering theme', () => {
    const roles = resolveFieldTheme(baseTheme)
    expect(roles.selectionFill).toBe(roles.action)
    expect(roles.selectionForeground).toBe(roles.actionForeground)
    expect(roles.action).toBe('#266DF0')
    expect(roles.actionForeground).toBe('#FFFFFF')
  })
})
