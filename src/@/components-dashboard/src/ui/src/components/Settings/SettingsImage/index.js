import React, { useState, useRef } from 'react'
import { useLanguage, DragAndDrop, ExamineClick, useUtils } from '../../../../../index'
import { ImageCrop } from '../../Shared/ImageCrop'
import { AlertDialog, Button, ConfirmDialog, Dialog } from '../../Shared/Product'
import { Image as ImageIcon } from '../../Shared/Icon'
import { bytesConverter } from '../../../utils'

import {
  ImageContainer,
  ConfigImage,
  UploadImageIconContainer,
  UploadImageIcon,
  ImageActions
} from './styles'

export const SettingsImage = (props) => {
  // `onPick(image)` and `onRestore()` are opt-in (the Settings hub, n.º 1, D-56 a): with them the image is a pending change and
  // nothing is saved here; without them the image saves at once, as before.
  const {
    config,
    saveConfig,
    onPick,
    onRestore
  } = props

  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [cropState, setCropState] = useState({ name: null, data: null, open: false })
  const [baseData, setBaseData] = useState(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const configImageRef = useRef()

  const handleChangePhoto = (croppedImg) => {
    if (onPick) {
      onPick(croppedImg)
    } else {
      saveConfig(config.id, {
        image: croppedImg
      })
    }
    setCropState({ ...cropState, data: croppedImg, open: false })
    setBaseData(croppedImg)
  }

  // Empty value: the dashboard falls back to its default image (on official
  // Ordering.co hosts, the brand logo and favicon)
  const hasImage = !!(baseData || config?.value)
  const handleReset = () => {
    setConfirmReset(false)
    if (onRestore) onRestore()
    else saveConfig(config.id, { value: '' })
    setBaseData(null)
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
        setCropState({ name: 'images', data: reader.result, open: true })
      }
    }
  }

  // the box is a button of the Tab order; Enter and Space open the file chooser as a click does
  const handleUploadKeyDown = (event) => {
    if (event.target !== event.currentTarget) return
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    configImageRef.current.click()
  }

  return (
    <>
      <ImageContainer>
        <p>{config?.name}</p>
        <ConfigImage
          role='button'
          tabIndex={0}
          aria-label={`${config?.name ?? ''}: ${t('DRAG_DROP_IMAGE_HERE', 'Put your image here')}`.replace(/^: /, '')}
          onClick={() => configImageRef.current.click()}
          onKeyDown={handleUploadKeyDown}
        >
          <ExamineClick
            onFiles={files => handleFiles(files)}
            childRef={(e) => { configImageRef.current = e }}
            accept='image/png, image/jpeg, image/jpg, image/webp'
          >
            <DragAndDrop
              onDrop={dataTransfer => handleFiles(dataTransfer.files)}
              accept='image/png, image/jpeg, image/jpg, image/webp'
            >
              {
                baseData
                  ? (<img src={baseData} alt='config image' loading='lazy' />)
                  : config?.value && (<img src={optimizeImage(config?.value, 'h_200,c_limit')} alt='config image' loading='lazy' />)
              }
              <UploadImageIconContainer>
                <UploadImageIcon>
                  <ImageIcon />
                  <span>{t('DRAG_DROP_IMAGE_HERE', 'Put your image here')}</span>
                </UploadImageIcon>
              </UploadImageIconContainer>
            </DragAndDrop>
          </ExamineClick>
        </ConfigImage>
        {hasImage && (
          <ImageActions>
            <Button
              type='button'
              onClick={() => setConfirmReset(true)}
            >
              {t('RESTORE_DEFAULT_IMAGE', 'Restore default')}
            </Button>
          </ImageActions>
        )}
      </ImageContainer>
      <ConfirmDialog
        open={confirmReset}
        title={config?.name ?? ''}
        confirmLabel={t('RESTORE_DEFAULT_IMAGE', 'Restore default')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        tone='primary'
        onConfirm={handleReset}
        onCancel={() => setConfirmReset(false)}
      >
        {t('RESTORE_DEFAULT_IMAGE_CONFIRM', 'Remove this image and use the default one?')}
      </ConfirmDialog>
      <AlertDialog
        open={alertState.open}
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        confirmLabel={t('ACCEPT', 'Accept')}
        closeLabel={t('CLOSE', 'Close')}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
      {cropState?.open && (
        <Dialog
          open={cropState?.open}
          size='lg'
          scrimDismissible={false}
          title={t('IMAGE_CROP', 'Image crop')}
          closeLabel={t('CLOSE', 'Close')}
          onOpenChange={() => setCropState({ ...cropState, open: false })}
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
