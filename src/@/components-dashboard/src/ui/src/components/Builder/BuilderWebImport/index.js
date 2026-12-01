import React, { useEffect, useState } from 'react'

import { BuilderSiteImport as BuilderSiteImportController, useLanguage } from '../../../../../index'
import { addQueryToUrl, removeQueryToUrl } from '../../../utils'
import { getMenuImportApiUrl, getMenuImportUseFixture } from '../../Connect/Importers/menuImportConfig'
import { CircleAlert, FileText } from '../../Shared/Icon'
import { Button, EmptyState } from '../../Shared/Product'
import { Busy } from '../BuilderWebPages/Busy'
import { useSiteLanguages } from '../BuilderWebPages/useSiteLanguages'
import { ImportBanner } from './ImportBanner'
import { ImportReview } from './ImportReview'
import './builder-import.css'

// «Import your current website» on a Full Website. The banner sits above the tabs of the site; the review (`?import=<id>`)
// takes their place while it is open, like the theme editor does. The service is the menu import's (`VITE_MENU_IMPORT_API_URL`):
// without it nothing is drawn. Reading, polling and applying belong to the BuilderSiteImport controller.

/** The import under review, from `?import=`. */
const readImportId = () => {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('import') || null
}

const BuilderWebImportUI = (props) => {
  const { children, importState, retryPoll, starting, startImport, loadImport, applying, applyImport, language, languageReady, needsStore, formatDate, onGoToSettings } = props
  const [, t] = useLanguage()
  const [importId, setImportId] = useState(readImportId)
  const [openError, setOpenError] = useState(null)
  const { record, loading } = importState

  const openReview = (id) => {
    setOpenError(null)
    setImportId(id)
    addQueryToUrl({ import: id })
  }

  const closeReview = () => {
    setImportId(null)
    setOpenError(null)
    removeQueryToUrl(['import'])
  }

  // An address that names another import than the latest is read by its id
  useEffect(() => {
    if (!importId || loading || record?.id === importId) return
    let cancelled = false
    loadImport(importId).then(answer => {
      if (!cancelled && !answer.ok) setOpenError(answer.notFound ? 'not_found' : 'failed')
    })
    return () => { cancelled = true }
  }, [importId, loading, record?.id])

  if (importId) {
    if (record?.id === importId && (record.status === 'ready' || record.status === 'applied')) {
      return <ImportReview serviceUrl={props.serviceUrl} key={record.id} t={t} record={record} language={language} applying={applying} onApply={applyImport} onBack={closeReview} />
    }
    const failed = openError || record?.id === importId
    if (!failed) return <Busy t={t} />
    const running = record?.id === importId && record.status === 'running'
    return (
      <EmptyState
        tone={running ? undefined : 'error'}
        icon={running ? FileText : CircleAlert}
        titleAs='h2'
        title={running
          ? t('BUILDER_IMPORT_STILL_RUNNING', 'We’re still reading your site')
          : openError === 'not_found'
            ? t('BUILDER_IMPORT_NOT_FOUND', 'This import doesn’t exist anymore')
            : t('BUILDER_IMPORT_OPEN_ERROR', 'We couldn’t open this import')}
        description={running ? t('BUILDER_IMPORT_STILL_RUNNING_HELP', 'Go back; the banner tells you when it is ready.') : t('BUILDER_IMPORT_OPEN_ERROR_HELP', 'Go back to the website and start a new import if you need one.')}
        action={<Button variant='primary' onClick={closeReview}>{t('BUILDER_IMPORT_BACK', 'Back to the website')}</Button>}
      />
    )
  }

  return (
    <>
      <ImportBanner
        t={t}
        importState={importState}
        starting={starting}
        formatDate={formatDate}
        needsStore={needsStore}
        languageReady={languageReady}
        onStart={startImport}
        onReview={openReview}
        onGoToSettings={onGoToSettings}
        onRetryPoll={retryPoll}
      />
      {children}
    </>
  )
}

/**
 * Wraps the tabs of a Full Website with the import: its banner, or its review in their place. `formatDate(value, format)` writes the
 * dates, `onApplied` runs when the service wrote the approved items (the site’s settings changed), `onGoToSettings` opens the
 * Website settings tab, where the store of the site is chosen. The store of the import is the site’s own (`business_id`), or the main
 * store of its franchise (`settings.main_store`); a site with neither can’t say which restaurant to look for.
 */
export const BuilderWebImport = ({ product, children, ...props }) => {
  const { defaultCode, ready } = useSiteLanguages()
  const serviceUrl = getMenuImportApiUrl()
  if (!serviceUrl) return children
  const businessId = product.business_id ?? product.settings?.main_store ?? null
  return (
    <BuilderSiteImportController
      {...props}
      serviceUrl={serviceUrl}
      useFixture={getMenuImportUseFixture()}
      siteId={product.id}
      businessId={businessId}
      language={defaultCode}
      languageReady={ready}
      needsStore={businessId == null}
      UIComponent={BuilderWebImportUI}
    >
      {children}
    </BuilderSiteImportController>
  )
}
