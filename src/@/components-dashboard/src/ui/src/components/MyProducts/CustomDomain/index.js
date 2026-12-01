import React, { useEffect, useId, useRef, useState } from 'react'
import { useLanguage, useConfig, CustomDomain as CustomDomainController } from '../../../../../index'
import { SquareCheck as CheckedIcon, Square as UnCheckedIcon, Info, Copy, CircleCheck } from '../../Shared/Icon'
import { AlertDialog, Button, IconButton, TextField } from '../../Shared/Product'
import {
  Container,
  FormControl,
  ButtonGroup,
  CheckBoxWrapper,
  CustomDomainInfo,
  CustomDomainInfoContent,
  TitleWrapper,
  CnameNotifyRow
} from './styles'
import { COPY_FEEDBACK_DURATION_MS, CUSTOM_DOMAIN_CNAME } from './constants'

const CustomDomainUI = (props) => {
  const {
    handleChangeFormState,
    formState,
    onClose,
    handleChangeCustomDomain,
    disableDescriptionInfo,
    hideTitle // redesign ordering-website B4 (D7, OW-08): opt-in; a dialog around the form gives the title
  } = props

  const [, t] = useLanguage()
  const [{ configs }] = useConfig()

  const [showMapInput, setShowMapInput] = useState(false)
  const [googleMapKey, setGoogleMapKey] = useState('')
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [cnameCopied, setCnameCopied] = useState(false)
  const copyTimeoutRef = useRef(null)
  const domainInputId = useId()

  useEffect(() => () => {
    if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current)
  }, [])

  const handleCopyCname = () => {
    navigator.clipboard.writeText(CUSTOM_DOMAIN_CNAME)
    setCnameCopied(true)
    if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current)
    copyTimeoutRef.current = setTimeout(() => setCnameCopied(false), COPY_FEEDBACK_DURATION_MS)
  }

  const handleSubmit = () => {
    const errors = []
    if (!configs?.google_maps_api_key?.value && !(showMapInput && googleMapKey)) {
      errors.push(t('VALIDATION_ERROR_REQUIRED', 'Name is required').replace('_attribute_', t('GOOGLE_MAP_API_KEY', 'Google map api key')))
    }
    if (!formState?.changes?.domain) errors.push(t('VALIDATION_ERROR_REQUIRED', 'Name is required').replace('_attribute_', t('DOMAIN', 'Domain')))
    if (formState?.changes?.domain &&
      !formState?.changes?.domain.match(/^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/i)) {
      errors.push(t('VALIDATION_ERROR_DOMAIN', 'The domain is not valid'))
    }

    if (errors.length === 0) {
      const googleMapApiKey = showMapInput && googleMapKey
      handleChangeCustomDomain(googleMapApiKey)
    } else {
      setAlertState({ open: true, content: errors })
    }
  }

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const getCustomDomainNotifyMessage = () =>
    t('CUSTOM_DOMAIN_CNAME_TARGET', 'Please make sure your DNS CNAME points to _target_').replace('_target_', CUSTOM_DOMAIN_CNAME)

  return (
    <>
      <Container>
        {!hideTitle && <h1>{t('CUSTOM_DOMAIN', 'Custom domain')}</h1>}
        <FormControl>
          <TitleWrapper>
            <label htmlFor={domainInputId}>{t('DOMAIN', 'Domain')}</label>
            {!disableDescriptionInfo && (
              <CustomDomainInfo>
                <IconButton
                  icon={Info}
                  label={t('INFORMATION', 'Information')}
                  size='sm'
                />
                <CustomDomainInfoContent>
                  <span>{getCustomDomainNotifyMessage()}</span>
                </CustomDomainInfoContent>
              </CustomDomainInfo>
            )}
          </TitleWrapper>
          <CnameNotifyRow>
            <span>{getCustomDomainNotifyMessage()}</span>
            <IconButton
              className={cnameCopied ? 'copied' : undefined}
              icon={cnameCopied ? CircleCheck : Copy}
              // redesign ordering-website review R1-04: the copy button had no name
              label={t('COPY_BUTTON', 'Copy')}
              size='sm'
              onClick={handleCopyCname}
            />
          </CnameNotifyRow>
          <TextField
            id={domainInputId}
            aria-label={t('DOMAIN', 'Domain')}
            placeholder='www.yourdomain.com'
            value={formState?.changes?.domain || ''}
            onChange={(value) => handleChangeFormState({ domain: value })}
          />
        </FormControl>
        {!configs?.google_maps_api_key?.value && (
          <>
            <CheckBoxWrapper onClick={() => setShowMapInput(prev => !prev)}>
              {showMapInput ? <CheckedIcon className='active' /> : <UnCheckedIcon />}
              <span>{t('I_HAVE_GOOGLE_MAPS_KEY_WANT_SHARE_IT', 'I have my Google Maps API Key, I want to share it')}</span>
            </CheckBoxWrapper>
            {showMapInput && (
              <FormControl>
                <TextField
                  label={t('GOOGLE_MAP_API_KEY', 'Google map api key')}
                  value={googleMapKey}
                  onChange={(value) => setGoogleMapKey(value)}
                />
              </FormControl>
            )}
          </>
        )}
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

export const CustomDomain = (props) => {
  const customDomainProps = {
    ...props,
    UIComponent: CustomDomainUI
  }
  return <CustomDomainController {...customDomainProps} />
}
