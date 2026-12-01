import React, { useState, useEffect } from 'react'
import { useLanguage, ApiKeysList as ApiKeysListController } from '../../../../../index'
import { AlertDialog, Button as ProductButton, ConfirmDialog, CopyButton, Menu, Skeleton } from '../../Shared/Product'
import { Ellipsis } from '../../Shared/Icon'
import { SECRET_ENDING_MIN_LENGTH } from '../../Shared/Product/SecretField'

import {
  ApiKeysListContainer,
  Header,
  ApiKeysListTable,
  RowActions,
  KeyCell
} from './styles'

// Owner decision 25 B (2026-10-21, , security): a key reads «Ends in …k3Fz» with «Copy» (the whole key) and «Show», by the
// P/SecretField criterion of hidden by default, the last four characters only from 12 characters on. main showed every key
// whole (and named the row menu with it). The whole key is in the page only while its row is shown.
const ELLIPSIS = '…'
const keyEnding = (key) => typeof key === 'string' && key.length >= SECRET_ENDING_MIN_LENGTH ? `${ELLIPSIS}${key.slice(-4)}` : null

const ApiKeysListUI = (props) => {
  const {
    apiKeysList,
    actionState,
    handleDeleteApiKey,
    handleAddApiKey,
    hideHeader // the host (a Sheet) already titles the panel
  } = props

  const [, t] = useLanguage()
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const [shownId, setShownId] = useState(null)
  const [endsBefore, endsAfter] = t('SECRET_ENDS_IN', 'Ends in _ending_').split('_ending_')
  // The row's name, for its buttons: the ending, or its position when the key is too short to show one
  const keyName = (apiKey, index) => {
    const ending = keyEnding(apiKey?.key)
    return ending
      ? t('API_KEY_ENDING', 'API key ending in _ending_').replace('_ending_', () => ending)
      : t('API_KEY_N', 'API key _n_').replace('_n_', () => String(index + 1))
  }

  // The three-dots button has no text of its own: its name carries the row it belongs to.
  const rowActionsLabel = (name) => t('STORES_ROW_ACTIONS', 'Actions for _name_').replace('_name_', name ?? '')

  const onClickDeleteApiKey = (keyId) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_KEY', 'Are you sure to delete this key?'),
      handleOnAccept: () => {
        setConfirm({ ...confirm, open: false })
        handleDeleteApiKey(keyId)
      }
    })
  }

  useEffect(() => {
    if (!actionState?.error) return
    setAlertState({
      open: true,
      content: actionState?.error
    })
  }, [actionState?.error])

  return (
    <>
      <ApiKeysListContainer>
        <Header data-embedded={hideHeader ? '' : undefined}>
          {!hideHeader && <h1>{t('KEYS')}</h1>}
          <ProductButton variant='secondary' onClick={() => handleAddApiKey()}>
            {t('ADD_API_KEY', 'Add API Key')}
          </ProductButton>
        </Header>
        <ApiKeysListTable>
          <thead>
            <tr>
              <th>{t('API_KEY', 'Api Key')}</th>
              <td>{t('ACTIONS', 'Actions')}</td>
            </tr>
          </thead>
          {apiKeysList?.loading
            ? (
                [...Array(10).keys()].map(i => (
              <tbody key={i}>
                <tr>
                  <td><Skeleton size='40%' /></td>
                  <td><Skeleton size='20%' /></td>
                </tr>
              </tbody>
                ))
              )
            : (
                apiKeysList?.keys?.map((apiKey, index) => {
                  const ending = keyEnding(apiKey?.key)
                  const name = keyName(apiKey, index)
                  const shown = shownId === apiKey.id
                  return (
              <tbody key={apiKey.id}>
                <tr>
                  <td>
                    <KeyCell>
                      <span className='odc-api-key-value'>
                        {shown
                          ? <bdi className='odc-figure' dir='ltr'>{apiKey?.key}</bdi>
                          : ending
                            ? <>{endsBefore}<bdi className='odc-figure' dir='ltr'>{ending}</bdi>{endsAfter}</>
                            : <span aria-hidden='true'>••••••••</span>}
                      </span>
                      <span className='odc-api-key-actions'>
                        <ProductButton
                          variant='secondary'
                          aria-label={`${shown ? t('HIDE', 'Hide') : t('SHOW', 'Show')} ${name}`}
                          onClick={() => setShownId(shown ? null : apiKey.id)}
                        >
                          {shown ? t('HIDE', 'Hide') : t('SHOW', 'Show')}
                        </ProductButton>
                        <CopyButton
                          variant='secondary'
                          text={apiKey?.key}
                          label={`${t('COPY_BUTTON', 'Copy')} ${name}`}
                          copyLabel={t('COPY_BUTTON', 'Copy')}
                          copiedLabel={t('COPIED', 'Copied')}
                          failedLabel={t('API_KEY_COPY_FAILED', "We couldn't copy the key. Show it and copy it by hand.")}
                        />
                      </span>
                    </KeyCell>
                  </td>
                  <td>
                    <RowActions>
                      <Menu
                        icon={Ellipsis}
                        label={rowActionsLabel(name)}
                        items={[
                          { key: 'copy', label: t('COPY_BUTTON', 'Copy'), onSelect: () => navigator.clipboard.writeText(apiKey.key) },
                          { key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: () => onClickDeleteApiKey(apiKey.id) }
                        ]}
                      />
                    </RowActions>
                  </td>
                </tr>
              </tbody>
                  )
                })
              )}
        </ApiKeysListTable>
        <ProductButton variant='primary' onClick={() => handleAddApiKey()}>
          {t('ADD_API_KEY', 'Add API Key')}
        </ProductButton>
      </ApiKeysListContainer>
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

export const ApiKeysList = (props) => {
  const apiKeysProps = {
    ...props,
    UIComponent: ApiKeysListUI
  }

  return <ApiKeysListController {...apiKeysProps} />
}
