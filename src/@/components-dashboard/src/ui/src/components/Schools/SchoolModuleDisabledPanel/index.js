import React from 'react'
import { useLanguage } from '../../../../../index'
import { DASHBOARD_FEATURE_RULES } from '../../../../../utils/dashboardFeatureAccess'
import { DASHBOARD_MODULE_ICONS } from '../../Shared/Icon'
import { EmptyState } from '../../Shared/Product'
import { SchoolModuleToggle } from '../SchoolModuleToggle'
import '../SchoolsManagement/schools-page.css'

/**
 * Keeps the activation entry point for a direct visit to /schools.
 */
export const SchoolModuleDisabledPanel = (props) => {
  const { module = DASHBOARD_FEATURE_RULES.schools, config, isAdmin } = props
  const [, t] = useLanguage()

  const missingConfig = isAdmin && !config?.id
  const description = module.description(t)

  return (
    <EmptyState
      className='odc-school-disabled'
      icon={DASHBOARD_MODULE_ICONS[module.icon]}
      title={module.disabledTitle(t, config)}
      description={isAdmin && !missingConfig
        ? description
        : (
          <>
            <span className='odc-school-disabled-line'>{description}</span>
            <span className='odc-school-disabled-line'>
              {missingConfig
                ? module.missingConfigMessage(t)
                : t('SCHOOL_MODULE_ONLY_ADMIN', 'Only an administrator can enable this module.')}
            </span>
          </>
          )}
      action={isAdmin && !missingConfig ? <SchoolModuleToggle module={module} /> : undefined}
    />
  )
}
