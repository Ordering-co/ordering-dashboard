import styled from 'styled-components'

// redesign its padding sits under a media query (a breakpoint is a length the template cannot hold), in meta-fields-responsive.css
export const WrapMetaFields = styled.div`
  box-sizing: border-box;
  position: relative;
`
export const MetaTitle = styled.p`
  font-size: var(--od-type-title-size);
  font-weight: var(--od-font-weight-semibold);
  color: ${props => props.theme.colors?.headingColor};
  margin-bottom: calc(3 * var(--od-x-space-2-5));
`
export const MetaContainer = styled.div`
  display: flex;
  margin-bottom: calc(2 * var(--od-x-space-2-5));
  color: ${props => props.theme.colors?.headingColor};

  .meta_type {
    inline-size: 25%;
    font-size: var(--od-type-content-size);
    .select {
      background: ${props => props.theme.colors.secundary};
    }
  }
  .meta_key {
    inline-size: 25%;
    padding: 0 var(--od-x-space-2-5);
    box-sizing: border-box;
  }

  .meta_value {
    flex: 1;
    word-break: break-all;
    display: flex;
    column-gap: var(--od-x-space-2-5);
    > div {
      inline-size: 100%;
    }
    svg {
      inline-size: var(--od-x-icon-md);
      block-size: var(--od-x-icon-md);
      color: ${props => props.theme.colors?.headingColor};
      cursor: pointer;
    }
  }

`
// redesign its scroll cap sits under a media query, in meta-fields-responsive.css
export const MetakeysListContainer = styled.div``
export const MetaAddContainer = styled(MetaContainer)`
  input {
    font-size: var(--od-type-control-value-size);
    block-size: calc(3.5 * var(--od-x-space-2-5));
    border: var(--od-x-hairline) solid var(--od-ink-300);
    border-radius: calc(0.5 * var(--od-x-space-2-5));
    padding: calc(0.5 * var(--od-x-space-2-5)) var(--od-x-space-2-5);
    outline: none;
    box-sizing: border-box;
    inline-size: 100%;
  }

  button {
    margin-top: var(--od-x-space-1-5);
    svg {
      color: ${props => props.theme.colors.primary} !important;
    }
  }
`
export const RoundBorder = styled.div`
  border: var(--od-x-hairline) solid var(--od-ink-300);
  border-radius: calc(0.5 * var(--od-x-space-2-5));
  padding: calc(0.5 * var(--od-x-space-2-5)) var(--od-x-space-2-5);
  font-size: var(--od-type-content-size);
  color: ${props => props.theme.colors?.headingColor};
  overflow: hidden;
`

export const MetaAddForm = styled.form`
  .select-input {
    inline-size: 100%;

    svg {
      color: var(--od-text);
    }
  }

  .json_editor {
    inline-size: 100%;
    block-size: calc(30 * var(--od-x-space-2-5));
    > div {
      block-size: 100%;
    }
    .jsoneditor {
      border: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
      > div.jsoneditor-menu {
        background-color: ${props => props.theme.colors.primary};
        border-bottom: var(--od-x-hairline) solid ${props => props.theme.colors.primary};
      }
    }
    .jsoneditor-search {
      display: none;
    }
  }
`

export const SkeletonItem = styled.div`
  inline-size: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: var(--od-x-space-2-5) 0;
`

export const WrapperSpinnerLoader = styled.div`
  > div {
    position: absolute;
    inset-block-start: 0;
  }
`
