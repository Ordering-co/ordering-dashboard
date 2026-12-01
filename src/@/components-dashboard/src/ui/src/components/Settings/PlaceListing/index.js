import React, { useState, useEffect, useRef } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage, PlaceList as PlaceListController } from '../../../../../index'
import { useInfoShare } from '../../../contexts/InfoShareContext'
import { Ellipsis, Menu as MenuIcon } from '../../Shared/Icon'
import {
  AlertDialog,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  IconButton,
  Menu,
  Pagination,
  SearchField,
  Sheet,
  Switch,
  Tabs
} from '../../Shared/Product'
import { CountrySelector } from '../CountrySelector'
import { CityDetails } from '../CityDetails'
import { DropdownOptionList } from '../DropdownOptionList'
import { CountriesList } from '../CountriesList'

import {
  PlaceListContainer,
  Header,
  HeaderLeft,
  HeaderRight,
  CitiesListContainer,
  ActionsCell,
  PagesBottomContainer
} from './styles'

const PAGE_SIZES = [10, 25, 50]

// «Showing _from_–_to_ of _total_» with the numbers as figures
const fillTemplate = (template, values, figure) => template.split(/(_[a-z]+_)/).map((part, index) => {
  const name = part.match(/^_([a-z]+)_$/)?.[1]
  return name && values[name] !== undefined ? <React.Fragment key={index}>{figure(values[name])}</React.Fragment> : part
})

const PlaceListingUI = (props) => {
  const {
    countriesState,
    cityManagerList,
    handleUpdateCountry,
    handleAddCountry,
    selectedCountries,
    setSelectedCountries,
    handleDeleteCountry,
    handleUpdateCity,
    handleDeleteCity,
    actionState,
    selectedCity,
    setSelectedCity,
    handleChangesState,
    changesState,
    handleSaveCity,
    handleAddCity,
    openCity,
    setOpenCity,
    selectedCityList,
    isDeletingCities,
    handleCheckboxClick,
    handleAllCheckboxClick,
    handleSeveralDeleteCities,
    handleSeveralDeleteCountries,
    dropdownOptionsState,
    handleUpdateDropdown,
    openZoneDropdown,
    setOpenZonedropdown,
    selectedZoneDropdown,
    setSelectedZoneDropdown,
    cleanChagesState,
    handleSaveZone,
    handleAddZone,
    handleDeleteZone,
    selectedZoneList,
    handleCheckboxZoneClick,
    handleAllCheckboxZoneClick,
    handleSeveralDeleteZones,
    avoidExpand
  } = props

  const history = useHistory()
  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const [{ isCollapse }, { handleMenuCollapse }] = useInfoShare()

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const [showOption, setShowOption] = useState('countries')
  const [searchValue, setSearchValue] = useState(null)

  // Change page
  const [currentPage, setCurrentPage] = useState(1)
  const [citiesPerPage, setCitiesPerPage] = useState(10)
  // Get current cities
  const [currentCities, setCurrentCities] = useState([])
  const [totalItems, setTotalItems] = useState(0)
  // «Add city»: the Sheet gives the focus back to it when it was opened from the URL and nothing had the focus
  const addCityRef = useRef(null)

  const tabValues = [
    {
      value: 'countries',
      label: t('COUNTRIES', 'Countries'),
      enabled: true
    },
    {
      value: 'cities',
      label: t('CITIES', 'Cities'),
      enabled: true
    },
    {
      value: 'zones',
      label: t('DROPDOWN_OPTIONS', 'Zones dropdown options'),
      enabled: false
    }
  ]

  const handleChangePage = (page) => {
    setCurrentPage(page)
  }

  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(((currentPage - 1) * citiesPerPage + 1) / pageSize)
    setCurrentPage(expectedPage)
    setCitiesPerPage(pageSize)
  }

  useEffect(() => {
    if (countriesState.loading) return
    const _cities = countriesState.countries?.reduce((_cities, country) => [..._cities, ...country?.cities], [])
    let cities = []
    if (searchValue) {
      cities = _cities.filter(city => city.name?.toLowerCase().includes(searchValue?.toLowerCase()))
    } else {
      cities = [..._cities]
    }
    const indexOfLastPost = currentPage * citiesPerPage
    const indexOfFirstPost = indexOfLastPost - citiesPerPage
    const _currentCities = cities.slice(indexOfFirstPost, indexOfLastPost)
    setTotalItems(cities.length)
    setCurrentCities(_currentCities)
  }, [countriesState, currentPage, citiesPerPage, searchValue])

  const onDeleteCity = (countryId, cityId) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_CITY', 'Are you sure to delete this city?'),
      handleOnAccept: () => {
        setConfirm({ ...confirm, open: false })
        handleDeleteCity(countryId, cityId)
      }
    })
  }

  const handleOpenCityDetails = (city) => {
    setSelectedCity(city)
    setOpenCity(true)
  }

  const handleClickCity = (city, isInitialRender) => {
    handleOpenCityDetails(city)
    if (!isInitialRender) {
      const category = query.get('category')
      history.replace(`${location.pathname}?category=${category}&country=${city.country_id}&city=${city.id}`)
    }
  }

  const handleCloseCityDetail = () => {
    setSelectedCity(null)
    setOpenCity(false)
    const category = query.get('category')
    history.replace(`${location.pathname}?category=${category}`)
  }

  const handleOpenZoneDropdownDetails = (zone) => {
    setSelectedZoneDropdown(zone)
    setOpenZonedropdown(true)
  }

  useEffect(() => {
    if (!actionState?.error) return
    setAlertState({
      open: true,
      content: actionState?.error
    })
  }, [actionState?.error])

  useEffect(() => {
    setSearchValue(null)
    cleanChagesState()
  }, [showOption])

  useEffect(() => {
    if (countriesState.loading) return
    const countryId = query.get('country')
    const cityId = query.get('city')
    if (countryId && cityId) {
      setShowOption('cities')
      const initCountry = countriesState.countries.find(country => country.id === Number(countryId))
      if (initCountry) {
        const initCity = initCountry.cities.find(city => city.id === Number(cityId))
        if (initCity) {
          handleClickCity(initCity, true)
        }
      }
    }
  }, [countriesState.loading])

  useEffect(() => {
    const zone = query.get('zone')
    if (zone) {
      setShowOption('zones')
    }
  }, [])

  const cityColumns = [
    {
      id: 'name',
      header: t('CITY', 'City'),
      rowHeader: true,
      wrap: true,
      cell: city => <span dir='auto'>{city?.name}</span>
    },
    {
      id: 'country',
      header: t('COUNTRY', 'Country'),
      // the select sits in a cell the row would open on a click: its clicks stay with it
      cell: city => (
        <span data-odc-no-open='' onClick={event => event.stopPropagation()}>
          <CountrySelector
            defaultValue={parseInt(city?.country_id)}
            countries={countriesState?.countries}
          />
        </span>
      )
    },
    {
      id: 'actions',
      header: t('ACTIONS', 'Actions'),
      // The menu items live in a portal: their clicks still bubble (React) to the row and would open the panel.
      cell: city => (
        <ActionsCell data-odc-no-open='' onClick={event => event.stopPropagation()}>
          <Switch
            defaultChecked={city?.enabled}
            aria-label={`${t('ENABLE', 'Enable')}: ${city?.name ?? ''}`}
            onCheckedChange={enabled => handleUpdateCity(city.country_id, city.id, { enabled })}
          >
            {t('ENABLE', 'Enable')}
          </Switch>
          <Menu
            icon={Ellipsis}
            label={t('STORES_ROW_ACTIONS', 'Actions for _name_').replace('_name_', city?.name ?? '')}
            items={[
              { key: 'edit', label: t('EDIT', 'Edit'), onSelect: () => handleOpenCityDetails(city) },
              { key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', disabled: isDeletingCities, onSelect: () => onDeleteCity(city.country_id, city.id) }
            ]}
          />
        </ActionsCell>
      )
    }
  ]

  return (
    <>
      <PlaceListContainer>
        <Header>
          <HeaderLeft>
            {isCollapse && !avoidExpand && (
              <IconButton
                icon={MenuIcon}
                label={t('MENU', 'Menu')}
                onClick={() => handleMenuCollapse(false)}
              />
            )}
            <h1>{t('COUNTRIES_CITIES', 'Countries/Cities')}</h1>
          </HeaderLeft>
          <HeaderRight>
            {showOption === 'cities' && (
              <Button
                ref={addCityRef}
                variant='primary'
                onClick={() => handleOpenCityDetails(null)}
              >
                {t('ADD_CITY', 'Add city')}
              </Button>
            )}
            {showOption === 'zones' && (
              <Button
                variant='primary'
                onClick={() => handleOpenZoneDropdownDetails(null)}
              >
                {t('ADD_ZONE_DROPDOWN', 'Add zone dropdown')}
              </Button>
            )}
            {showOption === 'countries' && (
              <Button
                disabled={selectedCountries?.length === 0}
                onClick={() => handleSeveralDeleteCountries()}
              >
                {t('DELETE', 'Delete')}
              </Button>
            )}
            {showOption === 'cities' && (
              <Button
                disabled={selectedCityList.length === 0 || isDeletingCities}
                onClick={() => handleSeveralDeleteCities()}
              >
                {t('DELETE', 'Delete')}
              </Button>
            )}
            {showOption === 'zones' && (
              <Button
                disabled={selectedZoneList.length === 0}
                onClick={() => handleSeveralDeleteZones()}
              >
                {t('DELETE', 'Delete')}
              </Button>
            )}
            <SearchField
              value={searchValue ?? ''}
              onChange={val => setSearchValue(val)}
              label={t('SEARCH', 'Search')}
              placeholder={t('SEARCH', 'Search')}
              clearLabel={t('CLEAR_SEARCH', 'Clear search')}
            />
          </HeaderRight>
        </Header>

        <Tabs
          label={t('COUNTRIES_CITIES', 'Countries/Cities')}
          value={showOption}
          onValueChange={setShowOption}
          items={tabValues.filter(tab => tab.enabled).map(({ value, label }) => ({ value, label }))}
        />

        {showOption === 'countries' && (
          <CountriesList
            actionState={actionState}
            countriesState={countriesState}
            handleUpdateCountry={handleUpdateCountry}
            handleAddCountry={handleAddCountry}
            selectedCountries={selectedCountries}
            setSelectedCountries={setSelectedCountries}
            handleDeleteCountry={handleDeleteCountry}
          />
        )}
        {showOption === 'cities' && (
          <CitiesListContainer>
            <DataTable
              label={t('CITIES', 'Cities')}
              columns={cityColumns}
              rows={currentCities}
              getRowId={city => city.id}
              activeRowId={selectedCity?.id}
              onOpenRow={city => handleClickCity(city)}
              selection={{
                selectedIds: selectedCityList.map(city => city.id),
                allLabel: t('STAFF_STORES_SELECT_PAGE', 'Select all on this page'),
                rowLabel: city => t('STORES_SELECT_ROW', 'Select _name_').replace('_name_', city?.name ?? ''),
                onToggle: (id, city) => handleCheckboxClick(city),
                onToggleAll: checked => handleAllCheckboxClick(checked, currentCities)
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
                  onClick={() => handleOpenCityDetails(null)}
                >
                  {t('ADD_NEW_CITY', 'Add new city')}
                </Button>
                <Pagination
                  page={currentPage}
                  pageSize={citiesPerPage}
                  total={totalItems}
                  pageSizeOptions={PAGE_SIZES}
                  onPageChange={handleChangePage}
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
          </CitiesListContainer>
        )}
        {showOption === 'zones' && (
          <DropdownOptionList
            dropdownOptionsState={dropdownOptionsState}
            searchValue={searchValue}
            countriesState={countriesState}
            handleUpdateDropdown={handleUpdateDropdown}
            openZoneDropdown={openZoneDropdown}
            setOpenZonedropdown={setOpenZonedropdown}
            selectedZoneDropdown={selectedZoneDropdown}
            setSelectedZoneDropdown={setSelectedZoneDropdown}
            changesState={changesState}
            handleChangesState={handleChangesState}
            handleSaveZone={handleSaveZone}
            handleAddZone={handleAddZone}
            handleDeleteZone={handleDeleteZone}
            handleOpenZoneDropdownDetails={handleOpenZoneDropdownDetails}
            selectedZoneList={selectedZoneList}
            handleCheckboxZoneClick={handleCheckboxZoneClick}
            handleAllCheckboxZoneClick={handleAllCheckboxZoneClick}
          />
        )}
      </PlaceListContainer>
      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
      <ConfirmDialog
        open={confirm.open}
        title={confirm.content ?? ''}
        confirmLabel={t('DELETE', 'Delete')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={confirm.handleOnAccept}
        onCancel={() => setConfirm({ ...confirm, open: false })}
      />
      <Sheet
        open={!!openCity}
        onOpenChange={(next) => { if (!next) handleCloseCityDetail() }}
        title={t('CITY_SETTINGS', 'City settings')}
        closeLabel={t('CLOSE', 'Close')}
        returnFocus={addCityRef}
      >
        {openCity && (
          <CityDetails
            city={selectedCity}
            countries={countriesState?.countries}
            cityManagers={cityManagerList.users}
            handleChangesState={handleChangesState}
            changesState={changesState}
            handleSaveCity={handleSaveCity}
            handleAddCity={handleAddCity}
          />
        )}
      </Sheet>
    </>
  )
}

export const PlaceListing = (props) => {
  const placesProps = {
    ...props,
    UIComponent: PlaceListingUI
  }
  return <PlaceListController {...placesProps} />
}
