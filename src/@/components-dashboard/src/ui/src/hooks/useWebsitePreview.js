import { useLanguage } from '../../../contexts/LanguageContext'
import { ToastType, useToast } from '../../../contexts/ToastContext'
import { useBuilderSites } from '../contexts/BuilderSitesContext'
import { getStorePreviewLink, storePreviewHttpsLabel } from './useStorePreview'

export const useWebsitePreview = () => {
  const { previewPrivacy, previewLoading = false } = useBuilderSites()
  const [, t] = useLanguage()
  const [, { showToast }] = useToast()

  // Resolve store privacy ahead of time so a click can open the final URL in the same user gesture.
  const getLink = url => previewLoading ? { url: null } : getStorePreviewLink(url, previewPrivacy)
  const getUrl = url => getLink(url).url
  const getUnavailableReason = url => getLink(url).requiresHttps ? storePreviewHttpsLabel(t) : null
  const open = url => {
    const { url: target, requiresHttps } = getLink(url)
    if (target) window.open(target, '_blank', 'noopener,noreferrer')
    else if (requiresHttps) showToast?.(ToastType.Error, storePreviewHttpsLabel(t))
  }
  return { getUrl, getUnavailableReason, open, loading: previewLoading }
}
