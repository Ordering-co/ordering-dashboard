import { resolveButtonTheme } from '../../../styles/Buttons/theme'
import { resolveSelectTheme } from '../../../styles/selectTheme'

export const resolveFeedbackTheme = theme => {
  const buttons = resolveButtonTheme(theme || {})
  const select = resolveSelectTheme(theme || {})
  const state = theme?.ordering?.semantic?.state

  return {
    ...buttons,
    action: buttons.action ?? 'var(--od-action)',
    actionContent: buttons.actionContent ?? 'var(--od-action-content)',
    actionSoft: buttons.actionSoft ?? 'var(--od-action-soft)',
    focus: buttons.focus ?? 'var(--od-focus)',
    focusWidth: select.focusWidth,
    focusOffset: select.focusOffset,
    radiusPanel: theme?.ordering?.radius?.panel ?? 'var(--od-radius-panel)',
    shadow: select.shadow,
    shadowRaised: theme?.ordering?.shadow?.['2'] ?? select.shadow,
    dangerSignal: state?.danger?.signal ?? theme?.colors?.danger ?? 'var(--od-danger-signal)',
    dangerFunctional: state?.danger?.functional ?? theme?.colors?.danger ?? 'var(--od-danger-functional)',
    dangerSoft: state?.danger?.soft ?? theme?.colors?.lightDanger ?? 'var(--od-danger-soft)'
  }
}

export const cssVariables = (prefix, values) => Object.fromEntries(
  Object.entries(values).map(([key, value]) => [`--od-${prefix}-${key}`, String(value)])
)
