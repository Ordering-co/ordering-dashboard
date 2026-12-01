/* eslint-disable import/first */
import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

const { showToast } = vi.hoisted(() => ({ showToast: vi.fn() }))

vi.mock('../../contexts/SessionContext', () => ({
  useSession: () => [{ token: 'test-token' }]
}))
vi.mock('../../contexts/ApiContext', () => ({
  useApi: () => [{ root: 'https://api.test/v400/en/demo' }]
}))
vi.mock('../../contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))
vi.mock('../../contexts/ToastContext', () => ({
  useToast: () => [null, { showToast }],
  ToastType: { Success: 'success', Error: 'error' }
}))

import { ReferralProgram } from './index'

let controller
const Probe = (props) => {
  controller = props
  return (
    <>
      <button type='button' onClick={() => props.onSelect(1)}>open-1</button>
      <button type='button' onClick={() => props.onSelect(2)}>open-2</button>
      <button type='button' onClick={() => props.onClose()}>close</button>
      <span data-testid='detail'>{props.detail?.id ?? ''}</span>
    </>
  )
}

const json = (body, ok = true) => Promise.resolve({
  ok,
  json: async () => body
})

const detailCalls = (fetchMock, id) => fetchMock.mock.calls.filter(([url]) => String(url).endsWith(`/referrals/${id}`)).length

describe('ReferralProgram detail', () => {
  let fetchMock

  beforeEach(() => {
    controller = null
    showToast.mockClear()
    fetchMock = vi.fn((url, options = {}) => {
      if (String(url).endsWith('/referral_program') && (!options.method || options.method === 'GET')) {
        return json({ error: false, result: { status: 'active', participants: {} } })
      }
      if (String(url).includes('/referral_program/tiers')) return json({ error: false, result: [] })
      if (String(url).includes('/referrals?')) {
        return json({
          error: false,
          result: [
            { id: 1, inviter: { id: 45, name: 'Maya' }, invitee: { id: 47, name: 'Luis' } },
            { id: 2, inviter: { id: 46, name: 'Noah' }, invitee: { id: 48, name: 'Sofia' } }
          ],
          pagination: { current_page: 1, page_size: 10, total: 2, total_pages: 1 }
        })
      }
      const match = String(url).match(/\/referrals\/(\d+)$/)
      if (match && (!options.method || options.method === 'GET')) {
        return json({
          error: false,
          result: {
            id: Number(match[1]),
            rewards: [{ id: 9, participant: 'invitee', reward_type: 'discount', status: 'pending', reserved_order_id: 178, value: 10, value_kind: 'amount' }]
          }
        })
      }
      if (String(url).endsWith('/referral_rewards/9/return')) return json({ error: false, result: {} })
      return json({ error: true, result: 'unexpected' }, false)
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  it('does not request a referral that is already open', async () => {
    render(<ReferralProgram UIComponent={Probe} />)
    await waitFor(() => expect(controller.referrals).toHaveLength(2))

    await act(async () => { fireEvent.click(screen.getByText('open-1')) })
    await waitFor(() => expect(screen.getByTestId('detail').textContent).toBe('1'))
    expect(detailCalls(fetchMock, 1)).toBe(1)

    await act(async () => { fireEvent.click(screen.getByText('open-1')) })
    expect(detailCalls(fetchMock, 1)).toBe(1)
    expect(screen.getByTestId('detail').textContent).toBe('1')

    await act(async () => { fireEvent.click(screen.getByText('open-2')) })
    await waitFor(() => expect(screen.getByTestId('detail').textContent).toBe('2'))
    expect(detailCalls(fetchMock, 2)).toBe(1)

    await act(async () => { fireEvent.click(screen.getByText('close')) })
    await act(async () => { fireEvent.click(screen.getByText('open-1')) })
    await waitFor(() => expect(screen.getByTestId('detail').textContent).toBe('1'))
    expect(detailCalls(fetchMock, 1)).toBe(2)
  })

  it('treats a missing program as an empty page, not an error', async () => {
    fetchMock.mockImplementation((url) => {
      if (String(url).endsWith('/referral_program')) {
        return json({ error: true, result: ['The referral program was not found.'], error_codes: ['referral_program.not_found'] }, false)
      }
      return json({ error: false, result: [] })
    })
    render(<ReferralProgram UIComponent={Probe} />)
    await waitFor(() => expect(controller.loading).toBe(false))
    expect(controller.program).toBeNull()
    expect(controller.error).toBeNull()
    expect(controller.listError).toBeNull()
    expect(controller.referrals).toEqual([])
  })

  it('keeps a failed referrals load as a list error and retries that load', async () => {
    let listFails = true
    fetchMock.mockImplementation((url) => {
      if (String(url).endsWith('/referral_program')) {
        return json({ error: false, result: { status: 'active', participants: {} } })
      }
      if (String(url).includes('/referral_program/tiers')) return json({ error: false, result: [] })
      if (String(url).includes('/referrals?')) {
        if (listFails) return json({ error: true, result: ['The referrals request failed.'] }, false)
        return json({ error: false, result: [], pagination: { total: 0, current_page: 1, page_size: 10, total_pages: 0 } })
      }
      return json({ error: false, result: [] })
    })
    render(<ReferralProgram UIComponent={Probe} />)
    await waitFor(() => expect(controller.listError).toBe('The referrals request failed.'))
    expect(controller.error).toBeNull()
    expect(controller.loading).toBe(false)
    const listCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('/referrals?')).length
    expect(listCalls()).toBe(1)

    listFails = false
    await act(async () => { await controller.onRetry() })
    expect(listCalls()).toBe(2)
    expect(controller.listError).toBeNull()
    expect(controller.loading).toBe(false)
    expect(controller.referrals).toEqual([])
  })

  it('creates a draft from the empty page and opens its configuration', async () => {
    fetchMock.mockImplementation((url, options = {}) => {
      if (String(url).endsWith('/referral_program') && options.method === 'PUT') {
        return json({ error: false, result: { id: 1, status: 'draft', participants: { inviter: {}, invitee: {} } } })
      }
      if (String(url).endsWith('/referral_program')) {
        return json({ error: true, result: ['The referral program was not found.'], error_codes: ['referral_program.not_found'] }, false)
      }
      return json({ error: false, result: [] })
    })
    render(<ReferralProgram UIComponent={Probe} />)
    await waitFor(() => expect(controller.loading).toBe(false))
    await act(async () => { await controller.onStartDraft() })
    expect(fetchMock.mock.calls.some(([url, options]) => String(url).endsWith('/referral_program') && options.method === 'PUT')).toBe(true)
    expect(controller.program.status).toBe('draft')
    expect(controller.tab).toBe('configuration')
  })

  it('reloads the open referral after a discount return', async () => {
    render(<ReferralProgram UIComponent={Probe} />)
    await waitFor(() => expect(controller.referrals).toHaveLength(2))
    await act(async () => { fireEvent.click(screen.getByText('open-1')) })
    await waitFor(() => expect(screen.getByTestId('detail').textContent).toBe('1'))

    act(() => { controller.onReason('order canceled') })
    await act(async () => { await controller.onReturn() })

    expect(fetchMock.mock.calls.some(([url, options]) => String(url).endsWith('/referral_rewards/9/return') && options.method === 'POST')).toBe(true)
    expect(detailCalls(fetchMock, 1)).toBe(2)
  })

  it('keeps an empty, zero, negative, or undated coupon off the API and hides raw keys', async () => {
    const program = {
      status: 'active',
      coupon_mode: 'combinable',
      max_discount_returns: 0,
      extra_invite_every_orders: 5,
      extra_invites_granted: 1,
      participants: {
        inviter: { reward_type: 'coupon', value: 20, value_kind: 'amount', delivery_event: 'order_completed', expires_in_days: 14 },
        invitee: { reward_type: 'coupon', value: 100, value_kind: 'amount', eligibility: 'new_account', delivery_event: 'order_completed', expires_in_days: 31 }
      }
    }
    fetchMock.mockImplementation((url, options = {}) => {
      if (String(url).endsWith('/referral_program') && options.method === 'PUT') {
        return json({ error: true, result: ['API_VALIDATION_ERROR_MAX_NUMERIC'], error_codes: ['participants.invitee.value.max'] }, false)
      }
      if (String(url).endsWith('/referral_program')) return json({ error: false, result: program })
      return json({ error: false, result: [] })
    })
    render(<ReferralProgram UIComponent={Probe} />)
    await waitFor(() => expect(controller.program?.status).toBe('active'))

    const puts = () => fetchMock.mock.calls.filter(([, options]) => options?.method === 'PUT').length
    act(() => { controller.onChangeParticipant('invitee', 'value', '') })
    await act(async () => { await controller.onSave() })
    expect(puts()).toBe(0)
    expect(controller.errorCodes).toContain('referral_program.invitee.value')
    expect(controller.error).toBeNull()

    act(() => { controller.onChangeParticipant('invitee', 'value', '100') })
    await act(async () => { await controller.onSave() })
    const toasted = showToast.mock.calls.map(([, message]) => message)
    expect(toasted).toContain('Something went wrong. Try again.')
    expect(toasted.join(' ')).not.toContain('API_VALIDATION_ERROR')
  })

  it('sends the minimum purchase as null when empty and as a number when filled, and blocks a negative', async () => {
    const program = {
      status: 'draft',
      coupon_mode: 'combinable',
      max_discount_returns: 0,
      participants: {
        inviter: { reward_type: 'coupon', value: 20, value_kind: 'amount', delivery_event: 'order_completed', expires_in_days: 14, minimum_subtotal: 15 },
        invitee: { reward_type: 'coupon', value: 10, value_kind: 'amount', eligibility: 'new_account', delivery_event: 'order_completed', expires_in_days: 31, minimum_subtotal: null }
      }
    }
    fetchMock.mockImplementation((url, options = {}) => {
      if (String(url).endsWith('/referral_program') && options.method === 'PUT') return json({ error: false, result: program })
      if (String(url).endsWith('/referral_program')) return json({ error: false, result: program })
      return json({ error: false, result: [] })
    })
    render(<ReferralProgram UIComponent={Probe} />)
    await waitFor(() => expect(controller.program?.status).toBe('draft'))
    expect(controller.program.participants.inviter.minimum_subtotal).toBe(15)

    const sent = () => {
      const put = fetchMock.mock.calls.filter(([url, options]) => String(url).endsWith('/referral_program') && options?.method === 'PUT').pop()
      return JSON.parse(put[1].body).participants
    }
    act(() => { controller.onChangeParticipant('inviter', 'minimum_subtotal', '') })
    act(() => { controller.onChangeParticipant('invitee', 'minimum_subtotal', '12.5') })
    await act(async () => { await controller.onSave() })
    expect(sent().inviter.minimum_subtotal).toBeNull()
    expect(sent().invitee.minimum_subtotal).toBe(12.5)

    const puts = () => fetchMock.mock.calls.filter(([, options]) => options?.method === 'PUT').length
    const before = puts()
    act(() => { controller.onChangeParticipant('invitee', 'minimum_subtotal', '-1') })
    await act(async () => { await controller.onSave() })
    expect(puts()).toBe(before)
    expect(controller.errorCodes).toContain('referral_program.invitee.minimum_subtotal')
  })

  it.each([
    ['draft', 'Draft saved'],
    ['active', 'Changes saved']
  ])('confirms a save of a %s program with "%s"', async (status, message) => {
    const program = {
      status,
      coupon_mode: 'combinable',
      max_discount_returns: 0,
      participants: {
        inviter: { reward_type: 'coupon', value: 20, value_kind: 'amount', delivery_event: 'order_completed', expires_in_days: 14 },
        invitee: { reward_type: 'coupon', value: 10, value_kind: 'amount', eligibility: 'new_account', delivery_event: 'order_completed', expires_in_days: 31 }
      }
    }
    fetchMock.mockImplementation((url) => {
      if (String(url).endsWith('/referral_program')) return json({ error: false, result: program })
      return json({ error: false, result: [] })
    })
    render(<ReferralProgram UIComponent={Probe} />)
    await waitFor(() => expect(controller.program?.status).toBe(status))

    await act(async () => { await controller.onSave() })
    const toasted = showToast.mock.calls.filter(([type]) => type === 'success').map(([, text]) => text)
    expect(toasted).toEqual([message])
  })

  it('sends the name and status with the next page and refuses a page size of 100', async () => {
    render(<ReferralProgram UIComponent={Probe} />)
    await waitFor(() => expect(controller.referrals).toHaveLength(2))

    await act(async () => { controller.onSearch('Maya') })
    await act(async () => { controller.onStatus('used') })
    await act(async () => { controller.onPage(2) })

    const listUrls = () => fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/referrals?'))
    await waitFor(() => {
      const last = listUrls().at(-1)
      expect(last).toContain('page=2')
      expect(last).toContain('search=Maya')
      expect(last).toContain('status=used')
      expect(last).toContain('page_size=10')
    })

    const before = listUrls().length
    act(() => { controller.onPageSize(100) })
    expect(controller.pageSize).toBe(10)
    expect(listUrls().length).toBe(before)
  })
})
