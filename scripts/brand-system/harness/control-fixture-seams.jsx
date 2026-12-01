import React, { forwardRef } from 'react'
import { Button as ProductButton, IconButton as ProductIconButton } from '../../../src/@/components-dashboard/src/ui/src/components/Shared/Product/Button'
import { TextArea as ProductTextArea, TextField } from '../../../src/@/components-dashboard/src/ui/src/components/Shared/Product/Field'

// The narrowed styles barrel is a fixture seam for real consumers being migrated in parallel.
const variantOf = (color, outline) => {
  if (outline) return 'secondary'
  if (color === 'danger') return 'danger'
  if (color === 'black' || color === 'secundaryDark') return 'ghost'
  if (color === 'secundary' || color === 'lightPrimary') return 'secondary'
  return 'primary'
}

export const ButtonLink = ({ children, href, disabled, onClick }) => (
  <a className='odc-btn' data-variant='link' href={disabled ? undefined : href} aria-disabled={disabled || undefined} onClick={disabled ? undefined : onClick}>{children}</a>
)
export const LinkButton = ButtonLink

export const Button = forwardRef(function FixtureButton ({
  color, outline, children, as, href, bgtransparent, rectangle, borderRadius,
  initialIcon, circle, style, className, type = 'submit', ...props
}, ref) {
  if (as === 'a' || href) return <ButtonLink href={href} disabled={props.disabled} onClick={props.onClick}>{children}</ButtonLink>
  return <ProductButton ref={ref} type={type} variant={bgtransparent ? 'ghost' : variantOf(color, outline)} {...props}>{children}</ProductButton>
})

export const IconButton = forwardRef(function FixtureIconButton ({
  label, 'aria-label': ariaLabel, title, color, outline, isDisabled, disabled, active, children, className, style, ...props
}, ref) {
  return (
    <ProductIconButton
      ref={ref}
      label={label || ariaLabel || title || 'Action'}
      variant={color ? variantOf(color, outline) : 'ghost'}
      disabled={disabled || isDisabled}
      aria-pressed={active || undefined}
      icon={() => children}
      {...props}
    />
  )
})

const fixtureField = Component => forwardRef(function FixtureField ({
  'aria-label': ariaLabel, label, name, placeholder, onChange, required, className, style, ...props
}, ref) {
  return (
    <Component
      ref={ref}
      label={label || undefined}
      aria-label={ariaLabel || (label ? undefined : placeholder || name || 'Field')}
      name={name}
      placeholder={placeholder}
      required={required}
      requiredLabel={required ? 'Required' : undefined}
      onChange={onChange ? (_value, event) => onChange(event) : undefined}
      {...props}
    />
  )
})

export const Input = fixtureField(TextField)
export const TextArea = fixtureField(ProductTextArea)
