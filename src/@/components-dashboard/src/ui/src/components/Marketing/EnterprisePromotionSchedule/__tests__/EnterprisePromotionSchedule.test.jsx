import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback]
}))

// The editor needs the config and utils contexts of a whole session; what matters here is what Schedule hands it and what it does with its answer.
const seen = vi.hoisted(() => ({ props: null }))
vi.mock('../../../Shared/Product', async (importOriginal) => ({
  ...(await importOriginal()),
  ScheduleEditor: (props) => {
    seen.props = props
    return <button type='button' onClick={() => props.handleChangeScheduleState([{ day: 1 }])}>Edit week</button>
  }
}))

import { EnterprisePromotionSchedule } from '../index'

describe('EnterprisePromotionSchedule', () => {
  it('hands the stored week to the Product editor, with its labels, and stages what it answers as `schedule`', async () => {
    const user = userEvent.setup()
    const handleChangeItem = vi.fn()
    const onClickDone = vi.fn()
    const week = [{ lapses: [] }]
    render(
      <EnterprisePromotionSchedule
        promotionState={{ promotion: { schedule: week } }}
        handleChangeItem={handleChangeItem}
        onClickDone={onClickDone}
      />
    )
    expect(seen.props.scheduleList).toBe(week)
    expect(seen.props.labels.days).toHaveLength(7)
    await user.click(screen.getByRole('button', { name: 'Edit week' }))
    expect(handleChangeItem).toHaveBeenCalledWith({ schedule: [{ day: 1 }] })
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClickDone).toHaveBeenCalledTimes(1)
  })
})
