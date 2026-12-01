import React, { useState, useEffect } from 'react'
import { FilterX, Info, ListFilter, Menu as MenuIcon } from '../../Shared/Icon'
import { useLanguage } from '../../../../../index'
import { LearnDropDown } from '../../Shared'
import { FilterBar, IconButton, SearchField, Tooltip } from '../../Shared/Product'
import { useInfoShare } from '../../../contexts/InfoShareContext'
import { useSearchFieldQuery } from '../../../hooks/useSearchFieldQuery'

import {
  HeaderContainer,
  HeaderTitleContainer,
  ActionContainer,
  InfoWrapper
} from './styles'
import { UserFilterGroup } from '../UserFilterGroup'

export const UsersListingHeader = (props) => {
  const {
    isProfessionals,
    isManagers,
    isCustomers,
    title,
    searchValue,
    onSearch,
    handleChangeMultiFilterValues,
    multiFilterValues,
    learnOptions,
    filterSeed
  } = props

  const [, t] = useLanguage()
  const [{ isCollapse }, { handleMenuCollapse }] = useInfoShare()
  const [filterApplied, setFilterApplied] = useState(false)
  const [isFilterModal, setIsFilterModal] = useState(false)

  const searchField = useSearchFieldQuery(searchValue, onSearch)
  const searchLabel = isCustomers ? t('SEARCH_BY_CELLPHONE', 'Search by phone') : t('SEARCH', 'Search')

  useEffect(() => {
    if (multiFilterValues) setFilterApplied(Object.keys(multiFilterValues).length > 0)
  }, [multiFilterValues])

  return (
    <>
      <HeaderContainer>
        <HeaderTitleContainer>
          {isCollapse && (
            <IconButton icon={MenuIcon} label={t('OPEN_MENU', 'Open menu')} onClick={() => handleMenuCollapse(false)} />
          )}
          <h1>{title}</h1>
          <LearnDropDown
            learnOptions={learnOptions}
          />
          {isProfessionals && (
            <InfoWrapper>
              <Tooltip content={t('PROFESSIONALS_INFO', 'Create, assign and manage your professionals. Once the professional link his Google account, continue synchronizing your appointments with the professionals user using the Synchronize button inside of the account. Select the stores and configure the schedules for your services.')}><IconButton icon={Info} label={t('INFORMATION', 'Information')} /></Tooltip>
            </InfoWrapper>
          )}
        </HeaderTitleContainer>
        <ActionContainer>
          <FilterBar
            label={t('FILTERS', 'Filters')}
            flush
            search={(
              <SearchField
                value={searchField.value}
                onChange={searchField.onChange}
                onClear={searchField.onClear}
                inputRef={searchField.inputRef}
                label={searchLabel}
                placeholder={searchLabel}
                clearLabel={t('CLEAR_SEARCH', 'Clear search')}
              />
            )}
            more={multiFilterValues && (
              <IconButton
                icon={filterApplied ? ListFilter : FilterX}
                label={t('FILTER', 'Filter')}
                onClick={() => setIsFilterModal(true)}
                name='filter-btn'
                aria-haspopup='dialog'
                aria-expanded={isFilterModal}
              />
            )}
          />
        </ActionContainer>
      </HeaderContainer>
      {multiFilterValues && (
        <UserFilterGroup
          handleChangeFilterValues={handleChangeMultiFilterValues}
          onClose={() => setIsFilterModal(false)}
          isFilterModal={isFilterModal}
          isProfessionals={isProfessionals}
          isManagers={isManagers}
          isCustomers={isCustomers}
          filterSeed={filterSeed}
        />
      )}
    </>
  )
}
