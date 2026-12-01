// batch O, row 11: Product details > Information at phone width. The form used to be the legacy one (32px inputs, 25x14
// switches, 42px buttons) patched here with a (max-width: 767px) block. Its controls are now the Product ones, which own the 44px
// target of a phone (field.css, switch.css, product.css): this checks the form is made of them, so that block is not needed.
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('~components', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useUtils: () => [{ optimizeImage: (url) => url, parsePrice: (value) => `$${value}` }],
  DragAndDrop: ({ children }) => <div>{children}</div>,
  ExamineClick: ({ children }) => <div>{children}</div>
}))
vi.mock('../../../Shared', () => ({
  Alert: () => null,
  Modal: () => null,
  ImageCrop: () => null,
  ColorPicker: () => null
}))

import { ProductDetatilsInformation } from '../index'

const TARGET = 'var(--od-x-target-coarse)'

const PRODUCT = {
  id: 7,
  name: 'Cheese Burger',
  slug: 'cheese_burger',
  price: 10,
  in_offer: true,
  offer_price: 12,
  inventoried: true,
  quantity: 4,
  ribbon: { enabled: true, text: 'New', color: '#ff0000', shape: 'rectangle_round' }
}

const draw = () => renderWithProviders(
  <ProductDetatilsInformation
    product={PRODUCT}
    business={{ id: 3 }}
    onCancel={vi.fn()}
    formState={{ loading: false, changes: { name: 'x' }, result: { error: false } }}
    handleChangeInput={vi.fn()}
    handleChangeFormState={vi.fn()}
    handleChangeRibbon={vi.fn()}
    handlechangeImage={vi.fn()}
    handleButtonUpdateClick={vi.fn()}
  />
)

describe('Information form · Product controls (row 11)', () => {
  it.each(['name', 'price', 'offer_price', 'quantity', 'text'])('input %s is a Product field', (name) => {
    const { container } = draw()
    const input = container.querySelector(`input[name="${name}"]`)

    expect(input).not.toBeNull()
    expect(input.classList.contains('odc-field-input')).toBe(true)
  })

  it('the description is a Product textarea', () => {
    const { container } = draw()

    expect(container.querySelector('textarea[name="description"]').classList.contains('odc-field-textarea')).toBe(true)
  })

  it('the three switches are Product switches', () => {
    draw()

    expect(screen.getAllByRole('switch')).toHaveLength(3)
    screen.getAllByRole('switch').forEach(control => expect(control.classList.contains('odc-switch')).toBe(true))
  })

  it('Cancel and Save are Product buttons', () => {
    draw()

    for (const name of ['Cancel', 'Save']) {
      expect(screen.getByRole('button', { name }).classList.contains('odc-btn')).toBe(true)
    }
  })

  it('the old phone block is gone: nothing of this form sets the 44px token by hand', () => {
    draw()
    const css = [...document.querySelectorAll('style')].map(style => style.textContent).join('\n')

    expect(css).not.toContain(TARGET)
  })
})
