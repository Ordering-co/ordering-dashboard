import React, { useState, useEffect, useRef } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage } from '../../../../../index'
import { Ellipsis } from '../../Shared/Icon'
import {
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Menu,
  Pagination,
  Sheet,
  Switch
} from '../../Shared/Product'
import { CountryDetails } from '../CountryDetails'

import {
  CountriesContainer,
  ActionsCell,
  PagesBottomContainer
} from './styles'

const PAGE_SIZES = [10, 25, 50]

// «Showing _from_–_to_ of _total_» with the numbers as figures
const fillTemplate = (template, values, figure) => template.split(/(_[a-z]+_)/).map((part, index) => {
  const name = part.match(/^_([a-z]+)_$/)?.[1]
  return name && values[name] !== undefined ? <React.Fragment key={index}>{figure(values[name])}</React.Fragment> : part
})

export const CountriesList = (props) => {
  const {
    actionState,
    searchValue,
    countriesState,
    handleUpdateCountry,
    handleAddCountry,
    selectedCountries,
    setSelectedCountries,
    handleDeleteCountry
  } = props

  const history = useHistory()
  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const [currentPage, setCurrentPage] = useState(1)
  const [countriesPerPage, setCountriesPerPage] = useState(10)
  const [totalItems, setTotalItems] = useState(0)
  const [currentCountries, setCurrentCountries] = useState([])

  const [openDetails, setOpenDetails] = useState(false)
  const [selectedCountry, setSelectedCountry] = useState(null)
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })

  // the Sheet takes the focus when it opens and gives it back to what opened it (a row, or «Add new country»).
  // When there was no opener (the panel opened from the URL) the focus goes to «Add new country».
  const addButtonRef = useRef(null)
  // the Sheet keeps its title while it slides out, when the selection is already gone
  const titleRef = useRef('')
  const title = selectedCountry
    ? t('COUNTRY_SETTINGS', 'Country settings')
    : t('ADD_NEW_COUNTRY ', 'Add new country')
  if (openDetails) titleRef.current = title

  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(((currentPage - 1) * countriesPerPage + 1) / pageSize)
    setCurrentPage(expectedPage)
    setCountriesPerPage(pageSize)
  }

  useEffect(() => {
    if (countriesState.loading) return
    let dropdownOptions = []
    if (searchValue) {
      dropdownOptions = countriesState.countries.filter(option => option.name?.toLowerCase().includes(searchValue?.toLowerCase()))
    } else {
      dropdownOptions = [...countriesState.countries]
    }
    const indexOfLastPost = currentPage * countriesPerPage
    const indexOfFirstPost = indexOfLastPost - countriesPerPage
    const _currentDropdownOptions = dropdownOptions.slice(indexOfFirstPost, indexOfLastPost)
    setTotalItems(dropdownOptions.length)
    setCurrentCountries(_currentDropdownOptions)
  }, [countriesState, currentPage, countriesPerPage, searchValue])

  const handleClickCountry = (country, isInitialRender) => {
    setSelectedCountry(country)
    setOpenDetails(true)
    if (!isInitialRender) {
      const category = query.get('category')
      history.replace(`${location.pathname}?category=${category}&country=${country.id}`)
    }
  }

  const onDeleteCountry = (countryId) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_ITEM', 'Are you sure to delete this _item_?').replace('_item_', t('COUNTRY', 'Country')),
      handleOnAccept: () => {
        setConfirm({ ...confirm, open: false })
        handleDeleteCountry(countryId)
      }
    })
  }

  const handleAllCheckbox = () => {
    const isAllChecked = currentCountries.every(item => selectedCountries.find(elem => elem.id === item.id))
    if (!isAllChecked) {
      setSelectedCountries(currentCountries)
    } else {
      setSelectedCountries([])
    }
  }

  const handleCheckCountry = (country) => {
    const found = selectedCountries.find(item => item.id === country.id)
    if (found) {
      setSelectedCountries(selectedCountries.filter(_country => _country.id !== country.id))
    } else {
      setSelectedCountries([...selectedCountries, country])
    }
  }

  const handleCloseDetail = () => {
    setOpenDetails(false)
    setSelectedCountry(null)
    const category = query.get('category')
    history.replace(`${location.pathname}?category=${category}`)
  }

  useEffect(() => {
    if (actionState.loading || actionState.error || selectedCountry) return
    setOpenDetails(false)
    setSelectedCountry(null)
  }, [actionState])

  useEffect(() => {
    if (countriesState.loading) return
    const countryId = query.get('country')
    if (countryId) {
      const initCountry = countriesState.countries.find(country => country.id === Number(countryId))
      if (initCountry) {
        handleClickCountry(initCountry, true)
      }
    }
  }, [countriesState.loading])

  const columns = [
    {
      id: 'name',
      header: t('COUNTRY', 'Country'),
      rowHeader: true,
      wrap: true,
      cell: country => <span dir='auto'>{country?.name}</span>
    },
    {
      id: 'actions',
      header: t('ACTIONS', 'Actions'),
      // The menu items live in a portal: their clicks still bubble (React) to the row and would open the panel.
      cell: country => (
        <ActionsCell data-odc-no-open='' onClick={event => event.stopPropagation()}>
          <Switch
            defaultChecked={country?.enabled}
            aria-label={`${t('ENABLE', 'Enable')}: ${country?.name ?? ''}`}
            onCheckedChange={enabled => handleUpdateCountry(country.id, { enabled })}
          >
            {t('ENABLE', 'Enable')}
          </Switch>
          <Menu
            icon={Ellipsis}
            label={t('STORES_ROW_ACTIONS', 'Actions for _name_').replace('_name_', country?.name ?? '')}
            items={[
              { key: 'edit', label: t('EDIT', 'Edit'), onSelect: () => handleClickCountry(country, true) },
              { key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: () => onDeleteCountry(country.id) }
            ]}
          />
        </ActionsCell>
      )
    }
  ]

  return (
    <CountriesContainer>
      <DataTable
        label={t('COUNTRIES', 'Countries')}
        columns={columns}
        rows={currentCountries}
        getRowId={country => country.id}
        activeRowId={selectedCountry?.id}
        onOpenRow={country => handleClickCountry(country)}
        selection={{
          selectedIds: selectedCountries.map(country => country.id),
          allLabel: t('SELECT_ALL', 'Select all'),
          rowLabel: country => t('STORES_SELECT_ROW', 'Select _name_').replace('_name_', country?.name ?? ''),
          onToggle: (id, country) => handleCheckCountry(country),
          onToggleAll: () => handleAllCheckbox()
        }}
        loading={countriesState.loading}
        loadingLabel={t('LOADING', 'Loading')}
        skeletonRows={10}
        empty={searchValue ? <EmptyState role='status' title={t('NO_RESULTS_FOUND', 'No results found')} /> : null}
      />

      {!countriesState.loading && (
        <PagesBottomContainer>
          <Button
            variant='link'
            ref={addButtonRef}
            onClick={() => {
              setSelectedCountry(null)
              setOpenDetails(true)
            }}
          >
            {t('ADD_NEW_COUNTRY ', 'Add new country')}
          </Button>
          <Pagination
            page={currentPage}
            pageSize={countriesPerPage}
            total={totalItems}
            pageSizeOptions={PAGE_SIZES}
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => handleChangePageSize(size)}
            showPageInput
            label={t('PAGINATION', 'Pagination')}
            previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
            nextLabel={t('NEXT_PAGE', 'Next page')}
            pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
            pageLabel={t('PAGE', 'Page')}
            rangeLabel={(from, to, total, figure) => fillTemplate(t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_'), { from, to, total }, figure)}
            pageStatusLabel={(current, total) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(total))}
          />
        </PagesBottomContainer>
      )}
      <Sheet
        open={openDetails}
        scrimDismissible={false}
        onOpenChange={(next) => { if (!next) handleCloseDetail() }}
        title={titleRef.current || title}
        closeLabel={t('CLOSE', 'Close')}
        returnFocus={addButtonRef}
      >
        {openDetails && (
          <CountryDetails
            country={selectedCountry}
            handleUpdateCountry={handleUpdateCountry}
            handleAddCountry={handleAddCountry}
          />
        )}
      </Sheet>
      <ConfirmDialog
        open={confirm.open}
        title={confirm.content ?? ''}
        confirmLabel={t('DELETE', 'Delete')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={confirm.handleOnAccept}
        onCancel={() => setConfirm({ ...confirm, open: false })}
      />
    </CountriesContainer>
  )
}
