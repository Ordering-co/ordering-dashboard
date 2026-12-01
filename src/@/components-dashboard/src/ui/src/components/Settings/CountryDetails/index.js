import React, { useState, useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { useLanguage } from '../../../../../index'
import { AlertDialog, Button, Switch, TextField } from '../../Shared/Product'
import { useHubFormReport } from '../SettingsHubForm/useHubFormReport'

import {
  Container,
  FormContainer
} from './styles'

export const CountryDetails = (props) => {
  const {
    country,
    handleUpdateCountry,
    handleAddCountry
  } = props

  const [, t] = useLanguage()
  const { handleSubmit, register, errors, control, reset, watch } = useForm()
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  // (owner decision 17): tell the Settings hub when the form holds a value other than the saved one, so its
  // «Discard your changes?» guard covers this panel too. `watch` is undefined until a field is registered: that is not a change.
  // After a save the list hands this panel the country with its new values, so the form is clean again.
  const typedName = watch('name')
  const typedCode = watch('code')
  const isDirty = (typeof typedName === 'string' && typedName !== (country?.name ?? '')) ||
    (typeof typedCode === 'string' && typedCode !== (country?.code ?? ''))
  useHubFormReport('places:country', { dirty: isDirty, saving: false })

  const onSubmit = (values) => {
    if (country) {
      handleUpdateCountry(country?.id, values)
    } else {
      handleAddCountry(values)
    }
  }

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      setAlertState({
        open: true,
        content: Object.values(errors).map((error) => error.message)
      })
    }
  }, [errors])

  useEffect(() => {
    reset()
  }, [country?.id])

  // The title («Country settings», «Add new country») is the heading of the Sheet that holds this form; the Sheet takes
  // the focus when it opens and gives it back to what opened it.
  return (
    <Container>
      {country && (
        <Switch
          defaultChecked={!!country?.enabled}
          onCheckedChange={enabled => handleUpdateCountry(country?.id, { enabled })}
        >
          {t('ENABLE', 'Enable')}
        </Switch>
      )}
      <FormContainer onSubmit={handleSubmit(onSubmit)}>
        <TextField
          label={t('NAME', 'Name')}
          name='name'
          ref={register({
            required: t(
              'VALIDATION_ERROR_REQUIRED',
              'Name is required'
            ).replace('_attribute_', t('NAME', 'Name'))
          })}
          defaultValue={country?.name ?? ''}
          autoComplete='off'
        />
        <Controller
          name='code'
          control={control}
          render={({ onChange, value }) => (
            <TextField
              label={t('CODE', 'Code')}
              name='code'
              value={value}
              autoComplete='off'
              onChange={val => onChange(val.toUpperCase())}
            />
          )}
          rules={{
            required: t(
              'VALIDATION_ERROR_REQUIRED',
              'Code is required'
            ).replace('_attribute_', t('CODE', 'Code')),
            minLength: {
              value: 2,
              message: t('ERROR_VERIFICATION_CODE_INVALID', 'The code is invalid')
            },
            maxLength: {
              value: 2,
              message: t('ERROR_VERIFICATION_CODE_INVALID', 'The code is invalid')
            }
          }}
          defaultValue={country?.code ?? ''}
        />
        <Button
          type='submit'
          variant='primary'
        >
          {country ? t('SAVE', 'Save') : t('ADD', 'Add')}
        </Button>
      </FormContainer>
      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
    </Container>
  )
}
