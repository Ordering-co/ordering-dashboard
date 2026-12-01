import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback]
}))

import { EnterprisePromotionPaymethods } from '../index'

const PAYMETHODS = [
  { id: 10, name: 'Cash', gateway: 'cash' },
  { id: 11, name: 'Card', gateway: 'stripe' }
]

const setup = ({ promotion = {}, changes = {} } = {}) => {
  const handleChangeItem = vi.fn()
  const onClickDone = vi.fn()
  render(
    <EnterprisePromotionPaymethods
      paymethodsState={{ paymethods: PAYMETHODS }}
      promotionState={{ promotion }}
      formState={{ changes }}
      handleChangeItem={handleChangeItem}
      onClickDone={onClickDone}
    />
  )
  return { handleChangeItem, onClickDone }
}

describe('EnterprisePromotionPaymethods', () => {
  it('lists the payment methods and ticks the ones the promotion has', () => {
    setup({ promotion: { paymethods: [{ id: 11 }] } })
    expect(screen.getByRole('checkbox', { name: 'Cash' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('checkbox', { name: 'Card' })).toHaveAttribute('aria-checked', 'true')
  })

  it('stages the ids: the stored ones plus the one ticked, or without the one cleared', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = setup({ promotion: { paymethods: [{ id: 11 }] } })
    await user.click(screen.getByRole('checkbox', { name: 'Cash' }))
    expect(handleChangeItem).toHaveBeenLastCalledWith({ paymethods: [11, 10] })
    await user.click(screen.getByRole('checkbox', { name: 'Card' }))
    expect(handleChangeItem).toHaveBeenLastCalledWith({ paymethods: [] })
  })

  it('a staged list wins over the stored one, and Done calls onClickDone', async () => {
    const user = userEvent.setup()
    const { onClickDone } = setup({ promotion: { paymethods: [{ id: 11 }] }, changes: { paymethods: [10] } })
    expect(screen.getByRole('checkbox', { name: 'Cash' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('checkbox', { name: 'Card' })).toHaveAttribute('aria-checked', 'false')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClickDone).toHaveBeenCalledTimes(1)
  })
})
