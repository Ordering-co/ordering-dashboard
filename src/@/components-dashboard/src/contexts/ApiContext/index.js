import React, { createContext, useContext, useMemo, useState } from 'react'
import { Ordering } from '../../sdk/lib/index'

/**
 * Create ApiContext
 * Context to use Ordering API on the app
 */
export const ApiContext = createContext()

/**
 * Api provider to manage api request
 * @param {props} props
 */
const buildApiSettings = (settings) => ({
  ...settings.api,
  project: settings.project,
  appId: settings.app_id,
  appInternalName: settings.app_internal_name
})

export const ApiProvider = ({ settings, children }) => {
  const { url, version, language: bootstrapLanguage } = settings.api
  const { project } = settings
  const projectScope = useMemo(() => ({}), [url, version, project])
  const [languageOverride, setLanguageOverride] = useState(null)
  const language = !languageOverride?.scope || languageOverride.scope === projectScope
    ? languageOverride?.code ?? bootstrapLanguage
    : bootstrapLanguage

  // Build the client for the current settings in the same render that publishes
  // them, so consumers never see the previous project's client during a switch.
  const ordering = useMemo(() => new Ordering({ ...buildApiSettings(settings), language }), [settings, language])

  const functions = {
    configurations: settings.configurations,
    setLanguage: code => setLanguageOverride({ code }),
    // A language validated against the project catalog expires on a project change.
    setProjectLanguage: code => setLanguageOverride({ code, scope: projectScope })
  }

  return (
    <ApiContext.Provider value={[ordering, functions]}>
      {children}
    </ApiContext.Provider>
  )
}

/**
 * Hook to get api state
 */
export const useApi = () => {
  const apiManager = useContext(ApiContext)
  return apiManager || [{}]
}
