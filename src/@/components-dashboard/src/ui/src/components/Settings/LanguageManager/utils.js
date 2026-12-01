export const productTypes = (t) => {
  const productTypeOptions = [
    {
      value: 'website',
      label: t('TYPE_WEBSITE', 'Website'),
      enabled: true
    },
    {
      value: 'ordering_app',
      label: t('TYPE_ORDERING_APP', 'Ordering App'),
      enabled: true
    },
    {
      value: 'dashboard',
      label: t('TYPE_DASHBOARD', 'Dashboard'),
      enabled: true
    },
    {
      value: 'franchise_app',
      label: t('TYPE_FRANCHISE_APP', 'Franchise App'),
      enabled: true
    },
    {
      value: 'franchise_web',
      label: t('TYPE_FRANCHISE_WEB', 'Franchise Web'),
      enabled: true
    },
    {
      value: 'api',
      label: t('TYPE_API', 'API'),
      enabled: true
    },
    {
      value: 'business_app',
      label: t('TYPE_BUSINESS_APP', 'Business App'),
      enabled: true
    },
    {
      value: 'driver_app',
      label: t('TYPE_DRIVER_APP', 'Driver App'),
      enabled: true
    },
    {
      value: 'kiosk_app',
      label: t('TYPE_KIOSK_APP', 'Kiosk App'),
      enabled: true
    }
  ]
  return productTypeOptions.filter((option) => (option.enabled))
}
