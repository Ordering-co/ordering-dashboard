/* eslint-disable import/first */
import React, { useState } from 'react'
import { act, cleanup, configure, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// redesign stores 5.8 (2.3): the form of a delivery zone, the body of the SectionSplit detail. No react-hook-form: it
// validates on save (G3-20/G3-29 and the 5.8 decisions), the shape map lives in P/MapFrame (G3-30), the number fields are
// P/NumberField (G3-21), a foreign zone mounts the map as not editable (G3-19) and the form registers its leave guard.
// Delivery zone editor redesign: three panels (General, Coverage, Price: the tabs of the detail, which owns them and passes `section`)
// with one save bar, the shape as cards, a circle that follows each store, the distance pricing (fixed, base + per km, tiers) with its
// simulator, and the values of a zone shared by another store (inherited or only this store's). The real distancePricing module is
// used: what the form builds is what the API gets.
//
// All three panels stay mounted and only the one in front is shown. The Harness plays the part of the detail (it keeps the section and
// answers `onSectionChange`) and starts with Coverage in front, because the map is only drawn there. Most of the tests below look at
// the form as a whole, so they query hidden panels too (`defaultHidden`, set in beforeEach); the tests of the tabs at the end turn that
// off and see only what a person would.
const mocks = vi.hoisted(() => ({
  config: { google_maps_api_key: { value: 'key-1' } },
  sdk: { status: 'ready', generation: 0 },
  useGoogleMapsSdk: null,
  map: vi.fn(),
  useLeaveGuard: vi.fn(),
  registerCloseGuard: vi.fn(() => () => {}),
  session: { user: { level: 0 } }
}))
mocks.useGoogleMapsSdk = vi.fn(() => mocks.sdk)

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useUtils: () => [{ parseNumber: value => value }],
  useConfig: () => [{ configs: mocks.config }],
  useSession: () => [mocks.session],
  ExamineClick: ({ onFiles, childRef, accept }) => <input type='file' data-testid='kml-input' accept={accept} ref={childRef} onChange={event => onFiles(event.target.files)} />,
  BusinessZoneGoogleMaps: props => {
    mocks.map(props)
    return <div data-testid='zone-map' data-type={props.type} data-editable={String(props.disabled)} />
  }
}))
vi.mock('../../../../hooks/useGoogleMapsSdk', () => ({ useGoogleMapsSdk: (...args) => mocks.useGoogleMapsSdk(...args) }))
vi.mock('../../../Shared', () => ({
  RecipientSelect: ({ disabled, value }) => <div data-testid='recipient' data-disabled={String(!!disabled)} data-value={String(value)} />
}))
vi.mock('../../../Shared/Product', async (importOriginal) => ({
  ...(await importOriginal()),
  useLeaveGuard: (...args) => mocks.useLeaveGuard(...args),
  useSectionSplit: () => ({ registerCloseGuard: mocks.registerCloseGuard })
}))

import { BusinessDeliveryZoneInformation } from '..'

const polygon = [{ lat: 1, lng: 1 }, { lat: 1, lng: 2 }, { lat: 2, lng: 2 }]
const polygonZone = { id: 11, name: 'Downtown', type: 2, minimum: 5, price: 3, price_percentage: 0, data: polygon, recipient: 'business' }
const circleZone = { id: 21, name: 'Round', type: 1, minimum: 5, price: 3, price_percentage: 0, data: { center: { lat: 2, lng: 3 }, radio: 4 }, recipient: 'business' }
const perKm = { included_km: 5, rounding: 'per_started_km', tiers: [{ up_to_km: null, type: 'per_km', amount: 0.46 }] }
const tiered = {
  included_km: 3,
  rounding: 'proportional',
  tiers: [{ up_to_km: 8, type: 'per_km', amount: 0.5 }, { up_to_km: 12, type: 'fixed', amount: 3 }, { up_to_km: null, type: 'per_km', amount: 0.8 }]
}
const foreignZone = {
  ...polygonZone,
  id: 13,
  business_id: 5,
  business: { id: 5, name: 'Burger Town' },
  businesses: [{ id: 99 }],
  pivot: { business_id: 99, recipient: null },
  link: { price: null, minimum: null, price_percentage: null, recipient: null, distance_pricing: null, price_percentage_of: null }
}

let latest
let setSectionOf
// The controller keeps `formState`; this harness does the same merges (functional, and `error` cleared on every edit, G3-20).
const Harness = ({ spies, initial, section: initialSection = 'coverage', ...props }) => {
  const [formState, setFormState] = useState({ loading: false, changes: {}, error: null, ...initial })
  const [section, setSection] = useState(initialSection)
  latest = formState
  setSectionOf = setSection
  const handleChangeFormState = changes => setFormState(prev => ({ ...prev, error: null, changes: { ...prev.changes, ...changes } }))
  const handleChangeInput = event => handleChangeFormState({ [event.target.name]: event.target.value })
  // the controller puts a value of the link in the changes as any other (null gives it back to the zone)
  const handleChangeLinkValue = (key, value) => { spies.link(key, value); handleChangeFormState({ [key]: value }) }
  return (
    <BusinessDeliveryZoneInformation
      business={{ id: 5, address: 'Main St 1', location: { lat: 1, lng: 1 } }}
      businessZones={[]}
      formState={formState}
      handleChangeInput={handleChangeInput}
      handleChangeFormState={handleChangeFormState}
      handleChangeLinkValue={handleChangeLinkValue}
      handleDiscardChanges={() => { spies.discard(); setFormState({ loading: false, changes: {}, error: null }) }}
      handleUpdateBusinessDeliveryZone={spies.update}
      handleAddBusinessDeliveryZone={spies.add}
      handleUploadKmlFiles={vi.fn()}
      section={section}
      onSectionChange={name => { spies.section?.(name); setSection(name) }}
      onInvalidSectionsChange={names => spies.invalid?.(names)}
      {...props}
    />
  )
}

const setup = (props = {}, initial) => {
  const spies = { update: vi.fn(async () => ({ ok: true })), add: vi.fn(async () => ({ ok: true })), discard: vi.fn(), link: vi.fn(), section: vi.fn(), invalid: vi.fn() }
  const user = userEvent.setup()
  render(<Harness spies={spies} initial={initial} {...props} />)
  return { spies, user }
}

// the Product select: open the combobox named `name` and pick the option `option`
const pickOption = async (user, name, option) => {
  await user.click(screen.getByRole('combobox', { name }))
  const box = await screen.findByRole('listbox', { hidden: true })
  await user.click(within(box).getByRole('option', { name: option, hidden: true }))
}
const field = name => screen.getByRole('textbox', { name })
const saveButton = () => screen.getByRole('button', { name: /^(Save changes|Add delivery zone)$/ })
const guard = () => mocks.useLeaveGuard.mock.calls.at(-1)[0]

beforeEach(() => {
  configure({ defaultHidden: true })
  mocks.config = { google_maps_api_key: { value: 'key-1' } }
  mocks.sdk = { status: 'ready', generation: 0 }
  mocks.useGoogleMapsSdk.mockClear()
  mocks.map.mockClear()
  mocks.useLeaveGuard.mockClear()
  mocks.registerCloseGuard.mockClear()
  mocks.session = { user: { level: 0 } }
})

afterEach(() => {
  configure({ defaultHidden: false })
  cleanup()
  document.getElementById('app-modals')?.remove()
})

describe('errors (G3-20, decision Z5)', () => {
  it('shows what the API said once, in an alert notice, and does not bring it back while typing', async () => {
    const { user } = setup({ zone: polygonZone }, { error: ['Name already taken'] })
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent('Name already taken')
    await user.type(field(/Name/), 'x')
    expect(screen.queryByRole('alert')).toBeNull()
    await user.type(field(/Name/), 'y')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('joins a list of messages with spaces', () => {
    setup({ zone: polygonZone }, { error: ['First problem.', 'Second problem.'] })
    expect(screen.getByRole('alert')).toHaveTextContent('First problem. Second problem.')
  })

  it('a new zone without a shape says so in the same notice, and editing removes it', async () => {
    const { spies, user } = setup({}, { changes: { name: 'New', minimum: '1', price: '1' } })
    await user.click(saveButton())
    expect(spies.add).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Draw a polygon or a circle on the map.')
    await user.type(field(/Name/), 'x')
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('required fields', () => {
  it('shows each message in its field, focuses the first invalid one and does not call the API', async () => {
    const { spies, user } = setup({ zone: { ...polygonZone, name: '', minimum: '', price: '' } }, { changes: { recipient: 'platform' } })
    await user.click(saveButton())
    expect(spies.update).not.toHaveBeenCalled()
    const name = field(/Name/)
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAccessibleDescription('The name is required.')
    expect(field(/Minimum purchase/)).toHaveAttribute('aria-invalid', 'true')
    expect(field(/Minimum purchase/)).toHaveAccessibleDescription('The minimum purchase is required.')
    expect(field(/Delivery fee/)).toHaveAccessibleDescription('The delivery price is required.')
    await waitFor(() => expect(name).toHaveFocus())
  })

  it('a zero is a value, a blank name is not', async () => {
    const { spies, user } = setup({ zone: { ...polygonZone, name: '   ', minimum: 0, price: 0 } }, { changes: { recipient: 'platform' } })
    await user.click(saveButton())
    expect(spies.update).not.toHaveBeenCalled()
    expect(field(/Name/)).toHaveAttribute('aria-invalid', 'true')
    expect(field(/Minimum purchase/)).not.toHaveAttribute('aria-invalid', 'true')
    expect(field(/Delivery fee/)).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('a message goes away when its field is edited', async () => {
    const { user } = setup({ zone: { ...polygonZone, name: '' } }, { changes: { recipient: 'platform' } })
    await user.click(saveButton())
    expect(field(/Name/)).toHaveAttribute('aria-invalid', 'true')
    await user.type(field(/Name/), 'N')
    expect(field(/Name/)).not.toHaveAttribute('aria-invalid', 'true')
  })
})

describe('values sent to the API', () => {
  it('«1.5» in Price percentage is the number 1.5 (G3-21)', async () => {
    const { user } = setup({ zone: polygonZone })
    await user.clear(field(/Price percentage/))
    await user.type(field(/Price percentage/), '1.5')
    expect(latest.changes.price_percentage).toBe(1.5)
    expect(typeof latest.changes.price_percentage).toBe('number')
  })

  it('the minimum purchase and the delivery fee go as text, with decimals', async () => {
    const { user } = setup({ zone: polygonZone })
    await user.clear(field(/Minimum purchase/))
    await user.type(field(/Minimum purchase/), '12.5')
    await user.clear(field(/Delivery fee/))
    await user.type(field(/Delivery fee/), '3.25')
    expect(latest.changes.minimum).toBe('12.5')
    expect(latest.changes.price).toBe('3.25')
  })

  it('changing the type asks first when a shape is drawn, then sends the type and clears the shape', async () => {
    const { user } = setup({ zone: polygonZone })
    expect(screen.getAllByRole('radio', { hidden: false }).map(radio => radio.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
    await user.click(screen.getByRole('radio', { name: 'Circle' }))
    expect(latest.changes).toEqual({})
    await user.click(await screen.findByRole('button', { name: 'Change shape' }))
    expect(latest.changes.type).toBe(1)
    await waitFor(() => expect(latest.changes.data).toBeNull())
  })

  it('keeping the shape closes the question and changes nothing', async () => {
    const { user } = setup({ zone: polygonZone })
    await user.click(screen.getByRole('radio', { name: 'Everywhere' }))
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(latest.changes).toEqual({})
    expect(screen.getByRole('radio', { name: 'Polygon' })).toHaveAttribute('aria-checked', 'true')
  })

  it('a new zone with no shape drawn changes its type without asking', async () => {
    const { user } = setup({})
    await user.click(screen.getByRole('radio', { name: 'Circle' }))
    expect(latest.changes.type).toBe(1)
    expect(screen.queryByRole('button', { name: 'Change shape' })).toBeNull()
  })

  it('offers circle, polygon and everywhere, and not the legacy distance based type', () => {
    setup({ zone: polygonZone })
    expect(screen.getAllByRole('radio', { hidden: false }).map(radio => radio.textContent)).toEqual([
      expect.stringContaining('Circle'), expect.stringContaining('Polygon'), expect.stringContaining('Everywhere')
    ])
    expect(screen.queryByRole('radio', { name: /Distance based/ })).toBeNull()
  })

  it('Save runs the update for an existing zone and the add for a new one with a shape', async () => {
    const first = setup({ zone: polygonZone })
    // the save bar shows from the first change
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull()
    await first.user.type(field(/Name/), 'x')
    expect(saveButton()).toBeEnabled()
    await first.user.click(saveButton())
    expect(first.spies.update).toHaveBeenCalledTimes(1)
    expect(first.spies.add).not.toHaveBeenCalled()
    cleanup()
    const second = setup({}, { changes: { name: 'New', minimum: '1', price: '1', data: polygon } })
    await second.user.click(saveButton())
    expect(second.spies.add).toHaveBeenCalledTimes(1)
    expect(second.spies.update).not.toHaveBeenCalled()
  })

  it('an Everywhere zone needs no shape', async () => {
    const { spies, user } = setup({}, { changes: { name: 'All', minimum: '1', price: '1', type: 4 } })
    await user.click(saveButton())
    expect(spies.add).toHaveBeenCalledTimes(1)
  })
})

describe('the payload of the shape cards (lote C)', () => {
  it('choosing «Everywhere» leaves exactly { type: 4, data: null } (type as a number) in the changes, and Save updates the zone', async () => {
    const { spies, user } = setup({ zone: polygonZone })
    await user.click(screen.getByRole('radio', { name: 'Everywhere' }))
    await user.click(await screen.findByRole('button', { name: 'Change shape' }))
    expect(screen.getByRole('radio', { name: 'Everywhere' })).toHaveAttribute('aria-checked', 'true')
    await waitFor(() => expect(latest.changes).toEqual({ type: 4, data: null }))
    await user.click(saveButton())
    expect(spies.update).toHaveBeenCalledTimes(1)
    expect(spies.add).not.toHaveBeenCalled()
  })
})

describe('labels and units (G3-29)', () => {
  it('every field has its label joined to it and no fixed $0.00 or % markers', () => {
    setup({ zone: polygonZone })
    for (const name of [/Name/, /Minimum purchase/, /Delivery fee/, /Price percentage/, /Business address/]) {
      expect(field(name)).toBeInTheDocument()
    }
    expect(screen.getByRole('combobox', { name: /Percentage of/ })).toBeInTheDocument()
    for (const input of screen.getAllByRole('textbox')) {
      expect(input).not.toHaveAttribute('placeholder', '$0.00')
      expect(input).not.toHaveAttribute('placeholder', '%')
    }
  })

  it('the business address is read-only', () => {
    setup({ zone: polygonZone })
    expect(field(/Business address/)).toHaveAttribute('readonly')
    expect(field(/Business address/)).toHaveValue('Main St 1')
  })

  it('the radius says km, never undefined', async () => {
    mocks.config = { google_maps_api_key: { value: 'key-1' } }
    setup({ zone: circleZone })
    await screen.findByTestId('zone-map')
    expect(field(/Radius \(km\)/)).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('undefined')
    const info = mocks.map.mock.calls.at(-1)[0].infoContentString
    expect(info).toContain('Radius')
    expect(info).toContain('km')
    expect(info).not.toContain('undefined')
    expect(info).not.toContain('Radius:')
  })
})

describe('the map (G3-30, G3-19)', () => {
  it('mounts inside the frame with the SDK ready, with Clear shape, and without managedLifecycle', async () => {
    setup({ zone: polygonZone })
    const map = await screen.findByTestId('zone-map')
    const region = screen.getByRole('region', { name: 'Delivery zone map' })
    expect(region).toContainElement(map)
    expect(within(region).getByRole('button', { name: 'Clear shape' })).toBeInTheDocument()
    const props = mocks.map.mock.calls.at(-1)[0]
    expect(props.managedLifecycle).toBeUndefined()
    expect(props.apiKey).toBe('key-1')
    expect(props.isAddMode).toBe(false)
  })

  it('with the SDK in error shows the notice of the frame and not the map', async () => {
    mocks.sdk = { status: 'error', generation: 0 }
    setup({ zone: polygonZone })
    const region = screen.getByRole('region', { name: 'Delivery zone map' })
    expect(region).toHaveAttribute('data-state', 'unavailable')
    expect(within(region).getByRole('status')).toHaveTextContent('Map unavailable')
    expect(within(region).getByRole('status')).toHaveTextContent('You can still save the other fields. Shapes can be drawn when the map loads.')
    expect(screen.queryByTestId('zone-map')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
  })

  it('without an API key the notice says the key is required', () => {
    mocks.config = {}
    mocks.sdk = { status: 'error', generation: 0 }
    setup({ zone: polygonZone })
    expect(screen.getByRole('status')).toHaveTextContent('Google Maps api key is required')
    expect(screen.queryByTestId('zone-map')).toBeNull()
  })

  it('asks the SDK loader only when the type draws on a map', () => {
    setup({ zone: { ...polygonZone, type: 4, data: null } })
    expect(mocks.useGoogleMapsSdk).toHaveBeenLastCalledWith(undefined)
    expect(screen.queryByRole('region', { name: 'Delivery zone map' })).toBeNull()
  })

  it('while the SDK loads, neither the map nor Clear shape are mounted', () => {
    mocks.sdk = { status: 'loading', generation: 0 }
    setup({ zone: polygonZone })
    expect(screen.getByRole('region', { name: 'Delivery zone map' })).toHaveAttribute('data-state', 'ready')
    expect(screen.queryByTestId('zone-map')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
  })

  it('the map reporting the shape the zone was saved with is not a change; a different shape is', async () => {
    setup({ zone: polygonZone })
    await screen.findByTestId('zone-map')
    const { handleData } = mocks.map.mock.calls.at(-1)[0]
    act(() => { handleData(polygon.map(point => ({ ...point }))) })
    expect(latest.changes).toEqual({})
    expect(guard().dirty).toBe(false)
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull()
    act(() => { handleData([...polygon, { lat: 3, lng: 3 }]) })
    expect(latest.changes.data).toHaveLength(4)
    expect(guard().dirty).toBe(true)
  })

  it('a saved circle reported with the rounding of the map is not a change either', async () => {
    const circleZone = { ...polygonZone, id: 15, type: 1, data: { center: { lat: 1.5, lng: 2.5 }, radio: 1.23 } }
    setup({ zone: circleZone })
    await screen.findByTestId('zone-map')
    act(() => { mocks.map.mock.calls.at(-1)[0].handleData({ center: { lat: 1.5, lng: 2.5 }, radio: 1.2300000000000002 }) })
    expect(latest.changes).toEqual({})
  })

  it('does not draw the map while another tab of the detail is in front, and draws it again when it comes back', async () => {
    const spies = { update: vi.fn(), add: vi.fn(), discard: vi.fn() }
    const view = render(<Harness spies={spies} zone={polygonZone} />)
    await screen.findByTestId('zone-map')
    view.rerender(<Harness spies={spies} zone={polygonZone} active={false} />)
    expect(screen.queryByTestId('zone-map')).toBeNull()
    expect(screen.getByRole('region', { name: 'Delivery zone map' })).toBeInTheDocument()
    view.rerender(<Harness spies={spies} zone={polygonZone} />)
    expect(screen.getByTestId('zone-map')).toBeInTheDocument()
  })

  it('a circle centered on each store shows the map without Clear shape', async () => {
    setup({ zone: { ...circleZone, circle_center: 'business' } })
    await screen.findByTestId('zone-map')
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
  })

  it('a zone of mine mounts the map as editable (the `disabled` prop of the map means editable)', async () => {
    setup({ zone: polygonZone })
    await screen.findByTestId('zone-map')
    expect(mocks.map.mock.calls.at(-1)[0].disabled).toBe(true)
  })

  it('a zone of another store mounts the map as not editable and disables its name and type', async () => {
    setup({ zone: foreignZone })
    await screen.findByTestId('zone-map')
    expect(mocks.map.mock.calls.at(-1)[0].disabled).toBe(false)
    expect(screen.getByTestId('zone-map')).toHaveAttribute('data-editable', 'false')
    expect(field(/Name/)).toBeDisabled()
    expect(field(/^Type/)).toBeDisabled()
    expect(field(/^Type/)).toHaveValue('Polygon')
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
    expect(screen.getByTestId('recipient')).toHaveAttribute('data-disabled', 'true')
  })

  it('offers Upload KML for a new polygon or circle only', () => {
    setup({})
    expect(screen.getByRole('button', { name: 'Upload KML' })).toBeInTheDocument()
    cleanup()
    setup({ zone: polygonZone })
    expect(screen.queryByRole('button', { name: 'Upload KML' })).toBeNull()
  })
})

describe('the leave guard (decision 4)', () => {
  it('registers with the close guard of the split, clean at first', () => {
    setup({ zone: polygonZone })
    expect(guard().registerCloseGuard).toBe(mocks.registerCloseGuard)
    expect(guard().dirty).toBe(false)
  })

  it('is dirty with the number of pending keys', async () => {
    const { user } = setup({ zone: polygonZone })
    await user.type(field(/Name/), 'x')
    await user.clear(field(/Minimum purchase/))
    await user.type(field(/Minimum purchase/), '9')
    expect(guard().dirty).toBe(true)
    expect(guard().count).toBe(2)
  })

  it('save validates and answers { ok: false } without calling the API when something is missing', async () => {
    const { spies, user } = setup({ zone: { ...polygonZone, name: '' } }, { changes: { recipient: 'platform' } })
    let result
    await act(async () => { result = await guard().save() })
    expect(result).toEqual({ ok: false })
    expect(spies.update).not.toHaveBeenCalled()
    expect(field(/Name/)).toHaveAttribute('aria-invalid', 'true')
    await user.type(field(/Name/), 'Fixed')
    await act(async () => { result = await guard().save() })
    expect(result).toEqual({ ok: true })
    expect(spies.update).toHaveBeenCalledTimes(1)
  })

  it('save of a new zone adds it and gives back the answer of the add', async () => {
    const { spies } = setup({}, { changes: { name: 'New', minimum: '1', price: '1', data: polygon } })
    spies.add.mockResolvedValueOnce({ ok: false, error: ['Nope'] })
    let result
    await act(async () => { result = await guard().save() })
    expect(result).toEqual({ ok: false, error: ['Nope'] })
    expect(spies.add).toHaveBeenCalledTimes(1)
  })

  it('save of a new zone without a shape answers { ok: false } and shows the notice', async () => {
    setup({}, { changes: { name: 'New', minimum: '1', price: '1' } })
    let result
    await act(async () => { result = await guard().save() })
    expect(result).toEqual({ ok: false })
    expect(screen.getByRole('alert')).toHaveTextContent('Draw a polygon or a circle on the map.')
  })

  it('discard drops the pending changes through the controller', async () => {
    const { spies, user } = setup({ zone: polygonZone })
    await user.type(field(/Name/), 'x')
    expect(guard().dirty).toBe(true)
    await act(async () => { guard().discard() })
    expect(spies.discard).toHaveBeenCalledTimes(1)
    expect(guard().dirty).toBe(false)
    expect(field(/Name/)).toHaveValue('Downtown')
  })
})

describe('the circle: center on each store and radius', () => {
  const lastMap = () => mocks.map.mock.calls.at(-1)[0]

  it('shows the switch and the radius for a circle only', () => {
    setup({ zone: circleZone })
    expect(screen.getByRole('switch', { name: 'Center on each store' })).toHaveAttribute('aria-checked', 'false')
    expect(field(/Radius/)).toHaveValue('4')
    cleanup()
    setup({ zone: polygonZone })
    expect(screen.queryByRole('switch', { name: 'Center on each store' })).toBeNull()
    expect(screen.queryByRole('textbox', { name: /Radius/ })).toBeNull()
  })

  it('the switch sends circle_center, keeps the radius and a center, and the map draws a circle around the store', async () => {
    const { user } = setup({ zone: circleZone })
    await screen.findByTestId('zone-map')
    await user.click(screen.getByRole('switch', { name: 'Center on each store' }))
    expect(latest.changes).toEqual({ circle_center: 'business', data: { center: { lat: 1, lng: 1 }, radio: 4 } })
    await waitFor(() => expect(lastMap().type).toBe(5))
    expect(lastMap().data).toEqual({ distance: 4, unit: 'km' })
    expect(lastMap().disabled).toBe(true)
    // what the map reports of that circle is not the shape of the zone
    act(() => { lastMap().handleData({ distance: 4.0000001, unit: 'km' }) })
    expect(latest.changes.data).toEqual({ center: { lat: 1, lng: 1 }, radio: 4 })
    expect(screen.queryByRole('button', { name: 'Clear shape' })).toBeNull()
  })

  it('the switch off gives the circle a fixed center you move on the map', async () => {
    const stored = { ...circleZone, circle_center: 'business', data: { center: { lat: 1, lng: 1 }, radio: 4 } }
    const { user } = setup({ zone: stored })
    expect(screen.getByRole('switch', { name: 'Center on each store' })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('switch', { name: 'Center on each store' }))
    expect(latest.changes.circle_center).toBe('fixed')
    expect(latest.changes.data).toEqual({ center: { lat: 1, lng: 1 }, radio: 4 })
    await waitFor(() => expect(lastMap().type).toBe(1))
    expect(screen.getByRole('button', { name: 'Clear shape' })).toBeInTheDocument()
  })

  it('typing the radius updates data.radio, keeps the center, and the map gets the new radius', async () => {
    const { user } = setup({ zone: circleZone })
    await screen.findByTestId('zone-map')
    await user.clear(field(/Radius/))
    await user.type(field(/Radius/), '6.5')
    expect(latest.changes.data).toEqual({ center: { lat: 2, lng: 3 }, radio: 6.5 })
    expect(lastMap().data.radio).toBe(6.5)
  })

  it('a radius dragged on the map shows in the field', async () => {
    setup({ zone: circleZone })
    await screen.findByTestId('zone-map')
    act(() => { lastMap().handleData({ center: { lat: 2, lng: 3 }, radio: 9 }) })
    expect(field(/Radius/)).toHaveValue('9')
  })

  it('a circle without a radius cannot be saved', async () => {
    const { spies, user } = setup({ zone: circleZone })
    await user.clear(field(/Radius/))
    await user.click(saveButton())
    expect(spies.update).not.toHaveBeenCalled()
    expect(field(/Radius/)).toHaveAccessibleDescription('Enter a radius greater than 0.')
  })

  it('leaving the circle for another shape gives the stores their own centers back', async () => {
    const stored = { ...circleZone, circle_center: 'business' }
    const { user } = setup({ zone: stored })
    await user.click(screen.getByRole('radio', { name: 'Polygon' }))
    await user.click(await screen.findByRole('button', { name: 'Change shape' }))
    expect(latest.changes.type).toBe(2)
    expect(latest.changes.circle_center).toBeNull()
  })
})

describe('the price: fixed, base + per km and tiers', () => {
  const modeButton = name => screen.getByRole('button', { name })

  it('starts as Fixed with just the delivery fee, for a zone with no distance pricing', () => {
    setup({ zone: polygonZone })
    expect(modeButton('Fixed')).toHaveAttribute('aria-pressed', 'true')
    expect(field(/Delivery fee/)).toHaveValue('3')
    expect(screen.queryByRole('textbox', { name: /Includes up to/ })).toBeNull()
    expect(screen.queryByText(/straight line/)).toBeNull()
  })

  it('opens a zone with a per km pricing in Base + per km, and one with tiers in By tiers', () => {
    setup({ zone: { ...polygonZone, distance_pricing: perKm } })
    expect(modeButton('Base + per km')).toHaveAttribute('aria-pressed', 'true')
    expect(field(/Base price/)).toHaveValue('3')
    expect(field(/Includes up to/)).toHaveValue('5')
    expect(field(/Then, per km/)).toHaveValue('0.46')
    cleanup()
    setup({ zone: { ...polygonZone, distance_pricing: tiered } })
    expect(modeButton('By tiers')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByRole('group', { name: /^Tier \d$/ })).toHaveLength(3)
  })

  it('Base + per km builds the pricing from what is typed, and the rounding is chosen', async () => {
    const { user } = setup({ zone: polygonZone })
    await user.click(modeButton('Base + per km'))
    expect(latest.changes.distance_pricing).toEqual({ included_km: 0, rounding: 'per_started_km', tiers: [{ up_to_km: null, type: 'per_km', amount: null }] })
    await user.clear(field(/Includes up to/))
    await user.type(field(/Includes up to/), '5')
    await user.type(field(/Then, per km/), '0.46')
    expect(latest.changes.distance_pricing).toEqual(perKm)
    await user.click(screen.getByRole('radio', { name: 'Proportional' }))
    expect(latest.changes.distance_pricing.rounding).toBe('proportional')
    expect(screen.getByText(/Per started km: at 5.2 km with 5 km included/)).toBeInTheDocument()
  })

  it('Fixed sends null for a zone that had a pricing', async () => {
    const { user } = setup({ zone: { ...polygonZone, distance_pricing: perKm } })
    await user.click(modeButton('Fixed'))
    expect(latest.changes.distance_pricing).toBeNull()
    expect(field(/Delivery fee/)).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: /Then, per km/ })).toBeNull()
  })

  it('going back to Fixed leaves no pricing', async () => {
    const { user } = setup({ zone: polygonZone })
    await user.click(modeButton('Base + per km'))
    await user.click(modeButton('Fixed'))
    expect(latest.changes.distance_pricing).toBeNull()
  })

  it('offers the pricing modes for Everywhere', () => {
    setup({ zone: { ...polygonZone, type: 4, data: null } })
    expect(modeButton('By tiers')).toBeInTheDocument()
  })

  it('By tiers starts with one open tier and Add tier puts a new one before it', async () => {
    const { user } = setup({ zone: polygonZone })
    await user.click(modeButton('By tiers'))
    expect(latest.changes.distance_pricing).toEqual({ included_km: 0, rounding: 'per_started_km', tiers: [{ up_to_km: null, type: 'per_km', amount: null }] })
    const first = screen.getByRole('group', { name: 'Tier 1' })
    expect(within(first).getByRole('textbox', { name: 'To' })).toHaveValue('and beyond')
    await user.click(screen.getByRole('button', { name: 'Add tier' }))
    expect(latest.changes.distance_pricing.tiers).toEqual([
      { up_to_km: null, type: 'per_km', amount: null },
      { up_to_km: null, type: 'per_km', amount: null }
    ])
    const second = screen.getByRole('group', { name: 'Tier 2' })
    expect(within(second).getByRole('textbox', { name: 'To' })).toHaveValue('and beyond')
    expect(within(screen.getByRole('group', { name: 'Tier 1' })).getByRole('textbox', { name: /^To \(km\)/ })).toBeInTheDocument()
  })

  it('edits a tier: the end, the kind of charge and the amount, and shows where each one starts', async () => {
    const { user } = setup({ zone: { ...polygonZone, distance_pricing: tiered } })
    const second = screen.getByRole('group', { name: 'Tier 2' })
    expect(within(second).getByRole('textbox', { name: 'From' })).toHaveValue('8 km')
    expect(within(screen.getByRole('group', { name: 'Tier 1' })).getByRole('textbox', { name: 'From' })).toHaveValue('3 km')
    await user.clear(within(second).getByRole('textbox', { name: /^To/ }))
    await user.type(within(second).getByRole('textbox', { name: /^To/ }), '14')
    expect(latest.changes.distance_pricing.tiers[1]).toMatchObject({ up_to_km: 14 })
    const first = screen.getByRole('group', { name: 'Tier 1' })
    await user.click(within(first).getByRole('combobox', { name: /Charge/ }))
    await user.click(within(await screen.findByRole('listbox', { hidden: true })).getByRole('option', { name: 'Fixed', hidden: true }))
    expect(latest.changes.distance_pricing.tiers[0].type).toBe('fixed')
    expect(within(first).getByRole('textbox', { name: 'Fixed amount' })).toBeInTheDocument()
  })

  it('removes a tier, but the open one has no remove button', async () => {
    const { user } = setup({ zone: { ...polygonZone, distance_pricing: tiered } })
    expect(within(screen.getByRole('group', { name: 'Tier 3' })).queryByRole('button', { name: /Remove/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Remove tier 2' }))
    expect(latest.changes.distance_pricing.tiers).toEqual([tiered.tiers[0], tiered.tiers[2]])
    expect(screen.getAllByRole('group', { name: /^Tier \d$/ })).toHaveLength(2)
  })

  it('stops at 10 tiers', async () => {
    const many = { included_km: 0, rounding: 'proportional', tiers: [...Array.from({ length: 9 }, (_, i) => ({ up_to_km: i + 1, type: 'per_km', amount: 1 })), { up_to_km: null, type: 'per_km', amount: 1 }] }
    setup({ zone: { ...polygonZone, distance_pricing: many } })
    expect(screen.getByRole('button', { name: 'Add tier' })).toBeDisabled()
    expect(screen.getByText('A zone can have up to 10 tiers.')).toBeInTheDocument()
  })

  it('warns, without blocking, when a longer distance costs less', async () => {
    const decreasing = { included_km: 0, rounding: 'proportional', tiers: [{ up_to_km: 10, type: 'per_km', amount: 1 }, { up_to_km: 15, type: 'fixed', amount: 5 }, { up_to_km: null, type: 'per_km', amount: 1 }] }
    const { spies, user } = setup({ zone: { ...polygonZone, distance_pricing: decreasing } }, { changes: { name: 'Downtown 2' } })
    expect(screen.getByText(/A longer distance costs less than a shorter one/)).toBeInTheDocument()
    await user.click(saveButton())
    expect(spies.update).toHaveBeenCalledTimes(1)
    cleanup()
    setup({ zone: { ...polygonZone, distance_pricing: tiered } })
    expect(screen.queryByText(/A longer distance costs less/)).toBeNull()
  })

  it('shows what is wrong with the tiers in their fields and in the summary, and does not save', async () => {
    const wrong = { included_km: 5, rounding: 'per_started_km', tiers: [{ up_to_km: 4, type: 'per_km', amount: 1 }, { up_to_km: null, type: 'per_km', amount: null }] }
    const { spies, user } = setup({ zone: { ...polygonZone, distance_pricing: wrong } }, { changes: { name: 'Downtown 2' } })
    await user.click(saveButton())
    expect(spies.update).not.toHaveBeenCalled()
    const first = screen.getByRole('group', { name: 'Tier 1' })
    expect(within(first).getByRole('textbox', { name: /^To/ })).toHaveAccessibleDescription('The first price range must end after the included km.')
    expect(within(screen.getByRole('group', { name: 'Tier 2' })).getByRole('textbox', { name: 'Amount per km' })).toHaveAccessibleDescription('Enter an amount.')
    const summary = screen.getAllByRole('alert').find(node => node.className.includes('odc-bdzi-summary'))
    expect(summary).toHaveTextContent('Fix 2 fields to save.')
    expect(summary).toHaveTextContent('Distance pricing: The first price range must end after the included km.')
  })

  it('a pricing with no amount cannot be saved from Base + per km', async () => {
    const { spies, user } = setup({ zone: polygonZone })
    await user.click(modeButton('Base + per km'))
    await user.click(saveButton())
    expect(spies.update).not.toHaveBeenCalled()
    expect(field(/Then, per km/)).toHaveAccessibleDescription('Enter an amount.')
  })
})

describe('the simulator', () => {
  const priced = { ...polygonZone, price: 3.32, distance_pricing: perKm }

  it('explains a distance: 3.32 + 3 × 0.46 = 4.70 at 7.9 km (5 km included, per started km)', () => {
    setup({ zone: priced })
    expect(screen.getByText('At 7.9 km: 3.32 + 3 × 0.46 = 4.70')).toBeInTheDocument()
    expect(screen.getByText('Distance is measured in a straight line from the store.')).toBeInTheDocument()
  })

  it('follows the distance that is typed', async () => {
    const { user } = setup({ zone: priced })
    const input = screen.getByRole('textbox', { name: /Try a distance/ })
    await user.clear(input)
    await user.type(input, '5.2')
    expect(screen.getByText('At 5.2 km: 3.32 + 1 × 0.46 = 3.78')).toBeInTheDocument()
    await user.clear(input)
    await user.type(input, '4')
    expect(screen.getByText('At 4 km: 3.32 (no distance surcharge)')).toBeInTheDocument()
  })

  it('explains a pricing with tiers', () => {
    setup({ zone: { ...polygonZone, price: 3, distance_pricing: tiered } })
    // 7.9 km: 4.9 km beyond the included 3, proportional, in the first tier of 5 km: 4.9 × 0.5 = 2.45
    expect(screen.getByText('At 7.9 km: 3.00 + 4.9 × 0.50 = 5.45')).toBeInTheDocument()
  })

  it('adds the percentage of the subtotal or of the total', () => {
    setup({ zone: { ...priced, price_percentage: 5 } })
    expect(screen.getByText('At 7.9 km: 3.32 + 3 × 0.46 = 4.70 + 5% of subtotal')).toBeInTheDocument()
    cleanup()
    setup({ zone: { ...priced, price_percentage: 5, price_percentage_of: 'total' } })
    expect(screen.getByText('At 7.9 km: 3.32 + 3 × 0.46 = 4.70 + 5% of total')).toBeInTheDocument()
  })

  it('is not drawn while the fee is fixed', () => {
    setup({ zone: polygonZone })
    expect(screen.queryByRole('textbox', { name: /Try a distance/ })).toBeNull()
  })
})

describe('the percentage and what it is a percentage of', () => {
  it('shows Subtotal when the zone says nothing', () => {
    setup({ zone: polygonZone })
    expect(screen.getByRole('combobox', { name: /Percentage of/ })).toHaveAccessibleName('Percentage of Subtotal')
  })

  it('choosing Total sends price_percentage_of', async () => {
    const { user } = setup({ zone: polygonZone })
    await pickOption(user, /Percentage of/, 'Total')
    expect(latest.changes).toEqual({ price_percentage_of: 'total' })
    expect(screen.getByRole('combobox', { name: /Percentage of/ })).toHaveAccessibleName('Percentage of Total')
  })

  it('opens with the saved base', () => {
    setup({ zone: { ...polygonZone, price_percentage: 3, price_percentage_of: 'total' } })
    expect(screen.getByRole('combobox', { name: /Percentage of/ })).toHaveAccessibleName('Percentage of Total')
  })
})

describe('a zone shared by another store', () => {
  const group = name => screen.getByRole('group', { name })
  const shared = { ...foreignZone, minimum: 10, price: 3, price_percentage: 2, recipient: 'business', distance_pricing: perKm }

  it('says who created it, keeps the name and the shape read only and has no shape cards', async () => {
    setup({ zone: shared })
    expect(screen.getByText('Shared · created by Burger Town')).toBeInTheDocument()
    expect(field(/Name/)).toBeDisabled()
    expect(screen.queryByRole('radio')).toBeNull()
    await screen.findByTestId('zone-map')
    expect(screen.getByTestId('zone-map')).toHaveAttribute('data-editable', 'false')
  })

  it('says only «Shared zone» when the owner has no name', () => {
    setup({ zone: { ...shared, business: undefined } })
    expect(screen.getByText('Shared zone')).toBeInTheDocument()
  })

  it('shows every value as inherited, read only, with the zone’s value', () => {
    setup({ zone: shared })
    for (const name of ['Minimum purchase', 'Base price', 'Price percentage', 'Recipient']) {
      expect(within(group(name)).getByText('Inherited')).toBeInTheDocument()
      expect(within(group(name)).getByRole('button', { name: 'Customize' })).toBeInTheDocument()
    }
    expect(within(group('Minimum purchase')).getByRole('textbox', { name: /Minimum purchase/ })).toHaveAttribute('readonly')
    expect(within(group('Minimum purchase')).getByRole('textbox', { name: /Minimum purchase/ })).toHaveValue('10')
    expect(screen.getByTestId('recipient')).toHaveAttribute('data-disabled', 'true')
  })

  it('Customize makes the value the store’s own and editable; Use the zone’s gives it back', async () => {
    const { spies, user } = setup({ zone: shared })
    await user.click(within(group('Minimum purchase')).getByRole('button', { name: 'Customize' }))
    expect(spies.link).toHaveBeenLastCalledWith('minimum', '10')
    expect(within(group('Minimum purchase')).getByText('Only this store')).toBeInTheDocument()
    const input = within(group('Minimum purchase')).getByRole('textbox', { name: /Minimum purchase/ })
    expect(input).not.toHaveAttribute('readonly')
    await user.clear(input)
    await user.type(input, '12.5')
    expect(spies.link).toHaveBeenLastCalledWith('minimum', '12.5')
    expect(latest.changes.minimum).toBe('12.5')
    await user.click(within(group('Minimum purchase')).getByRole('button', { name: 'Use the zone’s (10.00)' }))
    expect(spies.link).toHaveBeenLastCalledWith('minimum', null)
    expect(within(group('Minimum purchase')).getByText('Inherited')).toBeInTheDocument()
    expect(within(group('Minimum purchase')).getByRole('textbox', { name: /Minimum purchase/ })).toHaveValue('10')
  })

  it('a value the store already has of its own opens as «Only this store» with the zone’s value to go back to', () => {
    setup({ zone: { ...shared, link: { ...foreignZone.link, price: 2.5 } } })
    expect(within(group('Base price')).getByText('Only this store')).toBeInTheDocument()
    expect(within(group('Base price')).getByRole('textbox', { name: /Base price/ })).toHaveValue('2.5')
    expect(within(group('Base price')).getByRole('button', { name: 'Use the zone’s (3.00)' })).toBeInTheDocument()
  })

  it('the percentage and its base are customized and given back together', async () => {
    const { spies, user } = setup({ zone: { ...shared, price_percentage_of: 'total' } })
    await user.click(within(group('Price percentage')).getByRole('button', { name: 'Customize' }))
    expect(spies.link).toHaveBeenCalledWith('price_percentage', 2)
    expect(spies.link).toHaveBeenCalledWith('price_percentage_of', 'total')
    await user.click(within(group('Price percentage')).getByRole('button', { name: /^Use the zone’s/ }))
    expect(spies.link).toHaveBeenCalledWith('price_percentage', null)
    expect(spies.link).toHaveBeenCalledWith('price_percentage_of', null)
  })

  it('the recipient is customized with the zone’s and changed through the link', async () => {
    const { spies, user } = setup({ zone: { ...shared, recipient: 'platform' } })
    await user.click(within(group('Recipient')).getByRole('button', { name: 'Customize' }))
    expect(spies.link).toHaveBeenCalledWith('recipient', 'platform')
    expect(screen.getByTestId('recipient')).toHaveAttribute('data-disabled', 'false')
  })

  it('does not show the recipient to someone who cannot change it', () => {
    mocks.session = { user: { level: 3 } }
    setup({ zone: shared })
    expect(screen.queryByRole('group', { name: 'Recipient' })).toBeNull()
  })

  it('distance pricing: Like the zone, No surcharge or Own', async () => {
    const { spies, user } = setup({ zone: shared })
    const box = group('Distance pricing for this store')
    expect(within(box).getByRole('button', { name: 'Like the zone' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(box).getByText('Inherited')).toBeInTheDocument()
    expect(within(box).getByText('The zone charges 0.46 per km from 5 km.')).toBeInTheDocument()
    await user.click(within(box).getByRole('button', { name: 'No surcharge' }))
    expect(spies.link).toHaveBeenLastCalledWith('distance_pricing', { included_km: 0, tiers: [] })
    expect(within(box).getByText('Only this store')).toBeInTheDocument()
    expect(within(box).getByText('This store charges only the base price, at any distance.')).toBeInTheDocument()
    await user.click(within(box).getByRole('button', { name: 'Own' }))
    expect(spies.link).toHaveBeenLastCalledWith('distance_pricing', perKm)
    expect(within(box).getByRole('textbox', { name: /Includes up to/ })).toHaveValue('5')
    await user.clear(within(box).getByRole('textbox', { name: /Then, per km/ }))
    await user.type(within(box).getByRole('textbox', { name: /Then, per km/ }), '0.6')
    expect(spies.link).toHaveBeenLastCalledWith('distance_pricing', { ...perKm, tiers: [{ up_to_km: null, type: 'per_km', amount: 0.6 }] })
    await user.click(within(box).getByRole('button', { name: 'Like the zone' }))
    expect(spies.link).toHaveBeenLastCalledWith('distance_pricing', null)
  })

  it('a store that already charges nothing extra opens as No surcharge, and one with its own pricing as Own', () => {
    setup({ zone: { ...shared, link: { ...foreignZone.link, distance_pricing: { included_km: 0, tiers: [] } } } })
    expect(within(group('Distance pricing for this store')).getByRole('button', { name: 'No surcharge' })).toHaveAttribute('aria-pressed', 'true')
    cleanup()
    setup({ zone: { ...shared, link: { ...foreignZone.link, distance_pricing: tiered } } })
    expect(within(group('Distance pricing for this store')).getByRole('button', { name: 'Own' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByRole('group', { name: /^Tier \d$/ })).toHaveLength(3)
  })

  it('the simulator of the zone’s own pricing is shown while the store follows it', () => {
    setup({ zone: { ...shared, price: 3.32 } })
    expect(screen.getByText('At 7.9 km: 3.32 + 3 × 0.46 = 4.70 + 2% of subtotal')).toBeInTheDocument()
  })

  it('saves what was changed through the same update', async () => {
    const { spies, user } = setup({ zone: shared })
    await user.click(within(group('Minimum purchase')).getByRole('button', { name: 'Customize' }))
    await user.click(saveButton())
    expect(spies.update).toHaveBeenCalledTimes(1)
  })

  it('an own value left blank is asked for, not given back to the zone', async () => {
    const { spies, user } = setup({ zone: shared })
    await user.click(within(group('Minimum purchase')).getByRole('button', { name: 'Customize' }))
    await user.clear(within(group('Minimum purchase')).getByRole('textbox', { name: /Minimum purchase/ }))
    expect(spies.link).toHaveBeenLastCalledWith('minimum', '')
    await user.click(saveButton())
    expect(spies.update).not.toHaveBeenCalled()
    expect(within(group('Minimum purchase')).getByRole('textbox', { name: /Minimum purchase/ })).toHaveAccessibleDescription('The minimum purchase is required.')
  })
})

describe('the save bar and the summary of errors', () => {
  it('the save bar counts and names the changes, and Discard drops them', async () => {
    const { spies, user } = setup({ zone: polygonZone })
    expect(screen.queryByRole('group', { name: 'Save changes' })).toBeNull()
    await user.type(field(/Name/), 'x')
    await user.clear(field(/Minimum purchase/))
    await user.type(field(/Minimum purchase/), '9')
    const bar = screen.getByRole('group', { name: 'Save changes' })
    expect(bar).toHaveTextContent('2 unsaved changes · Name, Minimum purchase')
    await user.click(within(bar).getByRole('button', { name: 'Discard' }))
    expect(spies.discard).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('group', { name: 'Save changes' })).toBeNull()
  })

  it('a new zone shows the save bar with «Add delivery zone» from the start', () => {
    setup({})
    expect(saveButton()).toHaveTextContent('Add delivery zone')
  })

  it('a change of the type counts once with its shape, as «Coverage»', async () => {
    const { user } = setup({ zone: polygonZone })
    await user.click(screen.getByRole('radio', { name: 'Everywhere' }))
    await user.click(await screen.findByRole('button', { name: 'Change shape' }))
    await waitFor(() => expect(screen.getByRole('group', { name: 'Save changes' })).toHaveTextContent('1 unsaved change · Coverage'))
  })

  it('summarizes the errors on top and takes the focus to the field from the summary', async () => {
    const { user } = setup({ zone: { ...polygonZone, name: '' } }, { changes: { recipient: 'platform' } })
    await user.click(saveButton())
    const summary = screen.getAllByRole('alert').find(node => node.className.includes('odc-bdzi-summary'))
    expect(summary).toHaveTextContent('Fix 1 field to save.')
    await waitFor(() => expect(field(/Name/)).toHaveFocus())
    await user.click(field(/Minimum purchase/))
    await user.click(within(summary).getByRole('button', { name: 'Name: The name is required.' }))
    await waitFor(() => expect(field(/Name/)).toHaveFocus())
  })

  it('draws a loading state, not the form, while the zone is being read', () => {
    const { container } = render(<Harness spies={{ update: vi.fn(), add: vi.fn(), discard: vi.fn(), link: vi.fn() }} zone={polygonZone} loading />)
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: /Name/ })).toBeNull()
  })

  it('warns when the details of the zone could not be read', () => {
    setup({ zone: polygonZone, detailError: ['Nope'] })
    expect(screen.getByText(/could not be loaded/)).toBeInTheDocument()
  })
})

// The tabs of the detail own which panel is in front; here the Harness does. These tests see only what a person sees.
describe('the panels, one for each tab', () => {
  beforeEach(() => {
    configure({ defaultHidden: false })
  })

  const summaryOf = () => screen.getAllByRole('alert').find(node => node.className.includes('odc-bdzi-summary'))
  const show = name => act(() => setSectionOf(name))
  const wrong = { ...polygonZone, name: '', price: '' }

  it('shows only the panel of the section in front, and the others stay mounted, hidden', () => {
    setup({ zone: polygonZone }, undefined)
    show('general')
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1)
    expect(screen.getByRole('tabpanel', { name: 'General' })).toContainElement(field(/Name/))
    expect(screen.queryByRole('textbox', { name: /Delivery fee/ })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Delivery zone map' })).toBeNull()
    // not removed: hidden
    expect(screen.getByRole('textbox', { name: /Delivery fee/, hidden: true })).not.toBeVisible()
    expect(screen.getByRole('region', { name: 'Delivery zone map', hidden: true })).not.toBeVisible()
    show('coverage')
    expect(screen.getByRole('tabpanel', { name: 'Coverage' })).toContainElement(screen.getByRole('region', { name: 'Delivery zone map' }))
    expect(screen.queryByRole('textbox', { name: /Name/ })).toBeNull()
    show('price')
    expect(screen.getByRole('tabpanel', { name: 'Price' })).toContainElement(field(/Delivery fee/))
    expect(screen.queryByRole('region', { name: 'Delivery zone map' })).toBeNull()
  })

  it('keeps what is typed and the pending changes when the tab changes', async () => {
    const { user } = setup({ zone: polygonZone })
    show('general')
    await user.type(field(/Name/), 'x')
    show('price')
    await user.clear(field(/Delivery fee/))
    await user.type(field(/Delivery fee/), '4')
    show('coverage')
    show('general')
    expect(field(/Name/)).toHaveValue('Downtownx')
    show('price')
    expect(field(/Delivery fee/)).toHaveValue('4')
    expect(latest.changes).toEqual({ name: 'Downtownx', price: '4' })
    expect(guard().dirty).toBe(true)
    expect(guard().count).toBe(2)
  })

  it('keeps the one save bar and the notices on top in front on all three tabs', async () => {
    const { user } = setup({ zone: polygonZone, detailError: ['Nope'] }, { error: ['Name already taken'] })
    show('general')
    await user.type(field(/Name/), 'x')
    for (const name of ['general', 'coverage', 'price']) {
      show(name)
      expect(screen.getAllByRole('group', { name: 'Save changes' })).toHaveLength(1)
      expect(saveButton()).toBeEnabled()
      expect(screen.getByText(/could not be loaded/)).toBeInTheDocument()
    }
  })

  it('Save with an error in another tab asks for that tab and takes the focus to the field', async () => {
    const { spies, user } = setup({ zone: { ...polygonZone, price: '' } }, { changes: { recipient: 'platform' } })
    show('general')
    await user.click(saveButton())
    expect(spies.update).not.toHaveBeenCalled()
    expect(spies.section).toHaveBeenLastCalledWith('price')
    expect(screen.getByRole('tabpanel', { name: 'Price' })).toBeVisible()
    await waitFor(() => expect(field(/Delivery fee/)).toHaveFocus())
  })

  it('with errors in several tabs it asks for the first tab, in the order of the tabs', async () => {
    const { spies, user } = setup({ zone: wrong }, { changes: { recipient: 'platform' } })
    show('price')
    await user.click(saveButton())
    expect(spies.section).toHaveBeenLastCalledWith('general')
    await waitFor(() => expect(field(/Name/)).toHaveFocus())
    // the same goes for the Save of the leave guard
    show('price')
    spies.section.mockClear()
    await act(async () => { await guard().save() })
    expect(spies.section).toHaveBeenLastCalledWith('general')
  })

  it('an error of Coverage comes before one of Price, though the fee is checked first', async () => {
    const { spies, user } = setup({ zone: { ...circleZone, price: '' } }, { changes: { data: { center: { lat: 2, lng: 3 }, radio: null } } })
    show('general')
    await user.click(saveButton())
    expect(spies.section).toHaveBeenLastCalledWith('coverage')
    expect(screen.getByRole('tabpanel', { name: 'Coverage' })).toBeVisible()
    await waitFor(() => expect(field(/Radius/)).toHaveFocus())
    expect(field(/Radius/)).toHaveAccessibleDescription('Enter a radius greater than 0.')
  })

  it('an error of the distance pricing belongs to Price', async () => {
    const bad = { included_km: 5, rounding: 'per_started_km', tiers: [{ up_to_km: 4, type: 'per_km', amount: 1 }, { up_to_km: null, type: 'per_km', amount: null }] }
    const { spies, user } = setup({ zone: { ...polygonZone, distance_pricing: bad } }, { changes: { name: 'Downtown 2' } })
    show('general')
    await user.click(saveButton())
    expect(spies.section).toHaveBeenLastCalledWith('price')
    expect(spies.invalid).toHaveBeenLastCalledWith(['price'])
  })

  it('a new zone without a shape asks for Coverage', async () => {
    const { spies, user } = setup({}, { changes: { name: 'New', minimum: '1', price: '1' } })
    show('general')
    await user.click(saveButton())
    expect(spies.add).not.toHaveBeenCalled()
    expect(spies.section).toHaveBeenLastCalledWith('coverage')
    expect(spies.invalid).toHaveBeenLastCalledWith(['coverage'])
    show('price')
    await user.click(within(summaryOf()).getByRole('button', { name: 'Draw a polygon or a circle on the map.' }))
    expect(spies.section).toHaveBeenLastCalledWith('coverage')
    expect(screen.getByRole('tabpanel', { name: 'Coverage' })).toBeVisible()
  })

  it('the items of the summary of errors switch to the tab of their field and focus it', async () => {
    const { spies, user } = setup({ zone: wrong }, { changes: { recipient: 'platform' } })
    await user.click(saveButton())
    expect(summaryOf()).toHaveTextContent('Fix 2 fields to save.')
    await user.click(within(summaryOf()).getByRole('button', { name: 'Delivery fee: The delivery price is required.' }))
    expect(spies.section).toHaveBeenLastCalledWith('price')
    await waitFor(() => expect(field(/Delivery fee/)).toHaveFocus())
    await user.click(within(summaryOf()).getByRole('button', { name: 'Name: The name is required.' }))
    expect(spies.section).toHaveBeenLastCalledWith('general')
    await waitFor(() => expect(field(/Name/)).toHaveFocus())
  })

  it('tells the detail which sections have errors, and none once they are fixed or discarded', async () => {
    const { spies, user } = setup({ zone: wrong }, { changes: { recipient: 'platform' } })
    show('general')
    expect(spies.invalid).toHaveBeenLastCalledWith([])
    await user.click(saveButton())
    expect(spies.invalid).toHaveBeenLastCalledWith(['general', 'price'])
    await user.type(field(/Name/), 'N')
    expect(spies.invalid).toHaveBeenLastCalledWith(['price'])
    show('price')
    await user.type(field(/Delivery fee/), '2')
    expect(spies.invalid).toHaveBeenLastCalledWith([])
    await user.click(saveButton())
    expect(spies.update).toHaveBeenCalledTimes(1)
  })

  it('draws the map only while Coverage is in front, and again when it comes back', async () => {
    setup({ zone: polygonZone })
    expect(await screen.findByTestId('zone-map')).toBeInTheDocument()
    show('general')
    expect(screen.queryByTestId('zone-map')).toBeNull()
    show('price')
    expect(screen.queryByTestId('zone-map')).toBeNull()
    show('coverage')
    expect(await screen.findByTestId('zone-map')).toBeInTheDocument()
  })

  it('never draws the map for a form that opens on General or Price', async () => {
    setup({ zone: polygonZone, section: 'general' })
    await waitFor(() => expect(mocks.useGoogleMapsSdk).toHaveBeenCalled())
    await new Promise(resolve => setTimeout(resolve, 150))
    expect(screen.queryByTestId('zone-map')).toBeNull()
    expect(mocks.map).not.toHaveBeenCalled()
  })

  it('keeps the form without a map out of Share with: active=false hides it even on Coverage', async () => {
    const spies = { update: vi.fn(), add: vi.fn(), discard: vi.fn(), link: vi.fn() }
    render(<Harness spies={spies} zone={polygonZone} active={false} />)
    await new Promise(resolve => setTimeout(resolve, 150))
    expect(screen.queryByTestId('zone-map')).toBeNull()
  })
})
