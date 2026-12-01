const headers = (token) => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token}`
})

const read = async (response) => {
  const content = await response.json()
  if (!response.ok || content?.error) {
    const result = content?.result
    const message = Array.isArray(result) ? result.join(' ') : result?.message || result || 'The referral request failed.'
    const error = new Error(String(message))
    error.codes = content?.error_codes || content?.result?.error_codes || []
    throw error
  }
  return content
}

const request = async ({ root, token, path, method = 'GET', body }) => {
  const response = await fetch(`${root}${path}`, {
    method,
    headers: headers(token),
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  return read(response)
}

/**
 * GET /referral_program
 * The project's single referral program: status, coupon mode, return cap,
 * extra-invite rule, and the inviter and invitee reward settings.
 */
export const loadReferralProgram = ({ root, token }) => request({ root, token, path: '/referral_program' })

/**
 * PUT /referral_program
 * Saves the draft. Status cannot be set here. extra_invite_every_orders
 * null disables the recurring rule; extra_invites_granted is how many invites
 * each extra block adds. Participants are merged by role.
 */
export const saveReferralProgram = ({ root, token, body }) => request({
  root, token, path: '/referral_program', method: 'PUT', body
})

/**
 * POST /referral_program/activate
 * Marks the stored program active. The body is ignored: coupon mode, the return
 * cap, and both participant rewards are read from the last saved draft.
 * The form saves that draft before calling this. error_codes lists each missing rule.
 */
export const activateReferralProgram = ({ root, token }) => request({
  root, token, path: '/referral_program/activate', method: 'POST', body: {}
})

/**
 * POST /referral_program/deactivate
 * Sets the program back to draft. Checkout then ignores the referral discount
 * line and any private referral coupon. Already delivered wallet credits stay.
 */
export const deactivateReferralProgram = ({ root, token }) => request({
  root, token, path: '/referral_program/deactivate', method: 'POST', body: {}
})

/**
 * GET /referral_program/tiers
 * Paginated invite slots. Each row is one slot: completed_orders_required
 * is the threshold and invites_granted is how many invites that slot adds.
 */
export const loadReferralTiers = ({ root, token }) => request({
  root, token, path: '/referral_program/tiers?page=1&page_size=100'
})

/**
 * PUT /referral_program/tiers
 * Replaces the whole slot table. An empty list clears every slot.
 * position is 1-based and unique; completed_orders_required is 0–1000000;
 * invites_granted is 1–100.
 */
export const saveReferralTiers = ({ root, token, tiers }) => request({
  root, token, path: '/referral_program/tiers', method: 'PUT', body: { tiers }
})

/**
 * GET /referrals
 * Paginated referral relationships for staff, newest first, with the inviter
 * and invitee full name and id, the date, and one status. Does not include rewards.
 * `search` matches inviter or invitee name. `status` is the list status
 * (no_order, pending, used, delivered, returned, expired). page_size above 50
 * is capped here; the API also reads anything above 50 as 50.
 */
export const loadReferrals = ({ root, token, page, pageSize = 10, search = '', status = '' }) => {
  const size = Math.min(50, Math.max(1, Number(pageSize) || 10))
  const params = new URLSearchParams()
  params.set('page', String(page))
  params.set('page_size', String(size))
  const name = String(search || '').trim()
  if (name) params.set('search', name)
  if (status) params.set('status', status)
  return request({ root, token, path: `/referrals?${params.toString()}` })
}

/**
 * GET /referrals/{id}
 * One relationship plus its rewards, used by the detail panel and the return form.
 */
export const loadReferral = ({ root, token, id }) => request({
  root, token, path: `/referrals/${id}`
})

/**
 * POST /referral_rewards/{rewardId}/return
 * Manual return of a referral discount reserved on an order that never completed.
 * reason is required (1–1000 characters) and is stored in the reward history.
 */
export const returnReferralDiscount = ({ root, token, rewardId, reason }) => request({
  root,
  token,
  path: `/referral_rewards/${rewardId}/return`,
  method: 'POST',
  body: { reason }
})
