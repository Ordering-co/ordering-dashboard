import React, { useState } from 'react'
import { useLanguage } from '../../../../../index'
import { Button } from '../../Shared/Product/Button'
import { TextField } from '../../Shared/Product/Field'
import { formatUrlVideo } from '../../../utils'

import {
  InsertLinkContainer,
  WrapperInput
} from './styles'

export const InsertVideo = (props) => {
  const {
    editorContext,
    onClose,
    handleRestoreEditor
  } = props
  const [, t] = useLanguage()
  const [videoUrl, setVideoUrl] = useState(null)

  const getVideoEmbedded = (video) => {
    if (video.indexOf('youtube')) {
      return '<iframe width="560" height="315" src="https://www.youtube-nocookie.com/embed/' + formatUrlVideo(video) + '" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>'
    }
  }

  const handleInsertClick = () => {
    const HTMLstring = getVideoEmbedded(videoUrl)
    handleRestoreEditor()
    editorContext.invoke('editor.pasteHTML', HTMLstring)
    onClose()
  }
  return (
    <InsertLinkContainer>
      <h1>{t('INSERT_VIDEO', 'Insert video')}</h1>
      <WrapperInput>
        <TextField
          label={t('VIDEO_URL', 'Video url')}
          name='text'
          onChange={setVideoUrl}
        />
      </WrapperInput>
      <Button
        variant='primary'
        onClick={() => handleInsertClick()}
      >
        {t('INSERT', 'Insert')}
      </Button>
    </InsertLinkContainer>
  )
}
