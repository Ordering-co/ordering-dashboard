import React from 'react'
import { ProductIngredient as ProductIngredientController } from '../../../../../../index'

import { Square, SquareCheck } from '../../../Shared/Icon'
import { Container } from './styles'

const ProductIngredientUI = (props) => {
  const {
    state,
    ingredient,
    toggleSelect,
    isSoldOut
  } = props

  return (
    <>
      <Container
        as='button'
        type='button'
        isSoldOut={isSoldOut}
        aria-pressed={Boolean(state?.selected && !isSoldOut)}
        onClick={() => toggleSelect()}
      >
        <span aria-hidden='true'>
          {state?.selected && !isSoldOut
            ? (
            <SquareCheck />
              )
            : (
            <Square />
              )}
        </span>
        <span>
          {ingredient.name}
        </span>
      </Container>
    </>
  )
}

export const ProductIngredient = (props) => {
  const productIngredientProps = {
    ...props,
    UIComponent: ProductIngredientUI
  }

  return (
    <ProductIngredientController {...productIngredientProps} />
  )
}
