/* eslint-disable import/first */
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useToast: () => [null, { showToast: vi.fn() }],
  ToastType: { Error: 'error' },
  DragAndDrop: ({ children }) => <div>{children}</div>,
  ExamineClick: ({ children }) => <div>{children}</div>
}))
vi.mock('../../Shared', () => ({ ImageCrop: () => null }))
vi.mock('../../../styles/Select/FirstSelect', () => ({ Select: () => null }))

import { HideCheckBox } from './HideCheckBox'
import { OrderType } from './OrderType'
import { FontStyleGroup } from './FontStyleGroup'
import { LayoutStyleGroup } from '../AdvancedLayouts/LayoutStyleGroup'

describe('Advanced settings controls on Product pieces', () => {
  it('HideCheckBox sends the toggled value to the setting path', () => {
    const update = vi.fn()
    renderWithProviders(<HideCheckBox setting={{ name: 'Logo', path: 'header.logo.hidden' }} initialCheck={false} handleUpdateThemeValue={update} />)
    const box = screen.getByRole('checkbox', { name: 'Hidden' })
    expect(box).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(box)
    expect(update).toHaveBeenCalledWith(true, 'header.logo.hidden')
    expect(screen.getByRole('checkbox', { name: 'Hidden' })).toHaveAttribute('aria-checked', 'true')
  })

  it('OrderType writes the typed text at its own path', () => {
    const update = vi.fn()
    renderWithProviders(<OrderType path='order_types.components.delivery.components' typeValues={{ title: 'Old' }} handleUpdateThemeValue={update} />)
    const title = screen.getByRole('textbox', { name: 'Title' })
    expect(title).toHaveValue('Old')
    fireEvent.change(title, { target: { value: 'New' } })
    expect(update).toHaveBeenCalledWith('New', 'order_types.components.delivery.components.title')
  })

  it('FontStyleGroup shows the stored weight and writes a single new one', () => {
    const update = vi.fn()
    renderWithProviders(<FontStyleGroup path='fonts.primary' fonts={{ name: 'Poppins', weights: [400] }} handleUpdateThemeValue={update} />)
    expect(screen.getByRole('radio', { name: '400 - Normal' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: '700 - Bold' }))
    expect(update).toHaveBeenCalledWith([700], 'fonts.primary.weights')
  })

  it('LayoutStyleGroup writes the chosen layout at <path>.type', () => {
    const update = vi.fn()
    const layoutList = [{ value: 'original', name: 'Original' }, { value: 'grid', name: 'Grid' }]
    renderWithProviders(<LayoutStyleGroup title='Homepage' layoutList={layoutList} layouts={{ type: 'original' }} path='homepage_view.components.layout' handleUpdateThemeValue={update} />)
    expect(screen.getByRole('radio', { name: 'Original' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'Grid' }))
    expect(update).toHaveBeenCalledWith('grid', 'homepage_view.components.layout.type')
  })
})
