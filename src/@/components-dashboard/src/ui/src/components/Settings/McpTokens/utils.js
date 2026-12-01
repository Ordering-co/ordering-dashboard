import moment from 'moment'

import { formatRelativeSeconds } from '../../../../../utils/relativeTime'

/** Environment variable the setup guide tells the user to set. */
export const MCP_ENV_VAR = 'ORDERING_MCP_KEY'

/** Name of the server in the client configs. */
export const MCP_SERVER_NAME = 'ordering'

/** Expiration presets for a new key, in days. */
export const MCP_EXPIRATION_PRESETS = [7, 30, 90, 365]

const API_DATE_FORMAT = 'YYYY-MM-DD HH:mm:ss'

/** API dates are UTC `YYYY-MM-DD HH:mm:ss`. */
export const parseMcpDate = (value) => {
  if (!value) return null
  const date = moment.utc(value, [API_DATE_FORMAT, moment.ISO_8601])
  return date.isValid() ? date : null
}

/**
 * `revoked` when `revoked_at` is set, `expired` when `expires_at` is in the
 * past, otherwise `active`.
 */
export const getMcpTokenStatus = (token, now = Date.now()) => {
  if (!token) return null
  if (token.revoked_at) return 'revoked'
  const expiresAt = parseMcpDate(token.expires_at)
  if (expiresAt && expiresAt.valueOf() <= now) return 'expired'
  return 'active'
}

/** An active key that expires within this many days is flagged. */
export const MCP_EXPIRING_SOON_DAYS = 3

export const isMcpTokenExpiringSoon = (token, now = Date.now()) => {
  if (getMcpTokenStatus(token, now) !== 'active') return false
  const expiresAt = parseMcpDate(token.expires_at)
  return !!expiresAt && expiresAt.valueOf() - now <= MCP_EXPIRING_SOON_DAYS * 86400000
}

/**
 * "in 6 days", "3 hours ago", "yesterday"… in the dashboard language, via
 * Intl.RelativeTimeFormat. Days up to two months, then months, then years.
 * (P3): the calculation is the dashboard's one (`formatRelativeSeconds`); these options keep the keys' words.
 */
export const formatMcpRelative = (value, { now = Date.now(), locale = 'en' } = {}) => {
  const date = parseMcpDate(value)
  if (!date) return null
  return formatRelativeSeconds(Math.round((date.valueOf() - now) / 1000), { locale, nowBelow: 60, nowUnit: 'minute', daysUpTo: 60, round: 'signed' })
}

/** Presets that fit under the API max, plus the default when it is not one of them. */
export const getMcpExpirationOptions = ({ defaultDays = 7, maxDays = 365 } = {}) => {
  const options = MCP_EXPIRATION_PRESETS.filter(days => days <= maxDays)
  if (defaultDays && defaultDays <= maxDays && !options.includes(defaultDays)) options.push(defaultDays)
  return options.sort((a, b) => a - b)
}

/** Whole days between 1 and max, or null. */
export const clampMcpExpirationDays = (value, maxDays = 365) => {
  if (!/^\d+$/.test(String(value))) return null
  const days = Number(value)
  if (!Number.isInteger(days) || days < 1 || days > maxDays) return null
  return days
}

export const buildClaudeCodeJson = (url) => JSON.stringify({
  mcpServers: {
    [MCP_SERVER_NAME]: {
      type: 'http',
      url,
      headers: { Authorization: `Bearer \${${MCP_ENV_VAR}}` }
    }
  }
}, null, 2)

// Single quotes keep `${ORDERING_MCP_KEY}` literal: Claude Code expands it
// when it connects, so the key never lands in the shell history or the config.
export const buildClaudeCodeCommand = (url) =>
  `claude mcp add --transport http --scope project ${MCP_SERVER_NAME} \\\n  ${url} \\\n  --header 'Authorization: Bearer \${${MCP_ENV_VAR}}'`

export const buildCodexToml = (url) =>
  `[mcp_servers.${MCP_SERVER_NAME}]\nurl = "${url}"\nbearer_token_env_var = "${MCP_ENV_VAR}"`

export const buildCodexCommand = (url) =>
  `codex mcp add ${MCP_SERVER_NAME} \\\n  --url ${url} \\\n  --bearer-token-env-var ${MCP_ENV_VAR}`

export const buildEnvExport = () => `printf 'MCP key (hidden): '\nread -r -s ${MCP_ENV_VAR}\nprintf '\\n'\nexport ${MCP_ENV_VAR}`
