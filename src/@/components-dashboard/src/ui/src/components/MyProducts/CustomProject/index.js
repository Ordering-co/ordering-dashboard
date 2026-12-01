import React from 'react'
import { Button, IconButton } from '../../Shared/Product'
import { Menu as MenuIcon } from '../../Shared/Icon'
import { useLanguage } from '../../../../../index'
import { useInfoShare } from '../../../contexts/InfoShareContext'
import { useTheme } from 'styled-components'
import {
  Container,
  HeaderTitleContainer,
  ContentLayout,
  TextWrapper,
  ImageBlock
} from './styles'

export const CustomProject = () => {
  const [, t] = useLanguage()
  const [{ isCollapse }, { handleMenuCollapse }] = useInfoShare()
  const theme = useTheme()

  return (
    <Container>
      <HeaderTitleContainer>
        {isCollapse && (
          <IconButton
            icon={MenuIcon}
            label={t('OPEN_MENU', 'Open menu')}
            onClick={() => handleMenuCollapse(false)}
          />
        )}
        <h1>{t('CUSTOM_PROJECT', 'Custom Project')}</h1>
      </HeaderTitleContainer>
      <ContentLayout>
        <TextWrapper>
          <h2>{t('CUSTOM_PROJECT', 'Custom Project')}</h2>
          <h4>{t('CREATE_TAILOR_MODE', 'Create the tailor-made solution your business requires.')}</h4>
          <p>{t('CUSTOM_PROJECT_DESC', 'Change the design of your Ordering Products, improve current functionality, or even create new software for your business, it\'s your call.')}</p>
          <Button type='submit' variant='link' onClick={() => window.open('https://www.ordering.co/contact/', '_blank', 'noopener,noreferrer')}>
            {t('CONTACT_US', 'Contact us')}
          </Button>
        </TextWrapper>
        <ImageBlock>
          <img src={theme.images.myProducts.customProject} alt='' />
        </ImageBlock>
      </ContentLayout>
    </Container>
  )
}
