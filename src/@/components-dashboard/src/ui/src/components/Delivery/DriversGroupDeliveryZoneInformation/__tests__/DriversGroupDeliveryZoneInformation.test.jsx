/* eslint-disable import/first */
import React, { useState } from 'react'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

// redesign DG-B2b (M-DG27 | M-DG39 | decisión 6): the zone form puts its map inside P/MapFrame, mounts it only with the Google SDK
// ready, keeps "Clear shape" inside the ready map, and saves a zone whose shape the user did not touch.
const { state, useGoogleMapsSdk } = vi.hoisted(() => {
  const state = { apiKey: 'key-1', sdk: { status: 'ready', generation: 0 }, map: vi.fn() }
  return { state, useGoogleMapsSdk: vi.fn(() => state.sdk) }
})

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useUtils: () => [{ parseNumber: value => value }],
  useConfig: () => [{ configs: { google_maps_api_key: { value: state.apiKey } } }],
  ExamineClick: ({ children }) => <span>{children}</span>,
  BusinessZoneGoogleMaps: props => {
    state.map(props)
    return <div data-testid='zone-map' data-type={props.type} data-clear={String(!!props.clearState)} data-add-mode={String(!!props.isAddMode)} />
  }
}))
vi.mock('../../../../hooks/useGoogleMapsSdk', () => ({ useGoogleMapsSdk }))
vi.mock('../../../Shared', () => ({ RecipientSelect: () => null }))

import { DriverGroupDeliveryZoneInformation } from '..'

// the type is the Product select (P/SelectField), the same style as the recipient's, not the legacy FirstSelect
const pickType = (label) => {
  fireEvent.click(screen.getByRole('combobox', { name: /^Type/ }))
  fireEvent.click(screen.getByRole('option', { name: label }))
}

const polygon = [{ lat: 1, lng: 1 }, { lat: 1, lng: 2 }, { lat: 2, lng: 2 }]
const polygonZone = { id: 11, name: 'prishti', type: 2, minimum: 5, price: 3, data: polygon, recipient: 'business' }
const circleZone = { id: 14, name: 'Round', type: 1, minimum: 5, price: 3, data: { center: { lat: 2, lng: 3 }, radio: 4 }, recipient: 'business' }
// what the API has once the conversion command ran: a circle centered on each store (its center is only a placeholder)
const convertedZone = { ...circleZone, id: 15, name: 'Converted', circle_center: 'business', data: { center: { lat: 10, lng: 20 }, radio: 3.2 } }
// the group: two stores with a location, one without
const GROUP = { id: 4, business: [{ id: 1, location: { lat: 10, lng: 20, zoom: 12 } }, { id: 2, location: null }, { id: 3, location: { lat: 30, lng: 40 } }] }
const STORES = [{ lat: 10, lng: 20 }, { lat: 30, lng: 40 }]
const DEFAULT_CENTER = { lat: 40.77473399999999, lng: -73.9653844 }
const everywhereZone = { id: 13, name: 'All', type: 4, minimum: 5, price: 3, data: null, recipient: 'business' }

// The controller keeps `formState`; this harness does the same merge so the form is driven the way the page drives it.
let latest
const Harness = ({ spies, ...props }) => {
  const [formState, setFormState] = useState({ loading: false, changes: {}, error: null })
  latest = formState
  const handleChangeFormState = changes => setFormState(prev => ({ ...prev, changes: { ...prev.changes, ...changes } }))
  const handleChangeInput = event => handleChangeFormState({ [event.target.name]: event.target.value })
  return (
    <DriverGroupDeliveryZoneInformation
      formState={formState}
      handleChangeFormState={handleChangeFormState}
      handleChangeInput={handleChangeInput}
      handleUpdateDriverGroupDeliveryZone={spies.update}
      handleAddDriverGroupDeliveryZone={spies.add}
      handleUploadKmlFiles={vi.fn()}
      driverGroupsZones={[]}
      {...props}
    />
  )
}

const setup = (props = {}) => {
  const spies = { update: vi.fn(), add: vi.fn() }
  renderWithProviders(<Harness spies={spies} {...props} />)
  return spies
}

const lastMap = () => state.map.mock.calls.at(-1)[0]
const radiusField = () => screen.getByRole('textbox', { name: /^Radius/ })
const centerSwitch = () => screen.getByRole('switch', { name: 'Center on each store' })

const save = async () => {
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^(Save|Add)$/ })) })
}

beforeEach(() => {
  state.apiKey = 'key-1'
  state.sdk = { status: 'ready', generation: 0 }
  useGoogleMapsSdk.mockClear()
  state.map.mockClear()
})

afterEach(() => { vi.restoreAllMocks() })

describe('zone map in P/MapFrame (M-DG27)', () => {
  it('without an API key shows the MapFrame notice with the key message instead of a bare error, and no Clear', () => {
    state.apiKey = ''
    state.sdk = { status: 'error', generation: 0 }
    setup({ zone: polygonZone })
    const region = screen.getByRole('region', { name: 'Delivery zone map' })
    expect(region).toHaveAttribute('data-state', 'unavailable')
    expect(within(region).getByRole('status')).toHaveTextContent('Map unavailable')
    expect(within(region).getByRole('status')).toHaveTextContent('Google Maps api key is required')
    expect(screen.queryByTestId('zone-map')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
  })

  it('without a key the other fields still save', async () => {
    state.apiKey = ''
    state.sdk = { status: 'error', generation: 0 }
    const spies = setup({ zone: polygonZone })
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '9' } })
    await save()
    await waitFor(() => expect(spies.update).toHaveBeenCalledTimes(1))
  })

  it('when the SDK fails the notice says the other fields can still be saved, and there is no Clear', () => {
    state.sdk = { status: 'error', generation: 0 }
    setup({ zone: polygonZone })
    const region = screen.getByRole('region', { name: 'Delivery zone map' })
    expect(region).toHaveAttribute('data-state', 'unavailable')
    expect(within(region).getByRole('status')).toHaveTextContent('You can still save the other fields. Shapes can be drawn when the map loads.')
    expect(screen.queryByTestId('zone-map')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
  })

  it('while the SDK loads the frame is there but neither the map nor Clear is mounted', () => {
    state.sdk = { status: 'loading', generation: 0 }
    setup({ zone: polygonZone })
    expect(screen.getByRole('region', { name: 'Delivery zone map' })).toHaveAttribute('data-state', 'ready')
    expect(screen.queryByTestId('zone-map')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
  })

  it('with the SDK ready mounts the map and Clear shape inside the frame; Clear clears the shape', async () => {
    setup({ zone: polygonZone })
    const map = await screen.findByTestId('zone-map')
    const region = screen.getByRole('region', { name: 'Delivery zone map' })
    expect(region).toContainElement(map)
    const clear = within(region).getByRole('button', { name: 'Clear shape' })
    expect(map).toHaveAttribute('data-clear', 'false')
    fireEvent.click(clear)
    await waitFor(() => expect(screen.getByTestId('zone-map')).toHaveAttribute('data-clear', 'true'))
  })

  it('asks the SDK loader for the map only when the type draws on a map', async () => {
    setup({ zone: everywhereZone })
    expect(screen.queryByRole('region', { name: 'Delivery zone map' })).toBeNull()
    expect(useGoogleMapsSdk).toHaveBeenLastCalledWith(undefined)
  })

  it('the everywhere type has no map and no Clear', () => {
    setup({ zone: everywhereZone })
    expect(screen.queryByRole('region', { name: 'Delivery zone map' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
  })
})

describe('saving a zone whose shape was not touched (M-DG39)', () => {
  it('changing only the fee of a polygon saves with the shape it already has', async () => {
    const spies = setup({ zone: polygonZone })
    await screen.findByTestId('zone-map')
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '9' } })
    await save()
    await waitFor(() => expect(spies.update).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('changing only the fee of a polygon also saves without a map', async () => {
    state.apiKey = ''
    state.sdk = { status: 'error', generation: 0 }
    const spies = setup({ zone: polygonZone })
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '9' } })
    await save()
    await waitFor(() => expect(spies.update).toHaveBeenCalledTimes(1))
  })

  it('an everywhere zone saves without a map (as before)', async () => {
    const spies = setup({ zone: everywhereZone })
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '9' } })
    await save()
    await waitFor(() => expect(spies.update).toHaveBeenCalledTimes(1))
  })

  it('changing the type without drawing the new shape still warns and does not save', async () => {
    const spies = setup({ zone: polygonZone })
    await screen.findByTestId('zone-map')
    pickType('Circle')
    await save()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Draw a polygon or a circle on the map.')
    expect(spies.update).not.toHaveBeenCalled()
  })

  it('clearing the shape of an existing polygon and saving still warns instead of wiping it', async () => {
    const spies = setup({ zone: polygonZone })
    await screen.findByTestId('zone-map')
    fireEvent.click(screen.getByRole('button', { name: 'Clear shape' }))
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '9' } })
    await save()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Draw a polygon or a circle on the map.')
    expect(spies.update).not.toHaveBeenCalled()
  })

  it('a new zone with no shape still warns and is not added', async () => {
    const spies = setup({ zone: undefined })
    await screen.findByTestId('zone-map')
    fireEvent.change(screen.getByLabelText('Name'), { target: { name: 'name', value: 'North' } })
    fireEvent.change(screen.getByLabelText('Minimum purchase'), { target: { name: 'minimum', value: '1' } })
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '2' } })
    await save()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Draw a polygon or a circle on the map.')
    expect(spies.add).not.toHaveBeenCalled()
  })
})

describe('onDirtyChange', () => {
  it('reports whether the form has unsaved changes and clears it on unmount', async () => {
    const onDirtyChange = vi.fn()
    const { unmount } = renderWithProviders(<Harness spies={{ update: vi.fn(), add: vi.fn() }} zone={polygonZone} onDirtyChange={onDirtyChange} />)
    expect(onDirtyChange).toHaveBeenLastCalledWith(false)
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '9' } })
    expect(onDirtyChange).toHaveBeenLastCalledWith(true)
    unmount()
    expect(onDirtyChange).toHaveBeenLastCalledWith(false)
  })
})

describe('DriverGroupDeliveryZoneInformation type select', () => {
  it('is a Product select named Type that shows the zone type and sends the number', async () => {
    const spies = { update: vi.fn(), add: vi.fn() }
    const formState = { loading: false, changes: {}, error: null }
    const handleChangeFormState = vi.fn()
    renderWithProviders(
      <DriverGroupDeliveryZoneInformation
        zone={polygonZone}
        formState={formState}
        handleChangeFormState={handleChangeFormState}
        handleChangeInput={vi.fn()}
        handleUpdateDriverGroupDeliveryZone={spies.update}
        handleAddDriverGroupDeliveryZone={spies.add}
        handleUploadKmlFiles={vi.fn()}
      />
    )
    const trigger = screen.getByRole('combobox', { name: /^Type/ })
    expect(trigger).toHaveTextContent('Polygon')
    pickType('Everywhere')
    expect(handleChangeFormState).toHaveBeenCalledWith({ type: 4 })
  })
})

describe('the types of the zone (type 5 «distance based» is not offered any more)', () => {
  it('offers circle, polygon and everywhere, and not distance based', () => {
    setup({ zone: polygonZone })
    fireEvent.click(screen.getByRole('combobox', { name: /^Type/ }))
    expect(screen.getAllByRole('option')).toHaveLength(3)
    for (const name of ['Circle', 'Polygon', 'Everywhere']) expect(screen.getByRole('option', { name })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Distance based' })).toBeNull()
  })

  it('a new zone never asks for a distance from the store', () => {
    setup({ zone: undefined })
    expect(screen.queryByLabelText('Distance from store')).toBeNull()
    expect(screen.queryByRole('switch')).toBeNull()
  })
})

describe('a circle centered on each store', () => {
  it('only a circle has the switch; the radius shows once it is on', () => {
    setup({ zone: circleZone, drivergroup: GROUP })
    expect(centerSwitch()).toHaveAttribute('aria-checked', 'false')
    expect(screen.queryByRole('textbox', { name: /^Radius/ })).toBeNull()
    cleanup()
    setup({ zone: polygonZone, drivergroup: GROUP })
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('creating one sends type 1, circle_center business and the typed radius in km, centered on the first store with a location', async () => {
    const user = userEvent.setup()
    const spies = setup({ zone: undefined, drivergroup: GROUP })
    await screen.findByTestId('zone-map')
    fireEvent.change(screen.getByLabelText('Name'), { target: { name: 'name', value: 'Near' } })
    fireEvent.change(screen.getByLabelText('Minimum purchase'), { target: { name: 'minimum', value: '1' } })
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '2' } })
    pickType('Circle')
    await user.click(centerSwitch())
    expect(centerSwitch()).toHaveAttribute('aria-checked', 'true')
    await user.type(radiusField(), '5')
    await save()
    await waitFor(() => expect(spies.add).toHaveBeenCalledTimes(1))
    expect(latest.changes).toEqual({
      name: 'Near',
      minimum: '1',
      price: '2',
      type: 1,
      circle_center: 'business',
      data: { center: STORES[0], radio: 5 }
    })
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('without a store with a location the center is the map center, which the API needs', async () => {
    const user = userEvent.setup()
    const spies = setup({ zone: undefined, drivergroup: { id: 4, business: [{ id: 2, location: null }] } })
    fireEvent.change(screen.getByLabelText('Name'), { target: { name: 'name', value: 'Near' } })
    fireEvent.change(screen.getByLabelText('Minimum purchase'), { target: { name: 'minimum', value: '1' } })
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '2' } })
    pickType('Circle')
    await user.click(centerSwitch())
    await user.type(radiusField(), '2.5')
    await save()
    await waitFor(() => expect(spies.add).toHaveBeenCalledTimes(1))
    expect(latest.changes.data).toEqual({ center: DEFAULT_CENTER, radio: 2.5 })
    expect(latest.changes.circle_center).toBe('business')
  })

  it('without a radius it is not saved, and the radius field says why', async () => {
    const user = userEvent.setup()
    const spies = setup({ zone: undefined, drivergroup: GROUP })
    fireEvent.change(screen.getByLabelText('Name'), { target: { name: 'name', value: 'Near' } })
    fireEvent.change(screen.getByLabelText('Minimum purchase'), { target: { name: 'minimum', value: '1' } })
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '2' } })
    pickType('Circle')
    await user.click(centerSwitch())
    await save()
    expect(spies.add).not.toHaveBeenCalled()
    expect(radiusField()).toHaveAccessibleDescription('Enter a radius greater than 0.')
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('the map draws a circle around each store with a location, from the typed radius, and cannot be edited as a shape', async () => {
    const user = userEvent.setup()
    setup({ zone: undefined, drivergroup: GROUP })
    await screen.findByTestId('zone-map')
    pickType('Circle')
    await user.click(centerSwitch())
    await user.type(radiusField(), '5')
    await waitFor(() => expect(lastMap().type).toBe(5))
    expect(lastMap().storeLocations).toEqual(STORES)
    expect(lastMap().location).toEqual(STORES[0])
    expect(lastMap().data).toEqual({ distance: 5, unit: 'km' })
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
    // what the map reports of those circles is not the shape of the zone
    act(() => { lastMap().handleData({ distance: 5.0001, unit: 'km' }) })
    expect(latest.changes.data).toEqual({ center: STORES[0], radio: 5 })
  })

  it('a zone the API already converted (type 1 + circle_center business) opens with the switch on and its radius', async () => {
    const onDirtyChange = vi.fn()
    const spies = setup({ zone: convertedZone, drivergroup: GROUP, onDirtyChange })
    expect(centerSwitch()).toHaveAttribute('aria-checked', 'true')
    expect(radiusField()).toHaveValue('3.2')
    expect(screen.getByRole('combobox', { name: /^Type/ })).toHaveTextContent('Circle')
    await screen.findByTestId('zone-map')
    expect(lastMap().type).toBe(5)
    expect(lastMap().data).toEqual({ distance: 3.2, unit: 'km' })
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
    expect(onDirtyChange).toHaveBeenLastCalledWith(false)
    // saving the fee alone changes nothing of the shape: no conversion goes with it
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '9' } })
    await save()
    await waitFor(() => expect(spies.update).toHaveBeenCalledTimes(1))
    expect(spies.update).toHaveBeenCalledWith()
    expect(latest.changes).toEqual({ price: '9' })
  })

  it('a fixed circle opens with the switch off', () => {
    setup({ zone: { ...circleZone, circle_center: 'fixed' }, drivergroup: GROUP })
    expect(centerSwitch()).toHaveAttribute('aria-checked', 'false')
  })

  it('turning the switch on keeps the drawn radius and moves the center to the first store; Clear shape goes away', async () => {
    const user = userEvent.setup()
    setup({ zone: circleZone, drivergroup: GROUP })
    await screen.findByTestId('zone-map')
    expect(screen.getByRole('button', { name: 'Clear shape' })).toBeInTheDocument()
    await user.click(centerSwitch())
    expect(latest.changes).toEqual({ circle_center: 'business', data: { center: STORES[0], radio: 4 } })
    expect(radiusField()).toHaveValue('4')
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
  })

  it('turning it off sends fixed, keeps the radius, and gives the map a circle to move again', async () => {
    const user = userEvent.setup()
    setup({ zone: convertedZone, drivergroup: GROUP })
    await screen.findByTestId('zone-map')
    await user.click(centerSwitch())
    expect(latest.changes).toEqual({ circle_center: 'fixed', data: { center: { lat: 10, lng: 20 }, radio: 3.2 } })
    await waitFor(() => expect(lastMap().type).toBe(1))
    expect(screen.queryByRole('textbox', { name: /^Radius/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Clear shape' })).toBeInTheDocument()
  })

  it('turning it off with no radius typed leaves the circle to be drawn', async () => {
    const user = userEvent.setup()
    const spies = setup({ zone: undefined, drivergroup: GROUP })
    pickType('Circle')
    await user.click(centerSwitch())
    await user.click(centerSwitch())
    expect(latest.changes.circle_center).toBe('fixed')
    expect(latest.changes.data).toBeNull()
    fireEvent.change(screen.getByLabelText('Name'), { target: { name: 'name', value: 'Near' } })
    fireEvent.change(screen.getByLabelText('Minimum purchase'), { target: { name: 'minimum', value: '1' } })
    fireEvent.change(screen.getByLabelText('Delivery fee'), { target: { name: 'price', value: '2' } })
    await save()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Draw a polygon or a circle on the map.')
    expect(spies.add).not.toHaveBeenCalled()
  })

  it('typing another radius keeps the center and the zone is saved with it', async () => {
    const user = userEvent.setup()
    const spies = setup({ zone: convertedZone, drivergroup: GROUP })
    await user.clear(radiusField())
    await user.type(radiusField(), '6.5')
    expect(latest.changes.data).toEqual({ center: { lat: 10, lng: 20 }, radio: 6.5 })
    await save()
    await waitFor(() => expect(spies.update).toHaveBeenCalledTimes(1))
  })

  it('leaving the circle for another shape gives the stores their own centers back', async () => {
    setup({ zone: convertedZone, drivergroup: GROUP })
    pickType('Polygon')
    expect(latest.changes.type).toBe(2)
    expect(latest.changes.circle_center).toBeNull()
    expect(screen.queryByRole('switch')).toBeNull()
  })
})
