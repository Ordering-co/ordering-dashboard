import React from 'react'
import { useLanguage, DriversGroupOrders as DriversGroupOrdersController } from '../../../../../index'
import { useTheme } from 'styled-components'
import { Checkbox, TextField } from '../../Shared/Product'

import {
  GroupOrdersContainer,
  FieldWrapper,
  MapsApiDescriptionContainer,
  MaxTimeInputsContainer,
  IconImage,
  MaxTimeBusinessInputContainer,
  FieldRowContainer
} from './styles'

const DriversGroupOrdersUI = (props) => {
  const {
    curDriversGroup,
    changesState,
    handleChangesState,
    maxTimeBetweenOrder,
    maxTimeBetweenBusiness,
    maxTimeBetweenDelivery,
    handleChangeMaxTimeBetweenOrder,
    handleChangeMaxTimeBetweenBusiness,
    handleChangeMaxTimeBetweenDelivery,
    onChangeNumberInput
  } = props

  const [, t] = useLanguage()
  const theme = useTheme()

  return (
    <GroupOrdersContainer>
      <h1>{t('GROUP_ORDERS', 'Group orders')}</h1>
      <FieldWrapper>
        <TextField
          id='drivers-group-orders-max-orders'
          label={t('MAX_NUMBER_ORDERS', 'Maximum number of orders')}
          value={changesState?.orders_group_max_orders ?? curDriversGroup?.orders_group_max_orders ?? 0}
          onChange={value => onChangeNumberInput('orders_group_max_orders', value)}
        />
      </FieldWrapper>
      <FieldWrapper as='fieldset'>
        <legend>{t('MAX_TIME_BETWEEN_ORDER', 'Maximum time between orders')}</legend>
        <MaxTimeInputsContainer>
          <TextField
            aria-label={t('HOURS', 'Hours')}
            value={maxTimeBetweenOrder?.hour ?? ''}
            onChange={value => handleChangeMaxTimeBetweenOrder(value, 'hour')}
          />
          <strong aria-hidden='true'>&#8282;</strong>
          <TextField
            aria-label={t('MINUTES', 'Minutes')}
            value={maxTimeBetweenOrder?.minute ?? ''}
            onChange={value => handleChangeMaxTimeBetweenOrder(value, 'minute')}
            maxLength={2}
          />
          <strong aria-hidden='true'>&#8282;</strong>
          <TextField
            aria-label={t('SECONDS', 'Seconds')}
            value={maxTimeBetweenOrder?.second ?? ''}
            onChange={value => handleChangeMaxTimeBetweenOrder(value, 'second')}
            maxLength={2}
          />
        </MaxTimeInputsContainer>
      </FieldWrapper>
      <FieldWrapper>
        <MaxTimeBusinessInputContainer>
          <IconImage
            aria-hidden='true'
            url={theme.images?.icons?.shopToShop}
          />
          <TextField
            id='drivers-group-orders-max-distance-pickup'
            label={t('MAX_DISTANCE_BETWEEN_BUSINESS', 'Maximum distance between businesses in meters')}
            value={changesState?.orders_group_max_distance_between_pickup ?? curDriversGroup?.orders_group_max_distance_between_pickup ?? ''}
            onChange={value => onChangeNumberInput('orders_group_max_distance_between_pickup', value)}
          />
        </MaxTimeBusinessInputContainer>
      </FieldWrapper>
      <FieldWrapper>
        <MaxTimeBusinessInputContainer>
          <IconImage
            aria-hidden='true'
            url={theme.images?.icons?.homeToHome}
          />
          <TextField
            id='drivers-group-orders-max-distance-delivery'
            label={t('MAX_DISTANCE_BETWEEN_DELIVERY', 'Maximum distance between deliveries in meters')}
            value={changesState?.orders_group_max_distance_between_delivery ?? curDriversGroup?.orders_group_max_distance_between_delivery ?? ''}
            onChange={value => onChangeNumberInput('orders_group_max_distance_between_delivery', value)}
          />
        </MaxTimeBusinessInputContainer>
      </FieldWrapper>
      <FieldWrapper>
        <Checkbox
          aria-describedby='drivers-group-orders-use-maps-api-hint'
          checked={Boolean(changesState?.orders_group_use_maps_api ?? curDriversGroup?.orders_group_use_maps_api)}
          onCheckedChange={checked => handleChangesState({ orders_group_use_maps_api: checked })}
        >
          {t('USE_MAPS_API', 'Use maps api')}
        </Checkbox>
        <MapsApiDescriptionContainer id='drivers-group-orders-use-maps-api-hint'>
          <span>{t('GOOGLE_MAPS_EXTRA_COST', 'Using this generates extra charges on your Google Maps usage.')}</span>
          <a href='https://console.cloud.google.com/home/dashboard' target='_blank' rel='noopener noreferrer'>
            {t('GO_TO_GOOGLE_CONSOLE', 'Go to Google Console')}
          </a>
        </MapsApiDescriptionContainer>
      </FieldWrapper>
      {/* (changesState?.type === 0 || (typeof changesState?.type === 'undefined' && driversGroup?.type === 0)) */}
      {(changesState?.orders_group_use_maps_api || (typeof changesState?.orders_group_use_maps_api === 'undefined' && curDriversGroup?.orders_group_use_maps_api)) && (
        <>
          <FieldWrapper as='fieldset'>
            <legend>{t('MAX_TIME_BETWEEN_PICKUP', 'Maximum time between pickup points in seconds')}</legend>
            <FieldRowContainer>
              <IconImage
                aria-hidden='true'
                url={theme.images?.icons?.shopToShop}
              />
              <MaxTimeInputsContainer>
                <TextField
                  aria-label={t('HOURS', 'Hours')}
                  value={maxTimeBetweenBusiness?.hour ?? ''}
                  onChange={value => handleChangeMaxTimeBetweenBusiness(value, 'hour')}
                />
                <strong aria-hidden='true'>&#8282;</strong>
                <TextField
                  aria-label={t('MINUTES', 'Minutes')}
                  value={maxTimeBetweenBusiness?.minute ?? ''}
                  onChange={value => handleChangeMaxTimeBetweenBusiness(value, 'minute')}
                  maxLength={2}
                />
                <strong aria-hidden='true'>&#8282;</strong>
                <TextField
                  aria-label={t('SECONDS', 'Seconds')}
                  value={maxTimeBetweenBusiness?.second ?? ''}
                  onChange={value => handleChangeMaxTimeBetweenBusiness(value, 'second')}
                  maxLength={2}
                />
              </MaxTimeInputsContainer>
            </FieldRowContainer>
          </FieldWrapper>
          <FieldWrapper as='fieldset'>
            <legend>{t('MAX_TIME_BETWEEN_DELIVERY', 'Maximum time between delivery points in seconds')}</legend>
            <FieldRowContainer>
              <IconImage
                aria-hidden='true'
                url={theme.images?.icons?.homeToHome}
              />
              <MaxTimeInputsContainer>
                <TextField
                  aria-label={t('HOURS', 'Hours')}
                  value={maxTimeBetweenDelivery?.hour ?? ''}
                  onChange={value => handleChangeMaxTimeBetweenDelivery(value, 'hour')}
                />
                <strong aria-hidden='true'>&#8282;</strong>
                <TextField
                  aria-label={t('MINUTES', 'Minutes')}
                  value={maxTimeBetweenDelivery?.minute ?? ''}
                  onChange={value => handleChangeMaxTimeBetweenDelivery(value, 'minute')}
                  maxLength={2}
                />
                <strong aria-hidden='true'>&#8282;</strong>
                <TextField
                  aria-label={t('SECONDS', 'Seconds')}
                  value={maxTimeBetweenDelivery?.second ?? ''}
                  onChange={value => handleChangeMaxTimeBetweenDelivery(value, 'second')}
                  maxLength={2}
                />
              </MaxTimeInputsContainer>
            </FieldRowContainer>
          </FieldWrapper>
        </>
      )}
    </GroupOrdersContainer>
  )
}

export const DriversGroupOrders = (props) => {
  const drivesGroupOrdersProps = {
    ...props,
    UIComponent: DriversGroupOrdersUI
  }
  return <DriversGroupOrdersController {...drivesGroupOrdersProps} />
}
