import styled, { css } from 'styled-components'

export const LanguageManagerContainer = styled.div`
  flex: 1;
  padding: 0 var(--od-x-page-gutter);
  box-sizing: border-box;
  transition: all var(--od-duration-slow);
  overflow: auto;
  max-block-size: 100vh;

  ${({ allowOverflow }) => allowOverflow && css`
    overflow: visible;
  `}

  @media print {
    display: none;
  }
`

// Its layout (a column that becomes a row from 992px) is in language-manager.css, where a breakpoint is allowed.
export const HeaderContainer = styled.div.attrs({ className: 'lm-header' })``

export const HeaderTitleContainer = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  h1 {
    font-size: var(--od-type-title-size);
    margin: 0;
    font-weight: var(--od-font-weight-bold);
    color: var(--od-text);
  }
  > button {
    margin-inline: calc(var(--od-space-2) * -1) var(--od-space-2);
  }
`

export const ActionsGroup = styled.div.attrs({ className: 'lm-actions' })``

export const TranslationManagerContainer = styled.div`
  margin-top: var(--od-space-4);
`

export const ActionGroupWrapper = styled.div`
  display: flex;
  justify-content: flex-end;
`

// The view switch is two Product icon buttons; the gap keeps them apart as the old margin did.
export const ActionGroup = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
`

export const SelectContent = styled.div`
  padding-block: var(--od-space-4);
`

export const LanguageSelectorContainer = styled.div`
  position: relative;
  border-radius: var(--od-radius-component);
  min-height: var(--od-x-control-height);
  margin-inline-end: var(--od-space-6);

  &:hover {
    background-color: var(--od-action-soft);
  }

  .options {
    > div {
      font-size: var(--od-type-control-value-size);
      max-height: fit-content;
    }
  }
`
