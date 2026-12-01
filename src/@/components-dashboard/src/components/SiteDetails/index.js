import React, { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { useSession } from '../../contexts/SessionContext'
import { useApi } from '../../contexts/ApiContext'
import { useLanguage } from '../../contexts/LanguageContext'
import { useToast, ToastType } from '../../contexts/ToastContext'
import { applySiteLogoHeaderSync } from '../../utils'
import { isStorefrontWebsite } from '../../utils/storefrontWebsite'

export const SiteDetails = (props) => {
  const {
    site,
    sitesList,
    UIComponent,
    handleSuccessUpdateSites
  } = props

  const [, t] = useLanguage()
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [, { showToast }] = useToast()

  const [siteState, setSiteState] = useState({ site: site || {}, loading: false, error: null })
  const [formState, setFormState] = useState({ loading: false, changes: {}, error: null })
  const [isAddMode, setIsAddMode] = useState(false)
  const [websitesState, setWebsitesState] = useState({ loading: false, loaded: false, sites: [], error: null })
  const websitesRequest = useRef(null)

  /**
   * Clean formState
   */
  const cleanFormState = () => setFormState({ loading: false, changes: {}, error: null })

  /**
   * Update form data
   * @param {EventTarget} e Related HTML event
   */
  const handleChangeInput = (e) => {
    const { name, value } = e.target
    setFormState((prev) => ({
      ...prev,
      changes: {
        ...prev.changes,
        [name]: value
      }
    }))
  }

  /**
   * Update business photo data
   * @param {File} file Image to change business photo
   */
  const handlechangeImage = (file, name) => {
    const reader = new window.FileReader()
    reader.readAsDataURL(file)
    reader.onload = () => {
      setFormState((prev) => ({
        ...prev,
        changes: {
          ...prev.changes,
          [name]: reader.result
        }
      }))
    }
  }

  const handleLoadWebsites = async (options) => {
    if (websitesRequest.current && options?.force !== true) return websitesRequest.current
    const run = async () => {
      setWebsitesState((prev) => ({ ...prev, loading: true, error: null }))
      try {
        const response = await fetch(`${ordering.root}/sites`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          }
        })
        const content = await response.json()
        if (content.error || !Array.isArray(content.result)) {
          websitesRequest.current = null
          setWebsitesState((prev) => ({ ...prev, loading: false, error: content.result || [] }))
          return
        }
        setWebsitesState({
          loading: false,
          loaded: true,
          sites: content.result.filter(isStorefrontWebsite),
          error: null
        })
      } catch (err) {
        websitesRequest.current = null
        setWebsitesState((prev) => ({ ...prev, loading: false, error: [err.message] }))
      }
    }
    websitesRequest.current = run()
    return websitesRequest.current
  }

  /**
   * Function to update site details from API
   */
  const handleUpdateSite = async (_changes, options) => {
    // redesign `options.inlineError` = the caller shows the error inline (no Loading toast, no formState.error)
    const inlineError = options?.inlineError === true
    try {
      const rawChanges = _changes && typeof _changes === 'object' ? _changes : formState.changes
      if (!rawChanges || Object.keys(rawChanges).length === 0) return { error: false, result: null }
      const changesToSend = applySiteLogoHeaderSync(rawChanges, siteState.site)

      if (!inlineError) showToast(ToastType.Info, t('LOADING', 'Loading'))
      setFormState((prev) => ({
        ...prev,
        loading: true
      }))
      const requestOptions = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(changesToSend)
      }
      const response = await fetch(`${ordering.root}/sites/${site.id}`, requestOptions)
      const content = await response.json()

      if (!content.error) {
        setSiteState({
          ...siteState,
          site: content.result
        })
        cleanFormState()
        if (content.result?.code === 'website') {
          window.localStorage.setItem('website_site_details', JSON.stringify(content.result))
        }
        if (handleSuccessUpdateSites) {
          const updatedSites = sitesList.filter(_site => {
            if (_site.id === site.id) {
              Object.assign(_site, content.result)
            }
            return true
          })
          handleSuccessUpdateSites(updatedSites)
        }
        showToast(ToastType.Success, t('SITE_SAVED', 'Site saved'))
      } else {
        setFormState((prev) => ({
          ...prev,
          loading: false,
          error: inlineError ? prev.error : content.result
        }))
      }
      // redesign hand the API answer back to the UI
      return { error: !!content.error, result: content.result }
    } catch (err) {
      setFormState((prev) => ({
        ...prev,
        loading: false,
        error: inlineError ? prev.error : [err.message]
      }))
      return { error: true, result: [err.message] }
    }
  }

  /**
   * Function to delete the site from API
   */
  const handleDeleteSite = async (options) => {
    // redesign see handleUpdateSite
    const inlineError = options?.inlineError === true
    try {
      if (!inlineError) showToast(ToastType.Info, t('LOADING', 'Loading'))
      setFormState({
        ...formState,
        loading: true
      })
      const requestOptions = {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const response = await fetch(`${ordering.root}/sites/${site.id}`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        if (handleSuccessUpdateSites) {
          const updatedSites = sitesList.filter(_site => _site.id !== site.id)
          handleSuccessUpdateSites(updatedSites)
        }
        showToast(ToastType.Success, t('SITE_DELETED', 'Site deleted'))
        props.onClose && props.onClose()
      } else {
        setFormState({
          ...formState,
          loading: false,
          error: inlineError ? formState.error : content.result
        })
      }
      return { error: !!content.error, result: content.result }
    } catch (err) {
      setFormState({
        ...formState,
        loading: false,
        error: inlineError ? formState.error : [err.message]
      })
      return { error: true, result: [err.message] }
    }
  }

  /**
   * Function to add new site from API
   */
  const handleAddSite = async (_changes, options) => {
    // redesign see handleUpdateSite
    const inlineError = options?.inlineError === true
    try {
      const changesToSend = _changes && typeof _changes === 'object' ? { ...formState.changes, ..._changes } : formState.changes
      if (!changesToSend || Object.keys(changesToSend).length === 0) return { error: false, result: null }

      if (!inlineError) showToast(ToastType.Info, t('LOADING', 'Loading'))
      setFormState((prev) => ({
        ...prev,
        loading: true
      }))
      const requestOptions = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(changesToSend)
      }
      const response = await fetch(`${ordering.root}/sites`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        cleanFormState()
        showToast(ToastType.Success, t('SITE_ADDED', 'Site added'))
        if (handleSuccessUpdateSites) {
          handleSuccessUpdateSites([...sitesList, content.result])
        }
        // redesign J5 row 47 (ordering-products P-1, ): a page that gives onSiteAdded keeps the new site open; else it closes
        if (props.onSiteAdded) props.onSiteAdded(content.result)
        else props.onClose && props.onClose()
      } else {
        setFormState((prev) => ({
          ...prev,
          loading: false,
          error: inlineError ? prev.error : content.result
        }))
      }
      return { error: !!content.error, result: content.result }
    } catch (err) {
      setFormState((prev) => ({
        ...prev,
        loading: false,
        error: inlineError ? prev.error : [err.message]
      }))
      return { error: true, result: [err.message] }
    }
  }

  useEffect(() => {
    if (sitesList?.length > 0) {
      const websiteSite = sitesList.find(s => s?.code === 'website')
      if (websiteSite) {
        window.localStorage.setItem('website_site_details', JSON.stringify(websiteSite))
      }
    }
  }, [sitesList])

  useEffect(() => {
    if (site) {
      setIsAddMode(false)
      cleanFormState()
      setSiteState({
        ...siteState,
        site
      })
    } else {
      setIsAddMode(true)
      setSiteState({
        ...siteState,
        site: {}
      })
    }
  }, [site])

  return (
    <>
      {
        UIComponent && (
          <UIComponent
            {...props}
            siteState={siteState}
            formState={formState}
            isAddMode={isAddMode}
            websitesState={websitesState}
            handleLoadWebsites={handleLoadWebsites}
            handleChangeInput={handleChangeInput}
            handlechangeImage={handlechangeImage}
            handleUpdateSite={handleUpdateSite}
            handleDeleteSite={handleDeleteSite}
            handleAddSite={handleAddSite}
            resetChanges={cleanFormState}
          />
        )
      }
    </>
  )
}

SiteDetails.propTypes = {
  /**
   * UI Component, this must be containt all graphic elements and use parent props
   */
  UIComponent: PropTypes.elementType
}
