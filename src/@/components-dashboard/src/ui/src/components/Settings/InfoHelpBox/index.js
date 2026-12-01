import React, { useRef, useState } from 'react'

import { useLanguage } from '../../../../../index'

import { Button, Dialog } from '../../Shared/Product'
import { Video } from '../../Shared/Icon'

import { VideoContainer } from './styles.js'

export const InfoHelpBox = (props) => {
  const {
    open,
    category,
    handleOnClose
  } = props

  const [, t] = useLanguage()
  const videoRef = useRef(null)
  const [playing, setPlaying] = useState(false)

  return (
    <Dialog
      open={Boolean(open)}
      size='md'
      title={category?.name ?? ''}
      description={category?.description}
      closeLabel={t('CLOSE', 'Close')}
      onOpenChange={next => { if (!next) handleOnClose({ open: false, category: null }) }}
      footer={(
        <>
          {!!category?.support_url && (
            <Button onClick={() => window.open(category?.support_url, '_blank', 'noopener,noreferrer')}>
              {t('SUPPORT_URL', 'Tech support')}
            </Button>
          )}
          <Button
            variant='primary'
            onClick={() => window.open(category?.more_info ?? 'https://docs.ordering.co/docs/products/dashboard/settings-overview/', '_blank', 'noopener,noreferrer')}
          >
            {t('MORE_INFO', 'More info')}
          </Button>
        </>
      )}
    >
      {!!category?.video && (
        <VideoContainer>
          <video
            ref={videoRef}
            muted
            playsInline
            controls
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          >
            <source src={category?.video} type='video/mp4' />
            <source src={category?.video} type='video/webm' />
          </video>
          {!playing && (
            <Button icon={Video} onClick={() => videoRef.current?.play()}>
              {t('PLAY_VIDEO', 'Play video')}
            </Button>
          )}
        </VideoContainer>
      )}
    </Dialog>
  )
}
