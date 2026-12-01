import React, { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useLanguage, ProductTagsList as ProductTagsController } from '../../../../../index'
import { ChevronRight, Image as ImageIcon } from '../../Shared/Icon'
import { Button, Checkbox, SearchField, Sheet, Skeleton } from '../../Shared/Product'
import { ProductTagDetails } from '../ProductTagDetails'
import { addQueryToUrl, removeQueryToUrl } from '../../../utils'
import './product-tags-list.css'

// the legacy SearchBar (lazyLoad) waited this long after the last key before asking the API
const SEARCH_DEBOUNCE_MS = 750

const ProductTagsListUI = (props) => {
  const {
    tagsState,
    searchValue,
    onSearch,
    selectedTagIds,
    actionState,
    setIsExtendExtraOpen,
    handleSuccessUpdate,
    handleSuccessDelete,
    handleSuccessAdd,
    handleChangeProductTag,
    handleSelectNoneTags,
    handleSelectAllTags
  } = props

  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const [selectedTag, setSelectedTag] = useState(null)
  const [isOpenTagDetail, setIsOpenTagDetail] = useState(false)
  const [searchDraft, setSearchDraft] = useState(searchValue ?? '')
  const searchTimeoutRef = useRef(null)

  useEffect(() => () => clearTimeout(searchTimeoutRef.current), [])

  const handleSearchChange = (value) => {
    setSearchDraft(value)
    clearTimeout(searchTimeoutRef.current)
    if (!value) {
      onSearch('')
      return
    }
    searchTimeoutRef.current = setTimeout(() => onSearch(value), SEARCH_DEBOUNCE_MS)
  }

  const handleOpenProductTagDetail = (e, tag, isInitialRender) => {
    const isInvalid = e?.target?.closest('.product-tag-checkbox')
    if (isInvalid) return

    setSelectedTag(tag)
    setIsExtendExtraOpen(true)
    setIsOpenTagDetail(true)

    if (!isInitialRender) {
      addQueryToUrl({ tag: tag?.id })
    }
  }

  const handleCloseDetail = () => {
    setIsOpenTagDetail(false)
    setIsExtendExtraOpen(false)
    setSelectedTag(null)
    removeQueryToUrl(['tag'])
  }

  useEffect(() => {
    if (tagsState.loading) return
    const tagId = query.get('tag')
    if (tagId) {
      const initTag = tagsState.tags.find(tag => tag.id === Number(tagId))
      handleOpenProductTagDetail(null, initTag, true)
    }
  }, [tagsState.loading])

  // the panel's title follows a rename saved from inside it (selectedTag is the object that was clicked)
  const sheetTitle = tagsState.tags.find(tag => tag.id === selectedTag?.id)?.name ?? selectedTag?.name ?? t('ADD_NEW_LABEL', 'Add new label')

  return (
    <>
      <div className='odc-ptags'>
        <div className='odc-ptags-search'>
          <SearchField
            label={t('SEARCH', 'Search')}
            clearLabel={t('CLEAR_SEARCH', 'Clear search')}
            placeholder={t('SEARCH', 'Search')}
            value={searchDraft}
            onChange={handleSearchChange}
          />
        </div>
        <div className='odc-ptags-select'>
          <Button
            variant='ghost'
            onClick={() => handleSelectAllTags()}
            disabled={actionState.loading || tagsState.tags.length === 0}
          >
            {t('SELECT_ALL', 'Select all')}
          </Button>
          <Button
            variant='ghost'
            onClick={() => handleSelectNoneTags()}
            disabled={actionState.loading || tagsState.tags.length === 0}
          >
            {t('SELECT_NONE', 'Select none')}
          </Button>
        </div>
        {tagsState?.loading
          ? (
              [...Array(10).keys()].map(i => (
            <div className='odc-ptags-row' key={i}>
              <div>
                <Skeleton shape='box' size='var(--od-x-checkbox-box)' block='var(--od-x-checkbox-box)' />
                <div className='odc-ptags-thumb'>
                  <Skeleton shape='box' size='var(--od-x-avatar-lg)' block='var(--od-x-avatar-lg)' />
                </div>
                <Skeleton shape='box' size='var(--od-x-cell-person)' />
              </div>
              <Skeleton shape='box' size='var(--od-x-space-2-5)' block='var(--od-x-space-3-5)' />
            </div>
              ))
            )
          : (
          <div>
            {tagsState.tags.map(tag => (
              <div
                className='odc-ptags-row'
                key={tag.id}
                data-clickable=''
                data-active={tag.id === selectedTag?.id ? '' : undefined}
                onClick={(e) => handleOpenProductTagDetail(e, tag)}
              >
                <div>
                  <Checkbox
                    className='product-tag-checkbox'
                    label={tag.name}
                    checked={selectedTagIds.includes(tag.id)}
                    onCheckedChange={checked => handleChangeProductTag(checked, tag.id)}
                  />
                  <div className='odc-ptags-thumb'>
                    {tag?.image
                      ? (
                      <img src={tag.image} alt='' />
                        )
                      : (
                      <ImageIcon />
                        )}
                  </div>
                  <span className='odc-ptags-name'>{tag.name}</span>
                </div>
                <ChevronRight />
              </div>
            ))}
          </div>
            )}

        {!tagsState.loading && (
          <div className='odc-ptags-add'>
            <Button
              variant='link'
              onClick={e => handleOpenProductTagDetail(e, null)}
            >
              {t('ADD_NEW_LABEL', 'Add new label')}
            </Button>
          </div>
        )}
      </div>

      {isOpenTagDetail && (
        <Sheet
          open={isOpenTagDetail}
          scrimDismissible={false}
          title={sheetTitle}
          closeLabel={t('CLOSE', 'Close')}
          onOpenChange={(next) => { if (!next) handleCloseDetail() }}
        >
          <ProductTagDetails
            tag={selectedTag}
            handleSuccessUpdate={handleSuccessUpdate}
            handleSuccessDelete={handleSuccessDelete}
            handleSuccessAdd={handleSuccessAdd}
            onClose={handleCloseDetail}
          />
        </Sheet>
      )}
    </>
  )
}

export const ProductTagsList = (props) => {
  const tagsProps = {
    ...props,
    UIComponent: ProductTagsListUI
  }
  return <ProductTagsController {...tagsProps} />
}
