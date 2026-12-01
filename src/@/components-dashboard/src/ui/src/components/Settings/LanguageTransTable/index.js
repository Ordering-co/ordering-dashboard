import React, { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useLanguage, LanguageTransTable as LanguageTransTableController } from '../../../../../index'
import { AlertDialog, Button, Pagination, Skeleton } from '../../Shared/Product'
import { addQueryToUrl } from '../../../utils'

import {
  TranslationTableContainer,
  TranslationTable,
  TableHeader,
  TableBody,
  TransBottomContainer
} from './styles'

const PAGE_SIZES = [10, 25, 50] // the sizes of main's pagination

const LanguageTransTableUI = (props) => {
  const {
    translationList,
    searchValue,
    handleChangeText,
    creationFormState,
    handleChangeInput,
    handleUpdateClick,
    textEditState,
    isShowProductType
  } = props

  const [, t] = useLanguage()
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  const [isShowCreation, setIsShowCreation] = useState(false)
  const translationCreateRef = useRef(null)
  const buttonAddKeyRef = useRef(null)

  const query = new URLSearchParams(useLocation().search)
  const defaultPage = query.get('page') || 1
  const defaultPageSize = query.get('pageSize') || 10
  // Change page
  const [currentPage, setCurrentPage] = useState(Number(defaultPage) || 1)
  const [translationPerPage, setTranslationPerPage] = useState(Number(defaultPageSize) || 10)

  // Get current products
  const [currentPages, setCurrentPages] = useState([])
  const [totalPages, setTotalPages] = useState(null)
  const [totalItems, setTotalItems] = useState(0)

  let timeout = null

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const handleChangeValue = (id, key, value) => {
    clearTimeout(timeout)

    timeout = setTimeout(function () {
      handleChangeText(id, key, value)
    }, 750)
  }

  const handleChangePage = (translation) => {
    setCurrentPage(translation)
  }

  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(((currentPage - 1) * translationPerPage + 1) / pageSize)
    setCurrentPage(expectedPage)
    setTranslationPerPage(pageSize)
  }

  const handleClickOutside = (e) => {
    if (!isShowCreation) return
    const outsideDropdown = !translationCreateRef.current?.contains(e.target) && !buttonAddKeyRef.current?.contains(e.target)
    // a click inside a dialog (the legacy popup, or a Product one such as the alert below) is not a click outside the new row
    if (outsideDropdown && !e.target.closest('.popup-component, .odc-overlay-portal')) {
      if (Object.keys(creationFormState?.changes).length > 0 && !creationFormState?.loading) {
        handleUpdateClick()
      } else {
        setIsShowCreation(false)
      }
    }
  }

  useEffect(() => {
    window.addEventListener('click', handleClickOutside)
    return () => window.removeEventListener('click', handleClickOutside)
  }, [isShowCreation, creationFormState])

  useEffect(() => {
    if (translationList?.loading) return
    let translations = []
    if (searchValue) {
      translations = translationList?.translations?.filter(translation => (translation.key?.toLowerCase().includes(searchValue?.toLowerCase()) || translation?.text?.toLowerCase().includes(searchValue?.toLowerCase()) || translation?.value?.toLowerCase().includes(searchValue?.toLowerCase())))
    } else {
      translations = [...translationList?.translations]
    }
    const _totalPages = Math.ceil(translations.length / translationPerPage)
    const indexOfLastPost = currentPage * translationPerPage
    const indexOfFirstPost = indexOfLastPost - translationPerPage
    const _currentProducts = translations.slice(indexOfFirstPost, indexOfLastPost)
    setTotalPages(_totalPages)
    setTotalItems(translations.length)
    setCurrentPages(_currentProducts)
  }, [translationList, currentPage, translationPerPage, searchValue])

  useEffect(() => {
    if (creationFormState?.result?.error) {
      setAlertState({
        open: true,
        content: creationFormState?.result?.result
      })
    }
  }, [creationFormState?.result])

  useEffect(() => {
    if (searchValue) setCurrentPage(1)
  }, [searchValue])

  useEffect(() => {
    if (!currentPage || !translationPerPage || !totalPages) return
    addQueryToUrl({
      page: currentPage,
      pageSize: translationPerPage
    })
  }, [currentPage, translationPerPage, totalPages])

  return (
    <>
      <TranslationTableContainer>
        <TranslationTable>
          <TableHeader>
            <tr>
              <th>{t('KEY', 'Key')}</th>
              <th>{t('TEXT', 'Text')}</th>
            </tr>
          </TableHeader>
          {
            (translationList?.loading)
              ? (
                  [...Array(5).keys()].map(i => (
                <TableBody key={i} aria-busy='true'>
                  <tr>
                    <td>
                      <Skeleton size='60%' block='var(--od-x-control-height-sm)' />
                    </td>
                    <td className='skeleton-cell'>
                      <Skeleton size='80%' block='var(--od-x-control-height-sm)' />
                    </td>
                  </tr>
                </TableBody>
                  ))
                )
              : (
                  currentPages.map(translation => (
                <TableBody key={translation?.key}>
                  <tr>
                    <td>{translation.key}</td>
                    <td>
                      <input
                        type='text'
                        defaultValue={
                          (textEditState?.key === translation?.key)
                            ? (textEditState?.text ?? textEditState?.value)
                            : (translation?.text ?? translation?.value)
                        }
                        placeholder={t('WRITE_A_TEXT', 'Write a text')}
                        onChange={(e) => handleChangeValue(translation.id, translation.key, e.target.value)}
                      />
                    </td>
                  </tr>
                </TableBody>
                  ))
                )
          }
          {
            isShowCreation && (
              <TableBody ref={translationCreateRef}>
                <tr>
                  <td>
                    <input
                      type='text'
                      placeholder={t('KEY', 'Write a key')}
                      defaultValue={creationFormState?.changes?.key}
                      onChange={(e) => handleChangeInput('key', e)}
                    />
                  </td>
                  <td>
                    <input
                      type='text'
                      placeholder={t('WRITE_A_TEXT', 'Write a text')}
                      defaultValue={creationFormState?.changes?.text ?? creationFormState?.changes?.value}
                      onChange={(e) => handleChangeInput(isShowProductType ? 'value' : 'text', e)}
                    />
                  </td>
                </tr>
              </TableBody>
            )
          }
        </TranslationTable>
        {!translationList.loading && (
          <TransBottomContainer>
            <Button variant='link' ref={buttonAddKeyRef} onClick={() => setIsShowCreation(true)}>
              {t('ADD_NEW_KEY', 'Add new key')}
            </Button>
            {currentPages?.length > 0 && (
              <Pagination
                page={currentPage}
                pageSize={translationPerPage}
                total={totalItems}
                itemCount={currentPages.length}
                pageSizeOptions={PAGE_SIZES}
                onPageChange={handleChangePage}
                onPageSizeChange={(size) => handleChangePageSize(size)}
                showPageInput
                label={t('PAGINATION', 'Pagination')}
                previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
                nextLabel={t('NEXT_PAGE', 'Next page')}
                pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
                pageLabel={t('PAGE', 'Page')}
                rangeLabel={(from, to, total) => t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_')
                  .replace('_from_', String(from))
                  .replace('_to_', String(to))
                  .replace('_total_', String(total))}
                pageStatusLabel={(current, total) => t('PAGE_STATUS', 'Page _page_ of _total_')
                  .replace('_page_', String(current))
                  .replace('_total_', String(total))}
              />
            )}
          </TransBottomContainer>
        )}
      </TranslationTableContainer>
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

export const LanguageTransTable = (props) => {
  const languageTransTableProps = {
    ...props,
    UIComponent: LanguageTransTableUI
  }
  return <LanguageTransTableController {...languageTransTableProps} />
}
