import styled from 'styled-components'

// the select wrapper of the old form was not used by the step (it draws a SegmentedControl or a native select) and
// is gone; what is left is the content of each type, with its font on tokens.
export const Option = styled.div`
  > span {
    font-size: var(--od-type-content-size);
    font-weight: var(--od-font-weight-bold);
  }
`
