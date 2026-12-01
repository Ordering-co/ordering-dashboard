import React, { useState, useEffect, useRef } from 'react'
import {
  ProductOptionSuboption as ProductSubOptionController,
  useUtils,
  useLanguage
} from '../../../../../../index'
import { Minus, Plus, Square, SquareCheck } from '../../../Shared/Icon'
import { IconButton } from '../../../Shared/Product'

import {
  Container,
  SuboptionPrice,
  QuantityControl,
  PositionControl,
  PositionGlyph,
  IconControl,
  Text,
  SubOptionThumbnail,
  LeftOptionContainer,
  RightOptionContainer
} from './styles'

// Shared/Icon has no half circle: the glyphs are drawn in styles.js. IconButton gives them its own className and size.
const LeftHalfGlyph = props => <PositionGlyph {...props} data-half='left' aria-hidden='true' />
const WholeGlyph = props => <PositionGlyph {...props} data-half='whole' aria-hidden='true' />
const RightHalfGlyph = props => <PositionGlyph {...props} data-half='right' aria-hidden='true' />

const ProductOptionSubOptionUI = (props) => {
  const {
    state,
    increment,
    decrement,
    balance,
    option,
    suboption,
    toggleSelect,
    changePosition,
    isSoldOut,
    setIsScrollAvailable,
    onChange
  } = props

  const disableIncrement = option?.limit_suboptions_by_max ? (balance === option?.max || state.quantity === suboption.max) : state.quantity === suboption?.max || (!state.selected && balance === option?.max)
  const price = option?.with_half_option && suboption?.half_price && state.position !== 'whole' ? suboption?.half_price : suboption?.price
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const [showMessage, setShowMessage] = useState(false)
  const dirtyRef = useRef(null)

  const handleIncrement = (e) => {
    e.stopPropagation()
    increment()
  }

  const handleDecrement = (e) => {
    e.stopPropagation()
    decrement()
  }

  const handlePosition = (e, position) => {
    e.stopPropagation()
    changePosition(position)
  }

  // redesign fix-qa: E3. The whole row marks the sub option (main did); a press on a control of the row keeps its own action,
  // and the name button, which is the keyboard way in, is not counted twice.
  const handleRowClick = (event) => {
    if (event.target.closest('button, a, input, select, textarea')) return
    handleSuboptionClick()
  }

  const handleSuboptionClick = () => {
    dirtyRef.current = true
    toggleSelect()
    if (balance === option?.max && option?.suboptions?.length > balance && !(option?.min === 1 && option?.max === 1) && !state.selected) {
      setShowMessage(true)
    }
  }

  useEffect(() => {
    if (!(balance === option?.max && option?.suboptions?.length > balance && !(option?.min === 1 && option?.max === 1) && !state.selected)) {
      setShowMessage(false)
    }
  }, [balance])

  useEffect(() => {
    if (balance === option?.max && state?.selected && dirtyRef) {
      if (dirtyRef?.current !== null) {
        dirtyRef.current = false
        setIsScrollAvailable(true)
      }
    }
  }, [state?.selected])

  useEffect(() => {
    if (dirtyRef?.current || !suboption?.preselected || !option?.respect_to) return
    const newState = { ...state, selected: suboption?.preselected, quantity: state.selected ? 0 : 1 }
    onChange(newState, suboption, option)
  }, [suboption, dirtyRef, option])
  return (
    <>
      <Container onClick={handleRowClick}>
        <LeftOptionContainer
          as='button'
          type='button'
          aria-pressed={Boolean(state?.selected)}
          onClick={() => handleSuboptionClick()}
        >
          <IconControl aria-hidden='true' data-selected={state?.selected ? '' : undefined}>
            {((option?.min === 0 && option?.max === 1) || option?.max > 1)
              ? (
                  state?.selected ? <SquareCheck /> : <Square />
                )
              : (
                  <span className='pf-radio' />
                )}
          </IconControl>
          {suboption.image && suboption.image !== '-' && (
            <SubOptionThumbnail src={suboption.image} />
          )}
          <Text>
            <span className='name'>{suboption?.name}</span>
          </Text>
        </LeftOptionContainer>
        <RightOptionContainer>

          <QuantityControl>
            {option?.allow_suboption_quantity && state?.selected && (
              <>
                <IconButton
                  icon={Minus}
                  size='sm'
                  label={t('DECREMENT_SUBOPTION', 'Decrease quantity')}
                  disabled={state.quantity === 0 || isSoldOut}
                  onClick={handleDecrement}
                />
                <span className='pf-qty odc-figure'>{state.quantity}</span>
                <IconButton
                  icon={Plus}
                  size='sm'
                  label={t('INCREMENT_SUBOPTION', 'Increase quantity')}
                  disabled={disableIncrement || isSoldOut}
                  onClick={handleIncrement}
                />
              </>
            )}
          </QuantityControl>
          <PositionControl>
            {
              option?.with_half_option && state?.selected && (
                <>
                  <IconButton
                    icon={LeftHalfGlyph}
                    size='sm'
                    label={t('LEFT_HALF', 'Left half')}
                    aria-pressed={Boolean(state.selected && state.position === 'left')}
                    onClick={(e) => handlePosition(e, 'left')}
                  />
                  <IconButton
                    icon={WholeGlyph}
                    size='sm'
                    label={t('WHOLE', 'Whole')}
                    aria-pressed={Boolean(state.selected && state.position === 'whole')}
                    onClick={(e) => handlePosition(e, 'whole')}
                  />
                  <IconButton
                    icon={RightHalfGlyph}
                    size='sm'
                    label={t('RIGHT_HALF', 'Right half')}
                    aria-pressed={Boolean(state.selected && state.position === 'right')}
                    onClick={(e) => handlePosition(e, 'right')}
                  />
                </>
              )
            }
          </PositionControl>
        </RightOptionContainer>
        <SuboptionPrice className='odc-figure'>
          {price > 0 && (
            <>+ {parsePrice(price)}</>
          )}
        </SuboptionPrice>
      </Container>
      {showMessage && (
        <Text noMargin>
          <span>{`${t('OPTIONS_MAX_LIMIT', 'Maximum options to choose')}: ${option?.max}`}</span>
        </Text>
      )}
    </>
  )
}

export const ProductOptionSubOption = (props) => {
  const productOptionSubOptionProps = {
    ...props,
    UIComponent: ProductOptionSubOptionUI,
    isOrigin: true
  }

  return (
    <ProductSubOptionController {...productOptionSubOptionProps} />
  )
}
