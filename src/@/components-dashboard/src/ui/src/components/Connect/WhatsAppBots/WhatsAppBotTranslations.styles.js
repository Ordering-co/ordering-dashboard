import styled, { css } from 'styled-components'

/*
 * values come from --od-* (release) and --od-x-* (src/brand/candidates.css) only. The phone of the
 * preview imitates the WhatsApp app, so its colours (--od-x-whatsapp-*) do not follow the theme.
 * The @media rules live in whatsapp-translations.css (a px breakpoint cannot be a variable); the pieces they reach
 * carry an `odc-wat-*` class, imported by WhatsAppTranslationsModal.js.
 */

const focusRing = offset => css`
  outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
  outline-offset: ${offset};
`

export const TranslationSummary = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
  min-inline-size: 0;
  padding: var(--od-x-space-3-5);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-component);
`

export const SummaryHeading = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--od-space-3);

  h3 {
    margin: 0;
    font-size: var(--od-x-type-lead-size);
    font-weight: var(--od-font-weight-semibold);
    color: var(--od-text);
  }
`

export const SummaryCount = styled.span`
  flex: none;
  padding: var(--od-x-space-half) var(--od-space-2);
  border-radius: var(--od-radius-component);
  color: var(--od-action-content);
  background: var(--od-action-soft);
  font-size: var(--od-x-type-caption-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
`

export const SummaryPreview = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-1);
  min-inline-size: 0;
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border-radius: var(--od-radius-component);
  background: var(--od-surface-subtle);

  span {
    font-size: var(--od-x-type-caption-size);
    color: var(--od-x-text-subtle);
  }

  p {
    display: -webkit-box;
    margin: 0;
    overflow: hidden;
    color: var(--od-text);
    font-size: var(--od-x-type-ui-size);
    line-height: var(--od-x-leading-ui);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
`

export const ModalShell = styled.div.attrs({ className: 'odc-wat' })`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-block-size: 0;
  color: var(--od-text);
`

// The language and brand bar under the title of the dialog.
export const ModalHeader = styled.header.attrs({ className: 'odc-wat-bar' })`
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-4);
  padding: var(--od-space-3) var(--od-space-5);
  border-block-end: var(--od-x-hairline) solid var(--od-border);
`

export const BrandBadge = styled.span.attrs({ className: 'odc-wat-brand' })`
  flex: none;
  max-inline-size: var(--od-x-pill-value-max);
  overflow: hidden;
  padding: var(--od-x-space-half) var(--od-space-2);
  border-radius: var(--od-radius-component);
  color: var(--od-action-content);
  background: var(--od-action-soft);
  font-size: var(--od-x-type-caption-size);
  font-weight: var(--od-font-weight-semibold);
  text-overflow: ellipsis;
  white-space: nowrap;
`

export const LanguageControl = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  block-size: var(--od-x-control-height-lg);

  > svg {
    position: absolute;
    inset-block-start: 50%;
    inset-inline-start: var(--od-space-3);
    inline-size: var(--od-x-icon);
    block-size: var(--od-x-icon);
    color: var(--od-x-text-subtle);
    pointer-events: none;
    transform: translateY(-50%);
  }

  select {
    inline-size: var(--od-x-whatsapp-editor-select);
    block-size: var(--od-x-control-height-lg);
    min-block-size: var(--od-x-control-height-lg);
    padding-block: 0;
    padding-inline: calc(var(--od-space-3) + var(--od-x-icon) + var(--od-x-space-1-5)) var(--od-space-6);
    border-radius: var(--od-radius-component);
    font-size: var(--od-x-type-body-size);
    font-weight: var(--od-font-weight-medium);
    line-height: var(--od-x-control-height-lg);
    background-position: ${props => props.theme?.rtl ? 'left' : 'right'} var(--od-x-space-2-5) center;
  }
`

export const ModalContent = styled.div.attrs({ className: 'odc-wat-content' })`
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(var(--od-x-whatsapp-editor-preview-col), 5fr);
  flex: 1;
  min-block-size: 0;
  overflow: hidden;
`

export const FormPane = styled.div.attrs({ className: 'odc-wat-form' })`
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
  min-block-size: 0;
  overflow: hidden;
  border-inline-end: var(--od-x-hairline) solid var(--od-border);
`

export const PhaseTabs = styled.div`
  flex: none;
  display: flex;
  gap: var(--od-space-1);
  padding: var(--od-space-3) var(--od-space-4) 0;
  overflow-x: auto;
  overflow-y: hidden;
  border-block-end: var(--od-x-hairline) solid var(--od-border);
  scrollbar-width: none;
  white-space: nowrap;

  &::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }
`

export const PhaseTab = styled.button`
  position: relative;
  flex: none;
  padding: var(--od-space-2) var(--od-x-space-2-5) var(--od-x-space-2-5);
  border: 0;
  background: transparent;
  color: ${props => props.$active ? 'var(--od-action-content)' : 'var(--od-x-text-subtle)'};
  font-size: var(--od-x-type-ui-size);
  font-weight: var(--od-font-weight-semibold);
  cursor: pointer;

  &::after {
    position: absolute;
    inset-inline: var(--od-space-2);
    inset-block-end: calc(var(--od-x-hairline) * -1);
    block-size: var(--od-x-indicator);
    background: var(--od-action);
    content: '';
    opacity: ${props => props.$active ? 1 : 0};
  }

  &:focus-visible {
    ${focusRing('var(--od-x-focus-inset)')}
  }
`

export const PhaseTabDot = styled.span`
  display: inline-block;
  inline-size: var(--od-x-dot);
  block-size: var(--od-x-dot);
  margin-inline-start: var(--od-x-space-1-5);
  border-radius: 50%;
  background: ${props => props.$error ? 'var(--od-danger-functional)' : 'var(--od-action)'};
  vertical-align: middle;
`

export const FieldsSkeleton = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-3-5);
`

export const SkeletonField = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-2);
  min-inline-size: 0;
`

export const SkeletonPair = styled.div.attrs({ className: 'odc-wat-skel-pair' })`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--od-x-space-3-5);
`

export const ChatSkeleton = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--od-x-space-1-5);
  inline-size: var(--od-x-whatsapp-editor-message);
  max-inline-size: 100%;
`

export const FieldsScroll = styled.div.attrs({ className: 'odc-wat-scroll' })`
  flex: 1;
  min-block-size: 0;
  padding: var(--od-space-4) var(--od-space-5);
  overflow-x: hidden;
  overflow-y: auto;
`

export const MessageUnitCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-3-5);
  padding: var(--od-space-4);
  border: var(--od-x-hairline) solid ${props => props.$active ? 'var(--od-action)' : 'var(--od-border)'};
  border-radius: var(--od-radius-panel);
  background: ${props => props.$active
    ? 'color-mix(in srgb, var(--od-action) 8%, var(--od-surface))'
    : 'var(--od-surface)'};
  box-shadow: ${props => props.$active ? 'var(--od-shadow-1)' : 'none'};
  cursor: pointer;
  transition:
    border-color var(--od-duration-fast) var(--od-ease-standard),
    background var(--od-duration-fast) var(--od-ease-standard),
    box-shadow var(--od-duration-fast) var(--od-ease-standard);
`

export const MessageUnitList = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-3);
`

export const SystemPill = styled.p`
  align-self: center;
  max-inline-size: 92%;
  margin: 0;
  padding: var(--od-space-1) var(--od-space-2);
  border-radius: var(--od-radius-component);
  background: var(--od-x-whatsapp-pill);
  color: var(--od-x-whatsapp-ink-muted);
  font-size: var(--od-x-type-caption-size);
  line-height: var(--od-x-leading-ui);
  text-align: center;
`

export const CustomerBubble = styled.div`
  align-self: flex-end;
  max-inline-size: 88%;
  padding: var(--od-space-2) var(--od-x-space-2-5);
  border-radius: var(--od-radius-panel) var(--od-radius-control) var(--od-radius-panel) var(--od-radius-panel);
  background: var(--od-x-whatsapp-out-bubble);
  color: var(--od-x-whatsapp-ink);
  font-size: var(--od-x-type-caption-size);
  line-height: var(--od-x-leading-ui);
`

export const PreviewStepper = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--od-space-2);
  padding: var(--od-space-2) var(--od-x-space-2-5) var(--od-space-3);
  background: var(--od-x-whatsapp-wallpaper);

  span {
    flex: 1;
    min-inline-size: 0;
    color: var(--od-x-whatsapp-ink-muted);
    font-size: var(--od-x-type-caption-size);
    line-height: var(--od-x-leading-ui);
    text-align: center;
  }

  button {
    inline-size: var(--od-x-control-height-sm);
    block-size: var(--od-x-control-height-sm);
    border: 0;
    border-radius: 50%;
    background: var(--od-x-whatsapp-white);
    color: var(--od-x-whatsapp-ink);
    font-size: var(--od-x-type-lead-size);
    line-height: var(--od-x-leading-none);
    cursor: pointer;

    &:disabled {
      opacity: 0.35;
      cursor: default;
    }

    &:focus-visible {
      outline: var(--od-focus-ring-width) solid var(--od-x-whatsapp-action);
      outline-offset: var(--od-focus-ring-offset);
    }
  }
`

export const FieldsGrid = styled.div.attrs({ className: 'odc-wat-grid' })`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--od-x-space-3-5);

  > [data-long='true'] {
    grid-column: 1 / -1;
  }
`

export const EditorField = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-x-space-1-5);
  min-inline-size: 0;
`

export const EditorFieldHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
  min-block-size: var(--od-x-badge-height);

  label {
    min-inline-size: 0;
    color: var(--od-text);
    font-size: var(--od-x-type-ui-size);
    font-weight: var(--od-font-weight-semibold);
  }
`

export const FieldMetaActions = styled.div`
  display: inline-flex;
  align-items: center;
  gap: var(--od-x-space-1-5);
`

export const StatusBadge = styled.span`
  padding: var(--od-x-space-half) var(--od-x-space-1-5);
  border-radius: var(--od-radius-component);
  color: ${props => props.$custom ? 'var(--od-action-content)' : 'var(--od-x-text-subtle)'};
  background: ${props => props.$custom ? 'var(--od-action-soft)' : 'var(--od-surface-subtle)'};
  font-size: var(--od-x-type-caption-size);
  font-weight: var(--od-font-weight-semibold);
`

export const ResetButton = styled.button`
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--od-action-content);
  font-size: var(--od-x-type-caption-size);
  font-weight: var(--od-font-weight-semibold);
  cursor: pointer;

  &:focus-visible {
    ${focusRing('var(--od-focus-ring-offset)')}
  }
`

const editorControl = css`
  inline-size: 100%;
  box-sizing: border-box;
  padding: var(--od-x-space-2-5) var(--od-space-3);
  border: var(--od-x-hairline) solid ${props => props.$invalid ? 'var(--od-danger-functional)' : 'var(--od-x-field-border)'};
  border-radius: var(--od-radius-component);
  background: var(--od-surface);
  color: var(--od-text);
  font: inherit;
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-body);

  &::placeholder {
    color: var(--od-x-text-subtle);
    opacity: 1;
  }

  &:focus {
    ${focusRing('var(--od-x-hairline)')}
  }
`

export const EditorTextarea = styled.textarea`
  ${editorControl}
  block-size: var(--od-x-whatsapp-editor-textarea);
  min-block-size: var(--od-x-whatsapp-editor-textarea);
  resize: none;
`

export const EditorInput = styled.input`
  ${editorControl}
  block-size: var(--od-x-control-height-lg);
`

export const PlaceholderRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--od-space-1);
`

export const PlaceholderChip = styled.button`
  padding: var(--od-x-space-half) var(--od-x-space-1-5);
  border: var(--od-x-hairline) solid ${props => props.$present ? 'var(--od-green-700)' : 'var(--od-warning-signal)'};
  border-radius: var(--od-radius-round);
  background: ${props => props.$present ? 'var(--od-success-soft)' : 'var(--od-warning-soft)'};
  color: ${props => props.$present ? 'var(--od-green-700)' : 'var(--od-text)'};
  font-size: var(--od-x-type-caption-size);
  line-height: var(--od-x-leading-ui);
  cursor: pointer;

  &:focus-visible {
    ${focusRing('var(--od-x-hairline)')}
  }
`

export const FieldDetails = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--od-space-2);
  min-block-size: var(--od-x-control-height-sm);
  color: ${props => props.$error ? 'var(--od-danger-functional)' : 'var(--od-x-text-subtle)'};
  font-size: var(--od-x-type-caption-size);

  > span:first-child {
    min-inline-size: 0;
  }
`

const characterCounterColor = props => {
  if (props.$status === 'danger') return 'var(--od-danger-functional)'
  if (props.$status === 'warning') return 'var(--od-orange-700)'
  return 'var(--od-action-content)'
}

export const CharacterCounter = styled.div`
  display: inline-flex;
  align-items: center;
  gap: var(--od-x-space-1-5);
  margin-inline-start: auto;
  color: ${characterCounterColor};
  flex: none;

  &::before {
    inline-size: var(--od-x-badge-height);
    block-size: var(--od-x-badge-height);
    border-radius: 50%;
    background: conic-gradient(
      ${characterCounterColor} ${props => props.$progress}deg,
      var(--od-border) 0
    );
    box-shadow: inset 0 0 0 var(--od-space-1) var(--od-surface);
    content: '';
  }

  span {
    margin-inline-start: auto;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    font-weight: var(--od-font-weight-semibold);
  }
`

export const FormFooter = styled.footer`
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--od-space-2);
  padding: var(--od-space-3) 0;
  border-block-start: var(--od-x-hairline) solid var(--od-border);
  background: var(--od-surface);
`

export const ErrorNotice = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-x-space-2-5);
  inline-size: calc(100% - 2 * var(--od-space-4));
  margin: 0 var(--od-space-4);
  padding: var(--od-space-2) var(--od-space-2) var(--od-space-2) var(--od-space-3);
  border-radius: var(--od-radius-panel);
  background: var(--od-danger-soft);
  color: var(--od-danger-functional);
  font-size: var(--od-x-type-ui-size);
  line-height: var(--od-x-leading-ui);

  span {
    flex: 1;
    min-inline-size: 0;
  }
`

export const ErrorNoticeButton = styled.button`
  flex: none;
  padding: var(--od-x-space-1-5) var(--od-x-space-2-5);
  border: 0;
  border-radius: var(--od-radius-component);
  background: var(--od-x-danger-strong);
  color: var(--od-text-inverse);
  font-size: var(--od-x-type-caption-size);
  font-weight: var(--od-font-weight-semibold);
  cursor: pointer;

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-danger-functional);
    outline-offset: var(--od-focus-ring-offset);
  }
`

export const SaveSlot = styled.div`
  position: relative;
  inline-size: 66%;

  > button {
    inline-size: 100%;
  }
`

export const SaveHit = styled.button`
  position: absolute;
  inset: 0;
  border: 0;
  padding: 0;
  background: transparent;
  cursor: pointer;
`

export const PreviewPane = styled.aside.attrs({ className: 'odc-wat-preview' })`
  display: flex;
  align-items: center;
  justify-content: center;
  min-inline-size: 0;
  min-block-size: 0;
  padding: var(--od-space-5);
  overflow: hidden;
  background: var(--od-surface-subtle);
`

export const PhoneFrame = styled.div`
  display: flex;
  flex-direction: column;
  inline-size: min(100%, var(--od-x-whatsapp-editor-phone));
  block-size: min(100%, var(--od-x-whatsapp-editor-phone-height));
  min-block-size: 0;
  box-sizing: border-box;
  overflow: hidden;
  border: var(--od-space-2) solid var(--od-text);
  border-radius: var(--od-x-whatsapp-phone-radius);
  background: var(--od-x-whatsapp-wallpaper);
  box-shadow: var(--od-x-pop-shadow);
`

export const PhoneHeader = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-x-space-2-5);
  padding: var(--od-space-3) var(--od-x-space-3-5);
  background: var(--od-x-whatsapp-header-bg);
  color: var(--od-x-whatsapp-white);
`

export const PhoneAvatar = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  inline-size: var(--od-x-avatar-lg);
  block-size: var(--od-x-avatar-lg);
  overflow: hidden;
  flex: none;
  border-radius: 50%;
  background: color-mix(in srgb, var(--od-x-whatsapp-white) 20%, transparent);
  font-size: var(--od-x-type-caption-size);
  font-weight: var(--od-font-weight-bold);

  img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }
`

export const PhoneIdentity = styled.div`
  display: flex;
  flex-direction: column;
  min-inline-size: 0;

  /* && : P/dialog.css colours '.odc-overlay-body strong' dark, and it would win over this name on the green header */
  && strong {
    overflow: hidden;
    color: inherit;
    font-size: var(--od-x-type-body-size);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    font-size: var(--od-x-type-caption-size);
    opacity: 0.82;
  }
`

export const ChatBody = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--od-x-space-1-5);
  min-block-size: 0;
  padding: var(--od-x-space-3-5) var(--od-space-3);
  overflow-y: auto;
  background-color: var(--od-x-whatsapp-wallpaper);
`

export const ChatBubble = styled.button`
  position: relative;
  align-self: flex-start;
  inline-size: auto;
  max-inline-size: 88%;
  padding: var(--od-space-2) var(--od-x-space-2-5) var(--od-x-space-1-5);
  border: var(--od-x-hairline) solid ${props => props.$invalid ? 'var(--od-danger-functional)' : props.$active ? 'var(--od-x-whatsapp-action)' : 'transparent'};
  border-radius: var(--od-radius-control) var(--od-radius-panel) var(--od-radius-panel) var(--od-radius-panel);
  background: var(--od-x-whatsapp-bubble-in);
  color: var(--od-x-whatsapp-ink);
  box-shadow: var(--od-shadow-1);
  font-size: var(--od-x-type-caption-size);
  line-height: var(--od-x-leading-ui);
  text-align: start;
  white-space: pre-wrap;
  cursor: pointer;

  time {
    float: inline-end;
    margin-block: var(--od-space-1) 0;
    margin-inline: var(--od-space-2) 0;
    color: var(--od-x-whatsapp-time);
    font-size: var(--od-x-whatsapp-title-size);
  }
`

export const PreviewMessage = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--od-space-1);
  inline-size: min(88%, var(--od-x-whatsapp-editor-message));

  > button:first-child {
    max-inline-size: 100%;
  }
`

export const PreviewAlert = styled.span`
  position: absolute;
  inset-block-start: calc(var(--od-x-space-1-5) * -1);
  inset-inline-end: calc(var(--od-x-space-1-5) * -1);
  z-index: var(--od-x-layer-raised);
  display: flex;
  align-items: center;
  justify-content: center;
  inline-size: var(--od-x-icon);
  block-size: var(--od-x-icon);
  border-radius: 50%;
  background: var(--od-danger-functional);
  color: var(--od-x-whatsapp-white);
  box-shadow: 0 0 0 var(--od-x-indicator) var(--od-x-whatsapp-white);

  svg {
    inline-size: 60%;
    block-size: 60%;
  }
`

export const ChatAction = styled.button`
  position: relative;
  align-self: flex-start;
  inline-size: min(88%, var(--od-x-whatsapp-editor-phone));
  padding: var(--od-space-2) var(--od-x-space-2-5);
  border: var(--od-x-hairline) solid ${props => props.$invalid ? 'var(--od-danger-functional)' : props.$active ? 'var(--od-x-whatsapp-action)' : 'transparent'};
  border-radius: var(--od-x-whatsapp-bubble-radius);
  background: var(--od-x-whatsapp-white);
  color: var(--od-x-whatsapp-action);
  box-shadow: var(--od-shadow-1);
  font-size: var(--od-x-type-caption-size);
  font-weight: var(--od-font-weight-semibold);
  text-align: center;
  cursor: ${props => props.$plain ? 'default' : 'pointer'};

  ${PreviewMessage} & {
    inline-size: 100%;
  }
`

export const PreviewEmpty = styled.p`
  margin: auto;
  color: var(--od-x-whatsapp-time);
  font-size: var(--od-x-type-caption-size);
  text-align: center;
`
