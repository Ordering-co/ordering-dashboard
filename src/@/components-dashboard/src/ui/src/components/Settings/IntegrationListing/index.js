import React, { useState, useEffect, useRef } from 'react'
import HubspotForm from 'react-hubspot-form'
import { useLocation, useHistory } from 'react-router-dom'
import { useLanguage, useSession } from '../../../../../index'
import { MCP_ALLOWED_LEVELS } from '../../../../../components/McpTokens'
import { Button, Dialog, IconButton, Sheet, Skeleton, Tabs } from '../../Shared/Product'
import { LockKeyhole, Menu as MenuIcon, Monitor, Plug, Workflow } from '../../Shared/Icon'
import { useInfoShare } from '../../../contexts/InfoShareContext'
import { PluginList } from '../PluginList'
import { WebhookList } from '../WebhookList'
import { ApiKeysList } from '../ApiKeysList'
import { McpTokens } from '../McpTokens'
import { DoordashConnect } from '../DoordashConnect'
import { useTheme } from 'styled-components'
import { LalaMoveConnect } from '../LalaMoveConnect'
import { Deliverect } from '../Deliverect'
import { ItsaCheckmate } from '../ItsaCheckmate'
import { useWindowSize } from '../../../hooks/useWindowSize'
import { buildSettingsPath } from '../../../../../utils/settingsRedirects'
import { PickerExpress } from '../PickerExpress'
import { PaymentGateway } from './PaymentGateway'
import { IntegrationCard } from './IntegrationCard'
import { Analytics } from './Analytics'
import './integration-listing.css'

export const IntegrationListing = (props) => {
  const {
    avoidExpand
  } = props

  const [, t] = useLanguage()
  const [{ user }] = useSession()
  const { pathname, search } = useLocation()
  const query = new URLSearchParams(search)
  const theme = useTheme()
  const { width } = useWindowSize()
  const history = useHistory()
  const [{ isCollapse }, { handleMenuCollapse }] = useInfoShare()
  const [showOption, setShowOption] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [selectedTab, setSelectedTab] = useState(2)
  const cardRefs = useRef({})

  const deliveryPlatformList = [
    { key: 'doordash', title: t('CONNECT_WITH_DOORDASH', 'Connect with Doordash'), icon: <img src={theme.images.general.doordash} />, description: t('CONNECT_DOORDASH_DESCRIPTION', 'Send orders directly to your driver in Doordash and keep customers happy with their deliveries.') },
    { key: 'lalamove', title: t('CONNECT_WITH_LALAMOVE', 'Connect with Lalamove'), icon: <img src={theme.images.general.lalamove} />, description: t('CONNECT_LALAMOVE_DESCRIPTION', 'Send orders directly to your drivers in LalaMove and keep customers happy with their deliveries.') },
    { key: 'picker_express', title: t('CONNECT_WITH_PICKER_EXPRESS', 'Connect with Picker Express'), icon: <img src={theme.images.general.pickerExpress} />, description: t('CONNECT_PICKER_EXPRESS_DESCRIPTION', 'Picker express connect you with +200 hundred thousand driver from +10 delivery companies from your city.') }
  ]

  const orderingDevelopers = [
    { key: 'plugins', title: t('PLUGINS', 'Plugins'), icon: <Plug />, description: t('PLUGIN_DESCRIPTION', 'This functionality serves to extend the Ordering API functionalities to anything you want without any restriction.') },
    { key: 'webhooks', title: t('WEBHOOKS', 'Webhooks'), icon: <Monitor />, description: t('WEBHOOK_DESCRIPTION', 'Unlike business webhooks, global webhooks listen to the events of the entire project.') },
    { key: 'apiKeys', title: t('KEYS', 'Api Keys'), icon: <LockKeyhole />, description: t('APIKEYS_DESCRIPTION', 'These keys serve to obtain a direct connection to the API without the need for authentication.') },
    MCP_ALLOWED_LEVELS.includes(user?.level) && { key: 'mcpTokens', title: t('MCP_TITLE', 'MCP (Claude Code & Codex)'), icon: <Workflow />, description: t('MCP_TILE_DESCRIPTION', 'Connect Claude Code or Codex to this project with your own MCP key.') }
  ].filter(Boolean)

  const tabList = [
    { key: 2, name: t('ORDERING_DEVELOPERS', 'Ordering developers'), enabled: true },
    { key: 3, name: t('DELIVERY_PLATFORM', 'Delivery Platform'), enabled: false },
    { key: 4, name: t('POS_INTEGRATIONS', 'POS Integrations'), enabled: false },
    { key: 5, name: t('PAYMENT_GETWAYS', 'Payment Gateways'), enabled: false },
    { key: 6, name: t('ANALYTICS', 'Analytics'), enabled: false }
  ]

  const tabListLength = tabList.filter(tab => tab.enabled).length

  const settingId = query.get('id')

  const onBasicSettingsRedirect = ({ id }, isInitialRender) => {
    if (avoidExpand) {
      const next = buildSettingsPath({
        group: query.get('group') || 'developers',
        category: 'developers',
        id: id || undefined,
        q: query.get('q') || undefined
      })
      if (`${pathname}${search}` !== next) {
        history.replace(next)
      }
      return
    }
    const params = id ? `?category=developers&id=${id}` : '?category=developers'
    if (!id) {
      history.replace(`${pathname}${params}`)
      return
    }
    if (id && !isInitialRender) {
      history.replace(`${pathname}${params}`)
    }
  }

  const handleOpenSetting = (id) => {
    onBasicSettingsRedirect({ id })
    setShowOption(id)
  }

  const handleCloseSettings = () => {
    onBasicSettingsRedirect({ id: null })
    setShowOption(null)
  }

  useEffect(() => {
    setShowOption(settingId || null)
  }, [settingId])

  const FormLoading = () => {
    return (
      <div className='odc-int-form-loading'>
        <Skeleton size='40%' />
        {[...Array(4).keys()].map(key => (
          <React.Fragment key={key}>
            <Skeleton size='40%' />
            <Skeleton block='var(--od-x-control-height)' />
          </React.Fragment>
        ))}
      </div>
    )
  }

  const renderSettingItem = (item, key) => (
    <IntegrationCard
      key={key}
      stack={avoidExpand}
      compact={avoidExpand}
      icon={item?.icon}
      title={item?.title}
      description={item?.description}
      buttonRef={node => { cardRefs.current[item.key] = node }}
      onOpen={() => handleOpenSetting(item.key)}
    />
  )

  // a panel is a Product Sheet: the focus enters it when it opens and, closing it (Escape or the close button), goes back to its card.
  const renderPanel = (key, title, content) => (
    <Sheet
      open={showOption === key}
      scrimDismissible={key !== 'plugins' && key !== 'webhooks'}
      title={title}
      closeLabel={t('CLOSE', 'Close')}
      className='odc-int-sheet'
      returnFocus={() => cardRefs.current[key]}
      onOpenChange={next => { if (!next) handleCloseSettings() }}
    >
      <div className='odc-int-panel'>{content}</div>
    </Sheet>
  )

  const closeForm = () => {
    setIsSubmitted(false)
    setShowForm(false)
  }

  return (
    <>
      <div className='odc-root odc-int' data-embedded={avoidExpand ? '' : undefined}>
        {!avoidExpand && (
          <div className='odc-int-head'>
            {isCollapse && (
              <IconButton
                icon={MenuIcon}
                label={t('MENU', 'Menu')}
                onClick={() => handleMenuCollapse(false)}
              />
            )}
            <h1>{t('DEVELOPERS', 'Developers')}</h1>
          </div>
        )}
        {width > 768 && tabListLength > 1 && (
          <div className='odc-int-tabs'>
            <Tabs
              label={t('DEVELOPERS', 'Developers')}
              value={selectedTab}
              onValueChange={setSelectedTab}
              items={tabList.filter(tab => tab.enabled).map(tab => ({ value: tab.key, label: tab.name }))}
            />
          </div>
        )}
        <div className='odc-int-groups'>
          <section className='odc-int-section' style={{ order: selectedTab === 2 ? 1 : selectedTab }}>
            {!avoidExpand && (
              <h2>{t('ORDERING_DEVELOPERS', 'Ordering developers')}</h2>
            )}
            <ul className='odc-int-list' data-stack={avoidExpand ? '' : undefined}>
              {orderingDevelopers.map((item, i) => renderSettingItem(item, i))}
            </ul>
          </section>
          {tabListLength > 1 && (
            <>
              <section className='odc-int-section' style={{ order: selectedTab === 3 ? 1 : selectedTab }}>
                <h2>{t('DELIVERY_PLATFORM', 'Delivery Platform')}</h2>
                <div className='odc-int-partner'>
                  <Button
                    variant='primary'
                    onClick={() => setShowForm(true)}
                  >
                    {t('LOOKING_FOR_SPECIFIC_PARTNER', 'Looking for a specific partner?')}
                  </Button>
                </div>
                <ul className='odc-int-list' data-stack={avoidExpand ? '' : undefined}>
                  {deliveryPlatformList.map((item, i) => renderSettingItem(item, i))}
                </ul>
              </section>
              <section className='odc-int-section' style={{ order: selectedTab === 4 ? 1 : selectedTab }}>
                <h2>{t('POS_INTEGRATIONS', 'POS Integrations')}</h2>
                <ul className='odc-int-list' data-stack={avoidExpand ? '' : undefined}>
                  {renderSettingItem({
                    key: 'deliverect',
                    title: t('DELIVERECT', 'Deliverect'),
                    icon: <img src={theme.images.general.deliverect} />,
                    description: t('SYNC_DEC_FIRST', 'The easiest way to manage all your online orders.')
                  }, 'deliverect')}
                  {renderSettingItem({
                    key: 'itsacheckmate',
                    title: t('ITSACHECKMATE', 'ItsaCheckmate'),
                    icon: <img src={theme.images.general.ItsaCheckmateLogo} />,
                    description: t('ITSACHECKMATE_SUB_HEADER', 'Take control of all your Ordering Platform Menus in one place!')
                  }, 'itsacheckmate')}
                </ul>
              </section>
              <div style={{ order: selectedTab === 5 ? 1 : selectedTab }}>
                <PaymentGateway
                  showOption={showOption}
                  setShowOption={setShowOption}
                  handleCloseSettings={handleCloseSettings}
                  handleOpenBasicSetting={handleOpenSetting}
                />
              </div>
              <div style={{ order: selectedTab === 6 ? 1 : selectedTab }}>
                <Analytics
                  showOption={showOption}
                  setShowOption={setShowOption}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {renderPanel('plugins', t('PLUGINS', 'Plugins'), <PluginList hideHeader />)}

      {renderPanel('webhooks', t('WEBHOOKS', 'Webhooks'), <WebhookList hideHeader />)}

      {renderPanel('apiKeys', t('KEYS', 'Api Keys'), <ApiKeysList hideHeader />)}

      {renderPanel('mcpTokens', t('MCP_TITLE', 'MCP (Claude Code & Codex)'), <McpTokens hideHeader />)}

      {showOption === 'doordash' && <DoordashConnect onClose={() => handleCloseSettings()} />}

      {showOption === 'lalamove' && <LalaMoveConnect onClose={() => handleCloseSettings()} />}

      {showOption === 'picker_express' && <PickerExpress onClose={() => handleCloseSettings()} />}

      {showOption === 'deliverect' && <Deliverect onClose={() => handleCloseSettings()} />}

      {showOption === 'itsacheckmate' && <ItsaCheckmate onClose={() => handleCloseSettings()} />}

      {showForm && (
        <Dialog
          open={showForm}
          size='lg'
          title={t('LOOKING_FOR_SPECIFIC_PARTNER', 'Looking for a specific partner?')}
          closeLabel={t('CLOSE', 'Close')}
          onOpenChange={next => { if (!next) closeForm() }}
          footer={isSubmitted && (
            <Button variant='primary' onClick={closeForm}>
              {t('CLOSE', 'Close')}
            </Button>
          )}
        >
          <div className='odc-int-form'>
            <HubspotForm
              region='na1'
              portalId='6130635'
              formId='cb51d3cb-f9ed-4162-9479-d4cf164c391d'
              onFormSubmitted={() => setIsSubmitted(true)}
              loading={<FormLoading />}
            />
          </div>
        </Dialog>
      )}
    </>
  )
}
