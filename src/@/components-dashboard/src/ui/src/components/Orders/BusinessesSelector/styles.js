import React from 'react'
import styled from 'styled-components'

export const Option = styled.div`
  display: flex;
  align-items: center;
  column-gap: var(--od-x-space-2-5);
  padding: var(--od-x-space-1-5);

  img {
    width: var(--od-x-avatar-lg);
  }
`

export const PlaceholderTitle = styled(Option)`
  padding: var(--od-x-space-2-5);
`

export const OptionContent = styled.div`
  display: flex;
  flex-direction: column;
`

export const OptionName = styled.div`
  color: var(--od-text);
  font-size: var(--od-type-control-value-size);
  line-height: var(--od-x-leading-ui);
`
export const OptionCategory = styled.div`
  color: var(--od-text-muted);
  font-size: var(--od-type-secondary-size);
  line-height: var(--od-x-leading-ui);
`

export const WrapperBusinessImage = styled.div`
  width: var(--od-x-avatar-lg);
  height: var(--od-x-avatar-lg);
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: var(--od-radius-panel);

  svg {
    inline-size: 100%;
    block-size: 100%;
    padding: var(--od-x-space-1-5);
    box-sizing: border-box;
    border-radius: 50%;
  }
`

const BusinessImageStyled = styled.div`
  display: flex;
  inline-size: 100%;
  block-size: 100%;
  box-sizing: border-box;
  position: relative;
  background-repeat: no-repeat, repeat;
  background-size: cover;
  object-fit: cover;
  background-position: center;
  border-radius: var(--od-radius-panel);
`
export const BusinessImage = (props) => {
  return (
    <BusinessImageStyled
      {...props}
      style={{ backgroundImage: `url(${props.bgimage})` }}
    >
      {props.children}
    </BusinessImageStyled>
  )
}
