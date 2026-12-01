import React, { useState, useEffect, useRef } from 'react'
import {
  useLanguage,
  DragAndDrop,
  ExamineClick,
  ProductGallery as ProductGalleryController
} from '../../../../../index'
import { CirclePlus, Ellipsis, Image as ImageIcon } from '../../Shared/Icon'
import { AlertDialog, ConfirmDialog, Dialog, IconButton, Menu, Skeleton, TextField } from '../../Shared/Product'
import { ImageCrop } from '../../Shared'
import { bytesConverter } from '../../../utils'
import './product-gallery.css'

const ProductGalleryUI = (props) => {
  const {
    productGalleryState,
    changesState,
    handleChangeImage,
    handleChangeInput,
    handleAddGalleryProduct,
    handleDeteteProductGalleryItem,
    handleChangeItem
  } = props

  const [, t] = useLanguage()
  const [inputRef, setInputRef] = useState(null)
  const inputAddRef = useRef()

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const [cropState, setCropState] = useState({ name: null, data: null, open: false })

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleClickImage = (idName) => {
    document.getElementById(idName).click()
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
        setCropState({ name: 'file', data: reader.result, open: true, id: optionId })
      }

      handleChangeImage(files[0], optionId)
    }
    if (!optionId && inputRef?.value) inputRef.value = null
  }

  const handleDeleteClick = (itemId, type) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_IMAGE', 'Are you sure that you want to delete this image?'),
      handleOnAccept: () => {
        setConfirm({ ...confirm, open: false })
        handleDeteteProductGalleryItem(itemId, type)
      }
    })
  }

  const handleChangePhoto = (croppedImg) => {
    handleChangeItem({ [cropState?.name]: croppedImg }, cropState?.id)
    setCropState({ name: null, data: null, open: false })
  }

  useEffect(() => {
    if (!changesState?.error) return
    setAlertState({
      open: true,
      content: changesState?.error
    })
  }, [changesState?.error])

  useEffect(() => {
    if (Object.entries(changesState?.changes).length === 0 && inputAddRef?.current) inputAddRef.current.value = ''
  }, [changesState?.changes])

  return (
    <>
      <div className='odc-pgal'>
        <h1>{t('PRODUCT_IMAGES', 'Product images')}</h1>
        <div className='odc-pgal-grid'>
          {productGalleryState?.loading
            ? (
                [...Array(5).keys()].map(i => (
              <div className='odc-pgal-item' key={i}>
                <div className='odc-pgal-image'>
                  <Skeleton block='var(--od-x-product-tile)' />
                </div>
                <div className='odc-pgal-bottom'>
                  <Skeleton size='70%' />
                  <Skeleton size='10%' />
                </div>
              </div>
                ))
              )
            : (
            <>
              {productGalleryState?.photos.map(photo => (
                <div className='odc-pgal-item' key={photo.id}>
                  <div
                    className='odc-pgal-image'
                    onClick={() => handleClickImage(`gallery_image_${photo.id}`)}
                  >
                    <ExamineClick
                      onFiles={files => handleFiles(files, photo.id)}
                      childId={`gallery_image_${photo.id}`}
                      accept='image/png, image/jpeg, image/jpg, image/webp'
                      disabled={changesState.loading || productGalleryState.loading}
                    >
                      <DragAndDrop
                        onDrop={dataTransfer => handleFiles(dataTransfer.files, photo.id)}
                        accept='image/png, image/jpeg, image/jpg, image/webp'
                        disabled={changesState.loading || productGalleryState.loading}
                      >
                        {
                          (changesState?.changes?.file && changesState?.itemId === photo.id)
                            ? (<img src={changesState?.changes?.file} alt='option image' loading='lazy' />)
                            : photo?.file && (<img src={photo?.file} alt='option image' loading='lazy' />)
                        }
                        <div className='odc-pgal-upload'>
                          <ImageIcon />
                          <p>{t('DRAG_AND_DROP', 'Drag and drop')}</p>
                        </div>
                      </DragAndDrop>
                    </ExamineClick>
                  </div>
                  <div className='odc-pgal-bottom'>
                    <div className='odc-pgal-bottom-field'>
                      <TextField
                        name='title'
                        aria-label={t('TITLE', 'Title')}
                        defaultValue={photo?.title || ''}
                        onChange={(_value, e) => handleChangeInput(e, photo.id)}
                      />
                    </div>
                    <Menu
                      icon={Ellipsis}
                      label={t('MORE_ACTIONS', 'More actions')}
                      items={[
                        {
                          key: 'delete',
                          label: t('DELETE', 'Delete'),
                          tone: 'danger',
                          onSelect: () => handleDeleteClick(photo.id, photo.type)
                        }
                      ]}
                    />
                  </div>
                </div>
              ))}
              <div className='odc-pgal-item'>
                <div
                  className='odc-pgal-image'
                  onClick={() => handleClickImage('gallery_image_add')}
                >
                  <ExamineClick
                    onFiles={files => handleFiles(files, null)}
                    childId='gallery_image_add'
                    accept='image/png, image/jpeg, image/jpg, image/webp'
                    disabled={changesState.loading || productGalleryState.loading}
                    childRef={e => setInputRef(e)}
                  >
                    <DragAndDrop
                      onDrop={dataTransfer => handleFiles(dataTransfer.files, null)}
                      accept='image/png, image/jpeg, image/jpg, image/webp'
                      disabled={changesState.loading || productGalleryState.loading}
                    >
                      {(changesState?.changes?.file && changesState?.itemId === null) && (
                        <img src={changesState?.changes?.file} alt='option image' loading='lazy' />
                      )}
                      <div className='odc-pgal-upload'>
                        <CirclePlus />
                        <p>{t('DRAG_AND_DROP', 'Drag and drop')}</p>
                      </div>
                    </DragAndDrop>
                  </ExamineClick>
                </div>
                <div className='odc-pgal-bottom'>
                  <div className='odc-pgal-bottom-field'>
                    <TextField
                      name='title'
                      ref={inputAddRef}
                      aria-label={t('TITLE', 'Title')}
                      placeholder={t('TITLE', 'Title')}
                      onChange={(_value, e) => handleChangeInput(e, null)}
                    />
                  </div>
                  <IconButton
                    icon={CirclePlus}
                    label={t('ADD', 'Add')}
                    onClick={() => handleAddGalleryProduct(1)}
                    disabled={changesState.loading || productGalleryState.loading}
                  />
                </div>
              </div>
            </>
              )}
        </div>
      </div>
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

export const ProductGallery = (props) => {
  const productGalleryProps = {
    ...props,
    UIComponent: ProductGalleryUI
  }
  return <ProductGalleryController {...productGalleryProps} />
}
