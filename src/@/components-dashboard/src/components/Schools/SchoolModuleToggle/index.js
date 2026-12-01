import React, { useState } from 'react'
import PropTypes from 'prop-types'
import { useApi } from '../../../contexts/ApiContext'
import { useConfig } from '../../../contexts/ConfigContext'
import { useLanguage } from '../../../contexts/LanguageContext'
import { useSession } from '../../../contexts/SessionContext'
import { ToastType, useToast } from '../../../contexts/ToastContext'
import { DASHBOARD_FEATURE_RULES, isDashboardFeatureEnabled } from '../../../utils/dashboardFeatureAccess'

const ENABLED_VALUE = '1'
const DISABLED_VALUE = '0'

/**
 * Updates the registered config row. Only administrators (level 0) with
 * an existing row can toggle a module.
 */
export const useDashboardModuleToggle = (module) => {
  const [ordering] = useApi()
  const [{ token, user }] = useSession()
  const [{ configs }, { refreshConfigs }] = useConfig()
  const [, { showToast }] = useToast()
  const [, t] = useLanguage()
  const [saving, setSaving] = useState(false)

  const config = configs?.[module.configKey]
  const isEnabled = isDashboardFeatureEnabled({ featureKey: module.key, configs })
  const canToggle = user?.level === 0 && !!config?.id

  const saveValue = async (value) => {
    if (!canToggle || saving) return false
    setSaving(true)
    try {
      const { content: { error, result } } = await ordering
        .setAccessToken(token)
        .configs(config.id)
        .save({ value })
      if (error) {
        const message = Array.isArray(result) ? result[0] : result
        throw new Error(message || t('ERROR_CONFIG_UPDATE', 'Error updating the config'))
      }
      await refreshConfigs()
      return true
    } catch (err) {
      showToast(ToastType.Error, err?.message || t('ERROR', 'Error'))
      return false
    } finally {
      setSaving(false)
    }
  }

  return {
    isEnabled,
    canToggle,
    config,
    saving,
    handleEnable: () => saveValue(ENABLED_VALUE),
    handleDisable: () => saveValue(DISABLED_VALUE)
  }
}

export const SchoolModuleToggle = (props) => {
  const { UIComponent, module = DASHBOARD_FEATURE_RULES.schools } = props
  const toggle = useDashboardModuleToggle(module)
  return UIComponent ? <UIComponent {...props} {...toggle} /> : null
}

SchoolModuleToggle.propTypes = {
  /**
   * UI Component, this must be containt all graphic elements and use parent props
   */
  UIComponent: PropTypes.elementType
}
