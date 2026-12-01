import React, { useState } from 'react'
import { useLanguage } from '../../../../../index'
import { Button } from '../../Shared/Product/Button'
import { TextField } from '../../Shared/Product/Field'
import { Checkbox } from '../../../styles'

import {
  InsertLinkContainer,
  WrapperInput,
  CheckboxWrapper
} from './styles'

export const InsertLink = (props) => {
  const {
    editorContext,
    onClose,
    handleRestoreEditor,
    isLinkButton
  } = props
  const [, t] = useLanguage()
  const [changesState, setChangesState] = useState({})

  const handleChangeInput = (name, value) => {
    setChangesState(previous => ({ ...previous, [name]: value }))
  }

  const handleInsertClick = () => {
    handleRestoreEditor()
    editorContext.invoke('editor.createLink', {
      text: isLinkButton
        ? `<button style='font-size: 9px;color: white;padding: 6px 11px; cursor: pointer; border-radius: 4px; background: #2C7BE5; border: none;'>${changesState?.text || 'button'}</button>`
        : (changesState?.text || ''),
      url: changesState?.url || '',
      isNewWindow: changesState?.isNewWindow ?? true
    })
    onClose()
  }

  return (
    <InsertLinkContainer>
      <h1>{t('INSERT_LINK', 'Insert link')}</h1>
      <WrapperInput>
        <TextField
          label={t('LINK_TEXT', 'Text to display')}
          name='text'
          onChange={value => handleChangeInput('text', value)}
        />
      </WrapperInput>
      <WrapperInput>
        <TextField
          label={t('LINK_URL', 'Url')}
          name='url'
          onChange={value => handleChangeInput('url', value)}
        />
      </WrapperInput>
      <CheckboxWrapper>
        <Checkbox
          defaultChecked
          onClick={e => setChangesState({ ...changesState, isNewWindow: e.target.checked })}
        />
        <span>{t('IS_NEW_WINDOW', 'Open in a new window')}</span>
      </CheckboxWrapper>
      <Button
        variant='primary'
        onClick={() => handleInsertClick()}
      >
        {t('INSERT', 'Insert')}
      </Button>
    </InsertLinkContainer>
  )
}
