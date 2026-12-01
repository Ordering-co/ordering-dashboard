import { TextField } from '../../../Shared/Product/Field'
import React from 'react'
import { useLanguage, useConfig, GoogleAutocompleteInput, GoogleMapsMap } from '../../../../../../index'
import {
  BusinessDetailsContainer,
  ContentWrapper,
  FormControl,
  WrapperMap,
  GoogleMapContainer
} from './styles'
import { SecondSelect } from '../../../../styles'
import { BUSINESS_VERTICALS } from '../../../../../../constants/school'
import { isDashboardFeatureEnabled, stringToSlug } from '../../../../utils'

export const BusinessDetails = (props) => {
  const {
    formState,
    handleChangeAddress,
    handleChangeInput,
    addressKey,
    addressOnly = false,
    disabled,
    handleChangeCenter
  } = props

  const [, t] = useLanguage()
  const [{ configs }] = useConfig()

  const googleMapsApiKey = configs?.google_maps_api_key?.value
  const googleMapsControls = {
    defaultZoom: 15,
    zoomControl: true,
    streetViewControl: false,
    fullscreenControl: false,
    mapTypeId: 'roadmap', // 'roadmap', 'satellite', 'hybrid', 'terrain'
    mapTypeControl: false,
    ...(addressOnly && { isMarkerDraggable: !disabled }),
    mapTypeControlOptions: {
      mapTypeIds: ['roadmap', 'satellite']
    }
  }

  const location = formState?.changes?.location

  const addressMapKey = !location ? 'unconfirmed' : location.lat === 0 || location.lng === 0 ? `${location.lat}:${location.lng}` : 'confirmed'

  const defaultPosition = { lat: 40.77473399999999, lng: -73.9653844 }

  return (
    <BusinessDetailsContainer>
      {!addressOnly && <h2>{t('BUSINESS_DETAILS', 'Business details')}</h2>}
      <ContentWrapper>
        {!addressOnly && <FormControl>
          <TextField
            label={t('EXPORT_BUSINESS_NAME', 'Business Name')}
            required
            requiredLabel={t('REQUIRED', 'Required')}
            name='name'
            placeholder={t('NAME', 'Name')}
            value={formState?.changes?.name ?? ''}
            onChange={value => {
              handleChangeInput([{ name: 'name', value }, { name: 'slug', value: stringToSlug(value) }], true)
            }}
          />
        </FormControl>}
        {!addressOnly && isDashboardFeatureEnabled({ featureKey: 'schools', configs }) && (
          <FormControl>
            <label>{t('VERTICAL', 'Vertical')}</label>
            <SecondSelect
              defaultValue={formState?.changes?.vertical ?? 'store'}
              options={BUSINESS_VERTICALS.map((vertical) => ({
                value: vertical.value,
                content: t(`BUSINESS_VERTICAL_${vertical.value.toUpperCase()}`, vertical.name)
              }))}
              onChange={(value) => handleChangeInput([{ name: 'vertical', value }], true)}
            />
          </FormControl>
        )}
        <FormControl>
          <label htmlFor={addressOnly ? 'onboarding-business-address' : undefined}>{t('ADDRESS', 'Address')}</label>
          {googleMapsApiKey && (
            <GoogleAutocompleteInput
              key={addressKey}
              id={addressOnly ? 'onboarding-business-address' : undefined}
              managedLifecycle={addressOnly}
              disabled={addressOnly ? disabled : undefined}
              name='address'
              className='input-autocomplete'
              apiKey={googleMapsApiKey}
              placeholder={t('ADDRESS', 'Address')}
              onChangeAddress={(e) => {
                handleChangeAddress(e)
              }}
              onChange={(e) => {
                handleChangeInput(e)
              }}
              {...(addressOnly ? { value: formState?.changes?.address ?? '' } : { defaultValue: formState?.changes?.address ?? '' })}
              autoComplete='new-password'
              countryCode={configs?.country_autocomplete?.value || '*'}
            />
          )}
        </FormControl>
        <GoogleMapContainer>
          {configs?.google_maps_api_key?.value && (
            <WrapperMap>
              <GoogleMapsMap
                key={addressOnly ? `${addressMapKey}:${!!disabled}` : undefined}
                apiKey={configs?.google_maps_api_key?.value}
                location={formState?.changes?.location ?? (addressOnly ? { lat: 0, lng: 0 } : defaultPosition)}
                mapControls={addressOnly && !formState?.changes?.location ? { ...googleMapsControls, defaultZoom: 2 } : googleMapsControls}
                handleChangeCenter={addressOnly ? handleChangeCenter : undefined}
                onlyMarkerChangeCenter={addressOnly || undefined}
                isFitCenter={!addressOnly}
              />
            </WrapperMap>
          )}
        </GoogleMapContainer>
        {!addressOnly && <><FormControl>
          <TextField
            label={t('SLUG', 'Slug')}
            name='slug'
            placeholder={t('SLUG', 'Slug')}
            value={formState?.changes?.slug ?? ''}
            onChange={(_, event) => handleChangeInput(event)}
          />
        </FormControl>
        <FormControl noBottom>
          <TextField
            label={t('PHONE_NUMBER', 'Phone number')}
            name='cellphone'
            placeholder={t('PHONE_NUMBER', 'Phone number')}
            value={formState?.changes?.cellphone ?? ''}
            onChange={(_, event) => handleChangeInput(event)}
          />
        </FormControl></>}
      </ContentWrapper>
    </BusinessDetailsContainer>
  )
}
