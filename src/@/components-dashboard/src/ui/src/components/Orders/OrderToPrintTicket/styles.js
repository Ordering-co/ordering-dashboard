import styled from 'styled-components'

export const PrintContainer = styled.div`
  display: none;
  font-family: arial !important;
  color: var(--od-ink-950) !important;
  padding: var(--od-space-8) var(--od-space-7);
  max-width: var(--od-x-dialog-sm);
  box-sizing: border-box;
  overflow-wrap: anywhere;

  > h1 {
    font-size: var(--od-x-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin: 0;
  }

  @media print {
    display: block;
    inline-size: 100%;
    overflow: visible;
    background: var(--od-white);
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;

    @page { size: portrait; }
  }
`

export const PrintTextContainer = styled.p`
  font-size: var(--od-font-size-3);
  overflow-wrap: anywhere;
`
export const PrintProductsContainer = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
`

export const PrintProducts = styled.div`
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  min-width: 0;
  break-inside: avoid;
  page-break-inside: avoid;
`

export const Products = styled.div`
  display: flex;
  inline-size: 100%;
  min-width: 0;
`

export const ProdcutCommentsContainer = styled.div`
  font-size: var(--od-font-size-3);
  inline-size: 100%;
  min-width: 0;
`

export const ProductComments = styled.div`
  margin-inline-start: var(--od-x-space-2-5);
  overflow-wrap: anywhere;
`

export const InfoContainer = styled.div`
  display: flex;
  align-items: flex-start;
  inline-size: 100%;
  min-width: 0;
  break-inside: avoid;
  page-break-inside: avoid;
`

export const InsideInfo = styled.div`
  display: flex;
  justify-content: flex-start;
  font-size: var(--od-font-size-3);
  inline-size: 70%;
  min-width: 0;
  padding-inline-end: var(--od-space-2);
  font-weight: bold;
  overflow-wrap: anywhere;
`

export const InsideInfo2 = styled.div`
  display: flex;
  justify-content: flex-end;
  font-size: var(--od-font-size-3);
  inline-size: 30%;
  min-width: 0;
  text-align: end;
  overflow-wrap: anywhere;
`
