import styled from 'styled-components'
import './info-frame.css'

export const Container = styled.div`
  display: flex;
  block-size: 100%;
`
// the scroll offset reset and the wide-screen padding are in info-frame.css: the breakpoint is a literal that CSS-in-JS cannot hold
export const InfoConatiner = styled.div.attrs({ className: 'odc-sd-info' })`
  inline-size: 100%;
  block-size: 100%;
  overflow-x: hidden;
  h1 {
    color: ${props => props.theme.colors.headingColor};
    font-size: var(--od-type-title-size);
    font-weight: 700;
  }
`
