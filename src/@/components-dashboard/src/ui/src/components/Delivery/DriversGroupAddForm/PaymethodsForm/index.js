import React, { useMemo, useState } from 'react'
import { useLanguage } from '../../../../../../index'
import { DriversGroupPickList, DriversGroupPickRow } from '../../DriversGroupPickList'

export const PaymethodsForm = (props) => {
  const {
    paymethods,
    pickLists,
    actionState,
    selectedPaymethodIds,
    handleSelectPaymethod,
    handleSelectAllPaymethod
  } = props
  const [, t] = useLanguage()
  const [searchValue, setSearchValue] = useState('')
  const loading = Boolean(pickLists?.paymethods?.loading)
  const error = pickLists?.paymethods?.error
  const failed = Array.isArray(error) ? error.length > 0 : Boolean(error)

  // derived from `paymethods` and the search, so payment methods that arrive after the first paint show too
  const filteredPaymethods = useMemo(() => {
    const list = paymethods ?? []
    if (!searchValue) return list
    const needle = searchValue.toLowerCase()
    return list.filter(paymethod => paymethod?.name?.toLowerCase().includes(needle))
  }, [paymethods, searchValue])

  return (
    <div>
      <h2>{t('PAYMENT_METHODS', 'Payment methods')}</h2>
      <DriversGroupPickList
        legend={<span className='odc-sr-only'>{t('PAYMENT_METHODS', 'Payment methods')}</span>}
        search={searchValue}
        onSearch={setSearchValue}
        searchLabel={t('DRIVERS_GROUPS_SEARCH_PAYMETHODS', 'Search payment methods')}
        clearLabel={t('CLEAR_SEARCH', 'Clear search')}
        placeholder={t('SEARCH', 'Search')}
        onSelectAll={() => handleSelectAllPaymethod(true)}
        onSelectNone={() => handleSelectAllPaymethod(false)}
        selectAllLabel={t('SELECT_ALL', 'Select all')}
        selectNoneLabel={t('SELECT_NONE', 'Select none')}
        actionsDisabled={loading || failed || Boolean(actionState?.loading)}
        loading={loading}
        loadingLabel={t('LOADING', 'Loading')}
        error={failed}
        errorTitle={t('DRIVERS_GROUPS_PAYMETHODS_LOAD_ERROR', "We couldn't load the payment methods.")}
        empty={filteredPaymethods.length === 0}
        emptyTitle={t('DRIVERS_GROUPS_NO_PAYMETHODS', 'No payment methods enabled')}
        noMatchTitle={t('DRIVERS_GROUPS_LIST_NO_MATCH', 'Nothing matches your search')}
      >
        {filteredPaymethods.map(paymethod => (
          <DriversGroupPickRow
            key={paymethod.id}
            title={t(paymethod?.gateway?.toUpperCase(), paymethod?.name)}
            checked={selectedPaymethodIds.includes(paymethod.id)}
            disabled={Boolean(actionState?.loading)}
            onCheckedChange={next => handleSelectPaymethod(paymethod.id, next)}
          />
        ))}
      </DriversGroupPickList>
    </div>
  )
}
