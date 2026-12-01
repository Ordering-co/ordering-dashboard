import React, { useState, useEffect } from 'react'
import { useLanguage, PointsWalletLevels as PointsWalletLevelsController } from '../../../../../index'
import { Skeleton } from '../Product/Feedback'
import { SearchField } from '../Product/FilterBar'
import { Button } from '../Product/Button'

import {
  Container,
  SearchBarWrapper,
  ButtonGroup,
  LevelItem
} from './select-loyalty-levels-styles'
import { Checkbox } from '../../../styles/Checkbox'

const SelectLoyaltyLevelsUI = (props) => {
  const {
    levelList,

    isAddMode,
    isDisabled,
    handleAddPromotion,
    handleUpdateClick,

    selectedLoyaltyLevelIds,
    handleSelectLoyaltyLevel,
    handleSelectAllLoyaltyLevels
  } = props
  const [, t] = useLanguage()
  const [searchValue, setSearchValue] = useState(null)
  const [filteredLevels, setFilteredLevels] = useState([])

  useEffect(() => {
    if (levelList.loading) return
    let _filteredLevels = []
    if (searchValue) {
      _filteredLevels = levelList.levels.filter(level => level?.name?.toLowerCase().includes(searchValue?.toLowerCase()))
    } else {
      _filteredLevels = [...levelList.levels]
    }
    setFilteredLevels(_filteredLevels)
  }, [searchValue, levelList])

  return (
    <Container>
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
          onClick={() => handleSelectAllLoyaltyLevels(filteredLevels.reduce((ids, level) => [...ids, level.id], []))}
        >
          {t('SELECT_ALL', 'Select all')}
        </Button>
        <Button
          variant='secondary'
          onClick={() => handleSelectAllLoyaltyLevels([])}
        >
          {t('SELECT_NONE', 'Select none')}
        </Button>
      </ButtonGroup>
      {levelList.loading
        ? (
            [...Array(10).keys()].map(i => (
          <LevelItem key={i}>
            <Skeleton size='var(--od-x-legacy-selection-box)' block='var(--od-x-legacy-selection-box)' shape='box' />
            <span className='name'>
              <Skeleton size='calc(var(--od-x-entity-thumb) * 2 + var(--od-x-icon-md))' />
            </span>
          </LevelItem>
            ))
          )
        : (
            filteredLevels.map(level => (
          <LevelItem key={level.id}>
            <Checkbox
              aria-label={level.name}
              checked={selectedLoyaltyLevelIds.includes(level.id)}
              onChange={e => handleSelectLoyaltyLevel(e.target.checked, level.id)}
            />
            <span className='name'>{level.name}</span>
          </LevelItem>
            ))
          )}
      <Button
        variant='primary'
        disabled={isDisabled}
        onClick={() => {
          isAddMode ? handleAddPromotion() : handleUpdateClick()
        }}
      >
        {isAddMode ? t('ADD', 'Add') : t('SAVE', 'Save')}
      </Button>
    </Container>
  )
}

export const SelectLoyaltyLevels = (props) => {
  const levelsProps = {
    ...props,
    UIComponent: SelectLoyaltyLevelsUI
  }
  return <PointsWalletLevelsController {...levelsProps} />
}
