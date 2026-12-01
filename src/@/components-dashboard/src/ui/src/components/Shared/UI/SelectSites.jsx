import React, { useState, useEffect } from 'react'
import { useLanguage } from '../../../../../index'
import { Button } from '../Product/Button'
import { SearchField } from '../Product/FilterBar'

import {
  ChannelsContainer,
  SearchBarWrapper,
  ButtonGroup,
  ChannelItem
} from './select-sites-styles'
import { Checkbox } from '../../../styles/Checkbox'

export const SelectSites = (props) => {
  const {
    isAddMode,
    isDisabled,
    selectedSitesIds,
    allSites,
    handleSelectSite,
    handleSelectAllSites,
    handleSelectNoneSites,
    handleUpdateClick,
    handleAddClick
  } = props

  const [, t] = useLanguage()
  const [searchValue, setSearchValue] = useState(null)
  const [filteredSites, setFilteredSites] = useState([])

  useEffect(() => {
    let _filteredSites = []
    if (searchValue) {
      _filteredSites = allSites.filter(site => site?.name?.toLowerCase().includes(searchValue?.toLowerCase()))
    } else {
      _filteredSites = [...allSites]
    }
    setFilteredSites(_filteredSites)
  }, [searchValue])

  return (
    <ChannelsContainer>
      <SearchBarWrapper>
        <SearchField
          placeholder={t('SEARCH', 'Search')}
          label={t('SEARCH', 'Search')}
          clearLabel={t('CLEAR_SEARCH', 'Clear search')}
          value={searchValue}
          onChange={setSearchValue}
        />
      </SearchBarWrapper>
      <ButtonGroup>
        <Button
          variant='secondary'
          onClick={() => handleSelectAllSites()}
        >
          {t('SELECT_ALL', 'Select all')}
        </Button>
        <Button
          variant='secondary'
          onClick={() => handleSelectNoneSites()}
        >
          {t('SELECT_NONE', 'Select none')}
        </Button>
      </ButtonGroup>
      {filteredSites.map(site => (
        <ChannelItem
          key={site.id}
        >
          <Checkbox
            aria-label={site.name}
            checked={selectedSitesIds.includes(site.id)}
            onChange={(e) => handleSelectSite(e.target.checked, site.id)}
          />
          <span>{site.name}</span>
        </ChannelItem>
      ))}

      <Button
        variant='primary'
        disabled={isDisabled}
        onClick={() => {
          isAddMode ? handleAddClick() : handleUpdateClick()
        }}
      >
        {isAddMode ? t('ADD', 'Add') : t('SAVE', 'Save')}
      </Button>
    </ChannelsContainer>
  )
}
