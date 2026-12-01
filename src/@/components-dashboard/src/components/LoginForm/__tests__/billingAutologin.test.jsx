/* eslint-disable import/first */
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'

const auth = vi.fn()
const sdk = { language: 'en', project: 'chasha', setLanguage: vi.fn(), users: () => ({ auth }), setAccessToken: () => sdk }
let probe

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }))
vi.mock('../../../contexts/SessionContext', () => ({ useSession: () => [{}, { login: vi.fn(), logout: vi.fn() }] }))
vi.mock('../../../contexts/ApiContext', () => ({ useApi: () => [sdk, {}] }))
vi.mock('../../../contexts/EventContext', () => ({ useEvent: () => [{ emit: vi.fn() }] }))
vi.mock('../../../contexts/LanguageContext', () => ({ useLanguage: () => [{}, (_key, fallback) => fallback] }))
vi.mock('../../../contexts/ConfigContext', () => ({ useConfig: () => [{ configs: { email_password_login_enabled: { value: '1' } } }] }))

import { LoginForm } from '..'

const trialExpire = 'Your project is not active, please pay your invoice or contact the Ordering.co sales team for assistance.'
const billingAutologin = (projectId) => ({
  status: 401,
  content: { error: true, result: trialExpire, action: { type: 'billing_autologin', data: { access_token: 'tok', project_id: projectId, user_id: 77, referer_url: 'https://x.test' } } }
})
const Probe = props => { probe = props; return null }
const login = async (response) => {
  auth.mockResolvedValue(response)
  render(<LoginForm UIComponent={Probe} allowedLevels={[0]} billingUrl='https://accounts.ordering.co' />)
  await act(async () => { await probe.handleButtonLoginClick({ email: 'owner@test.dev', password: 'secret-pass' }) })
}

describe('login without a stored session of an inactive project owner (billing_autologin)', () => {
  let open
  beforeEach(() => {
    open = vi.fn(() => ({ focus: vi.fn() }))
    vi.stubGlobal('open', open)
    vi.stubGlobal('location', { hostname: 'dashboard.ordering.co' })
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('opens the reactivation link of the project in accounts with the handoff', async () => {
    await login(billingAutologin(42))
    expect(open).toHaveBeenCalledWith('https://accounts.ordering.co/project/42/reactivate?token=tok&projectId=42&userId=77', '_blank')
  })

  it('opens the accounts project list when the action has no project id', async () => {
    await login(billingAutologin(undefined))
    expect(open).toHaveBeenCalledWith('https://accounts.ordering.co/projects?token=tok&projectId=undefined&userId=77', '_blank')
  })
})
