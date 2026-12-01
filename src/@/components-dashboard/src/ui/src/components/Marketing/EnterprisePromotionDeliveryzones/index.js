import React from 'react'
import { useLanguage, DeliveryzoneList as DeliveryzoneListController } from '../../../../../index'
import { Button, Checkbox, Pagination, Skeleton } from '../../Shared/Product'
import '../EnterprisePromotionEditCondition/condition-editor.css'

// redesign (promotions-enterprise): the delivery zones of a promotion with the Product checkbox, skeleton and pagination.
const SKELETON_ROWS = 10
const PAGE_SIZES = [10, 25, 50] // the sizes the legacy foot offered

const EnterprisePromotionDeliveryzonesUI = (props) => {
  const {
    deliveryzoneList,
    formState,
    promotionState,
    paginationProps,
    getDeliveryzones,
    setPaginationProps,
    handleChangeItem,
    onClickDone
  } = props

  const [, t] = useLanguage()

  const handleChangePage = (page) => {
    getDeliveryzones(page, paginationProps?.pageSize)
  }
  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(paginationProps.from / pageSize)
    setPaginationProps({ ...paginationProps, pageSize })
    getDeliveryzones(expectedPage, pageSize)
  }

  const handleChangeDeliveryzone = (checked, zoneId) => {
    let deliveryZones = []
    if (formState.changes?.delivery_zones) {
      deliveryZones = [...formState.changes?.delivery_zones]
    } else {
      if (Array.isArray(promotionState.promotion?.delivery_zones)) {
        deliveryZones = promotionState.promotion?.delivery_zones?.reduce((ids, zone) => [...ids, zone.id], [])
      }
    }
    if (checked) {
      deliveryZones.push(zoneId)
    } else {
      deliveryZones = deliveryZones.filter(value => value !== zoneId)
    }
    handleChangeItem({ delivery_zones: deliveryZones })
  }

  const isDefaultChecked = (zoneId) => {
    if (Array.isArray(promotionState.promotion?.delivery_zones)) {
      const found = promotionState.promotion?.delivery_zones.find(zone => zone.id === zoneId)
      if (found) return true
      else return false
    } else return false
  }

  const isChangesChecked = (zoneId) => {
    const found = formState.changes?.delivery_zones.find(value => value === zoneId)
    if (found) return true
    else return false
  }

  const loading = deliveryzoneList.loading
  const shownCount = deliveryzoneList.zones.length
  const currentPage = Math.max(1, Number(paginationProps?.currentPage) || 1)
  const lastPage = Number(paginationProps?.totalPages) || 1
  const pageSize = Number(paginationProps?.pageSize) || PAGE_SIZES[0]
  const firstShown = paginationProps?.from ?? ((currentPage - 1) * pageSize + 1)
  const lastShown = paginationProps?.to ?? (firstShown + shownCount - 1)

  return (
    <div className='odc-pcond'>
      {loading && <span role='status' className='odc-sr-only'>{t('LOADING', 'Loading')}</span>}
      <table className='odc-pcond-table' aria-busy={loading || undefined}>
        <thead>
          <tr>
            <th scope='col'>{t('NAME', 'Name')}</th>
            <th scope='col'>{t('MIN', 'Min')}</th>
            <th scope='col'>{t('PRICE', 'Price')}</th>
          </tr>
        </thead>
        <tbody>
          {loading
            ? [...Array(SKELETON_ROWS).keys()].map(i => (
              <tr key={i}>
                <td>
                  <span className='odc-pcond-skeleton-name'>
                    <Skeleton shape='box' size='var(--od-x-checkbox-box)' block='var(--od-x-checkbox-box)' />
                    <Skeleton size='70%' />
                  </span>
                </td>
                <td><Skeleton size='50%' /></td>
                <td><Skeleton size='50%' /></td>
              </tr>
              ))
            : deliveryzoneList.zones.map(zone => (
              <tr key={zone.id}>
                <td>
                  <Checkbox
                    checked={
                      formState.changes?.delivery_zones
                        ? isChangesChecked(zone.id)
                        : isDefaultChecked(zone.id)
                    }
                    onCheckedChange={(checked) => handleChangeDeliveryzone(checked, zone.id)}
                  >
                    {zone?.name}
                  </Checkbox>
                </td>
                <td className='odc-figure'>{zone?.minimum}</td>
                <td className='odc-figure'>{zone?.price}</td>
              </tr>
            ))}
        </tbody>
      </table>
      {shownCount > 0 && (
        <div className='odc-pcond-foot'>
          <Pagination
            page={currentPage}
            pageSize={pageSize}
            total={paginationProps?.totalItems}
            pageCount={lastPage}
            itemCount={shownCount}
            showPageInput
            pageSizeOptions={PAGE_SIZES}
            onPageChange={handleChangePage}
            onPageSizeChange={(size) => handleChangePageSize(size)}
            busy={loading}
            label={t('PAGINATION', 'Pagination')}
            previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
            nextLabel={t('NEXT_PAGE', 'Next page')}
            pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
            pageLabel={t('PAGE', 'Page')}
            pageOfLabel={pages => t('PAGE_OF_TOTAL', 'of _total_').replace('_total_', String(pages))}
            rangeLabel={(_from, _to, count) => (count == null
              ? t('SHOWING_RANGE_WITHOUT_TOTAL', 'Showing _from_–_to_')
              : t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_'))
              .replace('_from_', firstShown)
              .replace('_to_', lastShown)
              .replace('_total_', count)}
            pageStatusLabel={(current) => t('PAGE_STATUS', 'Page _page_ of _total_')
              .replace('_page_', String(current))
              .replace('_total_', String(lastPage))}
          />
        </div>
      )}
      <div className='odc-pcond-actions'>
        <Button variant='primary' onClick={() => onClickDone()}>
          {t('DONE', 'Done')}
        </Button>
      </div>
    </div>
  )
}

export const EnterprisePromotionDeliveryzones = (props) => {
  const deliveryzonesProps = {
    ...props,
    UIComponent: EnterprisePromotionDeliveryzonesUI
  }
  return <DeliveryzoneListController {...deliveryzonesProps} />
}
