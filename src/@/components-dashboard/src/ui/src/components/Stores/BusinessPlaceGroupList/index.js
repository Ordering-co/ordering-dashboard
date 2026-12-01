import React, { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useLanguage, BusinessPlaceGroupList as BusinessPlaceGroupListController } from '../../../../../index'
import { Button } from '../../Shared/Product'
import { Plus } from '../../Shared/Icon'
import { BusinessPlaceGroup, PlaceRows } from '../BusinessPlaceGroup'
import { addQueryToUrl, removeQueryToUrl } from '../../../utils'

import {
  Container,
  Header,
  AddWrapper
} from './styles'

// redesign stores: the place group of a row (or a new one) opens in the Product sheet of BusinessPlaceGroup, at any width
// (it was an inline side panel from 1000px and a modal below). A sheet is an overlay, so the section no longer asks the editor for the
// whole width (`setIsExtendExtraOpen`).
export const BusinessPlaceGroupListUI = (props) => {
  const {
    placeGroupList,
    business,
    handleSuccessAddPlaceGroup,
    handleSuccessUpdatePlaceGroup,
    handleSuccessDeletePlaceGroup,
    handleChangeEnabled,
    handleMultiChangeEnabled,
    getMultiCheckStatus
  } = props

  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const [openDetail, setOpenDetail] = useState(false)
  const [selectedPlace, setSelectedPlace] = useState(null)

  const handleOpenDetail = (placeGroup) => {
    setOpenDetail(true)
    setSelectedPlace(placeGroup)
  }

  const handleCloseDetail = () => {
    setOpenDetail(false)
    setSelectedPlace(null)
    removeQueryToUrl(['place_group'])
  }

  const handleUpdateSelectedPlaceGroup = (placeGroup) => {
    setSelectedPlace(placeGroup)
  }

  const handlePlaceClick = (placeGroup, isInitialRender) => {
    handleOpenDetail(placeGroup)
    if (!isInitialRender) {
      addQueryToUrl({ place_group: placeGroup.id })
    }
  }

  const handleCheckBoxChange = (placeGroup) => {
    handleChangeEnabled(placeGroup?.id, { enabled: !placeGroup?.enabled })
  }

  useEffect(() => {
    if (placeGroupList?.loading) return
    const placeGroupId = query.get('place_group')
    if (placeGroupId) {
      const initPlaceGroup = placeGroupList?.placeGroups?.find(placeGroup => placeGroup.id === Number(placeGroupId))
      if (initPlaceGroup) {
        handlePlaceClick(initPlaceGroup, true)
      }
    }
  }, [placeGroupList?.loading])

  return (
    <Container>
      <Header>
        <h2>{t('PLACES', 'Places')}</h2>
        <Button icon={Plus} onClick={() => handleOpenDetail(null)}>
          {t('ADD_PLACES', 'Add places')}
        </Button>
      </Header>
      <PlaceRows
        label={t('PLACES', 'Places')}
        items={placeGroupList?.placeGroups}
        loading={placeGroupList?.loading}
        activeId={selectedPlace?.id}
        isAllChecked={getMultiCheckStatus}
        onToggleAll={handleMultiChangeEnabled}
        onToggle={handleCheckBoxChange}
        onOpen={handlePlaceClick}
      />
      {!placeGroupList?.loading && (
        <AddWrapper>
          <Button variant='link' onClick={() => handleOpenDetail(null)}>{t('ADD_PLACES', 'Add places')}</Button>
        </AddWrapper>
      )}
      {openDetail && (
        <BusinessPlaceGroup
          businessId={business?.id}
          open={openDetail}
          onClose={handleCloseDetail}
          placeGroup={selectedPlace}
          handleSuccessAddPlaceGroup={handleSuccessAddPlaceGroup}
          handleSuccessUpdatePlaceGroup={handleSuccessUpdatePlaceGroup}
          handleSuccessDeletePlaceGroup={handleSuccessDeletePlaceGroup}
          handleUpdateSelectedPlaceGroup={handleUpdateSelectedPlaceGroup}
        />
      )}
    </Container>
  )
}

export const BusinessPlaceGroupList = (props) => {
  const businessPlaceListProps = {
    ...props,
    UIComponent: BusinessPlaceGroupListUI
  }
  return <BusinessPlaceGroupListController {...businessPlaceListProps} />
}
