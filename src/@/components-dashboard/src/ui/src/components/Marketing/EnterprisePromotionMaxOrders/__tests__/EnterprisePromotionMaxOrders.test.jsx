import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback]
}))

import { EnterprisePromotionMaxOrders } from '../index'

const setup = ({ promotion = {}, changes = {} } = {}) => {
  const handleChangeInput = vi.fn()
  const handleChangeItem = vi.fn()
  const onClickDone = vi.fn()
  renderWithProviders(
    <EnterprisePromotionMaxOrders
      promotionState={{ promotion }}
      formState={{ changes }}
      handleChangeInput={handleChangeInput}
      handleChangeItem={handleChangeItem}
      onClickDone={onClickDone}
    />
  )
  return { handleChangeInput, handleChangeItem, onClickDone }
}

describe('EnterprisePromotionMaxOrders', () => {
  it('shows the staged count, else the stored one', () => {
    setup({ promotion: { user_order_count: 4 }, changes: { user_order_count: '7' } })
    expect(screen.getByRole('textbox', { name: 'Max. amount of orders in platform of user' })).toHaveValue('7')
  })

  it('only digits get into the count and each key reaches handleChangeInput by name', async () => {
    const user = userEvent.setup()
    const { handleChangeInput } = setup()
    await user.type(screen.getByRole('textbox', { name: 'Max. amount of orders in platform of user' }), 'a5')
    expect(handleChangeInput).toHaveBeenCalledTimes(1)
    expect(handleChangeInput).toHaveBeenCalledWith({ target: { name: 'user_order_count', value: '5' } })
  })

  it('picking a condition stages its exact symbol, and the stored one is the chosen option', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = setup({ promotion: { user_order_count_condition: '<=' } })
    const select = screen.getByRole('combobox', { name: /Condition/ })
    expect(select).toHaveTextContent('<=')
    await user.click(select)
    await user.click(await screen.findByRole('option', { name: '<>' }))
    expect(handleChangeItem).toHaveBeenCalledWith({ user_order_count_condition: '<>' })
  })

  it('asks for a condition while there is none, and Done calls onClickDone', async () => {
    const user = userEvent.setup()
    const { onClickDone } = setup()
    expect(screen.getByRole('combobox', { name: /Condition/ })).toHaveTextContent('Select a condition')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClickDone).toHaveBeenCalledTimes(1)
  })
})
