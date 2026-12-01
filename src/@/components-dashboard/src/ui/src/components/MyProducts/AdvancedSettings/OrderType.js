import React from 'react'
import { useLanguage } from '../../../../../index'
import { TextField } from '../../Shared/Product'
import {
  FormControl
} from './styles'
import { ImageBox } from './ImageBox'

export const OrderType = (props) => {
  const { path, typeValues, handleUpdateThemeValue, themesList } = props
  const [, t] = useLanguage()

  return (
    <>
      <FormControl>
        <TextField
          label={t('TITLE', 'Title')}
          placeholder={t('TITLE', 'Title')}
          defaultValue={typeValues?.title || ''}
          onChange={(value) => handleUpdateThemeValue(value, [path, 'title'].join('.'))}
        />
      </FormControl>
      <FormControl>
        <TextField
          label={t('DESCRIPTION', 'Description')}
          placeholder={t('DESCRIPTION', 'Description')}
          defaultValue={typeValues?.description || ''}
          onChange={(value) => handleUpdateThemeValue(value, [path, 'description'].join('.'))}
        />
      </FormControl>
      <FormControl>
        <TextField
          label={t('EXPORT_CALL_TO_ACTION', 'Call to action')}
          placeholder={t('EXPORT_CALL_TO_ACTION', 'Call to action')}
          defaultValue={typeValues?.call_to_action || ''}
          onChange={(value) => handleUpdateThemeValue(value, [path, 'call_to_action'].join('.'))}
        />
      </FormControl>
      <ImageBox
        title={t('ORDER_TYPE_IMAGE', 'Order type image')}
        ratio='1350 x 200 px'
        isBig
        photo={typeValues?.image}
        path='image'
        themeId={themesList?.themes?.[0]?.id}
        handleChangePhoto={(image) => handleUpdateThemeValue(image, [path, 'image'].join('.'))}
      />
    </>
  )
}
