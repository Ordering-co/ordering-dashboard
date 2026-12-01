import React from 'react'
import { useLanguage } from '../../../../index'
import { useSearchFieldQuery } from '../../hooks/useSearchFieldQuery.js'
import { SearchField } from '../Shared/Product'

export const MarketingSearch = ({ search, onSearch }) => {
  const [, t] = useLanguage()
  const { value, onChange, onClear, inputRef } = useSearchFieldQuery(search, onSearch)
  const label = t('SEARCH', 'Search')

  return (
    <SearchField
      value={value}
      onChange={onChange}
      onClear={onClear}
      inputRef={inputRef}
      label={label}
      placeholder={label}
      clearLabel={t('CLEAR_SEARCH', 'Clear search')}
    />
  )
}
