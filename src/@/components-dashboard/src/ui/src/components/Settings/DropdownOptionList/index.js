import React, { useState, useEffect } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage } from '../../../../../index'
import { Switch } from '../../../styles'
import { CitySelector } from '../../Shared'
import { Button, Checkbox, ConfirmDialog, Menu, Pagination, Skeleton } from '../../Shared/Product'
import { Ellipsis } from '../../Shared/Icon'
import { CountrySelector } from '../CountrySelector'
import { ZoneDropdownDetails } from '../ZoneDropdownDetails'

import {
  DropdownOptionsContainer,
  ActionsContainer,
  EnableWrapper,
  ActionSelectorWrapper,
  DropdownOptionWrapper,
  DropdownOptionName,
  CityName,
  CountryName,
  CheckboxWrapper,
  PagesBottomContainer,
  ZoneSheet
} from './styles'

const PAGE_SIZES = [10, 25, 50] // main's page sizes

// «Showing _from_–_to_ of _total_» with each number in its own node
const fill = (template, values) => template.split(/(_[a-z]+_)/).map((part, index) => {
  const name = part.match(/^_([a-z]+)_$/)?.[1]
  return name && values[name] !== undefined ? <React.Fragment key={index}>{values[name]}</React.Fragment> : part
})

export const DropdownOptionList = (props) => {
  const {
    searchValue,
    dropdownOptionsState,
    countriesState,
    handleUpdateDropdown,
    openZoneDropdown,
    setOpenZonedropdown,
    selectedZoneDropdown,
    setSelectedZoneDropdown,
    changesState,
    handleChangesState,
    handleSaveZone,
    handleAddZone,
    handleDeleteZone,
    handleOpenZoneDropdownDetails,
    selectedZoneList,
    handleCheckboxZoneClick,
    handleAllCheckboxZoneClick
  } = props

  const history = useHistory()
  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const [cities, setCities] = useState([])
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })

  // Change page
  const [currentPage, setCurrentPage] = useState(1)
  const [dropdownOptionsPerPage, setDropdownOptionsPerPage] = useState(10)
  // Get current cities
  const [currentDropdownOptions, setCurrentDropdownOptions] = useState([])
  const [totalOptions, setTotalOptions] = useState(0)

  const handleChangePage = (page) => {
    setCurrentPage(page)
  }

  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(((currentPage - 1) * dropdownOptionsPerPage + 1) / pageSize)
    setCurrentPage(expectedPage)
    setDropdownOptionsPerPage(pageSize)
  }

  useEffect(() => {
    if (dropdownOptionsState.loading) return
    let dropdownOptions = []
    if (searchValue) {
      dropdownOptions = dropdownOptionsState.options.filter(option => option.name?.toLowerCase().includes(searchValue?.toLowerCase()))
    } else {
      dropdownOptions = [...dropdownOptionsState.options]
    }
    const indexOfLastPost = currentPage * dropdownOptionsPerPage
    const indexOfFirstPost = indexOfLastPost - dropdownOptionsPerPage
    const _currentDropdownOptions = dropdownOptions.slice(indexOfFirstPost, indexOfLastPost)
    setTotalOptions(dropdownOptions.length)
    setCurrentDropdownOptions(_currentDropdownOptions)
  }, [dropdownOptionsState, currentPage, dropdownOptionsPerPage, searchValue])

  useEffect(() => {
    if (countriesState.loading) return
    const _cities = countriesState.countries?.reduce((_cities, country) => [..._cities, ...country?.cities], [])
    setCities(_cities)
  }, [countriesState])

  const handleClickZoneDropdown = (e, zone, isInitialRender) => {
    const isInvalid = e?.target?.closest('.zone-checkbox') || e?.target?.closest('.zone-enabled') || e?.target?.closest('.zone-actions')
    if (isInvalid) return
    handleOpenZoneDropdownDetails(zone)

    if (!isInitialRender) {
      const category = query.get('category')
      history.replace(`${location.pathname}?category=${category}&zone=${zone.id}`)
    }
  }

  const handleCloseZoneDetail = () => {
    setSelectedZoneDropdown(null)
    setOpenZonedropdown(false)
    const category = query.get('category')
    history.replace(`${location.pathname}?category=${category}`)
  }

  const onDeleteZone = (zoneId) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_ZONE', 'Are you sure to delete this zone?'),
      handleOnAccept: () => {
        setConfirm({ ...confirm, open: false })
        handleDeleteZone(zoneId)
      }
    })
  }

  useEffect(() => {
    if (dropdownOptionsState.loading) return
    const zoneId = query.get('zone')
    if (zoneId) {
      const initZone = dropdownOptionsState.options.find(item => item.id === Number(zoneId))
      if (initZone) {
        handleClickZoneDropdown(null, initZone, true)
      }
    }
  }, [dropdownOptionsState.loading])

  return (
    <>
      <DropdownOptionsContainer>
        <DropdownOptionWrapper data-header>
          <DropdownOptionName>
            <CheckboxWrapper>
              <Checkbox
                label={t('SELECT_ALL', 'Select all')}
                checked={!dropdownOptionsState.loading && selectedZoneList.length === dropdownOptionsState.options.length}
                onCheckedChange={() => handleAllCheckboxZoneClick()}
              />
            </CheckboxWrapper>
            <span>{t('ZONE', 'Zone')}</span>
          </DropdownOptionName>
          <CountryName data-header>{t('COUNTRY', 'Country')}</CountryName>
          <CityName data-header>{t('CITY', 'City')}</CityName>
          <ActionsContainer data-header>{t('ACTIONS', 'Actions')}</ActionsContainer>
        </DropdownOptionWrapper>
        {dropdownOptionsState.loading
          ? (
              [...Array(10).keys()].map(i => (
            <DropdownOptionWrapper key={i} className='odc-root' aria-busy='true'>
              <DropdownOptionName><Skeleton size='var(--od-space-9)' /></DropdownOptionName>
              <CountryName><Skeleton size='var(--od-space-9)' /></CountryName>
              <CityName><Skeleton size='var(--od-space-9)' /></CityName>
              <ActionsContainer><Skeleton size='var(--od-space-9)' /></ActionsContainer>
            </DropdownOptionWrapper>
              ))
            )
          : (
          <>
            {currentDropdownOptions.length > 0 && (
              <>
                {currentDropdownOptions.map(dropdownOption => (
                  <DropdownOptionWrapper
                    key={dropdownOption.id}
                    data-active={selectedZoneDropdown?.id === dropdownOption.id ? '' : undefined}
                    onClick={e => handleClickZoneDropdown(e, dropdownOption)}
                  >
                    <DropdownOptionName>
                      <CheckboxWrapper className='zone-checkbox'>
                        <Checkbox
                          label={dropdownOption?.name}
                          checked={!!selectedZoneList.find(_zone => _zone?.id === dropdownOption.id)}
                          onCheckedChange={() => handleCheckboxZoneClick(dropdownOption)}
                        />
                      </CheckboxWrapper>
                      <span>{dropdownOption?.name}</span>
                    </DropdownOptionName>
                    <CountryName>
                      <CountrySelector
                        defaultValue={parseInt(dropdownOption?.city?.country_id)}
                        countries={countriesState?.countries}
                      />
                    </CountryName>
                    <CityName>
                      <CitySelector
                        isDefault
                        defaultValue={parseInt(dropdownOption?.city_id)}
                        cities={cities}
                      />
                    </CityName>
                    <ActionsContainer>
                      <EnableWrapper className='zone-enabled' data-odc-no-open='' onClick={e => e.stopPropagation()}>
                        <span>{t('ENABLE', 'Enable')}</span>
                        <Switch
                          defaultChecked={dropdownOption?.enabled}
                          onChange={enabled => handleUpdateDropdown(dropdownOption.id, { enabled })}
                        />
                      </EnableWrapper>
                      <ActionSelectorWrapper className='zone-actions' data-odc-no-open='' onClick={e => e.stopPropagation()}>
                        <Menu
                          icon={Ellipsis}
                          label={`${t('ACTIONS', 'Actions')}: ${dropdownOption?.name ?? ''}`}
                          items={[
                            { key: 'edit', label: t('EDIT', 'Edit'), onSelect: () => handleOpenZoneDropdownDetails(dropdownOption) },
                            { key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: () => onDeleteZone(dropdownOption.id) }
                          ]}
                        />
                      </ActionSelectorWrapper>
                    </ActionsContainer>
                  </DropdownOptionWrapper>
                ))}
              </>
            )}
          </>
            )}

        {!dropdownOptionsState.loading && (
          <PagesBottomContainer>
            <Button
              variant='link'
              onClick={() => handleOpenZoneDropdownDetails(null)}
            >
              {t('ADD_NEW_ZONE_DROPDOWN ', 'Add new zone dropdown')}
            </Button>
            {currentDropdownOptions?.length > 0 && (
              <Pagination
                page={currentPage}
                pageSize={dropdownOptionsPerPage}
                total={totalOptions}
                pageSizeOptions={PAGE_SIZES}
                onPageChange={handleChangePage}
                onPageSizeChange={(size) => handleChangePageSize(size)}
                showPageInput
                label={t('PAGINATION', 'Pagination')}
                previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
                nextLabel={t('NEXT_PAGE', 'Next page')}
                pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
                pageLabel={t('PAGE', 'Page')}
                rangeLabel={(from, to, total, figureOf) => fill(t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_'), { from: figureOf(from), to: figureOf(to), total: figureOf(total) })}
                pageStatusLabel={(current, pages) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(pages))}
              />
            )}
          </PagesBottomContainer>
        )}
      </DropdownOptionsContainer>

      {openZoneDropdown && (
        <ZoneSheet
          open={openZoneDropdown}
          title={selectedZoneDropdown?.name ?? t('ADD_NEW_ZONE_DROPDOWN ', 'Add new zone dropdown')}
          closeLabel={t('CLOSE', 'Close')}
          onOpenChange={() => handleCloseZoneDetail()}
        >
          <ZoneDropdownDetails
            hideHeader
            zoneDropdown={selectedZoneDropdown}
            cities={cities}
            changesState={changesState}
            countries={countriesState?.countries}
            handleChangesState={handleChangesState}
            handleSaveZone={handleSaveZone}
            handleAddZone={handleAddZone}
          />
        </ZoneSheet>
      )}

      <ConfirmDialog
        open={confirm.open}
        title={t('WEB_APPNAME', 'Ordering')}
        confirmLabel={t('DELETE', 'Delete')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={confirm.handleOnAccept}
        onCancel={() => setConfirm({ ...confirm, open: false })}
      >
        {confirm.content}
      </ConfirmDialog>
    </>
  )
}
