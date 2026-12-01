import React, { useState } from 'react'
import { useLanguage } from '../../../../../../index'
import { Button, Checkbox, Dialog, TextField } from '../../Product'
import './insert-link.css'

// redesign Product Dialog, TextField and Checkbox instead of the legacy Modal, Input
// and Checkbox. Only RichHtmlEditor renders this, so it owns its Dialog (`open`, `onClose`) instead
// of being wrapped by the caller.
export const InsertLink = (props) => {
  const {
    open,
    onClose,
    editorContext,
    handleRestoreEditor,
    isLinkButton
  } = props
  const [, t] = useLanguage()
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [isNewWindow, setIsNewWindow] = useState(true)

  const handleInsertClick = () => {
    handleRestoreEditor()
    editorContext.invoke('editor.createLink', {
      text: text || (isLinkButton ? 'button' : ''),
      url: url || '',
      isNewWindow,
      isButton: !!isLinkButton
    })
    onClose()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={next => { if (!next) onClose() }}
      size='md'
      title={t('INSERT_LINK', 'Insert link')}
      closeLabel={t('CLOSE', 'Close')}
      footer={(
        <Button variant='primary' data-editor-action='insert-link' onClick={handleInsertClick}>
          {t('INSERT', 'Insert')}
        </Button>
      )}
    >
      <div className='od-editor-link-fields'>
        <TextField
          label={t('LINK_TEXT', 'Text to display')}
          data-editor-input='link-text'
          value={text}
          onChange={setText}
        />
        <TextField
          label={t('LINK_URL', 'Url')}
          data-editor-input='link-url'
          value={url}
          onChange={setUrl}
        />
        <Checkbox checked={isNewWindow} onCheckedChange={setIsNewWindow}>
          {t('IS_NEW_WINDOW', 'Open in a new window')}
        </Checkbox>
      </div>
    </Dialog>
  )
}
