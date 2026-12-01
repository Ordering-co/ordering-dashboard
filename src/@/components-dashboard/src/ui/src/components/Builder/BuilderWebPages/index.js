import React, { useState } from 'react'

import { BuilderSitePages as BuilderSitePagesController, ToastType, useLanguage, useToast } from '../../../../../index'
import { CircleAlert, FileText, Plus, Trash2 } from '../../Shared/Icon'
import { Button, ConfirmDialog, EmptyState, IconButton, StatusBadge } from '../../Shared/Product'
import '../BuilderWebSite/builder-site.css'
import '../ThemeSchemaEditor/theme-editor.css'
import { Busy } from './Busy'
import { PageEditor } from './PageEditor'
import { useSiteLanguages } from './useSiteLanguages'
import './builder-pages.css'

// the Pages tab of a Full Website. The list (name, /page/<slug>, state) and, in the same panel, the editor of one
// page (PageEditor); the API's pages are read and written by the BuilderSitePages controller.

/** On the website, switched off, or on but not for every visitor. */
const statusOf = (page, t) => {
  if (page.enabled === false) return { family: 'cancel', label: t('BUILDER_PAGES_STATUS_OFF', 'Off') }
  if (page.public === false) return { family: 'pending', label: t('BUILDER_PAGES_STATUS_NOT_PUBLIC', 'Not public') }
  return { family: 'done', label: t('BUILDER_PAGES_STATUS_PUBLISHED', 'Published') }
}

const BuilderWebPagesUI = (props) => {
  const { product, pagesState, reloadPages, getPage, createPage, updatePage, deletePage } = props
  const [, t] = useLanguage()
  const [, { showToast }] = useToast()
  const { languages, defaultCode, ready } = useSiteLanguages()
  // null: the list; `{ page: null }` a new page; `{ page }` one being edited
  const [editing, setEditing] = useState(null)
  const [opening, setOpening] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const openPage = async (page) => {
    setOpening(page.id)
    const answer = await getPage(page.id)
    setOpening(null)
    if (answer.ok && answer.page) {
      setEditing({ page: answer.page })
      return
    }
    showToast(ToastType.Error, answer.errorCodes.includes('page.not_found')
      ? t('BUILDER_PAGES_ERROR_NOT_FOUND', 'This page doesn’t exist anymore. Go back to the list.')
      : t('BUILDER_PAGES_ERROR_OPEN', 'We couldn’t open the page. Try again.'))
    if (answer.errorCodes.includes('page.not_found')) reloadPages()
  }

  const savePage = async (pageId, body) => {
    const answer = pageId ? await updatePage(pageId, body) : await createPage(body)
    if (answer.ok) showToast(ToastType.Success, pageId ? t('BUILDER_PAGES_SAVED', 'Page saved') : t('BUILDER_PAGES_CREATED', 'Page created'))
    return answer
  }

  const confirmDelete = async () => {
    setDeleting(true)
    const answer = await deletePage(toDelete.id)
    setDeleting(false)
    setToDelete(null)
    if (answer.ok) showToast(ToastType.Success, t('BUILDER_PAGES_DELETED', 'Page deleted'))
    else showToast(ToastType.Error, t('BUILDER_PAGES_ERROR_DELETE', 'We couldn’t delete the page. Try again.'))
  }

  // The saved navigation points to pages by their address: changing one is worth a warning
  const isLinked = (slug) => ['header', 'footer'].some(list => (product?.settings?.navigation?.[list] || []).some(link => link.type === 'page' && link.target === slug))

  // The editor starts from the default language: it waits for the project's languages, so that language never changes under the draft
  if (editing) {
    return ready
      ? <PageEditor t={t} page={editing.page} languages={languages} defaultCode={defaultCode} isLinked={isLinked} onSave={savePage} onBack={() => setEditing(null)} />
      : <Busy t={t} />
  }

  if (pagesState.loading && !pagesState.pages.length) return <Busy t={t} />

  if (pagesState.error) {
    return (
      <EmptyState
        tone='error'
        icon={CircleAlert}
        titleAs='h2'
        title={t('BUILDER_PAGES_LOAD_ERROR', 'We couldn’t load the pages')}
        description={t('BUILDER_LOAD_ERROR_HELP', 'Check your connection and try again.')}
        action={<Button variant='primary' onClick={reloadPages}>{t('BUILDER_RETRY', 'Try again')}</Button>}
      />
    )
  }

  const newPage = () => setEditing({ page: null })

  if (!pagesState.pages.length) {
    return (
      <EmptyState
        icon={FileText}
        titleAs='h2'
        title={t('BUILDER_PAGES_EMPTY_TITLE', 'No pages yet')}
        description={t('BUILDER_PAGES_EMPTY_HELP', 'Pages are built from sections: text, images, a menu call to action, a form. Link them from your navigation.')}
        action={<Button variant='primary' icon={Plus} onClick={newPage}>{t('BUILDER_PAGES_EMPTY_ACTION', 'Create your first page')}</Button>}
      />
    )
  }

  return (
    <div className='odc-bp-page'>
      <div className='odc-bp-head'>
        <div>
          <h2>{t('BUILDER_TAB_PAGES', 'Pages')}</h2>
          <p>{t('BUILDER_PAGES_HELP', 'Each page opens at /page/ followed by its address.')}</p>
        </div>
        <Button variant='primary' icon={Plus} onClick={newPage}>{t('BUILDER_PAGES_NEW', 'New page')}</Button>
      </div>
      <section className='odc-te-card' data-bare='true'>
        <ul className='odc-bp-list' aria-label={t('BUILDER_TAB_PAGES', 'Pages')}>
          {pagesState.pages.map(page => {
            const status = statusOf(page, t)
            return (
              <li key={page.id} className='odc-bp-row'>
                <div className='odc-bp-row-main'>
                  <button type='button' className='odc-bp-row-name' disabled={opening === page.id} onClick={() => openPage(page)}>{page.name || page.slug}</button>
                  <span className='odc-bp-row-meta'>{`/page/${page.slug}`}</span>
                </div>
                <div className='odc-bp-row-end'>
                  <StatusBadge family={status.family} label={status.label} />
                  <IconButton icon={Trash2} label={t('BUILDER_PAGES_DELETE_PAGE', 'Delete _name_').replace('_name_', page.name || page.slug)} onClick={() => setToDelete(page)} />
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <ConfirmDialog
        open={!!toDelete}
        title={t('BUILDER_PAGES_DELETE_TITLE', 'Delete _name_?').replace('_name_', toDelete?.name || toDelete?.slug || '')}
        confirmLabel={t('BUILDER_PAGES_DELETE_CONFIRM', 'Delete page')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        <p>{t('BUILDER_PAGES_DELETE_HELP', 'The page and its texts are removed. Navigation links that point to it need a new target.')}</p>
      </ConfirmDialog>
    </div>
  )
}

/** The own pages of a Full Website: its list, and the editor of each. */
export const BuilderWebPages = (props) => (
  <BuilderSitePagesController {...props} siteId={props.product.id} UIComponent={BuilderWebPagesUI} />
)
