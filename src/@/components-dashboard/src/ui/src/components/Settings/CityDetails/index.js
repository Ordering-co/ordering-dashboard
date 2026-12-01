import React from 'react'
import { useLanguage } from '../../../../../index'
import { Button, Field, Switch, TextField } from '../../Shared/Product'
import { CountrySelector } from '../CountrySelector'

import {
  CityDetailsContainer
} from './styles'

// The title («City settings») is the heading of the Sheet that holds this form.
export const CityDetails = (props) => {
  const {
    city,
    countries,
    handleChangesState,
    handleSaveCity,
    changesState,
    handleAddCity
  } = props
  const [, t] = useLanguage()

  return (
    <CityDetailsContainer>
      {city && (
        <Switch
          defaultChecked={city.enabled}
          onCheckedChange={enabled => handleChangesState('enabled', enabled)}
        >
          {t('ENABLE', 'Enable')}
        </Switch>
      )}
      <TextField
        label={t('NAME', 'Name')}
        value={changesState?.name || city?.name || ''}
        placeholder={t('NAME', 'Name')}
        autoComplete='off'
        onChange={value => handleChangesState('name', value)}
      />
      <Field label={t('COUNTRY', 'Country')}>
        <CountrySelector
          defaultValue={changesState?.country_id || parseInt(city?.country_id)}
          countries={countries}
          handleChangeCountry={val => handleChangesState('country_id', val)}
          isDisabled={!!city}
        />
      </Field>
      <Button
        variant='primary'
        disabled={Object.keys(changesState).length === 0}
        onClick={() => city ? handleSaveCity() : handleAddCity()}
      >
        {city ? t('SAVE', 'Save') : t('ADD', 'Add')}
      </Button>
    </CityDetailsContainer>
  )
}
