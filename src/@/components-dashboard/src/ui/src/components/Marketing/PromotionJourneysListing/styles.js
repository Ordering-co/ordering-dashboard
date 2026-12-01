// redesign review r1: Quick offers is drawn with Product now (quick-offers.css); the page only imports the product-picker
// pieces from here. The other styled components stay exported because the brand harness (scripts/brand-system/harness/marketing-a3-
// styles.jsx, l8-wave4-styles.jsx) and the l5-a3 rulesets still measure them; retire them together with those fixtures.
import styled, { css } from 'styled-components'

// Brand tokens only (--od-*): the page theme no longer colours this file.
const primary = 'var(--od-action)'
const text = 'var(--od-text)'
const muted = 'var(--od-text-muted)'
const border = 'var(--od-border)'
const surface = 'var(--od-bg)'
const subtle = 'var(--od-surface-subtle)'
const focusRing = css`
  &:focus-visible {
    outline: var(--od-focus-ring-width) solid ${primary};
    outline-offset: var(--od-focus-ring-offset);
  }
`

export const TemplateContent = styled.span`
  display: flex;
  min-width: 0;
  flex-direction: column;
  justify-content: center;
  padding: var(--od-space-4);
  h3 { margin: 0 0 var(--od-x-space-1-5); color: ${text}; font-size: var(--od-type-section-title-size); font-weight: var(--od-font-weight-semibold); line-height: var(--od-x-leading-ui); }
  p { margin: 0 0 var(--od-space-2); color: ${muted}; font-size: var(--od-type-content-size); line-height: var(--od-x-leading-body); }
`

export const TemplateMeta = styled.span`
  color: ${muted};
  font-size: var(--od-type-secondary-size);
  font-weight: var(--od-font-weight-medium);
  line-height: var(--od-x-leading-ui);
`

export const TemplateVisual = styled.span`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  border-left: var(--od-x-hairline) solid ${border};
  background: ${subtle};
  color: ${primary};
  > svg { width: var(--od-x-icon-lg); height: var(--od-x-icon-lg); }
`

export const TemplateAction = styled.span`
  position: absolute;
  right: var(--od-x-space-2-5);
  bottom: var(--od-x-space-2-5);
  display: flex;
  width: var(--od-x-control-height);
  height: var(--od-x-control-height);
  align-items: center;
  justify-content: center;
  border: var(--od-x-hairline) solid ${border};
  border-radius: var(--od-radius-control);
  background: ${surface};
  color: ${text};
  svg { width: var(--od-x-icon); height: var(--od-x-icon); }
`

export const Section = styled.section`
  margin-top: var(--od-space-6);
  > h2 { margin: 0 0 var(--od-space-1); color: ${text}; font-size: var(--od-type-section-title-size); font-weight: var(--od-font-weight-semibold); }
  > p { margin: 0 0 var(--od-x-space-3-5); color: ${muted}; font-size: var(--od-type-content-size); line-height: var(--od-x-leading-body); }
`

export const PromotionCard = styled.article`
  min-width: 0;
  padding: var(--od-space-4);
  border: var(--od-x-hairline) solid ${border};
  border-radius: var(--od-radius-component);
  background: ${surface};
  header { display: flex; min-width: 0; align-items: flex-start; justify-content: space-between; gap: var(--od-space-3); }
  h3 { min-width: 0; margin: var(--od-x-space-half) 0 0; color: ${text}; font-size: var(--od-type-section-title-size); font-weight: var(--od-font-weight-semibold); line-height: var(--od-x-leading-body); overflow-wrap: anywhere; }
  > p {
    display: -webkit-box;
    min-height: var(--od-x-control-height-lg);
    margin: var(--od-x-space-2-5) 0;
    color: ${muted};
    font-size: var(--od-type-content-size);
    line-height: var(--od-x-leading-body);
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
`

export const PromotionControls = styled.div`
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: var(--od-space-2);
`

export const Status = styled.span.attrs(p => ({ 'data-active': p.active ? 'true' : undefined }))`
  padding: var(--od-space-1) var(--od-x-space-1-5);
  border-radius: var(--od-radius-control);
  background: var(--od-surface-subtle);
  color: var(--od-text-muted);
  font-size: var(--od-type-secondary-size);
  font-weight: var(--od-font-weight-semibold);
  &[data-active='true'] { background: var(--od-success-soft); color: var(--od-text); }
`

export const PromotionToggle = styled.label`
  position: relative;
  display: inline-flex;
  width: var(--od-x-target-coarse);
  height: var(--od-x-target-coarse);
  align-items: center;
  justify-content: center;
  cursor: pointer;
  input { position: absolute; width: var(--od-x-hairline); height: var(--od-x-hairline); opacity: 0; }
  span {
    position: relative;
    width: var(--od-x-switch-width);
    height: var(--od-x-switch-height);
    border-radius: var(--od-radius-round);
    background: var(--od-x-control-border);
    transition: background var(--od-duration-base) var(--od-ease-standard);
    &::after {
      position: absolute;
      top: var(--od-x-space-half);
      left: var(--od-x-space-half);
      width: var(--od-x-switch-thumb);
      height: var(--od-x-switch-thumb);
      border-radius: 50%;
      background: var(--od-white);
      box-shadow: var(--od-shadow-1);
      content: '';
      transition: transform var(--od-duration-base) var(--od-ease-standard);
    }
  }
  input:checked + span { background: ${primary}; }
  input:checked + span::after { transform: translateX(calc(var(--od-x-switch-width) - var(--od-x-switch-thumb) - 2 * var(--od-x-space-half))); }
  input:focus-visible + span { outline: var(--od-focus-ring-width) solid ${primary}; outline-offset: var(--od-focus-ring-offset); }
  input:disabled + span { cursor: wait; opacity: 0.55; }
  @media (prefers-reduced-motion: reduce) { span, span::after { transition: none; } }
`

export const PromotionAction = styled.button`
  min-height: var(--od-x-target-coarse);
  padding: var(--od-space-2) 0;
  border: 0;
  background: transparent;
  color: ${primary};
  cursor: pointer;
  font: inherit;
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-semibold);
  ${focusRing}
  svg { margin-left: var(--od-space-1); vertical-align: calc(var(--od-x-space-half) * -1); }
`

export const PromotionCardActions = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-3);
`

export const PromotionDeleteAction = styled(PromotionAction)`
  color: var(--od-danger-functional);
  svg {
    margin: 0 var(--od-space-1) 0 0;
    vertical-align: calc(var(--od-x-space-half) * -1);
  }
  &:disabled {
    cursor: wait;
    opacity: 0.55;
  }
`

export const Builder = styled.section`
  border: var(--od-x-hairline) solid ${border};
  border-radius: var(--od-radius-panel);
  background: ${surface};
  overflow: hidden;
`

export const BuilderHeader = styled.header`
  display: flex;
  min-height: var(--od-x-profile-avatar);
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-4);
  padding: var(--od-x-space-3-5) var(--od-space-5);
  border-bottom: var(--od-x-hairline) solid ${border};
  h2 { margin: 0 0 var(--od-x-space-half); color: ${text}; font-size: var(--od-type-section-title-size); font-weight: var(--od-font-weight-semibold); }
  p { margin: 0; color: ${muted}; font-size: var(--od-type-content-size); }
`

export const CloseButton = styled.button`
  display: inline-flex;
  width: var(--od-x-target-coarse);
  height: var(--od-x-target-coarse);
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--od-radius-control);
  background: transparent;
  color: ${text};
  cursor: pointer;
  ${focusRing}
  &:hover:not(:disabled) { background: ${subtle}; }
`

export const Field = styled.label.attrs(p => ({ 'data-error': p.error ? 'true' : undefined }))`
  display: flex;
  min-width: 0;
  grid-column: ${p => p.full ? '1 / -1' : 'auto'};
  flex-direction: column;
  gap: var(--od-x-space-1-5);
  color: ${text};
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-semibold);
  input, select, textarea {
    inline-size: 100%;
    min-height: var(--od-x-target-coarse);
    padding: var(--od-x-space-2-5) var(--od-space-3);
    border-width: var(--od-x-hairline);
    border-style: solid;
    border-color: var(--od-border);
    border-radius: var(--od-radius-component);
    background: ${surface};
    color: ${text};
    box-sizing: border-box;
    font: inherit;
    font-size: var(--od-type-control-value-size);
    font-weight: var(--od-font-weight-regular);
  }
  input[type='number'] { appearance: textfield; -moz-appearance: textfield; }
  input[type='number']::-webkit-inner-spin-button, input[type='number']::-webkit-outer-spin-button {
    margin: 0;
    appearance: none;
    -webkit-appearance: none;
  }
  textarea { min-height: calc(var(--od-x-row-comfortable) * 2); resize: vertical; }
  input:focus, select:focus, textarea:focus {
    border-color: ${primary};
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus-ring-color);
    outline-offset: var(--od-x-space-half);
  }
  &[data-error='true'] input, &[data-error='true'] select, &[data-error='true'] textarea { border-color: var(--od-danger-functional); }
`

export const FieldHint = styled.span`
  color: ${muted};
  font-size: var(--od-type-secondary-size);
  font-weight: var(--od-font-weight-regular);
  line-height: var(--od-x-leading-body);
`

export const UnavailableNotice = styled.div`
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border: var(--od-x-hairline) solid ${border};
  border-inline-start: var(--od-x-indicator) solid ${primary};
  border-radius: var(--od-radius-component);
  background: ${subtle};
  color: ${muted};
  font-size: var(--od-type-content-size);
  font-weight: var(--od-font-weight-regular);
  line-height: var(--od-x-leading-body);
`
export const ErrorText = styled.span`color: var(--od-danger-functional); font-size: var(--od-type-secondary-size); font-weight: var(--od-font-weight-medium);`

export const ScopeBox = styled.div.attrs(p => ({ 'data-error': p.error ? 'true' : undefined }))`
  grid-column: 1 / -1;
  padding: var(--od-space-4);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-component);
  background: ${surface};
  &[data-error='true'] { border-color: var(--od-danger-functional); }
  > h3 { margin: 0 0 var(--od-space-1); color: ${text}; font-size: var(--od-type-section-title-size); font-weight: var(--od-font-weight-semibold); }
  > p { margin: 0 0 var(--od-space-3); color: ${muted}; font-size: var(--od-type-content-size); line-height: var(--od-x-leading-body); }
`

export const ScopeModeButton = styled.button.attrs(p => ({ 'data-active': p.active ? 'true' : undefined }))`
  display: flex;
  min-height: var(--od-x-target-coarse);
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  &[data-active='true'] { border-color: var(--od-action); background: var(--od-x-selected); }
  color: ${text};
  cursor: pointer;
  font: inherit;
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-medium);
  text-align: left;
  ${focusRing}
`

export const BusinessOption = styled.label.attrs(p => ({ 'data-selected': p.selected ? 'true' : undefined }))`
  display: flex;
  min-height: var(--od-x-target-coarse);
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
  padding: var(--od-space-2) var(--od-x-space-2-5);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  &[data-selected='true'] { border-color: var(--od-action); background: var(--od-x-selected); }
  color: ${text};
  cursor: pointer;
  font-size: var(--od-type-control-size);
  input { width: var(--od-x-checkbox-box); height: var(--od-x-checkbox-box); accent-color: ${primary}; }
`

export const ChoiceGroup = styled.div`
  display: flex;
  min-height: var(--od-x-target-coarse);
  align-items: center;
  gap: var(--od-x-space-2-5);
  margin-top: var(--od-x-space-2-5);
  color: ${muted};
  font-size: var(--od-type-control-size);
  span { min-width: var(--od-x-control-height-lg); text-align: center; }
`
export const ScopeHint = styled.p`margin: var(--od-space-2) 0 0 !important; color: ${muted}; font-size: var(--od-type-secondary-size) !important;`
export const CheckGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(var(--od-x-search-min), 1fr));
  gap: var(--od-space-2);
  label { display: flex; min-height: var(--od-x-target-coarse); align-items: center; gap: var(--od-space-2); font-size: var(--od-type-control-size); }
`

export const ProductPickerHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--od-space-3);
  margin: var(--od-space-4) 0 var(--od-x-space-2-5);
  h4 { margin: 0 0 var(--od-space-1); color: ${text}; font-size: var(--od-type-control-size); font-weight: var(--od-font-weight-semibold); }
  p { margin: 0; color: ${muted}; font-size: var(--od-type-secondary-size); line-height: var(--od-x-leading-body); }
  p + p { margin-top: var(--od-space-1); }
`

export const ProductSelectionCount = styled.span`
  flex: 0 0 auto;
  padding: var(--od-space-1) var(--od-x-space-1-5);
  border-radius: var(--od-radius-control);
  background: ${subtle};
  color: ${muted};
  font-size: var(--od-type-secondary-size);
  font-weight: var(--od-font-weight-semibold);
`

export const ProductPickerSearch = styled.input`
  inline-size: 100%;
  min-height: var(--od-x-target-coarse);
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border: var(--od-x-hairline) solid ${border};
  border-radius: var(--od-radius-component);
  background: ${surface};
  color: ${text};
  box-sizing: border-box;
  font: inherit;
  font-size: var(--od-type-control-value-size);
  &:focus {
    border-color: ${primary};
    outline-width: var(--od-focus-ring-width);
    outline-style: solid;
    outline-color: var(--od-focus-ring-color);
    outline-offset: var(--od-x-space-half);
  }
`

export const ProductList = styled.div`
  display: flex;
  inline-size: 100%;
  min-width: 0;
  max-height: var(--od-x-select-list-max);
  margin-top: var(--od-x-space-2-5);
  flex-direction: column;
  gap: var(--od-x-space-1-5);
  overflow-y: auto;
  overscroll-behavior: contain;
`

export const ProductOption = styled.label.attrs(p => ({ 'data-selected': p.selected ? 'true' : undefined }))`
  display: flex;
  min-width: 0;
  min-height: var(--od-x-target-coarse);
  align-items: center;
  gap: var(--od-x-space-2-5);
  padding: var(--od-space-2) var(--od-x-space-2-5);
  padding-inline-start: ${p => p.$depth ? 'var(--od-space-6)' : 'var(--od-x-space-2-5)'};
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  &[data-selected='true'] { border-color: var(--od-action); background: var(--od-x-selected); }
  color: ${text};
  cursor: pointer;
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-medium);
  input:not(.od-checkbox) { width: var(--od-x-checkbox-box); height: var(--od-x-checkbox-box); flex: 0 0 auto; accent-color: ${primary}; }
  span { min-width: 0; flex: 1; overflow-wrap: anywhere; }
  svg { flex: 0 0 auto; color: ${primary}; }
`

export const ProductCategory = styled.div`
  min-width: 0;
  margin-inline-start: ${p => p.$depth ? 'var(--od-x-space-3-5)' : '0'};
`

export const ProductCategoryHeader = styled.div.attrs(p => ({ 'data-selected': p.selected ? 'true' : undefined }))`
  display: flex;
  min-width: 0;
  min-height: var(--od-x-target-coarse);
  align-items: center;
  gap: var(--od-space-2);
  padding: var(--od-x-space-1-5) var(--od-x-space-2-5) var(--od-x-space-1-5) var(--od-space-1);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-component);
  background: var(--od-bg);
  &[data-selected='true'] { border-color: var(--od-action); background: var(--od-x-selected); }
  color: ${text};
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-semibold);
  > span:not(:last-child) { min-width: 0; flex: 1; overflow-wrap: anywhere; }
`

export const ProductCategorySelection = styled.label`
  display: inline-flex;
  width: var(--od-x-target-coarse);
  height: var(--od-x-target-coarse);
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  cursor: ${p => p.$disabled ? 'wait' : 'pointer'};
  opacity: ${p => p.$disabled ? 0.55 : 1};
  input:not(.od-checkbox) {
    width: var(--od-x-checkbox-box);
    height: var(--od-x-checkbox-box);
    accent-color: ${primary};
    cursor: ${p => p.$disabled ? 'wait' : 'pointer'};
  }
  input:focus-visible {
    outline: var(--od-focus-ring-width) solid ${primary};
    outline-offset: var(--od-focus-ring-offset);
  }
`

export const ProductCategoryToggle = styled.button`
  display: inline-flex;
  width: var(--od-x-target-coarse);
  height: var(--od-x-target-coarse);
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--od-radius-control);
  background: transparent;
  color: ${muted};
  cursor: pointer;
  ${focusRing}
  svg {
    width: var(--od-x-icon);
    height: var(--od-x-icon);
    transform: ${p => p.theme?.rtl ? 'scaleX(-1) ' : ''}rotate(${p => p['aria-expanded'] ? '90deg' : '0deg'});
    transition: transform var(--od-duration-base) var(--od-ease-standard);
  }
  &:hover { background: ${subtle}; }
  @media (prefers-reduced-motion: reduce) { svg { transition: none; } }
`

export const ProductCategoryMeta = styled.span`
  flex: 0 0 auto;
  padding: var(--od-x-space-half) var(--od-x-space-1-5);
  border-radius: var(--od-radius-control);
  background: ${subtle};
  color: ${muted};
  font-size: var(--od-type-secondary-size);
  font-weight: var(--od-font-weight-semibold);
`

export const ProductCategoryChildren = styled.div`
  display: flex;
  min-width: 0;
  margin-top: var(--od-x-space-1-5);
  flex-direction: column;
  gap: var(--od-x-space-1-5);
`

export const ProductPickerEmpty = styled.div`
  margin-top: var(--od-x-space-2-5);
  padding: var(--od-space-4);
  border: var(--od-x-hairline) dashed ${border};
  border-radius: var(--od-radius-component);
  color: ${muted};
  font-size: var(--od-type-content-size);
  text-align: center;
`

export const ProductPickerLoadMore = styled.button`
  min-height: var(--od-x-target-coarse);
  margin-top: var(--od-x-space-2-5);
  padding: var(--od-space-2) var(--od-x-space-3-5);
  border: var(--od-x-hairline) solid ${border};
  border-radius: var(--od-radius-control);
  background: ${surface};
  color: ${text};
  cursor: pointer;
  font: inherit;
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-semibold);
  ${focusRing}
  &:disabled { cursor: wait; opacity: 0.55; }
`

export const ActionButton = styled.button.attrs(p => ({ 'data-primary': p.primary ? 'true' : undefined }))`
  min-height: var(--od-x-target-coarse);
  padding: var(--od-space-2) var(--od-x-space-3-5);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-border);
  border-radius: var(--od-radius-control);
  background: var(--od-bg);
  color: var(--od-text);
  cursor: ${p => p.disabled ? 'not-allowed' : 'pointer'};
  opacity: ${p => p.disabled ? 0.55 : 1};
  font: inherit;
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-semibold);
  ${focusRing}
  &[data-primary='true'] { border-color: var(--od-action); background: var(--od-action); color: var(--od-action-foreground); }
`

export const ApiError = styled.div`
  margin: 0 var(--od-space-5) var(--od-x-space-3-5);
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border-width: var(--od-x-hairline);
  border-style: solid;
  border-color: var(--od-danger-signal);
  border-radius: var(--od-radius-component);
  background: var(--od-danger-soft);
  color: var(--od-danger-functional);
  font-size: var(--od-type-content-size);
  line-height: var(--od-x-leading-body);
`
export const EmptyState = styled.div`
  padding: var(--od-space-5);
  border: var(--od-x-hairline) dashed ${border};
  border-radius: var(--od-radius-component);
  color: ${muted};
  font-size: var(--od-type-content-size);
  text-align: center;
`
