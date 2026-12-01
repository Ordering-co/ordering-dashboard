import React, { useRef } from 'react'

import { useLanguage } from '../../../../../index'

import { Button, Dialog } from '../../Shared/Product'
import './info-help-box.css'

const DEFAULT_MORE_INFO = 'https://docs.ordering.co/docs/products/dashboard/settings-overview/'

// Shared/Icon has no play glyph yet (and is not this change's to extend): the circle-play of the icon set, drawn here.
const PlayCircle = () => (
  <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true' focusable='false'>
    <circle cx='12' cy='12' r='10' />
    <polygon points='10 8 16 12 10 16 10 8' />
  </svg>
)

const openLink = (url) => window.open(url, '_blank', 'noopener,noreferrer')

const getYouTubeEmbedUrl = (url) => {
  const videoId = url.split('v=')[1]?.split('&')[0]
  return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1`
}

export const InfoHelpBox = (props) => {
  const {
    open,
    data,
    handleOnClose
  } = props

  const [, t] = useLanguage()
  const videoRef = useRef(null)

  const hasLinks = !!(data?.more_info || data?.support_url)

  return (
    <Dialog
      open={!!open}
      onOpenChange={(next) => { if (!next) handleOnClose({ open: false, data: null }) }}
      size='lg'
      title={data?.name ?? ''}
      description={data?.description || t('HOW_IT_WORKS', 'How it works?')}
      closeLabel={t('CLOSE', 'Close')}
      footer={hasLinks && (
        <>
          {!!data?.support_url && (
            <Button onClick={() => openLink(data.support_url)}>
              {t('SUPPORT_URL', 'Tech support')}
            </Button>
          )}
          <Button variant='primary' onClick={() => openLink(data?.more_info ?? DEFAULT_MORE_INFO)}>
            {t('MORE_INFO', 'More info')}
          </Button>
        </>
      )}
    >
      {!!data?.video && (
        <div className='odc-ihb-video'>
          {data.video.includes('youtube.com')
            ? (
              <iframe
                className='odc-ihb-frame'
                title={data?.name || t('HOW_IT_WORKS', 'How it works?')}
                src={getYouTubeEmbedUrl(data.video)}
                allow='autoplay; encrypted-media; picture-in-picture'
                allowFullScreen
              />
              )
            : (
              <>
                <button type='button' className='odc-ihb-play' aria-label={t('PLAY_VIDEO', 'Play video')} onClick={() => videoRef.current?.play()}>
                  <PlayCircle />
                </button>
                <video ref={videoRef} muted playsInline controls>
                  <source src={data.video} type='video/mp4' />
                  <source src={data.video} type='video/webm' />
                </video>
              </>
              )}
        </div>
      )}
    </Dialog>
  )
}
