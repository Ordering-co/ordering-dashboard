import React from 'react'
import { Link } from 'react-router-dom'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useDashboardModuleToggle } from '~components/components/Schools/SchoolModuleToggle'
import { DASHBOARD_MODULES } from '~components/utils/dashboardFeatureAccess'
import { ModuleToggleActions } from '../../Schools/SchoolModuleToggle'
import { DASHBOARD_MODULE_ICONS } from '../../Shared/Icon'
import { CatalogCard, Status } from '../../Shared/Product'
import './settings-modules.css'

const ModuleCard = ({ module, t }) => {
  const toggle = useDashboardModuleToggle(module)
  const { config, isEnabled, canToggle } = toggle
  const title = module.title(t)
  const Icon = DASHBOARD_MODULE_ICONS[module.icon]
  const statusLabel = isEnabled ? t('ENABLED', 'Enabled') : t('DISABLED', 'Disabled')

  return (
    <CatalogCard
      layout='inline'
      titleAs='h3'
      title={title}
      media={<Icon className='odc-icon' aria-hidden='true' />}
      meta={<Status role='status' family={isEnabled ? 'done' : 'pending'} label={statusLabel} />}
      description={config?.id
        ? module.summary(t)
        : <>{module.summary(t)} {module.missingConfigMessage(t)}</>}
      footer={(isEnabled || canToggle) && (
        <>
          {isEnabled && (
            <Link
              className='odc-btn'
              data-variant='secondary'
              data-size='md'
              to={module.route}
              aria-label={t('SETTINGS_OPEN_MODULE', 'Open _module_').replace('_module_', title)}
            >
              {t('OPEN', 'Open')}
            </Link>
          )}
          <ModuleToggleActions module={module} {...toggle} />
        </>
      )}
    />
  )
}

export const SettingsModules = () => {
  const [{ loading }] = useConfig()
  const [, t] = useLanguage()

  if (loading) return <p className='odc-root' role='status'>{t('LOADING', 'Loading')}</p>

  return (
    <ul className='odc-root odc-settings-modules'>
      {DASHBOARD_MODULES.map(module => <ModuleCard key={module.key} module={module} t={t} />)}
    </ul>
  )
}
