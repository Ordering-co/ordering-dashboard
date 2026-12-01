import baseSettings from './config.json'
import { getLocalProjectPin } from './utils/local-tenant'

const localProjectPin = getLocalProjectPin(baseSettings, import.meta.env.DEV)

const runtimeOverride =
  typeof window !== 'undefined' &&
  window.__CONFIG__ &&
  typeof window.__CONFIG__ === 'object' &&
  !Array.isArray(window.__CONFIG__) &&
  !localProjectPin
    ? window.__CONFIG__
    : {}

/**
 * Merged dashboard config: `config.json` + Worker-injected `window.__CONFIG__` (explicit `api`/`socket`).
 * `ai_api` (the Dashboard assistant's backend) comes only from `config.json`: `window.__CONFIG__` holds
 * project configs and cannot point the assistant elsewhere.
 * `onboarding.convex_site_url` is pinned the same way: the dashboard sends the owner's token there, so runtime
 * config must not be able to redirect it. Empty keeps the website-onboarding arrival off.
 */
const settings = {
  ...baseSettings,
  ...runtimeOverride,
  api: {
    ...(baseSettings.api || {}),
    ...(runtimeOverride.api || {})
  },
  socket: {
    ...(baseSettings.socket || {}),
    ...(runtimeOverride.socket || {})
  },
  ai_api: baseSettings.ai_api || null,
  onboarding: baseSettings.onboarding || null,
  localProjectConfigured: baseSettings.localProjectConfigured === true,
  local_project_pin: localProjectPin
}

export default settings
