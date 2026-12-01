import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { LeaveGuardContext, useLeaveGuardHost } from '../../Product/LeaveGuard'
import { SettingsHubFormContext } from '../../../Settings/SettingsHubForm/SettingsHubFormContext'

const showToast = vi.fn()
const handleSaveRule = vi.fn()
const handleInheritRule = vi.fn()
let ruleState

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useConfig: () => [{ configs: { format_number_currency: { value: '$' } } }],
  useUtils: () => [{ parsePrice: value => `$${Number(value).toFixed(2)}` }],
  useToast: () => [{}, { showToast }],
  ToastType: { Success: 'success' },
  PayoutRules: ({ UIComponent, ...props }) => (
    <UIComponent
      {...props}
      ruleState={ruleState}
      actionState={{ loading: false, error: null }}
      handleSaveRule={handleSaveRule}
      handleInheritRule={props.ownerId ? handleInheritRule : undefined}
    />
  )
}))

import { PayoutRuleForm } from '../index'
import { SectionSplit } from '../../Product/SectionSplit'

const platformRule = { fixed: 1, percentage: 10, percentage_base: 'subtotal' }
const driverTotal = () => screen.getByTestId('payout-rule-driver-example-total')

// The one place that knows how a unit control is wired: a P/Select whose accessible name starts with the row's title
// ("<title> unit", so it never collides with the row's own TextField, named by the title alone) and whose
// listbox carries that same combined name (mirrors CustomerFeeDetail's condition selects).
const comboOf = (title) => screen.getByRole('combobox', { name: (name) => name.startsWith(title) })
const chooseUnit = async (user, title, optionName) => {
  await user.click(comboOf(title))
  const list = await screen.findByRole('listbox', { name: `${title} unit`, hidden: true })
  await user.click(within(list).getByRole('option', { name: optionName, hidden: true }))
}

// The leave-guard host the way a panel shell reads it (Stores/BusinessSchedule test)
const GuardProbe = ({ hostRef, children }) => {
  const leave = useLeaveGuardHost()
  hostRef.current = leave
  return <LeaveGuardContext.Provider value={leave.context}>{children}</LeaveGuardContext.Provider>
}
const renderInHost = (ui) => {
  const hostRef = { current: null }
  renderWithProviders(<GuardProbe hostRef={hostRef}>{ui}</GuardProbe>)
  return hostRef
}

// J2 L-4 (batch D, via F): in the store panel the commission of Stripe Connect v2 sits in a P/SectionSplit detail. With it unsaved,
// Escape on the detail goes through the same guard as Close: the host asks, and the detail stays until it is answered.
const renderInSplit = (onClose) => {
  const hostRef = { current: null }
  renderWithProviders(
    <GuardProbe hostRef={hostRef}>
      <SectionSplit
        open
        detailKey='stripe_connect_v2'
        onClose={onClose}
        detailTitle='Stripe Connect v2'
        closeLabel='Close'
        backLabel='Payment methods'
        list={<div />}
        detail={<PayoutRuleForm scope='platform' ownerId={7} />}
      />
    </GuardProbe>
  )
  return hostRef
}

describe('PayoutRuleForm', () => {
  beforeEach(() => {
    showToast.mockReset()
    handleSaveRule.mockReset()
    handleInheritRule.mockReset()
    ruleState = { loading: false, error: null, rule: platformRule, override: null }
  })

  it('shows the saved platform rule as two parts and no Save until something changes', () => {
    renderWithProviders(<PayoutRuleForm scope='platform' />)

    expect(screen.getByRole('heading', { name: 'Platform fee' })).toBeInTheDocument()
    expect(screen.getByLabelText('Fixed amount')).toHaveValue('1')
    expect(screen.getByLabelText('Percentage')).toHaveValue('10')
    expect(screen.getByText('$ fixed per order')).toBeInTheDocument()
    expect(comboOf('Percentage')).toHaveTextContent('% of product subtotal')
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '1.5' } })
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '1.00' } })
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('L-4: unsaved, Escape on the detail asks through the host like Close, and does not close', () => {
    ruleState = { loading: false, error: null, rule: platformRule, override: platformRule }
    const onClose = vi.fn()
    const hostRef = renderInSplit(onClose)
    fireEvent.change(screen.getByLabelText('Percentage'), { target: { value: '12' } })
    const detail = document.querySelector('.odc-section-split-detail')
    detail.focus()
    expect(hostRef.current.dialog.open).toBe(false)
    act(() => { fireEvent.keyDown(detail, { key: 'Escape', code: 'Escape' }) })
    expect(onClose).not.toHaveBeenCalled()
    expect(hostRef.current.dialog.open).toBe(true)
    expect(hostRef.current.dialog.count).toBe(1)
  })

  it('works the platform rule out on the example order as it is typed', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PayoutRuleForm scope='platform' />)

    expect(screen.getByText('Order with $20.00 in products, $3.00 delivery fee and $2.00 tip. The customer pays $25.00.')).toBeInTheDocument()
    // 1.00 + 10% of 20.00
    expect(screen.getByTestId('payout-rule-platform-example-total')).toHaveTextContent('$3.00')

    await chooseUnit(user, 'Percentage', '% of order total')
    // 1.00 + 10% of 25.00
    expect(screen.getByTestId('payout-rule-platform-example-total')).toHaveTextContent('$3.50')

    fireEvent.change(screen.getByLabelText('Percentage'), { target: { value: 'abc' } })
    expect(screen.getByTestId('payout-rule-platform-example-total')).toHaveTextContent('—')
  })

  it('does not save a value the API would refuse', () => {
    renderWithProviders(<PayoutRuleForm scope='platform' />)

    fireEvent.change(screen.getByLabelText('Percentage'), { target: { value: '150' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(handleSaveRule).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a percentage from 0 to 100, with up to 2 decimals.')

    fireEvent.change(screen.getByLabelText('Percentage'), { target: { value: '15' } })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('saves every field and confirms it', async () => {
    handleSaveRule.mockResolvedValue({ error: false, result: {} })
    renderWithProviders(<PayoutRuleForm scope='platform' />)

    fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '2.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(showToast).toHaveBeenCalledWith('success', 'Payout rule saved'))
    expect(handleSaveRule).toHaveBeenCalledWith({ fixed: '2.5', percentage: '10', percentage_base: 'subtotal' })
  })

  it('shows why the API refused a save', async () => {
    handleSaveRule.mockResolvedValue({ error: true, result: ['Somebody else saved this rule'] })
    renderWithProviders(<PayoutRuleForm scope='platform' />)

    fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '2.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    const alert = await screen.findByRole('alertdialog', { name: 'Stripe Connect' })
    expect(alert).toHaveAccessibleDescription('Somebody else saved this rule')
    fireEvent.click(alert.parentElement.querySelector('.odc-overlay-backdrop'))
    expect(alert).toBeVisible()
    fireEvent.click(within(alert).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(screen.getByLabelText('Fixed amount')).toHaveValue('2.5')
    expect(showToast).not.toHaveBeenCalled()
  })

  it('starts a driver rule that was never saved from the defaults, ready to save', () => {
    ruleState = { loading: false, error: null, rule: null, override: null }
    renderWithProviders(<PayoutRuleForm scope='driver' />)

    expect(screen.getByRole('heading', { name: 'Driver payment' })).toBeInTheDocument()
    expect(screen.getByText('No rule is saved yet. Orders stay in review until you save one.')).toBeInTheDocument()
    expect(screen.getByLabelText('Per order')).toHaveValue('0')
    expect(screen.getByLabelText('Delivery fee')).toHaveValue('100')
    expect(screen.getByLabelText('Tip')).toHaveValue('100')
    expect(screen.getByLabelText('Extra fixed amount')).toHaveValue('0')
    expect(screen.getByLabelText('Extra percentage')).toHaveValue('0')
    // The whole delivery fee and the whole tip of the example order
    expect(driverTotal()).toHaveTextContent('$5.00')
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
  })

  it('keeps the per-order number when its unit changes and saves it as the API keeps it', async () => {
    ruleState = { loading: false, error: null, rule: null, override: null }
    handleSaveRule.mockResolvedValue({ error: false, result: {} })
    const user = userEvent.setup()
    renderWithProviders(<PayoutRuleForm scope='driver' />)

    expect(comboOf('Per order')).toHaveTextContent('$ fixed per order')

    fireEvent.change(screen.getByLabelText('Per order'), { target: { value: '10' } })
    // 10.00 fixed + 3.00 + 2.00
    expect(driverTotal()).toHaveTextContent('$15.00')

    await chooseUnit(user, 'Per order', '% of order total')
    expect(screen.getByLabelText('Per order')).toHaveValue('10')
    expect(comboOf('Per order')).toHaveTextContent('% of order total')
    // 10% of 25.00 + 3.00 + 2.00
    expect(driverTotal()).toHaveTextContent('$7.50')

    await chooseUnit(user, 'Per order', '% of product subtotal')
    // 10% of 20.00 + 3.00 + 2.00
    expect(driverTotal()).toHaveTextContent('$7.00')

    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(handleSaveRule).toHaveBeenCalledTimes(1))
    expect(handleSaveRule).toHaveBeenCalledWith({
      order_type: 'percentage',
      order_fixed: '0',
      order_percentage: '10',
      order_base: 'subtotal',
      delivery_fee_percentage: '100',
      tip_percentage: '100',
      additional_fixed: '0',
      additional_percentage: '0',
      additional_base: 'subtotal'
    })
  })

  it('does not carry a number that only fits the other unit into a save', async () => {
    ruleState = { loading: false, error: null, rule: null, override: null }
    const user = userEvent.setup()
    renderWithProviders(<PayoutRuleForm scope='driver' />)

    fireEvent.change(screen.getByLabelText('Per order'), { target: { value: '150' } })
    await chooseUnit(user, 'Per order', '% of product subtotal')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(handleSaveRule).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a percentage from 0 to 100, with up to 2 decimals.')
    expect(driverTotal()).toHaveTextContent('—')
  })

  it('shows a store that follows the global rule, read only, until it is given its own', async () => {
    handleSaveRule.mockResolvedValue({ error: false, result: {} })
    renderWithProviders(<PayoutRuleForm scope='platform' ownerId={41} />)

    expect(screen.getByRole('radio', { name: 'Inherit global' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Fixed amount')).toBeDisabled()
    expect(screen.getByLabelText('Fixed amount')).toHaveValue('1')
    expect(screen.getByTestId('payout-rule-platform-example-total')).toHaveTextContent('$3.00')
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Override' }))
    expect(screen.getByRole('radio', { name: 'Override' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Fixed amount')).not.toBeDisabled()

    fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(handleSaveRule).toHaveBeenCalledWith({ fixed: '2', percentage: '10', percentage_base: 'subtotal' }))
  })

  it('goes back to the global rule without asking the API when nothing was saved for the store', () => {
    renderWithProviders(<PayoutRuleForm scope='platform' ownerId={41} />)

    fireEvent.click(screen.getByRole('radio', { name: 'Override' }))
    fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '9' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Inherit global' }))

    expect(handleInheritRule).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Fixed amount')).toHaveValue('1')
    expect(screen.getByLabelText('Fixed amount')).toBeDisabled()
  })

  it('removes the rule of a store only after it is confirmed', async () => {
    const own = { fixed: 2, percentage: 5, percentage_base: 'total' }
    ruleState = { loading: false, error: null, rule: own, override: own }
    handleInheritRule.mockResolvedValue({ error: false, result: {} })
    renderWithProviders(<PayoutRuleForm scope='platform' ownerId={41} />)

    expect(screen.getByRole('radio', { name: 'Override' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Fixed amount')).toHaveValue('2')
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()

    const inherit = screen.getByRole('radio', { name: 'Inherit global' })
    fireEvent.click(inherit)
    const confirmation = screen.getByRole('alertdialog', { name: 'Stripe Connect' })
    expect(confirmation).toHaveTextContent('Remove this rule?')
    fireEvent.click(confirmation.parentElement.querySelector('.odc-overlay-backdrop'))
    expect(confirmation).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Override' })).toHaveAttribute('aria-checked', 'true')
    expect(handleInheritRule).not.toHaveBeenCalled()

    fireEvent.click(inherit)
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('success', 'Now follows the global rule'))
    expect(handleInheritRule).toHaveBeenCalledTimes(1)
  })

  it('offers no rule to follow on the global form', () => {
    renderWithProviders(<PayoutRuleForm scope='platform' />)

    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Fixed amount')).not.toBeDisabled()
  })

  it('shows the error of a rule that could not be read', () => {
    ruleState = { loading: false, error: ['Not allowed'], rule: null, override: null }
    renderWithProviders(<PayoutRuleForm scope='platform' />)

    expect(screen.getByRole('alert')).toHaveTextContent('Not allowed')
    expect(screen.queryByLabelText('Fixed amount')).not.toBeInTheDocument()
  })

  // leaving with an unsaved payout rule asks first
  describe('leave guard', () => {
    it('reports an edited rule to the host, which asks before leaving', () => {
      const host = renderInHost(<PayoutRuleForm scope='platform' />)
      expect(host.current.isDirty()).toBe(false)

      fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '2.5' } })
      const proceed = vi.fn()
      let asked
      act(() => { asked = host.current.requestLeave(proceed) })

      expect(host.current.isDirty()).toBe(true)
      expect(asked).toBe(true)
      expect(proceed).not.toHaveBeenCalled()
      expect(host.current.dialog.open).toBe(true)
      expect(host.current.dialog.count).toBe(1)
    })

    it('leaves at once when nothing changed, and when the edit is put back', () => {
      const host = renderInHost(<PayoutRuleForm scope='platform' />)
      fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '2.5' } })
      fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '1' } })
      const proceed = vi.fn()
      act(() => { host.current.requestLeave(proceed) })

      expect(proceed).toHaveBeenCalledTimes(1)
      expect(host.current.dialog.open).toBe(false)
    })

    it('does not ask for a rule that was never saved and has not been touched', () => {
      ruleState = { loading: false, error: null, rule: null, override: null }
      const host = renderInHost(<PayoutRuleForm scope='driver' />)
      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
      expect(host.current.isDirty()).toBe(false)

      fireEvent.change(screen.getByLabelText('Tip'), { target: { value: '50' } })
      expect(host.current.isDirty()).toBe(true)
    })

    it('discards back to the saved rule, unit included', async () => {
      const user = userEvent.setup()
      const host = renderInHost(<PayoutRuleForm scope='platform' />)
      fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '2.5' } })
      await chooseUnit(user, 'Percentage', '% of order total')
      const proceed = vi.fn()
      act(() => { host.current.requestLeave(proceed) })

      act(() => { host.current.dialog.onDiscard() })

      expect(proceed).toHaveBeenCalledTimes(1)
      expect(screen.getByLabelText('Fixed amount')).toHaveValue('1')
      expect(comboOf('Percentage')).toHaveTextContent('% of product subtotal')
      expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
      expect(host.current.isDirty()).toBe(false)
    })

    it('discards an Override a store had not saved yet', () => {
      const host = renderInHost(<PayoutRuleForm scope='platform' ownerId={41} />)
      fireEvent.click(screen.getByRole('radio', { name: 'Override' }))
      fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '9' } })
      act(() => { host.current.requestLeave(vi.fn()) })

      act(() => { host.current.dialog.onDiscard() })

      expect(screen.getByRole('radio', { name: 'Inherit global' })).toHaveAttribute('aria-checked', 'true')
      expect(screen.getByLabelText('Fixed amount')).toHaveValue('1')
      expect(screen.getByLabelText('Fixed amount')).toBeDisabled()
    })

    it('saves from the question and lets go once the API accepts it', async () => {
      handleSaveRule.mockResolvedValue({ error: false, result: {} })
      const host = renderInHost(<PayoutRuleForm scope='platform' />)
      fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '2.5' } })
      const proceed = vi.fn()
      const onCancel = vi.fn()
      act(() => { host.current.requestLeave(proceed, onCancel) })

      await act(async () => { await host.current.dialog.onSave() })

      expect(handleSaveRule).toHaveBeenCalledWith({ fixed: '2.5', percentage: '10', percentage_base: 'subtotal' })
      expect(proceed).toHaveBeenCalledTimes(1)
      expect(onCancel).not.toHaveBeenCalled()
    })

    it('keeps the guard when the API refuses the save', async () => {
      handleSaveRule.mockResolvedValue({ error: true, result: ['Somebody else saved this rule'] })
      const host = renderInHost(<PayoutRuleForm scope='platform' />)
      fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '2.5' } })
      const proceed = vi.fn()
      const onCancel = vi.fn()
      act(() => { host.current.requestLeave(proceed, onCancel) })

      await act(async () => { await host.current.dialog.onSave() })

      expect(proceed).not.toHaveBeenCalled()
      expect(onCancel).toHaveBeenCalledTimes(1)
      expect(host.current.isDirty()).toBe(true)
      expect(screen.getByLabelText('Fixed amount')).toHaveValue('2.5')
      expect(screen.getByRole('alertdialog')).toHaveTextContent('Somebody else saved this rule')
    })

    it('keeps the guard when the value is one the API would refuse', async () => {
      const host = renderInHost(<PayoutRuleForm scope='platform' />)
      fireEvent.change(screen.getByLabelText('Percentage'), { target: { value: '150' } })
      const proceed = vi.fn()
      const onCancel = vi.fn()
      act(() => { host.current.requestLeave(proceed, onCancel) })

      await act(async () => { await host.current.dialog.onSave() })

      expect(handleSaveRule).not.toHaveBeenCalled()
      expect(proceed).not.toHaveBeenCalled()
      expect(onCancel).toHaveBeenCalledTimes(1)
      expect(host.current.isDirty()).toBe(true)
      expect(screen.getByRole('alert')).toHaveTextContent('Enter a percentage from 0 to 100')
    })
  })

  describe('Settings hub report', () => {
    const renderInHub = (ui) => {
      const report = vi.fn()
      renderWithProviders(<SettingsHubFormContext.Provider value={{ product: true, report }}>{ui}</SettingsHubFormContext.Provider>)
      return report
    }

    it('tells the hub when the rule has unsaved changes, with one key per form', () => {
      const report = renderInHub(<><PayoutRuleForm scope='platform' /><PayoutRuleForm scope='driver' /></>)
      expect(report).toHaveBeenCalledWith('payout-rule:platform:global', { dirty: false, saving: false })

      fireEvent.change(screen.getByLabelText('Fixed amount'), { target: { value: '2.5' } })

      expect(report).toHaveBeenLastCalledWith('payout-rule:platform:global', { dirty: true, saving: false })
      expect(report.mock.calls.some(([key]) => key === 'payout-rule:driver:global')).toBe(true)
    })

    it('drops its report when the form goes away', () => {
      const report = vi.fn()
      const { unmount } = renderWithProviders(
        <SettingsHubFormContext.Provider value={{ product: true, report }}>
          <PayoutRuleForm scope='platform' />
        </SettingsHubFormContext.Provider>
      )
      unmount()
      expect(report).toHaveBeenLastCalledWith('payout-rule:platform:global', null)
    })
  })
})
