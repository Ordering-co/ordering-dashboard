import styled, { css } from 'styled-components'

// redesign tokens only. The wallet row is a Product Checkbox with its text; the amount sits at the end.
export const Container = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--od-space-3);
  border-block-start: var(--od-x-hairline) solid var(--od-border);
  ${(props) => props.isBottomBorder && css`
    border-block-end: var(--od-x-hairline) solid var(--od-border);
  `}
  padding-block: var(--od-space-4);
`

export const SectionLeft = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  min-inline-size: 0;
`

export const SectionLeftText = styled.div`
  display: flex;
  flex-direction: column;
  margin-inline: var(--od-x-space-2-5);
  color: var(--od-text);

  &[data-disabled] {
    color: var(--od-text-muted);
  }

  label {
    margin: 0;
  }
`

export const SectionWrapper = styled.div`
  padding-block-start: var(--od-x-space-2-5);
  display: flex;
  flex-direction: column;
`

export const Wallets = styled.div`
  display: flex;
  flex-direction: column;
`

export const Points = styled.span`
  color: var(--od-action-content);
`
