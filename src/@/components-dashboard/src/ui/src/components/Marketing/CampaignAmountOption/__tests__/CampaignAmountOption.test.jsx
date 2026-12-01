import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// the controller is replaced by a pass-through, so the UI gets exactly the props the test sets
vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback],
  CampaignAmountOption: ({ UIComponent, fixtureRule, ...rest }) => (
    <UIComponent {...rest} ruleFormState={{ changes: fixtureRule, loading: false, error: null }} />
  )
}))

import { CampaignAmountOption } from '../index'

const setup = (fixtureRule, extra = {}) => {
  const handlers = {
    handleChangeValue: vi.fn(),
    handleChangeItem: vi.fn(),
    handleUpdateRule: vi.fn(),
    handleAddRule: vi.fn(),
    onClose: vi.fn()
  }
  renderWithProviders(
    <CampaignAmountOption type='orders' fixtureRule={fixtureRule} formState={{ changes: { conditions: [] } }} {...handlers} {...extra} />
  )
  return handlers
}

describe('CampaignAmountOption', () => {
  it('choosing an option reports the condition', async () => {
    const h = setup({})
    await userEvent.click(screen.getByRole('radio', { name: 'Less than' }))
    expect(h.handleChangeValue).toHaveBeenCalledWith('condition', '<')
  })

  it('pressing the chosen option again reports the condition again, as the legacy button did', async () => {
    const h = setup({ condition: '>', value: 3 })
    await userEvent.click(screen.getByRole('radio', { name: 'More than' }))
    expect(h.handleChangeValue).toHaveBeenCalledTimes(1)
    expect(h.handleChangeValue).toHaveBeenCalledWith('condition', '>')
  })

  it('typing 0 with Less than reaches the controller as null, and Done asks for a value', async () => {
    const handleAddRule = vi.fn()
    const Parent = () => {
      const [rule, setRule] = React.useState({ condition: '<', value: 4 })
      return (
        <CampaignAmountOption
          type='orders'
          fixtureRule={rule}
          formState={{ changes: { conditions: [] } }}
          handleChangeValue={(key, value) => setRule(prev => ({ ...prev, [key]: value }))}
          handleAddRule={handleAddRule}
          onClose={vi.fn()}
        />
      )
    }
    renderWithProviders(<Parent />)
    const input = screen.getByRole('textbox', { name: 'Value' })
    await userEvent.clear(input)
    await userEvent.type(input, '0')
    expect(input).not.toHaveValue('1')
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(handleAddRule).not.toHaveBeenCalled()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Value is required')
  })

  it('typing a number reports it as the value', async () => {
    const h = setup({ condition: '>', value: null })
    await userEvent.type(screen.getByRole('textbox', { name: 'Value' }), '5')
    expect(h.handleChangeValue).toHaveBeenLastCalledWith('value', 5)
  })

  it('keeps a fractional paste visible and requires an integer before saving the draft rule', async () => {
    const user = userEvent.setup()
    const handleChangeItem = vi.fn()
    const Parent = () => {
      const [rule, setRule] = React.useState({ condition: '>', value: 4 })
      return (
        <CampaignAmountOption
          type='orders_count'
          fixtureRule={rule}
          isAddMode
          formState={{ changes: { conditions: [] } }}
          handleChangeValue={(key, value) => setRule(prev => ({ ...prev, [key]: value }))}
          handleChangeItem={handleChangeItem}
        />
      )
    }
    renderWithProviders(<Parent />)
    const input = screen.getByRole('textbox', { name: 'Value' })
    const done = screen.getByRole('button', { name: 'Done' })

    await user.clear(input)
    await user.paste('2.9')
    await user.click(done)

    expect(input).toHaveValue('2.9')
    expect(input).toHaveAccessibleDescription('Invalid integer')
    expect(handleChangeItem).not.toHaveBeenCalled()

    await user.clear(input)
    await user.type(input, '2')
    await user.click(done)

    expect(input).not.toHaveAttribute('aria-invalid', 'true')
    expect(handleChangeItem).toHaveBeenCalledExactlyOnceWith('conditions', [
      { type: 'orders_count', condition: '>', value: 2 }
    ])
  })

  it('Done on an existing rule updates it and closes', async () => {
    const h = setup({ id: 3, condition: '>', value: 2 })
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(h.handleUpdateRule).toHaveBeenCalledTimes(1)
    expect(h.onClose).toHaveBeenCalledTimes(1)
  })

  it('Done in add mode puts the rule in the conditions of the form', async () => {
    const h = setup({ condition: '<', value: 4 }, { isAddMode: true })
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(h.handleChangeItem).toHaveBeenCalledWith('conditions', [{ condition: '<', value: 4, type: 'orders' }])
  })

  it('Done without a value does not save and says so in the alert', async () => {
    const h = setup({ condition: '>', value: null })
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(h.handleAddRule).not.toHaveBeenCalled()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Value is required')
  })
})
