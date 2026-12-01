import React, { useEffect, useMemo, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { Skeleton } from '../../Shared/Product/Feedback'
import { Menu as MenuIcon, Settings } from '../../Shared/Icon'
import { useLanguage, useEvent, Settings as SettingsController } from '../../../../../index'
import { useInfoShare } from '../../../contexts/InfoShareContext'
import { IconButton } from '../../Shared/Product/Button'
import { SettingsDetail } from '../SettingsDetail'
import { SettingsList } from '../SettingsList'

import {
  Container,
  CategoryContainer,
  HeaderTitleContainer,
  LoyaltyItemWrapper,
  IconWrapper,
  LoyaltyItemContent
} from './styles'
import { learnOptionsValues } from '../../../utils'
import { LearnDropDown } from '../../Shared'

const FilterSettingsUI = (props) => {
  const {
    categoryList,
    allowOptions,
    pageURL,
    title,
    externalShowOption,
    closeSidebars,
    isShowOnlyList,
    isShowOnlyDetails,
    configsToHide
  } = props

  const [events] = useEvent()
  const [, t] = useLanguage()
  const [{ isCollapse }, { handleMenuCollapse }] = useInfoShare()

  const history = useHistory()
  const query = new URLSearchParams(useLocation().search)

  const [selectedCategory, setSelectedCategory] = useState(null)
  const [showDetail, setShowDetail] = useState(false)
  const [showOption, setShowOption] = useState(null)

  const learnOptions = learnOptionsValues([], t)

  // redesign D-81 (R-3): the details-only category keeps its identity between renders. The SettingsList controller puts
  // its configs back to the saved ones whenever `category.configs` changes, so a new filtered array on every render of the page
  // that holds this block wiped what the person had just typed (a re-render of the page reset the field, not the pending change).
  const detailsCategory = useMemo(() => ({
    ...categoryList?.categories[0],
    configs: categoryList?.categories[0]?.configs?.filter(config => !configsToHide?.includes(config.key))
  }), [categoryList?.categories, configsToHide])

  const handleOptionClick = (key, isInitialRender) => {
    setShowOption(key)
    if (!isInitialRender) {
      history.replace(`${location.pathname}?id=${key}`)
    }
  }
  const handleBackRedirect = () => {
    setShowDetail(false)
    setSelectedCategory(null)
    history.replace(`${location.pathname}`)
  }

  const onBasicSettingsRedirect = ({ category }) => {
    if (!category) {
      return events.emit('go_to_page', { page: pageURL, replace: true })
    }
    if (category) {
      events.emit('go_to_page', {
        page: pageURL,
        search: `?category=${category}`,
        replace: true
      })
    }
  }

  const handleOpenSetting = (category, initialRender) => {
    closeSidebars && closeSidebars()
    if (Array.isArray(configsToHide) && Array.isArray(category?.configs) && configsToHide.length) {
      const configs = category?.configs?.filter((config) => (!configsToHide.includes(config?.key)))
      category.configs = configs
    }
    setSelectedCategory(category)
    setShowOption(category.key)
    setShowDetail(true)
    if (!initialRender) {
      history.replace(`${location.pathname}?category=${category?.id}`)
    }
  }

  useEffect(() => {
    const id = query.get('id')
    if (id) {
      handleOptionClick(id, true)
    }
  }, [])

  useEffect(() => {
    if (categoryList.loading) return
    const categoryId = query.get('category')
    if (categoryId) {
      const categorySelected = categoryList?.categories.find(item => item?.id === parseInt(categoryId))
      if (categorySelected) {
        handleOpenSetting(categorySelected, true)
      }
    }
  }, [categoryList.loading])

  useEffect(() => {
    if (externalShowOption) {
      setShowDetail(false)
    }
  }, [externalShowOption])

  return (
    <>
      {!isShowOnlyList
        ? (
          <>
            {isShowOnlyDetails
              ? (
                <SettingsList
                  {...props}
                  category={detailsCategory}
                  onCloseSettingsList={() => (null)}
                  isRemoveGeneralTitle
                />
                )
              : (
                <Container>
                  <HeaderTitleContainer>
                    {isCollapse && (
                      <IconButton
                        icon={MenuIcon}
                        label={t('MENU', 'Menu')}
                        onClick={() => handleMenuCollapse(false)}
                      />
                    )}
                    <h1>{title ?? t('CONFIG', 'Config')}
                    </h1>
                    <LearnDropDown
                      learnOptions={learnOptions}
                    />
                  </HeaderTitleContainer>
                  <CategoryContainer aria-busy={!!categoryList?.loading}>
                    {!categoryList?.loading && (
                      <>
                        {categoryList?.categories?.filter(item => (allowOptions.includes(item.key) || allowOptions.length === 0)).map(setting => (
                          <LoyaltyItemWrapper
                            key={setting?.id}
                            onClick={() => handleOpenSetting(setting)}
                          >
                            <IconWrapper>
                              {setting?.image ? <img src={setting?.image} /> : <Settings />}
                            </IconWrapper>
                            <LoyaltyItemContent>
                              <h5>{setting?.name}</h5>
                              <p>{setting?.description}</p>
                            </LoyaltyItemContent>
                          </LoyaltyItemWrapper>
                        ))}
                      </>
                    )}

                    {categoryList?.loading && (
                      <>
                        {[...Array(2).keys()].map(i => (
                          <LoyaltyItemWrapper
                            key={i}
                          >
                            <IconWrapper>
                              <Skeleton size='var(--od-x-avatar)' block='var(--od-x-avatar)' shape='box' />
                            </IconWrapper>
                            <LoyaltyItemContent>
                              <h5><Skeleton size='var(--od-x-sk-meta)' block='var(--od-space-4)' /></h5>
                              <p><Skeleton block='var(--od-x-skeleton-line)' /> <Skeleton block='var(--od-x-skeleton-line)' /></p>
                            </LoyaltyItemContent>
                          </LoyaltyItemWrapper>
                        ))}
                      </>
                    )}
                  </CategoryContainer>
                </Container>
                )
            }
          </>
          )
        : (
          <>
            {!categoryList?.loading && (
              <>
                {categoryList?.categories?.filter(item => (allowOptions.includes(item.key) || allowOptions.length === 0)).map(setting => (
                  <LoyaltyItemWrapper
                    key={setting?.id}
                    onClick={() => handleOpenSetting(setting)}
                  >
                    <IconWrapper>
                      {setting?.image ? <img src={setting?.image} /> : <Settings />}
                    </IconWrapper>
                    <LoyaltyItemContent>
                      <h5>{setting?.name}</h5>
                      <p>{setting?.description}</p>
                    </LoyaltyItemContent>
                  </LoyaltyItemWrapper>
                ))}
              </>
            )}

            {categoryList?.loading && (
              <>
                {[...Array(2).keys()].map(i => (
                  <LoyaltyItemWrapper
                    key={i}
                  >
                    <IconWrapper>
                      <Skeleton size='var(--od-x-avatar)' block='var(--od-x-avatar)' shape='box' />
                    </IconWrapper>
                    <LoyaltyItemContent>
                      <h5><Skeleton size='var(--od-x-sk-meta)' block='var(--od-space-4)' /></h5>
                      <p><Skeleton block='var(--od-x-skeleton-line)' /> <Skeleton block='var(--od-x-skeleton-line)' /></p>
                    </LoyaltyItemContent>
                  </LoyaltyItemWrapper>
                ))}
              </>
            )}
          </>
          )}

      {showDetail && (allowOptions.includes(showOption) || allowOptions.length === 0) && (
        <SettingsDetail
          {...props}
          open={showDetail}
          category={selectedCategory}
          onClose={handleBackRedirect}
          onBasicSettingsRedirect={onBasicSettingsRedirect}
        />
      )}
    </>
  )
}

export const FilterSettings = (props) => {
  const filterSettingsProps = {
    ...props,
    UIComponent: FilterSettingsUI
  }

  return (
    <SettingsController {...filterSettingsProps} />
  )
}
