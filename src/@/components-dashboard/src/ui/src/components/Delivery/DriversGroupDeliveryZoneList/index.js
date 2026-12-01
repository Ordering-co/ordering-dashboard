import React, { useState } from 'react'
import { useLanguage } from '../../../../../index'
import { DriverGroupDeliveryZoneDetails } from '../DriversGroupsDeliveryZoneDetails'
import { SideBar } from '../../Shared'
import { ChevronRight } from '../../Shared/Icon'
import { Checkbox } from '../../../styles'

import {
  ZoneContainer,
  DeliveryZonesTable,
  AddDeliveryZoneButton,
  ZoneRow,
  ZoneOpenButton,
  ZoneOpenIconButton,
  CheckboxWrapper
} from './styles'
import { Skeleton } from '../../Shared/Product/Feedback'

export const DriverGroupDeliveryZoneList = (props) => {
  const {
    drivergroup,
    setIsExtendExtraOpen,
    handleSuccessUpdate,
    zoneListState,
    handleChangeZoneState,
    handleChangeAllZoneState,
    handleParentSidebarMove,
    zoneList,
    setZoneList,
    setIsOpenDetails,
    isOpenDetails
  } = props

  const [, t] = useLanguage()
  const [curZone, setCurZone] = useState(null)

  const handleCloseOption = () => {
    setIsOpenDetails(false)
    setIsExtendExtraOpen(false)
    setCurZone(null)
    handleParentSidebarMove(0)
  }

  const handleOpenZone = (zone) => {
    setCurZone(zone)
    handleParentSidebarMove(500)
    setIsExtendExtraOpen(true)
    setIsOpenDetails(true)
  }

  return (
    <>
      <ZoneContainer aria-busy={!!zoneList.loading}>
        <DeliveryZonesTable aria-label={t('DELIVERY_ZONES_TITLE', 'Delivery zones')}>
          <thead>
            <tr>
              <th scope='col'>
                <CheckboxWrapper>
                  <Checkbox
                    disabled={zoneList.loading}
                    aria-label={t('SELECT_ALL', 'Select all')}
                    checked={zoneListState?.isCheckAll}
                    onChange={e => handleChangeAllZoneState(e.target.checked)}
                  />
                </CheckboxWrapper>
              </th>
              <th scope='col'>{t('NAME', 'Name')}</th>
              <th scope='col'>{t('MINIMUM', 'Minimum')}</th>
              <th scope='col'>{t('PRICE', 'Price')}</th>
              <th scope='col'><span className='visually-hidden'>{t('ACTIONS', 'Actions')}</span></th>
            </tr>
          </thead>
          <tbody>
            {zoneList.loading
              ? Array.from({ length: 5 }, (_, index) => (
                <ZoneRow key={index} aria-hidden='true'>
                  <td><Skeleton shape='box' size='var(--od-space-4)' block='var(--od-space-4)' /></td>
                  <td><Skeleton size='80%' /></td>
                  <td><Skeleton size='60%' /></td>
                  <td><Skeleton size='60%' /></td>
                  <td><Skeleton size='var(--od-space-4)' /></td>
                </ZoneRow>
              ))
              : zoneList?.zones?.filter(zone => zone?.type !== 3)?.map(zone => (
              <ZoneRow
                key={zone?.id}
                active={zone?.id === curZone?.id}
              >
                <td>
                  <CheckboxWrapper className='zone-enabled'>
                    <Checkbox
                      aria-labelledby={`drivers-group-zone-name-${zone.id}`}
                      checked={!!zoneListState?.changes[zone.id]}
                      onChange={e => handleChangeZoneState(zone?.id, e?.target?.checked)}
                    />
                  </CheckboxWrapper>
                </td>
                <th scope='row'>
                  <ZoneOpenButton
                    type='button'
                    id={`drivers-group-zone-name-${zone.id}`}
                    onClick={() => handleOpenZone(zone)}
                  >
                    {zone?.name}
                  </ZoneOpenButton>
                </th>
                <td>{zone?.minimum}</td>
                <td>{zone?.price}</td>
                <td className='arrow'>
                  <ZoneOpenIconButton
                    type='button'
                    aria-labelledby={`drivers-group-zone-name-${zone.id}`}
                    onClick={() => handleOpenZone(zone)}
                  >
                    <ChevronRight aria-hidden='true' />
                  </ZoneOpenIconButton>
                </td>
              </ZoneRow>
              ))}
          </tbody>
        </DeliveryZonesTable>
        <AddDeliveryZoneButton
          type='button'
          onClick={() => handleOpenZone(null)}
        >
          {t('ADD_DELIVERY_ZONE', 'Add delivery zone')}
        </AddDeliveryZoneButton>
      </ZoneContainer>
      {isOpenDetails && (
        <SideBar
          isBorderShow
          open={isOpenDetails}
          onClose={() => handleCloseOption()}
        >
          <DriverGroupDeliveryZoneDetails
            zone={curZone}
            setZoneList={setZoneList}
            drivergroup={drivergroup}
            onClose={() => handleCloseOption()}
            handleSuccessUpdate={handleSuccessUpdate}
            driverGroupsZones={zoneList}
          />
        </SideBar>
      )}
    </>
  )
}
