/* eslint-disable import/first */
// redesign the real Product DatePicker and TimeField (only LanguageContext is a stand-in, as other
// redesigned dialogs do); no react-datepicker, no react-date-range. Tests run in TZ=UTC (vite.config.js), so
// `temporary_at` (UTC, "wire" format) and the local fields read as the same clock time.
import React from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import moment from 'moment'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{ language: { code: 'en' } }, (_key, fallback) => fallback]
}))

import { DriverTemporalSchedule } from '..'

const setup = (props = {}) => {
  const handleSelectDriverTemporary = vi.fn()
  const onClose = vi.fn()
  const view = render(
    <DriverTemporalSchedule
      driverSchedule={{ id: 77 }}
      handleSelectDriverTemporary={handleSelectDriverTemporary}
      onClose={onClose}
      {...props}
    />
  )
  return { handleSelectDriverTemporary, onClose, user: userEvent.setup(), ...view }
}

afterEach(() => {
  document.getElementById('app-modals')?.remove()
})

describe('DriverTemporalSchedule', () => {
  it('shows the day and time fields right away (no calendar auto-opened on mount)', () => {
    setup()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('combobox', { name: /^Date\b/ })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Time Hour' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Time Minute' })).toBeInTheDocument()
  })

  it('Save closes without touching handleSelectDriverTemporary', async () => {
    const { handleSelectDriverTemporary, onClose, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(handleSelectDriverTemporary).not.toHaveBeenCalled()
  })

  it('picking a day commits the UTC payload, keeping the time of day (decision 13: the day shown is never ISO)', async () => {
    const { handleSelectDriverTemporary, user } = setup({
      driverSchedule: { id: 77, temporary_at: '2026-05-06 19:30:00' }
    })
    const trigger = screen.getByRole('combobox', { name: /^Date\b/ })
    expect(trigger).toHaveTextContent('2026-05-06')
    await user.click(trigger)
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.clear(within(picker).getByRole('textbox'))
    await user.type(within(picker).getByRole('textbox'), '20300506{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Select a date' })).toBeNull())

    expect(handleSelectDriverTemporary).toHaveBeenCalledWith(77, true, '2030-05-06 19:30:00')
    expect(trigger).toHaveTextContent('2030-05-06')
  })

  it('picking a time commits the UTC payload, keeping the day', async () => {
    const { handleSelectDriverTemporary, user } = setup({
      driverSchedule: { id: 77, temporary_at: '2026-05-06 19:30:00' }
    })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Time Hour' }), '8')
    expect(handleSelectDriverTemporary).toHaveBeenCalledWith(77, true, '2026-05-06 08:30:00')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Time Minute' }), '45')
    expect(handleSelectDriverTemporary).toHaveBeenCalledWith(77, true, '2026-05-06 08:45:00')
  })

  it('with no driverSchedule.temporary_at it starts from now', () => {
    setup({ driverSchedule: { id: 77 } })
    const today = moment().format('YYYY-MM-DD') // local day, same clock as the component's moment()
    expect(screen.getByRole('combobox', { name: /^Date\b/ })).toHaveTextContent(today)
  })
})
