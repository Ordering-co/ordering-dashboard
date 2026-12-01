import React, { useEffect, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useLanguage, useApi, useSession, useToast, ToastType } from '../../../../../index'
import { Button, EmptyState, InlineNotice, NumberField, Skeleton } from '../../Shared/Product'
import { buildSettingsPath } from '../../../../../utils/settingsRedirects'
import { PLUGIN_KEY } from './constants'
import './custom-order.css'

const GLOBAL_SETTINGS = ['max_weight', 'delivery_fee_multiplier', 'max_distance']

export const CustomOrder = ({ hideHeader } = {}) => {
  const [, t] = useLanguage()
  const [ordering] = useApi()
  const [{ token, user }] = useSession()
  const [, { showToast }] = useToast()
  const history = useHistory()
  const isAdmin = user?.level === 0

  const [pluginState, setPluginState] = useState({ loading: true, installed: false, pluginRoot: null, error: null })
  const [settingsSchema, setSettingsSchema] = useState({})
  const [settingsValues, setSettingsValues] = useState({})
  const [saveState, setSaveState] = useState({ loading: false, error: null })
  const [settingsError, setSettingsError] = useState(false)

  const orderingHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  }

  const pluginHeaders = (root) => {
    const headers = { ...orderingHeaders }
    if (root?.includes('ngrok')) headers['ngrok-skip-browser-warning'] = 'true'
    return headers
  }

  const fetchInstalledPlugin = async () => {
    try {
      setPluginState(prev => ({ ...prev, loading: true, error: null }))

      const installedRes = await fetch(`${ordering.root}/plugins/key/${PLUGIN_KEY}`, { headers: orderingHeaders })
      const installedContent = await installedRes.json()
      const installedPlugin = installedContent.error ? null : installedContent.result

      if (!installedPlugin) {
        setPluginState({ loading: false, installed: false, pluginRoot: null, error: null })
        return null
      }

      return installedPlugin.root
    } catch (err) {
      setPluginState({ loading: false, installed: false, pluginRoot: null, error: err.message })
      return null
    }
  }

  // Resolves `true` when the schema arrived, `false` when the request failed or answered without settings.
  const fetchSettings = async (pluginRoot) => {
    if (!pluginRoot) return false
    try {
      const projectCode = ordering.project
      const res = await fetch(
        `${pluginRoot}/${projectCode}/api/settings`,
        { headers: pluginHeaders(pluginRoot) }
      )
      const content = await res.json()
      if (!content.error && content.result?.settings) {
        const schema = content.result.settings
        setSettingsSchema(schema)

        const values = {}
        Object.keys(schema).forEach(key => {
          if (GLOBAL_SETTINGS.includes(key) && !isAdmin) return
          values[key] = String(schema[key].value ?? '')
        })
        setSettingsValues(values)
        return true
      }
      return false
    } catch (_) {
      return false
    }
  }

  const init = async () => {
    setSettingsError(false)
    const pluginRoot = await fetchInstalledPlugin()
    if (pluginRoot) {
      const loaded = await fetchSettings(pluginRoot)
      setSettingsError(!loaded)
      setPluginState({ loading: false, installed: true, pluginRoot, error: null })
    }
  }

  useEffect(() => {
    init()
  }, [])

  const handleOpenPlugins = () => {
    history.push(buildSettingsPath({
      group: 'developers',
      category: 'developers',
      id: 'plugins'
    }))
  }

  const handleValueChange = (key, value) => {
    setSettingsValues(prev => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (!pluginState.pluginRoot) return
    try {
      setSaveState({ loading: true, error: null })
      const projectCode = ordering.project

      const body = {}
      Object.keys(settingsValues).forEach(key => {
        body[key] = parseFloat(settingsValues[key]) || 0
      })

      const res = await fetch(
        `${pluginState.pluginRoot}/${projectCode}/api/settings`,
        {
          method: 'POST',
          headers: pluginHeaders(pluginState.pluginRoot),
          body: JSON.stringify(body)
        }
      )
      const content = await res.json()
      if (content.error) {
        throw new Error(content.result?.[0] || 'Save failed')
      }
      setSaveState({ loading: false, error: null })
      showToast(ToastType.Success, t('SAVED', 'Saved'))
    } catch (err) {
      setSaveState({ loading: false, error: err.message })
    }
  }

  // every state keeps the section's frame (`odc-co`) so the hub does not jump when it changes
  const frame = (children) => (
    <div className='odc-root odc-co' data-embedded={hideHeader ? '' : undefined}>
      {!hideHeader && <h1 className='odc-co-title'>{t('CUSTOM_ORDER', 'Custom Order')}</h1>}
      {children}
    </div>
  )

  if (pluginState.loading) {
    return (
      <div className='odc-root odc-co' data-embedded={hideHeader ? '' : undefined} aria-busy='true'>
        <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
        {!hideHeader && <Skeleton size='25%' block='var(--od-x-control-height-lg)' />}
        <div className='odc-co-list'>
          {[0, 1].map(i => (
            <div key={i} className='odc-co-skeleton odc-co-field'>
              <Skeleton size='70%' />
              <Skeleton size='100%' block='var(--od-x-control-height)' />
            </div>
          ))}
        </div>
        <Skeleton size='var(--od-x-sk-foot-jump)' block='var(--od-x-control-height)' />
      </div>
    )
  }

  if (pluginState.error) {
    return frame(
      <EmptyState
        tone='error'
        title={pluginState.error}
        action={<Button onClick={init}>{t('RETRY', 'Retry')}</Button>}
      />
    )
  }

  if (!pluginState.installed) {
    return frame(
      <EmptyState
        title={t('SETTINGS_CUSTOM_ORDER_NOT_INSTALLED', 'The custom orders plugin is not installed on this project.')}
        action={<Button variant='primary' onClick={handleOpenPlugins}>{t('SETTINGS_CUSTOM_ORDER_OPEN_PLUGINS', 'Go to plugins')}</Button>}
      />
    )
  }

  if (settingsError) {
    return frame(
      <EmptyState
        tone='error'
        title={t('SETTINGS_CUSTOM_ORDER_LOAD_ERROR', 'The Custom Order settings could not be loaded. Try again.')}
        action={<Button onClick={init}>{t('RETRY', 'Retry')}</Button>}
      />
    )
  }

  const content = frame(
    <>
      <div className='odc-co-list'>
        {Object.keys(settingsSchema).map(key => {
          const setting = settingsSchema[key]
          const isGlobal = GLOBAL_SETTINGS.includes(key)

          if (isGlobal && !isAdmin) return null

          const value = settingsValues[key]
          return (
            <NumberField
              key={key}
              fieldClassName='odc-co-field'
              label={isGlobal
                ? <>{setting.name}<span className='odc-co-badge'>{t('GLOBAL_SETTING', 'Global setting')}</span></>
                : setting.name}
              hint={setting.description}
              min={0}
              step={setting.type === 'float' ? 0.01 : 1}
              value={value === undefined || value === '' || Number.isNaN(Number(value)) ? null : Number(value)}
              onChange={next => handleValueChange(key, next == null ? '' : String(next))}
              placeholder={String(setting.value ?? '')}
            />
          )
        })}
      </div>

      {saveState.error && <InlineNotice tone='danger' role='alert' className='odc-co-notice'>{saveState.error}</InlineNotice>}

      <Button
        variant='primary'
        busy={saveState.loading}
        onClick={handleSave}
      >
        {saveState.loading ? t('SAVING', 'Saving') + '...' : t('SAVE', 'Save')}
      </Button>
    </>
  )

  return saveState.loading ? <div className='odc-co-saving'>{content}</div> : content
}
