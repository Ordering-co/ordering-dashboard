import React from 'react'

import { useLanguage } from '../../../../../index'
import { Button } from '../Product/Button'
import { ContactButton, Container, WrapperButton } from './outbound-link-styles'

const PERSONALIZATION_URL = 'https://orderingco.typeform.com/to/qHPQtU'

export const Personalization = (props) => {
  const {
    isShowTitle
  } = props
  const [, t] = useLanguage()
  return (
    <Container>
      {isShowTitle && (
        <h1>{t('PERSONALIZATION', 'Personalization')}</h1>
      )}
      <p>
        {t('PERSONALIZATION_TITLE', 'If you are looking for something  special for your Ordering.co Solution')},
        <a
          className='od-outbound-link'
          data-outbound-link-slot='personalization-link'
          href={PERSONALIZATION_URL}
          target='_blank'
          rel='noopener noreferrer'
        >
          {t('SEND_US_SPECIAL_WISH', 'send us your special wish.')}
        </a>
      </p>
      <WrapperButton>
        <ContactButton
          as={Button}
          type='submit'
          variant='link'
          onClick={() => window.open(PERSONALIZATION_URL, '_blank', 'noopener,noreferrer')}
        >
          {t('CONTACT_US', 'Contact us')}
        </ContactButton>
      </WrapperButton>
    </Container>
  )
}
