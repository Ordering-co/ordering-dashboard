import styled from 'styled-components'

// redesign tokens only. The coupon field is a Product TextField and the actions are Product Buttons, which draw
// their own states; this file only lays the row out.
export const CouponContainer = styled.div`
  display: flex;
  justify-content: flex-start;
  align-items: flex-start;
  gap: var(--od-space-2);

  .odc-field {
    flex: 1 1 0;
    max-inline-size: 50%;
  }
`
