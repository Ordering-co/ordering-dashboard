import React from 'react'
import { useLanguage } from '../../../../../index'
import { Button, TextField } from '../../Shared/Product'
import { Container } from './styles'

export const ProductOptionExternalId = (props) => {
  const { value, handleChange, handleUpdate } = props
  const [, t] = useLanguage()

  return (
    <Container>
      <TextField
        label={t('EXTERNAL_ID', 'External ID')}
        defaultValue={value || ''}
        placeholder={t('EXTERNAL_ID', 'External ID')}
        onChange={(newValue) => handleChange(newValue)}
      />
      <Button variant='primary' onClick={handleUpdate}>
        {t('UPDATE', 'Update')}
      </Button>
    </Container>
  )
}
