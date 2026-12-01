import styled from 'styled-components'

// redesign tokens only (--od-* / --od-x-*), no theme.colors.* and no literal lengths.

export const Container = styled.div`
  &.error {
    background-color: var(--od-danger-soft);
  }
`

export const WrapHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--od-space-3);
  margin-top: var(--od-space-4);
  padding-block: var(--od-x-space-1-5);
  background-color: var(--od-x-dialog-bg);
`

export const TitleContainer = styled.div`
  display: flex;
  align-items: center;
  gap: var(--od-space-2);
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1 1 0;
  min-inline-size: 0;
`

export const Title = styled.h3`
  display: flex;
  flex-direction: column;
  margin: 0;
  color: var(--od-text);
  font-size: var(--od-type-section-title-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-title);
  white-space: normal;

  span {
    &:not(:first-child) {
      color: var(--od-x-text-subtle);
      font-size: var(--od-type-secondary-size);
      font-weight: var(--od-font-weight-regular);
    }
  }
`

export const Flag = styled.span`
  flex: none;
  margin: 0;
  text-transform: capitalize;
  color: ${props => props.required ? 'var(--od-danger-functional)' : 'var(--od-x-text-subtle)'};
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-medium);
`

export const OptionThumbnail = styled.div`
  display: inline-block;
  flex: none;
  inline-size: var(--od-x-control-height-lg);
  block-size: var(--od-x-control-height-lg);
  border-radius: var(--od-radius-component);
  background-image: url(${({ src }) => src});
  background-repeat: no-repeat;
  background-size: cover;
  background-position: center;
`
