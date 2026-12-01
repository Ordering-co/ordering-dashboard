import { useCallback, useMemo } from 'react'
import { useLanguage } from '../../../../../index'
import { useSettingsSupport } from '../../../../../contexts/SettingsSupportContext'
import { buildAppliesIn } from '../../../../../utils/settingsSupport'
import { BUILDER_TYPE_OPTIONS } from '../../Builder/utils'
import { getCodeNames } from '../../../utils/getCodeNames'

// (point 3): the «Applies in» line of a setting. Product labels are the Builder's own names for a product type, and
// the legacy name of a site code; what each product declares comes from the hub's SettingsSupportProvider.

const humanize = (value) => String(value || '').replace(/_/g, ' ').replace(/^./, letter => letter.toUpperCase())

/**
 * `getAppliesIn(settingKey)` → `[{ productLabel, state, note, noteKey }]` or `null` (nothing to show: no provider, nothing
 * loaded, or no product declares that key). It changes when the products or the language change.
 */
export const useAppliesIn = () => {
  const [, t] = useLanguage()
  const support = useSettingsSupport()
  const entries = support?.products

  const products = useMemo(() => (entries || []).map((entry) => {
    let label
    if (entry.kind === 'builder') {
      const option = BUILDER_TYPE_OPTIONS.find(item => item.value === entry.productType)
      label = option ? option.label(t) : humanize(entry.productType)
    } else {
      label = entry.code ? getCodeNames(entry.code, t) : entry.name
    }
    return { label, declaration: entry.declaration }
  }), [entries, t])

  return useCallback((settingKey) => (products.length ? buildAppliesIn(settingKey, products) : null), [products])
}
