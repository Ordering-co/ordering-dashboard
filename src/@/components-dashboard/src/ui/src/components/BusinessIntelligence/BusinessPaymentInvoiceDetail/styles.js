import styled, { css } from 'styled-components'

export const DetailContainer = styled.div`
  padding: var(--od-space-5) var(--od-space-6);
  overflow-x: auto;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, Helvetica, sans-serif;
  font-size: var(--od-x-type-caption-size);
  color: var(--od-text-muted);
  background: var(--od-surface);

  @media print {
    overflow: visible;
    padding: 0;
  }
`

export const DownloadButtonWrapper = styled.div`
  display: flex;
  justify-content: flex-start;
  margin-bottom: var(--od-space-4);

  @media print {
    display: none;
  }
`

export const DownloadButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: var(--od-x-space-1-5);
  padding: var(--od-space-2) var(--od-space-4);
  background: ${props => props.theme?.colors?.primary || 'var(--od-surface-strong)'};
  color: var(--od-action-foreground);
  border: none;
  border-radius: var(--od-radius-control);
  font-size: var(--od-type-control-size);
  font-weight: var(--od-font-weight-semibold);
  cursor: pointer;

  &:hover:not(:disabled) {
    opacity: 0.9;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`

export const PrintableContent = styled.div`
  @media print {
    width: 100%;
  }

  @page {
    size: A4;
    margin: 15mm;
  }
`

export const DetailHeader = styled.div`
  padding: var(--od-space-5) 0;
  text-align: center;
  border-bottom-width: var(--od-x-indicator);
  border-bottom-style: solid;
  border-bottom-color: var(--od-ink-100);
  margin-bottom: 0;

  img {
    max-height: var(--od-x-invoice-logo-height);
    max-width: var(--od-x-invoice-logo-width);
    margin-bottom: var(--od-x-space-2-5);
  }

  h1 {
    font-size: var(--od-x-invoice-type-title);
    font-weight: var(--od-font-weight-semibold);
    margin: 0 0 var(--od-space-1) 0;
    color: var(--od-text);
  }

  p {
    font-size: var(--od-x-type-caption-size);
    color: var(--od-text-muted);
    margin: 0;
  }
`

export const PeriodBar = styled.div`
  display: flex;
  width: 100%;
  background: var(--od-surface-subtle);
  padding: var(--od-space-3) var(--od-x-space-4-5);
  margin-top: var(--od-space-4);
  border-radius: var(--od-radius-control);
  box-sizing: border-box;
`

export const PeriodCol = styled.div`
  flex: 1;

  &:last-child {
    text-align: right;
  }
`

export const PeriodLabel = styled.span`
  font-size: var(--od-x-invoice-type-micro);
  color: var(--od-x-text-subtle);
  text-transform: uppercase;
  letter-spacing: var(--od-tracking-label);
`

export const PeriodValue = styled.span`
  font-size: var(--od-x-type-ui-size);
  font-weight: var(--od-font-weight-semibold);
  color: var(--od-text-muted);
  display: block;
  margin-top: var(--od-x-space-half);
`

export const SummaryRow = styled.div`
  display: flex;
  width: 100%;
  margin-top: var(--od-space-4);
`

export const SummaryCell = styled.div`
  flex: 1;
  padding: var(--od-x-space-2-5);
  text-align: center;

  ${({ variant }) => variant === 'left' && css`
    background: var(--od-surface-subtle);
    border-radius: var(--od-radius-control) 0 0 var(--od-radius-control);
  `}

  ${({ variant }) => variant === 'mid' && css`
    background: var(--od-surface-subtle);
  `}

  ${({ variant }) => variant === 'quad-left' && css`
    background: var(--od-surface-subtle);
    border-radius: var(--od-radius-control) 0 0 var(--od-radius-control);
  `}

  ${({ variant }) => variant === 'quad-mid' && css`
    background: var(--od-surface-subtle);
  `}

  ${({ variant }) => variant === 'right' && css`
    background: var(--od-success-soft);
    border-radius: 0 var(--od-radius-control) var(--od-radius-control) 0;
  `}

  ${({ variant }) => variant === 'quad-right' && css`
    background: var(--od-success-soft);
    border-radius: 0 var(--od-radius-control) var(--od-radius-control) 0;
  `}
`

export const SummaryLabel = styled.span`
  font-size: var(--od-x-invoice-type-micro);
  color: ${({ green }) => green ? 'var(--od-green-700)' : 'var(--od-x-text-subtle)'};
  text-transform: uppercase;
  letter-spacing: var(--od-tracking-label);
`

export const SummaryValue = styled.span`
  font-size: var(--od-x-type-lead-size);
  font-weight: var(--od-font-weight-bold);
  margin-top: var(--od-x-space-half);
  display: block;
  /* redesign  (row 55): an amount never wraps («$ 3.25» on two lines in the 440px panel at 1280) */
  white-space: nowrap;

  ${({ color }) => color === 'red' && css`
    color: var(--od-danger-functional);
  `}

  ${({ color }) => color === 'green' && css`
    color: var(--od-green-700);
  `}

  ${({ color }) => !color && css`
    color: var(--od-text-muted);
  `}
`

export const SectionTitle = styled.h2`
  font-size: var(--od-x-type-body-size);
  color: var(--od-text);
  font-weight: var(--od-font-weight-semibold);
  border-bottom-width: var(--od-x-indicator);
  border-bottom-style: solid;
  border-bottom-color: var(--od-ink-100);
  padding-bottom: var(--od-x-space-1-5);
  margin: var(--od-x-space-4-5) 0 var(--od-x-space-2-5) 0;
`

export const DayTitle = styled.h3`
  font-size: var(--od-x-type-caption-size);
  color: var(--od-text-muted);
  font-weight: var(--od-font-weight-semibold);
  margin: var(--od-x-space-3-5) 0 var(--od-x-space-1-5) 0;
`

export const OrderDetailsTableScroll = styled.div`
  width: 100%;
  overflow-x: auto;
  margin-bottom: var(--od-x-space-2-5);
  -webkit-overflow-scrolling: touch;

  table {
    margin-bottom: 0;
    min-width: max-content;
  }

  /* redesign : the container takes a tab stop only when it scrolls (see ScrollableTable), so it shows the focus ring */
  &:focus-visible {
    outline: var(--od-focus-ring-width) solid var(--od-focus-ring-color);
    outline-offset: var(--od-x-focus-inset);
  }
`

export const DataTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: var(--od-x-invoice-type-small);
  margin-bottom: var(--od-x-space-2-5);

  th {
    background: var(--od-surface-subtle);
    padding: var(--od-x-space-1-5) var(--od-space-2);
    font-weight: var(--od-font-weight-semibold);
    color: var(--od-text-muted);
    text-align: left;
    ${props => props.theme?.rtl && css`text-align: right;`}
  }

  th.right, td.right {
    text-align: right;
    /* redesign  (row 55): see SummaryValue */
    white-space: nowrap;
  }

  th.center, td.center {
    text-align: center;
  }

  td {
    padding: var(--od-x-space-1-5) var(--od-space-2);
    border-bottom-width: var(--od-x-hairline);
    border-bottom-style: solid;
    border-bottom-color: var(--od-ink-100);
    color: var(--od-text-muted);
  }
`

export const TotalRow = styled.tr`
  td {
    background: var(--od-surface-subtle);
    font-weight: var(--od-font-weight-bold);
    color: var(--od-text) !important;
  }
`

export const FeeSection = styled.div`
  > ${() => FeeRow}:last-child {
    border-bottom: none;
  }
`

export const FeeGroup = styled.div`
  font-size: var(--od-x-invoice-type-small);
  font-weight: var(--od-font-weight-bold);
  color: var(--od-text);
  text-transform: uppercase;
  letter-spacing: var(--od-tracking-label);
  padding: var(--od-x-space-2-5) var(--od-space-2) var(--od-x-space-1-5);
  border-bottom-width: var(--od-x-hairline);
  border-bottom-style: solid;
  border-bottom-color: var(--od-border);
  margin-top: var(--od-x-space-1-5);
`

export const FeeRow = styled.div`
  display: flex;
  justify-content: space-between;
  width: 100%;
  border-bottom-width: var(--od-x-hairline);
  border-bottom-style: solid;
  border-bottom-color: var(--od-ink-100);
`

export const FeeName = styled.span`
  padding: var(--od-space-1) var(--od-space-2);
  color: var(--od-text-muted);
  font-size: var(--od-x-invoice-type-small);
`

export const FeeAmount = styled.span`
  padding: var(--od-space-1) var(--od-space-2);
  text-align: right;
  font-size: var(--od-x-invoice-type-small);
  /* redesign  (row 55): see SummaryValue */
  white-space: nowrap;

  ${({ color }) => color === 'red' && css`
    color: var(--od-danger-functional);
  `}

  ${({ color }) => color === 'green' && css`
    color: var(--od-green-700);
  `}
`

export const CountLabel = styled.span`
  color: var(--od-x-text-subtle);
  font-size: var(--od-x-invoice-type-micro);
`

export const TotalsBlock = styled.div`
  margin-top: 0;
  border-top-width: var(--od-x-indicator);
  border-top-style: solid;
  border-top-color: var(--od-ink-100);
`

export const TotalsRow = styled.div`
  display: flex;
  justify-content: space-between;
  width: 100%;
`

export const TotalsLabel = styled.span`
  padding: var(--od-x-space-1-5) var(--od-space-2);
  color: ${({ bold }) => bold ? 'var(--od-text)' : 'var(--od-text-muted)'};
  font-size: var(--od-x-invoice-type-small);
  font-weight: ${({ bold }) => bold ? 'var(--od-font-weight-bold)' : 'var(--od-font-weight-regular)'};
`

export const TotalsValue = styled.span`
  padding: var(--od-x-space-1-5) var(--od-space-2);
  text-align: right;
  font-weight: var(--od-font-weight-semibold);
  font-size: var(--od-x-invoice-type-small);

  ${({ color }) => color === 'red' && css`
    color: var(--od-danger-functional);
  `}

  ${({ bold }) => bold && css`
    font-weight: var(--od-font-weight-bold);
  `}
`

export const TransferRow = styled.div`
  display: flex;
  justify-content: space-between;
  width: 100%;
  background: var(--od-success-soft);
  border-radius: var(--od-radius-control);
  margin-top: var(--od-space-1);

  span {
    font-weight: var(--od-font-weight-bold);
    color: var(--od-green-700);
    font-size: var(--od-x-type-ui-size);
    padding: var(--od-space-2);
  }
`

export const InvoiceFooter = styled.div`
  text-align: center;
  padding: var(--od-x-space-4-5) 0 var(--od-space-2);
  font-size: var(--od-x-invoice-type-micro);
  color: var(--od-x-text-subtle);
  line-height: var(--od-line-body);
`

export const LoadingWrapper = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
`

export const ErrorWrapper = styled.div`
  padding: var(--od-x-space-4-5);
  text-align: center;
  color: var(--od-danger-functional);
  font-size: var(--od-type-content-size);
`
