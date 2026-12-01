/** Project config that turns the School module on (`'1'`) or off (`'0'`). */
export const SCHOOL_MODULE_CONFIG_KEY = 'school_module_enabled'

/**
 * User levels that can open Builder. Same as My products. Every
 * project sees it: the API only offers what each project can use.
 */
export const BUILDER_ALLOWED_LEVELS = [0]

export const canAccessBuilder = (level) => BUILDER_ALLOWED_LEVELS.includes(level)

/**
 * Dashboard visual access.
 *
 * Default is visible. Plan, PostHog, and project age are not used.
 * Opt-in modules stay off until a setting is on. Add a `setting` rule to
 * hide a feature again later without scattering conditions.
 */
export const DASHBOARD_FEATURE_RULES = {
  campaign: { mode: 'always' },
  connect: { mode: 'always' },
  connect_delivery_services: { mode: 'always' },
  connect_pos_menu: { mode: 'always' },
  connect_importers: { mode: 'always' },
  connect_sales_channels: { mode: 'always' },
  upselling: { mode: 'always' },
  schools: {
    mode: 'setting',
    key: 'schools',
    configKey: SCHOOL_MODULE_CONFIG_KEY,
    route: '/schools',
    navSection: 'schools',
    allowedLevels: [0, 2],
    icon: 'GraduationCap',
    aliases: ['escuelas', 'colegios', 'schools'],
    title: t => t('SCHOOLS', 'Schools'),
    summary: t => t('SCHOOL_MODULE_SUMMARY', 'Run school meal programs and manage grades, classrooms, students and their guardians.'),
    description: t => t('SCHOOL_MODULE_DESCRIPTION', 'Enable the School module to run school meal programs on this project. It adds the School vertical for businesses and lets you manage grades, classrooms, students and their guardians, and daily meals with allergen and dietary information.'),
    disabledTitle: (t, config) => t('SCHOOL_MODULE_NAME', config?.name || 'School module'),
    missingConfigMessage: t => t('SCHOOL_MODULE_CONFIG_MISSING', 'This project is missing the School module setting, so it cannot be enabled here. Ask support to add it.'),
    toggleCopy: t => ({
      enable: t('SCHOOL_MODULE_ENABLE', 'Enable school module'),
      disable: t('SCHOOL_MODULE_DISABLE_ACTION', 'Disable school module'),
      confirmTitle: t('SCHOOL_MODULE_DISABLE_CONFIRM_TITLE', 'Disable the School module?'),
      confirmMessage: t('SCHOOL_MODULE_DISABLE_CONFIRM_TEXT', 'Businesses with the School vertical keep their data, but grades, classrooms, students and meals are hidden until you enable the module again.')
    })
  }
}

/** Opt-in features with their own dashboard destination. */
export const DASHBOARD_MODULES = Object.values(DASHBOARD_FEATURE_RULES).filter(rule => rule.mode === 'setting' && rule.navSection)

export const SCHOOLS_ALLOWED_LEVELS = DASHBOARD_FEATURE_RULES.schools.allowedLevels

export const canAccessSchoolsPage = (level) => SCHOOLS_ALLOWED_LEVELS.includes(level)

const isTruthyConfigValue = (value) => (
  value === true || value === 1 || value === '1' || value === 'true'
)

export const isDashboardFeatureEnabled = ({
  featureKey,
  configs,
  rules = DASHBOARD_FEATURE_RULES
} = {}) => {
  const rule = rules?.[featureKey]
  if (!rule || rule.mode === 'always') return true
  if (rule.mode === 'setting') {
    const config = configs?.[rule.configKey]
    return isTruthyConfigValue(config?.value ?? config)
  }
  return false
}

export const getConnectVisualAccess = ({ configs } = {}) => {
  const enabled = (featureKey) => isDashboardFeatureEnabled({ featureKey, configs })
  const connectPosMenuSync = enabled('connect_pos_menu')

  return {
    showConnectTab: enabled('connect'),
    connectDeliveryServices: enabled('connect_delivery_services'),
    connectPosMenuSync,
    connectImporters: enabled('connect_importers') || connectPosMenuSync,
    connectSalesChannels: enabled('connect_sales_channels'),
    marketingCampaigns: enabled('campaign')
  }
}

export const BUSINESS_OWNER_MANUAL_DRIVER_ASSIGNMENT_CONFIG_KEY = 'store_app_manual_driver_assignment_enabled'

export const DELIVERY_MANAGER_MANUAL_DRIVER_ASSIGNMENT_CONFIG_KEY = 'delivery_manager_manual_driver_assignment_enabled'

export const canAssignDriverManually = ({ level, configs } = {}) => {
  if (level === 2) return configs?.[BUSINESS_OWNER_MANUAL_DRIVER_ASSIGNMENT_CONFIG_KEY]?.value !== '0'
  if (level === 5) return configs?.[DELIVERY_MANAGER_MANUAL_DRIVER_ASSIGNMENT_CONFIG_KEY]?.value !== '0'
  return true
}
