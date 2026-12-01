import styled from 'styled-components'
import './product-meta-fields.css' // the padding under a media query (the literal guard keeps breakpoints out of the templates)

export const WrapMetaFields = styled.div.attrs({ className: 'od-meta-fields' })`
  box-sizing: border-box;
  /* from 576px it takes a 20px padding (product-meta-fields.css) */
`
export const MetaTitle = styled.p`
  font-size: var(--od-type-title-size);
  font-weight: var(--od-font-weight-bold);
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
      font-size: calc(2 * var(--od-x-space-2-5));
      /* the icons size by their own attribute: the 20px it always had */
      inline-size: var(--od-x-icon-md);
      block-size: var(--od-x-icon-md);
      color: ${props => props.theme.colors?.headingColor};
      cursor: pointer;
    }
  }

`
export const MetaAddContainer = styled(MetaContainer)`
  input {
    border: var(--od-x-hairline) solid var(--od-x-field-border);
    border-radius: calc(0.5 * var(--od-x-space-2-5));
    padding: calc(0.5 * var(--od-x-space-2-5)) var(--od-x-space-2-5);
    outline: none;
    font-size: var(--od-type-control-value-size);
    box-sizing: border-box;
    inline-size: 100%;
    height: calc(18.5 * var(--od-x-space-half));
    font-size: var(--od-type-control-value-size);
  }

  button {
    svg {
      color: ${props => props.theme.colors.primary} !important;
    }
  }
`
export const RoundBorder = styled.div`
  border: var(--od-x-hairline) solid var(--od-x-field-border);
  border-radius: calc(0.5 * var(--od-x-space-2-5));
  padding: calc(0.5 * var(--od-x-space-2-5)) var(--od-x-space-2-5);
  font-size: var(--od-type-content-size);
  color: ${props => props.theme.colors?.headingColor};
  overflow: hidden;
`
export const NoMetaField = styled.p`
  font-size: var(--od-type-content-size);
`
export const MetaAddForm = styled.form`
  button[type='submit'] {
    outline: none;
    background: transparent;
    border: none;
    padding: 0;
    height: fit-content
  }

  .select-input {
    inline-size: 100%;

    svg {
      color: var(--od-text);
    }
  }
  
  .json_editor {
    inline-size: 100%;
    height: calc(30 * var(--od-x-space-2-5));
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

  span {
    border-radius: calc(0.5 * var(--od-x-space-2-5));
  }
`
