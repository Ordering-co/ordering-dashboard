import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { shiftDay, todayDay } from '../../../../../../utils/dateRange'

const translations = vi.hoisted(() => ({ overrides: {} }))

vi.mock('../../../../../../index', () => ({
  useConfig: () => [{ configs: {} }],
  useLanguage: () => [{}, (key, fallback) => translations.overrides[key] ?? fallback]
}))

// P/DatePicker's own calendar mechanics are its own tests; this stub only exercises the contract
// CampaignDetailGeneral wires onto it (replaces the legacy RangeCalendar withTime isSingleDate).
vi.mock('../../../Shared/Product', async (importOriginal) => ({
  ...(await importOriginal()),
  DatePicker: ({ onChange, value, min }) => (
    <button type='button' data-testid='date-picker' data-value={value ?? ''} data-min={min ?? ''} onClick={() => onChange('2026-03-04')} />
  )
}))

vi.mock('../../CampaignAmountOption', () => ({ CampaignAmountOption: () => null }))
vi.mock('../../CampaignSignUpOption', () => ({ CampaignSignUpOption: () => null }))

import { CampaignDetailGeneral } from '../index'

const renderGeneral = (overrides = {}) => {
  const handleChangeItem = vi.fn()
  const view = renderWithProviders(
    <CampaignDetailGeneral
      formState={{ changes: {}, loading: false }}
      campaignState={{ campaign: { audience_type: 'fixed' } }}
      handleChangeItem={handleChangeItem}
      handleChangeInput={vi.fn()}
      handleChangeType={vi.fn()}
      handleDeleteCondition={vi.fn()}
      isAddMode
      audienceState={{}}
      contactState={{ changes: {} }}
      {...overrides}
    />
  )
  return { handleChangeItem, ...view }
}

describe('CampaignDetailGeneral radio pairs', () => {
  it('exposes Delivery Schedule as a named radiogroup with exact checked state', () => {
    renderGeneral()
    const group = screen.getByRole('radiogroup', { name: 'Delivery Schedule' })
    const radios = within(group).getAllByRole('radio')
    expect(radios).toHaveLength(2)
    expect(radios[0]).toHaveAttribute('aria-checked', 'true')
    expect(radios[1]).toHaveAttribute('aria-checked', 'false')
    radios.forEach(radio => expect(radio).not.toHaveAttribute('aria-pressed'))
    radios.forEach(radio => expect(radio.querySelector('.odc-campaign-general-mark')).toHaveAttribute('aria-hidden', 'true'))
    expect(screen.queryByTestId('date-picker')).toBeNull()
  })

  it('takes the Delivery Schedule heading from t() and names the radiogroup with it', () => {
    translations.overrides.DELIVERY_SCHEDULE = 'Translated Delivery Schedule'
    try {
      renderGeneral()
      expect(screen.getByRole('heading', { name: 'Translated Delivery Schedule' })).toBeInTheDocument()
      expect(screen.getByRole('radiogroup', { name: 'Translated Delivery Schedule' })).toBeInTheDocument()
    } finally {
      delete translations.overrides.DELIVERY_SCHEDULE
    }
  })

  it('selecting Schedule for later flips the pair and ASAP clears scheduled_at', () => {
    const { handleChangeItem } = renderGeneral()
    const group = screen.getByRole('radiogroup', { name: 'Delivery Schedule' })
    const [asap, later] = within(group).getAllByRole('radio')

    fireEvent.click(later)
    expect(asap).toHaveAttribute('aria-checked', 'false')
    expect(later).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('date-picker')).toBeInTheDocument()

    fireEvent.click(asap)
    expect(handleChangeItem).toHaveBeenCalledWith('scheduled_at', null)
    expect(asap).toHaveAttribute('aria-checked', 'true')
    expect(later).toHaveAttribute('aria-checked', 'false')
  })

  it('picking a Schedule for later date reports the day at local midnight, as the legacy withTime calendar did', () => {
    const { handleChangeItem } = renderGeneral()
    fireEvent.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    fireEvent.click(screen.getByTestId('date-picker'))
    expect(handleChangeItem).toHaveBeenCalledWith('scheduled_at', '2026-03-04 00:00:00')
  })

  it('picking a Dynamic end date reports the day at local midnight, as the legacy withTime calendar did', () => {
    const { handleChangeItem } = renderGeneral({ campaignState: { campaign: { audience_type: 'dynamic' } } })
    fireEvent.click(screen.getByTestId('date-picker'))
    expect(handleChangeItem).toHaveBeenCalledWith('end_at', '2026-03-04 00:00:00')
  })

  it('hands the DatePicker the day of an API value that carries a time, and today as the minimum end day', () => {
    renderGeneral({
      campaignState: { campaign: { audience_type: 'dynamic' } },
      formState: { changes: { end_at: '2026-12-01 14:30:00' }, loading: false }
    })
    const picker = screen.getByTestId('date-picker')
    expect(picker).toHaveAttribute('data-value', '2026-12-01')
    expect(picker).toHaveAttribute('data-min', todayDay())
  })

  it('hands the Schedule for later DatePicker the day of the API value and tomorrow as the minimum day', () => {
    renderGeneral({ formState: { changes: { scheduled_at: '2026-12-01 14:30:00' }, loading: false } })
    fireEvent.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    const picker = screen.getByTestId('date-picker')
    expect(picker).toHaveAttribute('data-value', '2026-12-01')
    expect(picker).toHaveAttribute('data-min', shiftDay(todayDay(), 1))
  })

  it('exposes Dynamic and Fixed as radios with exact checked state', () => {
    const { handleChangeItem } = renderGeneral()
    const dynamic = screen.getByRole('radio', { name: 'Dynamic' })
    const fixed = screen.getByRole('radio', { name: 'Fixed' })
    expect(dynamic).toHaveAttribute('aria-checked', 'false')
    expect(fixed).toHaveAttribute('aria-checked', 'true')
    expect(dynamic).not.toHaveAttribute('aria-pressed')
    expect(fixed).not.toHaveAttribute('aria-pressed')

    fireEvent.click(dynamic)
    expect(handleChangeItem).toHaveBeenCalledWith('audience_type', 'dynamic')
  })

  it('groups Dynamic and Fixed in a named Audience radiogroup, apart from Delivery Schedule', () => {
    renderGeneral()
    const audience = screen.getByRole('radiogroup', { name: 'Audience' })
    expect(audience).toHaveAttribute('aria-labelledby', 'campaign-audience-heading')
    expect(document.getElementById('campaign-audience-heading')).toHaveTextContent('Audience')
    expect(within(audience).getByRole('radio', { name: 'Dynamic' })).toHaveAttribute('aria-checked', 'false')
    expect(within(audience).getByRole('radio', { name: 'Fixed' })).toHaveAttribute('aria-checked', 'true')

    // Delivery Schedule is nested: its two radios belong to the nearest group.
    const schedule = screen.getByRole('radiogroup', { name: 'Delivery Schedule' })
    expect(audience).toContainElement(schedule)
    const scheduleRadios = within(schedule).getAllByRole('radio')
    expect(scheduleRadios).toHaveLength(2)
    expect(within(schedule).queryByRole('radio', { name: 'Dynamic' })).toBeNull()
    expect(within(schedule).queryByRole('radio', { name: 'Fixed' })).toBeNull()
    scheduleRadios.forEach(radio => expect(radio.closest('[role=radiogroup]')).toBe(schedule))
    expect(screen.getByRole('radio', { name: 'Dynamic' }).closest('[role=radiogroup]')).toBe(audience)
    expect(screen.getByRole('radio', { name: 'Fixed' }).closest('[role=radiogroup]')).toBe(audience)
  })
})

describe('CampaignDetailGeneral radio keyboard contract', () => {
  const tabStopRadios = async (user, limit = 60) => {
    const stops = []
    for (let i = 0; i < limit; i++) {
      await user.tab()
      const el = document.activeElement
      if (!el || el === document.body || stops.includes(el)) break
      stops.push(el)
    }
    return stops.filter(el => el.getAttribute('role') === 'radio')
  }

  it('Tab reaches one radio per group: the checked one', async () => {
    const user = userEvent.setup()
    renderGeneral()
    const radios = await tabStopRadios(user)
    expect(radios.map(r => r.textContent.replace(/\s*\(.*$/, ''))).toEqual(['Fixed', 'ASAP'])
    expect(screen.getByRole('radio', { name: 'Dynamic' })).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('radio', { name: 'Schedule for later' })).toHaveAttribute('tabindex', '-1')
  })

  it('the first radio is the Tab stop of the Audience group when none is checked', async () => {
    renderGeneral({ campaignState: { campaign: {} } })
    expect(screen.getByRole('radio', { name: 'Dynamic' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('radio', { name: 'Fixed' })).toHaveAttribute('tabindex', '-1')
  })

  it('arrows in Audience select and focus the other audience radio, never leaving for Delivery Schedule', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = renderGeneral()
    const dynamic = screen.getByRole('radio', { name: 'Dynamic' })
    const fixed = screen.getByRole('radio', { name: 'Fixed' })

    dynamic.focus()
    await user.keyboard('{ArrowDown}')
    expect(handleChangeItem).toHaveBeenLastCalledWith('audience_type', 'fixed')
    expect(fixed).toHaveFocus()

    fixed.focus()
    await user.keyboard('{ArrowRight}')
    expect(handleChangeItem).toHaveBeenLastCalledWith('audience_type', 'dynamic')
    expect(dynamic).toHaveFocus()

    // From Dynamic, going back wraps to Fixed, not to the nested ASAP / Schedule radios.
    await user.keyboard('{ArrowUp}')
    expect(handleChangeItem).toHaveBeenLastCalledWith('audience_type', 'fixed')
    expect(fixed).toHaveFocus()
    expect(screen.getByRole('radio', { name: /ASAP/ })).not.toHaveFocus()
    expect(screen.getByRole('radio', { name: 'Schedule for later' })).not.toHaveFocus()
  })

  it('Home and End in Audience go to Dynamic and Fixed', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = renderGeneral()
    const dynamic = screen.getByRole('radio', { name: 'Dynamic' })
    screen.getByRole('radio', { name: 'Fixed' }).focus()
    await user.keyboard('{Home}')
    expect(handleChangeItem).toHaveBeenLastCalledWith('audience_type', 'dynamic')
    expect(dynamic).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByRole('radio', { name: 'Fixed' })).toHaveFocus()
  })

  it('arrows in Delivery Schedule flip ASAP and Schedule for later, move focus and stay in the pair', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = renderGeneral()
    const asap = screen.getByRole('radio', { name: /ASAP/ })
    const later = screen.getByRole('radio', { name: 'Schedule for later' })

    asap.focus()
    await user.keyboard('{ArrowRight}')
    expect(later).toHaveAttribute('aria-checked', 'true')
    expect(asap).toHaveAttribute('aria-checked', 'false')
    expect(later).toHaveFocus()
    expect(later).toHaveAttribute('tabindex', '0')
    expect(asap).toHaveAttribute('tabindex', '-1')

    // Wraps inside the pair (does not jump to Dynamic / Fixed) and clears scheduled_at.
    await user.keyboard('{ArrowDown}')
    expect(handleChangeItem).toHaveBeenLastCalledWith('scheduled_at', null)
    expect(asap).toHaveAttribute('aria-checked', 'true')
    expect(asap).toHaveFocus()

    await user.keyboard('{ArrowLeft}')
    expect(later).toHaveAttribute('aria-checked', 'true')
    expect(later).toHaveFocus()
    expect(handleChangeItem).not.toHaveBeenCalledWith('audience_type', expect.anything())
  })
})

describe('CampaignDetailGeneral writes through the controller', () => {
  it('typing the name calls handleChangeInput with the name and the value', () => {
    const handleChangeInput = vi.fn()
    renderGeneral({ handleChangeInput })
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Spring' } })
    expect(handleChangeInput).toHaveBeenCalledTimes(1)
    expect(handleChangeInput.mock.calls[0][0].target).toEqual({ name: 'name', value: 'Spring' })
  })

  it('choosing a contact type calls handleChangeType with contact_type and the value', async () => {
    const user = userEvent.setup()
    const handleChangeType = vi.fn()
    renderGeneral({ handleChangeType })
    await user.click(screen.getByRole('combobox', { name: /Contact type/ }))
    expect(screen.queryByRole('option', { name: 'Webhook' })).toBeNull()
    await user.click(await screen.findByRole('option', { name: 'SMS' }))
    expect(handleChangeType).toHaveBeenCalledWith('contact_type', 'sms')
  })

  it('the contact type is read-only when editing', () => {
    renderGeneral({ isAddMode: false, contactState: { changes: { contact_type: 'email' } } })
    expect(screen.getByRole('combobox', { name: /Contact type/ })).toBeDisabled()
  })

  it('the Enable switch reports the new value', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = renderGeneral({ campaignState: { campaign: { audience_type: 'dynamic' } } })
    await user.click(screen.getByRole('switch', { name: 'Enable' }))
    expect(handleChangeItem).toHaveBeenCalledWith('enabled', true)
  })

  it('Add sends handleAddCampaign once there are changes, and is disabled without them', () => {
    const handleAddCampaign = vi.fn()
    const { unmount } = renderGeneral({ handleAddCampaign })
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
    unmount()
    renderGeneral({ handleAddCampaign, formState: { changes: { name: 'Spring' }, loading: false } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(handleAddCampaign).toHaveBeenCalledTimes(1)
  })
})
