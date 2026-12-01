import React, { useState, useEffect } from 'react'
import {
  useLanguage,
  DriverGroupDeliveryDetails as DriverGroupDeliveryDetailsController
} from '../../../../../index'
import { DriverGroupDeliveryZoneList } from '../DriversGroupDeliveryZoneList'
import { Button } from '../../Shared/Product/Button'
import { Dialog } from '../../Shared/Product/Dialog'
import { getApiMessageDefault, translateApiMessage } from '../../../../../utils/translateApiMessage'

import {
  Container
} from './styles'

const DriverGroupDeliveryDetailsUI = (props) => {
  const {
    drivergroup,
    setIsExtendExtraOpen,
    formState,
    onDeliveryStateSave,
    actionState,
    zoneListState,
    handleChangeZoneState,
    handleChangeAllZoneState,
    handleParentSidebarMove,
    zoneList,
    setZoneList,
    setIsOpenDetails,
    isOpenDetails,
    actionDisabled
  } = props

  const [, t] = useLanguage()
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const alertContent = alertState.content
  const translateAlert = message => translateApiMessage(t, message, message, getApiMessageDefault(message))

  useEffect(() => {
    if (!actionState?.error) return
    setAlertState({
      open: true,
      content: actionState?.error
    })
  }, [actionState?.error])

  return (
    <Container
      disabled={actionDisabled}
    >
      <DriverGroupDeliveryZoneList
        setZoneList={setZoneList}
        handleParentSidebarMove={handleParentSidebarMove}
        drivergroup={drivergroup}
        zoneList={zoneList}
        setIsExtendExtraOpen={setIsExtendExtraOpen}
        onClose={() => setIsExtendExtraOpen(false)}
        zoneListState={zoneListState}
        handleChangeZoneState={handleChangeZoneState}
        handleChangeAllZoneState={handleChangeAllZoneState}
        setIsOpenDetails={setIsOpenDetails}
        isOpenDetails={isOpenDetails}
      />
      <Button
        variant='primary'
        disabled={actionState?.loading || (Object?.keys(formState?.changes)?.length === 0 && !zoneListState?.isDirty)}
        onClick={() => onDeliveryStateSave()}
      >
        {t('SAVE', 'Save')}
      </Button>
      <Dialog
        open={alertState?.open}
        title={t('WEB_APPNAME', 'Ordering')}
        closeLabel={t('CLOSE', 'Close')}
        size='sm'
        scrimDismissible={false}
        role='alertdialog'
        description={typeof alertContent === 'string'
          ? translateAlert(alertContent)
          : Array.isArray(alertContent) && (
            <ul>
              {alertContent.flat().map((message, index) => typeof message === 'string' && (
                <li key={index}>{translateAlert(message)}</li>
              ))}
            </ul>
          )}
        onOpenChange={next => { if (!next) setAlertState({ open: false, content: [] }) }}
        footer={
          <Button variant='primary' onClick={() => setAlertState({ open: false, content: [] })}>{t('ACCEPT', 'Accept')}</Button>
        }
      />
    </Container>
  )
}

export const DriverGroupDeliveryDetails = (props) => {
  const driverGroupDeliveryProps = {
    ...props,
    UIComponent: DriverGroupDeliveryDetailsUI
  }
  return <DriverGroupDeliveryDetailsController {...driverGroupDeliveryProps} />
}
