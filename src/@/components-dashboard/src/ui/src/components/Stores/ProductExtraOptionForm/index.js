import React, { useState, useEffect, useRef } from 'react'
import { ExamineClick, DragAndDrop, useLanguage } from '../../../../../index'
import { Select } from '../../../styles/Select/FirstSelect'
import { Image as ImageIcon } from '../../Shared/Icon'
import { AlertDialog, Checkbox, Switch, TextField } from '../../Shared/Product'
import { useForm, Controller } from 'react-hook-form'

import {
  OptionContainer,
  OptionImage,
  UploadImageIconContainer,
  UploadImageIcon,
  OptionInfoContainer,
  OptionContent,
  InputWrapper,
  RightOptionContent,
  ActionsContainer,
  EnableWrapper,
  OptionSettings,
  OptionSettingItem,
  CheckboxWrapper,
  SelectboxGroup
} from './styles'

// One setting of the option (a checkbox that saves at once): it keeps its own checked state, as the uncontrolled legacy checkbox did.
const OptionSettingCheckbox = ({ name, checked: initial, onChange, children }) => {
  const [checked, setChecked] = useState(!!initial)
  return (
    <CheckboxWrapper>
      <Checkbox
        checked={checked}
        onCheckedChange={(next) => {
          setChecked(next)
          onChange(name, next)
        }}
      >
        {children}
      </Checkbox>
    </CheckboxWrapper>
  )
}

export const ProductExtraOptionForm = (props) => {
  const {
    optionState,
    optionChangesState,
    isMaxError,
    handleOptionFiles,
    handleChangeOptionInput,
    handleChangeOptionEnable,
    handleOptionSetting,
    conditionalOptions,
    conditionalSubOptions,
    conditionalOptionId,
    conditionalSubOptionId,
    handleChangeConditionalOption,
    handleChangeConditionalSubOption,
    handleUpdateOption
  } = props

  const [, t] = useLanguage()
  const { handleSubmit, errors, control, setValue } = useForm()

  const optionImageInputRef = useRef(null)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [timer, setTimer] = useState(null)

  const handleClickImage = () => {
    optionImageInputRef.current.click()
  }

  const handleMaxValidate = () => {
    const max = optionChangesState?.changes?.max ?? optionState?.option?.max
    const min = optionChangesState?.changes?.min ?? optionState?.option?.min

    if (parseFloat(min) <= parseFloat(max)) return true
    else {
      return t('ERROR_MATCH_MAX_DEFAULT_SUBOPTIONS', 'Max default suboptions length is less than preselected suboptions')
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
    if (!Object.keys(optionChangesState?.changes || {}).length) return
    if (optionChangesState?.changes?.image) {
      setValue('image', optionChangesState?.changes?.image)
    }
    clearTimeout(timer)
    const _timer = setTimeout(() => {
      handleSubmit(handleUpdateOption)()
    }, 500)
    setTimer(_timer)
  }, [optionChangesState?.changes])

  return (
    <OptionContainer
      onSubmit={handleSubmit(handleUpdateOption)}
    >
      <Controller
        name='image'
        control={control}
        render={({ onChange, value }) => (
          <OptionImage
            onClick={() => handleClickImage()}
          >
            <ExamineClick
              onFiles={files => handleOptionFiles(files, optionState?.option.id)}
              childRef={(e) => { optionImageInputRef.current = e }}
              accept='image/png, image/jpeg, image/jpg, image/webp'
              disabled={optionState.loading}
            >
              <DragAndDrop
                onDrop={dataTransfer => handleOptionFiles(dataTransfer.files, optionState?.option.id)}
                accept='image/png, image/jpeg, image/jpg, image/webp'
                disabled={optionState.loading}
              >
                {
                  optionChangesState?.result?.image
                    ? (<img src={optionChangesState?.result?.image} alt='sub option image' loading='lazy' />)
                    : optionChangesState?.changes?.image
                      ? (<img src={optionChangesState?.changes?.image} alt='product image' loading='lazy' />)
                      : optionState?.option?.image && (<img src={optionState?.option?.image} alt='product image' loading='lazy' />)
                }
                <UploadImageIconContainer>
                  <UploadImageIcon>
                    <ImageIcon />
                  </UploadImageIcon>
                </UploadImageIconContainer>
              </DragAndDrop>
            </ExamineClick>
          </OptionImage>
        )}
      />
      <OptionInfoContainer>
        <OptionContent>
          <InputWrapper primary noMargin>
            <Controller
              name='name'
              control={control}
              render={({ onChange, value }) => (
                <TextField
                  name='name'
                  label={t('OPTION_NAME', 'Option name')}
                  autoComplete='off'
                  value={value}
                  onChange={(next) => {
                    onChange(next)
                    handleChangeOptionInput({ target: { name: 'name', value: next } }, optionState.option?.id)
                  }}
                />
              )}
              defaultValue={optionState?.option.name}
              rules={{
                required: t('NAME_REQUIRED', 'The name is required.')
              }}
            />
          </InputWrapper>
          <RightOptionContent>
            <InputWrapper primary>
              <Controller
                name='min'
                control={control}
                render={({ onChange, value }) => (
                  <TextField
                    name='min'
                    label={t('MINIMUM', 'Minimum')}
                    autoComplete='off'
                    value={value}
                    onChange={(next) => {
                      onChange(next)
                      handleChangeOptionInput({ target: { name: 'min', value: next } }, optionState.option?.id)
                    }}
                    onKeyPress={(e) => {
                      if (!/^[0-9.]$/.test(e.key)) {
                        e.preventDefault()
                      }
                    }}
                  />
                )}
                defaultValue={optionState?.option?.min}
                rules={{
                  required: t('MIN_PURCHASED_REQUIRED', 'The min is required.'),
                  validate: handleMaxValidate
                }}
              />
            </InputWrapper>
            <InputWrapper primary isMaxError={isMaxError}>
              <Controller
                name='max'
                control={control}
                render={({ onChange, value }) => (
                  <TextField
                    name='max'
                    label={t('MAX', 'Max')}
                    value={value}
                    autoComplete='off'
                    onChange={(next) => {
                      onChange(next)
                      handleChangeOptionInput({ target: { name: 'max', value: next } }, optionState.option?.id)
                    }}
                    onKeyPress={(e) => {
                      if (!/^[0-9.]$/.test(e.key)) {
                        e.preventDefault()
                      }
                    }}
                  />
                )}
                defaultValue={optionState?.option?.max}
                rules={{
                  required: t('MAX_PURCHASED_REQUIRED', 'The max is required.')
                }}
              />
            </InputWrapper>
            <ActionsContainer top>
              <EnableWrapper>
                <span>{t('ENABLE', 'Enable')}</span>
                <Controller
                  name='enabled'
                  control={control}
                  render={({ onChange, value }) => (
                    <Switch
                      label={t('ENABLE', 'Enable')}
                      defaultChecked={optionState.option?.enabled}
                      onCheckedChange={enabled => {
                        onChange(enabled)
                        handleChangeOptionEnable(enabled, optionState.option?.id)
                      }}
                    />
                  )}
                />
              </EnableWrapper>
            </ActionsContainer>
          </RightOptionContent>
        </OptionContent>
        <OptionSettings>
          <OptionSettingItem>
            <OptionSettingCheckbox
              name='with_half_option'
              checked={optionState?.option?.with_half_option}
              onChange={handleOptionSetting}
            >
              {t('WITH_HALF_PRICE', 'Allow half option & price')}
            </OptionSettingCheckbox>
          </OptionSettingItem>
          <OptionSettingItem>
            <OptionSettingCheckbox
              name='allow_suboption_quantity'
              checked={optionState?.option?.allow_suboption_quantity}
              onChange={handleOptionSetting}
            >
              {t('SUBOPTION_QUANTITY', 'Allow suboptions quantity')}
            </OptionSettingCheckbox>
            {optionState?.option?.allow_suboption_quantity && (
              <OptionSettingCheckbox
                name='limit_suboptions_by_max'
                checked={optionState?.option?.limit_suboptions_by_max}
                onChange={handleOptionSetting}
              >
                {t('LIMIT_SUBOPTIONS_BY_MAX', 'Limit suboptions by maximum option')}
              </OptionSettingCheckbox>
            )}
          </OptionSettingItem>
          {conditionalOptions?.length > 0 && (
            <OptionSettingItem>
              <OptionSettingCheckbox
                name='conditioned'
                checked={optionState?.option?.conditioned}
                onChange={handleOptionSetting}
              >
                {t('CONDITIONAL', 'Conditional')}
              </OptionSettingCheckbox>
              {optionState?.option?.conditioned && (
                <SelectboxGroup>
                  {conditionalOptions.length > 0 && (
                    <Select
                      options={conditionalOptions}
                      defaultValue={conditionalOptionId}
                      placeholder={t('SELECT_OPTION', 'Select option')}
                      onChange={val => handleChangeConditionalOption(val)}
                    />
                  )}
                  {conditionalOptionId && (
                    conditionalSubOptions.length > 0
                      ? (
                      <Select
                        options={conditionalSubOptions}
                        defaultValue={conditionalSubOptionId}
                        placeholder={t('SELECT_CHOICE', 'Select choice')}
                        onChange={val => handleChangeConditionalSubOption(val)}
                      />
                        )
                      : (
                      <p>{t('NO_CHOICES_AVAILABLE', 'No choices available')}</p>
                        )
                  )}
                </SelectboxGroup>
              )}
            </OptionSettingItem>
          )}
        </OptionSettings>
      </OptionInfoContainer>

      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
    </OptionContainer>
  )
}
