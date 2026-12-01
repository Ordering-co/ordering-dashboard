import React, { useMemo, useState } from 'react'
import { countryList } from '../../../config/constants'
import { useLanguage } from '../../../../../index'
import { Field, Select } from '../../Shared/Product'

export const SettingsCountryFilter = (props) => {
  const {
    defaultValue,
    handleSelectChange,
    label,
    description
  } = props
  const [, t] = useLanguage()
  const [value, setValue] = useState(defaultValue)

  // «Spain (ES)» is found by its name or by its code; the value stays the lowercase code the setting stores
  const options = useMemo(() => countryList.map(country => ({
    value: country.code.toLocaleLowerCase(),
    label: `${country.name} (${country.code})`,
    keywords: [country.code]
  })), [])

  const handleChange = (code) => {
    handleSelectChange(code)
    setValue(code)
  }

  const select = (
    <Select
      label={label || t('COUNTRY', 'Country')}
      value={value}
      placeholder={t('SELECT_A_OPTION', 'Select a option')}
      options={options}
      onValueChange={handleChange}
      searchable
      searchLabel={t('SEARCH', 'Search')}
      clearSearchLabel={t('CLEAR_SEARCH', 'Clear search')}
      noResultsLabel={t('NO_RESULTS_FOUND', 'No results found')}
    />
  )

  // Inside a Field of the caller (a hub row) the select takes that label; alone it brings its own
  return label ? <Field label={label} hint={description}>{select}</Field> : select
}
