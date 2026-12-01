import React, { useEffect, useState } from 'react'
import { useLanguage } from '../../../../../index'
import { RadioGroup } from '../../Shared/Product'
import { FormControl } from '../AdvancedSettings/styles'

export const LayoutStyleGroup = (props) => {
  const { title, layoutList, layouts, path, handleUpdateThemeValue } = props
  const [, t] = useLanguage()

  const [layoutType, setLayoutType] = useState('')

  const handleChangeWeights = (value) => {
    handleUpdateThemeValue(value, [path, 'type'].join('.'))
    setLayoutType(value)
  }

  useEffect(() => {
    setLayoutType(layouts?.type)
  }, [JSON.stringify(layouts)])

  return (
    <FormControl>
      {/* the page title above names the group; the radios keep it as their accessible name */}
      <RadioGroup
        hideLabel
        label={title || t('LAYOUT', 'Layout')}
        options={layoutList.map(_layoutType => ({ value: _layoutType.value, label: _layoutType.name }))}
        value={layoutType ?? ''}
        onValueChange={handleChangeWeights}
      />
    </FormControl>
  )
}
