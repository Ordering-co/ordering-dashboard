import React, { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useHistory } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { handleMenuCollapse } = vi.hoisted(() => ({ handleMenuCollapse: vi.fn() }))

vi.mock('../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useConfig: () => [{ configs: { format_number_currency: { value: 'CUR' }, currency_position: { value: 'left' } } }],
  useUtils: () => [{
    parseDate: (value) => `on ${value}`,
    parsePrice: (value) => `CUR ${Number(value).toFixed(2)}`,
    parseNumber: (value) => Number(value).toFixed(2)
  }]
}))

vi.mock('../../../contexts/InfoShareContext', () => ({
  useInfoShare: () => [{ isCollapse: true }, { handleMenuCollapse }]
}))

import { ReferralProgramUI } from './index'
import { PAGE_SIZES } from './ReferralList'

const historyRef = { current: null }
const HistoryProbe = () => {
  historyRef.current = useHistory()
  return null
}

const withRouter = (node, entry = '/marketing/referrals') => (
  <MemoryRouter initialEntries={[entry]}>
    <HistoryProbe />
    {node}
  </MemoryRouter>
)

const setAddress = (search = '') => {
  window.history.replaceState(null, '', `/marketing/referrals${search}`)
}

const queryId = () => new URLSearchParams(window.location.search).get('id')

const renderUI = (props, entry) => render(withRouter(
    <ReferralProgramUI
      tab='configuration'
      onTab={() => {}}
      program={{ status: 'draft', coupon_mode: 'combinable', max_discount_returns: 1, participants: { inviter: {}, invitee: {} } }}
      tiers={[{ position: 1, completed_orders_required: 0 }]}
      referrals={[]}
      activationErrors={['referral_program.inviter.reward_type']}
      onChangeProgram={() => {}}
      onChangeParticipant={() => {}}
      onChangeTier={() => {}}
      onAddTier={() => {}}
      onRemoveTier={() => {}}
      onSave={() => {}}
      onActivate={() => {}}
      {...props}
    />,
    entry
))

const combobox = (name) => screen.getByRole('combobox', { name: new RegExp(`^${name}`) })

const choose = async (user, name, option) => {
  await user.click(combobox(name))
  const listbox = await screen.findByRole('listbox', { hidden: true })
  await user.click(within(listbox).getByRole('option', { name: option, hidden: true }))
}

const alertTitled = (title) => screen.getByText(title).closest('[role="alert"]')

// A 1440px screen: the split view keeps the list beside the open panel (below 768px it hides the list)
const phoneMatchMedia = window.matchMedia
const desktop = () => {
  window.matchMedia = (query) => ({
    matches: query.includes('min-width'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {}
  })
}

describe('referral program page', () => {
  afterEach(() => {
    window.matchMedia = phoneMatchMedia
    window.history.replaceState(null, '', '/')
  })

  it('explains invite tiers in a tooltip', async () => {
    const user = userEvent.setup()
    renderUI()
    await user.hover(screen.getByRole('button', { name: 'Invite tiers' }))
    const tip = await screen.findByRole('tooltip')
    expect(tip).toHaveTextContent('Slots are cumulative—customers unlock more invites as they complete orders. Card order doesn\'t matter; thresholds are sorted automatically.')
  })

  it('lists each activation failure once and marks the field', () => {
    const repeated = 'Each reward value must be greater than zero before the program can be activated. A coupon or a discount needs an expiry in days before the program can be activated. Each reward value must be greater than zero before the program can be activated. A coupon or a discount needs an expiry in days before the program can be activated.'
    renderUI({
      error: repeated,
      errorCodes: [
        'referral_program.inviter.value',
        'referral_program.inviter.expires_in_days',
        'referral_program.invitee.value',
        'referral_program.invitee.expires_in_days'
      ],
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        participants: {
          inviter: { reward_type: 'discount', value: '', value_kind: 'amount', expires_in_days: '' },
          invitee: { reward_type: 'discount', value: '', value_kind: 'amount', eligibility: 'new_account', expires_in_days: '' }
        }
      }
    })
    expect(screen.queryByText('Complete required fields to activate')).not.toBeInTheDocument()
    expect(screen.queryByText('Cannot activate referral program yet')).not.toBeInTheDocument()
    expect(screen.queryByText('before the program can be activated')).not.toBeInTheDocument()
    expect(screen.getAllByText('Must be greater than 0')).toHaveLength(4)
    expect(screen.getByRole('textbox', { name: 'Person inviting value' })).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows an empty state without tabs when there is no program', () => {
    const onStartDraft = vi.fn()
    renderUI({ program: null, loading: false, error: null, tab: 'rewards', onStartDraft })
    expect(screen.getByText('No referral program yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start a draft' })).toBeEnabled()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start a draft' }))
    expect(onStartDraft).toHaveBeenCalledTimes(1)
    renderUI({ program: null, loading: false, error: null, pending: 'draft', onStartDraft })
    expect(screen.getAllByRole('button', { name: 'Start a draft' })[1]).toHaveAttribute('aria-busy', 'true')
  })

  it('shows only a loading indicator, with no tabs, while the program is still unknown', () => {
    renderUI({ program: null, loading: true, tab: 'rewards' })
    const loading = screen.getByLabelText('Loading referrals')
    const bars = loading.querySelectorAll('.odc-skeleton')
    expect(bars).toHaveLength(1)
    expect(bars[0]).toHaveStyle({ blockSize: 'var(--od-x-control-height)' })
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.queryByText('No referral program yet')).not.toBeInTheDocument()
  })

  it('shows the referrals list tab once a draft exists', () => {
    renderUI({ tab: 'configuration' })
    expect(screen.getByRole('tab', { name: 'Configuration' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Referrals & rewards' })).toBeInTheDocument()
  })

  it('reopens the sidebar from the page menu', () => {
    renderUI()
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    expect(handleMenuCollapse).toHaveBeenCalledWith(false)
  })

  it('explains invite slots in ascending order and previews the totals', () => {
    renderUI({
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        extra_invite_every_orders: 5,
        participants: { inviter: {}, invitee: {} }
      },
      tiers: [
        { id: 3, completed_orders_required: 5 },
        { id: 1, completed_orders_required: 0 },
        { id: 2, completed_orders_required: 2 }
      ]
    })
    expect(screen.getByText('Prevent referral abuse by unlocking invites as customers complete more orders.')).toBeInTheDocument()
    expect(screen.getByLabelText('Slot 1 completed orders')).toHaveValue('0')
    expect(screen.getByLabelText('Slot 2 completed orders')).toHaveValue('2')
    expect(screen.getByLabelText('Slot 3 completed orders')).toHaveValue('5')
    expect(screen.getByText('Unlocked immediately → 1 total invite')).toBeInTheDocument()
    expect(screen.getByText('At 2 orders → 2 total invites')).toBeInTheDocument()
    expect(screen.getByText('At 5 orders → 3 total invites')).toBeInTheDocument()
    expect(screen.getByText('Keep rewarding customers automatically after Slot #3 (5 completed orders).')).toBeInTheDocument()
    expect(screen.getByLabelText('Completed orders between extra invites')).toHaveValue('5')
    expect(screen.getByText('Next (+1) drops at 10, 15, 20... orders')).toBeInTheDocument()
    expect(screen.queryByText('Set 0 or leave empty to disable extra invites.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Slot 1 invites')).toHaveValue('1')
    expect(screen.getByLabelText('Extra invites each step')).toHaveValue('1')
    expect(screen.getByRole('slider', { name: 'If a customer completes:' })).toHaveAttribute('max', '20')
    expect(screen.getByRole('button', { name: '20+ ∞' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'If a customer completes:' })).toHaveValue('5')
    expect(screen.getByLabelText('Simulated orders')).toHaveValue(5)
    expect(screen.getByText('3 total invites unlocked')).toBeInTheDocument()
    expect(screen.queryByText('Slot 3 of 3')).not.toBeInTheDocument()
    expect(screen.getByText('Next (+1) unlocks at 10 orders')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '10' }))
    expect(screen.getByText('4 total invites unlocked')).toBeInTheDocument()
    expect(screen.getByText('Next (+1) unlocks at 15 orders')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Simulated orders'), { target: { value: '1000' } })
    expect(screen.getByRole('slider', { name: 'If a customer completes:' })).toHaveValue('20')
    expect(screen.getByText('202 total invites unlocked')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Simulated orders'), { target: { value: '50000000000000000000' } })
    expect(screen.getByLabelText('Simulated orders')).toHaveValue(1000000)
    expect(screen.queryByText('∞ +1 every 5 orders')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add invite slot' })).toBeInTheDocument()
  })

  it('steps the simulator between the slot thresholds', () => {
    renderUI({ tiers: [{ id: 1, completed_orders_required: 0 }, { id: 2, completed_orders_required: 3 }] })
    expect(screen.getByLabelText('Simulated orders')).toHaveValue(3)
    fireEvent.click(screen.getByRole('button', { name: 'Fewer orders' }))
    expect(screen.getByLabelText('Simulated orders')).toHaveValue(0)
    expect(screen.getByRole('button', { name: 'Fewer orders' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'More orders' }))
    expect(screen.getByLabelText('Simulated orders')).toHaveValue(3)
  })

  it('adds the invites configured on a slot and on the extra step', () => {
    const onChangeTierGrant = vi.fn()
    renderUI({
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        extra_invite_every_orders: 5,
        extra_invites_granted: 3,
        participants: { inviter: {}, invitee: {} }
      },
      tiers: [
        { id: 1, completed_orders_required: 0, invites_granted: 2 },
        { id: 2, completed_orders_required: 5, invites_granted: 4 }
      ],
      onChangeTierGrant
    })
    expect(screen.getByText('Unlocked immediately → 2 total invites')).toBeInTheDocument()
    expect(screen.getByText('At 5 orders → 6 total invites')).toBeInTheDocument()
    expect(screen.getByText('6 total invites unlocked')).toBeInTheDocument()
    expect(screen.getByText('Next (+3) unlocks at 10 orders')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Slot 1 invites'), { target: { value: '150' } })
    expect(onChangeTierGrant).toHaveBeenCalledWith(0, '100')
  })

  it('edits, adds and removes invite slots through the controller', () => {
    const onChangeTier = vi.fn()
    const onAddTier = vi.fn()
    const onRemoveTier = vi.fn()
    renderUI({ tiers: [{ id: 1, completed_orders_required: 0 }], onChangeTier, onAddTier, onRemoveTier })
    fireEvent.change(screen.getByLabelText('Slot 1 completed orders'), { target: { value: '4' } })
    expect(onChangeTier).toHaveBeenCalledWith(0, '4')
    fireEvent.click(screen.getByRole('button', { name: 'Add invite slot' }))
    expect(onAddTier).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(onRemoveTier).toHaveBeenCalledWith(0)
  })

  it('turns recurring invites off and restores the last interval', () => {
    const onChangeProgram = vi.fn()
    const { rerender } = renderUI({
      onChangeProgram,
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        extra_invite_every_orders: 8,
        participants: { inviter: {}, invitee: {} }
      },
      tiers: [{ id: 1, completed_orders_required: 0 }, { id: 2, completed_orders_required: 2 }]
    })
    fireEvent.click(screen.getByRole('switch', { name: 'Recurring extra invites' }))
    expect(onChangeProgram).toHaveBeenCalledWith('extra_invite_every_orders', 0)
    rerender(withRouter(
        <ReferralProgramUI
          tab='configuration'
          onTab={() => {}}
          program={{
            status: 'draft',
            coupon_mode: 'combinable',
            max_discount_returns: 1,
            extra_invite_every_orders: 0,
            participants: { inviter: {}, invitee: {} }
          }}
          tiers={[{ id: 1, completed_orders_required: 0 }, { id: 2, completed_orders_required: 2 }]}
          referrals={[]}
          activationErrors={[]}
          onChangeProgram={onChangeProgram}
          onChangeParticipant={() => {}}
          onChangeTier={() => {}}
          onAddTier={() => {}}
          onRemoveTier={() => {}}
          onSave={() => {}}
          onActivate={() => {}}
        />
    ))
    fireEvent.click(screen.getByRole('switch', { name: 'Recurring extra invites' }))
    expect(onChangeProgram).toHaveBeenLastCalledWith('extra_invite_every_orders', 8)
  })

  it('says the invite cap is reached when extra invites are off', () => {
    renderUI({
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        extra_invite_every_orders: 0,
        participants: { inviter: {}, invitee: {} }
      },
      tiers: [{ id: 1, completed_orders_required: 0 }, { id: 2, completed_orders_required: 2 }]
    })
    expect(screen.getByRole('switch', { name: 'Recurring extra invites' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.queryByLabelText('Extra invites each step')).not.toBeInTheDocument()
    expect(screen.queryByText('Set 0 or leave empty to disable extra invites.')).not.toBeInTheDocument()
    fireEvent.change(screen.getByRole('slider', { name: 'If a customer completes:' }), { target: { value: '2' } })
    expect(screen.getByText('2 total invites unlocked')).toBeInTheDocument()
    expect(screen.getByText('Max invites reached')).toBeInTheDocument()
    expect(screen.queryByText('Slot 2 of 2')).not.toBeInTheDocument()
  })

  it('warns when no invite slots are configured', () => {
    renderUI({ tiers: [] })
    expect(screen.getByText('No invite slots configured. Customers currently have 0 invites.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add invite slot' })).toBeInTheDocument()
  })

  it('follows the reward rules for eligibility, delivery, wallets, and discounts', async () => {
    const user = userEvent.setup()
    const onChangeParticipant = vi.fn()
    renderUI({
      onChangeParticipant,
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        participants: {
          inviter: { reward_type: 'discount', value_kind: 'amount' },
          invitee: { reward_type: 'coupon', value_kind: 'percentage' }
        }
      }
    })
    const eligibility = combobox('Invitee eligibility')
    const inviteeReward = combobox('Invited person reward type')
    expect(eligibility.compareDocumentPosition(inviteeReward) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('Who qualifies to be invited and the reward they receive.')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: /delivery event/i })).not.toBeInTheDocument()
    expect(screen.getByText('Unlocked when the invited friend\'s order is completed. The inviter can then activate and use this discount on their own future checkout.')).toBeInTheDocument()
    expect(screen.getByText('Granted to the invited friend once their qualifying order is completed.')).toBeInTheDocument()
    expect(screen.getByText('Referral Discount Rules')).toBeInTheDocument()
    expect(screen.getByText('Active for: Person inviting')).toBeInTheDocument()
    expect(combobox('Invited person value kind')).not.toBeDisabled()
    expect(screen.getByRole('textbox', { name: 'Invited person value' })).toBeInTheDocument()
    await choose(user, 'Person inviting reward type', 'Wallet credits')
    expect(onChangeParticipant).toHaveBeenCalledWith('inviter', 'reward_type', 'credit_point')
    expect(onChangeParticipant).toHaveBeenCalledWith('inviter', 'delivery_event', 'order_completed')
    expect(onChangeParticipant).toHaveBeenCalledWith('inviter', 'value_kind', 'amount')
    await choose(user, 'Invited person reward type', 'Discount')
    expect(onChangeParticipant).toHaveBeenCalledWith('invitee', 'delivery_event', 'checkout')
  })

  it('offers an optional minimum purchase for both sides and loads the saved one', () => {
    renderUI({
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        participants: {
          inviter: { reward_type: 'cash', minimum_subtotal: 25 },
          invitee: { reward_type: 'coupon', minimum_subtotal: null }
        }
      }
    })
    expect(screen.getAllByText('Minimum purchase')).toHaveLength(2)
    expect(screen.getByRole('textbox', { name: 'Person inviting minimum purchase' })).toHaveValue('25')
    expect(screen.getByRole('textbox', { name: 'Invited person minimum purchase' })).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Person inviting minimum purchase' })).toBeInTheDocument()
  })

  it('reports the minimum purchase as typed and an empty one as empty', () => {
    const onChangeParticipant = vi.fn()
    renderUI({
      onChangeParticipant,
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        participants: { inviter: { reward_type: 'coupon', minimum_subtotal: 25 }, invitee: {} }
      }
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Person inviting minimum purchase' }), { target: { value: '30' } })
    expect(onChangeParticipant).toHaveBeenCalledWith('inviter', 'minimum_subtotal', '30')
    fireEvent.change(screen.getByRole('textbox', { name: 'Person inviting minimum purchase' }), { target: { value: '' } })
    expect(onChangeParticipant).toHaveBeenCalledWith('inviter', 'minimum_subtotal', '')
  })

  it('marks a negative minimum purchase in its field', () => {
    renderUI({
      activationErrors: [],
      errorCodes: ['referral_program.invitee.minimum_subtotal'],
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        participants: { inviter: {}, invitee: { reward_type: 'coupon', minimum_subtotal: '-3' } }
      }
    })
    expect(screen.getByText('Must be 0 or more')).toBeInTheDocument()
  })

  it('says how each discount reaches the customer', async () => {
    const user = userEvent.setup()
    renderUI({})
    await user.click(screen.getByRole('button', { name: 'Person inviting reward type' }))
    const tip = await screen.findByRole('tooltip')
    expect(tip).toHaveTextContent('invited friend\'s discount applies automatically on their first order')
    expect(tip).toHaveTextContent('inviter\'s discount waits in their account')
    expect(tip).not.toHaveTextContent('applies automatically as "Referral"')
  })

  it('explains the minimum purchase in a tooltip', async () => {
    const user = userEvent.setup()
    renderUI({})
    await user.click(screen.getByRole('button', { name: 'Invited person minimum purchase' }))
    const tip = await screen.findByRole('tooltip')
    expect(tip).toHaveTextContent('Optional. The order\'s product subtotal after discounts — without taxes, delivery or tip — must reach this amount for the reward to apply.')
  })

  it('caps a percentage value at 100', () => {
    const onChangeParticipant = vi.fn()
    renderUI({
      onChangeParticipant,
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        participants: { inviter: { reward_type: 'coupon', value_kind: 'percentage' }, invitee: {} }
      }
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Person inviting value' }), { target: { value: '150' } })
    expect(onChangeParticipant).toHaveBeenCalledWith('inviter', 'value', '100')
  })

  it('hides referral discount rules when neither side is a discount', () => {
    renderUI({
      program: {
        status: 'draft',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        participants: {
          inviter: { reward_type: 'credit_point', value_kind: 'amount' },
          invitee: { reward_type: 'cash', value_kind: 'amount' }
        }
      }
    })
    expect(screen.queryByText('Referral Discount Rules')).not.toBeInTheDocument()
    expect(screen.getAllByText('Wallet rewards always grant a fixed amount.')).toHaveLength(2)
    const kinds = screen.getAllByRole('combobox', { name: /value kind/ })
    expect(kinds).toHaveLength(2)
    kinds.forEach((field) => expect(field).toBeDisabled())
    expect(screen.queryByLabelText(/expiry/)).not.toBeInTheDocument()
  })

  it('titles a failed deactivation as a deactivation', () => {
    renderUI({
      error: 'The referral program was not found.',
      errorCodes: [],
      errorAction: 'deactivate',
      program: { status: 'active', coupon_mode: 'combinable', max_discount_returns: 1, participants: { inviter: {}, invitee: {} } }
    })
    const alert = alertTitled('The referral program could not be deactivated')
    expect(alert).toHaveTextContent('The referral program was not found.')
    expect(alert).not.toHaveTextContent('Cannot activate referral program yet')
  })

  it('lets Activate be pressed while the program is incomplete', () => {
    const onActivate = vi.fn()
    renderUI({ onActivate })
    expect(screen.getByText('Draft')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Activate' }))
    expect(onActivate).toHaveBeenCalledTimes(1)
  })

  it('spins only Activate while activation is in flight', () => {
    renderUI({ dirty: true, pending: 'activate' })
    expect(screen.getByRole('button', { name: 'Activate' })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: 'Save draft' })).not.toHaveAttribute('aria-busy')
  })

  it('shows a spinner on Save draft while the save is in flight', () => {
    renderUI({ dirty: true, pending: 'save' })
    expect(screen.getByRole('button', { name: 'Save draft' })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: 'Activate' })).not.toHaveAttribute('aria-busy')
  })

  it('enables Save only after the form differs from the saved program', () => {
    const onSave = vi.fn()
    renderUI({ dirty: true, onSave })
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('shows an active program as already on and saves it without calling it a draft', async () => {
    const user = userEvent.setup()
    const onDeactivate = vi.fn()
    renderUI({
      onDeactivate,
      program: {
        status: 'active',
        coupon_mode: 'combinable',
        max_discount_returns: 1,
        participants: {
          inviter: { reward_type: 'discount', value: 1, value_kind: 'amount', expires_in_days: 1 },
          invitee: { reward_type: 'discount', value: 1, value_kind: 'amount', eligibility: 'new_account', expires_in_days: 1 }
        }
      }
    })
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save draft' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Activate' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Deactivate' }))
    expect(onDeactivate).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Deactivate the referral program?')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(onDeactivate).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Deactivate' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    expect(onDeactivate).toHaveBeenCalledTimes(1)
  })

  it('blocks the return until a reason is written', () => {
    const onReason = vi.fn()
    renderUI({
      tab: 'rewards',
      loading: false,
      detail: {
        invitee: { name: 'Camila', lastname: 'Reyes' },
        inviter: { name: 'Andres', lastname: 'Molina' },
        rewards: [{ id: 4, participant: 'invitee', reward_type: 'discount', status: 'pending', reserved_order_id: 9, value: 10, value_kind: 'amount', return_count: 0 }]
      },
      reason: '',
      onReason,
      onReturn: () => {},
      onSelect: () => {},
      onSearch: () => {},
      onPage: () => {},
      page: 1
    })
    expect(screen.getByRole('button', { name: 'Return discount' })).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Reserved (Order #9)' })).toHaveAttribute('href', '/orders?id=9')
    expect(screen.getByText('Camila Reyes\'s reward (Invitee)')).toBeInTheDocument()
    expect(screen.getByText('CUR 10.00 off')).toBeInTheDocument()
    expect(screen.getByText('Discount')).toBeInTheDocument()
    expect(screen.getByText('Camila Reyes\'s reward (Invitee)').compareDocumentPosition(screen.getByText('Andres Molina\'s reward (Inviter)')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByText('Reserved order: #9')).not.toBeInTheDocument()
    fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: 'Order canceled' } })
    expect(onReason).toHaveBeenCalledWith('Order canceled')
  })

  it('returns the discount once a reason is written', () => {
    const onReturn = vi.fn()
    renderUI({
      tab: 'rewards',
      loading: false,
      detail: {
        invitee: { name: 'Camila', lastname: 'Reyes' },
        inviter: { name: 'Andres', lastname: 'Molina' },
        rewards: [{ id: 4, participant: 'invitee', reward_type: 'discount', status: 'pending', reserved_order_id: 9, value: 10, value_kind: 'amount', return_count: 0 }]
      },
      reason: 'Order canceled',
      onReason: () => {},
      onReturn
    })
    fireEvent.click(screen.getByRole('button', { name: 'Return discount' }))
    expect(onReturn).toHaveBeenCalledTimes(1)
  })

  it('hides the return form once the restore limit is reached', () => {
    renderUI({
      tab: 'rewards',
      loading: false,
      detail: {
        id: 5,
        invitee: { id: 51, name: 'Priya', lastname: 'Shah' },
        inviter: { id: 45, name: 'Maya', lastname: 'Chen' },
        rewards: [{ id: 4, participant: 'invitee', reward_type: 'discount', status: 'pending', reserved_order_id: 177, value: 10, value_kind: 'amount', return_count: 1 }]
      }
    })
    expect(screen.queryByRole('button', { name: 'Return discount' })).not.toBeInTheDocument()
    expect(screen.getByText('Maximum restore limit reached (1/1 restores used).')).toBeInTheDocument()
  })

  it('shows the admin id on a restore history line', () => {
    renderUI({
      tab: 'rewards',
      loading: false,
      detail: {
        id: 45,
        invitee: { id: 51, name: 'Priya', lastname: 'Shah' },
        inviter: { id: 45, name: 'Maya', lastname: 'Chen' },
        rewards: [{
          id: 4,
          participant: 'invitee',
          reward_type: 'discount',
          status: 'pending',
          reserved_order_id: null,
          value: 10,
          value_kind: 'amount',
          return_count: 1,
          conditions: {
            returns: [{ at: '2026-11-25T04:43:20+00:00', admin_id: 28, reason: 'Order canceled' }]
          }
        }]
      }
    })
    expect(screen.getByText('on 2026-11-25T04:43:20+00:00 — Order canceled — admin #28')).toBeInTheDocument()
  })

  it('credits wallet rewards instead of calling them a discount', () => {
    renderUI({
      tab: 'rewards',
      loading: false,
      detail: {
        invitee: { name: 'Omar', lastname: 'Hassan' },
        inviter: { name: 'Noah', lastname: 'Kim' },
        rewards: [{ id: 8, participant: 'inviter', reward_type: 'cash', status: 'delivered', value: 12, value_kind: 'amount' }]
      }
    })
    expect(screen.getByText('Noah Kim\'s reward (Inviter)')).toBeInTheDocument()
    expect(screen.getByText('Wallet Cashback')).toBeInTheDocument()
    expect(screen.getByText('+CUR 12.00 credited')).toBeInTheDocument()
    expect(screen.queryByText(/off/)).not.toBeInTheDocument()
  })

  it('shows the inviter, the invitee, the date and the status', () => {
    renderUI({
      tab: 'rewards',
      loading: false,
      referrals: [{
        id: 84,
        created_at: '2026-11-25T04:43:20+00:00',
        status: 'used',
        invitee: { id: 183, name: 'Carlos Invitee', lastname: 'Quiroz' },
        inviter: { id: 180, name: 'Carlos Inviter', lastname: 'Quiroz' }
      }]
    })
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeInTheDocument()
    expect(screen.getByText('Carlos Inviter Quiroz')).toBeInTheDocument()
    expect(screen.getByText('ID #180')).toBeInTheDocument()
    expect(screen.getByText('Carlos Invitee Quiroz')).toBeInTheDocument()
    expect(screen.getByText('ID #183')).toBeInTheDocument()
    expect(screen.getByText('on 2026-11-25T04:43:20+00:00')).toBeInTheDocument()
    expect(screen.getByText('Used')).toBeInTheDocument()
  })

  it('marks a repeated inviter and filters the list from that name', () => {
    const onSearch = vi.fn()
    renderUI({
      tab: 'rewards',
      loading: false,
      onSearch,
      referrals: [
        { id: 5, created_at: '2026-11-04 20:47:47', invitee: { id: 51, name: 'Priya', lastname: 'Shah' }, inviter: { id: 45, name: 'Maya', lastname: 'Chen' } },
        { id: 2, created_at: '2026-10-27 20:47:47', invitee: { id: 48, name: 'Sofia', lastname: 'Patel' }, inviter: { id: 45, name: 'Maya', lastname: 'Chen' } }
      ]
    })
    expect(screen.queryByText('Invitee')).not.toBeInTheDocument()
    expect(screen.queryByText('Inviter')).not.toBeInTheDocument()
    expect(screen.queryByText('← Invited by')).not.toBeInTheDocument()
    const headers = screen.getAllByRole('columnheader')
    expect(headers[0]).toHaveTextContent('Person inviting')
    expect(headers[1]).toHaveTextContent('Invited person')
    expect(screen.getByText('on 2026-11-04 20:47:47')).toBeInTheDocument()
    expect(screen.queryByText('2 referrals')).not.toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Filter by Maya Chen' })[0])
    expect(onSearch).toHaveBeenCalledWith('Maya Chen')
  })

  it('groups the current page by inviter and switches the open drawer from a sibling chip', async () => {
    desktop()
    const user = userEvent.setup()
    const onSelect = vi.fn()
    renderUI({
      tab: 'rewards',
      loading: false,
      onSearch: () => {},
      onPage: () => {},
      onSelect,
      selectedId: 1,
      detail: {
        id: 1,
        created_at: '2026-10-24 20:47:47',
        invitee: { id: 47, name: 'Luis', lastname: 'Ortega' },
        inviter: { id: 45, name: 'Maya', lastname: 'Chen' },
        rewards: [
          { id: 8, participant: 'inviter', reward_type: 'discount', status: 'pending', value: 5, value_kind: 'amount' },
          { id: 9, participant: 'invitee', reward_type: 'discount', status: 'pending', reserved_order_id: 178, value: 10, value_kind: 'amount', return_count: 0 }
        ]
      },
      referrals: [
        { id: 5, created_at: '2026-11-04 20:47:47', invitee: { id: 51, name: 'Priya', lastname: 'Shah' }, inviter: { id: 45, name: 'Maya', lastname: 'Chen' } },
        { id: 2, created_at: '2026-10-27 20:47:47', invitee: { id: 48, name: 'Sofia', lastname: 'Patel' }, inviter: { id: 45, name: 'Maya', lastname: 'Chen' } },
        { id: 1, created_at: '2026-10-24 20:47:47', invitee: { id: 47, name: 'Luis', lastname: 'Ortega' }, inviter: { id: 45, name: 'Maya', lastname: 'Chen' } }
      ]
    })
    expect(screen.queryByText('3 referrals')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Grouped by inviter' }))
    expect(screen.getByText('3 invited friends')).toBeInTheDocument()
    expect(screen.getAllByText('└─').length).toBe(3)
    expect(screen.queryByText('Also invited by Maya Chen:')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Switch invited person, Luis Ortega' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sofia Patel (#2)' }))
    expect(onSelect).toHaveBeenCalledWith(2)
    expect(screen.getByText('Luis Ortega\'s reward (Invitee)').compareDocumentPosition(screen.getByText('Maya Chen\'s reward (Inviter)')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('switches the open referral from the invitee menu', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const invitee = (id, name) => ({
      id,
      created_at: '2026-11-04 20:47:47',
      invitee: { id, name, lastname: 'Lee' },
      inviter: { id: 45, name: 'Maya', lastname: 'Chen' }
    })
    renderUI({
      tab: 'rewards',
      loading: false,
      onSearch: () => {},
      onSelect,
      selectedId: 1,
      detail: {
        id: 1,
        invitee: { id: 1, name: 'Ana', lastname: 'Lee' },
        inviter: { id: 45, name: 'Maya', lastname: 'Chen' },
        rewards: []
      },
      referrals: [1, 2, 3, 4, 5].map((id) => invitee(id, ['Ana', 'Sofia', 'Luis', 'Omar', 'Emma'][id - 1]))
    })
    expect(screen.queryByRole('menuitem', { name: 'Emma Lee (#5)' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Switch invited person, Ana Lee' }))
    expect(await screen.findByRole('menuitem', { name: 'Sofia Lee (#2)' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Luis Lee (#3)' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Omar Lee (#4)' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Emma Lee (#5)' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Ana Lee (#1)' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Emma Lee (#5)' }))
    expect(onSelect).toHaveBeenCalledWith(5)
  })

  it('opens the customer editor from a reward card gear', () => {
    renderUI({
      tab: 'rewards',
      loading: false,
      detail: {
        id: 7,
        invitee: { id: 53, name: 'Diego', lastname: 'Alvarez' },
        inviter: { id: 45, name: 'Maya', lastname: 'Chen' },
        rewards: []
      }
    })
    expect(screen.getByRole('link', { name: 'ID #53' })).toHaveAttribute('href', '/users/customers?id=53')
    expect(screen.getByRole('link', { name: 'ID #45' })).toHaveAttribute('href', '/users/customers?id=45')
    fireEvent.click(screen.getByRole('link', { name: 'Edit customer (#53)' }))
    expect(historyRef.current.location.pathname).toBe('/users/customers')
    expect(historyRef.current.location.search).toBe('?id=53')
    fireEvent.click(screen.getByRole('link', { name: 'Edit customer (#45)' }))
    expect(historyRef.current.location.search).toBe('?id=45')
  })

  it('closes the referral panel', () => {
    const onClose = vi.fn()
    renderUI({
      tab: 'rewards',
      loading: false,
      onClose,
      detail: { id: 7, invitee: { id: 53, name: 'Diego', lastname: 'Alvarez' }, inviter: { id: 45, name: 'Maya', lastname: 'Chen' }, rewards: [] }
    })
    expect(screen.getByRole('heading', { name: 'Referral #7' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('puts the reservable inviter reward above an invitee reward that cannot be returned', () => {
    renderUI({
      tab: 'rewards',
      loading: false,
      detail: {
        id: 4,
        invitee: { id: 48, name: 'Sofia', lastname: 'Patel' },
        inviter: { id: 45, name: 'Maya', lastname: 'Chen' },
        rewards: [
          { id: 3, participant: 'invitee', reward_type: 'coupon', status: 'delivered', value: 5, value_kind: 'amount' },
          { id: 4, participant: 'inviter', reward_type: 'discount', status: 'pending', reserved_order_id: 90, value: 8, value_kind: 'amount', return_count: 0 }
        ]
      }
    })
    expect(screen.getByText('Maya Chen\'s reward (Inviter)').compareDocumentPosition(screen.getByText('Sofia Patel\'s reward (Invitee)')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows skeleton rows instead of a loading sentence', () => {
    const view = renderUI({ tab: 'rewards', loading: true, listError: 'The referrals request failed.', referrals: [] })
    expect(screen.queryByText('Loading referrals')).not.toBeInTheDocument()
    expect(screen.queryByText('No referrals yet')).not.toBeInTheDocument()
    expect(screen.queryByText('We couldn’t load referrals')).not.toBeInTheDocument()
    expect(view.container.querySelector('[aria-busy="true"]')).toBeTruthy()
    expect(view.container.querySelectorAll('tr[data-skeleton]')).toHaveLength(5)
  })

  it('says when there are no referrals yet', () => {
    renderUI({ tab: 'rewards', loading: false, referrals: [], pagination: { total: 0 } })
    expect(screen.getByText('No referrals yet')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('shows a referrals load error with retry instead of the empty list', () => {
    const onRetry = vi.fn()
    renderUI({
      tab: 'rewards',
      loading: false,
      listError: 'The referrals request failed.',
      onRetry,
      referrals: [],
      pagination: { total: 0 }
    })
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('We couldn’t load referrals')
    expect(alert).toHaveTextContent('The referrals request failed.')
    expect(screen.queryByText('No referrals yet')).not.toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Referral program' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('says when the filters match nothing', () => {
    const onSearch = vi.fn()
    const onStatus = vi.fn()
    renderUI({
      tab: 'rewards',
      loading: false,
      search: 'Nobody',
      status: 'used',
      referrals: [],
      pagination: { total: 0, current_page: 1, page_size: 10, total_pages: 0 },
      page: 1,
      onSearch,
      onStatus,
      onPage: () => {},
      onPageSize: () => {},
      onSelect: () => {}
    })
    expect(screen.getByText('No referrals match these filters.')).toBeInTheDocument()
    expect(screen.queryByText('No referrals yet')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filter' }))
    expect(onSearch).toHaveBeenCalledWith('')
    expect(onStatus).toHaveBeenCalledWith('')
  })

  it('pages the list through the controller', () => {
    const onPage = vi.fn()
    renderUI({
      tab: 'rewards',
      loading: false,
      referrals: [{ id: 3, created_at: '2026-11-05 15:00:00', invitee: { id: 8, name: 'Ana', lastname: 'Rios' }, inviter: { id: 2, name: 'Luis', lastname: 'Paz' } }],
      pagination: { total: 25, current_page: 1, page_size: 10, total_pages: 3 },
      onPage,
      onSearch: () => {},
      onSelect: () => {}
    })
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(onPage).toHaveBeenCalledWith(2)
  })

  it('offers page sizes the referrals API accepts', () => {
    expect(PAGE_SIZES).toEqual([10, 25, 50])
  })

  it('does not select again the referral that is already open', () => {
    const onSelect = vi.fn()
    renderUI({
      tab: 'rewards',
      loading: false,
      selectedId: 1,
      detail: { id: 1, inviter: { id: 45, name: 'Maya', lastname: 'Chen' }, invitee: { id: 47, name: 'Luis', lastname: 'Ortega' }, rewards: [] },
      onSelect,
      onSearch: () => {},
      onPage: () => {},
      referrals: [
        { id: 1, created_at: '2026-11-04 20:47:47', invitee: { id: 47, name: 'Luis', lastname: 'Ortega' }, inviter: { id: 45, name: 'Maya', lastname: 'Chen' } },
        { id: 2, created_at: '2026-10-27 20:47:47', invitee: { id: 48, name: 'Sofia', lastname: 'Patel' }, inviter: { id: 46, name: 'Noah', lastname: 'Kim' } }
      ]
    })
    const rows = screen.getAllByText('View rewards →')
    fireEvent.click(rows[0])
    expect(onSelect).not.toHaveBeenCalled()
    fireEvent.click(rows[1])
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(2)
    expect(queryId()).toBe('2')
  })

  it('keeps the open referral in ?id= across a reload and drops it on close', () => {
    const seen = []
    const row = (id, name) => ({
      id,
      created_at: '2026-11-04 20:47:47',
      invitee: { id: id + 10, name, lastname: 'Lee' },
      inviter: { id: 45, name: 'Maya', lastname: 'Chen' }
    })
    const Harness = ({ initialTab = 'configuration' }) => {
      const [tab, setTab] = useState(initialTab)
      const [selectedId, setSelectedId] = useState(null)
      return (
        <ReferralProgramUI
          tab={tab}
          onTab={setTab}
          program={{ status: 'active', coupon_mode: 'combinable', max_discount_returns: 1, participants: { inviter: {}, invitee: {} } }}
          tiers={[]}
          referrals={[row(84, 'Ana'), row(85, 'Sofia')]}
          selectedId={selectedId}
          loading={false}
          onSearch={() => {}}
          onPage={() => {}}
          onSelect={(id) => {
            seen.push(id)
            setSelectedId(id)
          }}
          onClose={() => setSelectedId(null)}
          onChangeProgram={() => {}}
          onChangeParticipant={() => {}}
          onChangeTier={() => {}}
          onAddTier={() => {}}
          onRemoveTier={() => {}}
          onSave={() => {}}
          onActivate={() => {}}
        />
      )
    }

    setAddress('?id=84')
    const opened = render(withRouter(<Harness />, '/marketing/referrals?id=84'))
    expect(screen.getByRole('heading', { name: 'Referral #84' })).toBeInTheDocument()
    expect(seen).toEqual([84])

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('heading', { name: 'Referral #84' })).not.toBeInTheDocument()
    expect(queryId()).toBeNull()
    expect(seen).toEqual([84])

    opened.unmount()
    render(withRouter(<Harness />, `/marketing/referrals${window.location.search}`))
    expect(screen.queryByRole('heading', { name: 'Referral #84' })).not.toBeInTheDocument()
    expect(seen).toEqual([84])
  })

  it('writes ?id= when a row opens and a reload of that URL opens the same panel', () => {
    const row = (id, name) => ({
      id,
      created_at: '2026-11-04 20:47:47',
      invitee: { id: id + 10, name, lastname: 'Lee' },
      inviter: { id: 45, name: 'Maya', lastname: 'Chen' }
    })
    const Harness = () => {
      const [selectedId, setSelectedId] = useState(null)
      return (
        <ReferralProgramUI
          tab='rewards'
          onTab={() => {}}
          program={{ status: 'active', coupon_mode: 'combinable', max_discount_returns: 1, participants: { inviter: {}, invitee: {} } }}
          tiers={[]}
          referrals={[row(84, 'Ana'), row(85, 'Sofia')]}
          selectedId={selectedId}
          loading={false}
          onSearch={() => {}}
          onPage={() => {}}
          onSelect={setSelectedId}
          onClose={() => setSelectedId(null)}
          onChangeProgram={() => {}}
          onChangeParticipant={() => {}}
          onChangeTier={() => {}}
          onAddTier={() => {}}
          onRemoveTier={() => {}}
          onSave={() => {}}
          onActivate={() => {}}
        />
      )
    }

    setAddress('')
    const opened = render(withRouter(<Harness />))
    expect(screen.queryByRole('heading', { name: 'Referral #84' })).not.toBeInTheDocument()
    fireEvent.click(screen.getAllByText('View rewards →')[0])
    expect(queryId()).toBe('84')
    expect(screen.getByRole('heading', { name: 'Referral #84' })).toBeInTheDocument()

    fireEvent.click(screen.getAllByText('View rewards →')[1])
    expect(queryId()).toBe('85')
    expect(screen.getByRole('heading', { name: 'Referral #85' })).toBeInTheDocument()

    const reloadUrl = `${window.location.pathname}${window.location.search}`
    opened.unmount()
    render(withRouter(<Harness />, reloadUrl))
    expect(screen.getByRole('heading', { name: 'Referral #85' })).toBeInTheDocument()
  })

  it('ignores an ?id= that is not a referral id', () => {
    const onSelect = vi.fn()
    setAddress('?id=abc')
    renderUI({
      tab: 'rewards',
      loading: false,
      onSelect,
      onSearch: () => {},
      onPage: () => {},
      referrals: [{ id: 84, created_at: '2026-11-04 20:47:47', invitee: { id: 1, name: 'Ana', lastname: 'Lee' }, inviter: { id: 45, name: 'Maya', lastname: 'Chen' } }]
    }, '/marketing/referrals?id=abc')
    expect(onSelect).not.toHaveBeenCalled()
    expect(screen.queryByRole('heading', { name: 'Referral #84' })).not.toBeInTheDocument()
  })
})
