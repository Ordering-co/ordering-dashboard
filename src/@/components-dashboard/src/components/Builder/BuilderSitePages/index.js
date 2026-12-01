import React, { useEffect, useRef, useState } from 'react'

import { useApi } from '../../../contexts/ApiContext'
import { useSession } from '../../../contexts/SessionContext'
import {
  createBuilderSitePage,
  deleteBuilderSitePage,
  getBuilderPageFailure,
  getBuilderSitePage,
  listBuilderSitePages,
  updateBuilderSitePage
} from '../builderApi'

/**
 * The own pages of a Full Website (`/sites/{siteId}/pages`): the list (`pagesState`: `loading`, `error`, `pages`,
 * the API's order) and the writes. `getPage(id)` reads one with all its sections and translations; `createPage(page)`,
 * `updatePage(id, changes)` (only the fields changed) and `deletePage(id)` answer `{ ok, errorCodes, page }` and keep the list
 * in step. `errorCodes` are the API's (`page.invalid`, `slug.unique`, `sections.invalid`, `translations.invalid`,
 * `page.not_found`, `site.not_found`); a failure that takes the whole Builder page down goes to `onPageFailure`.
 */
export const BuilderSitePages = (props) => {
  const { UIComponent, siteId, onPageFailure } = props
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [pagesState, setPagesState] = useState({ loading: true, error: false, pages: [] })
  const request = useRef(0)

  const settle = (response) => {
    const failure = getBuilderPageFailure(response)
    if (failure) onPageFailure && onPageFailure(failure)
    return { ok: !response.error, errorCodes: response.errorCodes || [], page: response.error ? null : response.result ?? null }
  }

  const loadPages = async () => {
    const id = ++request.current
    setPagesState(prev => ({ ...prev, loading: true, error: false }))
    const response = await listBuilderSitePages(ordering, token, siteId)
    if (id !== request.current) return
    if (response.error) {
      settle(response)
      setPagesState({ loading: false, error: true, pages: [] })
      return
    }
    setPagesState({ loading: false, error: false, pages: Array.isArray(response.result) ? response.result : [] })
  }

  useEffect(() => {
    if (!token || !siteId) return
    loadPages()
  }, [token, siteId])

  const getPage = async (pageId) => settle(await getBuilderSitePage(ordering, token, siteId, pageId))

  const createPage = async (page) => {
    const answer = settle(await createBuilderSitePage(ordering, token, siteId, page))
    if (answer.ok && answer.page) setPagesState(prev => ({ ...prev, pages: [...prev.pages, answer.page] }))
    return answer
  }

  const updatePage = async (pageId, changes) => {
    const answer = settle(await updateBuilderSitePage(ordering, token, siteId, pageId, changes))
    if (answer.ok && answer.page) setPagesState(prev => ({ ...prev, pages: prev.pages.map(item => item.id === pageId ? answer.page : item) }))
    return answer
  }

  const deletePage = async (pageId) => {
    const answer = settle(await deleteBuilderSitePage(ordering, token, siteId, pageId))
    if (answer.ok) setPagesState(prev => ({ ...prev, pages: prev.pages.filter(item => item.id !== pageId) }))
    return answer
  }

  return UIComponent
    ? (
      <UIComponent
        {...props}
        pagesState={pagesState}
        reloadPages={loadPages}
        getPage={getPage}
        createPage={createPage}
        updatePage={updatePage}
        deletePage={deletePage}
      />
      )
    : null
}
