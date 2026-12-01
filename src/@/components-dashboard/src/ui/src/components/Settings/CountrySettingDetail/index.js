import { CircleAlert } from '../../Shared/Icon'
import React from 'react'
import { useLanguage } from '../../../../../index'
import { PasswordField, Skeleton, TextField, EmptyState } from '../../Shared/Product'
import { SettingsSelectUI } from '../SettingsSelectUI'

import {
  SettingsListContainer,
  FormContainer,
  SkeletonWrapper
} from './styles'

// The panel title (the country) is the Sheet's: the detail is only the fields of the country's configs.
export const CountrySettingDetail = (props) => {
  const {
    selectedCountryId,
    countryConfigState,
    handleChangeConfig
  } = props

  const [, t] = useLanguage()

  return (
    <>
      <SettingsListContainer>
        {
          countryConfigState.loading
            ? (
            <SkeletonWrapper>
              {[...Array(6).keys()].map(i => (
                <div key={i}>
                  <Skeleton size='40%' />
                  <Skeleton block='var(--od-x-control-height)' />
                </div>
              ))}
            </SkeletonWrapper>
              )
            : (
            <div>
              <FormContainer>
                {
                  countryConfigState.configs.length > 0 && countryConfigState.configs.map((config, i) => (
                    <div key={i}>
                      {
                        config.type === 1 && (
                          <TextField
                            label={config?.name ?? ''}
                            defaultValue={config?.value}
                            onChange={(value) => handleChangeConfig(value, selectedCountryId, config?.id)}
                            placeholder={config?.name}
                          />
                        )
                      }
                      {
                        config.type === 2 && (
                          <SettingsSelectUI
                            config={config}
                            defaultValue={config?.value}
                            handleSelectChange={(value) => handleChangeConfig(value, selectedCountryId, config?.id)}
                          />
                        )
                      }
                      {
                        config.type === 7 && (
                          <PasswordField
                            label={config?.name ?? ''}
                            defaultValue={config?.value}
                            onChange={(value) => handleChangeConfig(value, selectedCountryId, config?.id)}
                            placeholder={config?.name}
                            showLabel={t('SHOW', 'Show')}
                            hideLabel={t('HIDE', 'Hide')}
                          />
                        )
                      }
                    </div>
                  ))
                }
              </FormContainer>
            </div>
              )
        }
        {
          !countryConfigState.loading && countryConfigState.error && (
            <EmptyState icon={CircleAlert} tone='error' title={t('NOT_FOUND_CONFIG', 'Sorry, we couldn\'t find the config.')} />
          )
        }
      </SettingsListContainer>
    </>
  )
}
