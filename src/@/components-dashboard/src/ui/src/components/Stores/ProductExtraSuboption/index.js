import React, { useState, useEffect } from 'react'
import { useLanguage, DragAndDrop, ExamineClick } from '../../../../../index'
import { Ellipsis, Image as ImageIcon } from '../../Shared/Icon'
import { ImageCrop } from '../../Shared'
import { AlertDialog, ConfirmDialog, Dialog, Menu, Switch, TextField } from '../../Shared/Product'
import { bytesConverter } from '../../../utils'
import { useTheme } from 'styled-components'
import { useForm, Controller } from 'react-hook-form'
import {
  SubOptionContainer,
  LeftSubOptionContent,
  SubOptionImage,
  UploadImageIconContainer,
  UploadImageIcon,
  InputWrapper,
  RightSubOptionContent,
  ActionsContainer,
  EnableWrapper,
  PreselectButton,
  DragImageWrapper
} from './styles'
import { ProductOptionExternalId } from '../ProductOptionExternalId'
import { SnoozeComponent } from '../SnoozeComponent'

export const ProductExtraSuboption = (props) => {
  const {
    subOption,
    optionState,
    editSubOptionId,
    settingChangeState,
    changesState,
    setSelectedSubOptionId,
    openModal,
    setOpenModal,
    handleChangeDefaultSuboption,
    handleDeteteSubOption,
    handleUpdateSubOption,

    isLastSubOption,
    dragoverSubOptionId,
    isSubOptionsBottom,
    handleDragStart,
    hanldeDragOver,
    handleDrop,
    handleDragEnd,
    handleDuplicateSubOption,
    isDraggingExtraOption,
    setIsDraggingExtraOption
  } = props

  const theme = useTheme()
  const [, t] = useLanguage()
  const { handleSubmit, errors, control } = useForm()
  const [timer, setTimer] = useState(null)

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const [cropState, setCropState] = useState({ name: null, data: null, open: false })
  const [formState, setFormState] = useState({ })
  const [externalIdOpen, setExternalIdOpen] = useState(false)
  const [externalId, setExternalId] = useState()
  const [isProductExtraSuboptionSnooze, setProductExtraSuboptionSnooze] = useState(false)

  const handleClickSubOptionImage = (id) => {
    document.getElementById(id).click()
  }

  const handleSubOptionFiles = (files, subOptionId) => {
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
        setCropState({ name: 'image', data: reader.result, open: true, id: subOptionId })
      }
    }
  }

  const handleDeteteClick = (id) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_OPTION', 'Are you sure that you want to delete this option?'),
      handleOnAccept: () => {
        setConfirm({ ...confirm, open: false })
        handleDeteteSubOption(id)
      }
    })
  }

  const handleChangePhoto = (croppedImg) => {
    setFormState({
      ...formState,
      image: croppedImg
    })
    setCropState({ name: null, data: null, open: false })
  }

  const onSubmit = () => {
    handleUpdateSubOption({
      id: subOption.id,
      ...formState
    })
  }

  const handleChangeInput = (e) => {
    setFormState({
      ...formState,
      [e.target.name]: e.target.value
    })
  }

  const handleUpdateExternalId = () => {
    handleUpdateSubOption({
      id: subOption.id,
      external_id: externalId
    })
    setExternalIdOpen(false)
  }

  const handleDropSubOption = (e, subOption) => {
    setIsDraggingExtraOption(false)
    handleDrop(e, subOption)
  }

  const handleDragStartSubOption = () => {
    setIsDraggingExtraOption(true)
  }

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      setAlertState({
        open: true,
        content: Object.values(errors).map(error => error.message)
      })
    }
  }, [errors])

  useEffect(() => {
    if (!Object.keys(formState).length) return
    clearTimeout(timer)
    const _timer = setTimeout(() => {
      onSubmit()
    }, 500)
    setTimer(_timer)
  }, [formState])

  useEffect(() => {
    setExternalId(subOption?.external_id)
  }, [subOption?.external_id])

  return (
    <SubOptionContainer
      onSubmit={handleSubmit(onSubmit)}
      isDragOver={dragoverSubOptionId === subOption.id}
      isBorderBottom={isSubOptionsBottom && isLastSubOption}
      onDragStart={handleDragStartSubOption}
      onDragOver={e => hanldeDragOver(e, subOption, isLastSubOption)}
      onDrop={e => handleDropSubOption(e, subOption)}
      onDragEnd={handleDragEnd}
      className='draggable-suboption'
    >
      <LeftSubOptionContent>
        <DragImageWrapper>
          <img
            src={theme.images.icons?.sixDots}
            alt='six dots'
            draggable={!optionState.loading}
            onDragStart={e => handleDragStart(e, subOption)}
          />
        </DragImageWrapper>
        <SubOptionImage
          onClick={() => handleClickSubOptionImage(`suboption_image_${subOption.id}`)}
        >
          <ExamineClick
            onFiles={files => handleSubOptionFiles(files, subOption.id)}
            childId={`suboption_image_${subOption.id}`}
            accept='image/png, image/jpeg, image/jpg, image/webp'
            disabled={optionState.loading}
          >
            <DragAndDrop
              onDrop={dataTransfer => handleSubOptionFiles(dataTransfer.files, subOption.id)}
              accept='image/png, image/jpeg, image/jpg, image/webp'
              disabled={optionState.loading || isDraggingExtraOption}
            >
              {
                (changesState?.result?.image && editSubOptionId === subOption.id)
                  ? (<img src={changesState?.result?.image} alt='sub option image' loading='lazy' />)
                  : (changesState?.changes?.image && editSubOptionId === subOption.id)
                      ? (<img src={changesState?.changes?.image} alt='sub option image' loading='lazy' />)
                      : subOption?.image && (<img src={subOption?.image} alt='sub option image' loading='lazy' />)
              }
              <UploadImageIconContainer>
                <UploadImageIcon small>
                  <ImageIcon />
                </UploadImageIcon>
              </UploadImageIconContainer>
            </DragAndDrop>
          </ExamineClick>
        </SubOptionImage>
        <InputWrapper>
          <Controller
            name='name'
            control={control}
            render={({ onChange, value }) => (
              <TextField
                name='name'
                aria-label={t('NAME', 'Name')}
                autoComplete='off'
                value={value}
                onChange={next => {
                  onChange(next)
                  handleChangeInput({ target: { name: 'name', value: next } })
                }}
                onKeyDown={(e) => {
                  const code = e.keyCode || e.which
                  if (code === 13) {
                    e.preventDefault()
                    return false
                  }
                }}
              />
            )}
            defaultValue={subOption.name}
            rules={{ required: t('NAME_REQUIRED', 'The name is required.') }}
          />
        </InputWrapper>
      </LeftSubOptionContent>
      <RightSubOptionContent>
        <InputWrapper>
          <Controller
            name='price'
            control={control}
            render={({ onChange, value }) => (
              <TextField
                name='price'
                aria-label={t('PRICE', 'Price')}
                autoComplete='off'
                value={value}
                onChange={(next) => {
                  onChange(next)
                  handleChangeInput({ target: { name: 'price', value: next } })
                }}
                onKeyPress={(e) => {
                  const code = e.keyCode || e.which
                  if (code === 13) {
                    e.preventDefault()
                    return false
                  }
                  if (!/^[0-9.]$/.test(e.key)) {
                    e.preventDefault()
                  }
                }}
              />
            )}
            defaultValue={subOption?.price}
            rules={{ required: t('PRICE_REQUIRED', 'The price is required.') }}
          />
        </InputWrapper>
        {(typeof settingChangeState?.changes?.with_half_option !== 'undefined' ? settingChangeState?.changes?.with_half_option : optionState?.option?.with_half_option) && (
          <InputWrapper>
            <Controller
              name='half_price'
              control={control}
              render={({ onChange, value }) => (
                <TextField
                  name='half_price'
                  aria-label={t('HALF_PRICE', 'Half price')}
                  value={value}
                  onChange={(next) => {
                    onChange(next)
                    handleChangeInput({ target: { name: 'half_price', value: next } })
                  }}
                  onKeyPress={(e) => {
                    const code = e.keyCode || e.which
                    if (code === 13) {
                      e.preventDefault()
                      return false
                    }
                    if (!/^[0-9.]$/.test(e.key)) {
                      e.preventDefault()
                    }
                  }}
                />
              )}
              defaultValue={subOption?.half_price}
            />
          </InputWrapper>
        )}
        {(typeof settingChangeState?.changes?.allow_suboption_quantity !== 'undefined' ? settingChangeState?.changes?.allow_suboption_quantity : optionState?.option?.allow_suboption_quantity) && (
          <InputWrapper>
            <Controller
              name='max'
              control={control}
              render={({ onChange, value }) => (
                <TextField
                  name='max'
                  aria-label={t('MAX', 'Max')}
                  value={value}
                  onChange={(next) => {
                    onChange(next)
                    handleChangeInput({ target: { name: 'max', value: next } })
                  }}
                  onKeyPress={(e) => {
                    const code = e.keyCode || e.which
                    if (code === 13) {
                      e.preventDefault()
                      return false
                    }
                    if (!/^[0-9.]$/.test(e.key)) {
                      e.preventDefault()
                    }
                  }}
                />
              )}
              defaultValue={subOption?.max}
            />
          </InputWrapper>
        )}
        <InputWrapper maxHeight>
          <div
            name='preselected'
            className={subOption?.preselected ? 'checked default' : 'default'}
          >
            <PreselectButton
              type='button'
              aria-label={t('PRESELECT', 'Preselect')}
              aria-pressed={!!subOption?.preselected}
              disabled={!!optionState?.loading}
              onClick={() => handleChangeDefaultSuboption(subOption.id)}
            >
              <span aria-hidden='true' />
            </PreselectButton>
          </div>
        </InputWrapper>
        <ActionsContainer>
          <EnableWrapper>
            <span>{t('ENABLE', 'Enable')}</span>
            <Switch
              label={t('ENABLE', 'Enable')}
              defaultChecked={subOption?.enabled}
              onCheckedChange={enabled => setFormState({ ...formState, enabled })}
            />
          </EnableWrapper>
          <Menu
            icon={Ellipsis}
            label={t('MORE_ACTIONS', 'More actions')}
            items={[
              { key: 'snooze', label: t('SNOOZE', 'Snooze'), onSelect: () => setProductExtraSuboptionSnooze(true) },
              {
                key: 'custom-fields',
                label: t('CUSTOM_FIELDS', 'Custom fields'),
                onSelect: () => {
                  setSelectedSubOptionId(subOption?.id)
                  setOpenModal({ ...openModal, subOptionMetaFields: true })
                }
              },
              { key: 'duplicate', label: t('DUPLICATE', 'Duplicate'), onSelect: () => handleDuplicateSubOption(subOption?.id) },
              { key: 'external-id', label: t('EXTERNAL_ID', 'External ID'), onSelect: () => setExternalIdOpen(true) },
              { key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: () => handleDeteteClick(subOption.id) }
            ]}
          />
        </ActionsContainer>
      </RightSubOptionContent>

      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => setAlertState({ ...alertState, open: false })}
      />
      <ConfirmDialog
        title={t('WEB_APPNAME', 'Ordering')}
        open={confirm.open}
        closeLabel={t('CLOSE', 'Close')}
        cancelLabel={t('CANCEL', 'Cancel')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onCancel={() => setConfirm({ ...confirm, open: false })}
        onConfirm={confirm.handleOnAccept}
      >
        {confirm.content}
      </ConfirmDialog>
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
      {externalIdOpen && (
        <Dialog
          open={externalIdOpen}
          onOpenChange={(next) => { if (!next) setExternalIdOpen(false) }}
          size='lg'
          title={t('MODIFIER_OPTION', 'Modifier option')}
          closeLabel={t('CLOSE', 'Close')}
        >
          <ProductOptionExternalId
            value={externalId}
            handleChange={setExternalId}
            handleUpdate={handleUpdateExternalId}
          />
        </Dialog>
      )}
      {/* redesign bugs F row 25 (S-4): the Product Dialog with a title, like the store's Snooze (it was an untitled legacy Modal) */}
      <Dialog
        open={isProductExtraSuboptionSnooze}
        onOpenChange={setProductExtraSuboptionSnooze}
        size='lg'
        title={t('SNOOZE', 'Snooze')}
        closeLabel={t('CLOSE', 'Close')}
      >
        <SnoozeComponent
          hideButtons
          dataState={subOption}
          handleChangeFormState={(data) => handleChangeInput({ target: { name: 'snooze_until', value: data.snooze_until } })}
          formState={formState}
          onClose={() => setProductExtraSuboptionSnooze(false)}
        />
      </Dialog>
    </SubOptionContainer>
  )
}
