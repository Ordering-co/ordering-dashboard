import styled from 'styled-components'

export const PrintContainer = styled.div`
  display: none;
  padding: var(--od-space-8) var(--od-space-7);
  box-sizing: border-box;
  min-width: 0;
  color: var(--od-text);

  > h1 {
    font-size: var(--od-x-type-title-size);
    font-weight: var(--od-font-weight-bold);
    margin: 0;
  }

  @media print {
    display: block;
    inline-size: 100%;
    max-inline-size: 100%;
    overflow: visible;
    color: var(--od-ink-950);
    background: var(--od-white);
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;

    table,
    tr,
    li {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    a {
      color: inherit;
      text-decoration: none;
      overflow-wrap: anywhere;
    }

    @page { size: portrait; }

    /* Six classes beat the status label color !important (0,4,6). */
    &&&&&&,
    &&&&&& * {
      color: var(--od-ink-950) !important;
      -webkit-text-fill-color: var(--od-ink-950) !important;
    }
  }
`
