import React, { useEffect, useState } from 'react'
import { useLanguage } from '../../../../../index'
import { Select } from '../../Shared/Product'

export const CountrySelector = (props) => {
  const {
    countries,
    defaultValue,
    handleChangeCountry,
    isDisabled
  } = props

  const [, t] = useLanguage()
  // `defaultValue` seeds the choice (the legacy select kept its own); a new one from the owner replaces it
  const [value, setValue] = useState(defaultValue)
  useEffect(() => { setValue(defaultValue) }, [defaultValue])

  const options = (countries || []).map(country => ({
    value: country?.id,
    label: country?.name
  }))

  return (
    <Select
      label={t('COUNTRY', 'Country')}
      value={value}
      placeholder={t('SELECT_COUNTRY', 'Select a country')}
      options={options}
      onValueChange={val => {
        setValue(val)
        handleChangeCountry?.(val)
      }}
      // a select with nowhere to send its change (a list cell) only shows the country
      disabled={isDisabled || !handleChangeCountry}
    />
  )
}
