import React, { useEffect, useContext, useRef, useState } from 'react'
import { useLanguage, useConfig, OrdersFilter as OrdersFilterController } from '../../../../../index'
import { ConfigFileContext } from '../../../contexts/ConfigFileContext'
import { useFilterValues } from '../../../contexts/FilterValuesContext'
import { SearchField } from '../../Shared/Product'
import { Link, Truck, Users } from '../../Shared/Icon'
import { ChecklistPopover, FilterPopover } from '../../Shared/Product/FilterPopover' // redesign W0-2a (T0-4)
import { pillValue, withoutLeadingLabel } from '../../Shared/Product/filterValueText'
// FilterPopover used to load this sheet; the external id field is now a Product SearchField, so its old `.external_id` rules no longer apply (redesign W0-2a, T0-4; )
import '../OrdersFilterBar/orders-filter-bar.css'

const EXTERNAL_ID_DEBOUNCE_MS = 750 // the wait of the old SearchBar (`lazyLoad`)

/**
 * The external id field of its popover. The text is typed locally and sent after the wait the old SearchBar had;
 * clearing sends '' at once; a value set from outside shows unless the user is typing.
 */
const ExternalIdSearch = ({ label, clearLabel, value, onSearch }) => {
  const [text, setText] = useState(value || '')
  const timer = useRef(null)
  const input = useRef(null)
  useEffect(() => {
    if (!value) {
      setText('')
      return
    }
    if (typeof document !== 'undefined' && document.activeElement !== input.current) setText(value)
  }, [value])
  const type = (next) => {
    setText(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onSearch(next), EXTERNAL_ID_DEBOUNCE_MS)
  }
  const clear = () => {
    clearTimeout(timer.current)
    setText('')
    onSearch('')
  }
  return (
    <SearchField
      value={text}
      onChange={type}
      onClear={clear}
      inputRef={input}
      label={label}
      placeholder={label}
      clearLabel={clearLabel}
    />
  )
}

/**
 * The three filters of `filter_order_options` (external id, driver, assignable
 * driver group) as pills of the filter bar (C7). External id opens its search field;
 * Driver and Driver group open their checklist directly in the popover, like Status
 * (redesign fix-qa E2). The lists, the handlers (`handleChangeDriver`, `handleChangeGroup`)
 * and the context sync are the old ones; the full lists are already in memory, so the
 * list scrolls and has no pager.
 */
const OrdersHeaderFilterGroupUI = (props) => {
  const {
    filterValues,
    driversList,
    handleChangeDriver,
    handleChangeFilterValues,
    handleChangeExternalId,
    handleChangeGroup,
    assignableDriverGroupList,
    setFilterValues
  } = props

  const [{ dictionary }, t] = useLanguage()
  const [{ configs, loading }] = useConfig()

  const configFilter = configs?.filter_order_options?.value.split('|').map(value => (value)) || []
  const configFile = useContext(ConfigFileContext)?.[0]
  const prefixForVariable = (configFile?.app_internal_name || '').toUpperCase()

  useEffect(() => {
    if (Object.keys(filterValues).length > 0) {
      handleChangeFilterValues(filterValues)
    }
  }, [filterValues])

  const externalIdLabel = dictionary?.[`${prefixForVariable}_EXTERNAL_ID`] ?? t('EXTERNAL_ID', 'External ID')
  const driverLabel = dictionary?.[`${prefixForVariable}_DRIVER`] ?? t('DRIVER', 'Driver')
  // redesign fix-qa D1: the pill reads «Driver group»; the filter is still the assignable one (the sheet field and
  // the chip keep «Driver group (assignable)» to tell it from «Driver group (assigned)»).
  const groupLabel = dictionary?.DRIVER_GROUP ?? t('DRIVER_GROUP', 'Driver group')
  const driverName = (id) => {
    const driver = driversList?.drivers?.find(item => item.id === id)
    return driver ? `${driver.name} ${driver.lastname ?? ''}`.trim() : undefined
  }
  const groupName = (id) => assignableDriverGroupList?.groups?.find(item => item.id === id)?.name
  const driverItems = (driversList?.drivers || []).map(driver => ({
    id: driver.id,
    name: `${driver.name ?? ''} ${driver.lastname ?? ''}`.trim(),
    photo: driver.photo
  }))
  // redesign F6d-1 (P4-04): `main` showed `{id}. {name}`; fix-qa C3 moved the id to a muted second text, where a bare
  // «34» read like a count (Q2-04 removed it). It is back as a labelled, muted «ID 34» (not a number, not a prefix),
  // and the group is still found by typing the number (the word «ID» is only the label, not searched).
  const idLabel = t('ID', 'ID')
  const groupItems = (assignableDriverGroupList?.groups || []).map(group => ({
    id: group.id,
    name: group.name ?? '',
    secondary: `${idLabel} ${group.id}`,
    keywords: [String(group.id)]
  }))
  const clearFilter = (key) => () => setFilterValues && setFilterValues({ ...filterValues, [key]: [] })

  return (
    <>
      {!loading && configFilter.includes('external_id') && (
        <FilterPopover icon={Link} label={externalIdLabel} value={filterValues?.externalId || ''}>
          <ExternalIdSearch
            label={externalIdLabel}
            clearLabel={t('CLEAR_SEARCH', 'Clear search')}
            value={filterValues?.externalId || ''}
            onSearch={(value) => handleChangeExternalId({ target: { value } })}
          />
        </FilterPopover>
      )}
      {!loading && configFilter.includes('driver') && (
        <ChecklistPopover
          icon={Truck}
          label={driverLabel}
          value={pillValue(filterValues?.driverIds, driverName)}
          items={driverItems}
          selected={filterValues?.driverIds || []}
          onToggle={handleChangeDriver}
          onClear={clearFilter('driverIds')}
          loading={driversList?.loading}
          avatars
          searchLabel={t('SEARCH', 'Search')}
          clearSearchLabel={t('CLEAR_SEARCH', 'Clear search')}
          loadingLabel={`${t('LOADING', 'Loading')}...`}
          noResultsLabel={t('NO_RESULTS_FOUND', 'No results found')}
          clearLabel={t('CLEAR', 'Clear')}
        />
      )}
      {!loading && configFilter.includes('driver_group') && assignableDriverGroupList && (
        <ChecklistPopover
          icon={Users}
          label={groupLabel}
          // the name of a group may already start with «Driver group»: not written twice (Q2-15)
          value={withoutLeadingLabel(groupLabel, pillValue(filterValues?.driverGroupBusinessIds, groupName))}
          items={groupItems}
          selected={filterValues?.driverGroupBusinessIds || []}
          onToggle={handleChangeGroup}
          onClear={clearFilter('driverGroupBusinessIds')}
          loading={assignableDriverGroupList?.loading}
          searchLabel={t('SEARCH', 'Search')}
          clearSearchLabel={t('CLEAR_SEARCH', 'Clear search')}
          loadingLabel={`${t('LOADING', 'Loading')}...`}
          noResultsLabel={t('NO_RESULTS_FOUND', 'No results found')}
          clearLabel={t('CLEAR', 'Clear')}
        />
      )}
    </>
  )
}

export const OrdersHeaderFilterGroup = (props) => {
  const [filterValues, { handleFilterValues }] = useFilterValues()

  const FilterControlProps = {
    ...props,
    UIComponent: OrdersHeaderFilterGroupUI,
    driverGroupList: props.driverGroupList,
    filterValues,
    setFilterValues: handleFilterValues
  }
  return (
    <>
      <OrdersFilterController {...FilterControlProps} />
    </>
  )
}
