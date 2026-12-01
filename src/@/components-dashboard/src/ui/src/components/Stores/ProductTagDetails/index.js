import React, { useState, useRef, useEffect } from 'react'
import {
  useLanguage,
  DragAndDrop,
  ExamineClick,
  useUtils,
  ProductTagDetails as ProductTagDetailsController
} from '../../../../../index'
import { useForm } from 'react-hook-form'
import { Ellipsis, Image as ImageIcon } from '../../Shared/Icon'
import { AlertDialog, Button, ConfirmDialog, Dialog, Menu, TextField } from '../../Shared/Product'
import { ImageCrop } from '../../Shared'
import { bytesConverter } from '../../../utils'
import './product-tag-details.css'

const ProductTagDetailsUI = (props) => {
  const {
    tagState,
    formState,
    handlechangeImage,
    handleChangeInput,
    handleUpdateProductTag,
    handleDeleteProductTag,
    handleAddProductTag,
    handleChangeItem
  } = props

  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()

  const formMethods = useForm()
  const tagImageRef = useRef(null)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const [cropState, setCropState] = useState({ name: null, data: null, open: false })

  const onSubmit = () => {
    if (tagState.tag) {
      handleUpdateProductTag()
    } else {
      handleAddProductTag()
    }
  }

  const handleClickImage = () => {
    tagImageRef.current.click()
  }

  const handleFiles = (files) => {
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
        setCropState({ name: 'image', data: reader.result, open: true })
      }

      handlechangeImage(files[0])
    }
  }

  const handleDeleteClick = () => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_PRODUCT_TAG', 'Are you sure that you want to delete this product tag?'),
      handleOnAccept: () => {
        handleDeleteProductTag()
        setConfirm({ ...confirm, open: false })
      }
    })
  }

  const handleChangePhoto = (croppedImg) => {
    handleChangeItem({ [cropState?.name]: croppedImg })
    setCropState({ name: null, data: null, open: false })
  }

  useEffect(() => {
    if (!formState.error) return
    setAlertState({
      open: true,
      content: formState.error
    })
  }, [formState.error])

  useEffect(() => {
    if (Object.keys(formMethods.errors).length > 0) {
      setAlertState({
        open: true,
        content: Object.values(formMethods.errors).map((error) => error.message)
      })
    }
  }, [formMethods.errors])

  return (
    <>
      <div className='odc-ptag'>
        {/* the title (the label's name, or «Add new label») and the close button are the Sheet's, in ProductTagsList */}
        {tagState.tag && (
          <div className='odc-ptag-actions'>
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
          </div>
        )}

        <form className='odc-ptag-form' onSubmit={formMethods.handleSubmit(onSubmit)}>
          <div
            className='odc-ptag-image'
            onClick={() => handleClickImage()}
          >
            <ExamineClick
              onFiles={files => handleFiles(files)}
              childRef={(e) => { tagImageRef.current = e }}
              accept='image/png, image/jpeg, image/jpg, image/webp'
              disabled={formState.loading}
            >
              <DragAndDrop
                onDrop={dataTransfer => handleFiles(dataTransfer.files)}
                accept='image/png, image/jpeg, image/jpg, image/webp'
                disabled={formState.loading}
              >
                {
                  (!formState.changes?.image || formState.error)
                    ? tagState.tag?.image && (<img src={optimizeImage(tagState.tag?.image, 'h_200,c_limit')} alt='tag image' loading='lazy' />)
                    : formState?.changes?.image && (<img src={formState?.changes?.image} alt='tag image' loading='lazy' />)
                }
                <div className='odc-ptag-upload'>
                  <div className='odc-ptag-upload-icon'>
                    <ImageIcon />
                  </div>
                </div>
              </DragAndDrop>
            </ExamineClick>
          </div>

          <TextField
            name='name'
            label={t('NAME', 'Name')}
            placeholder={t('NAME', 'Name')}
            value={formState.changes?.name ?? tagState.tag?.name ?? ''}
            onChange={(_value, e) => handleChangeInput(e)}
            ref={formMethods.register({
              required: t(
                'VALIDATION_ERROR_REQUIRED',
                'Name is required'
              ).replace('_attribute_', t('NAME', 'Name'))
            })}
            autoComplete='off'
          />

          <Button
            className='odc-ptag-save'
            variant='primary'
            type='submit'
            disabled={formState.loading || Object.keys(formState.changes).length === 0}
          >
            {t('SAVE', 'Save')}
          </Button>
        </form>
      </div>

      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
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
      {cropState?.open && (
        <Dialog
          open={cropState?.open}
          onOpenChange={() => setCropState({ ...cropState, open: false })}
          title={t('IMAGE_CROP', 'Image crop')}
          closeLabel={t('CLOSE', 'Close')}
          size='lg'
        >
          <ImageCrop
            photo={cropState?.data}
            handleChangePhoto={handleChangePhoto}
          />
        </Dialog>
      )}
    </>
  )
}

export const ProductTagDetails = (props) => {
  const tagDetailsProps = {
    ...props,
    UIComponent: ProductTagDetailsUI
  }
  return <ProductTagDetailsController {...tagDetailsProps} />
}
