import React, { useState, useRef, useEffect } from 'react'
import { ChevronDown } from '../../Shared/Icon'
import { Checkbox } from '../../Shared/Product'

import {
  AccordionSection,
  Accordion,
  AccordionContent,
  AccordionItem
} from './styles'

export const ProfessionalCategoryTreeNode = (props) => {
  const {
    category,
    index,
    selectedProductsIds,
    // setSelectedProductsIds,

    // selectedProducts,
    // setSelectedProducts,

    subCategoriesList,
    handleCreateService,
    handleDeleteService,
    searchValue
  } = props

  const content = useRef(null)
  const checkboxRef = useRef(null)
  const categoryRef = useRef(null)

  const [setActive, setActiveState] = useState('')
  const [setRotate, setRotateState] = useState('accordion__icon')

  const toggleAccordion = (e) => {
    const isActionsClick = categoryRef.current?.contains(e.target) || checkboxRef.current?.contains(e.target)
    if (isActionsClick) return
    setActiveState(setActive === '' ? 'active' : '')
    setRotateState(
      setActive === 'active' ? 'accordion__icon' : 'accordion__icon rotate'
    )
  }

  const handleClickProduct = (product) => {
    if (selectedProductsIds.includes(product.id)) {
      handleDeleteService && handleDeleteService(product.id)
    } else {
      handleCreateService && handleCreateService(product.id)
    }
  }

  useEffect(() => {
    if (searchValue) setActiveState('active')
  }, [searchValue])

  return (
    <>
      {subCategoriesList.find(_category => _category.id === category.id)?.productIds?.length > 0 && (
        <AccordionSection isParent={!category?.parent_category_id}>
          <Accordion
            as='button'
            type='button'
            aria-expanded={!!setActive}
            onClick={(e) => toggleAccordion(e, category.id)}
          >
            <AccordionItem
              level={index}
            >
              <div>
                <span>{category.name}</span>
              </div>
              <ChevronDown className={setRotate} />
            </AccordionItem>
          </Accordion>
          <AccordionContent
            ref={content}
            // folded is only `maxHeight: 0`; inert keeps its checkboxes out of Tab, so Space cannot tick a service no one sees
            inert={setActive ? undefined : ''}
            style={{
              maxHeight: !setActive && '0'
            }}
          >
            {category?.products.map(product => (
              <AccordionItem
                key={product.id}
                level={index + 1}
                isProduct
              >
                <div>
                  <Checkbox
                    ref={checkboxRef}
                    checked={selectedProductsIds.includes(product.id)}
                    label={product.name}
                    onCheckedChange={() => handleClickProduct(product)}
                  />
                  <span>{product.name}</span>
                </div>
              </AccordionItem>
            ))}
            {(category?.subcategories && category?.subcategories?.length > 0) && (
              category.subcategories.map(subCategory => (
                <ProfessionalCategoryTreeNode
                  {...props}
                  key={subCategory.id}
                  category={subCategory}
                  index={index + 1}
                />
              ))
            )}
          </AccordionContent>
        </AccordionSection>
      )}
    </>
  )
}
