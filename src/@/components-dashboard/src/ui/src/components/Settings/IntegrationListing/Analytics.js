import React, { useState, useEffect } from 'react'
import { useLanguage, useEvent, Settings as SettingsController } from '../../../../../index'
import { Settings } from '../../Shared/Icon'
import { SettingsDetail } from '../SettingsDetail'
import { useHistory, useLocation } from 'react-router-dom'
import { IntegrationCard, IntegrationCardSkeleton } from './IntegrationCard'
import './integration-listing.css'

const AnalyticsUI = (props) => {
  const {
    categoryList,
    showOption,
    setShowOption
  } = props

  const [, t] = useLanguage()
  const [events] = useEvent()

  const history = useHistory()
  const query = new URLSearchParams(useLocation().search)

  const allowOptions = ['facebook_pixel', 'segment', 'google']

  const [selectedCategory, setSelectedCategory] = useState(null)
  const [showDetail, setShowDetail] = useState(false)

  const handleBackRedirect = () => {
    setShowDetail(false)
    setSelectedCategory(null)
    history.replace(`${location.pathname}`)
  }

  const onBasicSettingsRedirect = ({ category }) => {
    if (!category) {
      return events.emit('go_to_page', { page: 'integrations', replace: true })
    }
    if (category) {
      events.emit('go_to_page', {
        page: 'integrations',
        search: `?category=${category}`,
        replace: true
      })
    }
  }

  const handleOpenSetting = (category, initialRender) => {
    setSelectedCategory(category)
    setShowOption('analytics')
    setShowDetail(true)
    if (!initialRender) {
      history.replace(`${location.pathname}?category=${category?.id}`)
    }
  }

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

  return (
    <section className='odc-int-section'>
      <h2>{t('ANALYTICS', 'Analytics')}</h2>
      {!categoryList?.loading && (
        <ul className='odc-int-list'>
          {categoryList?.categories?.filter(item => allowOptions.includes(item.key)).map(setting => (
            <IntegrationCard
              key={setting?.id}
              icon={<Settings />}
              title={setting?.name}
              description={setting?.description}
              onOpen={() => handleOpenSetting(setting)}
            />
          ))}
        </ul>
      )}
      {categoryList?.loading && (
        <ul className='odc-int-list'>
          {[...Array(2).keys()].map(i => (
            <IntegrationCardSkeleton key={i} />
          ))}
        </ul>
      )}
      {showDetail && showOption === 'analytics' && (
        <SettingsDetail
          {...props}
          open={showDetail}
          category={selectedCategory}
          onClose={handleBackRedirect}
          onBasicSettingsRedirect={onBasicSettingsRedirect}
        />
      )}
    </section>
  )
}

export const Analytics = (props) => {
  const paymentGatewayProps = {
    ...props,
    UIComponent: AnalyticsUI,
    settingsType: 'key_operation'
  }
  return <SettingsController {...paymentGatewayProps} />
}
