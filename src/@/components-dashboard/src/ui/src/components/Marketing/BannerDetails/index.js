import React, { useState, useEffect, useMemo } from 'react'
import { TextField, Menu, ConfirmDialog, AlertDialog } from '../../Shared/Product'
import { Ellipsis } from '../../Shared/Icon'
import { useLanguage, BannerDetails as BannerDetailsController } from '../../../../../index'
import { Switch } from '../../../styles'
import { BannerImages } from './BannerImages'
import { AddBanner } from './AddBanner'
import { Businesses } from './Businesses'

import {
  Container,
  HeaderContainer,
  LeftHeader,
  RightHeader,
  TabsConatiner,
  Tab,
  FormController
} from './styles'

const BannerDetailsUI = (props) => {
  const {
    bannerState,
    changesState,
    actionState,
    isAddMode,
    handleUpdateClick,
    handleAddBanner,
    handleChangeItem,
    handleDeleteBanner,
    setBannerMoveDistance,
    businessList,
    selectedBusinessIds,
    handleSelectBusiness,
    handleSelectAllBusiness,
    handleChangeBusinessPage,
    searchBusinesses,
    defaultPosition
  } = props

  const [, t] = useLanguage()
  const [selectedTab, setSelectedTab] = useState('images')
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })

  const tabOptions = useMemo(() => {
    if (bannerState?.banner?.position === 'web_business_page' || bannerState?.banner?.position === 'app_business_page') {
      return (
        [
          { key: 'images', content: t('IMAGES', 'Images') },
          { key: 'businesses', content: t('BUSINESSES', 'Businesses') }
        ]
      )
    } else {
      return (
        [{ key: 'images', content: t('IMAGES', 'Images') }]
      )
    }
  }, [bannerState])

  const onClickDeleteBanner = () => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_ITEM', 'Are you sure to delete this _item_?').replace('_item_', t('BANNER', 'Banner')),
      handleOnAccept: () => {
        setConfirm({ ...confirm, open: false })
        handleDeleteBanner()
      }
    })
  }

  useEffect(() => {
    if (!actionState?.error || actionState.loading) return
    setAlertState({
      open: true,
      content: actionState?.error
    })
  }, [actionState])

  const [timer, setTimer] = useState(null)
  const handleChangeBannerName = (name) => {
    if (!name) return
    clearTimeout(timer)
    const _timer = setTimeout(() => {
      handleUpdateClick({ name })
    }, 750)
    setTimer(_timer)
  }

  return (
    <Container>
      <HeaderContainer>
        <LeftHeader>
          <h1>{isAddMode ? t('ADD_BANNER', 'Add banner') : bannerState?.banner?.name}</h1>
          {!isAddMode && (
            <Switch
              defaultChecked={bannerState.banner?.enabled}
              onChange={enabled => handleUpdateClick({ enabled })}
            />
          )}
        </LeftHeader>
        <RightHeader>
          <Menu
            label={t('MORE_ACTIONS', 'More actions')}
            icon={Ellipsis}
            items={[{ key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: onClickDeleteBanner }]}
          />
        </RightHeader>
      </HeaderContainer>
      {!isAddMode && (
        <FormController key={bannerState?.banner?.id}>
          <TextField
            label={t('NAME', 'Name')}
            defaultValue={bannerState?.banner?.name || ''}
            onChange={handleChangeBannerName}
          />
        </FormController>
      )}
      {isAddMode
        ? (
        <AddBanner
          changesState={changesState}
          handleChangeItem={handleChangeItem}
          handleAddBanner={handleAddBanner}
          actionState={actionState}
          businessList={businessList}
          selectedBusinessIds={selectedBusinessIds}
          handleSelectBusiness={handleSelectBusiness}
          handleSelectAllBusiness={handleSelectAllBusiness}
          handleChangeBusinessPage={handleChangeBusinessPage}
          searchBusinesses={searchBusinesses}
          defaultPosition={defaultPosition}
        />
          )
        : (
        <>
          <TabsConatiner>
            {tabOptions.map(option => (
              <Tab
                as='button'
                type='button'
                key={option.key}
                active={selectedTab === option.key}
                aria-pressed={selectedTab === option.key}
                onClick={() => {
                  setSelectedTab(option.key)
                  setBannerMoveDistance(0)
                }}
              >
                {option.content}
              </Tab>
            ))}
          </TabsConatiner>
          {selectedTab === 'images' && (
            <BannerImages
              {...props}
              bannerId={bannerState?.banner?.id}
              setBannerMoveDistance={setBannerMoveDistance}
            />
          )}
          {selectedTab === 'businesses' && (
            <Businesses
              actionState={actionState}
              businessList={businessList}
              selectedBusinessIds={selectedBusinessIds}
              handleSelectBusiness={handleSelectBusiness}
              handleSelectAllBusiness={handleSelectAllBusiness}
              handleChangeBusinessPage={handleChangeBusinessPage}
              searchBusinesses={searchBusinesses}
              handleUpdateClick={handleUpdateClick}
            />
          )}
        </>
          )}
      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        confirmLabel={t('ACCEPT', 'Accept')}
        closeLabel={t('CLOSE', 'Close')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
      <ConfirmDialog
        title={t('WEB_APPNAME', 'Ordering')}
        confirmLabel={t('ACCEPT', 'Accept')}
        closeLabel={t('CLOSE', 'Close')}
        open={confirm.open}
        onCancel={() => setConfirm({ ...confirm, open: false })}
        onConfirm={confirm.handleOnAccept}
        cancelLabel={t('CANCEL', 'Cancel')}
      >
        {confirm.content}
      </ConfirmDialog>
    </Container>
  )
}

export const BannerDetails = (props) => {
  const bannerItemsProps = {
    ...props,
    UIComponent: BannerDetailsUI
  }
  return <BannerDetailsController {...bannerItemsProps} />
}
