import { useLanguage } from '../../../../../index'

/**
 * The languages a website's texts are written in: the project's enabled ones, the default first (`defaultCode`: what every
 * other language falls back to). `ready` is false while the list is loading: the dashboard's own language stands in as the
 * default until then, so an editor that starts from `defaultCode` waits for it.
 */
export const useSiteLanguages = () => {
  const [languageState] = useLanguage()
  const rows = (languageState?.languageList || []).filter(row => row.enabled || row.default)
  const ready = rows.length > 0 || !languageState?.loading
  const fallback = languageState?.language?.code || 'en'
  const defaultRow = rows.find(row => row.default) || rows[0]
  const defaultCode = defaultRow?.code || fallback
  const languages = rows.length
    ? [defaultRow, ...rows.filter(row => row !== defaultRow)].map(row => ({ code: row.code, name: row.name || row.code, isDefault: row === defaultRow }))
    : [{ code: defaultCode, name: defaultCode, isDefault: true }]
  return { languages, defaultCode, ready }
}
