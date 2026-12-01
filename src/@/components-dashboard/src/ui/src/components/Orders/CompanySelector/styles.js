import React from 'react'
import styled, { css } from 'styled-components'
import { PHONE_DOWN_PX } from '../../../../../utils/breakpoints'

export const Option = styled.div`
  display: flex;
  align-items: center;
  color: var(--od-text);
  padding: ${({ padding }) => padding || 'var(--od-x-space-1-5) var(--od-x-space-2-5)'};
  white-space: nowrap;
  ${({ isPhoneView }) => isPhoneView && css`
    inline-size: 100%;
  `}
  ${({ isRemove }) => isRemove && css`
    color: var(--od-danger-functional);
    padding: var(--od-x-space-half) var(--od-x-space-2-5);
    font-size: var(--od-type-control-size);
  `}

  img {
    width: var(--od-x-avatar-lg);
    border-radius: var(--od-radius-component);
  }

  ${({ small }) => small && css`
    padding: ${({ padding }) => padding || 'var(--od-x-space-1-5) 0'};
    img {
      width: var(--od-x-avatar);
    }
  `}

  span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    max-width: var(--od-x-search);
    font-size: var(--od-type-control-value-size);
  }

  @media ${PHONE_DOWN_PX} {
    padding: ${({ padding }) => padding || 'var(--od-x-space-1-5) 0'};
    ${({ isFilterView }) => isFilterView && css`
      margin-inline-start: var(--od-x-space-2-5);
    `}
    span {
      max-width: var(--od-x-search-min);
    }
  }
`

export const OptionContent = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
`

export const CompanyNameContainer = styled.div`
  line-height: var(--od-x-leading-ui);
  color: var(--od-text);
`

export const CompanyName = styled.p`
  font-size: var(--od-type-control-value-size);
  font-weight: var(--od-font-weight-semibold);
  line-height: var(--od-x-leading-ui);
  color: var(--od-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: var(--od-x-search-min);
  margin: 0;

  ${({ small }) => small && css`
    font-weight: var(--od-font-weight-regular);
  `}

  @media ${PHONE_DOWN_PX} {
    max-width: calc(var(--od-space-5) * 4);
  }
`
export const CompanyText = styled.span`
  font-size: var(--od-type-secondary-size);
  color: var(--od-text-muted);
  ${({ small }) => small && css`
    display: none;
  `}
`

export const WrapperCompanyImage = styled.div`
  width: var(--od-x-avatar-lg);
  height: var(--od-x-avatar-lg);
  box-shadow: var(--od-shadow-1);
  border-radius: var(--od-radius-component);
  display: flex;

  svg {
    inline-size: 100%;
    block-size: 100%;
    padding: var(--od-space-1);
    box-sizing: border-box;
    border-radius: 50%;
  }

  ${({ small }) => small && css`
    width: var(--od-x-avatar);
    height: var(--od-x-avatar);
    border-radius: var(--od-radius-component);
    svg {
      padding: var(--od-x-space-half);
    }
  `}

  margin-inline-end: var(--od-space-2);
`
const CompanyImageStyled = styled.div`
  display: flex;
  inline-size: 100%;
  block-size: 100%;
  box-sizing: border-box;
  position: relative;
  background-repeat: no-repeat, repeat;
  background-size: cover;
  object-fit: cover;
  background-position: center;
  border-radius: var(--od-radius-component);
`
export const CompanyImage = (props) => {
  return (
    <CompanyImageStyled
      {...props}
      style={{ backgroundImage: `url(${props.bgimage})` }}
    >
      {props.children}
    </CompanyImageStyled>
  )
}

export const PlaceholderTitle = styled(Option)`
  padding: var(--od-x-space-2-5);

  ${({ isSingle }) => isSingle && css`
    padding: 0;
    font-size: var(--od-type-control-value-size);
  `}
`
