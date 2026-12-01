import React, { useEffect, useState } from 'react'
import { IconButton, Skeleton } from '../../Shared/Product'
import { Minimize2 as ArrowsAngleContract, Maximize2 as ArrowsAngleExpand } from '../../Shared/Icon'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage, RewardsPrograms as RewardsProgramsController } from '../../../../../index'
import { PointsWalletBusinessDetail } from '../PointsWalletBusinessDetail'
import { PointsWalletBusinessList } from '../PointsWalletBusinessList'
import { useWindowSize } from '../../../hooks/useWindowSize'
import {
  Container,
  Title,
  Tabs,
  Tab,
  Header,
  SkeletonWrapper
} from './styles'

const WalletUI = (props) => {
  const {
    handleParentSidebarMove,
    pointWallet,
    handleUpdatePointsWallet,
    moveDistance,
    loyaltyPlanList,
    title
  } = props

  const history = useHistory()
  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const { width } = useWindowSize()

  const [selectedOption, setSelectedOption] = useState('general')
  const [selectedBusinessList, setSelectedBusinessList] = useState([])
  const [isExpand, setIsExpand] = useState(false)

  const walletOptionList = [
    { key: 'general', name: t('GENERAL', 'General') },
    { key: 'business', name: t('BUSINESSES', 'Businesses') }
  ]

  const expandSidebar = () => {
    const element = document.getElementById('loyaltyWallet')
    if (isExpand) element.style.width = '550px'
    else element.style.width = 'var(--app-width, 100vw)'
    setIsExpand(prev => !prev)
  }

  useEffect(() => {
    if (selectedOption !== 'business') handleParentSidebarMove(0)
  }, [selectedOption])

  const handleTabClick = (tab, isInitialRender) => {
    setSelectedOption(tab)
    if (!isInitialRender) {
      const id = query.get('id')
      history.replace(`${location.pathname}?id=${id}&tab=${tab}`)
    }
  }

  useEffect(() => {
    if (loyaltyPlanList?.loading) return
    const tab = query.get('tab')
    if (tab) {
      handleTabClick(tab, true)
    } else {
      handleTabClick(selectedOption)
    }
  }, [loyaltyPlanList?.loading])

  return (
    <Container aria-busy={loyaltyPlanList?.loading}>
      <Header>
        <Title>{title}</Title>
        {width > 576 && moveDistance === 0 && (
          <IconButton
            icon={isExpand ? ArrowsAngleContract : ArrowsAngleExpand}
            label={isExpand ? t('COLLAPSE', 'Collapse') : t('EXPAND', 'Expand')}
            onClick={expandSidebar}
          />
        )}
      </Header>
      <Tabs>
        {walletOptionList.map(option => (
          <Tab
            as='button'
            type='button'
            key={option.key}
            active={selectedOption === option.key}
            aria-pressed={selectedOption === option.key}
            onClick={() => handleTabClick(option.key)}
          >
            {option.name}
          </Tab>
        ))}
      </Tabs>
      {loyaltyPlanList?.loading
        ? (
        <SkeletonWrapper>
          <h1>
            <Skeleton size='calc(var(--od-space-10) * 3 + var(--od-space-8))' block='var(--od-space-5)' />
          </h1>
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} />
          ))}
        </SkeletonWrapper>
          )
        : (
        <>
          {selectedOption === 'general' && (
            <div>
              <PointsWalletBusinessDetail
                loyaltyPlanList={loyaltyPlanList}
                walletData={pointWallet}
                handleUpdatePointsWallet={handleUpdatePointsWallet}
                selectedBusinessList={selectedBusinessList}
              />
            </div>
          )}
          {selectedOption === 'business' && (
            <div>
              <PointsWalletBusinessList
                {...props}
                setSelectedBusinessList={setSelectedBusinessList}
                isCloseBusinessDetails={selectedOption !== 'business'}
              />
            </div>
          )}
        </>
          )}
    </Container>
  )
}

export const Wallet = (props) => {
  const walletProps = {
    ...props,
    UIComponent: WalletUI
  }
  return <RewardsProgramsController {...walletProps} />
}
