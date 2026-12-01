import React, { useState, useEffect, useRef } from 'react'
import {
  useLanguage,
  DragAndDrop,
  ExamineClick,
  useConfig
} from '../../../../../index'
import { bytesConverter, shape, ribbonValues } from '../../../utils'
import { Image } from '../../Shared/Icon'
import { AlertDialog, Button, Dialog, Field, Skeleton, TextArea, TextField } from '../../Shared/Product'
import { ImageCrop } from '../../Shared/ImageCrop'
import { ColorPicker } from '../../Shared/ColorPicker'
import { DefaultSelect, Switch } from '../../../styles'
import { SCHOOL_WEEKDAYS, SCHOOL_VERTICAL } from '../../../../../constants/school'
import { useDraftImageRead } from '../../../hooks/useDraftImageRead'

import {
  BusinessEnableWrapper,
  BtnWrapper,
  UploadImageIconContainer,
  UploadImageIcon,
  CategoryNameWrapper,
  ParentCategorySelectWrapper,
  Option,
  HeaderImage,
  LogoImage,
  SkeletonImgWrapper,
  SwitchWrapper,
  ColorShapeWrapper,
  ColorWrapper,
  ShapeWrapper,
  ShapeContentWrapper,
  ShapeBoxWrapper,
  ShapeMark,
  RibbonTextWrapper
} from './styles'

export const BusinessProductsCategoyInfo = (props) => {
  const {
    formState,
    handlechangeImage,
    handleChangeInput,
    handleUpdateClick,
    handleChangeCheckBox,
    category,
    categorySelected,
    parentCategories,
    handleChangeItem,
    isAddMode,
    isTutorialMode,
    handleTutorialSkip,
    handleChangeRibbon,
    vertical,
    onboardingMode = false,
    // bugs E (D18): the category editor shows the API error itself; alone (store onboarding) this form shows it
    resultErrorShownByHost = false
  } = props

  const imageRead = useDraftImageRead(onboardingMode)
  const isSchool = vertical === SCHOOL_VERTICAL

  const [, t] = useLanguage()
  const weekdayOptions = SCHOOL_WEEKDAYS.map((day) => ({
    value: day.value,
    content: t(`SCHOOL_WEEKDAY_${day.value}`, day.name)
  }))
  const [configState] = useConfig()
  const useParentCategory = configState?.configs?.use_parent_category?.value

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const logoImageInputRef = useRef(null)
  const [parentCategoriesOptions, setParentCategoriesOptions] = useState([])
  const [cropState, setCropState] = useState({ name: null, data: null, open: false })
  const [autoGenerateCode, setAutoGenerate] = useState({
    isAutoGenerate: false,
    autoCodeText: categorySelected?.slug
  })
  const [isTouchedName, setIsTouchedName] = useState(false)
  // the ribbon text is an uncontrolled field that mounts when the ribbon is switched on: it starts from what the form had while the ribbon was
  // off. Following `formState.changes` (every keystroke) made Base UI warn («changing the default value state of an uncontrolled FieldControl»).
  const ribbonTextStart = useRef(null)
  const ribbonOn = formState?.changes?.ribbon?.enabled
  if (!ribbonOn || ribbonTextStart.current?.id !== categorySelected?.id) ribbonTextStart.current = { id: categorySelected?.id, value: formState?.changes?.ribbon?.text }

  const headerImageInputRef = useRef(null)

  const handleClickImage = (type) => {
    if (type === 'header') {
      headerImageInputRef.current.click()
    }

    if (type === 'image') {
      logoImageInputRef.current.click()
    }
  }

  const handleFiles = (files, name) => {
    if (files.length === 1) {
      const type = files[0].type.split('/')[0]
      if (type !== 'image') {
        setAlertState({
          open: true,
          content: [t('ERROR_ONLY_IMAGES', 'Only images can be accepted')]
        })
        return
      }

      if (bytesConverter(files[0]?.size) > 2048) {
        setAlertState({
          open: true,
          content: [t('IMAGE_MAXIMUM_SIZE', 'The maximum image size is 2 megabytes')]
        })
        return
      }

      if (onboardingMode) {
        imageRead.read(files[0], data => setCropState({ name, data, open: true }), () => setAlertState({ open: true, content: [t('ERROR', 'Error')] }))
        return
      }

      const reader = new window.FileReader()
      reader.readAsDataURL(files[0])
      reader.onload = () => {
        setCropState({ name, data: reader.result, open: true })
      }

      handlechangeImage(files[0], name)
    }
  }

  const onSubmit = () => {
    if ((typeof (formState?.changes?.ribbon?.enabled) !== 'undefined') && formState?.changes?.ribbon?.enabled && formState?.changes?.ribbon?.text === '') {
      setAlertState({
        open: true,
        content: t(
          'VALIDATION_ERROR_REQUIRED',
          'The Ribbon text field is required'
        ).replace('_attribute_', t('Ribbon_Text', 'Ribbon text'))
      })
      return
    }
    handleUpdateClick && handleUpdateClick()
  }

  const handleChangeEnable = (value) => {
    if (!category?.ribbon && !value) {
      const ribbonChanges = { ...ribbonValues }
      handleChangeItem({ ribbon: ribbonChanges })
      return
    }
    handleChangeRibbon({ enabled: value })
  }

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const stringToSlug = str => {
    str = str.replace(/^\s+|\s+$/g, '') // trim
    str = str?.toLowerCase()

    // remove accents, swap ñ for n, etc
    const from = 'åàáãäâèéëêìíïîòóöôùúüûñç·/_,:;'
    const to = 'aaaaaaeeeeiiiioooouuuunc------'

    for (let i = 0, l = from.length; i < l; i++) {
      str = str.replace(new RegExp(from.charAt(i), 'g'), to.charAt(i))
    }

    str = str
      .replace(/[^a-z0-9 -]/g, '') // remove invalid chars
      .replace(/\s+/g, '_') // collapse whitespace and replace by -
      .replace(/-+/g, '_') // collapse dashes
      .replace(/^-+/, '') // trim - from start of text
      .replace(/-+$/, '') // trim - from end of text

    return str
  }

  const handleChangePhoto = (croppedImg) => {
    handleChangeItem({ [cropState?.name]: croppedImg })
    setCropState({ name: null, data: null, open: false })
  }

  useEffect(() => {
    if (formState?.result?.error && !resultErrorShownByHost) {
      setAlertState({
        open: true,
        content: formState?.result?.result
      })
    }
  }, [formState?.result, resultErrorShownByHost])

  useEffect(() => {
    const _parentCategoriesOptions = parentCategories.map(category => {
      return {
        value: category.id,
        content: <Option>{category?.name}</Option>
      }
    })
    setParentCategoriesOptions(_parentCategoriesOptions)
  }, [parentCategories])

  useEffect(() => {
    if (autoGenerateCode.isAutoGenerate) {
      const generateCode = {
        target: {
          name: 'slug',
          value: formState.changes?.name ? stringToSlug(formState.changes.name) : stringToSlug(categorySelected.name)
        }
      }
      setAutoGenerate({
        ...autoGenerateCode,
        autoCodeText: generateCode.target.value
      })
      handleChangeInput(generateCode)
      setAutoGenerate({
        ...autoGenerateCode,
        isAutoGenerate: false
      })
    }
  }, [autoGenerateCode])

  useEffect(() => {
    if (typeof formState?.changes?.name === 'undefined' || !isTouchedName) return
    const generateCode = {
      target: {
        name: 'slug',
        value: stringToSlug(formState.changes.name)
      }
    }
    handleChangeInput(generateCode)
  }, [formState?.changes?.name, isTouchedName])

  return (
    <>
      <HeaderImage
        onClick={() => handleClickImage('header')}
      >
        <ExamineClick
          onFiles={files => handleFiles(files, 'header')}
          childRef={(e) => { headerImageInputRef.current = e }}
          accept='image/png, image/jpeg, image/jpg, image/webp'
          disabled={formState.loading}
        >
          <DragAndDrop
            onDrop={dataTransfer => handleFiles(dataTransfer.files, 'header')}
            accept='image/png, image/jpeg, image/jpg, image/webp'
            disabled={formState.loading}
          >
            {formState.loading
              ? (<SkeletonImgWrapper><Skeleton block='100%' /></SkeletonImgWrapper>)
              : ((!formState.changes?.header || formState.result?.result === 'Network Error' || formState.result.error)
                  ? category?.header &&
                  (<img src={category?.header} alt='header image' loading='lazy' />)
                  : formState?.changes?.header &&
                  <img src={formState?.changes?.header} alt='header image' loading='lazy' />
                )}
            <UploadImageIconContainer>
              <UploadImageIcon>
                <Image />
                <span>{t('DRAG_DROP_IMAGE_HERE', 'Put your image here')}</span>
              </UploadImageIcon>
            </UploadImageIconContainer>
          </DragAndDrop>
        </ExamineClick>
      </HeaderImage>
      <LogoImage
        onClick={() => handleClickImage('image')}
      >
        <ExamineClick
          onFiles={files => handleFiles(files, 'image')}
          childRef={(e) => { logoImageInputRef.current = e }}
          accept='image/png, image/jpeg, image/jpg, image/webp'
          disabled={formState.loading}
        >
          <DragAndDrop
            onDrop={dataTransfer => handleFiles(dataTransfer.files, 'image')}
            accept='image/png, image/jpeg, image/jpg, image/webp'
            disabled={formState.loading}
          >
            {formState.loading
              ? (<SkeletonImgWrapper><Skeleton block='100%' /></SkeletonImgWrapper>)
              : ((!formState.changes?.image || formState.result?.result === 'Network Error' || formState.result.error)
                  ? category?.image &&
                  (<img src={category?.image} alt='logo image' loading='lazy' />)
                  : formState?.changes?.image &&
                  <img src={formState?.changes?.image} alt='logo image' loading='lazy' />
                )}
            <UploadImageIconContainer small>
              <UploadImageIcon small>
                <Image />
              </UploadImageIcon>
            </UploadImageIconContainer>
          </DragAndDrop>
        </ExamineClick>
      </LogoImage>
      <CategoryNameWrapper>
        <TextField
          label={t('CATEGORY_NAME', 'Category name')}
          placeholder={t('ENTER_CATEGORY_NAME', 'Enter a category name')}
          name='name'
          value={formState?.changes?.name || ''}
          onChange={(_, e) => {
            !isTouchedName && setIsTouchedName(true)
            handleChangeInput(e)
          }}
          autoComplete='off'
        />
      </CategoryNameWrapper>
      {isSchool && (
        <CategoryNameWrapper>
          <Field label={t('SCHOOL_PREPARATION_DAY', 'Preparation day (school menu)')}>
            <DefaultSelect
              placeholder={t('SCHOOL_SELECT_PREPARATION_DAY', 'Select a preparation day')}
              options={weekdayOptions}
              defaultValue={formState?.changes?.preparation_day_of_week ?? categorySelected?.preparation_day_of_week}
              onChange={val => handleChangeItem({ preparation_day_of_week: val })}
            />
          </Field>
        </CategoryNameWrapper>
      )}
      {!isAddMode && (
        <CategoryNameWrapper>
          <TextField
            label={t('EXTERNAL_ID', 'External ID')}
            placeholder={t('EXTERNAL_ID', 'External ID')}
            name='external_id'
            value={formState?.changes?.external_id || ''}
            onChange={(_, e) => handleChangeInput(e)}
            autoComplete='off'
            onKeyPress={(e) => {
              if (!/^[0-9]$/.test(e.key)) {
                e.preventDefault()
              }
            }}
          />
        </CategoryNameWrapper>
      )}
      <CategoryNameWrapper>
        <TextArea
          label={t('DESCRIPTION', 'Description')}
          placeholder={t('TYPE_DESCRIPTION', 'Type description ')}
          name='description'
          value={formState?.changes?.description || ''}
          onChange={(_, e) => handleChangeInput(e)}
          autoComplete='off'
        />
      </CategoryNameWrapper>
      {!onboardingMode && <SwitchWrapper>
        <span>{t('RIBBON', 'Ribbon')}</span>
        <Switch
          defaultChecked={formState?.changes?.ribbon?.enabled || false}
          onChange={val => handleChangeEnable(val)}
        />
      </SwitchWrapper>}
      {!onboardingMode && formState?.changes?.ribbon?.enabled && (
        <>
          <RibbonTextWrapper>
            <TextField
              label={t('TEXT', 'Text')}
              name='text'
              placeholder={t('TEXT', 'Text')}
              key={categorySelected?.id}
              defaultValue={ribbonTextStart.current.value}
              onChange={(value) => handleChangeRibbon({ text: value })}
              disabled={formState.loading}
              autoComplete='off'
            />
          </RibbonTextWrapper>
          <ColorShapeWrapper>
            <ColorWrapper>
              <label>{t('COLOR', 'Color')}</label>
              <ColorPicker
                defaultColor={formState?.changes?.ribbon?.color}
                onChangeColor={(color) => handleChangeRibbon({ color })}
              />
            </ColorWrapper>
            <ShapeWrapper>
              <label>{t('SHAPE', 'Shape')}</label>
              <ShapeContentWrapper>
                {shape && Object.keys(shape).map((key, i) => (
                  <ShapeBoxWrapper
                    key={i}
                    shapeRect={shape[key] === shape?.rectangleRound}
                    round={shape[key] === shape?.capsuleShape}
                    active={formState?.changes?.ribbon?.shape === shape[key]}
                    onClick={() => handleChangeRibbon({ shape: shape[key] })}
                  >
                    <div />
                    <ShapeMark data-active={formState?.changes?.ribbon?.shape === shape[key] ? '' : undefined} />
                  </ShapeBoxWrapper>
                ))}
              </ShapeContentWrapper>
            </ShapeWrapper>
          </ColorShapeWrapper>
        </>
      )}
      {!onboardingMode && useParentCategory === '1' && (
        <>
          {categorySelected && isAddMode && (
            <BusinessEnableWrapper>
              <span>{t('ADD_AS_SUBCATEGORY', 'Add as subcategory')}</span>
              <Switch
                defaultChecked={false}
                onChange={(val) => handleChangeCheckBox({ enabledParent: val })}
              />
            </BusinessEnableWrapper>
          )}

          {!isAddMode && categorySelected && parentCategories.length > 0 && (
            <ParentCategorySelectWrapper>
              <label>{t('PARENT_CATEGORY', 'Parent category')}</label>
              <DefaultSelect
                placeholder={t('SELECT_PARENT_CATEGORY', 'Select a parent category')}
                options={parentCategoriesOptions}
                defaultValue={formState?.changes?.parent_category_id}
                onChange={val => handleChangeItem({ parent_category_id: val })}
              />
            </ParentCategorySelectWrapper>
          )}
        </>
      )}
      <BtnWrapper>
        {isTutorialMode
          ? (
          <>
            <Button
              variant='ghost'
              onClick={() => handleTutorialSkip()}
            >
              {t('TUTORIAL_SKIP', 'Skip')}
            </Button>
            <Button
              variant='primary'
              onClick={onSubmit}
              disabled={onboardingMode && (formState.loading || imageRead.reading || cropState.open)}
            >
              {t('SAVE_AND_CONTINUE', 'Save and continue')}
            </Button>
          </>
            )
          : (
          <Button
            variant='primary'
            onClick={onSubmit}
            disabled={onboardingMode && (formState.loading || imageRead.reading || cropState.open)}
          >
            {category ? t('SAVE', 'Save') : t('ADD', 'Add')}
          </Button>
            )}
      </BtnWrapper>
      <AlertDialog
        title={t('CATEGORY', 'Category')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => closeAlert()}
      />
      {cropState?.open && (
        <Dialog
          size='lg'
          title={t('IMAGE_CROP', 'Image crop')}
          closeLabel={t('CLOSE', 'Close')}
          open={cropState?.open}
          onOpenChange={(open) => { if (!open) setCropState({ ...cropState, open: false }) }}
        >
          <ImageCrop
            photo={cropState?.data}
            handleChangePhoto={handleChangePhoto}
          />
        </Dialog>
      )}
    </>
  )
}
