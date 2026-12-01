import React from 'react'
import {
  useLanguage,
  LanguageSetting as LanguageSettingController
} from '../../../../../index'
import { Skeleton, Switch } from '../../Shared/Product'

import {
  LanguageDetailsContainer,
  FieldsWrapper,
  FieldContainer,
  RadioWrapper
} from './styles'

const LanguageSettingUI = (props) => {
  const {
    languageFiledsState,
    handleChangeFieldSetting
  } = props

  const [languageState, t] = useLanguage()

  // redesign (D4, M-02): the project default is saved with the Settings controller; the account selector no longer owns it.
  const handleSelectDefault = (field) => {
    if (field.default || !field.enabled) return
    handleChangeFieldSetting(field.id, { default: true })
  }

  return (
    <>
      <LanguageDetailsContainer>
        <h1>{t('LANGUAGES_SETTINGS', 'Languages settings')}</h1>
        <FieldsWrapper aria-busy={languageFiledsState?.loading ? 'true' : undefined}>
          <FieldContainer data-header>
            <div className='name'>{t('FIELD', 'Field')}</div>
            <div className='default'>{t('DEFAULT', 'Default')}</div>
            <div className='status'>{t('STATE', 'Status')}</div>
          </FieldContainer>
          {languageFiledsState?.loading
            ? (
                [...Array(20).keys()].map(i => (
              <FieldContainer key={i}>
                <div className='name'><Skeleton size='40%' /></div>
                <div className='default'>
                  <Skeleton shape='round' size='var(--od-x-icon-md)' block='var(--od-x-icon-md)' />
                </div>
                <div className='status'>
                  <Skeleton size='var(--od-x-switch-width)' block='var(--od-x-switch-height)' />
                </div>
              </FieldContainer>
                ))
              )
            : (
            <>
              {languageFiledsState.fields.map(field => (
                <FieldContainer key={field.id}>
                  <div className='name'>{field.name}</div>
                  <RadioWrapper
                    role='radio'
                    aria-checked={!!field.default}
                    aria-label={`${t('DEFAULT', 'Default')}: ${field.name}`}
                    className={field.default ? 'checked default' : 'default'}
                    onClick={() => handleSelectDefault(field)}
                    disabled={!field.enabled}
                  />
                  <div className='status'>
                    {/* each switch is named "Status: <language>".
                        the key changes after a failed save, which remounts the switch in its saved state. */}
                    <Switch
                      key={`${field.id}-${languageFiledsState.revisions?.[field.id] || 0}`}
                      label={`${t('STATE', 'Status')}: ${field.name}`}
                      defaultChecked={field.enabled}
                      // review r1 #1: the default no longer follows your own language, so it locks by itself.
                      disabled={field.default || languageState?.language?.id === field.id}
                      onCheckedChange={(val) => handleChangeFieldSetting(field.id, { enabled: val })}
                    />
                  </div>
                </FieldContainer>
              ))}
            </>
              )}
        </FieldsWrapper>
      </LanguageDetailsContainer>
    </>
  )
}
export const LanguageSetting = (props) => {
  const languageSettingProps = {
    ...props,
    UIComponent: LanguageSettingUI
  }
  return <LanguageSettingController {...languageSettingProps} />
}
