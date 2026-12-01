import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback],
  useConfig: () => [{ configs: { order_types_allowed: { value: '1|2|4' } } }]
}))

import { EnterprisePromotionOrderTypes } from '../index'

const setup = ({ promotion = {}, changes = {} } = {}) => {
  const handleChangeItem = vi.fn()
  const onClickDone = vi.fn()
  render(
    <EnterprisePromotionOrderTypes
      promotionState={{ promotion }}
      formState={{ changes }}
      handleChangeItem={handleChangeItem}
      onClickDone={onClickDone}
    />
  )
  return { handleChangeItem, onClickDone }
}

describe('EnterprisePromotionOrderTypes', () => {
  it('lists only the order types the project allows and ticks the ones the promotion has', () => {
    setup({ promotion: { order_types_allowed: [2] } })
    expect(screen.getAllByRole('checkbox').map(box => box.getAttribute('aria-label') ?? box.textContent)).toEqual(['Delivery', 'Pickup', 'Curbside'])
    expect(screen.getByRole('checkbox', { name: 'Pickup' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('checkbox', { name: 'Delivery' })).toHaveAttribute('aria-checked', 'false')
  })

  it('stages the whole list: the stored types plus the one ticked, or without the one cleared', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = setup({ promotion: { order_types_allowed: [2] } })
    await user.click(screen.getByRole('checkbox', { name: 'Curbside' }))
    expect(handleChangeItem).toHaveBeenLastCalledWith({ order_types_allowed: [2, 4] })
    await user.click(screen.getByRole('checkbox', { name: 'Pickup' }))
    expect(handleChangeItem).toHaveBeenLastCalledWith({ order_types_allowed: [] })
  })

  it('a staged list wins over the stored one, and Done calls onClickDone', async () => {
    const user = userEvent.setup()
    const { onClickDone } = setup({ promotion: { order_types_allowed: [2] }, changes: { order_types_allowed: [1] } })
    expect(screen.getByRole('checkbox', { name: 'Delivery' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('checkbox', { name: 'Pickup' })).toHaveAttribute('aria-checked', 'false')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClickDone).toHaveBeenCalledTimes(1)
  })
})
