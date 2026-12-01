import React from 'react'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { vi, it, expect, afterEach, describe } from 'vitest'
import { ThemeProvider } from 'styled-components'
import theme from '~/theme.json'
import { WizardBusiness } from '../index'

const received = vi.hoisted(() => ({ productForm: null }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (key, fallback) => fallback]
}))
vi.mock('../../../Shared/Product', () => ({
  Sheet: ({ id, open, title, onOpenChange, children }) => open
    ? <div data-testid={id} aria-label={title}>{children}<button type='button' onClick={() => onOpenChange(false)}>close sheet</button></div>
    : null,
  Button: ({ children, onClick }) => <button type='button' onClick={onClick}>{children}</button>
}))
vi.mock('../../BusinessSchedule', () => ({ BusinessSchedule: () => null }))
vi.mock('../../BusinessPaymentMethods', () => ({ BusinessPaymentMethods: () => null }))
vi.mock('../../BusinessProductsCategoyDetails', () => ({ BusinessProductsCategoyDetails: () => null }))
vi.mock('../../BusinessProductAddForm', () => ({
  BusinessProductAddForm: (props) => {
    received.productForm = props
    return <div data-testid='product-form' />
  }
}))

afterEach(() => {
  cleanup()
  received.productForm = null
})

const renderWizard = (business, step = 'new_product', setStep = vi.fn()) => render(
  <ThemeProvider theme={{ ...theme, images: { tutorials: { businessTutorial2: 'tutorial.png' } } }}>
    <WizardBusiness
      isTutorialMode
      business={business}
      openTutorialSidebarState={step}
      setOpenTutorialSidebarState={setStep}
      handleSucessUpdateBusiness={vi.fn()}
    />
  </ThemeProvider>
)

describe('WizardBusiness new product step (G1-14)', () => {
  it('opens the product form when the business has no categories yet', () => {
    expect(() => renderWizard({ id: 3, name: 'New store' })).not.toThrow()
    expect(screen.getByTestId('product-form')).toBeTruthy()
    expect(received.productForm.categorySelected).toBeUndefined()
  })

  it('selects the first category when there is one', () => {
    renderWizard({ id: 3, categories: [{ id: 11, name: 'Drinks' }, { id: 12, name: 'Food' }] })
    expect(received.productForm.categorySelected).toEqual({ id: 11, name: 'Drinks' })
  })

  it('closes the tutorial from the sheet and from the last step button', () => {
    const setStep = vi.fn()
    renderWizard({ id: 3 }, 'tutorial_end', setStep)
    fireEvent.click(screen.getByText('Go to store list'))
    fireEvent.click(screen.getByText('close sheet'))
    expect(setStep).toHaveBeenCalledTimes(2)
    expect(setStep).toHaveBeenNthCalledWith(1, null)
    expect(setStep).toHaveBeenNthCalledWith(2, null)
  })
})
