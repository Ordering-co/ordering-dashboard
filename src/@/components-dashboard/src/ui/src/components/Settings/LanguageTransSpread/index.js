import React, { useCallback, useEffect, useState } from 'react'
import { useLanguage, LanguageTransSpread as LanguageTransSpreadController } from '../../../../../index'
import {
  TransSpreadContainer
} from './styles'
import { SpreadSheetEditor } from '../../Shared'
import { AlertDialog, Skeleton } from '../../Shared/Product'

const LanguageTransSpreadUI = (props) => {
  const {
    translationList,
    creationFormState,
    handleItemChange,
    handleAfterSectionEnd,
    handleoutsideClickDeselects,
    searchValue,
    isShowProductType
  } = props

  const [, t] = useLanguage()
  const [hotTableData, setHotTableData] = useState([])
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const spreadSheetHeaderItems = [
    { title: t('KEY', 'Key'), code: 'key', readOnly: true, type: 'text' },
    { title: t('TEXT', 'Text'), code: isShowProductType ? 'value' : 'text', readOnly: false, type: 'text' }
  ]

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleHotTableData = useCallback(() => {
    if (translationList?.loading) return
    let translations = []
    if (searchValue) {
      translations = translationList?.translations?.filter(translation => (translation.key?.toLowerCase().includes(searchValue?.toLowerCase()) || translation?.text?.toLowerCase().includes(searchValue?.toLowerCase()) || translation?.value?.toLowerCase().includes(searchValue?.toLowerCase())))
    } else {
      translations = JSON.parse(JSON.stringify(translationList?.translations))
    }
    setHotTableData(translations)
  }, [translationList, searchValue])

  useEffect(() => {
    handleHotTableData()
  }, [handleHotTableData])

  useEffect(() => {
    if (creationFormState?.result?.error) {
      setAlertState({
        open: true,
        content: creationFormState?.result?.result
      })
    }
  }, [creationFormState?.result])

  return (
    <>
      <TransSpreadContainer>
        {
          (translationList?.loading && !creationFormState?.result)
            ? (
            <div role='status' aria-busy='true' aria-label={t('LOADING', 'Loading')}>
              <Skeleton size='100%' block='calc(var(--od-x-control-height-lg) * 5)' />
            </div>
              )
            : (
            <SpreadSheetEditor
              headerItems={spreadSheetHeaderItems}
              hotTableData={hotTableData}
              handleItemChange={handleItemChange}
              handleAfterSectionEnd={handleAfterSectionEnd}
              handleoutsideClickDeselects={handleoutsideClickDeselects}
            />
              )
        }
      </TransSpreadContainer>
      <AlertDialog
        open={alertState.open}
        title={t('TRANSLATIONS', 'Translations')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={() => closeAlert()}
      />
    </>
  )
}

export const LanguageTransSpread = (props) => {
  const languageTransSpreadProps = {
    ...props,
    UIComponent: LanguageTransSpreadUI
  }
  return <LanguageTransSpreadController {...languageTransSpreadProps} />
}
