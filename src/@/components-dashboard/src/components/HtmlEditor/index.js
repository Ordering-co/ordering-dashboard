import React, { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { useSession } from '../../contexts/SessionContext'
import { useApi } from '../../contexts/ApiContext'
import { useToast, ToastType } from '../../contexts/ToastContext'
import { useLanguage } from '../../contexts/LanguageContext'

export const HtmlEditor = (props) => {
  const {
    UIComponent
  } = props

  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [, { showToast }] = useToast()
  const [, t] = useLanguage()

  const [imageListState, setImageListState] = useState({ images: [], loading: false, error: null })
  const [insertImageState, setInsertImageState] = useState({ loading: false, change: {}, error: null })
  const [actionState, setActionState] = useState({ loading: false, error: null })
  const [formState, setFormState] = useState({ loading: false, changes: {}, error: null })
  const [selectedImageUrl, setSelectedImageUrl] = useState(null)

  /**
   * Method to get the image files from API
   */
  const getImages = async () => {
    try {
      setImageListState({ ...imageListState, loading: true })
      const requestOptions = {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const response = await fetch(`${ordering.root}/files?where={%22type%22:1}`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        setImageListState({ images: content.result, loading: false })
      }
    } catch (err) {
      setImageListState({ ...imageListState, loading: false, error: [err.message] })
    }
  }

  /**
   * Method to add new image to gallery
   */
  const handleAddImage = async (change) => {
    try {
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setInsertImageState(previous => ({ ...previous, loading: true, change }))
      const requestOptions = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(change)
      }
      const response = await fetch(`${ordering.root}/files`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        setInsertImageState({ loading: false, change: {}, error: null })
        setImageListState(previous => ({ ...previous, images: [...previous.images, content.result] }))
        showToast(ToastType.Success, t('GALLERY_IMAGE_ADDED', 'Business gallery image added'))
        setSelectedImageUrl(content?.result?.source)
      } else {
        setInsertImageState({ loading: false, change, error: content.result })
      }
    } catch (err) {
      setInsertImageState({ loading: false, change, error: [err.message] })
    }
  }

  /**
   * Method to delete the image of gallery
   */
  const handleDeleteImage = async (imageId) => {
    try {
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setActionState({ ...actionState, loading: true })
      const requestOptions = {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const response = await fetch(`${ordering.root}/files/${imageId}`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        setActionState({ loading: false, error: null })
        const _images = imageListState.images.filter(image => image.id !== imageId)
        setImageListState({ ...imageListState, images: _images })
        showToast(ToastType.Success, t('FILE_DELETED', 'File deleted'))
      } else {
        setActionState({ loading: false, error: content.result })
      }
    } catch (err) {
      setActionState({ loading: false, error: [err.message] })
    }
  }

  const handleInsertImage = async (file) => {
    try {
      const source = await new Promise((resolve, reject) => {
        const reader = new window.FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(reader.error ?? new Error('Unable to read image'))
        reader.onabort = () => reject(new Error('Image read aborted'))
        reader.readAsDataURL(file)
      })
      await handleAddImage({ source, type: 1 })
    } catch (err) {
      setInsertImageState(previous => ({ ...previous, loading: false, error: [err.message] }))
    }
  }

  const handleChangeFormState = (field, value) => {
    setFormState({
      ...formState,
      changes: {
        ...formState.changes,
        [field]: value
      }
    })
  }

  useEffect(() => {
    getImages()
  }, [])

  return (
    <>
      {UIComponent && (
        <UIComponent
          {...props}
          imageListState={imageListState}
          insertImageState={insertImageState}
          selectedImageUrl={selectedImageUrl}
          setSelectedImageUrl={setSelectedImageUrl}
          handleInsertImage={handleInsertImage}
          handleDeleteImage={handleDeleteImage}
          handleChangeFormState={handleChangeFormState}
        />
      )}
    </>
  )
}

HtmlEditor.propTypes = {
  /**
   * UI Component, this must be containt all graphic elements and use parent props
   */
  UIComponent: PropTypes.elementType
}
