import React, { useState } from 'react'
import { useLanguage, ProductIngredient as ProductIngredientController } from '../../../../../index'
import { Ellipsis, X } from '../../Shared/Icon'
import { Button, ConfirmDialog, IconButton, Menu, TextField } from '../../Shared/Product'
import './product-ingredient-details.css'

const ProductIngredientDetailsUI = (props) => {
  const {
    isAddMode,
    ingredientState,
    changesState,
    handleChangeInput,
    handleDeleteIngredient,
    handleAddIngredient,
    handleUpdateIngredient,
    // inside a dialog (ProductIngredient below 1000px): the dialog has the title and the close button
    embedded
  } = props

  const [, t] = useLanguage()
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })

  const handleDeleteClick = () => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_ITEM', 'Are you sure to delete this _item_?').replace('_item_', t('INGREDIENT', 'Ingredient')),
      handleOnAccept: () => {
        handleDeleteIngredient()
        setConfirm({ ...confirm, open: false })
      }
    })
  }

  const checkKeyDown = (e) => {
    const keyCode = e.keyCode ? e.keyCode : e.which
    if ((ingredientState.loading || Object.keys(changesState).length === 0) || keyCode !== 13) return

    if (isAddMode) handleAddIngredient()
    else handleUpdateIngredient()
  }

  return (
    <>
      <div className='odc-pingd' data-embedded={embedded ? '' : undefined}>
        {(!embedded || !isAddMode) && (
          <div className='odc-pingd-head' data-embedded={embedded ? '' : undefined}>
            {!embedded && (
              <h1>
                {
                  isAddMode
                    ? t('ADD_INGREDIENT', 'Add ingredient')
                    : changesState?.name ?? ingredientState?.ingredient?.name ?? ''
                }
              </h1>
            )}
            <div className='odc-pingd-tools'>
              {!isAddMode && (
                <Menu
                  icon={Ellipsis}
                  label={t('MORE_ACTIONS', 'More actions')}
                  items={[
                    {
                      key: 'delete',
                      label: t('DELETE', 'Delete'),
                      tone: 'danger',
                      onSelect: () => handleDeleteClick()
                    }
                  ]}
                />
              )}
              {!embedded && (
                <IconButton
                  icon={X}
                  label={t('CLOSE', 'Close')}
                  onClick={() => props.onClose && props.onClose()}
                />
              )}
            </div>
          </div>
        )}
        <TextField
          name='name'
          label={t('NAME', 'Name')}
          placeholder={t('NAME', 'Name')}
          value={changesState?.name ?? ingredientState?.ingredient?.name ?? ''}
          onChange={(_value, e) => handleChangeInput(e)}
          onKeyDown={checkKeyDown}
        />

        <Button
          className='odc-pingd-save'
          variant='primary'
          disabled={ingredientState.loading || Object.keys(changesState).length === 0}
          onClick={() => {
            isAddMode ? handleAddIngredient() : handleUpdateIngredient()
          }}
        >
          {isAddMode ? t('ADD', 'Add') : t('SAVE', 'Save')}
        </Button>
      </div>

      <ConfirmDialog
        title={t('WEB_APPNAME', 'Ordering')}
        open={confirm.open}
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onCancel={() => setConfirm({ ...confirm, open: false })}
        onConfirm={() => confirm.handleOnAccept?.()}
      >
        {confirm.content}
      </ConfirmDialog>
    </>
  )
}

export const ProductIngredientDetails = (props) => {
  const ingredientProps = {
    ...props,
    UIComponent: ProductIngredientDetailsUI
  }
  return <ProductIngredientController {...ingredientProps} />
}
