import React, { useState, useEffect, useId } from 'react'
import { useLanguage, BusinessPlace as BusinessPlaceController } from '../../../../../index'
import { useForm } from 'react-hook-form'
import { AlertDialog, Button, Dialog, Menu, TextField } from '../../Shared/Product'
import { Ellipsis, Trash2 } from '../../Shared/Icon'

// redesign stores: one place (an option of a place group) is a small Product dialog on top of the place-group sheet
// (a detour from the sheet, never a second side panel). The name is the only field, so the dialog has no styles of its own.
export const BusinessPlaceUI = (props) => {
  const {
    onClose,
    place,
    formState,
    handleChangeInput,
    handleAddPlace,
    handleUpdatePlace,
    handleDeletePlace
  } = props

  const [, t] = useLanguage()
  const formMethods = useForm()
  const formId = useId()

  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const onSubmit = () => {
    if (place) handleUpdatePlace()
    else handleAddPlace()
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
      <Dialog
        open
        size='sm'
        onOpenChange={(next) => { if (!next) onClose() }}
        title={place ? (place.name ?? '') : t('NEW_OPTION', 'New option')}
        closeLabel={t('CLOSE', 'Close')}
        footer={(
          <>
            {place && (
              <Menu
                icon={Ellipsis}
                label={t('MORE_ACTIONS', 'More actions')}
                items={[{ key: 'delete', label: t('DELETE', 'Delete'), icon: Trash2, tone: 'danger', onSelect: () => handleDeletePlace() }]}
              />
            )}
            <Button
              type='submit'
              form={formId}
              variant='primary'
              busy={!!formState?.loading}
              disabled={Object.keys(formState?.changes).length === 0}
            >
              {place ? t('SAVE', 'Save') : t('ADD', 'Add')}
            </Button>
          </>
        )}
      >
        <form id={formId} onSubmit={formMethods.handleSubmit(onSubmit)}>
          <TextField
            label={t('NAME', 'Name')}
            name='name'
            autoComplete='off'
            onChange={(value) => handleChangeInput({ target: { name: 'name', value } })}
            value={formState?.changes?.name ?? place?.name ?? ''}
            ref={formMethods.register({
              required: t(
                'VALIDATION_ERROR_REQUIRED',
                'Name is required'
              ).replace('_attribute_', t('NAME', 'Name'))
            })}
          />
        </form>
      </Dialog>
      <AlertDialog
        title={t('PLACES', 'Places')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => closeAlert()}
      />
    </>
  )
}

export const BusinessPlace = (props) => {
  const businessPlaceProps = {
    ...props,
    UIComponent: BusinessPlaceUI
  }
  return <BusinessPlaceController {...businessPlaceProps} />
}
