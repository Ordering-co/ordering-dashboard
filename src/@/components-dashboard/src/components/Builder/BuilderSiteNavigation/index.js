import React, { useEffect, useRef, useState } from 'react'

import { useApi } from '../../../contexts/ApiContext'
import { useSession } from '../../../contexts/SessionContext'
import { getBuilderPageFailure, getBuilderThemeSchema, listBuilderSitePages, updateBuilderProduct } from '../builderApi'

/**
 * The navigation of a Full Website: `settings.navigation` of the product, `{ header, footer }`, saved with the
 * same `PUT products/{id}` as its other settings (the product's `name` goes along). `saveNavigation(navigation)` sends it, and
 * `saveNavigation(null)` takes the default back; both answer `{ ok, errorCodes, errors }` (`settings.invalid` comes with
 * `errors: [{ path: 'site.navigation', code }]`) and, saved, hand the product to `onProductChange`.
 * What its links can point to: the site's own pages (`pagesState`, as in BuilderSitePages) and the sections of its home page
 * (`schemaState.schema`, the theme schema: `pages.landing.sections`).
 */
export const BuilderSiteNavigation = (props) => {
  const { UIComponent, product, onProductChange, onPageFailure } = props
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [saving, setSaving] = useState(false)
  const [pagesState, setPagesState] = useState({ loading: true, error: false, pages: [] })
  const [schemaState, setSchemaState] = useState({ loading: true, error: false, schema: null })
  const request = useRef(0)
  const siteId = product?.id

  const loadTargets = async () => {
    const id = ++request.current
    setPagesState(prev => ({ ...prev, loading: true, error: false }))
    setSchemaState(prev => ({ ...prev, loading: true, error: false }))
    const [pages, schema] = await Promise.all([
      listBuilderSitePages(ordering, token, siteId),
      getBuilderThemeSchema(ordering, token, siteId)
    ])
    if (id !== request.current) return
    const failure = getBuilderPageFailure(pages) || getBuilderPageFailure(schema)
    if (failure) onPageFailure && onPageFailure(failure)
    setPagesState({ loading: false, error: !!pages.error, pages: !pages.error && Array.isArray(pages.result) ? pages.result : [] })
    setSchemaState({ loading: false, error: !!schema.error, schema: schema.error ? null : schema.result?.schema ?? null })
  }

  useEffect(() => {
    if (!token || !siteId) return
    loadTargets()
  }, [token, siteId])

  const saveNavigation = async (navigation) => {
    setSaving(true)
    const response = await updateBuilderProduct(ordering, token, siteId, { name: product?.name, settings: { navigation } })
    setSaving(false)
    if (response.error) {
      const failure = getBuilderPageFailure(response)
      if (failure) onPageFailure && onPageFailure(failure)
      return { ok: false, errorCodes: response.errorCodes || [], errors: Array.isArray(response.errors) ? response.errors : [] }
    }
    const { apps, ...updated } = response.result || {}
    onProductChange && onProductChange(updated)
    return { ok: true, errorCodes: [], errors: [] }
  }

  return UIComponent
    ? (
      <UIComponent
        {...props}
        pagesState={pagesState}
        schemaState={schemaState}
        reloadTargets={loadTargets}
        saving={saving}
        saveNavigation={saveNavigation}
      />
      )
    : null
}
