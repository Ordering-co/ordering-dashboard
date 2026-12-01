import React from 'react'
import { useLanguage } from '../../../../../index'
import { Button, Field, Switch, TextField } from '../../Shared/Product'
import { CitySelector } from '../../Shared'
import { CountrySelector } from '../CountrySelector'

import {
  ZoneDropdownDetailsContainer,
  Header,
  CitySelectorWrapper
} from './styles'

// `hideHeader`: the host (DropdownOptionList's Sheet) already titles the form, so only the switch stays.
export const ZoneDropdownDetails = (props) => {
  const {
    zoneDropdown,
    cities,
    countries,
    handleChangesState,
    handleSaveZone,
    changesState,
    handleAddZone,
    hideHeader
  } = props
  const [, t] = useLanguage()

  return (
    <>
      <ZoneDropdownDetailsContainer>
        {(!hideHeader || zoneDropdown) && (
          <Header>
            {!hideHeader && <h1>{t('NEIGHBORHOOD_SETTINGS', 'Zones settings')}</h1>}
            {zoneDropdown && (
              <Switch
                defaultChecked={zoneDropdown.enabled}
                onCheckedChange={enabled => handleChangesState('enabled', enabled)}
              >
                {t('ENABLE', 'Enable')}
              </Switch>
            )}
          </Header>
        )}
        <TextField
          label={t('NAME', 'Name')}
          value={changesState?.name || zoneDropdown?.name || ''}
          placeholder={t('NAME', 'Name')}
          autoComplete='off'
          onChange={value => handleChangesState('name', value)}
        />
        <Field label={t('COUNTRY', 'Country')}>
          <CountrySelector
            defaultValue={changesState?.country_id || parseInt(zoneDropdown?.city?.country_id)}
            countries={countries}
            handleChangeCountry={val => handleChangesState('country_id', val)}
          />
        </Field>
        <Field label={t('CITY', 'City')}>
          <CitySelectorWrapper>
            <CitySelector
              isDefault
              defaultValue={parseInt(zoneDropdown?.city_id)}
              cities={cities}
              handleChangeCity={val => handleChangesState('city_id', val)}
            />
          </CitySelectorWrapper>
        </Field>
        <Button
          variant='primary'
          disabled={Object.keys(changesState).length === 0}
          onClick={() => zoneDropdown ? handleSaveZone() : handleAddZone()}
        >
          {zoneDropdown ? t('SAVE', 'Save') : t('ADD', 'Add')}
        </Button>
      </ZoneDropdownDetailsContainer>
    </>
  )
}
