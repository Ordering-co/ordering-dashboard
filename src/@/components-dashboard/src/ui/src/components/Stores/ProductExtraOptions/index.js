import React, { useState, useEffect } from 'react'
import {
  useLanguage,
  ProductExtraOptions as ProductExtraOptionsController
} from '../../../../../index'
import { useForm, Controller } from 'react-hook-form'
import { useWindowSize } from '../../../hooks/useWindowSize'
import { useTheme } from 'styled-components'
import { bytesConverter } from '../../../utils'
import { ImageCrop } from '../../Shared'
import { AlertDialog, ConfirmDialog, Dialog, IconButton, Menu } from '../../Shared/Product'
import { CirclePlus, X, Ellipsis, Image as ImageIcon, ChevronRight } from '../../Shared/Icon'
import { ProductExtraMetaFields } from '../ProductExtraMetaFields'
import { ProductExtraOptionDetails } from '../ProductExtraOptionDetails'
import { ProductOptionExternalId } from '../ProductOptionExternalId'
import './product-extra-options.css'

import {
  MainContainer,
  OptionsContainer,
  Header,
  OptionNameContainer,
  OptionImage,
  AddOptionForm,
  OptionsList,
  OptionItem,
  MinimumPurchase,
  MaxPurchase,
  ArrowWrpper,
  DragImageWrapper
} from './styles'

const ProductExtraOptionsUI = (props) => {
  const {
    open,
    onClose,
    extraState,
    changesState,
    handleChangeInput,
    handleChangeOptionEnable,
    handleChangeAddOption,
    addChangesState,
    handleAddOption,
    business,
    editOptionId,
    handleDeleteExtra,
    handleUpdateBusinessState,
    handleSucccessDeleteOption,
    curOption,
    openModal,
    setCurOption,
    setOpenModal,
    handleOpenModal,
    handleChangeExtraName,
    handleChangeItem,

    dragoverOptionId,
    isOptionsBottom,
    handleDragStart,
    hanldeDragOver,
    handleDrop,
    handleDragEnd,
    handleUpdateExtraState,
    handleDuplicateExtra,
    setExtraState
  } = props

  const theme = useTheme()
  const [, t] = useLanguage()
  const { width } = useWindowSize()
  const { control, handleSubmit, errors, setValue } = useForm({
    defaultValues: addChangesState
  })

  const [extraName, setExtraName] = useState(extraState.extra?.name || '')
  const [timer, setTimer] = useState(null)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const [isMaxError, setIsMaxError] = useState(false)
  const [cropState, setCropState] = useState({ name: null, data: null, open: false })
  const [externalId, setExternalId] = useState()

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleChangeAddOptionInput = (e, min) => {
    if (min) {
      if (parseInt(e.target.value) > parseInt(addChangesState?.max)) return
    } else {
      if (parseInt(e.target.value) < parseInt(addChangesState?.min)) return
    }
    handleChangeAddOption(e)
  }

  const handleFiles = (files, optionId) => {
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
        setCropState({ name: 'image', data: reader.result, open: true, id: optionId })
      }
    }
  }

  const handleChangePhoto = (croppedImg) => {
    handleChangeItem({ [cropState?.name]: croppedImg }, cropState?.id)
    setCropState({ name: null, data: null, open: false })
  }

  const actionSidebar = (value) => {
    if (!value) {
      onClose()
    }
    setIsMenuOpen(value)
  }

  const onSubmit = (formValues) => {
    handleAddOption(formValues)
  }

  const onChangeAddExtraOptionName = (e) => {
    e.persist()
    clearTimeout(timer)
    const _timer = setTimeout(function () {
      if (e.target.value) {
        handleSubmit(onSubmit)()
      }
    }, 750)
    setTimer(_timer)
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
    if (isMenuOpen) {
      if (width < 1000) {
        document.getElementById('extra_options').style.width = '100%'
      } else {
        document.getElementById('extra_options').style.width = 'var(--od-x-extra-panel)'
      }
    }
  }, [width])

  useEffect(() => {
    if (!open) return
    actionSidebar(true)
  }, [open])

  const closeOptionDetails = () => {
    setOpenModal({ ...openModal, edit: false })
    setCurOption(false)
    setIsMaxError(false)
  }

  const handleDeleteExtraClick = () => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_EXTRA', 'Are you sure that you want to delete this extra?'),
      handleOnAccept: () => {
        handleDeleteExtra()
        setConfirm({ ...confirm, open: false })
      }
    })
  }

  const onChangeExtraName = (e) => {
    e.persist()
    clearTimeout(timer)
    setExtraName(e.target.value)
    const _timer = setTimeout(function () {
      handleChangeExtraName(e, extraState.extra.id)
    }, 750)
    setTimer(_timer)
  }

  const handleUpdateExternalId = () => {
    handleUpdateExtraState(extraState.extra?.id, { external_id: externalId })
    setOpenModal({ ...openModal, externalId: false })
  }

  useEffect(() => {
    if (!addChangesState?.name && addChangesState?.min === 1 && addChangesState?.max === 1) {
      setValue('name', addChangesState?.name || '')
      setValue('min', addChangesState?.min || '')
      setValue('max', addChangesState?.max || '')
    }
  }, [addChangesState])

  useEffect(() => {
    setExtraName(extraState.extra?.name)
  }, [extraState.extra?.name])

  useEffect(() => {
    setExternalId(extraState?.extra?.external_id)
  }, [extraState?.extra?.external_id])

  return (
    <MainContainer id='extra_options' className='product-extra-options'>
      <OptionsContainer>
        <Header>
          <input
            type='text'
            placeholder={t('NAME', '')}
            value={extraName}
            onChange={(e) => onChangeExtraName(e)}
          />
          <div>
            <Menu
              icon={Ellipsis}
              label={t('MORE_ACTIONS', 'More actions')}
              items={[
                { key: 'custom-fields', label: t('CUSTOM_FIELDS', 'Custom Fields'), onSelect: () => setOpenModal({ ...openModal, metaField: true }) },
                { key: 'duplicate', label: t('DUPLICATE', 'Duplicate'), onSelect: handleDuplicateExtra },
                { key: 'external-id', label: t('EXTERNAL_ID', 'External ID'), onSelect: () => setOpenModal({ ...openModal, externalId: true }) },
                { key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: () => handleDeleteExtraClick() }
              ]}
            />
            <IconButton
              icon={X}
              label={t('CLOSE', 'Close')}
              className='pxo-close'
              onClick={() => onClose()}
            />
          </div>
        </Header>

        <OptionsList>
          <OptionItem isHeader>
            <OptionNameContainer isHeader>{t('NAME', 'Name')}</OptionNameContainer>
            <MinimumPurchase className='pxo-qty' isHeader>{t('MINIMUM', 'Min')}</MinimumPurchase>
            <MaxPurchase className='pxo-qty' isHeader>{t('MAX', 'Max')}</MaxPurchase>
            <ArrowWrpper />
          </OptionItem>
          {extraState.extra?.options && extraState.extra?.options.sort((a, b) => a.rank - b.rank).map((option, index) => {
            const isLastOption = index === extraState.extra?.options.length - 1
            return (
              <OptionItem
                key={option.id}
                active={option.id === curOption?.id}
                onClick={() => handleOpenModal(option, 'edit')}
                isDragOver={dragoverOptionId === option.id}
                isBorderBottom={isOptionsBottom && isLastOption}
                onDragOver={e => hanldeDragOver(e, option, isLastOption)}
                onDrop={e => handleDrop(e, option)}
                onDragEnd={handleDragEnd}
                className='draggable-option'
              >
                <OptionNameContainer>
                  <DragImageWrapper className='pxo-drag'>
                    <img
                      src={theme.images.icons?.sixDots}
                      alt='six dots'
                      draggable={!extraState?.loading}
                      onDragStart={e => handleDragStart(e, option)}
                    />
                  </DragImageWrapper>
                  <OptionImage className='pxo-option-image'>
                    {option?.image
                      ? (
                      <img src={option?.image} alt='option image' loading='lazy' />
                        )
                      : (
                      <ImageIcon />
                        )}
                  </OptionImage>
                  <span>{option.name}</span>
                </OptionNameContainer>
                <MinimumPurchase className='pxo-qty'>{option?.min}</MinimumPurchase>
                <MaxPurchase className='pxo-qty'>{option?.max}</MaxPurchase>
                <ArrowWrpper>
                  <ChevronRight />
                </ArrowWrpper>
              </OptionItem>
            )
          })}
        </OptionsList>

        <AddOptionForm
          className='pxo-add-form'
          onSubmit={handleSubmit(onSubmit)}
        >
          <OptionNameContainer>
            <Controller
              name='name'
              control={control}
              render={({ onChange, value }) => (
                <input
                  name='name'
                  placeholder={t('WRITE_A_NAME', 'Write a name')}
                  value={value}
                  onChange={(e) => {
                    onChange(e)
                    onChangeAddExtraOptionName(e)
                  }}
                  autoComplete='off'
                  readOnly={extraState?.loading}
                />
              )}
              rules={{
                required: t('NAME_REQUIRED', 'The name is required.')
              }}
            />
          </OptionNameContainer>
          <Controller
            name='min'
            control={control}
            render={({ onChange, value }) => (
              <input
                name='min'
                value={value}
                onChange={(e) => {
                  onChange(e)
                  handleChangeAddOptionInput(e, true)
                }}
                onKeyPress={(e) => {
                  if (!/^[0-9.]$/.test(e.key)) {
                    e.preventDefault()
                  }
                }}
                autoComplete='off'
              />
            )}
            rules={{
              required: t('MIN_PURCHASED_REQUIRED', 'The min is required.')
            }}
          />
          <Controller
            name='max'
            control={control}
            render={({ onChange, value }) => (
              <input
                name='max'
                value={value}
                onChange={(e) => {
                  onChange(e)
                  handleChangeAddOptionInput(e, false)
                }}
                onKeyPress={(e) => {
                  if (!/^[0-9.]$/.test(e.key)) {
                    e.preventDefault()
                  }
                }}
                autoComplete='off'
              />
            )}
            rules={{
              required: t('MAX_PURCHASED_REQUIRED', 'The max is required.')
            }}
          />
          <IconButton
            icon={CirclePlus}
            label={t('ADD', 'Add')}
            type='submit'
            style={{ visibility: 'hidden' }}
          />
        </AddOptionForm>
      </OptionsContainer>

      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => closeAlert()}
      />
      <ConfirmDialog
        title={t('WEB_APPNAME', 'Ordering')}
        open={confirm.open}
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={confirm.handleOnAccept}
        onCancel={() => setConfirm({ ...confirm, open: false })}
      >
        {confirm.content}
      </ConfirmDialog>
      {openModal?.edit && (
        <Dialog
          open={openModal?.edit}
          onOpenChange={(next) => { if (!next) closeOptionDetails() }}
          size='lg'
          className='pxo-wide-dialog'
          title={t('PRODUCT_OPTION', 'Product option')}
          closeLabel={t('CLOSE', 'Close')}
        >
          <ProductExtraOptionDetails
            business={business}
            extra={extraState.extra}
            option={curOption}
            optionChangesState={editOptionId === curOption.id ? changesState : {}}
            handleOptionFiles={handleFiles}
            handleChangeOptionInput={handleChangeInput}
            handleChangeOptionEnable={handleChangeOptionEnable}
            onClose={closeOptionDetails}
            handleUpdateBusinessState={handleUpdateBusinessState}
            handleSucccessDeleteOption={handleSucccessDeleteOption}
            isMaxError={isMaxError}
            parentExtraState={extraState}
            setParentExtraState={setExtraState}
          />
        </Dialog>
      )}
      {openModal?.metaField && (
        <Dialog
          open={openModal?.metaField}
          onOpenChange={(next) => { if (!next) setOpenModal({ ...openModal, metaField: false }) }}
          size='lg'
          className='pxo-wide-dialog'
          title={t('CUSTOM_FIELDS', 'Custom Fields')}
          closeLabel={t('CLOSE', 'Close')}
        >
          <ProductExtraMetaFields
            businessId={business.id}
            extraId={extraState.extra.id}
          />
        </Dialog>
      )}
      {openModal?.externalId && (
        <Dialog
          open={openModal?.externalId}
          onOpenChange={(next) => { if (!next) setOpenModal({ ...openModal, externalId: false }) }}
          size='md'
          title={t('PRODUCT_EXTRA', 'Product extra')}
          closeLabel={t('CLOSE', 'Close')}
        >
          <ProductOptionExternalId
            value={externalId}
            handleChange={setExternalId}
            handleUpdate={handleUpdateExternalId}
          />
        </Dialog>
      )}
      <Dialog
        open={!!cropState?.open}
        onOpenChange={(next) => { if (!next) setCropState({ ...cropState, open: false }) }}
        size='lg'
        title={t('IMAGE_CROP', 'Image crop')}
        closeLabel={t('CLOSE', 'Close')}
      >
        {cropState?.open && (
          <ImageCrop
            photo={cropState?.data}
            handleChangePhoto={handleChangePhoto}
          />
        )}
      </Dialog>
    </MainContainer>
  )
}

export const ProductExtraOptions = (props) => {
  const productExtraOptionsProps = {
    ...props,
    UIComponent: ProductExtraOptionsUI
  }
  return <ProductExtraOptionsController {...productExtraOptionsProps} />
}
