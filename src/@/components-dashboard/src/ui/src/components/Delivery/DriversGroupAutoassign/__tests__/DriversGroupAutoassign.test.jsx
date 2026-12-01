/* eslint-disable import/first */
import React from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// the controller hands its props to the UI component; here the test is the controller
vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  DriversGroupAutoassign: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

import { DriversGroupAutoassign } from '..'

const draw = (props = {}) => {
  const handlers = {
    onSelectAssign: vi.fn(),
    onChangeSave: vi.fn(),
    handleChangeInput: vi.fn(),
    handleChangeAzimuthInput: vi.fn(),
    onChangeAutoRejectOrderGroup: vi.fn()
  }
  renderWithProviders(
    <DriversGroupAutoassign
      autoAssign={1}
      curDriversGroup={{ type: 0, autoassign_max_radius: 3000 }}
      changesState={{}}
      {...handlers}
      {...props}
    />
  )
  return handlers
}

describe('DriversGroupAutoassign on Product fields', () => {
  it('a typed radius reaches the controller as an event that names the field and carries the text', async () => {
    const seen = []
    const handleChangeInput = vi.fn(e => seen.push([e.target.name, e.target.value]))
    draw({ handleChangeInput })
    const field = screen.getByRole('textbox', { name: 'Maximum radius in meters' })
    expect(field).toHaveValue('3000')
    await userEvent.type(field, '5')
    expect(handleChangeInput).toHaveBeenCalledTimes(1)
    expect(seen).toEqual([['autoassign_max_radius', '30005']])
  })

  it('keeps the readOnly radius fields of «Nearest available»', () => {
    draw({ autoAssign: 3 })
    expect(screen.getByRole('textbox', { name: 'Initial radius in meters' })).toHaveAttribute('readonly')
  })

  it('reads a 1 from the API as checked (Product checkboxes are checked only with true)', () => {
    draw({ curDriversGroup: { type: 0, autoassign_max_radius: 3000, autoassign_forced_assignment: 1 } })
    expect(screen.getByRole('checkbox', { name: 'Forced assignment' })).toHaveAttribute('aria-checked', 'true')
  })

  it('the checkbox saves the boolean it now has', async () => {
    const { onChangeSave } = draw()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Forced assignment' }))
    expect(onChangeSave).toHaveBeenCalledWith({ autoassign_forced_assignment: true })
  })

  it('the time of auto reject sends the text and the part it belongs to', async () => {
    const { onChangeAutoRejectOrderGroup } = draw({ curDriversGroup: { type: 1 }, autoRejectOrderGroup: { hour: 0, minute: 0, second: 0 } })
    await userEvent.type(screen.getByRole('textbox', { name: 'Minutes' }), '5')
    expect(onChangeAutoRejectOrderGroup).toHaveBeenCalledWith('05', 'minute')
    expect(screen.getByRole('textbox', { name: 'Minutes' })).toHaveAttribute('maxlength', '2')
  })
})
