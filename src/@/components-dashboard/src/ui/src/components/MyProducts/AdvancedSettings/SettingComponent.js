import React from 'react'
import { useLanguage } from '../../../../../index'
import { Select } from '../../../styles/Select/FirstSelect'
import { ColorPicker } from '../../Shared'
import { TextField } from '../../Shared/Product'
import { HideCheckBox } from './HideCheckBox'
import { DEFAULT_SETTING_COLOR } from './themeDefaults'
import { ImageBox } from './ImageBox'
import {
  FormControl,
  SelectWrapper,
  Option
} from './styles'

export const SettingComponent = (props) => {
  const { settingList, handleUpdateThemeValue, advancedValues, themeStructure, noLabel, themeId } = props

  const [, t] = useLanguage()

  const deepFind = (obj, path) => {
    const paths = path.split('.')
    for (const key of paths) {
      if (obj.hasOwnProperty(key)) {
        obj = obj[key]
      } else {
        return undefined
      }
    }

    return obj
  }

  const getOptions = (path) => {
    const options = deepFind(themeStructure, [path, 'options'].join('.'))
    if (!options) return []
    const updatedOptions = options.map(option => ({ value: option, content: <Option>{t(option.toString().toUpperCase(), option)}</Option> }))
    return updatedOptions
  }

  return (
    <>
      {settingList.filter(setting => !setting.disabled).map((setting, i) => (
        <React.Fragment key={i}>
          {setting.type === 'hidden' && (
            <HideCheckBox
              handleUpdateThemeValue={handleUpdateThemeValue}
              setting={setting}
              initialCheck={deepFind(advancedValues, setting?.path)}
              noLabel={noLabel}
            />
          )}
          {setting.type === 'position' && (
            <FormControl>
              <label>{setting.name}</label>
              <SelectWrapper>
                <Select
                  options={getOptions(setting?.path)}
                  className='select'
                  defaultValue={deepFind(advancedValues, setting?.path)}
                  placeholder={t('SELECT_OPTION', 'Select an option')}
                  onChange={(value) => handleUpdateThemeValue(value, setting?.path)}
                />
              </SelectWrapper>
            </FormControl>
          )}
          {setting.type === 'image' && (
            <ImageBox
              title={setting.name}
              ratio='900 x 200 px'
              photo={deepFind(advancedValues, setting?.path)}
              path={setting?.path}
              themeId={themeId}
              handleChangePhoto={handleUpdateThemeValue}
            />
          )}
          {setting.type === 'color' && (
            <FormControl>
              <label>{setting.name}</label>
              <ColorPicker
                defaultColor={deepFind(advancedValues, setting?.path) || DEFAULT_SETTING_COLOR}
                onChangeColor={(color) => handleUpdateThemeValue(color, setting?.path)}
              />
            </FormControl>
          )}
          {setting.type === 'input' && (
            <FormControl>
              <TextField
                label={setting.name}
                defaultValue={deepFind(advancedValues, setting?.path)}
                onChange={(value) => handleUpdateThemeValue(value, setting?.path)}
                placeholder={setting.name}
              />
            </FormControl>
          )}
        </React.Fragment>
      ))}
    </>
  )
}
