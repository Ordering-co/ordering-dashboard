import React, { useState, useEffect } from 'react'
import { SingleBusinessCategory as SingleBusinessCategoryController } from '../../../../../../index'
import { Skeleton } from '../../../Shared/Product'
import { ChevronRight } from '../../../Shared/Icon'
import { addQueryToUrl } from '../../../../utils'
import {
  AccordionSection,
  Accordion,
  AccordionContent,
  AccordionItem,
  CheckWrapper
} from './styles'

// The radio of a category: a ring, with a dot when it is the category the product has. Drawn here in the colour of the text
// (CheckWrapper sets it), because the Product icon set has no radio glyph.
const RadioMark = ({ checked }) => (
  <svg viewBox='0 0 16 16' fill='none' stroke='currentColor' aria-hidden='true' focusable='false'>
    <circle cx='8' cy='8' r='7.5' />
    {checked && <circle cx='8' cy='8' r='4' fill='currentColor' stroke='none' />}
  </svg>
)

const SingleBusinessSubCateogriesUI = (props) => {
  const {
    index,
    category,
    isSkeleton,
    dataSelected,
    isCategoriesBottom,
    isLastCategory,
    product,
    handleUpdateClickProduct,
    setParentActiveState,
    setParentRotateState,
    setProductCategorySelected,
    productCategorySelected,
    setNextParentCategoryId,
    handleCloseExtraOpen
  } = props

  const [setActive, setActiveState] = useState('')
  const [setRotate, setRotateState] = useState('accordion__icon')
  const [parentCategoryId, setParentCategoryId] = useState(null)

  const hasSubcategories = category?.subcategories && category.subcategories.length > 0

  const toggleAccordion = (e, category) => {
    if (!hasSubcategories) {
      handleChangeCategoryProduct(category)
      return
    }
    setActiveState(setActive === '' ? 'active' : '')
    setRotateState(
      setActive === 'active' ? 'accordion__icon' : 'accordion__icon rotate'
    )
  }

  // (D-9 c): the section closes and ?category= is written only when the API took the move. A refused move (`{ ok: false }`)
  // ticks the category the product still has and stays open; the section above it shows the error. Still one click, no confirmation.
  const handleChangeCategoryProduct = async (category) => {
    const previous = productCategorySelected
    setProductCategorySelected(category)
    const response = await handleUpdateClickProduct({ category_id: category?.id }, { refreshProducts: true })
    if (response?.ok === false) {
      setProductCategorySelected(previous)
      return
    }
    addQueryToUrl({ category: category?.id, product: product?.id })
    handleCloseExtraOpen && handleCloseExtraOpen()
  }

  useEffect(() => {
    if (category && !category?.enabled) {
      setActiveState('')
      setRotateState('accordion__icon rotate')
    }
    if (category && category?.enabled && productCategorySelected?.id === category?.id) {
      setActiveState('active')
      setRotateState('accordion__icon rotate')
      setParentActiveState?.('active')
      setParentRotateState?.('accordion__icon rotate')
      setNextParentCategoryId?.(category?.parent_category_id)
    }
    if (!setParentActiveState || !setParentRotateState) return
    if (parentCategoryId && category?.id === parentCategoryId) {
      setNextParentCategoryId?.(category?.parent_category_id || null)
      setParentActiveState('active')
      setParentRotateState('accordion__icon rotate')
    }
  }, [productCategorySelected?.id, parentCategoryId])

  return (
    <AccordionSection>
      {isSkeleton
        ? (
          <>
            <Accordion>
              <AccordionItem>
                <div><Skeleton size='calc(5 * var(--od-space-5))' /></div>
                <Skeleton size='calc(var(--od-space-5) + var(--od-x-space-1-5))' />
              </AccordionItem>
            </Accordion>
          </>
          )
        : (
          <>
            <Accordion
              onClick={(e) => toggleAccordion(e, category)}
            >
              <AccordionItem
                depth={index}
                active={!isSkeleton && (category?.id === productCategorySelected?.id)}
                data-index={category?.id}
                isAccept={dataSelected && dataSelected === category?.id.toString()}
                isBorderBottom={isCategoriesBottom && isLastCategory}
                hasNotSubcategoriesAndPrincipal={index === 0 && !(category?.subcategories && (category?.subcategories.length > 0))}
                isLastCategory={index > 0 && isLastCategory && !(category?.subcategories && (category?.subcategories.length > 0))}
              >
                <div>
                  {category?.subcategories && (
                    category?.subcategories.length > 0 && (
                      <ChevronRight className={setRotate} />
                    )
                  )}
                  <CheckWrapper>
                    <div
                      name='preselected'
                      className={category?.id === productCategorySelected?.id ? 'checked default' : 'default'}
                    >
                      {/* bugs E D21: a span with onClick was out of the tab order and had no name; it is a named radio now
                          (same span, same look) that Enter or Space activate like the click: one step, no confirmation. */}
                      <span
                        className='radio'
                        role='radio'
                        aria-checked={category?.id === productCategorySelected?.id}
                        aria-label={category?.name}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter' && e.key !== ' ') return
                          e.preventDefault()
                          e.stopPropagation()
                          handleChangeCategoryProduct(category)
                        }}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleChangeCategoryProduct(category)
                        }}
                      >
                        <RadioMark checked={category?.id === productCategorySelected?.id} />
                      </span>
                    </div>
                  </CheckWrapper>
                  <span>{category?.name}</span>
                </div>
              </AccordionItem>
            </Accordion>
            <AccordionContent
              style={{
                maxHeight: !setActive && '0'
              }}
            >
              {category?.subcategories?.length > 0 && (
                category.subcategories.sort((a, b) => a.rank - b.rank).map((subCategory, i) => (
                  <SingleBusinessSubCateogries
                    {...props}
                    key={subCategory.id}
                    category={subCategory}
                    index={index + 1}
                    isLastCategory={category?.subcategories?.length - 1 === i}
                    setParentActiveState={setActiveState}
                    setParentRotateState={setRotateState}
                    setNextParentCategoryId={setParentCategoryId}
                  />
                ))
              )}
            </AccordionContent>
          </>
          )}
    </AccordionSection>
  )
}

export const SingleBusinessSubCateogries = (props) => {
  const { isSkeleton } = props
  const singleBusinessSubCateogriesProps = {
    ...props,
    UIComponent: SingleBusinessSubCateogriesUI
  }
  return (
    <>
      {isSkeleton
        ? (
          <SingleBusinessSubCateogriesUI {...props} />
          )
        : (
          <SingleBusinessCategoryController {...singleBusinessSubCateogriesProps} />
          )}
    </>
  )
}

SingleBusinessSubCateogries.displayName = 'SingleBusinessSubCateogries'
