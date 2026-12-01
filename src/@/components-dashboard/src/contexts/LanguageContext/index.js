import React, { createContext, useState, useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useApi } from '../ApiContext'
import { useAutoRetry } from '../../utils/useAutoRetry'

/**
 * Create LanguageContext
 * This context will manage the current languages internally and provide an easy interface
 */
export const LanguageContext = createContext()

const initialLanguageState = { loading: true, dictionary: {}, languageList: [] }
const toLanguage = ({ id, code, rtl }) => ({ id, code, rtl })

export const LanguageProvider = ({ children, strategy, settings }) => {
  const [ordering, apiHelper] = useApi()
  const { project, url, version, language: apiLanguage } = ordering
  const appInternalName = settings?.app_internal_name ?? null
  const scope = useMemo(() => ({}), [project, url, version, appInternalName])
  const [snapshot, setSnapshot] = useState(() => ({ scope, state: initialLanguageState }))
  const state = snapshot.scope === scope ? snapshot.state : initialLanguageState
  const updateState = update => {
    setSnapshot(prev => ({ scope, state: update(prev.scope === scope ? prev.state : initialLanguageState) }))
  }
  const activeProject = useRef(null)
  const activeTranslations = useRef(null)

  useLayoutEffect(() => {
    activeProject.current = { scope, selection: 0 }
    return () => { activeProject.current = null }
  }, [scope])

  useLayoutEffect(() => {
    activeTranslations.current = { scope, apiLanguage, sequence: 0 }
    return () => { activeTranslations.current = null }
  }, [scope, apiLanguage])

  const refreshTranslations = async () => {
    const request = activeTranslations.current
    if (!project || !state.language || request?.scope !== scope || request.apiLanguage !== state.language.code) return
    const sequence = ++request.sequence
    const isCurrent = () => activeTranslations.current === request && request.sequence === sequence

    try {
      updateState(prev => ({ ...prev, loading: true, translationsFailed: false }))
      const params = appInternalName ? { version: 'v2' } : {}
      const conditions = appInternalName ? [{ attribute: 'product', value: appInternalName }] : []
      const { content: { error, result } } = await ordering.translations().parameters(params).where(conditions).asDictionary().get()
      if (isCurrent()) updateState(prev => ({ ...prev, loading: false, dictionary: error ? {} : result }))
    } catch (err) {
      // no answer at all (network, timeout, 5xx): useAutoRetry asks again, an API error does not
      if (isCurrent()) updateState(prev => ({ ...prev, loading: false, translationsFailed: true }))
    }
  }

  useAutoRetry({ failed: !!state.translationsFailed && !state.loading, loading: state.loading, retry: refreshTranslations })

  // Account selection is a browser preference. Settings owns the project default.
  const setLanguage = async (language) => {
    const request = activeProject.current
    if (!language || request?.scope !== scope || (language.id === state.language?.id && language.code === state.language?.code)) return
    const sequence = ++request.selection
    const isCurrent = () => activeProject.current === request && request.selection === sequence

    try {
      const { content: { error, result } } = await ordering.languages().where([{ attribute: 'id', value: language.id }]).get()
      if (!isCurrent()) return

      if (!error) {
        if (!result?.[0]) return
        const selected = toLanguage(result[0])
        await strategy.setItem('language', selected, true)
        if (!isCurrent()) return
        apiHelper.setProjectLanguage(selected.code)
        updateState(prev => ({
          ...prev,
          language: selected,
          languageList: prev.languageList.map(row => row.id === selected.id ? { ...row, ...result[0] } : row)
        }))
      }
    } catch (err) {
      if (!isCurrent()) return
      updateState(prev => ({ ...prev, loading: false }))
    }

    location.reload()
  }

  useEffect(() => {
    if (!project) return
    const request = activeProject.current
    const selection = request.selection
    const isCurrent = () => activeProject.current === request && request.selection === selection

    const refreshLanguages = async () => {
      try {
        const { content: { error, result } } = await ordering.languages().get()
        if (!isCurrent()) return
        const languageList = !error && Array.isArray(result) ? result : []
        const stored = languageList.length ? await strategy.getItem('language', true) : null
        if (!isCurrent()) return

        // ID and code must both match before restoring a shared browser preference.
        const match = stored && languageList.find(row => row.enabled && row.id === stored.id && row.code === stored.code)
        const selected = match || languageList.find(row => row.default) || languageList[0]
        const language = selected ? toLanguage(selected) : undefined

        if (language) await strategy.setItem('language', language, true)
        if (!isCurrent()) return
        apiHelper.setProjectLanguage(language?.code)
        updateState(prev => ({ ...prev, loading: false, language, languageList }))
      } catch (err) {
        if (isCurrent()) updateState(prev => ({ ...prev, loading: false }))
      }
    }

    refreshLanguages()
  }, [scope])

  const updateLanguageListState = (updatedLanguage) => {
    if (activeProject.current?.scope !== scope) return
    // The API keeps a single default language: when one becomes the default, the rest stop being it.
    updateState(prev => ({
      ...prev,
      languageList: prev.languageList.map(language => {
        if (language.id === updatedLanguage.id) return { ...language, ...updatedLanguage }
        return updatedLanguage.default === true ? { ...language, default: false } : language
      })
    }))
  }

  useEffect(() => {
    if (state.language?.code === apiLanguage) refreshTranslations()
  }, [scope, state.language?.code, apiLanguage])

  const t = (key, fallback = null) => {
    let originalKey = key
    if (appInternalName !== null) {
      const prefix = `${appInternalName.toUpperCase()}_`
      if (!key?.startsWith?.(prefix)) {
        key = `${prefix}${key}`
      } else {
        originalKey = key.substring(prefix.length)
      }
    }
    const textValue = state?.dictionary?.[key] ?? state?.dictionary?.[originalKey] ?? fallback ?? key

    return textValue
  }

  const functions = {
    setLanguage,
    updateLanguageListState,
    refreshTranslations
  }

  return (
    <LanguageContext.Provider value={[state, t, functions]}>
      {children}
    </LanguageContext.Provider>
  )
}

/**
 * Hook to get and update language state
 */
export const useLanguage = () => {
  const languageManager = useContext(LanguageContext)
  return languageManager || [{}, (key, fallback = null) => fallback || key, async () => {}, async () => {}]
}
