import React, { useState, useEffect, useId } from 'react'
import { useLanguage, BusinessPlaceGroup as BusinessPlaceGroupController } from '../../../../../index'
import { useForm } from 'react-hook-form'
import { AlertDialog, Button, Checkbox, Menu, Sheet, Skeleton, TextField, useLeaveGuard, useRequestLeave } from '../../Shared/Product'
import { ChevronRight, Ellipsis, Trash2 } from '../../Shared/Icon'
import { BusinessPlace } from '../BusinessPlace'

import {
  Body,
  Options,
  RowsHead,
  Rows,
  Row,
  RowCheck,
  RowOpen,
  RowName
} from './styles'

const SKELETON_ROWS = 5

/**
 * The rows of a list of places (here) or of place groups (BusinessPlaceGroupList): «select all» head, one row per item with its
 * checkbox (enabled) and a name that opens it, and skeleton rows while loading. `isAllChecked()` is only read with items.
 */
export const PlaceRows = ({ label, items, loading, activeId, isAllChecked, onToggleAll, onToggle, onOpen }) => {
  const [, t] = useLanguage()

  if (loading) {
    return (
      <div role='status' aria-busy='true'>
        <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
        <Rows>
          {[...Array(SKELETON_ROWS).keys()].map(i => (
            <Row key={i}>
              <Skeleton shape='box' size='var(--od-x-checkbox-box)' block='var(--od-x-checkbox-box)' />
              <Skeleton size='40%' />
            </Row>
          ))}
        </Rows>
      </div>
    )
  }

  return (
    <div>
      {items?.length > 0 && (
        <RowsHead>
          <Checkbox checked={isAllChecked()} onCheckedChange={() => onToggleAll()}>{label}</Checkbox>
        </RowsHead>
      )}
      <Rows aria-label={label}>
        {items?.map((item, i) => (
          <Row key={item?.id ?? i} aria-current={activeId != null && activeId === item?.id ? 'true' : undefined}>
            <RowCheck>
              <Checkbox checked={!!item?.enabled} label={item?.name} onCheckedChange={() => onToggle(item)} />
            </RowCheck>
            <RowOpen type='button' onClick={() => onOpen(item)}>
              <RowName>{item?.name}</RowName>
              <ChevronRight className='odc-icon odc-icon-flip' />
            </RowOpen>
          </Row>
        ))}
      </Rows>
    </div>
  )
}

export const BusinessPlaceGroupUI = (props) => {
  const {
    open,
    onClose,
    placeGroup,
    formState,
    handleChangeInput,
    handleAddPlaceGroup,
    handleUpdatePlaceGroup,
    handleDeletePlaceGroup,
    placeList,
    handleSuccessDeletePlace,
    handleSuccessAddPlace,
    handleSuccessUpdatePlace,
    handleChangePlaceEnabled,
    businessId,
    handleMultiPlaceChangeEnabled,
    getMultiPlaceCheckStatus
  } = props

  const [, t] = useLanguage()
  const formMethods = useForm()
  const formId = useId()

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [selectedPlace, setSelectedPlace] = useState(null)
  const [openModal, setOpenModal] = useState(false)

  const handleOpenModal = (place) => {
    setSelectedPlace(place)
    setOpenModal(true)
  }

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const onSubmit = () => {
    if (placeGroup) handleUpdatePlaceGroup()
    else handleAddPlaceGroup()
  }

  // The Sheet also closes on Escape and on the scrim: with an unsaved name it asks first (the store editor's leave dialog).
  // Unmounting on close drops the changes, so `discard` has nothing left to undo.
  const pendingChanges = Object.keys(formState?.changes ?? {}).length
  useLeaveGuard({ dirty: pendingChanges > 0, count: pendingChanges, save: () => formMethods.handleSubmit(onSubmit)(), discard: () => {} })
  const requestLeave = useRequestLeave()
  const handleSheetClose = () => (pendingChanges > 0 ? requestLeave(onClose) : onClose())

  const handleCloseModal = () => {
    setOpenModal(false)
    setSelectedPlace(null)
  }

  const handleCheckBoxChange = (place) => {
    handleChangePlaceEnabled(place?.id, { enabled: !place?.enabled })
  }

  const handleUpdateSelectedPlace = (place) => {
    setSelectedPlace(place)
  }

  useEffect(() => {
    if (Object.keys(formMethods.errors).length > 0) {
      setAlertState({
        open: true,
        content: Object.values(formMethods.errors).map(error => error.message)
      })
    }
  }, [formMethods.errors])

  return (
    <>
      <Sheet
        open={!!open}
        onOpenChange={(next) => { if (!next) handleSheetClose() }}
        title={placeGroup ? (placeGroup.name ?? '') : t('NEW_PLACE', 'New place')}
        closeLabel={t('CLOSE', 'Close')}
        footer={(
          <>
            {placeGroup && (
              <Menu
                icon={Ellipsis}
                label={t('MORE_ACTIONS', 'More actions')}
                items={[{ key: 'delete', label: t('DELETE', 'Delete'), icon: Trash2, tone: 'danger', onSelect: () => handleDeletePlaceGroup() }]}
              />
            )}
            <Button
              type='submit'
              form={formId}
              variant='primary'
              busy={!!formState?.loading}
              disabled={Object.keys(formState?.changes).length === 0}
            >
              {placeGroup ? t('SAVE', 'Save') : t('ADD', 'Add')}
            </Button>
          </>
        )}
      >
        <Body>
          <form id={formId} onSubmit={formMethods.handleSubmit(onSubmit)}>
            <TextField
              label={t('NAME', 'Name')}
              name='name'
              autoComplete='off'
              onChange={(value) => handleChangeInput({ target: { name: 'name', value } })}
              value={formState?.changes?.name ?? placeGroup?.name ?? ''}
              ref={formMethods.register({
                required: t(
                  'VALIDATION_ERROR_REQUIRED',
                  'Name is required'
                ).replace('_attribute_', t('NAME', 'Name'))
              })}
            />
          </form>
          {placeGroup && (
            <Options>
              <PlaceRows
                label={t('OPTIONS', 'Options')}
                items={placeList?.places}
                loading={placeList?.loading}
                activeId={selectedPlace?.id}
                isAllChecked={getMultiPlaceCheckStatus}
                onToggleAll={handleMultiPlaceChangeEnabled}
                onToggle={handleCheckBoxChange}
                onOpen={handleOpenModal}
              />
              <div>
                <Button variant='link' onClick={() => handleOpenModal(null)}>{t('ADD_OPTION', 'Add option')}</Button>
              </div>
            </Options>
          )}
        </Body>
      </Sheet>
      <AlertDialog
        title={t('PLACES', 'Places')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => closeAlert()}
      />
      {openModal && (
        <BusinessPlace
          businessId={businessId}
          place={selectedPlace}
          placeGroup={placeGroup}
          handleUpdateSelectedPlace={handleUpdateSelectedPlace}
          handleSuccessUpdatePlace={handleSuccessUpdatePlace}
          handleSuccessAddPlace={handleSuccessAddPlace}
          handleSuccessDeletePlace={handleSuccessDeletePlace}
          onClose={() => handleCloseModal()}
        />
      )}
    </>
  )
}

export const BusinessPlaceGroup = (props) => {
  const businessPlaceProps = {
    ...props,
    UIComponent: BusinessPlaceGroupUI
  }
  return <BusinessPlaceGroupController {...businessPlaceProps} />
}
