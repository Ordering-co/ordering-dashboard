import React, { useState, useEffect } from 'react'
import { useLanguage, WebhookList as WebhookListController } from '../../../../../index'
import { AlertDialog, Button, ConfirmDialog, EmptyState, IconButton, Menu, Pagination, SearchField, Skeleton, TextField } from '../../Shared/Product'
import { CirclePlus, Ellipsis } from '../../Shared/Icon'
import { WebhookDelaySelector } from '../WebhookDelaySelector'
import { WebhookListSelector } from '../WebhookListSelector'

import {
  WebhookListContainer,
  Header,
  WebhookListTable,
  TableScroller,
  RowActions,
  SelectorWrapper,
  PagesBottomContainer
} from './styles'

const PAGE_SIZES = [10, 25, 50]

const WebhookListUI = (props) => {
  const {
    webhookListState,
    isAddMode,
    setIsAddMode,
    handleAddNewWebhook,
    handleChangeAddState,
    actionState,
    changesState,
    handleDeleteWebhook,
    hideHeader // the host (a Sheet) already titles the panel
  } = props

  const [, t] = useLanguage()

  const [searchValue, setSearchValue] = useState(null)

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })

  // Change page
  const [currentPage, setCurrentPage] = useState(1)
  const [webhooksPerPage, setWebhooksPerPage] = useState(10)

  // Get current webhooks
  const [currentWebhooks, setCurrentWebhooks] = useState([])
  const [totalItems, setTotalItems] = useState(0)

  // The three-dots button has no text of its own: its name carries the row it belongs to.
  const rowActionsLabel = (name) => t('STORES_ROW_ACTIONS', 'Actions for _name_').replace('_name_', name ?? '')

  const handleChangePage = (page) => {
    setCurrentPage(page)
  }

  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(((currentPage - 1) * webhooksPerPage + 1) / pageSize)
    setCurrentPage(expectedPage)
    setWebhooksPerPage(pageSize)
  }

  const onClickDeleteWebhook = (id) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_WEBHOOK', 'Are you sure to delete this webhook?'),
      handleOnAccept: () => {
        setConfirm({ ...confirm, open: false })
        handleDeleteWebhook(id)
      }
    })
  }

  useEffect(() => {
    if (webhookListState.loading) return
    let webhooks = []
    if (searchValue) {
      webhooks = webhookListState.webhooks.filter(plugin => plugin.name?.toLowerCase().includes(searchValue?.toLowerCase()))
    } else {
      webhooks = [...webhookListState.webhooks]
    }
    const indexOfLastPost = currentPage * webhooksPerPage
    const indexOfFirstPost = indexOfLastPost - webhooksPerPage
    const _currentWebhooks = webhooks.slice(indexOfFirstPost, indexOfLastPost)
    setTotalItems(webhooks.length)
    setCurrentWebhooks(_currentWebhooks)
  }, [webhookListState, currentPage, webhooksPerPage, searchValue])

  useEffect(() => {
    if (!actionState?.error) return
    setAlertState({
      open: true,
      content: actionState?.error
    })
  }, [actionState?.error])

  return (
    <>
      <WebhookListContainer>
        <Header data-embedded={hideHeader ? '' : undefined}>
          {!hideHeader && <h1>{t('TITLE_WEBHOOKS', 'Webhooks')}</h1>}
          <Button variant='secondary' onClick={() => setIsAddMode(true)}>
            {t('ADD_NEW_WEBHOOK', 'Add webhook')}
          </Button>
        </Header>
        <SearchField
          value={searchValue ?? ''}
          onChange={val => setSearchValue(val)}
          label={t('SEARCH', 'Search')}
          placeholder={t('SEARCH', 'Search')}
          clearLabel={t('CLEAR_SEARCH', 'Clear search')}
        />
        <TableScroller role='region' tabIndex={0} aria-label={t('TITLE_WEBHOOKS', 'Webhooks')}>
        <WebhookListTable>
          <thead>
            <tr>
              <th>{t('HOOK', 'Hook')}</th>
              <th>{t('TRIGGER', 'Trigger')}</th>
              <th>{t('TIME', 'Time')}</th>
              <th>{t('ACTIONS', 'Actions')}</th>
            </tr>
          </thead>
          {webhookListState.loading
            ? (
                [...Array(10).keys()].map(i => (
              <tbody key={i}>
                <tr>
                  <td><Skeleton size='70%' /></td>
                  <td><Skeleton size='50%' /></td>
                  <td><Skeleton size='50%' /></td>
                  <td><Skeleton size='20%' /></td>
                </tr>
              </tbody>
                ))
              )
            : (
                currentWebhooks.map(webhook => (
              <tbody key={webhook.id}>
                <tr>
                  <td><div>{webhook.url}</div></td>
                  <td><div>{webhook.hook}</div></td>
                  <td>
                    <div>
                      <SelectorWrapper>
                        <WebhookDelaySelector
                          defaultValue={webhook.delay}
                        />
                      </SelectorWrapper>
                    </div>
                  </td>
                  <td>
                    <div>
                      <RowActions>
                        <Menu
                          icon={Ellipsis}
                          label={rowActionsLabel(webhook.url)}
                          items={[
                            { key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: () => onClickDeleteWebhook(webhook.id) }
                          ]}
                        />
                      </RowActions>
                    </div>
                  </td>
                </tr>
              </tbody>
                ))
              )}
          {isAddMode && (
            <tbody>
              <tr>
                <td>
                  <div>
                    <TextField
                      value={changesState?.url || ''}
                      onChange={url => handleChangeAddState('url', url)}
                      aria-label={t('URL', 'Url')}
                      placeholder={t('URL', 'Url')}
                    />
                  </div>
                </td>
                <td>
                  <SelectorWrapper>
                    <WebhookListSelector
                      defaultValue={changesState?.hook}
                      handleChangeHook={hook => handleChangeAddState('hook', hook)}
                    />
                  </SelectorWrapper>
                </td>
                <td>
                  <div>
                    <SelectorWrapper>
                      <WebhookDelaySelector
                        defaultValue={changesState?.delay}
                        handleChangeDelay={delay => handleChangeAddState('delay', delay)}
                      />
                    </SelectorWrapper>
                  </div>
                </td>
                <td>
                  <IconButton
                    icon={CirclePlus}
                    label={t('ADD_NEW_WEBHOOK', 'Add webhook')}
                    variant='primary'
                    onClick={() => handleAddNewWebhook()}
                  />
                </td>
              </tr>
            </tbody>
          )}
        </WebhookListTable>
        </TableScroller>
        {!webhookListState.loading && searchValue && currentWebhooks.length === 0 && (
          <EmptyState role='status' title={t('NO_RESULTS_FOUND', 'No results found')} />
        )}
        {!webhookListState.loading && (
          <PagesBottomContainer>
            <Button variant='primary' onClick={() => setIsAddMode(true)}>
              {t('ADD_NEW_WEBHOOK ', 'Add new webhook')}
            </Button>
            {currentWebhooks?.length > 0 && (
              <Pagination
                page={currentPage}
                pageSize={webhooksPerPage}
                total={totalItems}
                pageSizeOptions={PAGE_SIZES}
                onPageChange={handleChangePage}
                onPageSizeChange={handleChangePageSize}
                showPageInput
                label={t('PAGINATION', 'Pagination')}
                previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
                nextLabel={t('NEXT_PAGE', 'Next page')}
                pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
                pageLabel={t('PAGE', 'Page')}
                pageOfLabel={(total) => t('PAGE_OF_TOTAL', 'of _total_').replace('_total_', String(total))}
                rangeLabel={(from, to, total) => t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_').replace('_from_', String(from)).replace('_to_', String(to)).replace('_total_', String(total))}
                pageStatusLabel={(current, total) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(total))}
              />
            )}
          </PagesBottomContainer>
        )}
      </WebhookListContainer>
      <AlertDialog
        open={alertState.open}
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
      <ConfirmDialog
        open={confirm.open}
        title={t('WEB_APPNAME', 'Ordering')}
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={confirm.handleOnAccept}
        onCancel={() => setConfirm({ ...confirm, open: false })}
      >
        {confirm.content}
      </ConfirmDialog>
    </>
  )
}

export const WebhookList = (props) => {
  const webhookListProps = {
    ...props,
    UIComponent: WebhookListUI
  }
  return <WebhookListController {...webhookListProps} />
}
