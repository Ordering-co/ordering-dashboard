import React, { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { useApi } from '../../contexts/ApiContext'
import { useSession } from '../../contexts/SessionContext'
import { useToast, ToastType } from '../../contexts/ToastContext'
import { useLanguage } from '../../contexts/LanguageContext'

export const DriversGroupsList = (props) => {
  props = { ...defaultProps, ...props }
  const {
    UIComponent,
    isDriversMangersRequired,
    isHeaderComponent,
    paginationSettings,
    propsToFetch,
    business
  } = props

  const [ordering] = useApi()
  const [{ user, token }] = useSession()
  const [, { showToast }] = useToast()
  const [, t] = useLanguage()

  const [driversGroupsState, setDriversGroupsState] = useState({ groups: [], loading: false, error: null })
  const [driversManagersList, setDriversManagersList] = useState({ managers: [], loading: false, error: null })
  const [businessesList, setBusinessesList] = useState({ businesses: [], loading: !isHeaderComponent, error: null })
  const [businessesSearchValue, setBusinessesSearchValue] = useState('')
  const businessesRequest = useRef(0)
  const BUSINESSES_PAGE_SIZE = 10
  const [businessesPaginationProps, setBusinessesPaginationProps] = useState({
    currentPage: 1,
    pageSize: BUSINESSES_PAGE_SIZE,
    totalPages: null,
    totalItems: null
  })
  const [paymethodsList, setPaymethodsList] = useState({ paymethods: [], loading: !isHeaderComponent, error: null })
  const [driversList, setDriversList] = useState({ drivers: [], loading: false, error: null })
  const [driversCompanyList, setDriversCompanyList] = useState({ companies: [], loading: false, error: null })
  const [searchValue, setSearchValue] = useState('')
  const [startSeveralDeleteStart, setStartSeveralDeleteStart] = useState(false)
  const [actionState, setActionState] = useState({ loading: false, error: null })
  const [selectedGroupList, setSelectedGroupList] = useState([])
  const [actionDisabled, setActionDisabled] = useState(true)
  const [paginationProps, setPaginationProps] = useState({
    currentPage: (paginationSettings?.controlType === 'pages' && paginationSettings?.initialPage && paginationSettings?.initialPage >= 1) ? paginationSettings?.initialPage : 1,
    pageSize: paginationSettings?.pageSize ?? 10,
    totalItems: null,
    totalPages: null
  })

  /**
 * Method to get the driver groups from API
 */
  const getHeaderDriversGroups = async (page, pageSize) => {
    try {
      if (business?.drivergroups) {
        setDriversGroupsState({ ...driversGroupsState, groups: business?.drivergroups })
        return
      }
      setDriversGroupsState({ ...driversGroupsState, loading: true })
      const requestOptions = {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      let where = []
      const conditions = []
      if (searchValue) {
        const searchConditions = []
        searchConditions.push(
          {
            attribute: 'name',
            value: {
              condition: 'ilike',
              value: encodeURIComponent(`%${searchValue}%`)
            }
          }
        )
        searchConditions.push(
          {
            attribute: 'lastname',
            value: {
              condition: 'ilike',
              value: encodeURI(`%${searchValue}%`)
            }
          }
        )
        conditions.push({
          conector: 'OR',
          conditions: searchConditions
        })
      }

      if (conditions.length) {
        where = {
          conditions,
          conector: 'AND'
        }
      }
      const response = await fetch(`${ordering.root}/drivergroups?page=${page}&page_size=${pageSize}&params=${propsToFetch}&where=${JSON.stringify(where)}`, requestOptions)
      const content = await response.json()
      const { result, pagination, error } = content

      if (!error) {
        setDriversGroupsState({
          ...driversGroupsState,
          groups: result,
          loading: false,
          error: null // redesign DG-B1 (M-DG10): a good answer clears an earlier load error (Retry)
        })
      } else {
        driversGroupsState.groups = result
        setDriversGroupsState({
          ...driversGroupsState,
          loading: false
        })
      }
      let nextPageItems = 0
      if (pagination.current_page !== pagination.total_pages) {
        const remainingItems = pagination.total - pagination.page_size * pagination.current_page
        nextPageItems = remainingItems < pagination.page_size ? remainingItems : pagination.page_size
      }
      setPaginationProps({
        ...paginationProps,
        currentPage: pagination.current_page,
        pageSize: pagination.page_size === 0 ? paginationProps.pageSize : pagination.page_size,
        totalPages: pagination.total_pages,
        totalItems: pagination.total,
        from: pagination.from,
        to: pagination.to,
        nextPageItems
      })
    } catch (err) {
      setDriversGroupsState({ ...driversGroupsState, loading: false, error: [err.message] })
    }
  }

  /**
   * Method to get the drivers groups from API
   */
  const getDriversGroups = async (page, pageSize) => {
    try {
      if (business?.drivergroups) {
        setDriversGroupsState({ ...driversGroupsState, groups: business?.drivergroups })
        return
      }
      setDriversGroupsState({ ...driversGroupsState, loading: true })
      const requestOptions = {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const response = await fetch(`${ordering.root}/drivergroups?page=${page}&page_size=${pageSize}`, requestOptions)
      const { result, error, pagination } = await response.json()
      if (!error) {
        setDriversGroupsState({ ...driversGroupsState, groups: result, loading: false, error: null }) // redesign DG-B1 (M-DG10)
        if (user?.level === 5) {
          const found = result.find(group => group?.administrator_id === user?.id)
          if (found) setActionDisabled(false)
          else setActionDisabled(true)
        } else {
          setActionDisabled(false)
        }
      }
      let nextPageItems = 0
      if (pagination.current_page !== pagination.total_pages) {
        const remainingItems = pagination.total - pagination.page_size * pagination.current_page
        nextPageItems = remainingItems < pagination.page_size ? remainingItems : pagination.page_size
      }
      setPaginationProps({
        ...paginationProps,
        currentPage: pagination.current_page,
        pageSize: pagination.page_size === 0 ? paginationProps.pageSize : pagination.page_size,
        totalPages: pagination.total_pages,
        totalItems: pagination.total,
        from: pagination.from,
        to: pagination.to,
        nextPageItems
      })
    } catch (err) {
      setDriversGroupsState({ ...driversGroupsState, loading: false, error: [err.message] })
    }
  }

  /**
   * Method to  get the driver managers from API
   */
  const getDriverManagers = async () => {
    try {
      // redesign (AD-6): loading while the request runs, and never left loading when the API refuses
      setDriversManagersList({ ...driversManagersList, loading: true, error: null })
      const { content: { error, result } } = await ordering
        .setAccessToken(token)
        .users()
        .where([{ attribute: 'level', value: 5 }])
        .select(['name', 'email', 'photo']).get()
      if (!error) {
        setDriversManagersList({ ...driversManagersList, loading: false, error: null, managers: result })
      } else {
        setDriversManagersList({ ...driversManagersList, loading: false, error: result })
      }
    } catch (err) {
      setDriversManagersList({ ...driversManagersList, loading: false, error: [err.message] })
    }
  }

  /**
   * Method to get businesses from API with pagination and search
   */
  const getBusinesses = async (page, pageSize, search) => {
    const requestId = ++businessesRequest.current
    const safePage = Number(page) >= 1 ? Number(page) : 1
    const safePageSize = Number(pageSize) >= 1 ? Number(pageSize) : BUSINESSES_PAGE_SIZE

    try {
      setBusinessesList(current => ({ ...current, loading: true, error: null }))

      const conditions = []
      if (search && String(search).trim()) {
        conditions.push({
          attribute: 'name',
          value: {
            condition: 'ilike',
            value: encodeURI(`%${String(search).trim()}%`)
          }
        })
      }

      let content = null

      if (user?.level === 0) {
        const requestOptions = {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          }
        }
        const where = conditions.length
          ? JSON.stringify({ conditions, conector: 'AND' })
          : ''
        const whereParam = where ? `&where=${where}` : ''
        const response = await fetch(
          `${ordering.root}/backoffice/businesses?params=id,name,logo&page=${safePage}&page_size=${safePageSize}${whereParam}`,
          requestOptions
        )
        if (response.ok === false) throw new Error('Could not load stores')
        content = await response.json()
      } else {
        let fetchEndpoint = ordering
          .setAccessToken(token)
          .businesses()
          .select(['name', 'logo'])
          .asDashboard()

        if (conditions.length) {
          fetchEndpoint = fetchEndpoint.where({ conditions, conector: 'AND' })
        }

        const options = {
          query: { page: safePage, page_size: safePageSize }
        }

        const response = await fetchEndpoint.get(options)
        content = response.content
      }

      if (requestId !== businessesRequest.current) return
      if (content?.error || !Array.isArray(content?.result)) {
        throw new Error('Could not load stores')
      }

      const result = content.result
      const totalItems = content.pagination?.total ?? (content.pagination?.total_pages == null ? result.length : null)
      const totalPages = content.pagination?.total_pages ?? Math.max(1, Math.ceil(totalItems / safePageSize))

      setBusinessesList({ loading: false, error: null, businesses: result })
      setBusinessesPaginationProps({
        currentPage: content?.pagination?.current_page ?? safePage,
        pageSize: safePageSize,
        totalPages,
        totalItems
      })
    } catch (err) {
      if (requestId !== businessesRequest.current) return
      setBusinessesList({ loading: false, error: true, businesses: [] })
      setBusinessesPaginationProps({
        currentPage: safePage,
        pageSize: safePageSize,
        totalPages: null,
        totalItems: null
      })
    }
  }

  const searchBusinesses = (searchVal) => {
    const normalized = searchVal == null ? '' : String(searchVal).trim()
    setBusinessesSearchValue(normalized)
    setBusinessesPaginationProps((prev) => ({ ...prev, currentPage: 1 }))
    getBusinesses(1, BUSINESSES_PAGE_SIZE, normalized)
  }

  const handleChangeBusinessPage = (page) => {
    const safePage = Number(page) >= 1 ? Number(page) : 1
    getBusinesses(safePage, businessesPaginationProps.pageSize, businessesSearchValue)
  }

  const handleChangeBusinessPageSize = (pageSize) => {
    const safePageSize = Number(pageSize) >= 1 ? Number(pageSize) : BUSINESSES_PAGE_SIZE
    getBusinesses(1, safePageSize, businessesSearchValue)
  }

  /**
   * Method to get drivers from API
   */
  const getDrivers = async () => {
    try {
      // redesign (AD-6): loading while the request runs, and never left loading when the API refuses
      setDriversList({ ...driversList, loading: true, error: null })
      const { content: { error, result } } = await ordering
        .setAccessToken(token)
        .users()
        .where([{ attribute: 'level', value: 4 }])
        .select(['name', 'lastname', 'email', 'photo']).get()
      if (!error) {
        setDriversList({ ...driversList, loading: false, error: null, drivers: result })
      } else {
        setDriversList({ ...driversList, loading: false, error: result })
      }
    } catch (err) {
      setDriversList({ ...driversList, loading: false, error: [err.message] })
    }
  }

  /**
   * Method to get the paymethods from API
   */
  const getPaymethods = async () => {
    try {
      setPaymethodsList(current => ({ ...current, loading: true, error: null }))
      const requestOptions = {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const response = await fetch(`${ordering.root}/paymethods?params=name,gateway&where={%22enabled%22:true}`, requestOptions)
      const content = await response.json()
      if (response.ok !== false && !content?.error && Array.isArray(content?.result)) {
        setPaymethodsList({ paymethods: content.result, loading: false, error: null })
      } else {
        const error = content?.result
        setPaymethodsList({ paymethods: [], loading: false, error: Array.isArray(error) && error.length ? error : true })
      }
    } catch (err) {
      setPaymethodsList({ paymethods: [], loading: false, error: [err.message] })
    }
  }

  /**
   * Method to get the drivers companies from API
   */
  const getDriversCompanies = async () => {
    try {
      setDriversCompanyList({ ...driversCompanyList, loading: true })
      const requestOptions = {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const response = await fetch(`${ordering.root}/driver_companies?params=name`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        setDriversCompanyList({ ...driversCompanyList, companies: content.result, loading: false, error: null })
      } else {
        setDriversCompanyList({ ...driversCompanyList, loading: false, error: content.result }) // redesign (AD-6)
      }
    } catch (err) {
      setDriversCompanyList({ ...driversCompanyList, loading: false, error: [err.message] })
    }
  }

  /**
   * Method to update selected drivers group from API
   * @param {Number} driverGroupId
   * @param {Object} changes
   * @returns {Promise<{ ok: boolean, error?: Array }>} redesign DG-B1 (M-DG10)
   */
  const handleUpdateDriversGroup = async (driverGroupId, changes) => {
    try {
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setActionState({ ...actionState, loading: true, error: null })
      const requestOptions = {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(changes)
      }
      const response = await fetch(`${ordering.root}/drivergroups/${driverGroupId}`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        setActionState({ error: null, loading: false })
        const groups = driversGroupsState.groups.filter(group => {
          if (group.id === driverGroupId) {
            Object.assign(group, content.result)
          }
          return true
        })
        setDriversGroupsState({ ...driversGroupsState, groups })
        showToast(ToastType.Success, t('CHANGES_SAVED', 'Changes saved'))
        return { ok: true } // redesign DG-B1 (M-DG10)
      } else {
        setActionState({ ...actionState, loading: false, error: content.result })
        return { ok: false, error: content.result } // redesign DG-B1 (M-DG10)
      }
    } catch (err) {
      setActionState({ loading: false, error: [err.message] })
      return { ok: false, error: [err.message] } // redesign DG-B1 (M-DG10)
    }
  }

  /**
   * Method to delete the drivers group from API
   * @param {Number} driversGroupId
   * @returns {Promise<{ ok: boolean, error?: Array }>} redesign DG-B1 (M-DG10)
   */
  const handleDeleteDriversGroup = async (driversGroupId) => {
    try {
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setActionState({ ...actionState, loading: true, error: null })
      const requestOptions = {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const response = await fetch(`${ordering.root}/drivergroups/${driversGroupId}`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        setActionState({ ...actionState, loading: false })
        const groups = driversGroupsState.groups.filter(group => group.id !== driversGroupId)
        setDriversGroupsState({ ...driversGroupsState, groups })
        showToast(ToastType.Success, t('DRIVER_GROUP_DELETED', 'Driver group deleted'))
        if (startSeveralDeleteStart) {
          const groupList = [...selectedGroupList]
          groupList.shift()
          if (groupList.length === 0) {
            setStartSeveralDeleteStart(false)
            reloadDriversGroups() // the local filter leaves the total and the pages stale
          }
          setSelectedGroupList(groupList)
        }
        return { ok: true } // redesign DG-B1 (M-DG10)
      } else {
        setActionState({ ...actionState, loading: false, error: content.result })
        setStartSeveralDeleteStart(false)
        return { ok: false, error: content.result } // redesign DG-B1 (M-DG10)
      }
    } catch (err) {
      setActionState({ loading: false, error: [err.message] })
      return { ok: false, error: [err.message] } // redesign DG-B1 (M-DG10)
    }
  }

  /**
   * redesign DG-B1 (M-DG10): ask again for the current page, with the same request the page change makes
   * (the search request when there is a search value), for the "Retry" of the empty/error state.
   */
  const reloadDriversGroups = () => {
    return searchValue
      ? getHeaderDriversGroups(paginationProps?.currentPage, paginationProps?.pageSize)
      : getDriversGroups(paginationProps?.currentPage, paginationProps?.pageSize)
  }

  const handleSelectGroup = (groupId) => {
    let ids = []
    if (selectedGroupList.includes(groupId)) {
      ids = selectedGroupList.filter(id => id !== groupId)
    } else {
      ids = [...selectedGroupList, groupId]
    }
    setSelectedGroupList(ids)
  }

  const handleAllSelectGroup = () => {
    const allIds = driversGroupsState.groups?.reduce((ids, group) => [...ids, group.id], [])
    if (selectedGroupList.length === allIds.length) {
      setSelectedGroupList([])
    } else {
      setSelectedGroupList(allIds)
    }
  }

  useEffect(() => {
    if (!startSeveralDeleteStart || selectedGroupList.length === 0) return
    handleDeleteDriversGroup(selectedGroupList[0])
  }, [selectedGroupList, startSeveralDeleteStart])

  useEffect(() => {
    getHeaderDriversGroups(paginationSettings?.initialPage, paginationProps?.pageSize)
  }, [searchValue])

  useEffect(() => {
    getHeaderDriversGroups(paginationSettings?.initialPage, paginationProps?.pageSize)
    if (isHeaderComponent) return
    if (isDriversMangersRequired) {
      getDriverManagers()
    }
    getDrivers()
    getBusinesses(1, BUSINESSES_PAGE_SIZE, '')
    getPaymethods()
    getDriversCompanies()
  }, [])

  useEffect(() => {
    if (isHeaderComponent) return
    if (driversGroupsState.loading || driversGroupsState.groups.length > 0 || paginationProps.totalPages <= 1) {
      if (searchValue) {
        getHeaderDriversGroups(paginationProps?.currentPage, paginationProps?.pageSize)
      } else {
        getDriversGroups(paginationProps?.currentPage, paginationProps?.pageSize)
      }
    }
  }, [paginationProps?.currentPage, paginationProps?.pageSize])

  return (
    <>
      {
        UIComponent && (
          <UIComponent
            {...props}
            driversGroupsState={driversGroupsState}
            setDriversGroupsState={setDriversGroupsState}
            driversManagersList={driversManagersList}
            businessesList={businessesList}
            paymethodsList={paymethodsList}
            driversList={driversList}
            driversCompanyList={driversCompanyList}
            actionState={actionState}
            handleUpdateDriversGroup={handleUpdateDriversGroup}
            handleDeleteDriversGroup={handleDeleteDriversGroup}
            reloadDriversGroups={reloadDriversGroups}
            handleDeleteSelectedGroups={() => setStartSeveralDeleteStart(true)}
            selectedGroupList={selectedGroupList}
            handleSelectGroup={handleSelectGroup}
            handleAllSelectGroup={handleAllSelectGroup}
            actionDisabled={actionDisabled}
            getHeaderDriversGroups={getHeaderDriversGroups}
            pagination={paginationProps}
            setPagination={setPaginationProps}
            onSearch={setSearchValue}
            searchValue={searchValue}
            searchBusinesses={searchBusinesses}
            handleChangeBusinessPage={handleChangeBusinessPage}
            handleChangeBusinessPageSize={handleChangeBusinessPageSize}
            businessesPaginationProps={businessesPaginationProps}
          />
        )
      }
    </>
  )
}

DriversGroupsList.propTypes = {
  /**
   * UI Component, this must be containt all graphic elements and use parent props
   */
  UIComponent: PropTypes.elementType
}

const defaultProps = {
  propsToFetch: []
}
