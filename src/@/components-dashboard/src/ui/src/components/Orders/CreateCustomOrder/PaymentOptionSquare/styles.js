import styled, { css } from 'styled-components'

// redesign tokens only. The card, bank and gift-card widgets are Square's (they mount on #card-container and
// #gift-card-container); the actions around them are Product Buttons, so no provider-specific button styles are left here.
export const Container = styled.div`
  inline-size: 100%;
  margin-block-start: var(--od-space-5);

  button {
    inline-size: 100%;
    ${({ isLoading }) => isLoading && css`
      pointer-events: none;
    `}
  }
`

export const Spinner = styled.div`
  position: absolute;
  inset-block-start: 0;
  inset-inline: 50%;
  transform: translateY(75%);

  .od-spinner-loader {
    block-size: var(--od-space-9);
  }
`

export const PaymentSquareContainer = styled.div`
  min-block-size: calc(var(--od-space-9) * 1.5);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
`

export const Loading = styled.div`
  display: grid;
  gap: var(--od-space-2);
`
