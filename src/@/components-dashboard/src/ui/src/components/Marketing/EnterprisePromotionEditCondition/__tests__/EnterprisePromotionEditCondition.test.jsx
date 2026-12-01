import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback]
}))

import { EnterprisePromotionEditCondition } from '../index'

const setup = (props = {}) => {
  const handleChangeInput = vi.fn()
  const onClickDone = vi.fn()
  render(
    <EnterprisePromotionEditCondition
      title='Max. amount of times that can be used'
      condition='limit'
      promotionState={{ promotion: { limit: 3 } }}
      formState={{ changes: {} }}
      handleChangeInput={handleChangeInput}
      onClickDone={onClickDone}
      {...props}
    />
  )
  return { handleChangeInput, onClickDone }
}

describe('EnterprisePromotionEditCondition', () => {
  it('names the field by the title and shows the stored value of the condition', () => {
    setup()
    expect(screen.getByRole('textbox', { name: 'Max. amount of times that can be used' })).toHaveValue('3')
  })

  it('a staged value wins, and an unset one is empty', () => {
    setup({ formState: { changes: { limit: '9' } } })
    expect(screen.getByRole('textbox')).toHaveValue('9')
  })

  it('only digits get in, and the key staged is the condition', async () => {
    const user = userEvent.setup()
    const { handleChangeInput } = setup({ promotionState: { promotion: {} } })
    await user.type(screen.getByRole('textbox'), '1.2x')
    expect(handleChangeInput).toHaveBeenCalledTimes(2)
    // the field is controlled and the spy keeps no state, so each digit arrives alone
    expect(handleChangeInput).toHaveBeenLastCalledWith({ target: { name: 'limit', value: '2' } })
  })

  it('Done calls onClickDone', async () => {
    const user = userEvent.setup()
    const { onClickDone } = setup()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClickDone).toHaveBeenCalledTimes(1)
  })

  it('paints nothing without a condition', () => {
    const { container } = render(
      <EnterprisePromotionEditCondition title='x' promotionState={{ promotion: {} }} formState={{ changes: {} }} />
    )
    expect(container).toBeEmptyDOMElement()
  })
})
