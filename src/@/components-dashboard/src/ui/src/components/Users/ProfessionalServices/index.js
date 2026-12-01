import React, { useEffect, useRef, useState } from 'react'
import { useLanguage, ProfessionalServices as ProfessionalServicesController } from '../../../../../index'
import { AlertDialog, SearchField, Skeleton } from '../../Shared/Product'
import { ProfessionalCategoryTreeNode } from '../ProfessionalCategoryTreeNode'
import {
  Container,
  TreeNodeWrapper,
  SkeletonItem,
  SkeletonCheckWrapper,
  SearchWrapper,
  Divider
} from './styles'

// The wait before the typed text filters the tree (the legacy SearchBar's lazyLoad); clearing sends at once
const SEARCH_DEBOUNCE_MS = 750

const ProfessionalServicesUI = (props) => {
  const {
    businessState,
    selectedProductsIds,
    subCategoriesList,
    setSelectedProductsIds,
    selectedProducts,
    setSelectedProducts,
    handleCreateService,
    handleDeleteService,
    actionState
  } = props

  const [, t] = useLanguage()
  const [searchValue, setSearchValue] = useState('')
  const [searchText, setSearchText] = useState('')
  const searchTimer = useRef(null)
  const [categories, setCategories] = useState([])
  const [alertState, setAlertState] = useState({ open: false, content: [] })

  useEffect(() => () => clearTimeout(searchTimer.current), [])

  const onSearch = (value) => {
    clearTimeout(searchTimer.current)
    setSearchValue(value)
  }

  const typeSearch = (value) => {
    setSearchText(value)
    clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => setSearchValue(value), SEARCH_DEBOUNCE_MS)
  }

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
  }

  const checkProducts = (node) => {
    let valid = false
    if (node?.products?.length) {
      node.products.forEach(product => {
        if (product?.name?.toLowerCase().includes(searchValue?.toLowerCase())) valid = true
      })
    }
    return valid
  }

  const deepFilter = (nodes) => {
    return nodes.map(node => {
      if (checkProducts(node)) return node
      const children = deepFilter(node.subcategories || [])
      return children.length && { ...node, children }
    }).filter(Boolean)
  }

  useEffect(() => {
    if (!businessState?.business?.categories) return
    const result = deepFilter(businessState?.business?.categories)
    setCategories(result)
  }, [businessState?.business?.categories, searchValue])

  useEffect(() => {
    if (actionState?.result?.error) {
      setAlertState({
        open: true,
        content: actionState?.result?.result
      })
    }
  }, [actionState?.result])

  return (
    <>
      <Container>
        <h1>{t('SERVICES', 'Services')}</h1>
        <SearchWrapper>
          <SearchField
            value={searchText}
            onChange={typeSearch}
            onClear={() => onSearch('')}
            label={t('SEARCH', 'Search')}
            placeholder={t('SEARCH', 'Search')}
            clearLabel={t('CLEAR_SEARCH', 'Clear search')}
          />
        </SearchWrapper>
        <TreeNodeWrapper aria-busy={!!businessState?.loading}>
          {businessState?.loading
            ? (
            <>
              <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
              {[...Array(10).keys()].map(index => (
                <SkeletonItem key={index}>
                  <SkeletonCheckWrapper>
                    <Skeleton shape='box' size='var(--od-x-icon)' block='var(--od-x-icon)' />
                    <Skeleton size='calc(var(--od-x-control-height) * 4)' />
                  </SkeletonCheckWrapper>
                  <Skeleton shape='box' size='var(--od-x-icon)' block='var(--od-x-icon)' />
                </SkeletonItem>
              ))}
            </>
              )
            : (
            <>
              {categories.sort((a, b) => a.rank - b.rank).map(category => (
                <ProfessionalCategoryTreeNode
                  key={category.id}
                  index={0}
                  category={category}
                  selectedProductsIds={selectedProductsIds}
                  setSelectedProductsIds={setSelectedProductsIds}
                  selectedProducts={selectedProducts}
                  setSelectedProducts={setSelectedProducts}
                  subCategoriesList={subCategoriesList}
                  handleCreateService={handleCreateService}
                  handleDeleteService={handleDeleteService}
                  searchValue={searchValue}
                />
              ))}
            </>
              )}
          {!businessState?.loading && categories?.length > 0 && <Divider />}
        </TreeNodeWrapper>
      </Container>
      <AlertDialog
        title={t('SERVICES', 'Services')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={closeAlert}
      />
    </>
  )
}

export const ProfessionalServices = (props) => {
  const professionalServices = {
    ...props,
    UIComponent: ProfessionalServicesUI,
    propsToFetch: ['id', 'name', 'categories']
  }
  return <ProfessionalServicesController {...professionalServices} />
}
