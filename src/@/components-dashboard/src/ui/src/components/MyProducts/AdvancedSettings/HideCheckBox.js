import React, { useState, useEffect } from 'react'
import { useLanguage } from '../../../../../index'
import { Checkbox } from '../../Shared/Product'
import { FormControl } from './styles'

export const HideCheckBox = (props) => {
  const { handleUpdateThemeValue, setting, initialCheck, noLabel } = props
  const [isCheck, setIsCheck] = useState(false)

  const [, t] = useLanguage()

  const handleClick = () => {
    handleUpdateThemeValue(!isCheck, setting?.path)
    setIsCheck(!isCheck)
  }

  useEffect(() => {
    setIsCheck(initialCheck)
  }, [initialCheck])

  return (
    <FormControl>
      {!noLabel && (<label>{setting.name}</label>)}
      <Checkbox checked={!!isCheck} onCheckedChange={() => handleClick()}>
        {noLabel ? setting.name : t('HIDDEN', 'Hidden')}
      </Checkbox>
    </FormControl>
  )
}
