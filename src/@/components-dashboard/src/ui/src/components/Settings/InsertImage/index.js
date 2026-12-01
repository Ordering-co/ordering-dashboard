import React, { useState, useRef, useEffect } from 'react'
import { Skeleton } from '../../Shared/Product/Feedback'
import {
  useLanguage,
  DragAndDrop,
  ExamineClick
} from '../../../../../index'
import { Button } from '../../Shared/Product/Button'
import { TextField } from '../../Shared/Product/Field'
import { X, Image as ImageIcon } from '../../Shared/Icon'
import { bytesConverter } from '../../../utils'
import { ConfirmDialog, Dialog } from '../../Shared/Product/Dialog'

import {
  InsertImageContainer,
  ImageListContainer,
  WrapperImage,
  WrapperInput,
  NewImage,
  Image,
  SkeletonWrapper,
  UploadImageIconContainer,
  UploadImageIcon,
  CloseButton
} from './styles'

export const InsertImage = (props) => {
  const {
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
  const [confirm, setConfirm] = useState({ open: false, content: null })
  const [isConfirming, setIsConfirming] = useState(false)
  const confirmingRef = useRef(false)
  const [altText, setAltText] = useState('')

  const handleInsertClick = () => {
    handleRestoreEditor()
    const imgTag = `<img src="${imageUrl}" alt="${altText || t('IMAGE', 'Image')}" />`
    editorContext.invoke('editor.pasteHTML', imgTag)
    onClose()
  }

  const handleClickImage = (type) => {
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
        file: files[0]
      })
    }
  }

  const onDeleteClick = (imageId) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_GALLERY_ITEM', 'Are you sure that you want to delete this image?'),
      imageId
    })
  }

  const closeConfirm = () => setConfirm(prev => ({ ...prev, open: false }))

  const handleConfirm = async () => {
    if (confirmingRef.current || !confirm.open) return
    confirmingRef.current = true
    setIsConfirming(true)
    try {
      if (confirm.file) {
        await handleInsertImage(confirm.file)
      } else {
        await handleDeleteImage(confirm.imageId)
      }
    } finally {
      confirmingRef.current = false
      setIsConfirming(false)
      closeConfirm()
    }
  }

  useEffect(() => {
    setImageUrl(selectedImageUrl)
  }, [selectedImageUrl])

  return (
    <InsertImageContainer>
      <h1>{t('INSERT_IMAGE', 'Insert image')}</h1>
      <WrapperInput>
        <TextField
          label={t('IMAGE_URL', 'Image URL')}
          value={imageUrl || ''}
          onChange={setImageUrl}
        />
      </WrapperInput>
      <WrapperInput>
        <TextField
          label={t('ALT_TEXT', 'Alt text')}
          value={altText}
          onChange={setAltText}
          placeholder={t('ENTER_ALT_TEXT', 'Enter alt text')}
        />
      </WrapperInput>
      <Button
        variant='primary'
        onClick={() => handleInsertClick()}
      >
        {t('INSERT', 'Insert')}
      </Button>
      <NewImage aria-busy={!!insertImageState.loading}>
        <Image onClick={() => handleClickImage()} isImage={insertImageState?.change?.soucre}>
          <ExamineClick onFiles={handleFiles} childRef={(e) => { imageInputRef.current = e }} accept='image/png, image/jpeg, image/jpg, image/webp' disabled={insertImageState.loading}>
            <DragAndDrop onDrop={dataTransfer => handleFiles(dataTransfer.files)} accept='image/png, image/jpeg, image/jpg, image/webp' disabled={insertImageState.loading}>
              {
                insertImageState.loading
                  ? (<SkeletonWrapper><Skeleton /></SkeletonWrapper>)
                  : insertImageState?.change?.soucre && <img src={insertImageState?.change?.soucre} alt='image' loading='lazy' />
              }
              <UploadImageIconContainer>
                <UploadImageIcon>
                  <ImageIcon />
                  <span>{t('DRAG_DROP_IMAGE_HERE', 'Put your image here')}</span>
                </UploadImageIcon>
              </UploadImageIconContainer>
            </DragAndDrop>
          </ExamineClick>
        </Image>
      </NewImage>
      <ImageListContainer>
        {imageListState.images.map(image => (
          <WrapperImage
            key={image.id}
            onClick={() => setSelectedImageUrl(image?.source)}
          >
            <CloseButton
              onClick={() => onDeleteClick(image.id)}
            >
              <X />
            </CloseButton>
            <img src={image?.source} alt='' />
          </WrapperImage>
        ))}
      </ImageListContainer>
      <Dialog
        open={alertState.open}
        title={t('WEB_APPNAME', 'ORDERING')}
        closeLabel={t('CLOSE', 'Close')}
        size='sm'
        scrimDismissible={false}
        role='alertdialog'
        description={(
          <ul>
            {alertState.content.map((message, index) => <li key={index}>{message}</li>)}
          </ul>
        )}
        onOpenChange={next => { if (!next) setAlertState({ open: false, content: [] }) }}
        footer={
          <Button variant='primary' onClick={() => setAlertState({ open: false, content: [] })}>{t('ACCEPT', 'Accept')}</Button>
        }
      />
      <ConfirmDialog
        open={confirm.open}
        title={t('WEB_APPNAME', 'Ordering')}
        closeLabel={t('CLOSE', 'Close')}
        cancelLabel={t('CANCEL', 'Cancel')}
        confirmLabel={t('ACCEPT', 'Accept')}
        size='sm'
        tone={confirm.file ? 'primary' : 'danger'}
        busy={isConfirming}
        scrimDismissible={false}
        onCancel={closeConfirm}
        onConfirm={handleConfirm}
      >
        {confirm.content}
      </ConfirmDialog>
    </InsertImageContainer>
  )
}
