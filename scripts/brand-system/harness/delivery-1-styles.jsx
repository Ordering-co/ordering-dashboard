import React, { useState } from 'react'

import { DriverGroupSetting } from '../../../src/@/components-dashboard/src/ui/src/components/Delivery/DriverGroupSetting'
import { DriversAdvancedLogs } from '../../../src/@/components-dashboard/src/ui/src/components/Delivery/DriversAdvancedLogs'
import '../../../src/brand/candidates.css'

const mode = new URLSearchParams(window.location.search).get('mode') || 'light'
const group = { id: 1, name: 'Weekend delivery group' }
const pagination = { currentPage: 1, totalPages: 1 }
const logs = [{
  id: 1,
  event: 'driver_update',
  data: ['Availability changed from offline to online after the driver finished the last order'],
  created_at: '2026-09-15 15:30:42'
}]

export const Delivery1StylesFixture = () => {
  const [includedGroupIds, setIncludedGroupIds] = useState([group.id])
  const toggleGroup = id => setIncludedGroupIds(ids => ids.includes(id) ? [] : [id])

  return (
    <main
      data-testid='delivery-1-styles'
      data-ordering-brand
      data-od-theme={mode}
      style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 24, maxWidth: 760, padding: 24 }}
    >
      <section data-testid='groups-family' aria-label='Driver groups'>
        <DriverGroupSetting driversGroupsState={{ loaded: true, groups: [group] }} includedGroupIds={includedGroupIds} handleCheckboxClick={toggleGroup} />
      </section>
      <section data-testid='logs-family' aria-label='Advanced logs'>
        <DriversAdvancedLogs logsList={{ logs }} paginationProps={pagination} />
        <DriversAdvancedLogs logsList={{ logs: [] }} paginationProps={pagination} />
      </section>
    </main>
  )
}
