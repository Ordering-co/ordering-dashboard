import React, { useState, useEffect } from 'react'
import { Minimize2 as ArrowsAngleContract, Maximize2 as ArrowsAngleExpand, ChevronRight, Info as InfoCircle } from '../../Shared/Icon'
import { useLocation } from 'react-router-dom'
import { useLanguage, AdBannersList as AdBannersListController } from '../../../../../index'
import { SideBar } from '../../Shared'
import { SearchField, Button, IconButton, AlertDialog, Skeleton } from '../../Shared/Product'
import { Switch } from '../../../styles'
import { BannerDetails } from '../BannerDetails'
import { addQueryToUrl, removeQueryToUrl } from '../../../utils'

import {
  Container,
  HeaderContainer,
  BannersHeader,
  BannersListWrapper,
  BannerItemWrapper,
  BannerTitleConatiner,
  BannerActionsWrapper,
  EnableWrapper,
  InfoWrapper,
  InfoContent,
  SearchBarWrapper,
  RightHeader
} from './styles'
import { useWindowSize } from '../../../hooks/useWindowSize'

const PageBannersUI = (props) => {
  const {
    title,
    bannerInfo,
    bannersListState,
    setMoveDistance,
    sitesState,
    actionState,
    handleSuccessUpdate,
    handleUpdateBanner,
    handleSuccessAdd,
    defaultPosition,
    handleSuccessDelete,
    aspectRatio,
    isSearhShow,
    showAspectRatioBox
  } = props

  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const { width } = useWindowSize()

  const [openItemsDetail, setOpenItemsDetail] = useState(false)
  const [selectedBanner, setSelectedBanner] = useState(null)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [searchValue, setSearchValue] = useState('')
  const [bannerMoveDistance, setBannerMoveDistance] = useState(0)
  const [isExpand, setIsExpand] = useState(false)

  const handleOpenBannerItemsDetail = (e, banner, isInitialRender) => {
    const isInvalid = e?.target?.closest('.banner-enabled')
    if (isInvalid) return
    setSelectedBanner(banner)
    setOpenItemsDetail(true)
    setMoveDistance(500)
    if (banner && !isInitialRender) {
      addQueryToUrl({ banner: banner?.id })
    }
  }

  const handleCloseDetail = () => {
    setMoveDistance(0)
    setOpenItemsDetail(false)
    setSelectedBanner(null)
    removeQueryToUrl(['banner'])
  }

  const expandSidebar = () => {
    const element = document.getElementById('sideSlider')
    if (isExpand) element.style.width = '500px'
    else element.style.width = 'var(--app-width, 100vw)'
    setIsExpand(prev => !prev)
  }

  useEffect(() => {
    if (!actionState?.error || actionState.loading) return
    setAlertState({
      open: true,
      content: actionState?.error
    })
  }, [actionState])

  useEffect(() => {
    setSearchValue('')
    setMoveDistance(0)
    setOpenItemsDetail(false)
    setSelectedBanner(null)
  }, [defaultPosition])

  useEffect(() => {
    if (openItemsDetail) setIsExpand(false)
  }, [openItemsDetail])

  useEffect(() => {
    if (bannersListState.loading) return
    const bannerId = query.get('banner')
    if (bannerId) {
      const initBanner = bannersListState.banners.find(banner => banner.id === Number(bannerId))
      if (initBanner) {
        handleOpenBannerItemsDetail(null, initBanner, true)
      }
    }
  }, [bannersListState.loading])

  return (
    <>
      <Container>
        <HeaderContainer>
          <div>
            <h1>{title}</h1>
            <InfoWrapper>
              <IconButton
                icon={InfoCircle}
                label={t('INFORMATION', 'Information')}
              />
              <InfoContent>{bannerInfo}</InfoContent>
            </InfoWrapper>
          </div>
          <RightHeader>
            {width > 576 && !openItemsDetail && (
              <IconButton
                icon={isExpand ? ArrowsAngleContract : ArrowsAngleExpand}
                label={isExpand ? t('COLLAPSE', 'Collapse') : t('EXPAND', 'Expand')}
                onClick={expandSidebar}
              />
            )}
          </RightHeader>
        </HeaderContainer>

        {isSearhShow && (
          <SearchBarWrapper>
            <SearchField
              value={searchValue}
              onChange={setSearchValue}
              label={t('SEARCH', 'Search')}
              placeholder={t('SEARCH', 'Search')}
              clearLabel={t('CLEAR_SEARCH', 'Clear search')}
            />
          </SearchBarWrapper>
        )}

        <BannersHeader>
          {t('BANNERS', 'Banners')}
        </BannersHeader>
        <BannersListWrapper aria-busy={bannersListState.loading}>
          {bannersListState.loading
            ? (
                [...Array(10).keys()].map(i => (
              <BannerItemWrapper key={i}>
                <BannerTitleConatiner>
                  <Skeleton size='calc(var(--od-space-10) * 2 + var(--od-space-5))' />
                </BannerTitleConatiner>
                <BannerActionsWrapper>
                  <EnableWrapper>
                    <Skeleton size='calc(var(--od-space-10) * 2 + var(--od-space-5))' />
                  </EnableWrapper>
                  <Skeleton size='var(--od-space-5)' />
                </BannerActionsWrapper>
              </BannerItemWrapper>
                ))
              )
            : (
                bannersListState.banners.filter(item => item.name.toUpperCase().includes(searchValue.toUpperCase())).map(banner => (
              <BannerItemWrapper
                key={banner.id}
                active={selectedBanner?.id === banner.id}
                onClick={e => handleOpenBannerItemsDetail(e, banner)}
              >
                <BannerTitleConatiner>
                  {banner?.name}
                </BannerTitleConatiner>
                <BannerActionsWrapper>
                  <EnableWrapper className='banner-enabled'>
                    <span>{t('ENABLE', 'Enable')}</span>
                    <Switch
                      defaultChecked={banner.enabled}
                      onChange={enabled => handleUpdateBanner({ enabled }, banner.id)}
                    />
                  </EnableWrapper>
                  <ChevronRight />
                </BannerActionsWrapper>
              </BannerItemWrapper>
                ))
              )}
        </BannersListWrapper>
        {!bannersListState.loading && (
          <Button
            variant='primary'
            onClick={e => handleOpenBannerItemsDetail(e, {})}
          >
            {t('ADD_BANNER', 'Add banner')}
          </Button>
        )}
      </Container>

      {openItemsDetail && (
        <SideBar
          isBorderShow
          open={openItemsDetail}
          onClose={() => {
            handleCloseDetail()
            setBannerMoveDistance(0)
          }}
          moveDistance={bannerMoveDistance}
          defaultSideBarWidth={500 + bannerMoveDistance}
        >
          <BannerDetails
            banner={selectedBanner}
            sitesState={sitesState}
            handleSuccessUpdate={handleSuccessUpdate}
            handleSuccessAdd={handleSuccessAdd}
            handleSuccessDelete={handleSuccessDelete}
            onClose={() => handleCloseDetail()}
            defaultPosition={defaultPosition}
            aspectRatio={aspectRatio}
            showAspectRatioBox={showAspectRatioBox}
            setBannerMoveDistance={setBannerMoveDistance}
          />
        </SideBar>
      )}

      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        confirmLabel={t('ACCEPT', 'Accept')}
        closeLabel={t('CLOSE', 'Close')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
    </>
  )
}

export const PageBanners = (props) => {
  const bannersProps = {
    ...props,
    // redesign (row 6, P-5): PageBannersUI hands `sitesState` to BannerDetails
    loadSites: true,
    UIComponent: PageBannersUI
  }
  return <AdBannersListController {...bannersProps} />
}
