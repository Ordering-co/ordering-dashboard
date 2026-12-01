import React from 'react'
import { RadioGroup } from '../../Shared/Product'
import './zone-sections.css'

// The three shapes a zone can have, as cards: a drawing, the name and one line. The drawings are decorative (the label and the
// description say what each is) and take their colours from the stylesheet, which reads the tokens.

const CircleDrawing = () => (
  <svg className='odc-bdzi-drawing' viewBox='0 0 72 56' aria-hidden='true' focusable='false'>
    <circle className='odc-bdzi-drawing-shape' data-kind='circle' cx='36' cy='28' r='22' />
    <circle className='odc-bdzi-drawing-dot' cx='36' cy='28' r='3' />
  </svg>
)

const PolygonDrawing = () => (
  <svg className='odc-bdzi-drawing' viewBox='0 0 72 56' aria-hidden='true' focusable='false'>
    <polygon className='odc-bdzi-drawing-shape' data-kind='polygon' points='14,18 40,6 62,22 54,48 20,46' />
  </svg>
)

const EverywhereDrawing = () => (
  <svg className='odc-bdzi-drawing' viewBox='0 0 72 56' aria-hidden='true' focusable='false'>
    <rect className='odc-bdzi-drawing-shape' data-kind='everywhere' x='6' y='6' width='60' height='44' rx='6' />
    <circle className='odc-bdzi-drawing-dot' cx='36' cy='28' r='3' />
  </svg>
)

/**
 * `value` is 1, 2 or 4; `labels` is `{ title, circle, polygon, everywhere }` with `{ name, description }` for each shape, already
 * translated. `onChange(next)` gets the type as a number.
 */
export const ZoneTypeCards = ({ value, onChange, labels, disabled = false }) => (
  <RadioGroup
    variant='cards'
    orientation='horizontal'
    className='odc-bdzi-types'
    label={labels.title}
    value={String(value)}
    disabled={disabled}
    onValueChange={next => onChange(Number(next))}
    options={[
      { value: '1', label: labels.circle.name, description: labels.circle.description, media: <CircleDrawing /> },
      { value: '2', label: labels.polygon.name, description: labels.polygon.description, media: <PolygonDrawing /> },
      { value: '4', label: labels.everywhere.name, description: labels.everywhere.description, media: <EverywhereDrawing /> }
    ]}
  />
)
