import React, { useState, useEffect } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useWindowSize } from '../../../hooks/useWindowSize'
import { useLanguage } from '../../../../../index'
import { Button, Dialog, IconButton, Skeleton, EmptyState } from '../../Shared/Product'
import { ArrowRight, CircleAlert, Info, Maximize2, Minimize2, X } from '../../Shared/Icon'
import { EmailSetting } from '../EmailSetting'
import { NotificationSetting } from '../NotificationSetting'
import { SettingsList } from '../SettingsList'
import {
  Container,
  DescriptionContent,
  DescriptionHeader,
  HeaderIcons,
  Content,
  CategoryName,
  Description,
  VideoContainer,
  MoreInfo,
  CategoryExtraContent,
  IframeWrapper,
  DialogFrame,
  SubCategoryWrapper,
  SkeletonWrapper
} from './styles'

// the icon set has no play glyph: the video's play button draws its own circle and triangle
const PlayCircle = () => (
  <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
    <circle cx='12' cy='12' r='10' />
    <polygon points='10 8 16 12 10 16 10 8' />
  </svg>
)

export const SettingsDetail = (props) => {
  const {
    open,
    onClose,
    onBasicSettingsRedirect,
    category,
    isUpdateConfig
  } = props

  const history = useHistory()
  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const { width } = useWindowSize()

  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [extraInfoOpen, setExtraInfoOpen] = useState(false)
  const [extraSubCatOpen, setExtraSubCatOpen] = useState(false)
  const [isExpand, setIsExpand] = useState(false)

  const actionSidebar = (value) => {
    setIsMenuOpen(value)

    if (!value) {
      props.onClose()
    }
  }

  const expandSidebar = () => {
    const element = document.getElementById('catDescription')
    if (isExpand) element.style.width = 'var(--od-x-store-panel)'
    else element.style.width = 'var(--app-width, 100vw)'
    setIsExpand(prev => !prev)
  }

  const toggleMainContent = () => {
    if (isMenuOpen) {
      if (width <= 500) {
        document.getElementById('catDescription').style.width = 'var(--app-width, 100vw)'
      } else {
        if ((extraInfoOpen || extraSubCatOpen) && width >= 1000) {
          document.getElementById('catDescription').style.width = 'var(--od-x-store-panel-wide)'
        } else {
          document.getElementById('catDescription').style.width = 'var(--od-x-store-panel)'
        }
      }
    }
  }

  useEffect(() => {
    toggleMainContent()
  }, [width])

  useEffect(() => {
    if (!open) return
    actionSidebar(true)
  }, [open])

  useEffect(() => {
    if (width < 1000) return
    if (extraInfoOpen || extraSubCatOpen) {
      document.getElementById('catDescription').style.width = 'var(--od-x-store-panel-wide)'
    } else {
      toggleMainContent()
    }
  }, [extraInfoOpen, extraSubCatOpen])

  const handleClose = () => {
    onClose()
    setIsMenuOpen(false)
    const vid = document.getElementById('categoryVideo')
    if (vid) vid.pause()
  }

  const playVideo = () => {
    const vid = document.getElementById('categoryVideo')
    vid.play()
  }

  const handleExtraOpen = (isMoreInfo, isInitialRender) => {
    if (isMoreInfo) {
      setExtraInfoOpen(true)
      setExtraSubCatOpen(false)
    } else {
      setExtraInfoOpen(false)
      setExtraSubCatOpen(true)
      if (!isInitialRender) {
        const category = query.get('category')
        history.replace(`${location.pathname}?category=${category}&more=settings`)
      }
    }
  }

  const onCloseSettingsList = () => {
    setExtraSubCatOpen(false)
    onBasicSettingsRedirect({ category: category.id })
  }

  useEffect(() => {
    if (category && !isUpdateConfig) {
      setExtraInfoOpen(false)
      setExtraSubCatOpen(false)
    }
  }, [category])

  const onCloseSidebar = (e) => {
    if (e.code === 'Escape' && width >= 1000) {
      props.onClose() && props.onClose()
    }
  }

  useEffect(() => {
    if (!open) return
    document.addEventListener('keydown', onCloseSidebar)
    return () => document.removeEventListener('keydown', onCloseSidebar)
  }, [open])

  useEffect(() => {
    const more = query.get('more')
    if (more === 'settings') {
      handleExtraOpen(false, true)
    }
  }, [])

  return (
    <Container
      id='catDescription'
    >
      <DescriptionContent>
        <DescriptionHeader>
          <HeaderIcons>
            {category?.support_url && (
              <IconButton icon={Info} label={t('MORE_INFO', 'More info')} onClick={() => handleExtraOpen(true)} />
            )}
            <IconButton
              icon={X}
              label={t('CLOSE', 'Close')}
              onClick={handleClose}
            />
          </HeaderIcons>
        </DescriptionHeader>
        {
          !category && (
            <SkeletonWrapper className='odc-root' aria-busy='true'>
              <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
              <Skeleton size='var(--od-space-9)' block='var(--od-space-5)' />
              <Skeleton block='var(--od-space-4)' />
              <Skeleton block='var(--od-space-6)' />
              <Skeleton size='var(--od-x-map-edit)' block='var(--od-x-wizard-map)' />
              <Skeleton block='var(--od-space-4)' />
            </SkeletonWrapper>
          )
        }
        {category && Object.keys(category).length > 0 && (
          <Content>
            <CategoryName>
              <p>{category.name}</p>
              {width > 576 && !extraInfoOpen && !extraSubCatOpen && (
                <IconButton
                  icon={isExpand ? Minimize2 : Maximize2}
                  label={isExpand ? t('COLLAPSE', 'Collapse') : t('EXPAND', 'Expand')}
                  onClick={expandSidebar}
                />
              )}
            </CategoryName>
            <Description>{category?.description}</Description>
            {
              category?.more_info && <MoreInfo>{t('MORE_INFO', 'More info')}</MoreInfo>
            }
            {category?.video && (
              <VideoContainer>
                <button type='button' className='od-glyph-overlay' aria-label={t('PLAY_VIDEO', 'Play video')} onClick={playVideo}>
                  <PlayCircle />
                </button>
                <video muted id='categoryVideo' className='w-100 custom-video' playsInline>
                  <source src={category.video} type='video/mp4' />
                  <source src={category.video} type='video/webm' />
                </video>
              </VideoContainer>
            )}
            <Button className='all-setting' variant='primary' size='lg' iconEnd={ArrowRight} onClick={() => handleExtraOpen(false)}>
              {t('SETTINGS', 'All settings')}
            </Button>
          </Content>
        )}
      </DescriptionContent>
      {extraInfoOpen && category.support_url && (
        <>
          {width >= 1000
            ? (
            <CategoryExtraContent>
              <IconButton
                icon={X}
                label={t('CLOSE', 'Close')}
                onClick={() => setExtraInfoOpen(false)}
              />
              <IframeWrapper dangerouslySetInnerHTML={{ __html: `<iframe src=${category.support_url} style="inline-size: 100%; block-size: 100%;" />` }} />
            </CategoryExtraContent>
              )
            : (
            <>
              <Dialog
                open
                size='lg'
                title={t('MORE_INFO', 'More info')}
                closeLabel={t('CLOSE', 'Close')}
                onOpenChange={() => setExtraInfoOpen(false)}
              >
                <DialogFrame>
                  <IframeWrapper dangerouslySetInnerHTML={{ __html: `<iframe src=${category.support_url} style="inline-size: 100%; block-size: 100%;" />` }} />
                </DialogFrame>
              </Dialog>
            </>
              )}
        </>
      )}

      {extraSubCatOpen && (
        <>
          {width >= 1000
            ? (
            <CategoryExtraContent>
              <IconButton
                icon={X}
                label={t('CLOSE', 'Close')}
                onClick={onCloseSettingsList}
              />
              <SubCategoryWrapper>
                {(category?.key === 'email_configs') && (
                  <EmailSetting
                    {...props}
                    category={category}
                    onCloseSettingsList={onCloseSettingsList}
                  />
                )}
                {category?.key === 'notification' && (
                  <NotificationSetting
                    {...props}
                    category={category}
                    onCloseSettingsList={onCloseSettingsList}
                  />
                )}
                {(category?.key !== 'email_configs' && category?.key !== 'notification') && (
                  <SettingsList
                    {...props}
                    category={category}
                    onCloseSettingsList={onCloseSettingsList}
                  />
                )}
              </SubCategoryWrapper>
            </CategoryExtraContent>
              )
            : (
            <>
              <Dialog
                open
                size='lg'
                title={category?.name ?? t('SETTINGS', 'All settings')}
                closeLabel={t('CLOSE', 'Close')}
                onOpenChange={onCloseSettingsList}
              >
                <SubCategoryWrapper>
                  {(category?.key === 'email_configs') && (
                    <EmailSetting
                      {...props}
                      category={category}
                      onCloseSettingsList={onCloseSettingsList}
                    />
                  )}
                  {category?.key === 'notification' && (
                    <NotificationSetting
                      {...props}
                      category={category}
                      onCloseSettingsList={onCloseSettingsList}
                    />
                  )}
                  {(category?.key !== 'email_configs' && category?.key !== 'notification') && (
                    <SettingsList
                      {...props}
                      category={category}
                      onCloseSettingsList={onCloseSettingsList}
                    />
                  )}
                </SubCategoryWrapper>
              </Dialog>
            </>
              )}
        </>
      )}

      {extraInfoOpen && !category.support_url && (
        <EmptyState icon={CircleAlert} title={t('NOT_FOUND_SUPPORTURL', 'Sorry, we couldn\'t find the support url.')} action={<Button variant='primary' onClick={handleClose}>{t('PROFILE_CATEGORY_REDIRECT', 'Go to Category')}</Button>} />
      )}
    </Container>
  )
}
