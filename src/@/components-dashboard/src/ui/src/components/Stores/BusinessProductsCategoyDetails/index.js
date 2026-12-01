import React, { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  useLanguage
} from '~components'
import { BusinessProductsCategoyDetails as BusinessProductsCategoyDetailsController } from '../../../../../components/BusinessProductsCategoyDetails'
import { Ellipsis, Maximize2, Minimize2 } from '../../Shared/Icon'
import { AlertDialog, Button, ConfirmDialog, Dialog, IconButton, Menu, Skeleton } from '../../Shared/Product'

import { Switch } from '../../../styles'
import { SeoOptions } from '../SeoOptions'
import { useWindowSize } from '../../../hooks/useWindowSize'
import { addQueryToUrl } from '../../../utils'
import { SnoozeComponent } from '../SnoozeComponent'
import { BusinessCategoryInfoSettingList } from '../BusinessCategoryInfoSettingList'
import { BusinessProductsCategoyInfo } from '../BusinessProductsCategoyInfo'

import {
  Container,
  EditCategoryContent,
  HeaderContainer,
  BusinessEnableWrapper,
  CategoryTypeImage,
  BtnWrapper,
  CategoryNameWrapper,
  RightHeader
} from './styles'

const BusinessProductsCategoyDetailsUI = (props) => {
  const {
    formState,
    handlechangeImage,
    handleChangeInput,
    handleUpdateClick,
    handleChangeCheckBox,
    businessState,
    category,
    categorySelected,
    parentCategories,
    handleChangeItem,
    isAddMode,
    handleDeleteCategory,
    handleChangeRibbon,
    isTutorialMode,
    handleTutorialSkip
  } = props

  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const { width } = useWindowSize()

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const [selectedInfoItem, setSelctedInfoItem] = useState('information')
  const [isExpand, setIsExpand] = useState(false)
  const [isCategorySnooze, setIsCategorySnooze] = useState(false)

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleDeleteClick = () => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_CATEGORY', 'Are you sure that you want to delete this category?'),
      handleOnAccept: () => {
        handleDeleteCategory()
        setConfirm({ ...confirm, open: false })
      }
    })
  }

  const expandSideBar = () => {
    const element = document.getElementById('editCategory')
    if (!element) return

    // collapsed: the width the Sheet has by itself
    element.style.width = isExpand ? '' : 'var(--app-width, 100vw)'
    setIsExpand(prev => !prev)
  }

  useEffect(() => {
    if (formState?.result?.error) {
      setAlertState({
        open: true,
        content: formState?.result?.result
      })
    }
  }, [formState?.result])

  const handleTabClick = (tab, isInitialRender) => {
    setSelctedInfoItem(tab)
    if (!isInitialRender) {
      addQueryToUrl({ tab })
    }
  }

  useEffect(() => {
    const tab = query.get('tab')
    if (tab) {
      handleTabClick(tab, true)
    } else {
      handleTabClick(selectedInfoItem)
    }
  }, [])

  return (
    <>
      <Container>
        <EditCategoryContent>
          {
            businessState.loading
              ? (
              <>
                <HeaderContainer>
                  <BusinessEnableWrapper className='business_enable_control'>
                    <Skeleton size='40%' />
                    <Skeleton size='20%' />
                  </BusinessEnableWrapper>
                  <Skeleton size='var(--od-x-control-height-lg)' block='var(--od-x-control-height-lg)' />
                </HeaderContainer>
                <CategoryTypeImage>
                  <Skeleton block='100%' />
                </CategoryTypeImage>
                <CategoryNameWrapper>
                  <label>
                    <Skeleton size='20%' />
                  </label>
                  <Skeleton />
                </CategoryNameWrapper>
                <BtnWrapper>
                  <Skeleton size='var(--od-x-dialog-sm)' block='var(--od-x-control-height-lg)' />
                </BtnWrapper>
              </>
                )
              : (
              <>
                <HeaderContainer>
                  <BusinessEnableWrapper className='business_enable_control'>
                    {isAddMode
                      ? (
                      <span>{t('NEW_CATEGORY', 'New category')}</span>
                        )
                      : (
                      <>
                        {formState?.changes?.name && (
                          <span>{formState?.changes?.name}</span>
                        )}
                        <Switch
                          defaultChecked={formState?.changes?.enabled || false}
                          onChange={(val) => handleChangeCheckBox({ enabled: val })}
                        />
                      </>
                        )}
                  </BusinessEnableWrapper>
                  <RightHeader>
                    <Button onClick={() => setIsCategorySnooze(true)}>
                      {t('SNOOZE', 'Snooze')}
                    </Button>
                    {width > 576 && (
                      <IconButton
                        icon={isExpand ? Minimize2 : Maximize2}
                        label={isExpand ? t('COLLAPSE', 'Collapse') : t('CLICK_TO_EXPAND', 'Click to expand')}
                        aria-expanded={isExpand}
                        onClick={() => expandSideBar()}
                      />
                    )}
                    {!isAddMode && (
                      <Menu
                        label={t('MORE_ACTIONS', 'More actions')}
                        icon={Ellipsis}
                        items={[{
                          key: 'delete',
                          label: t('DELETE', 'Delete'),
                          tone: 'danger',
                          onSelect: () => handleDeleteClick()
                        }]}
                      />
                    )}
                  </RightHeader>
                </HeaderContainer>
                {!isAddMode && (
                  <BusinessCategoryInfoSettingList
                    selectedInfoItem={selectedInfoItem}
                    handleSelectInfoItem={tab => handleTabClick(tab)}
                  />
                )}
                {selectedInfoItem === 'information' && (
                  <BusinessProductsCategoyInfo
                    formState={formState}
                    handlechangeImage={handlechangeImage}
                    handleChangeInput={handleChangeInput}
                    handleUpdateClick={handleUpdateClick}
                    handleChangeCheckBox={handleChangeCheckBox}
                    category={category}
                    categorySelected={categorySelected}
                    parentCategories={parentCategories}
                    handleChangeItem={handleChangeItem}
                    isAddMode={isAddMode}
                    isTutorialMode={isTutorialMode}
                    handleChangeRibbon={handleChangeRibbon}
                    handleTutorialSkip={handleTutorialSkip}
                    vertical={businessState?.business?.vertical}
                    resultErrorShownByHost
                  />
                )}
                {selectedInfoItem === 'seo_options' && (
                  <SeoOptions
                    data={categorySelected}
                    formState={formState}
                    setFormState={handleChangeItem}
                    handleUpdateClick={handleUpdateClick}
                    handleProductCategoryChangeInput={handleChangeInput}
                    handlechangeImageProductCategory={handlechangeImage}
                    isCategorySeo
                  />
                )}
              </>
                )
          }
        </EditCategoryContent>
      </Container>
      {/* redesign bugs F row 25 (S-4): the Product Dialog with a title, like the store's Snooze (it was an untitled legacy Modal) */}
      <Dialog
        open={isCategorySnooze}
        onOpenChange={setIsCategorySnooze}
        size='lg'
        title={t('SNOOZE', 'Snooze')}
        closeLabel={t('CLOSE', 'Close')}
      >
        <SnoozeComponent
          dataState={categorySelected}
          handleUpdate={handleUpdateClick}
          handleChangeFormState={handleChangeItem}
          formState={formState}
          onClose={() => setIsCategorySnooze(false)}
        />
      </Dialog>
      <AlertDialog
        title={t('CATEGORY', 'Category')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => closeAlert()}
      />
      <ConfirmDialog
        open={confirm.open}
        title={t('WEB_APPNAME', 'Ordering')}
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={confirm.handleOnAccept}
        onCancel={() => setConfirm({ ...confirm, open: false })}
      >
        {confirm.content}
      </ConfirmDialog>
    </>
  )
}
export const BusinessProductsCategoyDetails = (props) => {
  const businessCategoryEditProps = {
    ...props,
    UIComponent: BusinessProductsCategoyDetailsUI
  }

  return (
    <BusinessProductsCategoyDetailsController {...businessCategoryEditProps} />
  )
}
