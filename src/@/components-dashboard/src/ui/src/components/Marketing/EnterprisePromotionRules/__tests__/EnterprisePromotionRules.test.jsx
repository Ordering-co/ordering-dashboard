import React, { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback]
}))

vi.mock('../../../Shared', () => ({
  RecipientSelect: () => null
}))

vi.mock('../../EnterprisePromotionConditions', () => ({
  EnterprisePromotionConditions: () => <p data-testid='conditions'>Conditions body</p>
}))

import { EnterprisePromotionRules } from '../index'

// The parent keeps the staged changes as the controller does: handleChangeItem merges into `formState.changes`, so a controlled
// field or radio shows what was picked. `handleChangeItem` is the spy of every call, with the exact object.
const Host = ({ spies, promotion, initialChanges, isAddMode = true }) => {
  const [changes, setChanges] = useState(initialChanges)
  return (
    <EnterprisePromotionRules
      isAddMode={isAddMode}
      promotionState={{ promotion }}
      formState={{ changes, loading: false }}
      actionState={{ loading: false }}
      handleChangeInput={(event) => {
        spies.handleChangeInput(event.target.name, event.target.value)
        setChanges(current => ({ ...current, [event.target.name]: event.target.value }))
      }}
      handleChangeItem={(patch) => {
        spies.handleChangeItem(patch)
        setChanges(current => ({ ...current, ...patch }))
      }}
      handleAddPromotion={spies.handleAddPromotion}
      handleUpdateClick={spies.handleUpdateClick}
    />
  )
}

const renderRules = ({ type = 2, changes = {}, promotion = {}, isAddMode = true } = {}) => {
  const spies = {
    handleChangeItem: vi.fn(),
    handleChangeInput: vi.fn(),
    handleAddPromotion: vi.fn(),
    handleUpdateClick: vi.fn()
  }
  renderWithProviders(
    <Host
      spies={spies}
      isAddMode={isAddMode}
      promotion={{ type, condition_type: 1, ...promotion }}
      initialChanges={changes}
    />
  )
  return spies
}

const RADIOGROUP = "How it's going to be applied?"

describe('EnterprisePromotionRules how-it-is-applied pair', () => {
  it('is a radiogroup named by its title with exact checked state', () => {
    renderRules({ type: 2 })
    const group = screen.getByRole('radiogroup', { name: RADIOGROUP })
    const radios = within(group).getAllByRole('radio')
    expect(radios.map(r => r.tagName)).toEqual(['BUTTON', 'BUTTON'])
    expect(radios.map(r => r.getAttribute('type'))).toEqual(['button', 'button'])
    expect(screen.getByRole('radio', { name: 'Coupon' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'discount' })).toHaveAttribute('aria-checked', 'false')
  })

  it('flips the checked pair when the form change selects discount', () => {
    renderRules({ type: 1 })
    expect(screen.getByRole('radio', { name: 'Coupon' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('radio', { name: 'discount' })).toHaveAttribute('aria-checked', 'true')
  })

  it('Space on each radio calls handleChangeItem with the exact object', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = renderRules({ type: 2 })

    const discount = screen.getByRole('radio', { name: 'discount' })
    discount.focus()
    await user.keyboard(' ')
    expect(handleChangeItem).toHaveBeenLastCalledWith({ type: 1 })

    const coupon = screen.getByRole('radio', { name: 'Coupon' })
    coupon.focus()
    await user.keyboard(' ')
    expect(handleChangeItem).toHaveBeenLastCalledWith({ type: 2 })
  })

  it('click still calls handleChangeItem with the same objects', () => {
    const { handleChangeItem } = renderRules({ type: 2 })
    fireEvent.click(screen.getByRole('radio', { name: 'discount' }))
    expect(handleChangeItem).toHaveBeenLastCalledWith({ type: 1 })
  })

  it('the coupon code field follows the pair only while Coupon is chosen, and it drops spaces', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = renderRules({ type: 2 })
    await user.type(screen.getByRole('textbox', { name: 'Coupon code' }), 'A B')
    expect(handleChangeItem).toHaveBeenLastCalledWith({ coupon: 'AB' })

    await user.click(screen.getByRole('radio', { name: 'discount' }))
    expect(screen.queryByRole('textbox', { name: 'Coupon code' })).toBeNull()
  })
})

describe('EnterprisePromotionRules radio keyboard contract', () => {
  it('only the checked radio is a Tab stop', async () => {
    const user = userEvent.setup()
    renderRules({ type: 1 })
    expect(screen.getByRole('radio', { name: 'discount' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('radio', { name: 'Coupon' })).toHaveAttribute('tabindex', '-1')

    const stops = []
    for (let i = 0; i < 40; i++) {
      await user.tab()
      const el = document.activeElement
      if (!el || el === document.body || stops.includes(el)) break
      stops.push(el)
    }
    expect(stops.filter(el => el.getAttribute('role') === 'radio').map(el => el.textContent)).toEqual(['discount'])
  })

  it('the first radio is the Tab stop when none is checked', () => {
    renderRules({ type: undefined })
    expect(screen.getByRole('radio', { name: 'Coupon' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('radio', { name: 'discount' })).toHaveAttribute('tabindex', '-1')
  })

  it('ArrowRight / ArrowDown select the next radio and move focus', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = renderRules({ type: 2 })
    const coupon = screen.getByRole('radio', { name: 'Coupon' })
    const discount = screen.getByRole('radio', { name: 'discount' })

    coupon.focus()
    await user.keyboard('{ArrowRight}')
    expect(handleChangeItem).toHaveBeenLastCalledWith({ type: 1 })
    expect(discount).toHaveFocus()

    // Wraps around back to Coupon.
    await user.keyboard('{ArrowDown}')
    expect(handleChangeItem).toHaveBeenLastCalledWith({ type: 2 })
    expect(coupon).toHaveFocus()
  })

  it('ArrowLeft / ArrowUp, Home and End reach the other radio', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = renderRules({ type: 2 })
    const coupon = screen.getByRole('radio', { name: 'Coupon' })
    const discount = screen.getByRole('radio', { name: 'discount' })

    coupon.focus()
    await user.keyboard('{ArrowUp}')
    expect(handleChangeItem).toHaveBeenLastCalledWith({ type: 1 })
    expect(discount).toHaveFocus()

    await user.keyboard('{ArrowLeft}')
    expect(handleChangeItem).toHaveBeenLastCalledWith({ type: 2 })
    expect(coupon).toHaveFocus()

    await user.keyboard('{End}')
    expect(handleChangeItem).toHaveBeenLastCalledWith({ type: 1 })
    expect(discount).toHaveFocus()

    handleChangeItem.mockClear()
    await user.keyboard('{Home}')
    expect(handleChangeItem).toHaveBeenLastCalledWith({ type: 2 })
    expect(coupon).toHaveFocus()
  })
})

describe('EnterprisePromotionRules radiogroup scope', () => {
  it('the radiogroup wraps only the title and the two radios, not the whole form', () => {
    renderRules({ type: 1 })
    const group = screen.getByRole('radiogroup', { name: RADIOGROUP })
    expect(within(group).getAllByRole('radio')).toHaveLength(2)
    // The form's own fields and checkboxes live outside it.
    expect(within(group).queryAllByRole('checkbox')).toHaveLength(0)
    expect(within(group).queryAllByRole('textbox')).toHaveLength(0)
    expect(within(group).queryByRole('button', { name: 'Add' })).toBeNull()
    expect(group.contains(document.getElementById('discount_value'))).toBe(false)
  })

  it('with Coupon selected the coupon code field sits outside the group, right after it', () => {
    renderRules({ type: 2 })
    const group = screen.getByRole('radiogroup', { name: RADIOGROUP })
    expect(within(group).queryAllByRole('textbox')).toHaveLength(0)
    const coupon = screen.getByRole('textbox', { name: 'Coupon code' })
    expect(coupon).toHaveAttribute('name', 'coupon')
    expect(group.contains(coupon)).toBe(false)
    expect(group.compareDocumentPosition(coupon) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

// redesign (row 81, PE-19 D10): opening Rules wrote rate_type 2 / target 1 whenever the condition is not Subtotal,
// even when the record already had them, so merely opening the section made the form dirty.
describe('EnterprisePromotionRules does not dirty the form on open (PE-19 D10)', () => {
  it('writes nothing when the record already is a fixed-price, order-level promotion', () => {
    const { handleChangeItem } = renderRules({ promotion: { condition_type: 2, rate_type: 2, target: 1 } })
    expect(handleChangeItem).not.toHaveBeenCalled()
  })

  it('writes nothing when the pending changes already hold those values', () => {
    const { handleChangeItem } = renderRules({ promotion: { condition_type: 2, rate_type: 1, target: 2 }, changes: { rate_type: 2, target: 1 } })
    expect(handleChangeItem).not.toHaveBeenCalled()
  })

  it('still forces them when the stored values differ', () => {
    const { handleChangeItem } = renderRules({ promotion: { condition_type: 2, rate_type: 1, target: 1 } })
    expect(handleChangeItem).toHaveBeenCalledTimes(1)
    expect(handleChangeItem).toHaveBeenCalledWith({ rate_type: 2 })
  })

  it('forces both when neither matches', () => {
    const { handleChangeItem } = renderRules({ promotion: { condition_type: 3, rate_type: 1, target: 2 } })
    expect(handleChangeItem).toHaveBeenCalledWith({ rate_type: 2, target: 1 })
  })
})

describe('EnterprisePromotionRules fields on Product', () => {
  it('shows the discount fields only for a Subtotal condition and the minimum products otherwise', () => {
    renderRules({ promotion: { condition_type: 1, rate_type: 2, target: 1 } })
    expect(screen.getByRole('combobox', { name: /Discount type/ })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /Promotion types/ })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Value' })).toHaveAttribute('id', 'discount_value')
    expect(screen.queryByRole('textbox', { name: 'Minimum products' })).toBeNull()
  })

  it('a condition that is not Subtotal asks for the minimum products and the free products', () => {
    renderRules({ promotion: { condition_type: 2, rate_type: 2, target: 1 } })
    expect(screen.getByRole('textbox', { name: 'Minimum products' })).toHaveAttribute('id', 'minimum_amount')
    expect(screen.getByRole('textbox', { name: 'Free products' })).toHaveAttribute('id', 'discount_value')
    expect(screen.queryByRole('combobox', { name: /Discount type/ })).toBeNull()
  })

  it.each([
    ['Minimum products', 'minimum', 'a3b', 'must be a number'],
    ['Minimum products', 'minimum', '1e2', 'must be a number'],
    ['Minimum products', 'minimum', '1.5', 'Invalid integer'],
    ['Free products', 'rate', 'a3b', 'must be a number'],
    ['Free products', 'rate', '1e2', 'must be a number'],
    ['Free products', 'rate', '12,5', 'must be a number']
  ])('keeps the complete text for %s (%s) and rejects %s on Save', async (label, name, invalid, message) => {
    const user = userEvent.setup()
    const { handleChangeInput, handleUpdateClick } = renderRules({
      isAddMode: false,
      promotion: { condition_type: 2, rate_type: 2, target: 1, rate: 2, minimum: 3 }
    })
    const input = screen.getByRole('textbox', { name: label })
    await user.clear(input)
    await user.paste(invalid)
    expect(input).toHaveValue(invalid)
    expect(handleChangeInput).toHaveBeenLastCalledWith(name, invalid)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(message)
    expect(handleUpdateClick).not.toHaveBeenCalled()
  })

  it('picking a condition type stages it as a number', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = renderRules({ promotion: { condition_type: 1, rate_type: 2, target: 1 } })
    await user.click(screen.getByRole('combobox', { name: /Condition type/ }))
    await user.click(await screen.findByRole('option', { name: 'Products' }))
    expect(handleChangeItem).toHaveBeenCalledWith({ condition_type: 2 })
  })

  it('the checkboxes stage auto and public', async () => {
    const user = userEvent.setup()
    const { handleChangeItem } = renderRules({ promotion: { condition_type: 1, auto: false, public: true } })
    await user.click(screen.getByRole('checkbox', { name: 'Automatic offer' }))
    expect(handleChangeItem).toHaveBeenLastCalledWith({ auto: true })
    await user.click(screen.getByRole('checkbox', { name: /^Public/ }))
    expect(handleChangeItem).toHaveBeenLastCalledWith({ public: false })
  })
})

describe('EnterprisePromotionRules submit', () => {
  it('Add stays off until something is staged, then adds in add mode', async () => {
    const user = userEvent.setup()
    const { handleAddPromotion } = renderRules({ promotion: { condition_type: 1, rate_type: 2, target: 1, rate: 5 } })
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: 'Automatic offer' }))
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(handleAddPromotion).toHaveBeenCalledTimes(1))
  })

  it('Save updates a stored promotion', async () => {
    const user = userEvent.setup()
    const { handleUpdateClick, handleAddPromotion } = renderRules({ isAddMode: false, promotion: { condition_type: 1, rate_type: 2, target: 1, rate: 5 } })
    await user.click(screen.getByRole('checkbox', { name: 'Automatic offer' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(handleUpdateClick).toHaveBeenCalledTimes(1))
    expect(handleAddPromotion).not.toHaveBeenCalled()
  })

  it('an empty value is refused with the required message in an alert and nothing is sent', async () => {
    const user = userEvent.setup()
    const { handleUpdateClick } = renderRules({ isAddMode: false, promotion: { condition_type: 1, rate_type: 2, target: 1 } })
    await user.click(screen.getByRole('checkbox', { name: 'Automatic offer' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const alert = await screen.findByRole('alertdialog', { name: 'Profile' })
    expect(alert).toHaveTextContent('The Rate field is required.')
    expect(handleUpdateClick).not.toHaveBeenCalled()
  })

  it('a value that is not a number («1.2.3») is refused as malformed and nothing is sent', async () => {
    const user = userEvent.setup()
    const { handleUpdateClick } = renderRules({ isAddMode: false, promotion: { condition_type: 1, rate_type: 2, target: 1 }, changes: { rate: '1.2.3' } })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const alert = await screen.findByRole('alertdialog', { name: 'Profile' })
    expect(alert).toHaveTextContent('The Rate must be a number.')
    expect(handleUpdateClick).not.toHaveBeenCalled()
  })

  it('a percentage above 100 is refused with the max message', async () => {
    const user = userEvent.setup()
    const { handleUpdateClick } = renderRules({ isAddMode: false, promotion: { condition_type: 1, rate_type: 1, target: 1, rate: 150 } })
    await user.click(screen.getByRole('checkbox', { name: 'Automatic offer' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const alert = await screen.findByRole('alertdialog', { name: 'Profile' })
    expect(alert).toHaveTextContent('The Percentage may not be greater than 100.')
    expect(handleUpdateClick).not.toHaveBeenCalled()
  })
})

describe('EnterprisePromotionRules Conditions', () => {
  it('Apply opens Conditions in a dialog and Close brings the form back', async () => {
    const user = userEvent.setup()
    renderRules()
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    const dialog = await screen.findByRole('dialog', { name: 'Conditions' })
    expect(within(dialog).getByTestId('conditions')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
