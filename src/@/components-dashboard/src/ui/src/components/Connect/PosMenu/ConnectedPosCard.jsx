import React, { useEffect, useId, useRef, useState } from 'react'
import { useTheme } from 'styled-components'

import { useLanguage, useUtils } from '../../../../../index'
import {
  INTEGRATION_SETUP_STATES,
  getIntegrationPluginLinkKeys,
  getIntegrationSetupAction,
  getIntegrationSetupStatus,
  isIntegrationPluginAvailable
} from '../../../../../utils/integrationSetupStatus'
import { getPluginInstallState } from '../../../../../utils/pluginInstall'
import { useShowPluginPage } from '../../../hooks/usePluginPage'
import { capitalize } from '../../../utils/capitalize'
import { CircleAlert, Ellipsis, TriangleAlert } from '../../Shared/Icon'
import { AsyncSwitch, Button, ConfirmDialog, Dialog, InlineNotice, Menu, StatusBadge, TextField } from '../../Shared/Product'
import { IntegrationLogs } from '../../Shared'
import { connectKind } from './connectKinds'
import { PluginFrameDialog } from './PluginFrameDialog'
import { cardPluginNotice, disconnectCopy, fillName, isPluginLinkRestricted, linkSetupState, syncCopy } from './posMenuModel'
import './pos-store-panel.css'

// redesign bugs-d row 84: the label of a plugin link is built from its API key, which no catalog can list. The known keys are literal
// t() calls (the key scanner and i18n:generate see them); any other key keeps the dynamic label below.
const KNOWN_LINK_LABELS = {
  general_settings: t => t('PLUGIN_LINK_GENERAL_SETTINGS', 'General settings')
}

/**
 * A POS the store is connected to (redesign G1, decision 3): everything the second panel of main (BusinessIntegration) had, in a card
 * under «Connected POS»: its status, the on/off switch, Sync menu and Sync business (each asks first, H1), Setup, a button per link of
 * the plugin, Logs, ⋯ Disconnect (asks first, C8) and the external id as text. One card per connected POS (C22).
 *
 * `link` is the business's link to the integration (`business.third_party_integrations[n]`); `integration` is the catalog entry the
 * model resolved (or the one nested in the link, or null: the card still paints with what the link has). Every handler is the
 * controller's: `handleConnectBusiness`, `handleDisconnectBusiness` and `handlePushAction`; `handleUpdateBusinessState` is how the
 * controller takes the new link (and tells the list). A call that throws goes to `onRequestError` (PM-15).
 *
 * main #394 and #400, the integration detail of main in this card:
 *  - the state of the link with the date it was reported and its reason (setup_message, or main's help for the state), and a warning
 *    when the plugin is uninstalled, disabled or not done installing;
 *  - one setup action, main's rule (getIntegrationSetupAction): Reconnect (failed), Continue setup (pending) or Setup (connected),
 *    only while the plugin can serve it and has a setup page;
 *  - Sync menu and Sync business only for a connected integration whose plugin is available and has that hook, with a note saying
 *    why when they are off (Push menu of a sales channel is as it was);
 *  - the plugin's own pages, none while the plugin is unavailable and never its reserved links (launch, connection_status, setup);
 *  - every page opens through useShowPluginPage (links.launch gives a one-time URL; no session token in it) in PluginFrameDialog,
 *    which reads the store again when it closes;
 *  - a POS reads «POS location ID».
 *
 * One reason, said once, with the action that fixes it: when the plugin cannot serve the integration (disabled, still installing, install
 * failed) the card says so in ONE notice, in place of the reason under the state and of the note under the actions, and the state reads
 * «Sync paused» instead of «Connected» beside a warning. A disabled plugin is enabled from the card by an administrator
 * (`handleEnablePlugin`, the list's: the same call as Settings › Developers, for the whole project, so it asks first); anyone else is
 * told who can. A plugin that was uninstalled (the integration and its stores stay, with no plugin behind them) reads «Not installed»
 * whatever state the link kept, and an administrator installs it again from the card (`handleInstallPosIntegration`, the Install of
 * the list: for the whole project, so it asks first). The date the state was reported sits with the data, not before a reason it does
 * not date.
 *
 * redesign SC-A: `kind` ('pos' by default, or 'sales_channel', see connectKinds) decides the actions and the external id.
 * A sales channel has Push menu as its one action and an external id the user edits and saves here; a POS is as it always was.
 */
export const ConnectedPosCard = ({
  business,
  link,
  integration,
  formState,
  setFormState,
  handleConnectBusiness,
  handleDisconnectBusiness,
  handlePushAction,
  handleUpdateBusinessState,
  getIntegrations,
  updateBusiness,
  titleRef,
  onRequestError,
  // the list's: enables the plugin of the integration for the project; `enablingPluginId` is the plugin being enabled
  handleEnablePlugin,
  enablingPluginId = null,
  // the list's too: installs the plugin of the integration for the project; `installingPluginRoot` is the plugin being installed
  handleInstallPosIntegration,
  installingPluginRoot = null,
  // main, session user.level === 0, from the panel. Calendly links and setup are for administrators only.
  isAdmin = false,
  kind = 'pos',
  autoSetup = false,
  onAutoSetup
}) => {
  const [, t] = useLanguage()
  const [{ parseDate }] = useUtils()
  const theme = useTheme()
  const titleId = useId()
  const { actions, externalIdEditable } = connectKind(kind)
  // What is open stays set while its dialog fades out
  const [syncDialog, setSyncDialog] = useState({ open: false, action: actions[0] })
  const [syncing, setSyncing] = useState(false)
  // redesign D-8 (owner, 2026-10-19): ⋯ Disconnect opens a confirmation instead of disconnecting at once (main did)
  const [disconnectOpen, setDisconnectOpen] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [frame, setFrame] = useState({ open: false, title: '', url: null })
  const showPluginPage = useShowPluginPage(setFrame)
  const [logsOpen, setLogsOpen] = useState(false)
  const [enableOpen, setEnableOpen] = useState(false)
  const [installOpen, setInstallOpen] = useState(false)
  const installButton = useRef(null)
  // The title of the card: the panel focuses it (titleRef), and the focus returns to it when the notice that opened a dialog is gone
  const ownTitle = useRef(null)
  const setTitle = (node) => {
    ownTitle.current = node
    titleRef?.(node)
  }

  const plugin = integration?.plugin || null
  const integrationId = integration?.id ?? link.third_party_integration_id
  // redesign SC-R1: a channel with no name reads «Sales channel», not «POS»
  const unnamed = kind === 'sales_channel' ? t('SALES_CHANNELS_UNNAMED', 'Sales channel') : 'POS'
  const name = integration?.name ? t(integration.name.toUpperCase(), integration.name) : unnamed
  const externalId = link.external_id || ''
  const busy = !!formState?.loading
  // redesign SC-02: the draft of the editable external id; it starts again when the saved one changes
  const [draft, setDraft] = useState(externalId)
  useEffect(() => { setDraft(externalId) }, [externalId])

  // (main #390/#394, owner decision D1 = C): main's state and words, «Turned off» first; a connected link whose plugin cannot
  // serve it reads «Sync paused» (posMenuModel.linkSetupState)
  const setupState = linkSetupState(link, integration)
  const status = {
    family: setupState.family,
    // literal, so the catalog generator finds the key the model names
    label: setupState.state === 'paused'
      ? t('POS_MENU_STATUS_SYNC_PAUSED', 'Sync paused')
      : setupState.state === 'uninstalled'
        ? t('POS_MENU_STATUS_NOT_INSTALLED', 'Not installed')
        : t(setupState.statusKey, setupState.statusDefault)
  }
  const setupStatus = getIntegrationSetupStatus(link, t)
  const needsSetup = setupStatus.state !== INTEGRATION_SETUP_STATES.CONNECTED
  // Review r1: the state of the plugin is only known from a catalog entry that carries it. Main never paints a link
  // without one; the redesign does (a POS resolved from its link when the catalog failed or has not arrived, PM-15; a setup-call
  // provider connected through the API, PM-18): then nothing warns and nothing is turned off because of the plugin.
  const pluginKnown = !!integration?.plugin
  // The one notice of the card: what keeps the plugin from serving the integration, and who can fix it (posMenuModel.cardPluginNotice)
  const notice = cardPluginNotice({ link, integration, isAdmin })
  // main #399: the reason the API gave for an install that failed
  const installFailure = notice?.issue === 'failed' ? getPluginInstallState(integration)?.message || null : null
  const noticeText = !notice
    ? null
    : notice.issue === 'uninstalled'
      ? notice.askAdmin
        ? t('INTEGRATION_CARD_PLUGIN_UNINSTALLED_ASK_ADMIN', "The _pos_ plugin was uninstalled from this project, so this store isn't syncing. Ask an administrator to install it again.")
        : t('INTEGRATION_CARD_PLUGIN_UNINSTALLED', "The _pos_ plugin was uninstalled from this project, so this store isn't syncing. Install it again to resume.")
      : notice.issue === 'disabled'
        ? needsSetup
          ? notice.askAdmin
            ? t('INTEGRATION_CARD_PLUGIN_DISABLED_SETUP_ASK_ADMIN', 'The _pos_ plugin is disabled. Ask an administrator to enable it to finish the connection.')
            : t('INTEGRATION_CARD_PLUGIN_DISABLED_SETUP', 'The _pos_ plugin is disabled. Enable it to finish the connection.')
          : notice.askAdmin
            ? t('INTEGRATION_CARD_PLUGIN_DISABLED_ASK_ADMIN', "The _pos_ plugin is disabled, so this store isn't syncing. Ask an administrator to enable it.")
            : t('INTEGRATION_CARD_PLUGIN_DISABLED', "The _pos_ plugin is disabled, so this store isn't syncing.")
        : notice.issue === 'failed'
          ? t('INTEGRATION_CARD_PLUGIN_INSTALL_FAILED', 'The _pos_ plugin did not finish installing. Uninstall it from Plugins and install it again, or contact support.')
          : t('INTEGRATION_CARD_PLUGIN_INSTALLING', 'The _pos_ plugin is still finishing its install. It can take a few minutes.')
  const statusDate = link.setup_status_updated_at ? parseDate(link.setup_status_updated_at) : null
  // The reason under the state, only while the notice is not saying it: the plugin's message, or what the state means. A pending
  // setup says in the same sentence why its syncs are off.
  const statusReason = notice
    ? null
    : setupStatus.message || (
      setupStatus.state === INTEGRATION_SETUP_STATES.CONNECTED
        // main: a connected sales channel is not called a POS
        ? kind === 'sales_channel'
          ? t('INTEGRATION_STATUS_SALES_CHANNEL_CONNECTED_HELP', 'The sales channel is connected and syncing with this store.')
          : t('INTEGRATION_STATUS_CONNECTED_HELP', 'The POS is connected and syncing with this store.')
        : setupStatus.state === INTEGRATION_SETUP_STATES.FAILED
          ? t('INTEGRATION_STATUS_FAILED_HELP', 'The connection stopped working. Reconnect to resume orders and menu sync.')
          : t('INTEGRATION_CARD_PENDING_HELP', 'The connection was started but not finished. Finish the setup to start syncing.')
    )
  // main #394: a sync runs the plugin's hook; it needs the integration connected, its plugin available and, when its hooks are loaded,
  // a hook for that action
  // a notice says the plugin cannot serve the integration, also when no plugin comes with the row (uninstalled, or installed and not
  // linked to it yet)
  const pluginAvailable = notice ? false : pluginKnown ? isIntegrationPluginAvailable(integration) : true
  const pluginSupports = (hook) => !Array.isArray(plugin?.hooks) || plugin.hooks.some(item => item?.hook === hook)
  // main: Push menu follows the same rules as the POS syncs (not while the connection is pending or the plugin is off)
  const syncOff = (action) => needsSetup || !pluginAvailable || !pluginSupports(action)
  const unsupported = actions.filter(action => !needsSetup && pluginAvailable && !pluginSupports(action))
  // Why a sync is off, only when nothing above has said it: the notice names the plugin, and the reason of a pending or failed setup
  // says it unless it is the plugin's own message
  const syncNote = notice
    ? null
    : needsSetup
      ? setupStatus.message
        ? kind === 'sales_channel'
          ? t('SYNC_DISABLED_UNTIL_SALES_CHANNEL_CONNECTED', 'Available once the sales channel is connected.')
          : t('SYNC_DISABLED_UNTIL_CONNECTED', 'Available once the POS is connected.')
        : null
      : unsupported.length > 0
        ? unsupported.map(action => `${t(syncCopy(action).buttonKey, syncCopy(action).buttonDefault)}: ${t('SYNC_NOT_SUPPORTED', 'This integration does not support it.')}`).join(' ')
        : null

  // The store with this link changed, as BusinessIntegration:81-89 builds it
  const withLink = (changes) => ({
    ...business,
    third_party_integrations: (business?.third_party_integrations || []).map(item => (
      item?.third_party_integration_id === link.third_party_integration_id ? { ...item, ...changes } : item
    ))
  })

  // The switch sends the SAVED external id (link.external_id), never the draft of the field: main sent the draft (BusinessIntegration:74-91)
  const toggle = async (next) => {
    try {
      await handleConnectBusiness(
        integrationId,
        { external_id: externalId, enabled: next },
        () => handleUpdateBusinessState?.(withLink({ external_id: externalId, enabled: next })),
        t('INTEGRATION_UPDATED', 'Integration updated successfully')
      )
    } catch (error) {
      onRequestError?.(error)
    }
  }

  // redesign SC-02: the external id of a sales channel is edited here, in the card (it lived in a second panel on main);
  // same call and arguments as BusinessIntegration:74-91
  const saveExternalId = async (event) => {
    event.preventDefault()
    try {
      await handleConnectBusiness(
        integrationId,
        { external_id: draft, enabled: link.enabled },
        () => handleUpdateBusinessState?.(withLink({ external_id: draft, enabled: link.enabled })),
        t('INTEGRATION_UPDATED', 'Integration updated successfully')
      )
    } catch (error) {
      onRequestError?.(error)
    }
  }

  const disconnect = async () => {
    setDisconnecting(true)
    try {
      await handleDisconnectBusiness(integrationId, () => {
        getIntegrations?.()
        updateBusiness?.()
      })
    } catch (error) {
      onRequestError?.(error)
    } finally {
      setDisconnecting(false)
      setDisconnectOpen(false)
    }
  }

  const runSync = async (action) => {
    const copy = syncCopy(action)
    setSyncing(true)
    setFormState({ ...formState, loading: true })
    try {
      await handlePushAction(integrationId, action, t(copy.doneKey, copy.doneDefault))
    } finally {
      // redesign PM-12: main put back the formState it had read before the sync; this one only clears the flag
      setFormState(previous => ({ ...previous, loading: false }))
      setSyncing(false)
      setSyncDialog(previous => ({ ...previous, open: false }))
    }
  }

  // main #394: one setup action for the list, the panel and this card; main #400: it opens through links.launch when the plugin has it
  const setupAction = getIntegrationSetupAction(link, integration, t)
  const openPage = (page) => showPluginPage(plugin, page, { businessId: business?.id ?? null }).catch(onRequestError)
  // The plugin page reports its result to the API, not to this page: the store and its integrations are read again
  const reloadStore = () => {
    updateBusiness?.()
    getIntegrations?.()
  }

  // redesign PM-14: each link opens its own route (main opened general_settings for all of them); main #394: none while the
  // plugin is unavailable, never the setup page nor the reserved keys
  const linkKeys = getIntegrationPluginLinkKeys(integration)
  // main, for someone who is not an administrator a Calendly link (and a Calendly setup) is a disabled «Contact admin»
  // (sales channels are exempt, the model decides)
  const access = { isAdmin, kind }
  const linkRestricted = (key) => isPluginLinkRestricted(plugin, plugin?.links?.[key], access)
  const setupRestricted = !!setupAction && isPluginLinkRestricted(plugin, setupAction.path, access)

  // main #399: a logo that does not load shows the default logo, once; then nothing (PM-07)
  const logoFailed = (event) => {
    const image = event.currentTarget
    const fallback = theme?.images?.dummies?.businessLogo
    if (fallback && !image.dataset.fallback) {
      image.dataset.fallback = 'true'
      image.src = fallback
      return
    }
    image.hidden = true
  }

  const enabling = enablingPluginId != null && enablingPluginId === (plugin?.id ?? integration?.plugin_id)
  const enablePlugin = async () => {
    try {
      await handleEnablePlugin?.(integration)
    } catch (error) {
      onRequestError?.(error)
    } finally {
      setEnableOpen(false)
    }
  }

  const installing = !!installingPluginRoot && installingPluginRoot === integration?.plugin_root
  // As the Install of the list: the confirmation closes and the button says «Installing...» (the API can take a while to answer and
  // the plugin to finish). The plugin installed, the store is read again (the API rewrites the reason of its link) and the focus goes
  // to the title of the card unless the user moved it elsewhere: the button it was on is gone with the notice.
  const installPlugin = async () => {
    setInstallOpen(false)
    try {
      const result = await handleInstallPosIntegration?.(integration)
      if (!result?.installed) return
      updateBusiness?.()
      const active = document.activeElement
      if (!active || active === document.body || active === installButton.current) ownTitle.current?.focus()
    } catch (error) {
      onRequestError?.(error)
    }
  }

  // One primary action (brand: one clear primary): what fixes the card first (Enable plugin, or Reconnect / Continue setup), else the
  // first action of the kind
  const fixSetup = setupAction?.kind === 'fix'
  // `autoSetup`: the store was linked to this POS a moment ago (the list's Connect, Install, Enable plugin or Check again). The link
  // is born pending, so its setup page opens by itself, once, for whoever «Continue setup» is for; closed without finishing, the
  // card keeps «Setup pending» and that button
  const autoSetupTaken = useRef(false)
  useEffect(() => {
    if (!autoSetup || autoSetupTaken.current) return
    autoSetupTaken.current = true
    onAutoSetup?.()
    if (fixSetup && !setupRestricted && setupStatus.state === INTEGRATION_SETUP_STATES.PENDING) openPage('setup')
  }, [autoSetup])
  const primary = notice?.action ? 'notice' : fixSetup ? 'setup' : 'sync'
  const setupButton = setupAction && (setupRestricted
    ? (
      <Button disabled aria-label={`${t('CONTACT_ADMIN', 'Contact admin')} · ${setupAction.label}`}>{t('CONTACT_ADMIN', 'Contact admin')}</Button>
      )
    : <Button variant={primary === 'setup' ? 'primary' : 'secondary'} disabled={busy} onClick={() => openPage('setup')}>{setupAction.label}</Button>)

  const copy = syncCopy(syncDialog.action)
  const leaveCopy = disconnectCopy()

  return (
    <article className='psp-card' aria-labelledby={titleId}>
      <header className='psp-card-head'>
        {/* redesign PM-07: a logo that does not load leaves no broken icon; main #399: the default logo first */}
        {integration?.logo && <img className='psp-logo' src={integration.logo} alt='' onError={logoFailed} />}
        <h4 id={titleId} ref={setTitle} tabIndex={-1} className='psp-card-name'>{name}</h4>
        <StatusBadge family={status.family} label={status.label} />
        <AsyncSwitch
          className='psp-card-switch'
          checked={link.enabled !== false}
          disabled={busy}
          // redesign PM-R1: no fixed «On» beside a switch that can be off; the badge says the state
          label={fillName(t('POS_MENU_INTEGRATION_SWITCH', 'Turn _pos_ on or off'), { pos: name })}
          failureText={t('STORES_CHANGE_FAILED', "We couldn't save the change.")}
          onToggle={toggle}
        />
      </header>

      {/* The one reason of the card: the notice of its plugin, or else what the state means. The notice only explains: what fixes it
          (Enable plugin, Install plugin) leads the actions below, where Reconnect and Continue setup are, not a filled button on the tinted notice */}
      {notice
        ? (
          <InlineNotice
            className='psp-card-notice'
            tone={notice.tone}
            icon={notice.tone === 'info' ? undefined : notice.tone === 'danger' ? CircleAlert : TriangleAlert}
            live={false}
          >
            <span dir='auto'>{fillName(noticeText, { pos: name })}</span>
            {installFailure && <span className='psp-card-notice-detail' dir='auto'>{installFailure}</span>}
          </InlineNotice>
          )
        : <p className='psp-card-status' dir='auto'>{statusReason}</p>}

      <div className='psp-card-actions'>
        {/* What fixes the card leads (Enable plugin, Install plugin, Reconnect, Continue setup); else the first action of the kind is the primary one (C8):
            Sync menu for a POS, Push menu for a sales channel */}
        {notice?.action === 'enable_plugin' && (
          <Button
            variant='primary'
            busy={enabling}
            disabled={busy}
            aria-label={enabling ? undefined : `${t('INTEGRATION_ENABLE_PLUGIN', 'Enable plugin')} · ${name}`}
            onClick={() => setEnableOpen(true)}
          >
            {t('INTEGRATION_ENABLE_PLUGIN', 'Enable plugin')}
          </Button>
        )}
        {notice?.action === 'install_plugin' && (
          <Button
            ref={installButton}
            variant='primary'
            busy={installing}
            disabled={busy}
            aria-label={installing ? undefined : `${t('INTEGRATION_INSTALL_PLUGIN', 'Install plugin')} · ${name}`}
            onClick={() => setInstallOpen(true)}
          >
            {installing ? t('INSTALLING', 'Installing...') : t('INTEGRATION_INSTALL_PLUGIN', 'Install plugin')}
          </Button>
        )}
        {fixSetup && setupButton}
        {actions.map((action, index) => {
          const actionCopy = syncCopy(action)
          return (
            <Button
              key={action}
              variant={index === 0 && primary === 'sync' ? 'primary' : 'secondary'}
              disabled={busy || syncOff(action)}
              onClick={() => setSyncDialog({ open: true, action })}
            >
              {t(actionCopy.buttonKey, actionCopy.buttonDefault)}
            </Button>
          )
        })}
        {/* main, Calendly setup is «Contact admin», disabled, for anyone but an administrator */}
        {!fixSetup && setupButton}
        {linkKeys.map(key => (linkRestricted(key)
          ? (
            <Button key={key} disabled>{t('CONTACT_ADMIN', 'Contact admin')}</Button>
            )
          : (
            <Button key={key} disabled={busy} onClick={() => openPage(key)}>
              {Object.hasOwn(KNOWN_LINK_LABELS, key) ? KNOWN_LINK_LABELS[key](t) : t(key.replace(/ /g, '_'), capitalize(key.replace(/_/g, ' ')))}
            </Button>
            )
        ))}
        {/* Always, as BusinessIntegration:205-212 (the logs filter by the store and, when there is one, the plugin) */}
        <Button disabled={busy} onClick={() => setLogsOpen(true)}>{t('LOGS', 'Logs')}</Button>
        <Menu
          label={fillName(t('POS_MENU_MORE_FOR', 'More for _pos_'), { pos: name })}
          icon={Ellipsis}
          triggerProps={{ disabled: busy }}
          items={[{
            key: 'disconnect',
            label: t('DISCONNECT', 'Disconnect'),
            tone: 'danger',
            disabled: busy,
            onSelect: () => setDisconnectOpen(true)
          }]}
        />
      </div>

      {/* main #394: why Sync menu and Sync business are off; main: and Push menu. Only what nothing above has said */}
      {syncNote && <p className='psp-card-status'>{syncNote}</p>}

      {externalIdEditable && (
        <form className='psp-card-form' onSubmit={saveExternalId}>
          <TextField
            fieldClassName='psp-card-form-field'
            label={t('EXTERNAL_ID', 'External ID')}
            value={draft}
            onChange={setDraft}
            autoComplete='off'
          />
          {/* main: Save only once the external id changed */}
          <Button type='submit' disabled={busy || draft === externalId}>{t('SAVE', 'Save')}</Button>
        </form>
      )}
      {/* The data of the link: the external id as text (a sales channel edits it above) and when its state was reported: main #394
          showed that date before the reason, which it does not date */}
      {(!externalIdEditable || statusDate) && (
        <dl className='psp-card-data'>
          {!externalIdEditable && (
            <div>
              {/* main #394: a POS names it as its location */}
              <dt>{kind === 'pos' ? t('POS_LOCATION_ID', 'POS location ID') : t('EXTERNAL_ID', 'External ID')}</dt>
              <dd><bdi>{externalId || '—'}</bdi></dd>
            </div>
          )}
          {statusDate && (
            <div>
              <dt>{t('INTEGRATION_STATUS_UPDATED', 'Status updated')}</dt>
              <dd className='psp-card-status-date'>{statusDate}</dd>
            </div>
          )}
        </dl>
      )}

      <ConfirmDialog
        open={syncDialog.open}
        tone='primary'
        title={fillName(t(copy.titleKey, copy.titleDefault), { store: business?.name, pos: name })}
        confirmLabel={fillName(t(copy.confirmKey, copy.confirmDefault), { store: business?.name, pos: name })}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        busy={syncing}
        onConfirm={() => runSync(syncDialog.action)}
        onCancel={() => setSyncDialog(previous => ({ ...previous, open: false }))}
      >
        <span className='psp-confirm-line'>{fillName(t(copy.bodyKey, copy.bodyDefault), { store: business?.name, pos: name })}</span>
        {/* main #394: what each sync brings from the POS */}
        {syncDialog.action === 'sync_business' && <span className='psp-confirm-line'>{t('SYNC_BUSINESS_HINT', 'Name, address, schedule and settings from the POS.')}</span>}
        {syncDialog.action === 'sync_menu' && <span className='psp-confirm-line'>{t('SYNC_MENU_HINT', 'Products, options and prices from the POS.')}</span>}
      </ConfirmDialog>

      <ConfirmDialog
        open={disconnectOpen}
        tone='danger'
        title={fillName(t(leaveCopy.titleKey, leaveCopy.titleDefault), { store: business?.name, pos: name })}
        confirmLabel={fillName(t(leaveCopy.confirmKey, leaveCopy.confirmDefault), { store: business?.name, pos: name })}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        busy={disconnecting}
        onConfirm={disconnect}
        onCancel={() => setDisconnectOpen(false)}
      >
        {fillName(t(leaveCopy.bodyKey, leaveCopy.bodyDefault), { store: business?.name, pos: name })}
      </ConfirmDialog>

      <ConfirmDialog
        open={enableOpen}
        tone='primary'
        title={fillName(t('INTEGRATION_ENABLE_PLUGIN_TITLE', 'Enable the _pos_ plugin for the whole project?'), { pos: name })}
        confirmLabel={fillName(t('INTEGRATION_ENABLE_PLUGIN_CONFIRM', 'Enable _pos_ plugin'), { pos: name })}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        busy={enabling}
        // once the plugin is enabled its button (the opener) is gone with the notice: the focus goes to the title of the card
        returnFocus={ownTitle}
        onConfirm={enablePlugin}
        onCancel={() => setEnableOpen(false)}
      >
        {fillName(t('INTEGRATION_ENABLE_PLUGIN_BODY', 'Every store connected to _pos_ can sync again.'), { pos: name })}
      </ConfirmDialog>

      <ConfirmDialog
        open={installOpen}
        tone='primary'
        title={fillName(t('POS_MENU_INSTALL_TITLE', 'Install _pos_ for the whole project?'), { pos: name })}
        confirmLabel={fillName(t('POS_MENU_INSTALL_CONFIRM', 'Install _pos_'), { pos: name })}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={installPlugin}
        onCancel={() => setInstallOpen(false)}
      >
        {/* the API keeps the links; since api-core#3589 it marks them to reconnect, so «keep their connection» would promise too much */}
        {fillName(t('INTEGRATION_REINSTALL_PLUGIN_BODY', 'The stores linked to _pos_ stay linked. Some may need to reconnect before they sync again.'), { pos: name })}
      </ConfirmDialog>

      <PluginFrameDialog
        frame={frame}
        businessId={business?.id}
        onClose={() => setFrame(previous => ({ ...previous, open: false }))}
        onReload={reloadStore}
      />

      <Dialog
        open={logsOpen}
        onOpenChange={setLogsOpen}
        size='lg'
        title={t('LOGS', 'Logs')}
        closeLabel={t('CLOSE', 'Close')}
      >
        <IntegrationLogs model='Business' modelId={business?.id} pluginId={integration?.plugin_id} fitContent />
      </Dialog>
    </article>
  )
}
