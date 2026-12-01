import React, { useState, useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'

import {
  useLanguage,
  DragAndDrop,
  ExamineClick
} from '~components'
import { ProductExtraOptionDetails as ProductExtraOptionDetailsController } from '../../../../../components/ProductExtraOptionDetails'

import { SnoozeComponent } from '../SnoozeComponent'
import { ProductExtraOptionMetaFields } from '../ProductExtraOptionMetaFields'
import { ProductExtraSubOptionMetaFields } from '../ProductExtraSubOptionMetaFields'
import { ProductExtraSuboption } from '../ProductExtraSuboption'
import { ProductExtraOptionForm } from '../ProductExtraOptionForm'
import { ProductOptionExternalId } from '../ProductOptionExternalId'
import './product-extra-option-details.css'

import { bytesConverter } from '../../../utils'
import { ImageCrop } from '../../Shared'
import { AlertDialog, Button, ConfirmDialog, Dialog, IconButton, Menu, TextField } from '../../Shared/Product'
import { CirclePlus, Ellipsis, Image as ImageIcon } from '../../Shared/Icon'

import {
  MainContainer,
  Header,
  ActionSelectorWrapper,
  UploadImageIconContainer,
  UploadImageIcon,
  InputWrapper,
  ActionsContainer,
  Dvider,
  ModifierOptionsContainer,
  SubOptionImage,
  LeftSubOptionContent,
  RightSubOptionContent,
  AdddSubOptionForm,
  AddNewOptionButton,
  SubOptionContainer
} from './styles'

const ProductExtraOptionDetailsUI = (props) => {
  const {
    optionState,
    optionChangesState,
    handleOptionFiles,
    handleChangeOptionInput,
    handleChangeOptionEnable,
    changesState,
    editSubOptionId,
    handleChangeSubOptionImage,
    handleDeteteSubOption,
    handleOptionSetting,
    settingChangeState,
    conditionalOptions,
    conditionalSubOptions,
    conditionalOptionId,
    conditionalSubOptionId,
    handleChangeConditionalOption,
    handleChangeConditionalSubOption,
    handleChangeDefaultSuboption,
    handleUpdateSubOption,
    handleUpdateOption,
    business,
    extra,
    handleAddOption,
    handleDeteteOption,
    isMaxError,
    handleChangeItem,
    isAddForm,
    setIsAddForm,
    handleDuplicateOption,
    handleDuplicateSubOption,
    handleChangeSettingsChangeState,
    dragoverSubOptionId,
    isSubOptionsBottom,
    handleDragStart,
    hanldeDragOver,
    handleDrop,
    handleDragEnd
  } = props

  const [, t] = useLanguage()
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const [openModal, setOpenModal] = useState({})
  const [selectedSubOptionId, setSelectedSubOptionId] = useState(null)
  const { handleSubmit, register, errors, control, setValue } = useForm()
  const [cropState, setCropState] = useState({ name: null, data: null, open: false })
  const [externalId, setExternalId] = useState()
  const [isExtraOptionSnooze, setIsExtraOptionSnooze] = useState(false)
  const [isDraggingExtraOption, setIsDraggingExtraOption] = useState(false)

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
        if (!subOptionId) {
          setValue('image', reader.result)
        }
      }

      if (subOptionId) {
        handleChangeSubOptionImage(files[0], subOptionId)
      }
    }
  }

  const handleChangePhoto = (croppedImg) => {
    handleChangeItem({ [cropState?.name]: croppedImg }, cropState?.id)
    setCropState({ name: null, data: null, open: false })
  }

  const handleDeleteOption = () => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_OPTION', 'Are you sure that you want to delete this option?'),
      handleOnAccept: () => {
        setConfirm({ ...confirm, open: false })
        handleDeteteOption()
      }
    })
  }

  const handleUpdateExternalId = () => {
    handleUpdateOption({ external_id: externalId })
    setOpenModal({ ...openModal, externalId: false })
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
    setExternalId(optionState?.option?.external_id)
  }, [optionState?.option?.external_id])

  return (
    <MainContainer>
      <Header>
        <ActionSelectorWrapper>
          <Button onClick={() => setIsExtraOptionSnooze(true)}>
            {t('SNOOZE', 'Snooze')}
          </Button>
          <Menu
            icon={Ellipsis}
            label={t('MORE_ACTIONS', 'More actions')}
            items={[
              { key: 'custom-fields', label: t('CUSTOM_FIELDS', 'Custom Fields'), onSelect: () => setOpenModal({ ...openModal, option: true }) },
              { key: 'duplicate', label: t('DUPLICATE', 'Duplicate'), onSelect: handleDuplicateOption },
              { key: 'external-id', label: t('EXTERNAL_ID', 'External ID'), onSelect: () => setOpenModal({ ...openModal, externalId: true }) },
              { key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: () => handleDeleteOption() }
            ]}
          />
        </ActionSelectorWrapper>
      </Header>

      <ProductExtraOptionForm
        optionState={optionState}
        optionChangesState={optionChangesState}
        isMaxError={isMaxError}
        handleOptionFiles={handleOptionFiles}
        handleChangeOptionInput={handleChangeOptionInput}
        handleChangeOptionEnable={handleChangeOptionEnable}
        handleOptionSetting={handleOptionSetting}
        conditionalOptions={conditionalOptions}
        conditionalSubOptions={conditionalSubOptions}
        conditionalOptionId={conditionalOptionId}
        conditionalSubOptionId={conditionalSubOptionId}
        handleChangeConditionalOption={handleChangeConditionalOption}
        handleChangeConditionalSubOption={handleChangeConditionalSubOption}
        handleUpdateOption={handleUpdateOption}
      />

      <Dvider />
      <ModifierOptionsContainer>
        <h2>{t('MODIFIER_OPTIONS', 'Modifier options')}</h2>
        <SubOptionContainer className='pxod-sub-head'>
          <LeftSubOptionContent header>
            <SubOptionImage />
            <InputWrapper header>
              <label>{t('NAME', 'Name')}</label>
            </InputWrapper>
          </LeftSubOptionContent>
          <RightSubOptionContent>
            <InputWrapper header>
              <label>{t('PRICE', 'Price')}</label>
            </InputWrapper>
            {(typeof settingChangeState?.changes?.with_half_option !== 'undefined' ? settingChangeState?.changes?.with_half_option : optionState?.option?.with_half_option) && (
              <InputWrapper header>
                <label>{t('HALF_PRICE', 'Half price')}</label>
              </InputWrapper>
            )}
            {(typeof settingChangeState?.changes?.allow_suboption_quantity !== 'undefined' ? settingChangeState?.changes?.allow_suboption_quantity : optionState?.option?.allow_suboption_quantity) && (
              <InputWrapper header>
                <label>{t('MAX', 'Max')}</label>
              </InputWrapper>
            )}
            <InputWrapper header>
              <label>{t('PRESELECT', 'Preselect')}</label>
            </InputWrapper>
            <ActionsContainer header />
          </RightSubOptionContent>
        </SubOptionContainer>
        {optionState?.option?.suboptions?.sort((a, b) => a.rank - b.rank).map((subOption, index) => {
          const isLastSubOption = index === optionState?.option?.suboptions.length - 1
          return (
            <ProductExtraSuboption
              key={subOption.id}
              subOption={subOption}
              optionState={optionState}
              editSubOptionId={editSubOptionId}
              settingChangeState={settingChangeState}
              changesState={changesState}
              setSelectedSubOptionId={setSelectedSubOptionId}
              openModal={openModal}
              setOpenModal={setOpenModal}
              handleChangeDefaultSuboption={handleChangeDefaultSuboption}
              handleDeteteSubOption={handleDeteteSubOption}
              handleUpdateSubOption={handleUpdateSubOption}
              isLastSubOption={isLastSubOption}
              dragoverSubOptionId={dragoverSubOptionId}
              isSubOptionsBottom={isSubOptionsBottom}
              handleDragStart={handleDragStart}
              hanldeDragOver={hanldeDragOver}
              handleDrop={handleDrop}
              handleDragEnd={handleDragEnd}
              handleDuplicateSubOption={handleDuplicateSubOption}
              isDraggingExtraOption={isDraggingExtraOption}
              setIsDraggingExtraOption={setIsDraggingExtraOption}
            />
          )
        })}

        {isAddForm && (
          <AdddSubOptionForm className='pxod-sub-add' onSubmit={handleSubmit(handleAddOption)}>
            <LeftSubOptionContent header>
              <Controller
                name='image'
                control={control}
                render={() => (
                  <SubOptionImage
                    onClick={() => handleClickSubOptionImage('add_suboption_image')}
                  >
                    <ExamineClick
                      onFiles={files => handleSubOptionFiles(files, null)}
                      childId='add_suboption_image'
                      accept='image/png, image/jpeg, image/jpg, image/webp'
                      disabled={optionState.loading}
                    >
                      <DragAndDrop
                        onDrop={dataTransfer => handleSubOptionFiles(dataTransfer.files, 'add_suboption_image')}
                        accept='image/png, image/jpeg, image/jpg, image/webp'
                        disabled={optionState.loading || isDraggingExtraOption}
                      >
                        {
                          (changesState?.changes?.image && editSubOptionId === null) && (<img src={changesState?.changes?.image} alt='sub option image' loading='lazy' />)
                        }
                        <UploadImageIconContainer>
                          <UploadImageIcon small>
                            <ImageIcon />
                          </UploadImageIcon>
                        </UploadImageIconContainer>
                      </DragAndDrop>
                    </ExamineClick>
                  </SubOptionImage>
                )}
                defaultValue=''
              />
              <InputWrapper primary={optionState?.option?.suboptions?.length === 0}>
                <TextField
                  name='name'
                  aria-label={t('NAME', 'Name')}
                  autoComplete='off'
                  placeholder={t('NAME', 'Name')}
                  defaultValue={
                    ((editSubOptionId === null) && changesState?.changes?.name) || ''
                  }
                  onKeyDown={(e) => {
                    const code = e.keyCode || e.which
                    if (code === 13) {
                      e.preventDefault()
                      return false
                    }
                  }}
                  ref={register({
                    required: t('NAME_REQUIRED', 'The name is required.')
                  })}
                  readOnly={optionState?.loading}
                />
              </InputWrapper>
            </LeftSubOptionContent>
            <RightSubOptionContent>
              <InputWrapper primary={optionState?.option?.suboptions?.length === 0}>
                <TextField
                  name='price'
                  aria-label={t('PRICE', 'Price')}
                  placeholder={t('PRICE', 'Price')}
                  defaultValue={
                    ((editSubOptionId === null) && changesState?.changes?.price) || 0
                  }
                  ref={register()}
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
              </InputWrapper>
              {(typeof settingChangeState?.changes?.with_half_option !== 'undefined' ? settingChangeState?.changes?.with_half_option : optionState?.option?.with_half_option) && (
                <InputWrapper primary={optionState?.option?.suboptions?.length === 0}>
                  <TextField
                    name='half_price'
                    aria-label={t('HALF_PRICE', 'Half price')}
                    placeholder={t('HALF_PRICE', 'Half price')}
                    defaultValue={
                      ((editSubOptionId === null) && changesState?.changes?.half_price) || ''
                    }
                    ref={register()}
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
                </InputWrapper>
              )}
              {(typeof settingChangeState?.changes?.allow_suboption_quantity !== 'undefined' ? settingChangeState?.changes?.allow_suboption_quantity : optionState?.option?.allow_suboption_quantity) && (
                <InputWrapper primary={optionState?.option?.suboptions?.length === 0}>
                  <TextField
                    name='max'
                    aria-label={t('MAX', 'Max')}
                    placeholder={t('MAX', 'Max')}
                    defaultValue={
                      ((editSubOptionId === null) && changesState?.changes?.max) || ''
                    }
                    ref={register()}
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
                </InputWrapper>
              )}
              <InputWrapper maxHeight>
                <div
                  name='preselected'
                  className='default'
                />
              </InputWrapper>
              <ActionsContainer>
                <IconButton
                  icon={CirclePlus}
                  label={t('ADD', 'Add')}
                  variant='primary'
                  type='submit'
                />
              </ActionsContainer>
            </RightSubOptionContent>
          </AdddSubOptionForm>
        )}
        {!isAddForm && (
          <AddNewOptionButton>
            <Button
              variant='link'
              className='add-option-btn'
              onClick={() => setIsAddForm(true)}
            >
              {t('ADD_SUBOPTION', 'Add suboption')}
            </Button>
          </AddNewOptionButton>
        )}
      </ModifierOptionsContainer>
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
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={confirm.handleOnAccept}
        onCancel={() => setConfirm({ ...confirm, open: false })}
      >
        {confirm.content}
      </ConfirmDialog>
      {openModal?.option && (
        <Dialog
          open={openModal?.option}
          onOpenChange={(next) => { if (!next) setOpenModal({ ...openModal, option: false }) }}
          size='lg'
          className='pxod-wide-dialog'
          title={t('CUSTOM_FIELDS', 'Custom Fields')}
          closeLabel={t('CLOSE', 'Close')}
        >
          <ProductExtraOptionMetaFields
            businessId={business.id}
            extraId={extra.id}
            optionId={optionState.option.id}
          />
        </Dialog>
      )}
      {openModal?.subOptionMetaFields && selectedSubOptionId && (
        <Dialog
          open={openModal?.subOptionMetaFields}
          onOpenChange={(next) => {
            if (next) return
            setSelectedSubOptionId(null)
            setOpenModal({ ...openModal, option: false })
          }}
          size='lg'
          className='pxod-wide-dialog'
          title={t('CUSTOM_FIELDS', 'Custom Fields')}
          closeLabel={t('CLOSE', 'Close')}
        >
          <ProductExtraSubOptionMetaFields
            businessId={business.id}
            extraId={extra.id}
            optionId={optionState.option.id}
            subOptionId={selectedSubOptionId}
          />
        </Dialog>
      )}
      {openModal?.externalId && (
        <Dialog
          open={openModal?.externalId}
          onOpenChange={(next) => { if (!next) setOpenModal({ ...openModal, externalId: false }) }}
          size='md'
          title={t('PRODUCT_SUBOPTION', 'Product suboption')}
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
      {/* redesign bugs F row 25 (S-4): the Product Dialog with a title, like the store's Snooze (it was an untitled legacy Modal) */}
      <Dialog
        open={isExtraOptionSnooze}
        onOpenChange={setIsExtraOptionSnooze}
        size='lg'
        title={t('SNOOZE', 'Snooze')}
        closeLabel={t('CLOSE', 'Close')}
      >
        <SnoozeComponent
          isAutomaticUpdate
          dataState={optionState?.option}
          handleUpdate={handleUpdateOption}
          handleChangeFormState={handleChangeSettingsChangeState}
          formState={settingChangeState}
          onClose={() => setIsExtraOptionSnooze(false)}
        />
      </Dialog>
    </MainContainer>
  )
}

export const ProductExtraOptionDetails = (props) => {
  const productExtraOptionProps = {
    ...props,
    UIComponent: ProductExtraOptionDetailsUI
  }
  return <ProductExtraOptionDetailsController {...productExtraOptionProps} />
}
