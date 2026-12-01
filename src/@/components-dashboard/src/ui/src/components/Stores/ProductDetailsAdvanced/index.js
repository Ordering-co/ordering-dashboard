import React, { useState, useEffect } from 'react'
import {
  useLanguage,
  useSession,
  useUtils,
  ProductDetailsAdvanced as ProductDetailsAdvancedController
} from '../../../../../index'
import { EditTaxManager } from '../EditTaxManager'
import { AlertDialog, Button, ConfirmDialog, Dialog, Skeleton, Switch, TextField } from '../../Shared/Product'
import { useForm } from 'react-hook-form'
import {
  PropertiesContainer,
  PropertyOption,
  TypeSelectWrapper,
  Option,
  LabelCustom,
  OptionCenter,
  InputContainer,
  FieldRow,
  WeightWrapper,
  PropertyOptionWrapper,
  EmptyWrapper
} from './styles'
import { Select } from '../../../styles/Select/FirstSelect'
import { MultiSelect } from '../../../styles/MultiSelect'

const getProductTaxIds = (productState, formState) => {
  let ids = []
  if (Array.isArray(formState?.changes?.taxes)) {
    ids = formState.changes.taxes
  } else if (Array.isArray(productState?.taxes) && productState.taxes.length > 0) {
    ids = productState.taxes.map(tax => (typeof tax === 'object' ? tax.id : tax))
  } else if (productState?.tax_id) {
    ids = [productState.tax_id]
  }
  return ids.map(Number).filter(id => !Number.isNaN(id))
}

// the loading ghost of a catalog selector: as tall as the selector
const FIELD_SKELETON = 'calc(4 * var(--od-x-space-2-5))'

const TAX_MULTI_SELECT_PROPS = {
  optionBottomBorder: true,
  optionInnerMaxHeight: 'calc(24 * var(--od-x-space-2-5))',
  optionInnerMargin: 'var(--od-space-1)',
  dropdownMinWidth: '100%',
  optionsPosition: 'left',
  isFullWidthOptions: true
}

const ProductDetailsAdvancedUI = (props) => {
  const { catalogState, retryCatalogs } = props
  const {
    formState,
    productState,
    handleClickProperty,
    handleClickProperties,
    business,
    taxes,
    taxToEdit,
    setTaxToEdit,
    handleSaveTax,
    handleChangeTax,
    handleDeleteTax,
    setAlertState,
    alertState,
    fees,
    handleUpdateClick,
    formTaxChanges,
    setFormTaxChanges
  } = props

  const formMethods = useForm()
  const [, t] = useLanguage()
  const [{ user }] = useSession()
  const [{ parsePrice }] = useUtils()
  const [isSku, setIsSku] = useState(false)
  const [isShowPriceByWeight, setIsShowPriceByWeight] = useState(false)
  const [, setTaxesOption] = useState([])
  const [feesOptions, setFeesOptions] = useState([])
  const [feesSelected, setFeeSelected] = useState(null)
  const [, setTaxSelected] = useState(null)
  const [taxToDelete, setTaxToDelete] = useState({ action: null, id: null })

  const renderCatalogFallback = (state, message) => {
    if (!state || state.loaded !== false) return null
    if (state.loading) return <Skeleton block={FIELD_SKELETON} />
    if (state.error) {
      return (
        <>
          <EmptyWrapper>{message}</EmptyWrapper>
          <Button type='button' onClick={retryCatalogs}>
            {t('RETRY', 'Retry')}
          </Button>
        </>
      )
    }
    return <Skeleton block={FIELD_SKELETON} />
  }

  const estimatedPersons = [
    { value: 'no_apply', content: <Option>{t('NO_APPLY', 'No apply')}</Option>, showOnSelected: <Option>{t('NO_APPLY', 'No apply')}</Option> },
    ...[...Array(10)].map((item, i) => ({
      value: i + 1,
      content: <Option>{i + 1}</Option>
    }))
  ]

  const weightUnitOptions = [
    {
      value: 'grams',
      content: t('WEIGHT_UNIT_GRAM', 'grams'),
      ratio: 1
    },
    {
      value: 'kg',
      content: t('WEIGHT_UNIT_KILOGRAM', 'kilograms'),
      ratio: 0.001
    },
    {
      value: 'ounces',
      content: t('WEIGHT_UNIT_OUNCE', 'ounces'),
      ratio: 0.035274
    },
    {
      value: 'pounds',
      content: t('WEIGHT_UNIT_POUND', 'pounds'),
      ratio: 0.00220462
    }
  ]

  const getTaxOrFeeString = (string) => {
    return string === 'taxes' ? 'tax' : 'fee'
  }

  const handleAddTax = (action) => {
    setTaxToEdit({ action, payload: true })
    if (action === 'taxes') handleChangeTax('type', 1)
  }

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
    setTaxToDelete({ action: null, payload: null })
  }

  const handleCloseModal = () => {
    setTaxToEdit({ action: null, payload: null })
    setFormTaxChanges({})
  }

  const getTaxes = async () => {
    const inheritOption = {
      name: t('INHERIT_FROM_BUSINESS', 'Inherit from business'),
      value: 'inherit',
      content: <Option>{t('INHERIT_FROM_BUSINESS', 'Inherit from business')} ({business.tax}% {business.tax_type === 1 ? t('INCLUDED_ON_PRICE', 'Included on price') : t('NOT_INCLUDED_ON_PRICE', 'Not included on price')})</Option>,
      showOnSelected: <Option>{t('INHERIT_FROM_BUSINESS', 'Inherit from business')} ({business.tax}% {business.tax_type === 1 ? t('INCLUDED_ON_PRICE', 'Included on price') : t('NOT_INCLUDED_ON_PRICE', 'Not included on price')})</Option>
    }
    const addTaxOption = {
      name: t('ADD_NEW_TAX', 'Add new tax'),
      value: null,
      content: <OptionCenter onClick={() => handleAddTax('taxes')}>{t('ADD_NEW_TAX', 'Add new tax')}</OptionCenter>
    }
    const taxesOptions = [
      inheritOption,
      ...Object.values(taxes).map(tax => ({
        value: tax.id,
        name: tax.name,
        content: (
          <Option>{tax.name} ({tax.rate}% {tax.type === 1 ? t('INCLUDED_ON_PRICE', 'Included on price') : t('NOT_INCLUDED_ON_PRICE', 'Not included on price')})</Option>
        ),
        showOnSelected: (
          <Option>{tax.name} ({tax.rate}% {tax.type === 1 ? t('INCLUDED_ON_PRICE', 'Included on price') : t('NOT_INCLUDED_ON_PRICE', 'Not included on price')})</Option>
        ),
        editFunctionality: user?.level === 0,
        deleteFunctionality: user?.level === 0,
        rate: tax.rate,
        type: tax.type,
        description: tax.description,
        order_type_rates: tax.order_type_rates
      })),
      addTaxOption
    ]
    setTaxesOption(taxesOptions)
    setTaxSelected(taxesOptions.find(tax => tax.value === productState?.tax_id) || inheritOption)
  }

  const getFees = () => {
    const inheritOption = {
      name: t('INHERIT_FROM_BUSINESS', 'Inherit from business'),
      value: 'inherit',
      content: <Option>{t('INHERIT_FROM_BUSINESS', 'Inherit from business')} (0$ + {business.service_fee}%)</Option>,
      showOnSelected: <Option>{t('INHERIT_FROM_BUSINESS', 'Inherit from business')} (0$ + {business.service_fee}%)</Option>
    }
    const addFeeOption = {
      name: t('ADD_NEW_FEE', 'Add new fee'),
      value: null,
      content: <OptionCenter onClick={() => handleAddTax('fees')}>{t('ADD_NEW_FEE', 'Add new fee')}</OptionCenter>
    }

    const feesOptions = [
      inheritOption,
      ...Object.values(fees).map(fee => ({
        value: fee.id,
        name: fee.name,
        content: (
          <Option>{fee.name} ({parsePrice(fee.fixed)} + {fee.percentage}%)</Option>
        ),
        showOnSelected: (
          <Option>{fee.name} ({parsePrice(fee.fixed)} + {fee.percentage}%)</Option>
        ),
        editFunctionality: user?.level === 0,
        deleteFunctionality: user?.level === 0,
        fixed: fee.fixed,
        percentage: fee.percentage,
        description: fee.description
      })),
      addFeeOption
    ]
    setFeesOptions(feesOptions)
    setFeeSelected(feesOptions.find(fee => fee.value === productState?.fee_id) || inheritOption)
  }

  const deleteTax = (data) => {
    handleDeleteTax(data.id, data.action)
    closeAlert()
  }

  const handleEnableSKU = (enabled) => {
    setIsSku(enabled)
    if (!enabled) {
      handleClickProperty('sku', -1)
    }
  }

  const handleEnablePriceWeight = (enabled) => {
    setIsShowPriceByWeight(enabled)
    if (!enabled) {
      handleClickProperty('weight', null)
    }
  }

  useEffect(() => {
    if (taxes) getTaxes()
  }, [JSON.stringify(taxes), productState?.tax_id, JSON.stringify(productState?.taxes)])

  useEffect(() => {
    if (fees) getFees()
  }, [JSON.stringify(fees), productState?.fee_id])

  useEffect(() => {
    if (taxToDelete.action) {
      setAlertState({
        open: true,
        content: t(
          `ARE_YOUR_SURE_DELETE_${getTaxOrFeeString(taxToDelete.action).toUpperCase()}`,
          `Are you sure do you want delete this ${getTaxOrFeeString(taxToDelete.action)}?`
        )
      })
    }
  }, [taxToDelete])

  const onSubmit = () => {
    const valid = checkValidate()
    if (Object.keys(formState.changes).length > 0 && valid) {
      handleUpdateClick()
    }
  }

  const checkValidate = () => {
    let valid = true

    if (formState?.changes?.maximum_per_order === '0') {
      valid = false
      setAlertState({
        open: true,
        content: t('REMOVE_MAXIMUM_QUANTITY_RESTRICTION', 'To remove the maximum quantity restriction, leave the Maximum quantity to order space empty')
      })
    }
    if (formState?.changes?.minimum_per_order && formState?.changes?.maximum_per_order && !(formState?.changes?.maximum_per_order === null || formState?.changes?.maximum_per_order === '0')) {
      if ((Number(formState?.changes?.minimum_per_order) > Number(formState?.changes?.maximum_per_order))) {
        valid = false
        setAlertState({
          open: true,
          content: t('MINIMUM_QUANTITY_MUST_SMALL_MAXIMUM_QUANTITY', 'The minimum quantity must be small than the maximum quantity')
        })
      }
    }
    return valid
  }

  useEffect(() => {
    if (Object.keys(formMethods.errors).length > 0) {
      const content = Object.values(formMethods.errors).map(error => {
        return error.message
      })
      setAlertState({
        open: true,
        content
      })
    }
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
    if (parseInt(productState?.sku) === -1 || !productState?.sku) {
      setIsSku(false)
    } else {
      setIsSku(true)
    }
  }, [productState])

  useEffect(() => {
    if (productState?.weight) {
      setIsShowPriceByWeight(true)
    } else {
      setIsShowPriceByWeight(false)
    }
  }, [productState?.weight])

  useEffect(() => {
    if (formState?.changes?.weight && !productState?.weight_unit && !(formState?.changes?.weight_unit)) {
      handleClickProperty('weight_unit', 'grams')
    }
  }, [formState?.changes?.weight])

  useEffect(() => {
    if (formState?.changes?.minimum_per_order && !(formState?.changes?.maximum_per_order || formState?.changes?.maximum_per_order === null)) {
      handleClickProperty('maximum_per_order', productState?.maximum_per_order)
    }
    if ((formState?.changes?.maximum_per_order || formState?.changes?.maximum_per_order === null) && !(formState?.changes?.minimum_per_order)) {
      handleClickProperty('minimum_per_order', productState?.minimum_per_order)
    }
  }, [formState?.changes])

  return (
    <PropertiesContainer onSubmit={formMethods.handleSubmit(onSubmit)}>
      {isSku && (
        <>
          <TextField
            label='SKU'
            name='sku'
            id='sku'
            placeholder={t('SKU', 'Stock Keeping Unit (SKU)')}
            defaultValue={parseInt(productState?.sku) !== -1 ? productState?.sku : ''}
            onChange={(value) => handleClickProperty('sku', value ?? null)}
          />
        </>
      )}
      <LabelCustom htmlFor='estimated'>{t('ESTIMATED_PERSON', 'Estimated person')}</LabelCustom>
      <TypeSelectWrapper>
        <Select
          notAsync
          defaultValue={productState?.estimated_person ?? 'no_apply'}
          options={estimatedPersons}
          onChange={(val) => handleClickProperty('estimated_person', val === 'no_apply' ? null : val)}
        />
      </TypeSelectWrapper>
      <LabelCustom htmlFor='tax'>{t('TAXES', 'Taxes')}</LabelCustom>
      <TypeSelectWrapper>
        {renderCatalogFallback(
          catalogState?.taxes,
          t('PRODUCT_TAX_CATALOG_LOAD_ERROR', 'Could not load taxes. Please try again.')
        ) || (
          <>
            <MultiSelect
              placeholder={t('SELECT_TAXES', 'Select taxes')}
              options={Object.values(taxes).map(tax => ({
                value: tax.id,
                content: `${tax.name} (${tax.rate}% ${tax.type === 1 ? t('INCLUDED_ON_PRICE', 'Included on price') : t('NOT_INCLUDED_ON_PRICE', 'Not included on price')})`
              }))}
              defaultValue={getProductTaxIds(productState, formState)}
              onChange={(val) => {
                const current = getProductTaxIds(productState, formState).map(Number)
                const exists = current.some(id => id === Number(val))
                const ids = exists
                  ? current.filter(id => id !== Number(val))
                  : [...current, Number(val)]
                handleClickProperties({ taxes: ids })
              }}
              {...TAX_MULTI_SELECT_PROPS}
            />
            <OptionCenter onClick={() => handleAddTax('taxes')}>
              {t('ADD_NEW_TAX', 'Add new tax')}
            </OptionCenter>
          </>
        )}
      </TypeSelectWrapper>
      <LabelCustom htmlFor='fees'>{t('FEES', 'Fees')}</LabelCustom>
      <TypeSelectWrapper>
        {renderCatalogFallback(
          catalogState?.fees,
          t('PRODUCT_FEE_CATALOG_LOAD_ERROR', 'Could not load fees. Please try again.')
        ) || (feesSelected && (
          <Select
            placeholder={feesSelected.showOnSelected}
            defaultValue={feesSelected?.value ?? 'inherit'}
            options={feesOptions}
            onChange={(val) => handleClickProperty('fee_id', val === 'inherit' ? null : val)}
            onEdit={(val) => setTaxToEdit({ action: 'fees', payload: val })}
            onDelete={(val) => setTaxToDelete({ action: 'fees', id: val })}
          />
        ))}
      </TypeSelectWrapper>
      <FieldRow fullWidth>
        <InputContainer>
          <TextField
            label={t('EXTERNAL_ID', 'External ID')}
            name='external_id'
            placeholder={t('EXTERNAL_ID', 'External ID')}
            defaultValue={productState?.external_id}
            onChange={(value) => handleClickProperty('external_id', value ?? null)}
            disabled={formState.loading}
            autoComplete='off'
            onKeyPress={(e) => {
              if (!/^[0-9]$/.test(e.key)) {
                e.preventDefault()
              }
            }}
          />
        </InputContainer>
      </FieldRow>
      <FieldRow>
        <InputContainer>
          <TextField
            label={t('PRODUCT_COST', 'Product cost')}
            name='cost_price'
            id='cost_price'
            placeholder='0.00'
            defaultValue={productState?.cost_price ?? ''}
            onChange={(value) => handleClickProperty('cost_price', value ?? null)}
            disabled={formState.loading}
            autoComplete='off'
            onKeyPress={(e) => {
              if (!/^[0-9.]$/.test(e.key)) {
                e.preventDefault()
              }
            }}
          />
        </InputContainer>
        <InputContainer>
          <TextField
            label={t('PRODUCT_REGULAR_COST', 'Product cost - regular price')}
            name='cost_offer_price'
            id='cost_offer_price'
            placeholder='0.00'
            defaultValue={productState?.cost_offer_price ?? ''}
            onChange={(value) => handleClickProperty('cost_offer_price', value ?? null)}
            disabled={formState.loading}
            autoComplete='off'
            onKeyPress={(e) => {
              if (!/^[0-9.]$/.test(e.key)) {
                e.preventDefault()
              }
            }}
          />
        </InputContainer>
      </FieldRow>
      <FieldRow>
        <InputContainer>
          <TextField
            label={t('MINIMUM_QUANTITY_ORDER', 'Minimum quantity to order')}
            name='minimum_per_order'
            id='minimum_per_order'
            placeholder='0'
            defaultValue={productState?.minimum_per_order ?? ''}
            ref={formMethods.register({
              required: t('MINIMUM_QUANTITY_REQUIRED', 'The minimum quantity is required')
            })}
            onChange={(value) => handleClickProperty('minimum_per_order', value ?? null)}
            disabled={formState.loading}
            autoComplete='off'
            onKeyPress={(e) => {
              if (!/^[0-9.]$/.test(e.key)) {
                e.preventDefault()
              }
            }}
          />
        </InputContainer>
        <InputContainer>
          <TextField
            label={t('MAXIMUM_QUANTITY_ORDER', 'Maximum quantity to order')}
            name='maximum_per_order'
            id='maximum_per_order'
            placeholder={t('NO_LIMITS_IN_MAX_QUANTITY_TO_ORDER', 'No limits in max quantity to order')}
            defaultValue={productState?.maximum_per_order ?? ''}
            onChange={(value) => { handleClickProperty('maximum_per_order', value === '' ? null : value) }}
            disabled={formState.loading}
            autoComplete='off'
            onKeyPress={(e) => {
              if (!/^[0-9.]$/.test(e.key)) {
                e.preventDefault()
              }
            }}
          />
        </InputContainer>
      </FieldRow>
      <FieldRow>
        <InputContainer className={`${isShowPriceByWeight ? 'growUnset showWeight' : 'growUnset'}`}>
          <TextField
            label={t('CALORIES', 'Calories')}
            name='calories'
            id='calories'
            placeholder='0.00'
            defaultValue={productState?.calories ?? ''}
            onChange={(value) => handleClickProperty('calories', value ?? null)}
            disabled={formState.loading}
            autoComplete='off'
            onKeyPress={(e) => {
              if (!/^[0-9.]$/.test(e.key)) {
                e.preventDefault()
              }
            }}
          />
        </InputContainer>
        {isShowPriceByWeight && (
          <InputContainer>
            <LabelCustom htmlFor='weight'>{t('PRODUCT_WEIGHT', 'Product weight')}</LabelCustom>
            <WeightWrapper>
              <TextField
                aria-label={t('PRODUCT_WEIGHT', 'Product weight')}
                name='weight'
                id='weight'
                placeholder='0.00'
                defaultValue={productState?.weight ?? ''}
                onChange={(value) => handleClickProperty('weight', value ?? null)}
                disabled={formState.loading}
                autoComplete='off'
                onKeyPress={(e) => {
                  if (!/^[0-9.]$/.test(e.key)) {
                    e.preventDefault()
                  }
                }}
              />
              <Select
                notAsync
                defaultValue={productState?.weight_unit ?? 'grams'}
                options={weightUnitOptions}
                onChange={(val) => handleClickProperty('weight_unit', val ?? 'grams')}
              />
            </WeightWrapper>
          </InputContainer>
        )}
      </FieldRow>
      <PropertyOptionWrapper>
        <PropertyOption>
          <Switch
            defaultChecked={productState?.featured || false}
            onCheckedChange={enabled => handleClickProperty('featured', enabled)}
          >{t('FEATURED', 'Featured')}</Switch>
        </PropertyOption>
        <PropertyOption>
          <Switch
            defaultChecked={productState?.upselling || false}
            onCheckedChange={enabled => handleClickProperty('upselling', enabled)}
          >{t('UPSELLING', 'Upselling')}</Switch>
        </PropertyOption>
        <PropertyOption>
          <Switch
            checked={isSku}
            onCheckedChange={enabled => handleEnableSKU(enabled)}
          >{t('SKU', 'Stock Keeping Unit (SKU)')}</Switch>
        </PropertyOption>
        <PropertyOption>
          <Switch
            defaultChecked={productState?.hide_special_instructions}
            onCheckedChange={enabled => handleClickProperty('hide_special_instructions', enabled)}
          >{t('HIDE_SPECIAL_INSTRUCTIONS', 'Hide special instructions')}</Switch>
        </PropertyOption>
        <PropertyOption>
          <Switch
            checked={isShowPriceByWeight}
            onCheckedChange={enabled => handleEnablePriceWeight(enabled)}
          >{t('SHOW_PRICE_BY_WEIGHT', 'Show price by weight')}</Switch>
        </PropertyOption>
        <PropertyOption>
          <Switch
            defaultChecked={productState?.is_alcohol}
            onCheckedChange={enabled => handleClickProperty('is_alcohol', enabled)}
          >{t('IS_ALCOHOL', 'Is Alcohol')}</Switch>
        </PropertyOption>
      </PropertyOptionWrapper>
      <Button
        type='submit'
        variant='primary'
        disabled={formState.loading || Object.keys(formState?.changes).length === 0}
      >
        {formState?.loading ? t('LOADING', 'Loading') : t('SAVE', 'Save')}
      </Button>
      {!!taxToEdit?.action && (
        <Dialog
          open={!!taxToEdit?.action}
          onOpenChange={(next) => { if (!next) handleCloseModal() }}
          size='lg'
          title={typeof taxToEdit?.payload === 'boolean'
            ? t(`ADD_${getTaxOrFeeString(taxToEdit?.action).toUpperCase()}`, `Add ${getTaxOrFeeString(taxToEdit?.action)}`)
            : t(`EDIT_${getTaxOrFeeString(taxToEdit?.action).toUpperCase()}`, `Edit ${getTaxOrFeeString(taxToEdit?.action)}`)}
          closeLabel={t('CLOSE', 'Close')}
        >
          {/* the dialog is a portal, but React still bubbles its form's submit to the product form around it (it validated the
              product's «minimum quantity» and raised an error on every Accept): the tax form's submit stops here */}
          <div onSubmit={(event) => event.stopPropagation()}>
            <EditTaxManager
              type={taxToEdit?.action}
              data={taxToEdit?.payload}
              onChange={handleChangeTax}
              formChanges={formTaxChanges}
              onClose={handleCloseModal}
              handleSave={handleSaveTax}
            />
          </div>
        </Dialog>
      )}
      {/* deleting a tax or a fee asks first (accept deletes, close keeps it); every other message is an alert with one Accept */}
      <ConfirmDialog
        open={alertState.open && !!taxToDelete.action}
        title={t(`DELETE_${getTaxOrFeeString(taxToDelete?.action).toUpperCase()}`, `Delete ${getTaxOrFeeString(taxToDelete?.action)}`)}
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={() => deleteTax(taxToDelete)}
        onCancel={() => closeAlert()}
      >
        {alertState.content}
      </ConfirmDialog>
      <AlertDialog
        open={alertState.open && !taxToDelete.action}
        title={t('ERROR', 'Error')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={() => closeAlert()}
      />
    </PropertiesContainer>
  )
}

export const ProductDetailsAdvanced = (props) => {
  const productAdvancedProps = {
    ...props,
    UIComponent: ProductDetailsAdvancedUI
  }
  return <ProductDetailsAdvancedController {...productAdvancedProps} />
}
