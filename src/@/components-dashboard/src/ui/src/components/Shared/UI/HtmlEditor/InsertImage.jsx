import React, { useEffect, useRef, useState } from 'react'
import {
  useLanguage,
  DragAndDrop,
  ExamineClick
} from '../../../../../../index'
import { AlertDialog, Button, ConfirmDialog, Dialog, IconButton, Skeleton, TextField } from '../../Product'
import { Image as BiImage, X } from '../../Icon'
import { bytesConverter } from '../../../../utils/bytesConverter'
import './insert-image.css'

// redesign Product Dialog, TextField, Skeleton, AlertDialog and ConfirmDialog instead
// of the legacy Modal, Input, react-loading-skeleton and Alert/Confirm. Only RichHtmlEditor renders
// this, so it owns its Dialog (`open`, `onClose`) instead of being wrapped by the caller.
// DragAndDrop and ExamineClick stay: they are the editor's own upload controller, not legacy UI.
// AlertDialog and ConfirmDialog are siblings of the Dialog, never its children: nested inside, Base
// UI would take them for a dialog stacked on the dialog and skip their own scrim (see
// Connect/PosMenu/PosCustomFieldsDialog.jsx).
export const InsertImage = (props) => {
  const {
    open,
    imageListState,
    editorContext,
    onClose,
    handleRestoreEditor,
    insertImageState,
    handleInsertImage,
    handleDeleteImage,
    selectedImageUrl,
    setSelectedImageUrl
  } = props
  const [, t] = useLanguage()
  const [imageUrl, setImageUrl] = useState(null)
  const imageInputRef = useRef(null)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const previewSource = insertImageState?.change?.source

  const handleInsertClick = () => {
    handleRestoreEditor()
    editorContext.invoke('editor.insertImage', imageUrl)
    onClose()
  }

  const handleClickImage = () => {
    imageInputRef.current.click()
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

      setConfirm({
        open: true,
        content: t('QUESTION_ADD_GALLERY_IMAGE', 'Are you sure that you want to add this gallery image?'),
        handleOnAccept: () => {
          setConfirm(current => ({ ...current, open: false }))
          handleInsertImage(files[0])
        }
      })
    }
  }

  const onDeleteClick = (imageId) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_GALLERY_ITEM', 'Are you sure that you want to delete this image?'),
      handleOnAccept: () => {
        setConfirm(current => ({ ...current, open: false }))
        handleDeleteImage(imageId)
      }
    })
  }

  useEffect(() => {
    setImageUrl(selectedImageUrl)
  }, [selectedImageUrl])

  const handleUploadKeyDown = event => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    if (!insertImageState.loading) handleClickImage()
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={next => { if (!next) onClose() }}
        size='lg'
        title={t('INSERT_IMAGE', 'Insert image')}
        closeLabel={t('CLOSE', 'Close')}
        footer={(
          <Button variant='primary' data-editor-action='insert-image' onClick={handleInsertClick}>
            {t('INSERT', 'Insert')}
          </Button>
        )}
      >
        <div className='od-editor-image-body'>
          <TextField
            label={t('IMAGE_URL', 'Image URL')}
            data-editor-input='image-url'
            value={imageUrl || ''}
            onChange={setImageUrl}
          />
          <div className='od-editor-new-image'>
            <div
              className='od-editor-image-upload'
              role='button'
              tabIndex={insertImageState.loading ? -1 : 0}
              aria-label={t('DRAG_DROP_IMAGE_HERE', 'Put your image here')}
              aria-disabled={Boolean(insertImageState.loading)}
              onClick={() => handleClickImage()}
              onKeyDown={handleUploadKeyDown}
            >
              <ExamineClick onFiles={handleFiles} childRef={(e) => { imageInputRef.current = e }} accept='image/png, image/jpeg, image/jpg, image/webp' disabled={insertImageState.loading}>
                <DragAndDrop onDrop={dataTransfer => handleFiles(dataTransfer.files)} accept='image/png, image/jpeg, image/jpg, image/webp' disabled={insertImageState.loading}>
                  {
                    insertImageState.loading
                      ? <Skeleton shape='box' size='100%' block='100%' />
                      : previewSource && <img src={previewSource} alt={t('INSERT_IMAGE', 'Insert image')} loading='lazy' />
                  }
                  <div className='od-editor-upload-overlay'>
                    <div className='od-editor-upload-prompt'>
                      <BiImage />
                      <span>{t('DRAG_DROP_IMAGE_HERE', 'Put your image here')}</span>
                    </div>
                  </div>
                </DragAndDrop>
              </ExamineClick>
            </div>
          </div>
          <div className='od-editor-image-list'>
            {imageListState.images.map(image => (
              <div
                key={image.id}
                className='od-editor-image-item'
                data-image-id={image.id}
                data-selected={selectedImageUrl === image?.source ? '' : undefined}
                onClick={() => setSelectedImageUrl(image?.source)}
              >
                <button
                  type='button'
                  className='od-editor-image-choice'
                  data-editor-action='select-image'
                  data-image-id={image.id}
                  aria-label={`${t('INSERT_IMAGE', 'Insert image')}: ${image.id}`}
                >
                  <img src={image?.source} alt='' />
                </button>
                <IconButton
                  icon={X}
                  label={`${t('DELETE', 'Delete')} ${t('INSERT_IMAGE', 'Insert image')}: ${image.id}`}
                  variant='danger'
                  size='sm'
                  className='od-editor-image-delete'
                  data-editor-action='delete-image'
                  data-image-id={image.id}
                  onClick={() => onDeleteClick(image.id)}
                />
              </div>
            ))}
          </div>
        </div>
      </Dialog>
      <AlertDialog
        open={alertState.open}
        title={t('WEB_APPNAME', 'ORDERING')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
      <ConfirmDialog
        open={confirm.open}
        title={t('WEB_APPNAME', 'Ordering')}
        tone='primary'
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={() => confirm.handleOnAccept?.()}
        onCancel={() => setConfirm(current => ({ ...current, open: false }))}
      >
        {confirm.content}
      </ConfirmDialog>
    </>
  )
}
