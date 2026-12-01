import { describe, expect, it } from 'vitest'
import { getBillingAutologinUrl, getBillingRedirectUrl, getSessionCheckAction, getSessionCheckUrl } from '../sessionCheck'

const trialExpireEn = 'Your project is not active, please pay your invoice or contact the Ordering.co sales team for assistance.'
const trialExpireEs = 'Su proyecto no está activo, pague su factura o póngase en contacto con el equipo de ventas de Ordering.co para obtener ayuda.'

describe('getSessionCheckUrl', () => {
  it('asks only for the fields the session check needs', () => {
    expect(getSessionCheckUrl('https://api.test/v400/en/demo')).toBe('https://api.test/v400/en/demo/users/me?params=id,level,enabled')
  })
})

describe('getSessionCheckAction', () => {
  it.each([0, 2, 5, 8, 9])('keeps the session for a valid user of level %d', (level) => {
    expect(getSessionCheckAction({ status: 200, content: { error: false, result: { id: 1, level } } })).toBe('keep')
  })

  it.each([6, 7])('logs out a user of level %d', (level) => {
    expect(getSessionCheckAction({ status: 200, content: { error: false, result: { id: 1, level } } })).toBe('logout')
  })

  it('logs out when the token is rejected', () => {
    expect(getSessionCheckAction({ status: 401, content: { error: true, result: ['You do not have permission'] } })).toBe('logout')
  })

  it('logs out on another 401 whose inactive_project is null', () => {
    expect(getSessionCheckAction({ status: 401, content: { error: true, result: ['You do not have permission'], inactive_project: null } })).toBe('logout')
  })

  it('logs out on a 401 without a readable body', () => {
    expect(getSessionCheckAction({ status: 401, content: null })).toBe('logout')
  })

  it.each([[trialExpireEn], [trialExpireEs], [[trialExpireEn]]])('sends to billing when the project is not active (%j)', (result) => {
    expect(getSessionCheckAction({ status: 401, content: { error: true, result } })).toBe('billing')
  })

  it('sends to billing when the 401 names an inactive project, whatever its text', () => {
    const content = { error: true, result: 'Projet inactif', inactive_project: { reason: 'canceled', id: 42, name: 'Chasha', logo: null } }
    expect(getSessionCheckAction({ status: 401, content })).toBe('billing')
  })

  it.each([429, 500, 503])('keeps the session on a %d server error', (status) => {
    expect(getSessionCheckAction({ status, content: { error: true, result: 'Service unavailable' } })).toBe('keep')
  })

  it('keeps the session when there is no response', () => {
    expect(getSessionCheckAction()).toBe('keep')
  })
})

describe('getBillingRedirectUrl', () => {
  const inactive = (id) => ({ error: true, result: trialExpireEn, inactive_project: { reason: 'trial_expired', id, name: 'Chasha', logo: null } })

  it.each([
    ['https://accounts.ordering.co', 'https://accounts.ordering.co/project/42/reactivate'],
    ['https://accounts.ordering.co/', 'https://accounts.ordering.co/project/42/reactivate'],
    ['https://accounts.ordering.co//', 'https://accounts.ordering.co/project/42/reactivate']
  ])('sends %s to the reactivation link of the project', (billingUrl, expected) => {
    expect(getBillingRedirectUrl(billingUrl, inactive(42))).toBe(expected)
  })

  it.each([undefined, null, 0, -3, 1.5, '42', NaN])('sends to the project list when the id is %j', (id) => {
    expect(getBillingRedirectUrl('https://accounts.ordering.co/', inactive(id))).toBe('https://accounts.ordering.co/projects')
  })

  it('sends to the project list for the 401 of an older api-core without inactive_project', () => {
    expect(getBillingRedirectUrl('https://accounts.ordering.co', { error: true, result: trialExpireEn })).toBe('https://accounts.ordering.co/projects')
  })

  it('sends to the project list when there is no body', () => {
    expect(getBillingRedirectUrl('https://accounts.ordering.co', undefined)).toBe('https://accounts.ordering.co/projects')
  })

  it('keeps an empty billing_url as is', () => {
    expect(getBillingRedirectUrl(undefined, inactive(42))).toBeUndefined()
  })
})

describe('getBillingAutologinUrl', () => {
  const data = (projectId) => ({ access_token: 'tok', project_id: projectId, user_id: 77, referer_url: 'https://x.test' })

  it.each([42, '42'])('sends the billing_autologin of project %j to its reactivation link with the handoff', (projectId) => {
    expect(getBillingAutologinUrl('https://accounts.ordering.co/', data(projectId)))
      .toBe(`https://accounts.ordering.co/project/42/reactivate?token=tok&projectId=${projectId}&userId=77`)
  })

  it.each([undefined, null, 0, 'abc'])('sends to the project list with the handoff when the project id is %j', (projectId) => {
    expect(getBillingAutologinUrl('https://accounts.ordering.co', data(projectId)))
      .toBe(`https://accounts.ordering.co/projects?token=tok&projectId=${projectId}&userId=77`)
  })
})
