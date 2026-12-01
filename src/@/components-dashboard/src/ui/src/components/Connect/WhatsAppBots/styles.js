import styled, { css, keyframes } from 'styled-components'

export const ErrorBox = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-x-space-2-5);
  margin-top: var(--od-space-5);
  padding: var(--od-x-space-3-5);
  border-radius: var(--od-radius-component);
  background-color: var(--od-danger-soft);
  color: var(--od-danger-functional);
  font-size: var(--od-x-type-body-size);

  p {
    margin: 0;
  }
`

export const PanelBody = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--od-space-4);
  inline-size: 100%;
  min-width: 0;
  padding: var(--od-space-5);
  box-sizing: border-box;
  container-type: inline-size;
`

export const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-1-5);
  min-width: 0;
  font-size: var(--od-x-type-ui-size);
  font-weight: var(--od-font-weight-semibold);
  color: var(--od-text);

  input:not([type='color']) {
    inline-size: 100%;
    min-width: 0;
    box-sizing: border-box;
  }
`

export const Hint = styled.p`
  margin: 0;
  font-size: var(--od-x-type-caption-size);
  font-weight: var(--od-font-weight-regular);
  color: var(--od-text-muted);
`

export const ColorRow = styled.div`
  display: grid;
  grid-template-columns: var(--od-x-control-height-lg) minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--od-space-2);
  min-width: 0;

  input:not([type='color']) {
    inline-size: 100%;
    block-size: var(--od-x-control-height-lg);
    min-width: 0;
    box-sizing: border-box;
  }
`

export const ColorClear = styled.button`
  block-size: var(--od-x-control-height-lg);
  padding: 0 var(--od-space-3);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  color: var(--od-text);
  font-size: var(--od-x-type-body-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    border-color: var(--od-action-content);
    color: var(--od-action-content);
  }
`

export const ColorPair = styled.div.attrs({ className: 'wabot-color-pair' })`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--od-space-3) var(--od-space-4);
  min-width: 0;

  > * {
    min-width: 0;
  }
`

export const SectionLabel = styled.span`
  display: block;
  font-size: var(--od-x-type-ui-size);
  font-weight: var(--od-font-weight-semibold);
  color: var(--od-text);
`

export const SkeletonStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-4);
  inline-size: 100%;

  .sk-line,
  .sk-grow,
  .sk-fixed {
    line-height: 0;
  }

  .sk-line,
  .sk-grow {
    display: block;
  }

  .sk-line {
    inline-size: 100%;
  }

  .sk-grow {
    flex: 1;
    min-width: 0;
  }

  .sk-fixed {
    display: inline-block;
    flex: none;
    width: auto;
  }

  .sk-line .react-loading-skeleton,
  .sk-grow .react-loading-skeleton {
    display: block;
    inline-size: 100%;
  }

  .sk-hint {
    display: flex;
    flex-direction: column;
    gap: var(--od-x-space-half);
  }
`

export const Swatch = styled.input`
  inline-size: var(--od-x-control-height-lg);
  block-size: var(--od-x-control-height-lg);
  padding: 0;
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  cursor: pointer;

  &::-webkit-color-swatch-wrapper {
    padding: 0;
  }

  &::-webkit-color-swatch {
    border: none;
    border-radius: var(--od-radius-component);
  }
`

const selectCaret = (color) => encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="8" viewBox="0 0 12 8" fill="none"><path d="M1 1.5L6 6.5L11 1.5" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
)

export const BranchSelect = styled.select`
  inline-size: 100%;
  box-sizing: border-box;
  appearance: none;
  background-color: var(--od-bg);
  background-image: url("data:image/svg+xml,${props => selectCaret(props.theme.colors.headingColor)}");
  background-repeat: no-repeat;
  background-position: ${props => props.theme?.rtl ? 'left' : 'right'} var(--od-x-space-3-5) center;
  background-size: var(--od-x-icon-xs) var(--od-x-dot-lg);
  color: var(--od-text);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
  font-size: var(--od-x-type-body-size);
  padding: var(--od-x-space-2-5) var(--od-x-space-3-5);
  padding-inline-end: var(--od-space-6);

  &::-ms-expand {
    display: none;
  }
`

export const BrandTrigger = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
  inline-size: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: var(--od-x-space-2-5) var(--od-x-space-3-5);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  color: ${props => props.$placeholder ? 'var(--od-text-muted)' : 'var(--od-text)'};
  font-size: var(--od-x-type-body-size);
  font-weight: var(--od-font-weight-regular);
  text-align: start;
  cursor: pointer;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  svg {
    flex: none;
  }
`

export const BrandTriggerLabel = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

export const BrandMenu = styled.div`
  position: fixed;
  z-index: calc(var(--od-x-layer-overlay) + 9); /* mounts in the dialog host: the overlay role, the same step as P/menu.css */
  box-sizing: border-box;
  max-inline-size: calc(100vw - var(--od-space-5));
  padding: var(--od-space-1) 0;
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  box-shadow: var(--od-x-pop-shadow);
`

export const BrandList = styled.div`
  max-block-size: calc(var(--od-x-row-compact) * 5.5);
  overflow-y: auto;
`

export const BrandOption = styled.button`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
  inline-size: 100%;
  min-block-size: var(--od-x-row-compact);
  box-sizing: border-box;
  padding: var(--od-space-2) var(--od-space-3);
  border: 0;
  background: transparent;
  color: var(--od-text);
  font-size: var(--od-x-type-body-size);
  font-weight: var(--od-font-weight-regular);
  text-align: start;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--od-text-muted)22;
    outline: none;
  }

  &[aria-disabled='true'] {
    color: var(--od-text-muted);
    cursor: not-allowed;
    opacity: 0.6;
  }
`

export const BrandCheck = styled.span`
  display: inline-flex;
  flex: none;
  inline-size: var(--od-x-icon);
  color: var(--od-action-content);
`

const brandSpin = keyframes`
  to { transform: rotate(360deg); }
`

export const BrandSpinner = styled.span`
  inline-size: var(--od-x-icon-sm);
  block-size: var(--od-x-icon-sm);
  flex: none;
  border: var(--od-x-indicator) solid var(--od-border);
  border-top-color: var(--od-action-content);
  border-radius: 50%;
  animation: ${brandSpin} calc(var(--od-duration-slow) * 2) linear infinite;
`

export const BrandMore = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--od-space-2);
  padding: var(--od-space-2) var(--od-space-3);
  color: var(--od-text-muted);
  font-size: var(--od-x-type-caption-size);
`

export const PanelActions = styled.div`
  display: flex;
  align-items: stretch;
  gap: var(--od-space-3);

  button {
    flex: 1 1 0;
    min-width: 0;
  }
`

export const SavedNote = styled.span`
  font-size: var(--od-x-type-ui-size);
  font-weight: var(--od-font-weight-semibold);
  color: var(--od-success-functional);
`

export const ConnectionSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-3-5);
  min-width: 0;
  padding-bottom: var(--od-space-5);
  border-bottom: var(--od-x-hairline) solid var(--od-border);
`

export const SectionHeader = styled.div`
  h3 {
    margin: 0;
    font-size: var(--od-x-type-lead-size);
    font-weight: var(--od-font-weight-semibold);
    color: var(--od-text);
  }
`

export const SectionDescription = styled.p`
  margin: var(--od-space-1) 0 0;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  font-weight: var(--od-font-weight-regular);
  color: var(--od-text-muted);
`

export const FieldHeading = styled.div`
  display: inline-flex;
  align-items: center;
  gap: var(--od-space-1);
`

export const FieldLabelRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
  min-width: 0;

  button {
    width: auto;
    flex: 0 0 auto;
  }
`

export const ConnectBlock = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--od-x-space-2-5);
  padding: var(--od-x-space-3-5);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);

  button {
    inline-size: 100%;
  }
`

export const ConnectionCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-3-5);
  min-width: 0;
  padding: var(--od-x-space-3-5);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
`

export const RecommendedTag = styled.span`
  display: inline-flex;
  align-items: center;
  padding: var(--od-x-hairline) var(--od-x-space-1-5);
  border-radius: var(--od-radius-component);
  background-color: var(--od-success-soft);
  color: var(--od-success-functional);
  font-size: var(--od-x-type-caption-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
`

export const PhoneLine = styled.p`
  margin: 0;
  font-size: var(--od-x-type-body-size);
  color: var(--od-text);

  span {
    color: var(--od-text-muted);
  }
`

export const DiagnoseRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-3);
  min-width: 0;
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
  font-size: var(--od-x-type-ui-size);
  color: var(--od-text-muted);
`

export const TextLink = styled.button`
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--od-action-content);
  font-size: var(--od-x-type-ui-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
  text-decoration: underline;
  text-underline-offset: var(--od-x-space-half);
  cursor: pointer;

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-action-content);
    outline-offset: var(--od-focus-ring-offset);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`

export const TextDanger = styled.button`
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--od-danger-functional);
  font-size: var(--od-x-type-body-size);
  font-weight: var(--od-font-weight-semibold);
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`

export const StatusRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-3);
`

export const ConnectionBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--od-space-1);
  padding: var(--od-x-space-half) var(--od-x-space-2-5);
  border-radius: var(--od-radius-component);
  font-size: var(--od-x-type-caption-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-body);
  color: var(--od-text-muted);
  background-color: var(--od-surface-subtle);

  ${({ status }) => status === 'connected' && css`
    color: var(--od-success-functional);
    background-color: var(--od-success-soft);
  `}

  ${({ status }) => status === 'error' && css`
    color: var(--od-danger-functional);
    background-color: var(--od-danger-soft);
  `}
`

export const ReasonText = styled.p`
  margin: 0;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-danger-functional);
`

export const AuthOptions = styled.fieldset`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-2);
  margin: 0;
  padding: 0;
  border: none;

  legend {
    margin-bottom: var(--od-x-space-1-5);
    font-size: var(--od-x-type-ui-size);
    font-weight: var(--od-font-weight-semibold);
    color: var(--od-text);
  }
`

export const AuthOption = styled.label`
  display: flex;
  align-items: flex-start;
  gap: var(--od-x-space-2-5);
  margin: 0;
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
  cursor: pointer;
  transition: border-color var(--od-duration-base) var(--od-ease-standard), background-color var(--od-duration-base) var(--od-ease-standard);

  input {
    margin-top: var(--od-x-space-half);
    accent-color: var(--od-action-content);
  }

  .option-title {
    display: flex;
    align-items: center;
    gap: var(--od-space-2);
    font-size: var(--od-x-type-body-size);
    font-weight: var(--od-font-weight-semibold);
    color: var(--od-text);
  }

  .option-description {
    display: block;
    font-size: var(--od-x-type-caption-size);
    color: var(--od-text-muted);
  }

  ${({ checked }) => checked && css`
    border-color: var(--od-action-content);
    background-color: var(--od-action-soft);
  `}

  ${({ disabled }) => disabled && css`
    cursor: not-allowed;
    opacity: 0.6;
  `}
`

export const PinBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-3);
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);

  .pin-value {
    display: inline-flex;
    align-items: center;
    gap: var(--od-space-2);
    min-width: 0;
    font-size: var(--od-x-type-ui-size);
    font-weight: var(--od-font-weight-semibold);
    font-variant-numeric: tabular-nums;
    color: var(--od-text);
  }

  .pin-value > span:first-child {
    font-weight: var(--od-font-weight-regular);
    color: var(--od-text-muted);
  }
`

export const FieldGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--od-space-3) var(--od-space-4);
  min-width: 0;

  > * {
    min-width: 0;
  }

  > :not(.half) {
    grid-column: 1 / -1;
  }
`

export const InlineRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
`

export const ConnectionActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--od-space-2);

  > button:first-child {
    flex: 1 1 var(--od-x-search-min);
  }
`

export const DangerButton = styled.button`
  padding: 0 var(--od-x-space-3-5);
  line-height: var(--od-x-leading-ui);
  font-size: var(--od-x-type-body-size);
  border-radius: var(--od-radius-component);
  cursor: pointer;
  color: var(--od-danger-functional);
  background: transparent;
  border: var(--od-x-hairline) solid var(--od-danger-functional);
  transition: background-color var(--od-duration-base) var(--od-ease-standard);

  &:hover:not(:disabled) {
    background-color: var(--od-danger-soft);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`

export const Notice = styled.div`
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border-radius: var(--od-radius-component);
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-success-functional);
  background-color: var(--od-success-soft);

  ${({ type }) => type === 'error' && css`
    color: var(--od-danger-functional);
    background-color: var(--od-danger-soft);
  `}

  ul {
    margin: var(--od-space-1) 0 0;
    padding-inline-start: var(--od-space-4);
  }
`

export const Warning = styled.div`
  display: flex;
  align-items: flex-start;
  gap: var(--od-x-space-2-5);
  margin: 0;
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border: var(--od-x-hairline) solid var(--od-warning-signal);
  border-radius: var(--od-radius-component);
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text);
  background-color: var(--od-warning-soft);

  svg {
    flex: none;
    margin-top: var(--od-x-hairline);
    color: var(--od-warning-functional);
  }
`

export const TestModalBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-3-5);
`

export const TestPhone = styled.p`
  margin: 0;
  padding: var(--od-space-3) var(--od-x-space-3-5);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
  font-size: var(--od-x-type-body-size);

  span {
    font-weight: var(--od-font-weight-semibold);
  }
`

export const QrBlock = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--od-x-space-2-5);
  padding: var(--od-x-space-3-5);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
`

export const QrFrame = styled.div`
  padding: var(--od-space-2);
  border-radius: var(--od-radius-component);
  background-color: var(--od-white);
  border: var(--od-x-hairline) solid var(--od-border);
  line-height: 0;
`
