// Levels the API accepts on /users/me but the dashboard never allowed at boot
export const SESSION_CHECK_REJECTED_LEVELS = [6, 7]

// apiv4 `messages.trial_expire` (lang/en and lang/es; other locales fall back to en)
const PROJECT_INACTIVE_MESSAGES = [
  'Your project is not active, please pay your invoice or contact the Ordering.co sales team for assistance.',
  'Su proyecto no está activo, pague su factura o póngase en contacto con el equipo de ventas de Ordering.co para obtener ayuda.'
]

export const getSessionCheckUrl = (root) => `${root}/users/me?params=id,level,enabled`

const isProjectInactiveMessage = (result) => {
  const messages = Array.isArray(result) ? result : [result]
  return messages.some(message => PROJECT_INACTIVE_MESSAGES.includes(message))
}

// api-core adds `inactive_project` to the inactive-project 401; older deploys only send the text
const isProjectInactive = (content) => Boolean(content?.inactive_project) || isProjectInactiveMessage(content?.result)

/**
 * Where to send the owner of an inactive project: the reactivation link of that
 * project in accounts when the 401 names it, otherwise the accounts project list.
 */
export const getBillingRedirectUrl = (billingUrl, content) => {
  if (!billingUrl) return billingUrl
  const base = billingUrl.replace(/\/+$/, '')
  const id = content?.inactive_project?.id
  return Number.isInteger(id) && id > 0 ? `${base}/project/${id}/reactivate` : `${base}/projects`
}

/**
 * Decide what to do with the stored session from the /users/me response.
 * Only a 401 or a rejected level ends the session; a server or network error keeps it.
 * @returns {'keep' | 'logout' | 'billing'}
 */
export const getSessionCheckAction = ({ status, content } = {}) => {
  if (status === 401) {
    return isProjectInactive(content) ? 'billing' : 'logout'
  }
  if (status >= 200 && status < 300) {
    const level = content?.result?.level
    return SESSION_CHECK_REJECTED_LEVELS.includes(level) ? 'logout' : 'keep'
  }
  return 'keep'
}

/**
 * Login of an inactive project's owner without a stored session: api-core answers
 * `billing_autologin` with the project id, so it goes to the same link as
 * getBillingRedirectUrl, carrying the handoff accounts reads from any path (token, userId).
 */
export const getBillingAutologinUrl = (billingUrl, data) => {
  const url = getBillingRedirectUrl(billingUrl, { inactive_project: { id: Number(data?.project_id) } })
  return `${url}?token=${data?.access_token}&projectId=${data?.project_id}&userId=${data?.user_id}`
}
