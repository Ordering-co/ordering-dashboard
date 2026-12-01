import React, { useState, useMemo } from 'react'
import { useLanguage, useConfig, GuestCheckoutFieldsSetting as GuestCheckoutFieldsSettingController } from '../../../../../index'
import { SelectField, Skeleton, Switch } from '../../Shared/Product'
import { getSettingsGuestOrderTypeValues } from '../../../utils'
import { validationFieldLabel } from '../../../utils/validationFieldLabel'

import {
  CheckoutFieldsDetailsContainer,
  FieldContainer,
  SelectWrapper,
  Option,
  Note,
  TitleWrapper
} from './styles'

const typesNoDriverTip = [3, 4, 5, 6]

const GuestCheckoutFieldsSettingUI = (props) => {
  const {
    checkoutFieldsState,
    handleChangeCheckoutFieldSetting,
    disableUserColumns,
    disableGuestColumns
  } = props

  const [, t] = useLanguage()
  const [{ configs }] = useConfig()

  const [orderType, setOrderType] = useState('1')
  const hideSettingList = ['city_dropdown_option', 'address', 'address_notes']
  const orderValidationFields = ['name', 'middle_name', 'lastname', 'second_lastname', 'email', 'mobile_phone', 'city_dropdown_option', 'address', 'zipcode', 'address_notes', 'coupon', 'driver_tip', 'comments', 'birthdate']

  // each switch says which field and column it is (the key the cart and customer fields use)
  const switchName = (column, fieldName) => t('CHECKOUT_FIELD_SWITCH_NAME', '_column_: _field_').replace('_column_', column).replace('_field_', fieldName)

  // customers with an account (disableGuestColumns) and guests (disableUserColumns) edit different columns of the same order type fields
  let heading = t('CHECKOUT_FIELDS_BY_ORDER_TYPE', 'Checkout by order type')
  let note = null
  if (disableGuestColumns) {
    heading = t('CHECKOUT_FIELDS_ORDER_TYPE_HEADING', 'Fields by order type')
    note = t('ACCOUNT_CHECKOUT_FIELDS_NOTE', 'Only for customers with an account. Guests use the fields in Guest checkout.')
  } else if (disableUserColumns) {
    heading = t('GUEST_CHECKOUT_FIELDS', 'Guest checkout fields')
    note = t('GUEST_CHECKOUT_FIELDS_NOTE', 'Only for guests, who check out without an account. Each order type has its own fields.')
  }

  const orderTypeList = useMemo(() => {
    const defaultOrderType = getSettingsGuestOrderTypeValues()
    const orderTypes = configs?.order_types_allowed?.options?.filter((item) => defaultOrderType.includes(item.value)).map(item => {
      const text = t(item.text, item.text?.replace('_', ' ').toLowerCase())
      return { value: item.value, label: <Option>{text}</Option>, keywords: [text] }
    })
    return orderTypes || []
  }, [configs?.order_types_allowed, t])

  // the saved toast names what changed (order type, field, column and its new state) with the text the select shows
  const orderTypeName = (orderTypeId) => {
    const text = orderTypeList.find(item => String(item.value) === String(orderTypeId))?.keywords?.[0] || ''
    return text.charAt(0).toUpperCase() + text.slice(1)
  }

  const changeField = (field, column, changes) => {
    const [[key, value]] = Object.entries(changes)
    const message = t('CHECKOUT_FIELD_SAVED_DETAIL', '_order_type_ · _field_ · _column_: _state_')
      .replace('_order_type_', orderTypeName(field?.order_type_id))
      .replace('_field_', validationFieldLabel(t, field?.validation_field))
      .replace('_column_', column)
      .replace('_state_', value ? t('CHECKOUT_FIELD_STATE_ON', 'On') : t('CHECKOUT_FIELD_STATE_OFF', 'Off'))
    handleChangeCheckoutFieldSetting(field?.validation_field_id, field?.order_type_id, { [key]: value }, { message })
  }

  return (
    <>
      <CheckoutFieldsDetailsContainer avoidPadding={disableUserColumns}>
        <TitleWrapper>
          <h1>{heading}</h1>
        </TitleWrapper>
        {note && <Note>{note}</Note>}
        <SelectWrapper>
          <SelectField
            label={t('FRONT_MAIN_EMAIL_ORDER_TYPE', 'Order type')}
            placeholder={t('SELECT_ORDER_TYPE', 'Select order type')}
            value={orderType}
            options={orderTypeList}
            onValueChange={val => setOrderType(val)}
          />
        </SelectWrapper>
        <FieldContainer isHeader>
          <div className='name'>{t('FIELD', 'Field')}</div>
          {!disableUserColumns && (
            <>
              <div className='required'>{t('REQUIRED', 'Required')}</div>
              <div className='status'>{t('STATE', 'Status')}</div>
            </>
          )}
          {!disableGuestColumns && (
            <div className='guest'>{t('REQUIRED_WITH_GUEST', 'Required with guest')}</div>
          )}
        </FieldContainer>
        {checkoutFieldsState?.loading
          ? (
              [...Array(10).keys()].map(i => (
            <FieldContainer key={i}>
              <div className='name'><Skeleton size='40%' /></div>
              <div className='required'>
                <Skeleton size='var(--od-x-switch-width)' block='var(--od-x-switch-height)' shape='round' />
              </div>
              <div className='status'>
                <Skeleton size='var(--od-x-switch-width)' block='var(--od-x-switch-height)' shape='round' />
              </div>
              <div className='guest'>
                <Skeleton size='var(--od-x-switch-width)' block='var(--od-x-switch-height)' shape='round' />
              </div>
            </FieldContainer>
              ))
            )
          : (
          <>
            {checkoutFieldsState.fields
              .filter(item => item?.order_type_id === parseInt(orderType))
              .sort((a, b) => {
                const indexA = orderValidationFields.indexOf(a?.validation_field.code)
                const indexB = orderValidationFields.indexOf(b?.validation_field.code)
                return indexA - indexB
              })
              .map(field => !hideSettingList.includes(field?.validation_field.code) && !(typesNoDriverTip.includes(field?.order_type_id) && field?.validation_field.code === 'driver_tip') && (
                <FieldContainer key={field.id}>
                  <div className='name'>{validationFieldLabel(t, field?.validation_field)}</div>
                  {!disableUserColumns && (
                    <>
                      <div className='required'>
                        <Switch
                          label={switchName(t('REQUIRED', 'Required'), validationFieldLabel(t, field?.validation_field))}
                          defaultChecked={field?.required}
                          onCheckedChange={(val) => changeField(field, t('CHECKOUT_COLUMN_REQUIRED_ACCOUNT', 'Required for customers with an account'), { required: val })}
                        />
                      </div>
                      <div className='status'>
                        <Switch
                          label={switchName(t('STATE', 'Status'), validationFieldLabel(t, field?.validation_field))}
                          defaultChecked={field?.enabled}
                          onCheckedChange={(val) => changeField(field, t('CHECKOUT_COLUMN_ENABLED_ACCOUNT', 'Shown to customers with an account'), { enabled: val })}
                        />
                      </div>
                    </>
                  )}
                  {!disableGuestColumns && (
                    <div className='guest'>
                      <Switch
                        label={switchName(t('REQUIRED_WITH_GUEST', 'Required with guest'), validationFieldLabel(t, field?.validation_field))}
                        defaultChecked={field?.required_with_guest}
                        onCheckedChange={(val) => changeField(field, t('CHECKOUT_COLUMN_REQUIRED_GUEST', 'Required for guests'), { required_with_guest: val })}
                      />
                    </div>
                  )}
                </FieldContainer>
              ))}
          </>
            )}
      </CheckoutFieldsDetailsContainer>
    </>
  )
}
export const GuestCheckoutFieldsSetting = (props) => {
  const guestCheckoutFieldsSettingProps = {
    ...props,
    UIComponent: GuestCheckoutFieldsSettingUI
  }
  return <GuestCheckoutFieldsSettingController {...guestCheckoutFieldsSettingProps} />
}
