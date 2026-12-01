import React, { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useLanguage } from '../../../../../index'
import { useWindowSize } from '../../../hooks/useWindowSize'
import { ProductIngredientDetails } from '../ProductIngredientDetails'
import { ChevronRight } from '../../Shared/Icon'
import { Button, Dialog } from '../../Shared/Product'
import { addQueryToUrl, removeQueryToUrl } from '../../../utils'
import './product-ingredient.css'

export const ProductIngredient = (props) => {
  const {
    product,
    setIsExtendExtraOpen
  } = props

  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const { width } = useWindowSize()
  const [openDetails, setOpenDetails] = useState(false)
  const [currentIngredient, setCurrentIngredient] = useState(null)

  const handleOpenIngredient = (ingredient, isInitialRender) => {
    setCurrentIngredient(ingredient)
    setIsExtendExtraOpen(true)
    setOpenDetails(true)
    if (!isInitialRender) {
      addQueryToUrl({ ingredient: ingredient?.id })
    }
  }

  const handleCloseDetails = () => {
    setOpenDetails(false)
    setIsExtendExtraOpen(false)
    setCurrentIngredient(null)
    removeQueryToUrl(['ingredient'])
  }

  useEffect(() => {
    const ingredientId = query.get('ingredient')
    if (ingredientId) {
      const initIngredient = product.ingredients.find(ingredient => ingredient.id === Number(ingredientId))
      initIngredient && handleOpenIngredient(initIngredient, true)
    }
  }, [])

  return (
    <div className='odc-ping'>
      <div className='odc-ping-list'>
        <div className='odc-ping-head'>
          <h1>{t('INGREDIENTS', 'Ingredients')} / {t('PROPERTIES', 'Properties')}</h1>
          <Button
            className='odc-ping-add'
            onClick={() => handleOpenIngredient(null, true)}
          >
            {t('ADD_INGREDIENT', 'Add ingredient')}
          </Button>
        </div>
        {product?.ingredients && product?.ingredients.map(ingredient => (
          <button
            className='odc-ping-option'
            type='button'
            key={ingredient.id}
            aria-pressed={ingredient.id === currentIngredient?.id}
            onClick={() => handleOpenIngredient(ingredient)}
          >
            <span>{ingredient?.name}</span>
            <ChevronRight />
          </button>
        ))}
        <div className='odc-ping-new'>
          <Button
            variant='link'
            onClick={() => handleOpenIngredient(null, true)}
          >
            {t('ADD_INGREDIENT', 'Add ingredient')}
          </Button>
        </div>
      </div>

      {width >= 1000
        ? (openDetails && (
            <ProductIngredientDetails
              {...props}
              ingredient={currentIngredient}
              onClose={() => handleCloseDetails()}
            />
          ))
        : (openDetails && (
            <Dialog
              open={openDetails}
              onOpenChange={() => handleCloseDetails()}
              title={currentIngredient?.name ?? t('ADD_INGREDIENT', 'Add ingredient')}
              closeLabel={t('CLOSE', 'Close')}
            >
              <ProductIngredientDetails
                {...props}
                embedded
                ingredient={currentIngredient}
                onClose={() => handleCloseDetails()}
              />
            </Dialog>
          ))}
    </div>
  )
}
