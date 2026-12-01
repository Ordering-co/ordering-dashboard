import React, { useEffect, useState } from 'react'
import styled from 'styled-components'

import { resolveFieldTheme } from '../../../styles/fieldsTheme'
import { NativeInput, orderingFieldStyle } from './Input'
import './switch.css'

// 11px = switch.css's own track (25px) minus its thumb (12px) minus the 1px inset on each side
// (lines below); switch.css is out of scope here (report), but the travel itself is
// exactly --od-space-3 (12px) minus --od-x-hairline (1px).
const switchVariables = theme => ({
  '--od-switch-checked-transform': theme?.rtl
    ? 'translateX(calc((var(--od-space-3) - var(--od-x-hairline)) * -1))'
    : 'translateX(calc(var(--od-space-3) - var(--od-x-hairline)))'
})

const switchThumbVariables = theme => {
  const roles = resolveFieldTheme(theme)
  return {
    '--od-switch-thumb-own-surface': roles.surface,
    '--od-switch-thumb-own-surface-subtle': roles.surfaceSubtle,
    '--od-switch-thumb-own-border-strong': roles.borderStrong,
    '--od-switch-thumb-own-duration': String(roles.duration),
    '--od-switch-thumb-own-easing': roles.easing,
    '--od-switch-thumb-own-left': theme?.rtl ? 'auto' : 'var(--od-x-hairline)',
    // same 1px inset as the left side above, mirrored for rtl.
    '--od-switch-thumb-own-right': theme?.rtl ? 'var(--od-x-hairline)' : 'auto'
  }
}

export const SwitchContainer = styled.label.attrs({
  className: 'od-ui od-switch',
  'data-slot': 'switch'
})`
  ${props => orderingFieldStyle(props.theme)}
  ${props => switchVariables(props.theme)}
  flex-shrink: 0;
`

export const SwitchThumb = styled.span.attrs({
  className: 'od-switch-thumb',
  'data-slot': 'switch-thumb'
})`
  ${props => switchThumbVariables(props.theme)}
`

export const Switch = (props) => {
  const {
    defaultChecked,
    disabled,
    onChange,
    className,
    notAsync,
    ariaLabel // (main): a switch without a visible label names itself
  } = props
  const [checked, setChecked] = useState(Boolean(defaultChecked)) // main (618956639): a switch starts at its default value

  useEffect(() => {
    setChecked(defaultChecked)
  }, [defaultChecked])

  const handleCheckBoxChange = (event) => {
    event.stopPropagation()
    if (!notAsync) setChecked(event.target.checked)
    if (onChange) onChange(event.target.checked)
  }

  return (
    <SwitchContainer className={className} disabled={disabled}>
      <NativeInput
        compatibility='legacy'
        nativeValueCompatibility
        type='checkbox'
        aria-label={ariaLabel}
        checked={checked}
        disabled={disabled}
        onChange={handleCheckBoxChange}
      />
      <SwitchThumb />
    </SwitchContainer>
  )
}
