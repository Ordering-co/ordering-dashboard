import React, { useState, useEffect, useRef, useContext } from 'react'
import { useForm } from 'react-hook-form'
import { useLanguage, DragAndDrop, ExamineClick, useUtils } from '../../../../../index'
import { ImageCrop, ColorPicker } from '../../Shared'
import { AlertDialog, Button, Dialog, Field, Skeleton, Switch, TextArea, TextField } from '../../Shared/Product'
import { Image as ImageIcon } from '../../Shared/Icon'
import { bytesConverter, shape, ribbonValues } from '../../../utils'
import { MultiSelect } from '../../../styles/MultiSelect'
import { SCHOOL_ALLERGENS, SCHOOL_DIETARY_TAGS, SCHOOL_VERTICAL } from '../../../../../constants/school'

import {
  FormInput,
  ProductImage,
  SkeletonWrapper,
  UploadImageIconContainer,
  UploadImageIcon,
  InputWrapper,
  ActionsForm,
  InventoryWrapper,
  // Wrapper,
  RegularWrapper,
  FieldRow,
  ColorShapeWrapper,
  ColorWrapper,
  ShapeWrapper,
  ShapeContentWrapper,
  ShapeBoxWrapper,
  ShapeRadio
} from './styles'
import { ProductFormValidationContext } from '../ProductDetails/productFormValidation'

export const ProductDetatilsInformation = (props) => {
  const {
    product,
    formState,
    handlechangeImage,
    handleChangeInput,
    handleChangeFormState,
    handleButtonUpdateClick,
    onCancel,
    handleChangeRibbon,
    business
  } = props

  const [{ parsePrice, optimizeImage }] = useUtils()
  const formMethods = useForm()
  // J2 review H1: while mounted, this form's rules (required name, regular price over the price) are what the editor's leave
  // question checks before «Save and continue» (Stores/ProductDetails/productFormValidation.js)
  const formValidation = useContext(ProductFormValidationContext)
  const latestErrors = useRef(formMethods.errors)
  latestErrors.current = formMethods.errors
  useEffect(() => {
    if (!formValidation) return undefined
    // the same alert the form's Save shows (the effect on `formMethods.errors` below does not always see `trigger`'s errors)
    const validate = async () => {
      const valid = await formMethods.trigger()
      if (!valid) {
        // the errors reach `formMethods.errors` on the next render; read them there
        await new Promise(resolve => setTimeout(resolve, 0))
        showErrors(latestErrors.current)
      }
      return valid
    }
    formValidation.current = validate
    return () => { if (formValidation.current === validate) formValidation.current = null }
  }, [formValidation, formMethods.trigger])

  // the text fields are uncontrolled: they take the product's values once per product. Following `product` (it changes on save) or
  // `formState.changes` (every keystroke) made Base UI warn («changing the default value state of an uncontrolled FieldControl»).
  const [initialProduct, setInitialProduct] = useState(product)
  if (initialProduct?.id !== product?.id) setInitialProduct(product)
  // the ribbon text field mounts when the ribbon is switched on: it starts from what the form had while the ribbon was off
  const ribbonTextStart = useRef(null)
  const ribbonOn = typeof (formState?.changes?.ribbon?.enabled) !== 'undefined' ? formState?.changes?.ribbon?.enabled : product?.ribbon?.enabled
  if (!ribbonOn || ribbonTextStart.current?.id !== product?.id) ribbonTextStart.current = { id: product?.id, value: formState?.changes?.ribbon?.text ?? product?.ribbon?.text }

  const isSchool = business?.vertical === SCHOOL_VERTICAL
  const toArray = (value) => {
    if (Array.isArray(value)) return value
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value)
        return Array.isArray(parsed) ? parsed : []
      } catch (err) {
        return []
      }
    }
    return []
  }
  const currentAllergens = toArray(formState?.changes?.allergens ?? product?.allergens)
  const currentDietaryTags = toArray(formState?.changes?.dietary_tags ?? product?.dietary_tags)
  const [, t] = useLanguage()
  const allergenOptions = SCHOOL_ALLERGENS.map((a) => ({ value: a.value, content: <span style={{ marginLeft: 'var(--od-space-2)' }}>{t(`SCHOOL_ALLERGEN_${a.value.toUpperCase()}`, a.name)}</span> }))
  const dietaryOptions = SCHOOL_DIETARY_TAGS.map((d) => ({ value: d.value, content: <span style={{ marginLeft: 'var(--od-space-2)' }}>{t(`SCHOOL_DIETARY_${d.value.toUpperCase()}`, d.name)}</span> }))
  const productImageInputRef = useRef(null)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [minimumRegualrPrice, setMinimumRegualrPrice] = useState(null)
  const [cropState, setCropState] = useState({ name: null, data: null, open: false })
  const [autoGenerateCode, setAutoGenerate] = useState({
    isAutoGenerate: false,
    autoCodeText: product?.slug
  })

  const handleClickImage = () => {
    productImageInputRef.current.click()
  }

  const handleFiles = (files) => {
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

      const reader = new window.FileReader()
      reader.readAsDataURL(files[0])
      reader.onload = () => {
        setCropState({ name: 'images', data: reader.result, open: true })
      }

      handlechangeImage(files[0])
    }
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
      .replace(/\s+/g, '_') // collapse whitespace and replace by _
      .replace(/-+/g, '_') // collapse dashes
      .replace(/^-+/, '') // trim - from start of text
      .replace(/-+$/, '') // trim - from end of text

    return str
  }

  const onSubmit = () => {
    if (Object.keys(formState.changes).length > 0) {
      handleButtonUpdateClick()
    }
  }

  const handleChangeRegularPrice = (e) => {
    if (e.target.value === '') {
      handleChangeInput({ target: { name: 'offer_price', value: null } })
    } else {
      handleChangeInput(e)
    }
  }

  const handleChangePhoto = (croppedImg) => {
    handleChangeFormState({ [cropState?.name]: croppedImg })
    setCropState({ name: null, data: null, open: false })
  }

  const handleChangeEnable = (value) => {
    if (!product?.ribbon && !value) {
      const ribbonChanges = { ...ribbonValues }
      handleChangeFormState({ ribbon: ribbonChanges })
      return
    }
    handleChangeRibbon({ enabled: value })
  }

  const showErrors = (errors) => {
    if (Object.keys(errors || {}).length === 0) return
    const content = Object.values(errors).map(error => {
      if (error.type === 'min') return t('REGULAR_PRICE_MUST_BIGGER_PRICE', 'This regular price must be bigger than price')
      else return error.message
    })
    setAlertState({
      open: true,
      content
    })
  }

  useEffect(() => {
    showErrors(formMethods.errors)
  }, [formMethods.errors])

  useEffect(() => {
    if (formState?.result?.error) {
      setAlertState({
        open: true,
        content: formState?.result?.result
      })
    }
  }, [formState?.result])

  useEffect(() => {
    if (autoGenerateCode.isAutoGenerate) {
      const generateCode = {
        target: {
          name: 'slug',
          value: formState.changes.name ? stringToSlug(formState.changes.name) : stringToSlug(product.name)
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
    if (typeof formState?.changes?.price !== 'undefined') {
      setMinimumRegualrPrice(parseFloat(formState?.changes?.price) + 0.01)
      return
    }
    if (product?.price) {
      setMinimumRegualrPrice(parseFloat(product?.price) + 0.01)
    }
  }, [product?.price, formState?.changes?.price])

  // bugs E renaming a saved product used to rewrite its slug, which breaks public / SEO links. Only a
  // product with neither id nor slug (not saved yet) follows its name; a saved one keeps the slug it has (SEO options edits it).
  const isSavedProduct = Boolean(product?.id || product?.slug)
  useEffect(() => {
    if (isSavedProduct) return
    if (typeof formState?.changes?.name === 'undefined') return
    const generateCode = {
      target: {
        name: 'slug',
        value: stringToSlug(formState.changes.name)
      }
    }
    handleChangeInput(generateCode)
  }, [formState?.changes?.name])

  return (
    <>
      <FormInput onSubmit={formMethods.handleSubmit(onSubmit)}>
        <ProductImage
          onClick={() => handleClickImage()}
        >
          <ExamineClick
            onFiles={files => handleFiles(files)}
            childRef={(e) => { productImageInputRef.current = e }}
            accept='image/png, image/jpeg, image/jpg, image/webp'
            disabled={formState.loading}
          >
            <DragAndDrop
              onDrop={dataTransfer => handleFiles(dataTransfer.files)}
              accept='image/png, image/jpeg, image/jpg, image/webp'
              disabled={formState.loading}
            >
              {formState.loading
                ? (<SkeletonWrapper><Skeleton block='100%' /></SkeletonWrapper>)
                : (
                    (!formState.changes?.images || formState.result?.result === 'Network Error' || formState.result.error)
                      ? product?.images && (<img src={optimizeImage(product?.images, 'h_200,c_limit')} alt='product image' loading='lazy' />)
                      : formState?.changes?.images && (<img src={formState?.changes?.images} alt='product image' loading='lazy' />)
                  )}
              <UploadImageIconContainer>
                <UploadImageIcon>
                  <ImageIcon />
                  <span>{t('DRAG_DROP_IMAGE_HERE', 'Put your image here')}</span>
                </UploadImageIcon>
              </UploadImageIconContainer>
            </DragAndDrop>
          </ExamineClick>
        </ProductImage>
        <InputWrapper>
          <TextField
            label={t('Name_V2', 'Name')}
            name='name'
            placeholder={t('Name', 'name')}
            key={product?.id}
            defaultValue={initialProduct?.name}
            onChange={(_, event) => handleChangeInput(event)}
            ref={formMethods.register({
              required: t('NAME_REQUIRED', 'The name is required')
            })}
            disabled={formState.loading}
            autoComplete='off'
          />
        </InputWrapper>
        <FieldRow>
          <InputWrapper>
            <TextField
              label={t('PRICE', 'Price')}
              name='price'
              placeholder={parsePrice(0)}
              key={product?.id}
              defaultValue={initialProduct?.price}
              onChange={(value) => handleChangeFormState({ price: Number(value) })}
              disabled={formState.loading}
              autoComplete='off'
              onKeyPress={(e) => {
                if (!/^[0-9.]$/.test(e.key)) {
                  e.preventDefault()
                }
              }}
            />
          </InputWrapper>
          <InputWrapper>
            <RegularWrapper>
              <Switch
                defaultChecked={(product?.in_offer && product?.offer_price) || false}
                onCheckedChange={val => handleChangeFormState({ in_offer: val })}
              >
                {t('REGULAR_PRICE', 'Regular Price')}
              </Switch>
            </RegularWrapper>
            <TextField
              aria-label={t('REGULAR_PRICE', 'Regular Price')}
              name='offer_price'
              placeholder={parsePrice(0)}
              key={product?.id}
              defaultValue={initialProduct?.offer_price}
              ref={formMethods.register({
                min: ((typeof formState?.changes?.in_offer === 'undefined' && product?.in_offer) || formState?.changes?.in_offer) && minimumRegualrPrice,
                required:
                  ((typeof formState?.changes?.in_offer === 'undefined' && product?.in_offer) || formState?.changes?.in_offer)
                    ? t(
                      'VALIDATION_ERROR_REQUIRED',
                      'The Regular Price field is required'
                    ).replace('_attribute_', t('REGULAR_PRICE', 'Regular Price'))
                    : false
              })}
              onChange={(_, event) => handleChangeRegularPrice(event)}
              disabled={formState.loading || !(formState?.changes?.in_offer ?? product?.in_offer)}
              autoComplete='off'
              onKeyPress={(e) => {
                if (!/^[0-9.]$/.test(e.key)) {
                  e.preventDefault()
                }
              }}
            />
          </InputWrapper>
        </FieldRow>
        <InputWrapper>
          <TextArea
            label={t('DESCRIPTION', 'Description')}
            rows={4}
            name='description'
            placeholder={t('TYPE_BUSINESS_SHORT_DESCRIPTION', 'Write a little description')}
            key={product?.id}
            defaultValue={initialProduct?.description}
            onChange={(_, event) => handleChangeInput(event)}
            disabled={formState.loading}
            autoComplete='off'
          />
        </InputWrapper>

        {isSchool && (
          <div>
            <Field label={t('SCHOOL_ALLERGENS', 'Allergens')}>
              <MultiSelect
                placeholder={t('SCHOOL_SELECT_ALLERGENS', 'Select allergens')}
                options={allergenOptions}
                optionsPosition='left'
                dropdownMinWidth='100%'
                isFullWidthOptions
                optionInnerMaxHeight='calc(26 * var(--od-x-space-2-5))'
                optionBottomBorder
                defaultValue={Array.isArray(currentAllergens) ? currentAllergens : []}
                onChange={(val) => {
                  const next = currentAllergens.includes(val) ? currentAllergens.filter((v) => v !== val) : [...currentAllergens, val]
                  handleChangeFormState({ allergens: next })
                }}
              />
            </Field>
            <InputWrapper>
              <label>{t('SCHOOL_DIETARY_TAGS', 'Dietary tags')}</label>
              <MultiSelect
                placeholder={t('SCHOOL_SELECT_DIETARY_TAGS', 'Select dietary tags')}
                options={dietaryOptions}
                optionsPosition='left'
                dropdownMinWidth='100%'
                isFullWidthOptions
                optionInnerMaxHeight='calc(26 * var(--od-x-space-2-5))'
                optionBottomBorder
                defaultValue={Array.isArray(currentDietaryTags) ? currentDietaryTags : []}
                onChange={(val) => {
                  const next = currentDietaryTags.includes(val) ? currentDietaryTags.filter((v) => v !== val) : [...currentDietaryTags, val]
                  handleChangeFormState({ dietary_tags: next })
                }}
              />
            </InputWrapper>
          </div>
        )}

        <InventoryWrapper>
          <Switch
            defaultChecked={product?.inventoried || false}
            onCheckedChange={val => handleChangeFormState({ inventoried: val })}
          >
            {t('INVENTORY', 'Inventory')}
          </Switch>
        </InventoryWrapper>
        {
          (typeof (formState?.changes?.inventoried) !== 'undefined' ? formState?.changes?.inventoried : product?.inventoried) && (
            <InputWrapper>
              <TextField
                label={t('QUANTITY', 'Quantity')}
                name='quantity'
                placeholder={t('QUANTITY', 'Quantity')}
                key={product?.id}
                defaultValue={initialProduct?.quantity}
                // bugs E: an emptied field used to put NaN in the changes. It sends null, as the shared menu editor does
                // for "no quantity" (on the wire NaN was already serialised as null, so the request does not change).
                onChange={value => {
                  const quantity = parseInt(value)
                  handleChangeFormState({ quantity: Number.isNaN(quantity) ? null : quantity })
                }}
                disabled={formState.loading}
                autoComplete='off'
                onKeyPress={(e) => {
                  if (!/^[0-9]$/.test(e.key)) {
                    e.preventDefault()
                  }
                }}
              />
            </InputWrapper>
          )
        }

        <InventoryWrapper>
          <Switch
            defaultChecked={product?.ribbon?.enabled || false}
            onCheckedChange={val => handleChangeEnable(val)}
          >
            {t('RIBBON', 'Ribbon')}
          </Switch>
        </InventoryWrapper>
        {
          (typeof (formState?.changes?.ribbon?.enabled) !== 'undefined' ? formState?.changes?.ribbon?.enabled : product?.ribbon?.enabled) && (
            <>
              <InputWrapper>
                <TextField
                  label={t('TEXT', 'Text')}
                  name='text'
                  placeholder={t('TEXT', 'Text')}
                  key={product?.id}
                  defaultValue={ribbonTextStart.current.value}
                  onChange={(value) => handleChangeRibbon({ text: value })}
                  disabled={formState.loading}
                  autoComplete='off'
                  ref={formMethods.register({
                    required:
                      (product?.ribbon && (typeof (formState?.changes?.ribbon?.enabled) !== 'undefined' ? formState?.changes?.ribbon?.enabled : product?.ribbon?.enabled))
                        ? t(
                          'VALIDATION_ERROR_REQUIRED',
                          'The Ribbon text field is required'
                        ).replace('_attribute_', t('Ribbon_Text', 'Ribbon text'))
                        : false
                  })}
                />
              </InputWrapper>
              <ColorShapeWrapper>
                <ColorWrapper>
                  <label>{t('COLOR', 'Color')}</label>
                  <ColorPicker
                    defaultColor={formState?.changes?.ribbon?.color ?? product?.ribbon?.color}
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
                        active={formState?.changes?.ribbon?.shape
                          ? (formState?.changes?.ribbon?.shape === shape[key])
                          : (product?.ribbon?.shape === shape[key])}
                        onClick={() => handleChangeRibbon({ shape: shape[key] })}
                      >
                        <div />
                        {(product?.ribbon && formState?.changes?.ribbon?.shape
                          ? (formState?.changes?.ribbon?.shape === shape[key])
                          : (product?.ribbon?.shape === shape[key]))
                          ? <ShapeRadio data-checked='' />
                          : <ShapeRadio />}
                      </ShapeBoxWrapper>
                    ))}
                  </ShapeContentWrapper>
                </ShapeWrapper>
              </ColorShapeWrapper>
            </>
          )
        }
        <ActionsForm>
          {onCancel && (
            <Button
              type='button'
              onClick={() => onCancel(false)}
              disabled={formState.loading}
            >
              {t('CANCEL', 'Cancel')}
            </Button>
          )}
          <Button
            type='submit'
            variant='primary'
            disabled={formState.loading || Object.keys(formState?.changes).length === 0}
          >
            {formState?.loading ? t('LOADING', 'Loading') : t('SAVE', 'Save')}
          </Button>
        </ActionsForm>
      </FormInput>
      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => closeAlert()}
      />
      {cropState?.open && (
        <Dialog
          open={cropState?.open}
          onOpenChange={(next) => { if (!next) setCropState({ ...cropState, open: false }) }}
          size='lg'
          title={t('IMAGE_CROP', 'Image crop')}
          closeLabel={t('CLOSE', 'Close')}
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
