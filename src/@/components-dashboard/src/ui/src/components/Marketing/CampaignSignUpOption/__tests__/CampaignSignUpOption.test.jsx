import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// redesign Marketing RangeCalendar → Product: P/DatePicker and P/DateRangePopover report real days ('YYYY-MM-DD');
// the controller's own `handleChangeDateTime` / `handleChangeDate` are what add the ' 00:00:00'.
// This stub replaces the real `CampaignSignUpOptionController` with a pass-through so the UI's props are exactly
// what the test sets, same seam the brand-system harness (`SyntheticCampaignController`) uses.
vi.mock('../../../../../../index', () => ({
  useConfig: () => [{ configs: {} }],
  useLanguage: () => [{}, (key, fallback) => fallback],
  CampaignSignUpOption: ({ UIComponent, fixtureRule, ...rest }) => (
    <UIComponent
      handleChangeOption={() => {}}
      {...rest}
      ruleFormState={{ changes: fixtureRule, loading: false, error: null }}
      handleChangeValue={() => {}}
      handleUpdateRule={() => {}}
      handleAddRule={() => {}}
    />
  )
}))

// Product's own calendar mechanics are DatePicker's and DateRangePopover's tests; this stub only exercises the
// contract CampaignSignUpOption wires onto them (the buttons, the radio group and the alert stay Product's own).
vi.mock('../../../Shared/Product', async (importOriginal) => ({
  ...(await importOriginal()),
  DatePicker: ({ onChange, value, min }) => (
    <button type='button' data-testid='date-picker' data-value={value ?? ''} data-min={min ?? ''} onClick={() => onChange('2026-02-03')} />
  ),
  // `onRange` reports every valid change, with nulls for an empty end (the real popover without `hold`)
  DateRangePopover: ({ onRange, from, to, triggerText }) => (
    <div data-testid='date-range-popover' data-from={from ?? ''} data-to={to ?? ''}>
      <span data-testid='range-trigger'>{triggerText}</span>
      <button type='button' data-testid='pick-from' onClick={() => onRange({ from: '2026-02-01', to: null })} />
      <button type='button' data-testid='pick-to' onClick={() => onRange({ from: '2026-02-01', to: '2026-02-05' })} />
    </div>
  )
}))

import { CampaignSignUpOption } from '../index'

describe('CampaignSignUpOption date payloads', () => {
  it('a DatePicker pick reports the day at local midnight, as the legacy withTime calendar did', () => {
    const handleChangeDateTime = vi.fn()
    renderWithProviders(
      <CampaignSignUpOption
        fixtureRule={{ type: 'user_created_at', date_condition: '<', date: null, max_date: null }}
        handleChangeDateTime={handleChangeDateTime}
        handleChangeDate={vi.fn()}
      />
    )
    screen.getByTestId('date-picker').click()
    expect(handleChangeDateTime).toHaveBeenCalledWith('2026-02-03 00:00:00')
  })

  it('hands the DatePicker the day of an API value that carries a time', () => {
    renderWithProviders(
      <CampaignSignUpOption
        fixtureRule={{ type: 'user_created_at', date_condition: '<', date: '2026-12-01 14:30:00', max_date: null }}
        handleChangeDate={vi.fn()}
        handleChangeDateTime={vi.fn()}
      />
    )
    expect(screen.getByTestId('date-picker')).toHaveAttribute('data-value', '2026-12-01')
  })

  it('a DateRangePopover reports a one-day range at the first pick (legacy) and both days at the second, with no Done', () => {
    const handleChangeDate = vi.fn()
    // a parent that saves what it gets, as the controller does: the saved one-day range comes back as props
    const Parent = () => {
      const [range, setRange] = React.useState({ date: null, maxDate: null })
      return (
        <CampaignSignUpOption
          fixtureRule={{ type: 'user_created_at', date_condition: '><', date: range.date, max_date: range.maxDate }}
          handleChangeDate={(from, to) => { handleChangeDate(from, to); setRange({ date: `${from} 00:00:00`, maxDate: `${to} 00:00:00` }) }}
          handleChangeDateTime={vi.fn()}
        />
      )
    }
    renderWithProviders(<Parent />)
    fireEvent.click(screen.getByTestId('pick-from'))
    expect(handleChangeDate).toHaveBeenCalledTimes(1)
    expect(handleChangeDate).toHaveBeenLastCalledWith('2026-02-01', '2026-02-01')
    expect(screen.getByTestId('range-trigger')).toHaveTextContent('2026-02-01 – 2026-02-01')
    // the panel keeps its pending end: the saved (from, from) is not fed back, so the second pick can close the range
    expect(screen.getByTestId('date-range-popover')).toHaveAttribute('data-to', '')

    fireEvent.click(screen.getByTestId('pick-to'))
    expect(handleChangeDate).toHaveBeenCalledTimes(2)
    expect(handleChangeDate).toHaveBeenLastCalledWith('2026-02-01', '2026-02-05')
    expect(screen.getByTestId('range-trigger')).toHaveTextContent('2026-02-01 – 2026-02-05')
  })

  it('prefills the range only with both ends and re-reads it when the props change', () => {
    const rule = (date, maxDate) => ({ type: 'user_created_at', date_condition: '><', date, max_date: maxDate })
    const renderOption = (fixtureRule) => (
      <CampaignSignUpOption fixtureRule={fixtureRule} handleChangeDate={vi.fn()} handleChangeDateTime={vi.fn()} />
    )
    const { rerender } = renderWithProviders(renderOption(rule('2026-12-01 14:30:00', null)))
    expect(screen.getByTestId('date-range-popover')).toHaveAttribute('data-from', '')

    rerender(renderOption(rule('2026-12-01 00:00:00', '2026-12-03 00:00:00')))
    expect(screen.getByTestId('date-range-popover')).toHaveAttribute('data-from', '2026-12-01')
    expect(screen.getByTestId('date-range-popover')).toHaveAttribute('data-to', '2026-12-03')
  })

  it('pressing the chosen option again reports it again, as the legacy button did; a new option reports once', () => {
    const handleChangeOption = vi.fn()
    renderWithProviders(
      <CampaignSignUpOption
        fixtureRule={{ type: 'user_created_at', date_condition: '<', date: '2026-12-01 00:00:00', max_date: null }}
        handleChangeOption={handleChangeOption}
        handleChangeDate={vi.fn()}
        handleChangeDateTime={vi.fn()}
      />
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Before' }))
    expect(handleChangeOption).toHaveBeenCalledTimes(1)
    expect(handleChangeOption).toHaveBeenLastCalledWith('<')
    fireEvent.click(screen.getByRole('radio', { name: 'Date range' }))
    expect(handleChangeOption).toHaveBeenCalledTimes(2)
    expect(handleChangeOption).toHaveBeenLastCalledWith('><')
  })
})
