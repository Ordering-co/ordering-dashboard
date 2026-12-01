// Adapted from shadcn/ui base input and textarea, commit
// 7c9eaba1c0a6404c990c144a654792e3313c650d. Ordering.co wrappers retain
// native dashboard contracts and own the Base UI primitive boundary.
import React from 'react'
import styled, { css } from 'styled-components'
import { Input as InputPrimitive } from '@base-ui/react/input'

import { resolveFieldTheme } from '../../../styles/fieldsTheme'
import { Button } from './Button'
import './fields.css'

const classNames = (...values) => [...new Set(
  values.filter(Boolean).flatMap(value => String(value).split(/\s+/)).filter(Boolean)
)].join(' ')

const INPUT_STYLE_PROPS = new Set([
  'compatibility',
  'fieldVariant',
  'nativeValueCompatibility',
  'selectionVariant',
  'theme',
  'w'
])

const stripInputStyleProps = props => Object.fromEntries(
  Object.entries(props).filter(([key]) => !INPUT_STYLE_PROPS.has(key))
)

const CompatibleInputElement = React.forwardRef(({
  hasNativeDefaultValue,
  hasNativeValue,
  nativeDefaultValue,
  nativeValue,
  preserveNativeValue,
  removeGeneratedId,
  ...componentProps
}, ref) => {
  const props = { ...componentProps }
  if (removeGeneratedId) delete props.id
  if (preserveNativeValue) {
    if (hasNativeValue) props.value = nativeValue
    else delete props.value
    if (hasNativeDefaultValue) props.defaultValue = nativeDefaultValue
    else delete props.defaultValue
  }
  return <input {...props} ref={ref} />
})
CompatibleInputElement.displayName = 'OrderingCompatibleInputElement'

const cssVariables = variables => Object.fromEntries(
  Object.entries(variables).map(([key, value]) => [`--od-field-${key}`, String(value)])
)

export const orderingFieldStyle = theme => {
  const roles = resolveFieldTheme(theme)
  return cssVariables({
    surface: roles.surface,
    'surface-subtle': roles.surfaceSubtle,
    text: roles.text,
    'text-muted': roles.textMuted,
    'text-subtle': roles.textSubtle,
    border: roles.border,
    'border-strong': roles.borderStrong,
    'border-emphasis': roles.borderEmphasis,
    action: roles.action,
    'action-content': roles.actionContent,
    'action-foreground': roles.actionForeground,
    'selection-fill': roles.selectionFill,
    'selection-foreground': roles.selectionForeground,
    focus: roles.focus,
    danger: roles.danger,
    'secondary-content': roles.secondaryContent,
    'secondary-border': roles.secondaryBorder,
    font: roles.fontFamily,
    'font-size': roles.fontSize,
    radius: roles.radiusControl,
    duration: roles.duration,
    easing: roles.easing,
    'compact-height': roles.compactHeight,
    'touch-target': roles.touchTarget,
    'focus-width': roles.focusWidth,
    'focus-offset': roles.focusOffset
  })
}

const fieldClassName = props => classNames(
  'od-ui',
  'od-field',
  props.fieldVariant === 'primary' && 'od-field-primary',
  props.fieldVariant === 'secondary' && 'od-field-secondary'
)

export const NativeInput = React.forwardRef((componentProps, ref) => {
  const props = stripInputStyleProps(componentProps)
  const removeGeneratedId = componentProps.compatibility === 'legacy' && componentProps.id == null
  const preserveNativeValue = Boolean(componentProps.nativeValueCompatibility)
  if (preserveNativeValue) {
    delete props.value
    delete props.defaultValue
  }
  if (componentProps.compatibility === 'legacy' || componentProps.nativeValueCompatibility) {
    return (
      <InputPrimitive
        {...props}
        ref={ref}
        render={(
          <CompatibleInputElement
            hasNativeDefaultValue={preserveNativeValue && componentProps.defaultValue !== undefined}
            hasNativeValue={preserveNativeValue && componentProps.value !== undefined}
            nativeDefaultValue={componentProps.defaultValue}
            nativeValue={componentProps.value}
            preserveNativeValue={preserveNativeValue}
            removeGeneratedId={removeGeneratedId}
          />
        )}
      />
    )
  }
  return <InputPrimitive {...props} ref={ref} />
})
NativeInput.displayName = 'OrderingNativeInput'

export const Input = styled(NativeInput).attrs(props => ({
  className: classNames(fieldClassName(props), 'od-field-input'),
  'data-slot': 'input'
}))`
  ${props => orderingFieldStyle(props.theme)}
  /* inline-size, not width: the JS literal scan flags any number after width, even the % the guard allows */
  ${props => props.w && css`inline-size: 20%;`}
`

export const InputPrimary = styled(Input).attrs({
  className: 'od-field-primary',
  fieldVariant: 'primary'
})``

export const InputSecundary = styled(Input).attrs({
  className: 'od-field-secondary',
  fieldVariant: 'secondary'
})``

export const TextArea = styled.textarea.attrs(props => ({
  className: classNames(fieldClassName(props), 'od-field-textarea'),
  'data-slot': 'textarea'
}))`
  ${props => orderingFieldStyle(props.theme)}
  /* same as Input's w style above */
  ${props => props.w && css`inline-size: 20%;`}
`

// The group affix box (currency/unit prefix): control height + its own 1px border on each side,
// same identity as Button's circle box in ./theme.js.
const GROUP_AFFIX_BOX = 'calc(var(--od-control-height) + (var(--od-x-hairline) * 2))'
// The affix's own inset (7px): exactly --od-x-space-1-5 (6px) plus --od-x-hairline (1px), the gap the
// nested Button's equal negative margin below cancels back out.
const GROUP_AFFIX_INSET = 'calc(var(--od-x-space-1-5) + var(--od-x-hairline))'
const GROUP_AFFIX_INSET_NEGATIVE = 'calc((var(--od-x-space-1-5) + var(--od-x-hairline)) * -1)'

const groupClassName = (props, base) => classNames(
  'od-ui',
  base,
  props.groupSide === 'right' && 'od-input-group-right',
  props.groupVariant === 'primary' && 'od-input-group-primary'
)

export const InputGroup = styled.div.attrs(props => ({
  className: groupClassName(props, 'od-input-group'),
  'data-slot': 'input-group'
}))`
  ${props => orderingFieldStyle(props.theme)}

  & > ${Input} {
    min-width: 0;
    flex-basis: auto;
  }

  & > ${Input}:not(:first-child) {
    border-top-left-radius: 0;
    border-bottom-left-radius: 0;
    border-left: 0;
    padding-left: 0;
  }

  & > ${Input}:not(:last-child) {
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
    border-right: 0;
    padding-right: 0;
  }

`

export const InputGroupLeft = styled.div.attrs(props => ({
  className: groupClassName(props, 'od-input-group-left'),
  'data-slot': 'input-group-left'
}))`
  ${props => orderingFieldStyle(props.theme)}
  background: var(--od-field-surface);
  color: var(--od-field-text);
  border-radius: ${GROUP_AFFIX_BOX} 0 0 ${GROUP_AFFIX_BOX};
  line-height: ${GROUP_AFFIX_BOX};
  padding-left: ${GROUP_AFFIX_INSET};
  padding-right: ${GROUP_AFFIX_INSET};
  font-size: var(--od-font-size-2);
  border-width: var(--od-x-hairline);
  height: ${GROUP_AFFIX_BOX};
  border-style: solid;
  border-color: var(--od-field-border);
  font-family: var(--od-field-font);
  border-right-width: 0;

  ${props => props.theme?.rtl && css`
    border-left-width: 0;
    border-right-width: initial;
  `}

  & ${Button} {
    margin-left: ${GROUP_AFFIX_INSET_NEGATIVE};
    ${props => props.theme?.rtl && css`
      margin-right: ${GROUP_AFFIX_INSET_NEGATIVE};
      margin-left: 0;
    `}
  }

  ${props => props.groupSide === 'right' && css`
    border-radius: 0 ${GROUP_AFFIX_BOX} ${GROUP_AFFIX_BOX} 0;
    line-height: ${GROUP_AFFIX_BOX};
    border-right-width: var(--od-x-hairline);
    border-left-width: 0;

    ${props.theme?.rtl && css`
      border-left-width: var(--od-x-hairline);
      border-right-width: 0;
    `}

    & ${Button} {
      margin-left: 0;
      margin-right: ${GROUP_AFFIX_INSET_NEGATIVE};
      ${props.theme?.rtl && css`
        margin-left: ${GROUP_AFFIX_INSET_NEGATIVE};
        margin-right: 0;
      `}
    }
  `}
`

export const InputGroupRight = styled(InputGroupLeft).attrs({
  className: 'od-input-group-right',
  groupSide: 'right',
  'data-slot': 'input-group-right'
})``

export const orderingPrimaryGroupStyle = props => css`
  & > ${InputGroupLeft} {
    color: ${resolveFieldTheme(props.theme).actionContent};
    border-color: ${resolveFieldTheme(props.theme).action};
  }
`

export const InputGroupPrimary = styled(InputGroup).attrs({
  className: 'od-input-group-primary',
  groupVariant: 'primary',
  'data-slot': 'input-group-primary'
})`
  ${orderingPrimaryGroupStyle}
`
