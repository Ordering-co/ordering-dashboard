import React, { useState, useRef, useEffect, useId } from 'react'
import { useLanguage, ExamineClick, DragAndDrop, UploadAudio as UploadAudioController } from '../../../../../index'
import { Upload, FileText } from '../../Shared/Icon'
import { AlertDialog, Button, Skeleton, TextField } from '../../Shared/Product'
import { bytesConverter } from '../../../utils'
import {
  Container,
  FileUploadBox,
  UploadIconBox,
  Or,
  FormControl,
  ButtonGroup,
  PdfIconBox
} from './styles'

const UploadAudioUI = (props) => {
  const { onClose, formState, changeFormState, handleUploadAudio, hideTitle } = props

  const [, t] = useLanguage()
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const fileRef = useRef(null)
  const urlInputId = useId()

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleFiles = (files) => {
    if (files.length === 1) {
      const type = files[0].type
      if (type?.split('/')[0] !== 'audio' && type !== 'audio/mpeg' && type !== 'audio/ogg') {
        setAlertState({
          open: true,
          content: [t('ERROR_ONLY_AUDIO', 'Only audio files can be accepted')]
        })
        return
      }

      if (bytesConverter(files[0]?.size) > 512) {
        setAlertState({
          open: true,
          content: [t('FILE_MAXIMUM_SIZE', 'The maximum file size is 500 kilobytes')]
        })
        return
      }
      const reader = new window.FileReader()
      reader.readAsDataURL(files[0])
      reader.onload = () => {
        changeFormState({ file: reader.result, type: type === 'application/pdf' ? 'pdf' : 'image' })
      }
    }
  }

  const handleSendRequest = () => {
    if (formState?.changes?.file || formState?.changes?.url) {
      handleUploadAudio()
      return
    }
    if (!formState?.changes?.file) {
      setAlertState({
        open: true,
        content: t('AUDIO_FILE_IS_REQUIRED', 'Audio file is required!')
      })
      return
    }
    if (!formState?.changes?.url) {
      setAlertState({
        open: true,
        content: t('URL_IS_REQUIRED', 'URL is required')
      })
    }
  }

  useEffect(() => {
    if (formState?.error) {
      setAlertState({
        open: true,
        content: formState.error
      })
    }
  }, [formState?.error])

  return (
    <>
      <Container>
        {/* hideTitle: the Dialog that hosts it already shows this title */}
        {!hideTitle && <h2>{t('UPLOAD_YOUR_CUSTOM_SOUNDS', 'Upload your custom sounds')}</h2>}
        <p>{t('UPLOAD_CUSTOM_SOUNDS_DESC', 'Click to upload your custom sounds or share your custom sounds link')}</p>
        <FileUploadBox onClick={() => fileRef.current.click()}>
          {formState?.loading
            ? (
            <Skeleton block='100%' />
              )
            : (
            <ExamineClick
              onFiles={files => handleFiles(files)}
              childRef={(e) => { fileRef.current = e }}
              accept='.mp3, .aac, .ogg'
            >
              <DragAndDrop
                onDrop={dataTransfer => handleFiles(dataTransfer.files)}
                accept='.mp3, .aac, .ogg'
              >
                {formState?.changes?.file && (
                  <PdfIconBox><FileText /></PdfIconBox>
                )}
                <UploadIconBox>
                  <div>
                    <Upload />
                    <p>{t('DRAG_AND_DROP', 'Drag and drop')}</p>
                  </div>
                </UploadIconBox>
              </DragAndDrop>
            </ExamineClick>
              )}
        </FileUploadBox>
        <Or>{t('OR', 'Or')}</Or>
        <FormControl>
          <label htmlFor={urlInputId}>{t('SHARE_CUSTOM_SOUNDS_LINK', 'Share your custom sounds link')}</label>
          {formState?.loading
            ? (
            <Skeleton block='var(--od-x-row-comfortable)' />
              )
            : (
            <TextField
              id={urlInputId}
              aria-label={t('SHARE_CUSTOM_SOUNDS_LINK', 'Share your custom sounds link')}
              placeholder={t('URL', 'URL')}
              defaultValue={formState?.changes?.url}
              onChange={(value) => changeFormState({ url: value })}
            />
              )}
        </FormControl>
        <ButtonGroup>
          <Button
            size='lg'
            onClick={onClose}
          >
            {t('CANCEL', 'Cancel')}
          </Button>
          <Button
            size='lg'
            variant='primary'
            onClick={() => handleSendRequest()}
          >
            {t('UPLOAD', 'Upload')}
          </Button>
        </ButtonGroup>
      </Container>
      <AlertDialog
        open={alertState.open}
        title={t('ORDERING', 'Ordering.co')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={closeAlert}
      />
    </>
  )
}

export const UploadAudio = (props) => {
  const uploadAudioProps = {
    ...props,
    UIComponent: UploadAudioUI
  }
  return <UploadAudioController {...uploadAudioProps} />
}
