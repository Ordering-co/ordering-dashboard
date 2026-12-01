import React from 'react'
import { Button, IconButton } from '../../Shared/Product'
import { Menu as MenuIcon, Info as InfoCircle } from '../../Shared/Icon'
import { useLanguage, useSession } from '../../../../../index'
import { useInfoShare } from '../../../contexts/InfoShareContext'
import { MarketingSearch } from '../MarketingSearch'

import {
  CampaignHeaderContainer,
  HeaderSection,
  HeaderTitle,
  TopRightSection,
  WrapperSearch,
  InfoWrapper,
  InfoContent
} from './styles'

export const CampaignHeader = (props) => {
  const {
    searchValue,
    paginationProps,
    handleChangeSearch,
    handleOpenDetail,
    getCampaignList
  } = props

  const [, t] = useLanguage()
  const [sessionState] = useSession()
  const [{ isCollapse }, { handleMenuCollapse }] = useInfoShare()

  const handleReloadCampaigns = () => {
    getCampaignList(paginationProps?.currentPage ?? 1, paginationProps?.pageSize ?? 10)
  }

  return (
    <CampaignHeaderContainer>
      <HeaderSection>
        {isCollapse && (
          <IconButton
            icon={MenuIcon}
            label={t('OPEN_MENU', 'Open menu')}
            onClick={() => handleMenuCollapse(false)}
          />
        )}
        <HeaderTitle>{t('CAMPAIGN', 'Campaign')}</HeaderTitle>
        {sessionState?.user?.level === 0 && (
          <InfoWrapper>
            <IconButton
              icon={InfoCircle}
              label={t('INFORMATION', 'Information')}
            />
            <InfoContent>
              {t('MARKETING_INFO', 'Create campaigns to reach your customer with news, offers and new products. Need help with the set-up? Contact our team here:')}
              <a href={'https://www.ordering.co/support/'} target='_blank' rel='noopener noreferrer'>{t('CUSTOMER_SUPPORT', 'Customer support')}</a>
            </InfoContent>
          </InfoWrapper>
        )}
      </HeaderSection>
      <TopRightSection>
        <WrapperSearch>
          <Button
            variant='secondary'
            onClick={() => handleReloadCampaigns()}
          >
            {t('REFRESH', 'Refresh')}
          </Button>
          <Button
            variant='secondary'
            onClick={() => handleOpenDetail({})}
          >
            {t('ADD_CAMPAIGN', 'Add Campaign')}
          </Button>
          <MarketingSearch search={searchValue} onSearch={handleChangeSearch} />
        </WrapperSearch>
      </TopRightSection>
    </CampaignHeaderContainer>
  )
}
