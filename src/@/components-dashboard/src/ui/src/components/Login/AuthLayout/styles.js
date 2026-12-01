import React from 'react'
import styled, { css } from 'styled-components'
import { orderingBrandScope, orderingFocusRing } from '../../../styles/OrderingBrand'
import './auth-layout.css'

/**
 * Login on Ordering.co brand tokens (`--od-*`, light and dark). Legacy
 * styled-components surface: values come from the token adapter, not the
 * global theme.json, so the form keeps the brand on every tenant.
 *
 * every value reads --od-* / --od-x-* (the access ones are `--od-x-auth-*`, src/brand/candidates.css). The breakpoints
 * are in auth-layout.css (a width in an @media prelude is a literal only CSS may hold), hooked by the `odc-auth-*` classes the
 * `attrs` below add. Sizes of a box read `inline-size` / `max-inline-size` (same box in LTR and RTL): the guard reads `width: 100%`
 * in a JS string as a pixel width.
 */

export const LoginContainer = styled.div`
  ${orderingBrandScope}
  inline-size: 100%;
  min-height: ${({ $isPopup }) => $isPopup ? 'var(--od-x-auth-popup-min)' : '100vh'};
  display: flex;
  background: var(--od-bg);
  color: var(--od-text);
  font-family: var(--od-font-sans);
  font-size: var(--od-font-size-2);
  line-height: var(--od-line-body);
  -webkit-font-smoothing: antialiased;

  *, *::before, *::after {
    box-sizing: border-box;
  }
`

const HeroSide = styled.aside.attrs({ className: 'odc-auth-hero' })`
  display: none;
  position: relative;
  overflow: hidden;
  background-color: var(--od-x-auth-hero-bg);
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  color: var(--od-x-auth-hero-fg);
  border-inline-end: var(--od-stroke) solid var(--od-border);

  ${({ $grid }) => $grid && css`
    &::before {
      content: '';
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(var(--od-x-auth-hero-grid) var(--od-stroke), transparent var(--od-stroke)),
        linear-gradient(90deg, var(--od-x-auth-hero-grid) var(--od-stroke), transparent var(--od-stroke));
      background-size: var(--od-x-auth-grid-size) var(--od-x-auth-grid-size);
      background-position: calc(var(--od-stroke) * -1) calc(var(--od-stroke) * -1);
      mask-image: var(--od-x-auth-grid-mask);
      pointer-events: none;
    }
  `}

  > * {
    position: relative;
  }
`

/** Brand panel: ink with a grid by default, or the project background image. */
export const LoginHeroContainer = ({ bgimage, children }) => {
  const style = bgimage
    ? { backgroundImage: `var(--od-x-auth-hero-scrim), url(${bgimage})` }
    : undefined
  return <HeroSide style={style} $grid={!bgimage}>{children}</HeroSide>
}

export const HeroLogo = styled.img`
  display: block;
  block-size: var(--od-x-auth-logo-height);
  max-inline-size: var(--od-x-auth-logo-max);
  object-fit: contain;
  object-position: left center;

  ${({ theme }) => theme?.rtl && css`
    object-position: right center;
  `}
`

export const HeroBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-6);
`

export const HeroCaption = styled.p`
  margin: 0;
  max-inline-size: var(--od-x-auth-caption-measure);
  color: var(--od-x-auth-hero-fg);
  font-size: var(--od-x-auth-caption-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-auth-caption-leading);
  letter-spacing: var(--od-x-auth-caption-tracking);
`

/** One operational route: order → store → driver → customer. */
export const Route = styled.ol`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  max-inline-size: var(--od-x-auth-route-max);
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--od-space-3);
    /* : the page may inherit a physical text-align (left); logical start keeps each label under its dot in RTL. */
    text-align: start;
    color: var(--od-x-auth-hero-muted);
    font-size: var(--od-type-control-size);
    font-weight: var(--od-font-weight-medium);
  }

  li::before {
    content: '';
    inline-size: var(--od-x-auth-node);
    block-size: var(--od-x-auth-node);
    border: var(--od-x-auth-node-border) solid var(--od-x-auth-hero-node-border);
    border-radius: 50%;
    background: var(--od-x-auth-hero-bg);
    z-index: var(--od-x-layer-raised);
  }

  li:not(:last-child)::after {
    content: '';
    position: absolute;
    /* the middle of the node: (node - hairline) / 2 */
    top: calc((var(--od-x-auth-node) - var(--od-stroke)) / 2);
    left: var(--od-x-auth-node);
    right: 0;
    block-size: var(--od-stroke);
    background: var(--od-x-auth-hero-line);
  }

  li:first-child {
    color: var(--od-x-auth-hero-fg);
  }

  li:first-child::before {
    border-color: var(--od-action);
    background: var(--od-action);
    box-shadow: 0 0 0 var(--od-space-1) var(--od-x-auth-hero-halo);
  }

  li:first-child::after {
    background: var(--od-action);
  }

  ${({ theme }) => theme?.rtl && css`
    li:not(:last-child)::after {
      left: 0;
      right: var(--od-x-auth-node);
    }
  `}
`

export const FormSide = styled.main.attrs({ className: 'odc-auth-form-side' })`
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--od-space-6) var(--od-space-5);
  /* In auth-layout.css: at 320px the 24px side padding leaves a 272px panel, narrower than the six 44px OTP boxes need, so the
     narrowest viewports trim it; from 768px the padding grows. */
`

export const FormPanel = styled.div`
  inline-size: 100%;
  max-inline-size: var(--od-x-auth-panel);
`

export const MobileLogo = styled.div.attrs({ className: 'odc-auth-mobile-logo' })`
  margin-bottom: var(--od-space-6);

  img {
    display: block;
    block-size: var(--od-x-auth-logo-mobile-height);
    max-inline-size: var(--od-x-auth-logo-mobile-max);
    object-fit: contain;
    object-position: left center;
  }
`

/** Context line above the title, e.g. "Sign in to connect to docs.ordering.co". */
export const AuthNotice = styled.p`
  display: inline-flex;
  margin: 0 0 var(--od-space-4);
  padding: var(--od-space-1) var(--od-x-space-2-5);
  border-radius: var(--od-radius-round);
  background: var(--od-action-soft);
  color: var(--od-action-content);
  font-size: var(--od-type-secondary-size);
  font-weight: var(--od-font-weight-medium);
`

export const TitleFormSide = styled.div`
  margin-bottom: var(--od-space-6);

  h1 {
    margin: 0 0 var(--od-space-2);
    color: var(--od-text);
    font-size: var(--od-font-size-6);
    font-weight: var(--od-font-weight-semibold);
    line-height: var(--od-line-heading);
    letter-spacing: var(--od-tracking-heading);
  }

  p {
    margin: 0;
    color: var(--od-text-muted);
    font-size: var(--od-font-size-2);
  }
`

export const Tabs = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--od-space-1);
  padding: var(--od-space-1);
  margin-bottom: var(--od-space-5);
  background: var(--od-surface-subtle);
  border-radius: var(--od-radius-component);
`

export const Tab = styled.button`
  /* Segmented tabs of equal width while they fit (flex: 1 1 0). The floor is the
     longest word of the label (min-width: min-content), so no word is ever split
     mid-word (en "Password") and a long one (nl "Telefoonnummer", da
     "Telefonnummer", el "Αριθμός τηλεφώνου") never widens the page. When the
     floors do not fit in one row the track wraps the tabs onto a second row
     instead of breaking words or overflowing the viewport. text-wrap: balance
     keeps a hyphenated word (da/nl "e-mail") whole when a label must wrap. */
  flex: 1 1 0;
  min-width: min-content;
  text-wrap: balance;
  min-height: var(--od-x-control-height);
  padding: var(--od-space-1) var(--od-space-2);
  border: 0;
  border-radius: var(--od-radius-control);
  background: transparent;
  color: var(--od-text-muted);
  font: inherit;
  font-size: var(--od-font-size-2);
  font-weight: var(--od-font-weight-medium);
  cursor: pointer;
  transition: background-color var(--od-duration-fast), color var(--od-duration-fast);

  &:hover {
    color: var(--od-text);
  }

  &:focus-visible {
    ${orderingFocusRing}
  }

  ${({ $active }) => $active && css`
    background: var(--od-surface);
    color: var(--od-text);
    box-shadow: var(--od-shadow-1);
  `}

  /* Row #53: 32px is short of the 44px touch target. On a coarse pointer the box itself grows (not a 44px area over a 32px
     box): the tabs wrap onto rows with a 4px gap, and two 44px areas over 32px boxes would overlap. */
  @media (pointer: coarse) {
    min-height: var(--od-x-target-coarse);
  }
`

export const FormInput = styled.form`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
  inline-size: 100%;
`

export const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-2);

  label {
    margin: 0;
    color: var(--od-text);
    font-size: var(--od-font-size-2);
    font-weight: var(--od-font-weight-medium);
  }
`

const controlStyles = css`
  inline-size: 100%;
  block-size: var(--od-x-target-coarse);
  padding: 0 var(--od-space-3);
  border: var(--od-stroke) solid var(--od-border-strong);
  border-radius: var(--od-radius-component);
  background: var(--od-surface);
  color: var(--od-text);
  font: inherit;
  font-size: var(--od-font-size-3);
  outline: none;
  transition: border-color var(--od-duration-fast);

  &::placeholder {
    color: var(--od-text-muted);
    opacity: 0.7;
  }

  &:hover {
    border-color: var(--od-text-muted);
  }

  &:focus-visible {
    border-color: var(--od-action);
    ${orderingFocusRing}
  }

  &[aria-invalid='true'] {
    border-color: var(--od-danger-functional);
  }

  /* from 768px the text is 14px, not 16px: in auth-layout.css */
`

export const TextInput = styled.input.attrs({ className: 'odc-auth-input' })`
  ${controlStyles}
`

export const InputWithIcon = styled.div`
  position: relative;
  display: flex;
  align-items: center;

  ${TextInput} {
    padding-inline-start: calc(var(--od-space-6) + var(--od-space-2));
  }

  > svg {
    position: absolute;
    inset-inline-start: var(--od-space-3);
    inline-size: var(--od-x-auth-icon);
    block-size: var(--od-x-auth-icon);
    color: var(--od-text-muted);
    pointer-events: none;
  }
`

export const WrapperPassword = styled(InputWithIcon)`
  ${TextInput} {
    padding-inline-end: var(--od-space-7);
  }
`

export const TogglePassword = styled.button`
  position: absolute;
  inset-inline-end: var(--od-space-1);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  inline-size: var(--od-x-auth-toggle);
  block-size: var(--od-x-auth-toggle);
  padding: 0;
  border: 0;
  border-radius: var(--od-radius-control);
  background: transparent;
  color: var(--od-text-muted);
  cursor: pointer;

  svg {
    inline-size: var(--od-x-auth-icon);
    block-size: var(--od-x-auth-icon);
  }

  &:hover {
    color: var(--od-text);
  }

  &:focus-visible {
    ${orderingFocusRing}
  }

  /*  A-1: 36px is short of the 44px touch target. On a coarse pointer the toggle takes the field's full height
     (44px), flush with its end; it is transparent, so only the hit area and the focus ring grow. */
  @media (pointer: coarse) {
    inset-inline-end: 0;
    inline-size: var(--od-x-target-coarse);
    block-size: var(--od-x-target-coarse);
  }
`

export const PhoneNumberWrapper = styled.div.attrs({ className: 'odc-auth-phone' })`
  .PhoneInput {
    gap: var(--od-space-2);
  }

  .PhoneInputInput {
    ${controlStyles}
  }

  .PhoneInputCountry {
    padding: 0 var(--od-x-space-2-5);
    block-size: var(--od-x-target-coarse);
    border: var(--od-stroke) solid var(--od-border-strong);
    border-radius: var(--od-radius-component);
    background: var(--od-surface);
  }
`

export const ReCAPTCHAWrapper = styled.div`
  display: flex;
  justify-content: center;
`

const buttonBase = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--od-space-2);
  inline-size: 100%;
  min-height: var(--od-x-target-coarse);
  padding: 0 var(--od-space-4);
  border-radius: var(--od-radius-component);
  font: inherit;
  font-size: var(--od-font-size-2);
  font-weight: var(--od-font-weight-semibold);
  text-decoration: none;
  cursor: pointer;
  transition: background-color var(--od-duration-fast), border-color var(--od-duration-fast);

  svg {
    inline-size: var(--od-x-auth-icon);
    block-size: var(--od-x-auth-icon);
  }

  &:focus-visible {
    ${orderingFocusRing}
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`

export const PrimaryButton = styled.button`
  ${buttonBase}
  border: 0;
  background: var(--od-action);
  color: var(--od-action-foreground);

  &:hover:not(:disabled) {
    background: var(--od-action-hover);
  }
`

export const SecondaryButton = styled.button`
  ${buttonBase}
  border: var(--od-stroke) solid var(--od-border-strong);
  background: var(--od-surface);
  color: var(--od-text);

  &:hover:not(:disabled) {
    background: var(--od-surface-subtle);
  }
`

export const RedirectLink = styled.p`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  /* : on a coarse pointer the link box is 44px tall; stretch (the default) left the phrase at the top of the row and the
     link text 11px lower. Centring puts both texts on one line, as on main. */
  align-items: center;
  gap: var(--od-space-1);
  margin: 0;
  color: var(--od-text-muted);
  font-size: var(--od-font-size-2);

  a {
    color: var(--od-action-content);
    font-weight: var(--od-font-weight-medium);
    text-decoration: none;
    border-radius: var(--od-x-space-half);

    &:hover {
      text-decoration: underline;
    }

    &:focus-visible {
      ${orderingFocusRing}
    }

    /* A text link is 22px tall; on a coarse pointer it gets the 44px touch
       target as box height, with the text still centred and still a link. */
    @media (pointer: coarse) {
      display: inline-flex;
      align-items: center;
      min-height: var(--od-x-target-coarse);
    }
  }
`

export const Divider = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-3);
  margin: var(--od-space-5) 0 var(--od-space-4);
  color: var(--od-text-muted);
  font-size: var(--od-type-secondary-size);

  &::before,
  &::after {
    content: '';
    flex: 1;
    block-size: var(--od-stroke);
    background: var(--od-border);
  }
`

export const SignupLink = styled(RedirectLink)`
  margin-top: var(--od-space-5);
`

export const OtpHeader = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--od-space-1);
  text-align: center;
  color: var(--od-text-muted);
`

export const CountdownTimer = styled.span`
  color: var(--od-text);
  font-size: var(--od-font-size-6);
  font-weight: var(--od-font-weight-semibold);
  font-variant-numeric: tabular-nums;
  line-height: var(--od-line-heading);
`

export const OtpWrapper = styled.div.attrs({ className: 'odc-auth-otp' })`
  inline-size: 100%;

  .otp-container {
    display: flex;
    justify-content: center;
    gap: var(--od-space-2);
    /* Six 44px boxes need 264px plus five gaps; the 288px panel at 320px only fits gaps of 4.8px or less: below 360px the gap
       is half of space-2, in auth-layout.css. */
  }

  .otp-input {
    width: var(--od-x-target-coarse) !important;
    height: var(--od-x-auth-otp-height);
    border: var(--od-stroke) solid var(--od-border-strong);
    border-radius: var(--od-radius-component);
    background: var(--od-surface);
    color: var(--od-text);
    font: inherit;
    font-size: var(--od-x-auth-otp-font);
    font-weight: var(--od-font-weight-semibold);
    outline: none;

    &:focus-visible {
      border-color: var(--od-action);
      ${orderingFocusRing}
    }

    &::placeholder {
      color: var(--od-text-muted);
      opacity: 0.4;
    }
  }
`

export const ResendCode = styled.button`
  align-self: center;
  padding: var(--od-x-space-half) var(--od-space-1);
  border: 0;
  border-radius: var(--od-x-space-half);
  background: transparent;
  color: var(--od-action-content);
  font: inherit;
  font-weight: var(--od-font-weight-medium);
  cursor: pointer;

  &:disabled {
    color: var(--od-text-muted);
    cursor: not-allowed;
  }

  &:focus-visible {
    ${orderingFocusRing}
  }

  /*  (decision 12): the text button is 26px tall. On a coarse pointer the box itself grows to 44px (not an overlay),
     so it cannot cross the Cancel button or the code boxes around it; the column gap keeps them apart. */
  @media (pointer: coarse) {
    min-block-size: var(--od-x-target-coarse);
  }
`
