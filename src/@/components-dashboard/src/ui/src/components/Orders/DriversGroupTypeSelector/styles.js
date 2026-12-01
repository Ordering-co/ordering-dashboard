import styled from 'styled-components'

export const PlaceholderTitle = styled.div`
  display: flex;
  align-items: center;
  padding: var(--od-x-space-2-5);
  line-height: var(--od-x-leading-ui);
  font-size: var(--od-type-control-value-size);
`

export const Option = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--od-x-space-2-5);
  column-gap: var(--od-space-4);

  svg {
    margin-inline-end: var(--od-x-space-1-5);
  }
`

/* redesign F6d-1 (P4-04): «ID 34» after the name of a driver group: muted, one line, never shrunk. TODO(typography role): it keeps the size of the name; the coordinator
   decides whether it gets a `secondary` role and the matching guard rule. */
export const GroupId = styled.span`
  flex: none;
  color: var(--od-text-muted);
  white-space: nowrap;
`
