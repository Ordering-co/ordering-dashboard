import React, { useState } from 'react'
import { useLanguage } from '../../../../../../index'
import { Button, Dialog, TextField } from '../../Product'
import { formatUrlVideo } from '../../../../utils/formatUrlVideo'

// redesign Product Dialog and TextField instead of the legacy Modal and Input. Only
// RichHtmlEditor renders this, so it owns its Dialog (`open`, `onClose`) instead of being wrapped
// by the caller.
export const InsertVideo = (props) => {
  const {
    open,
    onClose,
    editorContext,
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
    <Dialog
      open={open}
      onOpenChange={next => { if (!next) onClose() }}
      size='md'
      title={t('INSERT_VIDEO', 'Insert video')}
      closeLabel={t('CLOSE', 'Close')}
      footer={(
        <Button variant='primary' data-editor-action='insert-video' onClick={handleInsertClick}>
          {t('INSERT', 'Insert')}
        </Button>
      )}
    >
      <TextField
        label={t('VIDEO_URL', 'Video url')}
        data-editor-input='video-url'
        value={videoUrl ?? ''}
        onChange={setVideoUrl}
      />
    </Dialog>
  )
}
