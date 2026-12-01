import React, { useState, useEffect, useRef } from 'react'
import {
  useLanguage,
  ProductGallery as ProductGalleryController
} from '../../../../../index'
import { AlertDialog, Button, ConfirmDialog, Skeleton, TextField } from '../../Shared/Product'
import './product-videos.css'

const ProductVideosUI = (props) => {
  const {
    productGalleryState,
    changesState,
    handleDeteteProductGalleryItem,
    handleChangeInput,
    handleAddGalleryProduct
  } = props

  const [, t] = useLanguage()
  const inputAddRef = useRef()
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })

  const handleDeleteClick = (itemId, type) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_VIDEO', 'Are you sure that you want to delete this video url?'),
      handleOnAccept: () => {
        setConfirm({ ...confirm, open: false })
        handleDeteteProductGalleryItem(itemId, type)
      }
    })
  }
  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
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

  const handleAddVideo = () => {
    const _url = changesState?.changes?.video
    const validId = validationVideoId(_url)

    if (validId) {
      fetch('https://www.youtube.com/oembed?url=https://youtube.com/watch?v=' + validId + '&format=json')
        .then(response => response.json())
        .then(data => {
          if (data) {
            handleAddGalleryProduct(2)
          }
        })
        .catch(() => {
          setAlertState({
            open: true,
            content: t('INVALID_VIDEO_ID', 'The video ID is not valid')
          })
        })
    }
  }

  const validationVideoId = (url) => {
    const patt = /^(?:https?:\/\/)?(?:www\.)?(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|videoseries\?.+&list=|playlist\?.+&list=)?)((\w|-){11})(?:\S+)?$/
    const matched = patt.exec(url)
    if (matched) {
      const keys = url.split('/')
      let _videoId = keys[keys.length - 1]
      if (_videoId.includes('watch')) {
        const __url = _videoId.split('=')[1]
        _videoId = __url
      } else if (_videoId.includes('?')) {
        const __url = _videoId.split('?')[0]
        _videoId = __url
      }
      if (_videoId.search(/&/i) >= 0) {
        _videoId = _videoId.split('&')[0]
      } else if (_videoId.search(/\?/i) >= 0) {
        _videoId = _videoId.split('?')[0]
      }
      if ((_videoId.length === 11)) {
        return _videoId
      }
    }
    setAlertState({
      open: true,
      content: t('INVALID_VIDEO_ID', 'The video ID is not valid')
    })
    return false
  }

  return (
    <>
      <div className='odc-pvid'>
        <h1>{t('PRODUCT_VIDEOS', 'Product videos')}</h1>
        <div className='odc-pvid-body'>
          {productGalleryState?.loading
            ? (
            <>
              <div className='odc-pvid-list'>
                {
                  [...Array(2).keys()].map(i => (
                    <div className='odc-pvid-row' key={i}>
                      <Skeleton size='60%' block='var(--od-space-4)' />
                      <Skeleton size='15%' block='var(--od-space-4)' />
                    </div>
                  ))
                }
              </div>
              <div className='odc-pvid-add'>
                <Skeleton size='70%' block='var(--od-x-control-height)' />
                <Skeleton size='15%' block='var(--od-x-control-height)' />
              </div>
            </>
              )
            : (
            <>
              {productGalleryState?.videos && productGalleryState?.videos.length > 0 && (
                <div className='odc-pvid-list'>
                  {productGalleryState?.videos.map(video => (
                    <div className='odc-pvid-row' key={video.id}>
                      <p className='odc-pvid-url'>{video?.video}</p>
                      <Button
                        variant='ghost'
                        onClick={() => handleDeleteClick(video.id, video.type)}
                      >
                        {t('DELETE', 'Delete')}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <div className='odc-pvid-add'>
                <div className='odc-pvid-field'>
                  <TextField
                    name='video'
                    aria-label={t('YOUTUBE_VIDEO_URL', 'Youtube Video URL')}
                    placeholder={t('YOUTUBE_VIDEO_URL', 'Youtube Video URL')}
                    ref={inputAddRef}
                    onChange={(_value, e) => handleChangeInput(e, null)}
                  />
                </div>
                <Button
                  variant='primary'
                  onClick={() => handleAddVideo()}
                >
                  {t('ADD', 'Add')}
                </Button>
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
    </>
  )
}

export const ProductVideos = (props) => {
  const productGalleryProps = {
    ...props,
    UIComponent: ProductVideosUI
  }
  return <ProductGalleryController {...productGalleryProps} />
}
