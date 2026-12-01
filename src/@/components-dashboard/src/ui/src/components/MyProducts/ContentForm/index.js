import React, { useEffect, useState } from 'react'
import { useLanguage, ContentForm as ContentFormController } from '../../../../../index'
import { AlertDialog, Button } from '../../Shared/Product'
import { RichHtmlEditor } from '../../Shared/RichHtmlEditor'

import {
  PageContainer,
  Header,
  WrapperEditor,
  ButtonGroupWrapper
} from './styles'

const ContentFormUI = (props) => {
  const {
    formState,
    handleChangeFormState,
    handleSave,
    handleDelete,
    title,
    content,
    hideTitle
  } = props

  const [, t] = useLanguage()
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  // The editor is controlled by this value: the saved content (HTML or the plain text of before) and what is typed, code view included.
  const [body, setBody] = useState(content ?? '')

  const handleChangeBody = (html) => {
    setBody(html)
    handleChangeFormState('body', html)
  }

  const handleSubmit = () => handleSave(body)

  useEffect(() => {
    if (!formState?.error) return
    setAlertState({
      open: true,
      content: formState?.error
    })
  }, [formState?.error])

  useEffect(() => {
    setBody(content ?? '')
  }, [content])

  return (
    <>
      <PageContainer>
        {/* redesign ordering-website B3b (D7): opt-in `hideTitle`, for a host that already names the form (a dialog) */}
        {!hideTitle && (
          <Header>
            <h1>{title}</h1>
          </Header>
        )}
        <WrapperEditor>
          <RichHtmlEditor
            label={title || t('CONTENT', 'Content')}
            placeholder={t('START_NEW_PAGE', 'Start writing your page…')}
            codeTabs
            value={body}
            onChange={handleChangeBody}
          />
        </WrapperEditor>
        <ButtonGroupWrapper>
          <Button
            size='lg'
            variant='primary'
            onClick={() => handleSubmit()}
          >
            {t('ACCEPT', 'Accept')}
          </Button>
          <Button
            size='lg'
            onClick={() => handleDelete()}
          >
            {t('DELETE', 'Delete')}
          </Button>
        </ButtonGroupWrapper>
      </PageContainer>
      <AlertDialog
        open={alertState.open}
        title={t('BUSINESS', 'Business')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
    </>
  )
}

export const ContentForm = (props) => {
  const contentFormProps = {
    ...props,
    UIComponent: ContentFormUI
  }
  return <ContentFormController {...contentFormProps} />
}
