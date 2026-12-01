import React, { useId, useState } from 'react'
import {
  useLanguage,
  WhiteLabelCustomDomain as WhiteLabelCustomDomainController
} from '../../../../../index'
import { AlertDialog, Button, TextField } from '../../Shared/Product'
import {
  Container,
  FormControl,
  ButtonGroup,
  TitleWrapper
} from '../CustomDomain/styles'
import { CUSTOM_DOMAIN_CNAME } from '../CustomDomain/constants'

const WhiteLabelCustomDomainUI = (props) => {
  const {
    handleChangeFormState,
    formState,
    onClose,
    handleChangeCustomDomain,
    hideTitle
  } = props

  const [, t] = useLanguage()

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const domainInputId = useId()

  const handleSubmit = () => {
    const errors = []
    if (!formState?.changes?.domain) {
      errors.push(t('VALIDATION_ERROR_REQUIRED', 'Name is required').replace('_attribute_', t('DOMAIN', 'Domain')))
    }
    if (formState?.changes?.domain &&
      !formState?.changes?.domain.match(/^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/i)) {
      errors.push(t('VALIDATION_ERROR_DOMAIN', 'The domain is not valid'))
    }

    if (errors.length === 0) {
      handleChangeCustomDomain()
    } else {
      setAlertState({ open: true, content: errors })
    }
  }

  const closeAlert = () => {
    setAlertState({ open: false, content: [] })
  }

  return (
    <>
      <Container>
        {/* redesign J5 row 52: the sections editor shows it in a Dialog that already carries the title */}
        {!hideTitle && <h1>{t('CUSTOM_DOMAIN', 'Custom domain')}</h1>}
        <FormControl>
          <TitleWrapper>
            <label htmlFor={domainInputId}>{t('DOMAIN', 'Domain')}</label>
          </TitleWrapper>
          <span>{t('CUSTOM_DOMAIN_CNAME_TARGET', 'Please make sure your DNS CNAME points to _target_').replace('_target_', CUSTOM_DOMAIN_CNAME)}</span>
          <TextField
            id={domainInputId}
            aria-label={t('DOMAIN', 'Domain')}
            placeholder='www.yourdomain.com'
            value={formState?.changes?.domain || ''}
            onChange={(value) => handleChangeFormState({ domain: value })}
          />
        </FormControl>
        <ButtonGroup>
          <Button
            size='lg'
            onClick={onClose}
          >
            {t('CANCEL', 'Cancel')}
          </Button>
          <Button
            size='lg'
            variant='primary'
            onClick={handleSubmit}
            disabled={formState?.loading}
          >
            {t('SAVE', 'Save')}
          </Button>
        </ButtonGroup>
      </Container>
      <AlertDialog
        open={alertState.open}
        title={t('ORDERING', 'Ordering.co')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={closeAlert}
      />
    </>
  )
}

export const WhiteLabelCustomDomain = (props) => {
  const whiteLabelCustomDomainProps = {
    ...props,
    UIComponent: WhiteLabelCustomDomainUI
  }
  return <WhiteLabelCustomDomainController {...whiteLabelCustomDomainProps} />
}
