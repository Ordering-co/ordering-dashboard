/* eslint-disable import/first */
// the success toast of a checkout field change uses the message the UI passes (order type, field, column, state)
// and falls back to «Field saved». The real ToastProvider and controller run; only the session, api and language contexts are
// replaced, so the toast the owner sees is what is asserted.
import React from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'token' }] }))
vi.mock('../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.test' }] }))
vi.mock('../../../contexts/LanguageContext', () => ({ useLanguage: () => [null, (_key, fallback) => fallback] }))

import { ToastProvider, useToast } from '../../../contexts/ToastContext'
import { GuestCheckoutFieldsSetting } from '..'

const json = (body) => Promise.resolve({ json: () => Promise.resolve(body) })

const fieldRow = { id: 1, order_type_id: 2, validation_field_id: 10, required_with_guest: false }

const ToastProbe = () => {
  const [toast] = useToast()
  return <div data-testid='toast'>{toast ? `${toast.type}: ${toast.message}` : ''}</div>
}

const renderController = () => {
  const ui = { current: null }
  const UIComponent = (props) => {
    ui.current = props
    return null
  }
  render(
    <ToastProvider>
      <GuestCheckoutFieldsSetting UIComponent={UIComponent} />
      <ToastProbe />
    </ToastProvider>
  )
  return ui
}

describe('GuestCheckoutFieldsSetting controller', () => {
  let fetchMock

  beforeEach(() => {
    fetchMock = vi.fn((url, options = {}) => {
      if (options.method === 'PUT') return json({ error: false, result: {} })
      return json({ error: false, result: [fieldRow] })
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the message from meta in the success toast and sends only the change to the same endpoint', async () => {
    const ui = renderController()
    await waitFor(() => expect(ui.current.checkoutFieldsState.fields).toHaveLength(1))

    await act(async () => {
      await ui.current.handleChangeCheckoutFieldSetting(10, 2, { required_with_guest: true }, { message: 'Pickup · Email · Required for guests: On' })
    })

    expect(screen.getByTestId('toast')).toHaveTextContent('SUCCESS: Pickup · Email · Required for guests: On')
    const put = fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT')
    expect(put[0]).toBe('https://api.test/validationfields/10/order_types/2')
    expect(JSON.parse(put[1].body)).toEqual({ required_with_guest: true })
    expect(ui.current.checkoutFieldsState.fields[0].required_with_guest).toBe(true)
  })

  it('falls back to Field saved when the UI sends no meta', async () => {
    const ui = renderController()
    await waitFor(() => expect(ui.current.checkoutFieldsState.fields).toHaveLength(1))

    await act(async () => {
      await ui.current.handleChangeCheckoutFieldSetting(10, 2, { required_with_guest: true })
    })

    expect(screen.getByTestId('toast')).toHaveTextContent('SUCCESS: Field saved')
  })
})
