import React, { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useLanguage, LanguageManager as LanguageManagerController } from '../../../../../index'
import { useInfoShare } from '../../../contexts/InfoShareContext'

import { IconButton, SearchField, Select } from '../../Shared/Product'
import { LayoutGrid, Menu as MenuIcon, Rows3 } from '../../Shared/Icon'
import {
  LanguageManagerContainer,
  HeaderContainer,
  HeaderTitleContainer,
  ActionsGroup,
  TranslationManagerContainer,
  ActionGroup,
  ActionGroupWrapper,
  SelectContent,
  LanguageSelectorContainer
} from './styles'
import { LanguageTransTable } from '../LanguageTransTable'
import { LanguageTransSpread } from '../LanguageTransSpread'
import { LanguageSelector } from '../../LanguageSelector'

import { removeQueryToUrl, addQueryToUrl } from '../../../utils'
import { productTypes } from './utils'
import './language-manager.css'

const SEARCH_DEBOUNCE_MS = 750 // the wait of `SearchBar lazyLoad` of main: each change of the search is a request

const LanguageManagerUI = (props) => {
  const {
    translationList,
    searchValue,
    onSearch,
    avoidExpand,
    isShowProductType,
    selectedProductType,
    handleSelectChange,
    productAvailabilityReady
  } = props

  const [{ languageList }, t] = useLanguage()
  const [{ isCollapse }, { handleMenuCollapse }] = useInfoShare()
  const [viewMode, setViewMode] = useState('table')
  const location = useLocation()

  const query = new URLSearchParams(location.search)

  // the search is typed here and sent after a wait, at once when cleared; a search set from outside shows while it is not being typed
  const [searchText, setSearchText] = useState(searchValue || '')
  const searchTimer = useRef(null)
  useEffect(() => () => clearTimeout(searchTimer.current), [])
  useEffect(() => {
    if (!searchTimer.current) setSearchText(searchValue || '')
  }, [searchValue])
  const typeSearch = (text) => {
    setSearchText(text)
    clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      searchTimer.current = null
      onSearch(text)
    }, SEARCH_DEBOUNCE_MS)
  }
  const clearSearch = () => {
    clearTimeout(searchTimer.current)
    searchTimer.current = null
    onSearch('')
  }

  const isHasManyLanguages = languageList?.filter((language) => (language.enabled))?.length > 1
  const productTypesOptions = productTypes(t)

  useEffect(() => {
    if (!isShowProductType || !productAvailabilityReady) return

    const availableProductTypes = productTypesOptions?.map(option => option.value) ?? []
    if (!availableProductTypes.length) return

    const productTypeFromQuery = query.get('product_type')
    const selectedProductTypeIsValid = availableProductTypes.includes(selectedProductType)
    const queryProductTypeIsValid = availableProductTypes.includes(productTypeFromQuery)

    const nextProductType = selectedProductTypeIsValid
      ? selectedProductType
      : queryProductTypeIsValid
        ? productTypeFromQuery
        : availableProductTypes[0]

    if (nextProductType && nextProductType !== selectedProductType) {
      handleSelectChange(nextProductType)
      return
    }

    if (nextProductType && productTypeFromQuery !== nextProductType) {
      addQueryToUrl({ product_type: nextProductType })
    }
  }, [isShowProductType, productAvailabilityReady, productTypesOptions, selectedProductType, location.search])

  return (
    <LanguageManagerContainer allowOverflow={!selectedProductType}>
      <HeaderContainer>
        <HeaderTitleContainer>
          {isCollapse && !avoidExpand && (
            <IconButton
              icon={MenuIcon}
              label={t('MENU', 'Menu')}
              onClick={() => handleMenuCollapse(false)}
            />
          )}
          <h1>{t('LANGUAGE_MANAGER', 'Language Manager')}</h1>
        </HeaderTitleContainer>
        <ActionsGroup>
          {isShowProductType && isHasManyLanguages && (
            <LanguageSelectorContainer>
              <LanguageSelector />
            </LanguageSelectorContainer>
          )}
          <SearchField
            value={searchText}
            onChange={typeSearch}
            onClear={clearSearch}
            label={t('SEARCH', 'Search')}
            placeholder={t('SEARCH', 'Search')}
            clearLabel={t('CLEAR_SEARCH', 'Clear search')}
          />
        </ActionsGroup>
      </HeaderContainer>
      <TranslationManagerContainer>
        {isShowProductType && productTypesOptions?.length > 1 && (
          <SelectContent>
            <Select
              label={t('SELECT_A_PRODUCT', 'Select a product')}
              value={selectedProductType}
              options={productTypesOptions}
              onValueChange={(typeValue) => handleSelectChange(typeValue)}
              placeholder={t('SELECT_A_PRODUCT', 'Select a product')}
            />
          </SelectContent>
        )}
        {((isShowProductType && !!selectedProductType) || !isShowProductType) && !translationList.loading && (
          <>
            <ActionGroupWrapper>
              <ActionGroup>
                <IconButton
                  icon={Rows3}
                  label={t('LIST_VIEW', 'List view')}
                  variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                  aria-pressed={viewMode === 'table'}
                  onClick={() => setViewMode('table')}
                />
                <IconButton
                  icon={LayoutGrid}
                  label={t('SPREADSHEET', 'Spreadsheet')}
                  variant={viewMode === 'spread' ? 'secondary' : 'ghost'}
                  aria-pressed={viewMode === 'spread'}
                  onClick={() => {
                    setViewMode('spread')
                    removeQueryToUrl(['page', 'pageSize'])
                  }}
                />
              </ActionGroup>
            </ActionGroupWrapper>
            {
              viewMode === 'table' && (
                <LanguageTransTable
                  {...props}
                />
              )
            }
            {
              viewMode === 'spread' && (
                <LanguageTransSpread {...props} />
              )
            }
          </>
        )}
      </TranslationManagerContainer>
    </LanguageManagerContainer>
  )
}

export const LanguageManager = (props) => {
  const languageManagerProps = {
    ...props,
    UIComponent: LanguageManagerUI
  }
  return <LanguageManagerController {...languageManagerProps} />
}
