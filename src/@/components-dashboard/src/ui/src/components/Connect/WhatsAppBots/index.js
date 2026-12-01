import React, { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { WhatsAppBotsList as WhatsAppBotsListController, useLanguage } from '../../../../../index'
import { addQueryToUrl, removeQueryToUrl, URL_CHANGE_EVENT } from '../../../utils'
import { useInfoShare } from '../../../contexts/InfoShareContext'
import {
  Avatar,
  Button,
  DataTable,
  EmptyState,
  IconButton,
  PageHeader,
  Pagination,
  RecordCardList,
  Status,
  Switch
} from '../../Shared/Product'
import { useIsPhone } from '../../Shared/Product/useIsPhone'
import { ExternalLink, Menu as MenuIcon, MessageSquare, Plus, RefreshCw, TriangleAlert } from '../../Shared/Icon'
import { useOpenFromQuery } from '../../../hooks/useOneShotQuery'
import { WhatsAppBotPanel } from './WhatsAppBotPanel'
import { WhatsAppBotCreate } from './WhatsAppBotCreate'
import { WhatsAppBotTest } from './WhatsAppBotTest'
import './whatsapp-bots.css'

const SKELETON_ROWS = 3
const PAGE_SIZES = [10, 25, 50]

// «Showing _from_–_to_ of _total_»: the translated text with its figures set in the node Pagination gives
const fill = (template, values) => template.split(/(_[a-z]+_)/).map((part, index) => {
  const name = part.match(/^_([a-z]+)_$/)?.[1]
  return name && values[name] !== undefined ? <React.Fragment key={index}>{values[name]}</React.Fragment> : part
})

// The card is a link to `?id=` (as the delivery services cards are): a middle click works; a plain click goes through `onOpen`.
const hrefFor = (id) => {
  const params = new URLSearchParams(window.location.search)
  params.set('id', id)
  return `${window.location.pathname}?${params}`
}

const botIdFromSearch = (search) => {
  const id = new URLSearchParams(search || '').get('id')
  return id && /^\d+$/.test(id) ? id : null
}

const useBotId = () => {
  const location = useLocation()
  // replaceState updates the address bar without telling react-router.
  // null means "follow the router"; a string, even empty, is the address bar.
  const [queryOverride, setQueryOverride] = useState(null)

  useEffect(() => {
    const update = () => setQueryOverride(window.location.search)
    window.addEventListener(URL_CHANGE_EVENT, update)
    return () => window.removeEventListener(URL_CHANGE_EVENT, update)
  }, [])

  useEffect(() => {
    setQueryOverride(null)
  }, [location.search])

  return botIdFromSearch(queryOverride === null ? location.search : queryOverride)
}

const WhatsAppBotsUI = (props) => {
  const {
    botsState,
    settingsState,
    createState,
    brandsState,
    toggleState = { savingId: null, error: null },
    getBots,
    setBotEnabled,
    saveBotSettings,
    reloadBotSettings,
    loadBrands,
    loadMoreBrands,
    addBrand,
    createBot,
    botId,
    connectionState,
    connectWithMeta,
    reconnectAnother,
    saveManualCredentials,
    savePin,
    downloadPin,
    verifyRegistration,
    runDoctor,
    disconnect,
    reloadConnection,
    translationsState,
    setTranslationLocale,
    updateTranslationDraft,
    saveBotTranslations,
    reloadBotTranslations
  } = props
  const { loading, error, bots, pagination } = botsState
  const [, t] = useLanguage()
  const isPhone = useIsPhone()
  const [{ isCollapse }, { handleMenuCollapse }] = useInfoShare()
  const [createOpen, setCreateOpen] = useState(false)
  const [testPhone, setTestPhone] = useState(null)
  const pendingConnectRef = useRef(null)
  const openBot = bots.find(bot => String(bot.id) === String(botId))

  useEffect(() => {
    const pending = pendingConnectRef.current
    if (!pending || String(botId) !== pending.id || typeof connectWithMeta !== 'function') return
    pendingConnectRef.current = null
    connectWithMeta({ pin: pending.pin })
  }, [botId, connectWithMeta])

  const openCreate = () => {
    removeQueryToUrl(['id'])
    setCreateOpen(true)
  }

  useOpenFromQuery('add', openCreate, { ready: !loading, accept: (value) => value === '1' })

  const isEmpty = !loading && !error && bots.length === 0
  const total = pagination?.total
  const currentPage = Number(pagination?.currentPage ?? 1)
  const showPagination = total > 0 || (total == null && (bots.length > 0 || currentPage > 1))
  const refreshPage = () => getBots(currentPage)
  const botLabel = (id) => t('WHATSAPP_BOT_NAME', 'WhatsApp bot #_id_').replace('_id_', id)

  const openRow = (bot) => {
    setCreateOpen(false)
    addQueryToUrl({ id: bot.id })
  }

  // ---- the cells (the table and the phone cards draw the same ones) ----
  const statusWord = (bot) => (
    <Status
      family={bot.enabled ? 'done' : 'cancel'}
      label={bot.enabled ? t('ENABLED', 'Enabled') : t('DISABLED', 'Disabled')}
    />
  )

  const enabledSwitch = (bot) => (
    <Switch
      label={bot.enabled ? t('DISABLE', 'Disable') : t('ENABLE', 'Enable')}
      checked={Boolean(bot.enabled)}
      disabled={toggleState.savingId === bot.id}
      onCheckedChange={(enabled) => setBotEnabled(bot.id, enabled)}
    />
  )

  const toggleError = (bot) => toggleState.error?.id === bot.id && (
    <p className='odc-wab-toggle-error' role='alert'>
      {t('WHATSAPP_BOT_UPDATE_ERROR', 'The bot could not be updated.')}
    </p>
  )

  const testButton = (bot) => bot.phone && (
    <Button size='sm' icon={ExternalLink} onClick={() => setTestPhone(bot.phone)}>
      {t('WHATSAPP_TEST_AGENT', 'Test WhatsApp Agent')}
    </Button>
  )

  const columns = [
    {
      id: 'bot',
      header: t('WHATSAPP_BOT', 'Bot'),
      rowHeader: true,
      wrap: true,
      locked: true,
      skeleton: { lines: 2, lead: 'business' },
      cell: bot => {
        const title = bot.brand?.name || botLabel(bot.id)
        return (
          <span className='odc-wab-who'>
            <Avatar kind='business' name={bot.brand?.name} src={bot.brand?.logo || undefined} />
            <span className='odc-wab-name'>
              <span className='odc-wab-title'>{title}</span>
              {bot.brand?.name && <span className='odc-wab-sub'>{botLabel(bot.id)}</span>}
            </span>
          </span>
        )
      }
    },
    {
      id: 'phone',
      header: t('WHATSAPP_NUMBER', 'WhatsApp number'),
      skeleton: { lines: 1 },
      cell: bot => bot.phone
        ? <bdi dir='ltr' className='odc-wab-phone odc-figure'>{bot.phone}</bdi>
        : <span className='odc-wab-muted'>{t('WHATSAPP_BOT_NO_PHONE', 'No number yet')}</span>
    },
    {
      id: 'test',
      header: '',
      srHeader: t('ACTIONS', 'Actions'),
      skeleton: { lines: 1 },
      cell: testButton
    },
    {
      id: 'status',
      header: t('STATUS', 'Status'),
      skeleton: { lines: 1, lead: 'dot' },
      cell: bot => (
        <>
          <span className='odc-wab-status'>
            {statusWord(bot)}
            {enabledSwitch(bot)}
          </span>
          {toggleError(bot)}
        </>
      )
    }
  ]

  // phone: the same data as cards (nothing sideways, nothing out of reach)
  const toCard = (bot) => {
    const title = bot.brand?.name || botLabel(bot.id)
    return {
      id: bot.id,
      href: hrefFor(bot.id),
      label: title,
      title: <span className='odc-wab-card-name' dir='auto' title={title}>{title}</span>,
      status: statusWord(bot),
      from: (
        <span className='odc-wab-card-meta'>
          {bot.brand?.name && <span>{botLabel(bot.id)}</span>}
          {bot.phone
            ? <bdi dir='ltr' className='odc-wab-phone odc-figure'>{bot.phone}</bdi>
            : <span>{t('WHATSAPP_BOT_NO_PHONE', 'No number yet')}</span>}
        </span>
      ),
      active: String(bot.id) === String(openBot?.id),
      actions: (
        <div className='odc-wab-card-actions' data-card-actions='' onClick={event => event.stopPropagation()}>
          {enabledSwitch(bot)}
          {testButton(bot)}
          {toggleError(bot)}
        </div>
      ),
      onOpen: () => openRow(bot)
    }
  }

  return (
    <div className='odc-root odc-wab-frame'>
      <PageHeader
        title={t('CONNECT_WHATSAPP_BOTS', 'WhatsApp bots')}
        count={!loading && !error && total > 0 ? total : undefined}
        countLabel={`${t('CONNECT_WHATSAPP_BOTS', 'WhatsApp bots')}: ${total}`}
        description={t('WHATSAPP_BOTS_DESCRIPTION', 'WhatsApp numbers that take orders through the guided webview.')}
        leading={isCollapse && <IconButton icon={MenuIcon} label={t('OPEN_MENU', 'Open menu')} onClick={() => handleMenuCollapse(false)} />}
        actions={(
          <Button icon={RefreshCw} busy={loading} onClick={refreshPage}>
            {t('REFRESH', 'Refresh')}
          </Button>
        )}
        primaryAction={(
          <Button variant='primary' icon={Plus} onClick={openCreate}>
            {t('ADD_WHATSAPP_BOT', 'Add WhatsApp bot')}
          </Button>
        )}
      />

      {error && (
        <EmptyState
          tone='error'
          icon={TriangleAlert}
          title={`${t('WHATSAPP_BOTS_LOAD_ERROR', 'The WhatsApp bots could not be loaded.')} ${error.map(code => t(code, code)).join(', ')}`}
          action={<Button onClick={refreshPage}>{t('RETRY', 'Retry')}</Button>}
        />
      )}

      {isEmpty && (
        <EmptyState
          icon={MessageSquare}
          title={t('WHATSAPP_BOTS_EMPTY', 'There are no WhatsApp bots yet.')}
          action={<Button icon={Plus} onClick={openCreate}>{t('ADD_WHATSAPP_BOT', 'Add WhatsApp bot')}</Button>}
        />
      )}

      {!error && !isEmpty && (isPhone
        ? (
          <div
            className='odc-wab-cards'
            onKeyDown={event => {
              if (event.key !== ' ' || event.altKey || event.ctrlKey || event.metaKey) return
              if (!event.target.matches('a.odc-order-card-link')) return
              event.preventDefault()
              event.target.click()
            }}
          >
            <RecordCardList
              label={t('CONNECT_WHATSAPP_BOTS', 'WhatsApp bots')}
              items={loading ? [] : bots.map(toCard)}
              loading={loading}
              loadingLabel={t('LOADING', 'Loading')}
              skeletonCount={SKELETON_ROWS}
            />
          </div>
          )
        : (
          <DataTable
            label={t('CONNECT_WHATSAPP_BOTS', 'WhatsApp bots')}
            columns={columns}
            rows={bots}
            getRowId={bot => bot.id}
            activeRowId={openBot?.id}
            onOpenRow={openRow}
            openRowOnSpace
            loading={loading}
            loadingLabel={t('LOADING', 'Loading')}
            skeletonRows={SKELETON_ROWS}
          />
          ))}

      {!error && pagination && showPagination && (
        <div className='odc-wab-foot'>
          <Pagination
            page={currentPage}
            pageSize={pagination.pageSize}
            total={total}
            pageCount={pagination.totalPages}
            itemCount={total == null ? bots.length : undefined}
            pageSizeOptions={PAGE_SIZES}
            onPageChange={(page) => getBots(page)}
            onPageSizeChange={(size) => getBots(1, size)}
            showPageInput
            label={t('PAGINATION', 'Pagination')}
            previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
            nextLabel={t('NEXT_PAGE', 'Next page')}
            pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
            pageLabel={t('PAGE', 'Page')}
            pageOfLabel={(pages, figureOf) => fill(t('PAGE_OF_TOTAL', 'of _total_'), { total: figureOf(pages) })}
            rangeLabel={(from, to, count, figureOf) => count == null
              ? bots.length > 0 && fill(t('SHOWING_RANGE_WITHOUT_TOTAL', 'Showing _from_–_to_'), { from: figureOf(from), to: figureOf(to) })
              : fill(t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_'), { from: figureOf(from), to: figureOf(to), total: figureOf(count) })}
            pageStatusLabel={(current, pages) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(pages ?? current))}
          />
        </div>
      )}
      <WhatsAppBotPanel
        open={Boolean(botId)}
        botId={botId}
        title={openBot?.brand?.name || (botId ? botLabel(botId) : '')}
        brandId={openBot?.brandId ?? null}
        brandName={openBot?.brand?.name || ''}
        enabled={typeof openBot?.enabled === 'boolean' ? openBot.enabled : undefined}
        enabledSaving={toggleState.savingId != null && String(toggleState.savingId) === String(botId)}
        onEnabledChange={(value) => openBot && setBotEnabled(openBot.id, value)}
        brandsState={brandsState}
        loadBrands={loadBrands}
        loadMoreBrands={loadMoreBrands}
        settingsState={settingsState}
        saveBotSettings={saveBotSettings}
        reloadBotSettings={reloadBotSettings}
        translationsProps={{
          translationsState,
          setTranslationLocale,
          updateTranslationDraft,
          saveBotTranslations,
          reloadBotTranslations
        }}
        connectionProps={connectionState && {
          connectionState,
          connectWithMeta,
          reconnectAnother,
          saveManualCredentials,
          savePin,
          downloadPin,
          verifyRegistration,
          runDoctor,
          disconnect,
          reloadConnection
        }}
        onClose={() => removeQueryToUrl(['id'])}
      />
      <WhatsAppBotCreate
        open={createOpen}
        brandsState={brandsState}
        createState={createState}
        loadBrands={loadBrands}
        loadMoreBrands={loadMoreBrands}
        addBrand={addBrand}
        createBot={createBot}
        onCreated={(draft, id) => {
          if (draft.authType !== 'business_login' || !(Number(id) > 0)) return
          pendingConnectRef.current = { id: String(id), pin: draft.pin || '' }
          addQueryToUrl({ id: String(id) })
        }}
        onClose={() => setCreateOpen(false)}
      />
      <WhatsAppBotTest
        open={Boolean(testPhone)}
        phone={testPhone}
        onClose={() => setTestPhone(null)}
      />
    </div>
  )
}

export const WhatsAppBots = (props) => {
  const botId = useBotId()
  const whatsAppBotsProps = {
    ...props,
    botId,
    UIComponent: WhatsAppBotsUI
  }
  return <WhatsAppBotsListController {...whatsAppBotsProps} />
}
