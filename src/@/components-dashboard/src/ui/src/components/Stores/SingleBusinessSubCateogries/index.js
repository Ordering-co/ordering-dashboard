import React, { useState, useEffect } from 'react'
import { Switch } from '../../../styles/Switch'
import { SingleBusinessCategory as SingleBusinessCategoryController } from '../../../../../index'
import { Skeleton } from '../../Shared/Product'
import { ChevronRight } from '../../Shared/Icon'
import { useTheme } from 'styled-components'

import {
  AccordionSection,
  Accordion,
  AccordionContent,
  AccordionItem
} from './styles'

const areEqual = (prevProps, nextProps) => {
  return (
    prevProps.category?.id === nextProps.category?.id &&
    prevProps.categorySelected?.id === nextProps.categorySelected?.id &&
    prevProps.dataSelected === nextProps.dataSelected &&
    prevProps.isLastCategory === nextProps.isLastCategory
  )
}

const SingleBusinessSubCateogriesUI = (props) => {
  const {
    index,
    category,
    categorySelected,
    isSkeleton,
    handleChangeCategory,
    handelChangeCategoryActive,
    setCurrentCategory,
    handleDragStart,
    handleDragOver,
    handleDrop,
    handleDragEnd,
    dataSelected,
    isCategoriesBottom,
    isLastCategory
  } = props

  const theme = useTheme()

  const [setActive, setActiveState] = useState('')
  const [setRotate, setRotateState] = useState('accordion__icon')

  const toggleAccordion = (e, category) => {
    if (category?.enabled) {
      setActiveState(setActive === '' ? 'active' : '')
      setRotateState(
        setActive === 'active' ? 'accordion__icon' : 'accordion__icon rotate'
      )
    }
    setCurrentCategory(category)
    handleChangeCategory(e, category)
  }

  useEffect(() => {
    if (category && !category?.enabled) {
      setActiveState('')
      setRotateState('accordion__icon rotate')
    }
    if (category && category?.enabled && categorySelected?.id === category?.id) {
      setActiveState('active')
      setRotateState('accordion__icon rotate')
    }
  }, [category?.enabled])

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
              active={!isSkeleton && (category?.id === categorySelected?.id)}

              onDrop={e => handleDrop(e)}
              onDragOver={e => handleDragOver?.(e, isLastCategory)}
              onDragEnd={e => handleDragEnd(e)}
              className='draggable-category'
              data-index={category?.id}
              isAccept={dataSelected && dataSelected === category?.id.toString()}
              isBorderBottom={isCategoriesBottom && isLastCategory}
            >
              <div>
                <img
                  src={theme.images.icons?.sixDots}
                  alt='six dots'
                  draggable
                  onDragStart={e => handleDragStart?.(e)}
                />
                {category?.subcategories && (
                  category?.subcategories.length > 0 && (
                    <ChevronRight className={setRotate} />
                  )
                )}
                <span>{category?.name}</span>
              </div>
              <Switch
                defaultChecked={category?.enabled}
                onChange={handelChangeCategoryActive}
              />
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
                />
              ))
            )}
          </AccordionContent>
        </>
          )}
    </AccordionSection>
  )
}

export const SingleBusinessSubCateogries = React.memo((props) => {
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
}, areEqual)

SingleBusinessSubCateogries.displayName = 'SingleBusinessSubCateogries'
