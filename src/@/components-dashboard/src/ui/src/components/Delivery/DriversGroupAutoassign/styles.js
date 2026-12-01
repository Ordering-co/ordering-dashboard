import styled, { css } from 'styled-components'

export const AutoassignContainer = styled.div`
  inline-size: 100%;
  padding: var(--od-space-5);

  h1 {
    font-size: var(--od-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin-bottom: var(--od-space-5);
  }
`

export const AutoassignItem = styled.div`
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  color: inherit;
  font-family: inherit;
  padding: 0;
  margin-inline-end: var(--od-space-5);
  min-block-size: var(--od-x-target-coarse);

  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-focus-ring-offset);
  }

  span {
    white-space: nowrap;
    font-size: var(--od-type-secondary-size);
    margin-top: var(--od-space-2);
    color: var(--od-text-muted);
  }
  ${({ active }) => active && css`
    span {
      color: var(--od-text);
    }
    > div {
      background-color: var(--od-action);
    }
  `}
`

export const IconImage = styled.div`
  -webkit-mask: url(${({ url }) => url}) no-repeat center;
  mask: url(${({ url }) => url}) no-repeat center;
  inline-size: var(--od-space-9);
  block-size: var(--od-space-9);
  background-color: var(--od-border);
`

export const CustomItem = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin: 0 var(--od-space-3);

  ${({ active }) => active && css`
    svg {
      color: var(--od-action);
    }

    span {
      color: var(--od-text);
    }
  `}
`

export const ForcedAssignSettingWrapper = styled.div`
  display: flex;
  align-items: center;
  margin-bottom: var(--od-space-5);
`

export const MaxDistanceCustomerContainer = styled.div`
  display: flex;
  flex-direction: column;
  margin-bottom: var(--od-space-5);
`

export const RowGroupContainer = styled.div`
  display: flex;
  justify-content: space-between;
  gap: var(--od-space-4);
  margin-bottom: var(--od-space-5);
  flex-wrap: wrap;

  /* two columns while there is room for both, one when there is not (replaces the 620px media query) */
  > div {
    flex: 1 1 var(--od-x-search-min);
    min-inline-size: 0;
  }
`

export const CheckboxWrapper = styled.div`
  display: flex;
  align-items: center;

  ${({ isPadding }) => isPadding && css`
    padding-bottom: var(--od-space-4);
  `}
`

export const FieldContainer = styled.div`
  display: flex;
  flex-direction: column;
  margin-bottom: var(--od-space-5);
  border: none;
  padding: 0;
  min-width: 0;

  legend {
    font-size: var(--od-type-control-size);
    margin-bottom: var(--od-space-3);
    padding: 0;
    float: none;
    inline-size: auto;
  }

  /* The three radius fields share one categorical set with the circles beside them (see SmallArea below). */
  ${({ isPink }) => isPink && css`
    input:focus {
      border-color: var(--od-logo-pink);
    }
  `}
  ${({ isGreen }) => isGreen && css`
    input:focus {
      border-color: var(--od-logo-green);
    }
  `}
  ${({ isBlue }) => isBlue && css`
    input:focus {
      border-color: var(--od-action);
    }
  `}
`

export const InputsGroup = styled.div`
  display: flex;
  align-items: center;

  > .odc-field {
    inline-size: var(--od-space-9);
  }

  strong {
    margin: 0 var(--od-space-4);
  }
`

export const AreaWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  block-size: 70%;
  min-block-size: calc(var(--od-space-9) + var(--od-space-8));
  margin: auto 0;
`

export const LargeArea = styled.div`
  inline-size: 100%;
  block-size: 100%;
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: 50%;
  position: absolute;

  ${({ active }) => active && css`
    border-color: var(--od-logo-pink);
  `}
`

export const MediumArea = styled.div`
  inline-size: 70%;
  block-size: 70%;
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: 50%;
  position: absolute;
  ${({ active }) => active && css`
    border-color: var(--od-logo-green);
  `}
`

// The three concentric radius indicators are one categorical set that maps to
// the three radius fields below them. They keep their reviewed hues (pink, green,
// action blue) instead of splitting across the semantic palette; changing one
// reopens the whole set.
export const SmallArea = styled.div`
  inline-size: 40%;
  block-size: 40%;
  border: var(--od-x-hairline) solid var(--od-border);
  border-radius: 50%;
  position: absolute;
  ${({ active }) => active && css`
    border-color: var(--od-action);
  `}
`

export const CheckboxContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--od-space-2);
`
