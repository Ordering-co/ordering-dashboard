/* eslint-disable import/first */
import React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// the arrival screen of a project that comes from the website onboarding (restaurant). The hook that decides
// the status (useOnboardingArrival) and the API client (createTestOrderApi) belong to the logic half; here they are fakes.
const runtime = vi.hoisted(() => ({ api: null }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ language: { code: 'en' }, dictionary: {} }, (key, fallback) => fallback || key],
  useUtils: () => [{ parsePrice: value => `$${Number(value).toFixed(2)}` }],
  useApi: () => [{ root: 'https://api.example.test/v400/en/fixture' }],
  useSession: () => [{ token: 'token' }]
}))
vi.mock('../../../../../../utils/onboardingTestOrder', async (importOriginal) => ({
  ...(await importOriginal()),
  createTestOrderApi: () => runtime.api
}))

import { nextTestOrderStep } from '../../../../../../utils/onboardingTestOrder'
import { ConfigFileContext } from '../../../../contexts/ConfigFileContext'
import { OnboardingArrival, getBookingUrl } from '../OnboardingArrival'

const BOOKING = 'https://booking.example.test/demo'
const SITE = 'https://sampletenant.example.test'

const PRODUCTS = [
  { id: 1, name: 'Pho tai', price: 14.5, images: 'https://cdn.example.test/pho.jpg', categoryId: 20 },
  { id: 2, name: 'Spring rolls', price: 7 },
  { id: 3, name: 'Banh mi', price: 11 },
  { id: 4, name: 'Thai iced tea', price: 4.5 },
  { id: 5, name: 'Fifth product', price: 1 }
]
const IMPORTED = {
  id: 'session-1',
  projectCode: 'sampletenant',
  vertical: 'restaurant',
  business: { name: 'Sample Kitchen', email: 'owner@example.com' },
  branding: { color: '#C2410C' },
  answers: { fulfill: ['delivery', 'pickup'], drivers: 'own_drivers', volume: '50_200', pos: 'square' },
  menu: { status: 'imported', data: null }
}
const PENDING = { ...IMPORTED, menu: { status: 'pending', emailRequested: true, data: null } }
const PENDING_NO_EMAIL = { ...IMPORTED, menu: { status: 'pending', emailRequested: false, data: null } }

const makeArrival = (over = {}) => ({
  status: 'ready',
  session: IMPORTED,
  business: { id: 12, name: 'Sample Kitchen', slug: 'sample-kitchen', enabled: true, external_id: 'onboarding-a:session-1' },
  websiteUrl: SITE,
  privacy: { private: false, token: '', hasPassword: false }, // read: api-core answered public (or 404)
  progress: null,
  error: null,
  retry: vi.fn(),
  ...over
})

const menuOf = (items) => ({ items, categories: [{ id: 20, name: 'Noodle soups' }, { id: 21, name: 'Drinks' }] })

// An in-memory api-core: the orders the fake holds are what `list` answers, as in the real flow
const makeApi = ({ products = PRODUCTS, orders = [] } = {}) => {
  const state = { orders: [...orders], nextId: 101 }
  const api = {
    state,
    listMenu: vi.fn(async () => menuOf(products)),
    place: vi.fn(async ({ products: lines }) => {
      const picked = lines.map(line => ({ ...products.find(product => product.id === line.id), quantity: line.quantity }))
      const order = {
        id: state.nextId++,
        status: 0,
        is_test: true,
        summary: { total: picked.reduce((sum, product) => sum + product.price * product.quantity, 0) },
        products: picked.map(product => ({ name: product.name, quantity: product.quantity }))
      }
      state.orders.unshift(order)
      return order
    }),
    list: vi.fn(async () => [...state.orders]),
    advance: vi.fn(async order => {
      const step = nextTestOrderStep(order)
      state.orders = state.orders.map(item => item.id === order.id ? { ...item, status: step.nextStatus } : item)
      return state.orders.find(item => item.id === order.id)
    })
  }
  return api
}

const renderArrival = (props = {}, { booking = BOOKING } = {}) => {
  const onNavigate = vi.fn()
  const view = render(
    <ConfigFileContext.Provider value={[{ onboarding: { booking_url: booking } }, vi.fn()]}>
      <OnboardingArrival arrival={makeArrival()} canOpen={() => true} onNavigate={onNavigate} {...props} />
    </ConfigFileContext.Provider>
  )
  return { ...view, onNavigate }
}

// The pending notice waits for the products read, so tests wait for it.
const pendingNotice = () => waitFor(() => {
  const notice = document.querySelector('[data-slot="arrival-menu-pending"]')
  expect(notice).toBeInTheDocument()
  return notice
})

it('previews the real store and its category photos from the same menu read as the demo order', async () => {
  runtime.api = makeApi()
  const { container } = renderArrival({
    arrival: makeArrival({
      business: { ...makeArrival().business, logo: null, header: 'https://cdn.example.test/cover.jpg', address: '123 Example Street' },
      session: { ...IMPORTED, business: { ...IMPORTED.business, logoUrl: 'https://cdn.example.test/old-logo.jpg' } }
    })
  })
  const website = screen.getByRole('region', { name: 'Your website' })
  const demo = screen.getByRole('region', { name: 'Try a demo order' })
  expect(await within(website).findByText('Noodle soups')).toBeInTheDocument()
  expect(within(website).getByText('Drinks')).toBeInTheDocument()
  expect(within(website).getByText('123 Example Street')).toBeInTheDocument()
  expect(website.querySelector('[data-cover] img')).toHaveAttribute('src', 'https://cdn.example.test/cover.jpg')
  expect(website.querySelector('[data-category-id="20"] img')).toHaveAttribute('src', 'https://cdn.example.test/pho.jpg')
  expect(website.querySelector('[data-logo], .odc-arrival-logo, iframe')).toBeNull()
  expect(within(website).queryByText('Pho tai')).toBeNull()
  expect(within(demo).getByRole('button', { name: 'Add Pho tai' })).toBeEnabled()
  expect(container.querySelector('[data-slot="arrival-store-site"]')).toBeInTheDocument()
  expect(runtime.api.listMenu).toHaveBeenCalledTimes(1)
})

const checklist = () => within(document.querySelector('[data-slot="arrival-checklist"]'))
const checklistRows = () => [...document.querySelectorAll('[data-slot="arrival-checklist"] .odc-guide-title')].map(node => node.textContent)

// a request the test settles by hand, so the state «while it retries» can be looked at
const deferred = () => {
  const handlers = {}
  const promise = new Promise((resolve, reject) => Object.assign(handlers, { resolve, reject }))
  return { promise, ...handlers }
}

beforeEach(() => {
  runtime.api = makeApi()
})
afterEach(() => {
  vi.restoreAllMocks()
  delete navigator.clipboard
})

describe('· the header', () => {
  it('says the store is live (trial), that customer orders are real and only the demo order is a test, and names the business', async () => {
    renderArrival()
    expect(await screen.findByRole('heading', { level: 2, name: 'Sample Kitchen is ready to try' })).toBeInTheDocument()
    // The published store is enabled in api-core: anyone with the link can see it and order, so it is not a private demo
    expect(screen.getByText('Trial · your store is live')).toBeInTheDocument()
    expect(screen.getByText('Anyone with the link can see your store and place real orders. Only the demo order below is a test.')).toBeInTheDocument()
    expect(screen.queryByText('Demo · not public')).toBeNull()
    // a public store (or one whose privacy is unknown) draws no privacy control
    for (const name of ['Make public', 'Revoke and create a new one', 'Add a password']) expect(screen.queryByRole('button', { name })).toBeNull()
    expect(screen.queryByText('Trial · private preview')).toBeNull()
    expect(screen.getByText(/Try a demo order, share the demo with your team/)).toBeInTheDocument()
    // Home's greeting is the h1, so this screen adds none
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0)
  })

  it('«Show full Home» asks to leave the arrival, and is not drawn without a way to do it', async () => {
    const dismiss = vi.fn()
    const user = userEvent.setup()
    const { unmount } = renderArrival({ arrival: makeArrival({ dismiss }) })
    await user.click(screen.getByRole('button', { name: 'Show full Home' }))
    expect(dismiss).toHaveBeenCalledOnce()
    unmount()
    renderArrival()
    expect(screen.queryByRole('button', { name: 'Show full Home' })).not.toBeInTheDocument()
  })

  it('«Talk to a launch specialist» opens the booking page in a new tab without an opener', () => {
    renderArrival()
    const link = screen.getByRole('link', { name: 'Talk to a launch specialist' })
    expect(link).toHaveAttribute('href', BOOKING)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
  })

  it('draws no booking button when the config has no https booking url (nothing dead to press)', () => {
    renderArrival({}, { booking: 'http://calendly.example/x' })
    expect(screen.queryByRole('link', { name: 'Talk to a launch specialist' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Plan launch' })).not.toBeInTheDocument()
  })

  it('«Share demo» copies the website link and says so', async () => {
    const user = userEvent.setup() // user-event installs its own clipboard on setup: ours goes after it
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    renderArrival()
    await user.click(screen.getByRole('button', { name: 'Share demo' }))
    expect(writeText).toHaveBeenCalledWith(SITE)
    expect(await screen.findByText('Demo link copied')).toBeInTheDocument()
  })

  it('when the browser refuses to copy, it shows the link to copy by hand', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    renderArrival()
    await user.click(screen.getByRole('button', { name: 'Share demo' }))
    const status = await screen.findByText(/Could not copy the link/)
    expect(status).toHaveTextContent(SITE)
  })

  it('«Share demo» is disabled while there is no website link', () => {
    renderArrival({ arrival: makeArrival({ websiteUrl: null }) })
    expect(screen.getByRole('button', { name: 'Share demo' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: 'Open Website' })).not.toBeInTheDocument()
  })
})

// the store is private until the owner makes it public. The wrapper keeps the privacy the hook keeps, so the screen can be
// seen before and after each call; `calls` records what the dialogs asked for.
const PRIVATE = { private: true, token: 'tok-1', hasPassword: false }
const PreviewScreen = ({ initial = PRIVATE, calls, failWith = null, control = { error: failWith } }) => {
  const [privacy, setPrivacy] = React.useState(initial)
  const call = async (name, change) => {
    calls.push(name)
    if (control.hold) await control.hold
    if (control.error) throw control.error
    setPrivacy(current => ({ ...current, ...change(current) }))
  }
  return (
    <ConfigFileContext.Provider value={[{ onboarding: { booking_url: BOOKING } }, vi.fn()]}>
      <OnboardingArrival
        arrival={makeArrival({
          privacy,
          websiteUrl: `${SITE}/?preview=${privacy.token}`,
          dismiss: vi.fn(),
          updatePreview: body => call(body, () => ({ ...('private' in body && { private: body.private }), ...('password' in body && { hasPassword: body.password !== null }) })),
          revokePreview: () => call('revoke', () => ({ token: 'tok-2' }))
        })}
        canOpen={() => true}
        onNavigate={vi.fn()}
      />
    </ConfigFileContext.Provider>
  )
}
const renderPreview = props => { const calls = []; return { calls, ...render(<PreviewScreen calls={calls} {...props} />) } }
const PASSWORD_ACCESS = 'People who already entered keep access until you create a new demo link.'
const dialogNamed = (name, role = 'alertdialog') => screen.findByRole(role, { name })

describe('· the private store', () => {
  it('shows the private pill and note, and Share demo, Make public and Show full Home; the booking link leaves the header but stays in the checklist', async () => {
    renderPreview()
    const head = within(document.querySelector('[data-slot="arrival-head"]'))
    expect(head.getByText('Trial · private preview')).toBeInTheDocument()
    expect(head.queryByText('Trial · your store is live')).toBeNull()
    expect(head.getByText('Only you and people with the demo link or the password can see your store and order. Make it public when you are ready for real customers.')).toBeInTheDocument()
    expect(head.queryByText(/Anyone with the link can see your store/)).toBeNull()
    for (const name of ['Share demo', 'Make public', 'Show full Home']) expect(head.getByRole('button', { name })).toBeInTheDocument()
    expect(head.queryByRole('link', { name: 'Talk to a launch specialist' })).toBeNull()
    expect(within(document.querySelector('[data-slot="arrival-demo-link"]')).getByText('Demo link:')).toBeInTheDocument()
    expect(head.getByRole('button', { name: 'Revoke and create a new one' })).toBeInTheDocument()
    expect(head.getByRole('button', { name: 'Add a password' })).toBeInTheDocument()
    // the demo, the website card and Share demo all carry the token
    expect(within(document.querySelector('[data-slot="arrival-demo"]')).getByRole('link', { name: 'Open Website' })).toHaveAttribute('href', `${SITE}/?preview=tok-1`)
    expect(await checklist().findByRole('link', { name: 'Plan launch' })).toHaveAttribute('href', BOOKING)
  })

  it('offers «Change password» instead of «Add a password» once there is one', () => {
    renderPreview({ initial: { ...PRIVATE, hasPassword: true } })
    expect(screen.getByRole('button', { name: 'Change password' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add a password' })).toBeNull()
  })

  it('Make public asks first, and Cancel changes nothing', async () => {
    const user = userEvent.setup()
    const { calls } = renderPreview()
    await user.click(screen.getByRole('button', { name: 'Make public' }))
    const dialog = await dialogNamed('Make your store public?')
    expect(within(dialog).getByText(/Anyone will be able to see your store and place orders/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(calls).toEqual([])
    expect(screen.getByText('Trial · private preview')).toBeInTheDocument()
  })

  it('Make public confirmed sends private:false and the header goes back to the public one, with a confirmation', async () => {
    const user = userEvent.setup()
    const { calls } = renderPreview()
    await user.click(screen.getByRole('button', { name: 'Make public' }))
    await user.click(within(await dialogNamed('Make your store public?')).getByRole('button', { name: 'Make public' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(calls).toEqual([{ private: false }])
    const head = within(document.querySelector('[data-slot="arrival-head"]'))
    expect(head.getByText('Trial · your store is live')).toBeInTheDocument()
    expect(head.queryByText('Trial · private preview')).toBeNull()
    expect(head.queryByText(/Only you and people with the demo link/)).toBeNull()
    for (const name of ['Make public', 'Revoke and create a new one', 'Add a password']) expect(head.queryByRole('button', { name })).toBeNull()
    expect(head.getByRole('link', { name: 'Talk to a launch specialist' })).toBeInTheDocument()
    expect(head.getByText('Your store is public. Anyone can see it and place orders.')).toBeInTheDocument()
  })

  it('a refused Make public keeps the dialog open with the error and the store private', async () => {
    const user = userEvent.setup()
    const { calls } = renderPreview({ failWith: new Error('request_failed') })
    await user.click(screen.getByRole('button', { name: 'Make public' }))
    const dialog = await dialogNamed('Make your store public?')
    await user.click(within(dialog).getByRole('button', { name: 'Make public' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('We could not make your store public. Try again.')
    expect(calls).toHaveLength(1)
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByText('Trial · private preview')).toBeInTheDocument()
  })

  it('Revoke asks first and then replaces the demo link with the new token', async () => {
    const user = userEvent.setup()
    const { calls } = renderPreview()
    await user.click(screen.getByRole('button', { name: 'Revoke and create a new one' }))
    const dialog = await dialogNamed('Create a new demo link?')
    expect(within(dialog).getByText(/will stop working/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Create new link' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(calls).toEqual(['revoke'])
    expect(within(document.querySelector('[data-slot="arrival-demo"]')).getByRole('link', { name: 'Open Website' })).toHaveAttribute('href', `${SITE}/?preview=tok-2`)
  })

  it('a refused Revoke keeps the dialog and the old link', async () => {
    const user = userEvent.setup()
    renderPreview({ failWith: new Error('request_failed') })
    await user.click(screen.getByRole('button', { name: 'Revoke and create a new one' }))
    const dialog = await dialogNamed('Create a new demo link?')
    await user.click(within(dialog).getByRole('button', { name: 'Create new link' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('We could not create a new demo link. Try again.')
    // the dialog makes the page behind inert: the link is looked at there, hidden from the accessibility tree
    expect(within(document.querySelector('[data-slot="arrival-demo"]')).getByRole('link', { name: 'Open Website', hidden: true })).toHaveAttribute('href', `${SITE}/?preview=tok-1`)
  })

  it('the password dialog checks 8 to 64 characters, saves a valid one and then offers Change password', async () => {
    const user = userEvent.setup()
    const { calls } = renderPreview()
    await user.click(screen.getByRole('button', { name: 'Add a password' }))
    const dialog = await dialogNamed('Add a password', 'dialog')
    expect(within(dialog).queryByRole('button', { name: 'Remove password' })).toBeNull()
    const input = within(dialog).getByLabelText('Password')
    expect(input).toHaveAttribute('type', 'password')
    expect(input).toHaveAttribute('autocomplete', 'new-password')
    await waitFor(() => expect(input).toHaveFocus())
    await user.type(input, 'short')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Use between 8 and 64 characters.')).toBeInTheDocument()
    expect(calls).toEqual([])
    await user.clear(input)
    await user.type(input, 'x'.repeat(65))
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Use between 8 and 64 characters.')).toBeInTheDocument()
    expect(calls).toEqual([])
    await user.clear(input)
    await user.type(input, 'correct horse{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls).toEqual([{ password: 'correct horse' }])
    expect(screen.getByRole('button', { name: 'Change password' })).toBeInTheDocument()
    expect(screen.getByText('Trial · private preview')).toBeInTheDocument()
  })

  it('Remove password sends password:null and goes back to «Add a password»', async () => {
    const user = userEvent.setup()
    const { calls } = renderPreview({ initial: { ...PRIVATE, hasPassword: true } })
    await user.click(screen.getByRole('button', { name: 'Change password' }))
    const dialog = await dialogNamed('Change password', 'dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Remove password' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls).toEqual([{ password: null }])
    expect(screen.getByRole('button', { name: 'Add a password' })).toBeInTheDocument()
  })

  it('claims nothing about who can see the store while the privacy is unread or unknown: the plain Trial pill, no note, no booking link, no controls', () => {
    for (const privacy of [null, undefined, { unknown: true }]) {
      const { unmount } = renderArrival({ arrival: makeArrival({ privacy, dismiss: vi.fn(), updatePreview: vi.fn(), revokePreview: vi.fn() }) })
      const head = within(document.querySelector('[data-slot="arrival-head"]'))
      expect(head.getByText('Trial')).toBeInTheDocument()
      for (const text of ['Trial · your store is live', 'Trial · private preview', /Anyone with the link/, /Only you and people with the demo link/]) expect(head.queryByText(text)).toBeNull()
      expect(head.queryByRole('link', { name: 'Talk to a launch specialist' })).toBeNull()
      for (const name of ['Make public', 'Revoke and create a new one', 'Add a password']) expect(head.queryByRole('button', { name })).toBeNull()
      expect(head.getByRole('button', { name: 'Share demo' })).toBeInTheDocument()
      unmount()
    }
  })

  it('counts characters, not UTF-16 units, for the 8 to 64 limit', async () => {
    const user = userEvent.setup()
    const { calls } = renderPreview()
    await user.click(screen.getByRole('button', { name: 'Add a password' }))
    const dialog = await dialogNamed('Add a password', 'dialog')
    const input = within(dialog).getByLabelText('Password', { selector: 'input' })
    await user.type(input, '😀😀😀😀') // 4 characters, 8 units
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Use between 8 and 64 characters.')).toBeInTheDocument()
    expect(calls).toEqual([])
    await user.clear(input)
    await user.type(input, '😀'.repeat(8)) // 8 characters, 16 units
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls).toEqual([{ password: '😀'.repeat(8) }])
  })

  it('leaving the field (Tab or Cancel) shows no validation error: it is checked on Save', async () => {
    const user = userEvent.setup()
    renderPreview()
    await user.click(screen.getByRole('button', { name: 'Add a password' }))
    const dialog = await dialogNamed('Add a password', 'dialog')
    await user.type(within(dialog).getByLabelText('Password', { selector: 'input' }), 'short')
    await user.tab()
    expect(within(dialog).queryByText('Use between 8 and 64 characters.')).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('says under the field that people who already entered keep access until a new demo link', async () => {
    const user = userEvent.setup()
    renderPreview()
    await user.click(screen.getByRole('button', { name: 'Add a password' }))
    expect(within(await dialogNamed('Add a password', 'dialog')).getByText(PASSWORD_ACCESS)).toBeInTheDocument()
  })

  it('starting Remove clears the error a failed Save left (and the other way round)', async () => {
    const user = userEvent.setup()
    const control = { error: new Error('request_failed'), hold: null }
    renderPreview({ initial: { ...PRIVATE, hasPassword: true }, control })
    await user.click(screen.getByRole('button', { name: 'Change password' }))
    const dialog = await dialogNamed('Change password', 'dialog')
    await user.type(within(dialog).getByLabelText('Password', { selector: 'input' }), 'correct horse')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('We could not update the password. Try again.')
    const held = deferred()
    control.hold = held.promise
    await user.click(within(dialog).getByRole('button', { name: 'Remove password' }))
    await waitFor(() => expect(within(dialog).queryByRole('alert')).toBeNull())
    expect(within(dialog).getByRole('button', { name: 'Remove password' })).toHaveAttribute('aria-busy', 'true')
    held.resolve()
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument()
  })

  it('a refused password keeps the dialog and what was typed', async () => {
    const user = userEvent.setup()
    renderPreview({ failWith: new Error('request_failed') })
    await user.click(screen.getByRole('button', { name: 'Add a password' }))
    const dialog = await dialogNamed('Add a password', 'dialog')
    await user.type(within(dialog).getByLabelText('Password'), 'correct horse')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('We could not update the password. Try again.')
    expect(within(dialog).getByLabelText('Password')).toHaveValue('correct horse')
  })
})

describe('· «Your demo»', () => {
  it('shows the website link and opens it in a new tab; there is no app card and no QR', () => {
    renderArrival()
    const demo = within(document.querySelector('[data-slot="arrival-demo"]'))
    expect(demo.getByText(SITE)).toBeInTheDocument()
    const open = demo.getByRole('link', { name: 'Open Website' })
    expect(open).toHaveAttribute('href', SITE)
    expect(open).toHaveAttribute('target', '_blank')
    expect(open.getAttribute('rel')).toContain('noopener')
    expect(screen.queryByText(/mobile app/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /qr/i })).not.toBeInTheDocument()
  })
})

describe('· «Your website»', () => {
  it('is the block right above the demo order, and links to the website', () => {
    renderArrival()
    const website = document.querySelector('[data-slot="arrival-website"]')
    const order = document.querySelector('[data-slot="arrival-test-order"]')
    expect(website.compareDocumentPosition(order) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(website).getByRole('link', { name: 'Open website' })).toHaveAttribute('href', SITE)
    // the test config has no website_preview_hosts: it is a card, not a framed page
    expect(website.querySelector('iframe')).toBeNull()
  })
})

describe('· the launch checklist follows the answers', () => {
  it('delivery and a POS add their rows; the demo and the menu are done', async () => {
    renderArrival()
    await screen.findByText('Pho tai')
    expect(checklistRows()).toEqual([
      'Demo website built',
      'Menu imported',
      'Try a demo order',
      'Connect payments',
      'Set delivery zones and fees',
      'Connect Square',
      'Invite your team',
      'Go live'
    ])
    // built, menu: 2 of 8
    expect(checklist().getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2')
    expect(checklist().getByRole('progressbar')).toHaveAttribute('aria-valuemax', '8')
    expect(document.querySelector('[data-slot="arrival-checklist"] .odc-guide-progress')).toHaveTextContent('2 of 8 done')
  })

  it('pickup only and no POS: no zones row and no POS row', () => {
    renderArrival({ arrival: makeArrival({ session: { ...IMPORTED, answers: { fulfill: ['pickup'], pos: 'none' } } }) })
    expect(checklistRows()).toEqual(['Demo website built', 'Menu imported', 'Try a demo order', 'Connect payments', 'Invite your team', 'Go live'])
  })

  it('an unanswered fulfillment counts as delivery, and another POS says «your POS»', () => {
    renderArrival({ arrival: makeArrival({ session: { ...IMPORTED, answers: { fulfill: [], pos: 'other' } } }) })
    expect(checklistRows()).toContain('Set delivery zones and fees')
    expect(checklistRows()).toContain('Connect your POS')
  })

  it('a session deleted after the demo was applied (null) uses the defaults and still draws', async () => {
    renderArrival({ arrival: makeArrival({ session: null }) })
    expect(await screen.findByText('Pho tai')).toBeInTheDocument()
    expect(checklistRows()).toEqual(['Demo website built', 'Menu imported', 'Try a demo order', 'Connect payments', 'Set delivery zones and fees', 'Invite your team', 'Go live'])
    expect(screen.queryByText('Our agent is waiting for your menu.')).not.toBeInTheDocument()
  })

  it('links only to destinations Home says the person can open, with the real routes', () => {
    const { onNavigate } = renderArrival()
    const hrefOf = (name) => screen.getByRole('link', { name }).getAttribute('href')
    expect(hrefOf('Start Connect payments')).toBe('/stores/list?id=12&section=payment_methods')
    expect(hrefOf('Start Set delivery zones and fees')).toBe('/stores/list?id=12&section=delivery_pickup_more&tab=delivery')
    expect(hrefOf('Start Connect Square')).toBe('/connect/pos-menu')
    expect(hrefOf('Start Invite your team')).toBe('/users/business-owners?add=1')
    fireEvent.click(screen.getByRole('link', { name: 'Start Invite your team' }))
    expect(onNavigate).toHaveBeenCalledWith('/users/business-owners?add=1')
    expect(screen.getByRole('link', { name: 'Plan launch' })).toHaveAttribute('href', BOOKING)
    expect(screen.getByRole('link', { name: 'Plan launch' }).querySelector('svg')).not.toBeNull()
  })

  it('a destination the person cannot open has no Start link', () => {
    renderArrival({ canOpen: path => path === '/orders' })
    expect(screen.queryByRole('link', { name: /^Start / })).not.toBeInTheDocument()
  })

  it('without a booking page, «Go live» has no action', () => {
    renderArrival({}, { booking: '' })
    expect(screen.queryByRole('link', { name: 'Plan launch' })).not.toBeInTheDocument()
  })
})

describe('· the menu is still pending', () => {
  // A store with no products yet: its menu is what is pending.
  beforeEach(() => {
    runtime.api = makeApi({ products: [] })
  })

  it('says our agent is waiting, with the email, and blocks the test order with an explanation', async () => {
    renderArrival({ arrival: makeArrival({ session: PENDING }) })
    expect(await screen.findByText('Our agent is waiting for your menu.')).toBeInTheDocument()
    const notice = (await pendingNotice())
    expect(notice).toHaveTextContent('Reply to the email we sent to owner@example.com with photos, a PDF, or a link.')
    expect(notice).toHaveTextContent('We will import it and let you know when it is in your demo.')

    const cart = screen.getByRole('button', { name: /Cart is empty/ })
    expect(cart).toBeDisabled()
    expect(screen.getByText('Demo orders unlock as soon as your menu is imported.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Add / })).not.toBeInTheDocument()
    // the store is asked for products (an own menu unlocks), and finding none keeps it locked
    await waitFor(() => expect(runtime.api.listMenu).toHaveBeenCalledOnce())
    expect(screen.getByRole('button', { name: /Cart is empty/ })).toBeDisabled()
    expect((await pendingNotice())).toBeInTheDocument()
  })

  it('· with the email requested, offers to import the menu instead, and navigates in-app', async () => {
    const { onNavigate } = renderArrival({ arrival: makeArrival({ session: PENDING }) })
    const notice = (await pendingNotice())
    expect(notice).toHaveTextContent('Prefer not to wait? Import it yourself. If you do, we will not add the emailed menu, so nothing is duplicated.')
    const link = within(notice).getByRole('link', { name: 'Import your menu' })
    expect(link).toHaveAttribute('href', '/connect/importers')
    fireEvent.click(link)
    expect(onNavigate).toHaveBeenCalledWith('/connect/importers')
  })

  it('· with the email requested and no access to the importers, it links to the products page', async () => {
    renderArrival({ arrival: makeArrival({ session: PENDING }), canOpen: path => path === '/stores/products' })
    expect(within((await pendingNotice())).getByRole('link', { name: 'Add your products' })).toHaveAttribute('href', '/stores/products')
  })

  it('· with the email requested and nothing the person can open, there is no import sentence without an action', async () => {
    renderArrival({ arrival: makeArrival({ session: PENDING }), canOpen: () => false })
    const notice = (await pendingNotice())
    expect(notice).toHaveTextContent('Our agent is waiting for your menu.')
    expect(notice).not.toHaveTextContent('Prefer not to wait?')
    expect(within(notice).queryByRole('link')).not.toBeInTheDocument()
  })

  it.each([['asked by email', PENDING], ['not asked by email', PENDING_NO_EMAIL]])('· an owner who already has products (%s): the notice is gone, the menu row is done and the test order is unlocked', async (_, session) => {
    runtime.api = makeApi()
    renderArrival({ arrival: makeArrival({ session }) })
    expect(await screen.findByRole('button', { name: 'Add Pho tai' })).toBeInTheDocument()
    expect(document.querySelector('[data-slot="arrival-menu-pending"]')).not.toBeInTheDocument()
    expect(screen.queryByText('Demo orders unlock as soon as your menu is imported.')).not.toBeInTheDocument()
    expect(checklistRows()[1]).toBe('Menu imported')
    expect(document.querySelector('[data-step="menu"]')).toHaveAttribute('data-done', '')
    const row = within(document.querySelector('[data-step="test_order"]'))
    expect(row.queryByText('Waiting for menu')).not.toBeInTheDocument()
    expect(row.getByRole('button', { name: 'Start Try a demo order' })).toBeInTheDocument()
    expect(document.querySelector('[data-slot="arrival-checklist"] .odc-guide-progress')).toHaveTextContent('2 of 8 done')
  })

  it('· the pending notice is not drawn until the products are known, so it never flashes on a store that has a menu', async () => {
    const products = deferred()
    runtime.api = makeApi()
    runtime.api.listMenu.mockReturnValue(products.promise)
    renderArrival({ arrival: makeArrival({ session: PENDING }) })
    await waitFor(() => expect(runtime.api.listMenu).toHaveBeenCalledOnce())
    expect(document.querySelector('[data-slot="arrival-menu-pending"]')).not.toBeInTheDocument()
    await act(async () => { products.resolve(menuOf([])) })
    expect(await pendingNotice()).toHaveTextContent('Our agent is waiting for your menu.')
  })

  it('· a failed products read keeps the pending notice and the lock', async () => {
    runtime.api = makeApi()
    runtime.api.listMenu.mockRejectedValue(new Error('network'))
    renderArrival({ arrival: makeArrival({ session: PENDING }) })
    await waitFor(() => expect(runtime.api.listMenu).toHaveBeenCalled())
    expect((await pendingNotice())).toBeInTheDocument()
    expect(within(document.querySelector('[data-step="test_order"]')).getByText('Waiting for menu')).toBeInTheDocument()
  })

  it('the menu row waits (our agent) with its pill, and does not count as done', () => {
    renderArrival({ arrival: makeArrival({ session: PENDING }) })
    expect(checklistRows()[1]).toBe('Menu import in progress (our agent)')
    expect(within(document.querySelector('[data-step="menu"]')).getByText('Waiting for menu')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="arrival-checklist"] .odc-guide-progress')).toHaveTextContent('1 of 8 done')
    // no «Start» for the test order while it is locked, and the row says why
    expect(within(document.querySelector('[data-step="test_order"]')).queryByRole('button')).not.toBeInTheDocument()
    expect(within(document.querySelector('[data-step="test_order"]')).getByText('Waiting for menu')).toBeInTheDocument()
  })

  it.each([['asked by email', PENDING], ['not asked by email', PENDING_NO_EMAIL]])('the test order row says «Waiting for menu» and has no button while the menu is pending (%s), and the progress does not change', (_, session) => {
    renderArrival({ arrival: makeArrival({ session }) })
    const row = document.querySelector('[data-step="test_order"]')
    expect(within(row).getByText('Waiting for menu')).toBeInTheDocument()
    expect(within(row).queryByRole('button')).not.toBeInTheDocument()
    expect(row.querySelector('.odc-guide-mark')).toHaveAttribute('data-waiting')
    expect(document.querySelector('[data-slot="arrival-checklist"] .odc-guide-progress')).toHaveTextContent('1 of 8 done')
  })

  it('without an emailed request the menu row says «Add your menu» and leads to the importers, not «our agent»', () => {
    const { onNavigate } = renderArrival({ arrival: makeArrival({ session: PENDING_NO_EMAIL }) })
    expect(checklistRows()[1]).toBe('Add your menu')
    const row = within(document.querySelector('[data-step="menu"]'))
    expect(row.queryByText('Waiting for menu')).not.toBeInTheDocument()
    fireEvent.click(row.getByRole('link', { name: 'Start Add your menu' }))
    expect(onNavigate).toHaveBeenCalledWith('/connect/importers')
    expect(within(document.querySelector('[data-step="test_order"]')).queryByRole('button')).not.toBeInTheDocument()
  })

  it('without the email on the session, the sentence still reads', async () => {
    renderArrival({ arrival: makeArrival({ session: { ...PENDING, business: { name: 'Sample Kitchen' } } }) })
    expect((await pendingNotice())).toHaveTextContent('Reply to the email we sent with photos, a PDF, or a link.')
  })

  it.each([['false', PENDING_NO_EMAIL], ['absent', { ...PENDING, menu: { status: 'pending', data: null } }]])('does not ask to reply to an email nobody sent (emailRequested %s)', async (_, session) => {
    const { onNavigate } = renderArrival({ arrival: makeArrival({ session }) })
    const notice = (await pendingNotice())
    expect(notice).not.toHaveTextContent('Reply to the email')
    expect(notice).toHaveTextContent('We have not received your menu yet.')
    const link = within(notice).getByRole('link', { name: 'Import your menu' })
    expect(link).toHaveAttribute('href', '/connect/importers')
    fireEvent.click(link)
    expect(onNavigate).toHaveBeenCalledWith('/connect/importers')
  })

  it('without an emailed request and without access to the importers, it links to the products page', async () => {
    renderArrival({ arrival: makeArrival({ session: PENDING_NO_EMAIL }), canOpen: path => path === '/stores/products' })
    const notice = (await pendingNotice())
    expect(within(notice).getByRole('link', { name: 'Add your products' })).toHaveAttribute('href', '/stores/products')
    expect(within(notice).queryByRole('link', { name: 'Import your menu' })).not.toBeInTheDocument()
  })
})

describe('· a late menu (contract v1.1)', () => {
  const IMPORT = 'imp-1'
  const closedKey = `ordering:onboarding-menu-notice-closed:${IMPORT}`
  const applying = { status: 'applying', done: 3, total: 12, importId: IMPORT }
  const done = (reviewCount = 2) => ({ status: 'done', importId: IMPORT, reviewCount })
  const render = (menuUpdate, props = {}) => renderArrival({ arrival: makeArrival({ menuUpdate, retryMenu: vi.fn(), ...props }) })
  beforeEach(() => {
    runtime.api = makeApi()
    localStorage.clear()
  })

  it('while it is added, the pending notice gives way to a polite live count, and test orders stay locked', async () => {
    render(applying)
    const notice = document.querySelector('[data-slot="arrival-menu-applying"]')
    expect(notice).toHaveTextContent('Adding your menu… 3 of 12')
    expect(notice).toHaveAttribute('aria-live', 'polite')
    expect(notice).toHaveAttribute('role', 'status')
    expect(document.querySelector('[data-slot="arrival-menu-pending"]')).not.toBeInTheDocument()
    expect(screen.getByText('Demo orders unlock as soon as your menu is imported.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Cart is empty/ })).toBeDisabled()
    expect(within(document.querySelector('[data-step="menu"]')).getByText('Waiting for menu')).toBeInTheDocument()
    await waitFor(() => expect(runtime.api.list).toHaveBeenCalled())
    expect(runtime.api.listMenu).not.toHaveBeenCalled()
  })

  it('keeps the count inside 0..total', () => {
    render({ ...applying, done: 99 })
    expect(document.querySelector('[data-slot="arrival-menu-applying"]')).toHaveTextContent('Adding your menu… 12 of 12')
  })

  it('when it is done: a success notice with the count, the checklist menu item done, and the test order unlocked with the products loaded', async () => {
    const { rerender } = render(applying)
    expect(runtime.api.listMenu).not.toHaveBeenCalled()
    rerender(
      <ConfigFileContext.Provider value={[{ onboarding: { booking_url: BOOKING } }, vi.fn()]}>
        <OnboardingArrival arrival={makeArrival({ menuUpdate: done(2), retryMenu: vi.fn() })} canOpen={() => true} onNavigate={vi.fn()} />
      </ConfigFileContext.Provider>
    )
    const notice = document.querySelector('[data-slot="arrival-menu-ready"]')
    expect(notice).toHaveTextContent('Your menu is ready: review 2 flagged products.')
    expect(document.querySelector('[data-slot="arrival-menu-applying"]')).not.toBeInTheDocument()
    expect(checklistRows()[1]).toBe('Menu imported')
    expect(document.querySelector('[data-step="menu"]')).toHaveAttribute('data-done', '')
    await waitFor(() => expect(runtime.api.listMenu).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('button', { name: 'Add Pho tai' })).toBeInTheDocument()
    expect(screen.queryByText('Demo orders unlock as soon as your menu is imported.')).not.toBeInTheDocument()
  })

  it.each([[0, 'Your menu is ready.'], [1, 'Your menu is ready: review 1 flagged product.'], [2, 'Your menu is ready: review 2 flagged products.'], [137, 'Your menu is ready: review 137 flagged products.']])('says %i flagged products as «%s»', (count, text) => {
    render(done(count))
    expect(document.querySelector('[data-slot="arrival-menu-ready"]').querySelector('.odc-arrival-notice-title').textContent).toBe(text)
  })

  it('«Review products» goes to the products page, as a client-side navigation, only when the person can open it', async () => {
    const user = userEvent.setup()
    const { onNavigate, unmount } = render(done())
    const link = screen.getByRole('link', { name: 'Review products' })
    expect(link).toHaveAttribute('href', '/stores/products')
    await user.click(link)
    expect(onNavigate).toHaveBeenCalledWith('/stores/products')
    unmount()
    renderArrival({ arrival: makeArrival({ menuUpdate: done() }), canOpen: path => path !== '/stores/products' })
    expect(screen.queryByRole('link', { name: 'Review products' })).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot="arrival-menu-ready"]')).toBeInTheDocument()
  })

  it('«Close» hides the notice and remembers it for that import, so a reload does not show it again, and another import still shows its own', async () => {
    const user = userEvent.setup()
    const { unmount } = render(done())
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.querySelector('[data-slot="arrival-menu-ready"]')).not.toBeInTheDocument()
    expect(localStorage.getItem(closedKey)).toBe('1')
    unmount()
    render(done())
    expect(document.querySelector('[data-slot="arrival-menu-ready"]')).not.toBeInTheDocument()
    cleanup()
    render({ ...done(), importId: 'imp-2' })
    expect(document.querySelector('[data-slot="arrival-menu-ready"]')).toBeInTheDocument()
  })

  it('· skipped: an info notice that says the emailed menu was not added again, with the products link, a close that is remembered, and the products loaded', async () => {
    const user = userEvent.setup()
    const skipped = { status: 'skipped', importId: IMPORT }
    render(skipped, { session: { ...IMPORTED, menu: { status: 'imported', data: null } } })
    const notice = document.querySelector('[data-slot="arrival-menu-skipped"]')
    expect(notice).toHaveAttribute('data-tone', 'info')
    expect(notice).toHaveTextContent('Your emailed menu arrived, but your store already had a menu. We did not add it, so nothing is duplicated.')
    expect(document.querySelector('[data-slot="arrival-menu-ready"]')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Review products' })).toHaveAttribute('href', '/stores/products')
    // not busy: the products load and the test order is open
    expect(await screen.findByRole('button', { name: 'Add Pho tai' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.querySelector('[data-slot="arrival-menu-skipped"]')).not.toBeInTheDocument()
    expect(localStorage.getItem(closedKey)).toBe('1')
  })

  it('pending: a new emailed menu waits for the owner, with its counts, Add to my store and Dismiss, and the products loaded', async () => {
    const user = userEvent.setup()
    const addMenu = vi.fn()
    const dismissMenu = vi.fn()
    render({ status: 'pending', importId: IMPORT, categories: 3, products: 9, reviewCount: 2 }, { addMenu, dismissMenu })
    const notice = document.querySelector('[data-slot="arrival-menu-new"]')
    expect(notice).toHaveAttribute('data-tone', 'info')
    expect(notice).toHaveTextContent('A new menu arrived by email. Categories: 3, products: 9, to review: 2.')
    // the store has a menu of its own: not busy, and nothing to close or review yet
    expect(await screen.findByRole('button', { name: 'Add Pho tai' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    const box = document.querySelector('[data-slot="arrival-menu-update"]')
    await user.click(within(notice).getByRole('button', { name: 'Add to my store' }))
    expect(addMenu).toHaveBeenCalledOnce()
    expect(dismissMenu).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(box)
    await user.click(within(notice).getByRole('button', { name: 'Dismiss' }))
    expect(dismissMenu).toHaveBeenCalledOnce()
  })

  it('pending: draws nothing without both actions, and reads missing counts as 0', () => {
    render({ status: 'pending', importId: IMPORT }, { addMenu: vi.fn() })
    expect(document.querySelector('[data-slot="arrival-menu-new"]')).not.toBeInTheDocument()
    cleanup()
    render({ status: 'pending', importId: IMPORT }, { addMenu: vi.fn(), dismissMenu: vi.fn() })
    expect(document.querySelector('[data-slot="arrival-menu-new"]')).toHaveTextContent('Categories: 0, products: 0, to review: 0.')
  })

  it('still closes when storage is blocked', async () => {
    const user = userEvent.setup()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    render(done())
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.querySelector('[data-slot="arrival-menu-ready"]')).not.toBeInTheDocument()
  })

  it('on error: an alert with Retry (which asks the hook to try again), the menu still counted as not in', async () => {
    const user = userEvent.setup()
    const retryMenu = vi.fn()
    render({ status: 'error', importId: IMPORT }, { retryMenu })
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('We could not add your menu yet. Nothing is duplicated when you try again.')
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(retryMenu).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: /Cart is empty/ })).toBeDisabled()
    expect(within(document.querySelector('[data-step="menu"]')).getByText('Waiting for menu')).toBeInTheDocument()
  })

  it('Retry parks the focus on the notice box, which stays while the notice goes to «applying» and on to «done»', async () => {
    const user = userEvent.setup()
    const retryMenu = vi.fn()
    const view = (menuUpdate) => (
      <ConfigFileContext.Provider value={[{ onboarding: { booking_url: BOOKING } }, vi.fn()]}>
        <OnboardingArrival arrival={makeArrival({ menuUpdate, retryMenu })} canOpen={() => true} onNavigate={vi.fn()} />
      </ConfigFileContext.Provider>
    )
    const { rerender } = renderArrival({ arrival: makeArrival({ menuUpdate: { status: 'error', importId: IMPORT }, retryMenu }) })
    const box = document.querySelector('[data-slot="arrival-menu-update"]')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(document.activeElement).toBe(box)

    rerender(view({ status: 'applying', done: 1, total: 3, importId: IMPORT }))
    expect(document.querySelector('[data-slot="arrival-menu-applying"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="arrival-menu-update"]')).toBe(box)
    expect(document.activeElement).toBe(box)

    rerender(view({ status: 'done', reviewCount: 0, importId: IMPORT }))
    expect(document.querySelector('[data-slot="arrival-menu-ready"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="arrival-menu-update"]')).toBe(box)
    expect(document.activeElement).toBe(box)
  })

  it('draws nothing for the menu without a menuUpdate, and a pending session still shows its own notice', async () => {
    renderArrival({ arrival: makeArrival({ menuUpdate: null }) })
    for (const slot of ['applying', 'ready', 'skipped', 'error']) expect(document.querySelector(`[data-slot="arrival-menu-${slot}"]`)).not.toBeInTheDocument()
    cleanup()
    runtime.api = makeApi({ products: [] })
    renderArrival({ arrival: makeArrival({ session: PENDING }) })
    expect((await pendingNotice())).toBeInTheDocument()
  })
})

describe('· place a test order and move it through Live orders', () => {
  it('shows at most four products, the brand color and the steps', async () => {
    renderArrival()
    expect(await screen.findByText('Pho tai')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Add / })).toHaveLength(4)
    expect(screen.queryByText('Fifth product')).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot="arrival-storefront"]').style.getPropertyValue('--odc-arrival-brand')).toBe('#C2410C')
    expect(screen.getByText('Place the order. No card needed in the demo.')).toBeInTheDocument()
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))
    expect(live.getByText('No orders yet')).toBeInTheDocument()
    expect(live.getByText('Your demo order will appear here.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Cart is empty/ })).toBeDisabled()
  })

  it('the empty Live orders offers «Try a demo order», which moves the focus to the test order card', async () => {
    const user = userEvent.setup()
    renderArrival()
    await screen.findByText('Pho tai')
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))
    await user.click(live.getByRole('button', { name: 'Try a demo order' }))
    expect(document.activeElement).toBe(within(document.querySelector('[data-slot="arrival-test-order"]')).getByRole('heading', { level: 3 }))
  })

  it('with the menu pending, the empty Live orders has no action', async () => {
    runtime.api = makeApi({ products: [] })
    renderArrival({ arrival: makeArrival({ session: PENDING }) })
    await waitFor(() => expect(runtime.api.list).toHaveBeenCalled())
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))
    expect(await live.findByText('No orders yet')).toBeInTheDocument()
    expect(live.queryByRole('button')).not.toBeInTheDocument()
  })

  it('a color that is not #RRGGBB never reaches the style', async () => {
    renderArrival({ arrival: makeArrival({ session: { ...IMPORTED, branding: { color: 'red; background: url(x)' } } }) })
    await screen.findByText('Pho tai')
    expect(document.querySelector('[data-slot="arrival-storefront"]').getAttribute('style')).toBeNull()
  })

  it('places the order with the cart, shows it with Accept and a «Test» tag, and counts the checklist row', async () => {
    const user = userEvent.setup()
    renderArrival()
    await user.click(await screen.findByRole('button', { name: 'Add Pho tai' }))
    await user.click(screen.getByRole('button', { name: 'Add Pho tai' }))
    await user.click(screen.getByRole('button', { name: 'Add Banh mi' }))
    const place = screen.getByRole('button', { name: /3 items.*Place order · \$40\.00/ })
    expect(place).toBeEnabled()
    await user.click(place)

    expect(runtime.api.place).toHaveBeenCalledWith({ businessId: 12, products: [{ id: 1, quantity: 2 }, { id: 3, quantity: 1 }] })
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))
    expect(await live.findByText('#101 · $40.00')).toBeInTheDocument()
    expect(live.getByText('2× Pho tai, Banh mi')).toBeInTheDocument()
    expect(live.getByText('Test')).toBeInTheDocument()
    expect(live.getByText('Pending')).toBeInTheDocument()
    expect(live.getByRole('button', { name: 'Accept order' })).toBeInTheDocument()
    expect(screen.getByText('Demo order #101 placed. Accept it in Live orders.')).toBeInTheDocument()
    // the cart is empty again and the checklist counts the test order
    expect(screen.getByRole('button', { name: /Cart is empty/ })).toBeDisabled()
    expect(document.querySelector('[data-step="test_order"]')).toHaveAttribute('data-done')
    expect(document.querySelector('[data-slot="arrival-checklist"] .odc-guide-progress')).toHaveTextContent('3 of 8 done')
  })

  it('walks the order through Accept, Mark ready and Complete, and then it has no button', async () => {
    const user = userEvent.setup()
    renderArrival()
    await user.click(await screen.findByRole('button', { name: 'Add Spring rolls' }))
    await user.click(screen.getByRole('button', { name: /Place order/ }))
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))

    await user.click(await live.findByRole('button', { name: 'Accept order' }))
    await user.click(await live.findByRole('button', { name: 'Mark as ready for pickup' }))
    expect(live.getByText('Preparation completed')).toBeInTheDocument()
    await user.click(await live.findByRole('button', { name: 'Complete pickup' }))
    await waitFor(() => expect(live.queryByRole('button')).not.toBeInTheDocument())
    expect(live.getByText('Order picked up completed by customer')).toBeInTheDocument()
    expect(runtime.api.advance).toHaveBeenCalledTimes(3)
    // every step re-reads the list
    expect(runtime.api.list.mock.calls.length).toBeGreaterThanOrEqual(4)
  })

  it('a double click places one order', async () => {
    let release
    runtime.api.place.mockImplementation(({ products: lines }) => new Promise(resolve => {
      release = () => resolve({ id: 101, status: 0, is_test: true, summary: { total: 7 }, products: [{ name: 'Spring rolls', quantity: lines[0].quantity }] })
    }))
    const user = userEvent.setup()
    renderArrival()
    await user.click(await screen.findByRole('button', { name: 'Add Spring rolls' }))
    const place = screen.getByRole('button', { name: /Place order/ })
    fireEvent.click(place)
    fireEvent.click(place)
    fireEvent.doubleClick(place)
    expect(runtime.api.place).toHaveBeenCalledTimes(1)
    expect(place).toHaveAttribute('aria-busy', 'true')
    await act(async () => { release() })
    await waitFor(() => expect(screen.getByText('Demo order #101 placed. Accept it in Live orders.')).toBeInTheDocument())
    expect(runtime.api.place).toHaveBeenCalledTimes(1)
  })

  it('a failed place shows the error inline, keeps the cart and can be placed again', async () => {
    runtime.api.place.mockRejectedValueOnce(new Error('boom'))
    const user = userEvent.setup()
    renderArrival()
    await user.click(await screen.findByRole('button', { name: 'Add Banh mi' }))
    await user.click(screen.getByRole('button', { name: /Place order/ }))
    expect(await screen.findByText(/We could not place the demo order/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /1 item.*Place order · \$11\.00/ })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: /Place order/ }))
    expect(await screen.findByText('#101 · $11.00')).toBeInTheDocument()
    expect(screen.queryByText(/We could not place the demo order/)).not.toBeInTheDocument()
    expect(runtime.api.place).toHaveBeenCalledTimes(2)
  })

  it('a refused place shows the API message and its error code next to the generic sentence', async () => {
    runtime.api.place.mockRejectedValueOnce(Object.assign(new Error('request_failed'), { status: 400, codes: ['orders.test.cash_not_enabled'], messages: ['Cash is not enabled for this order type.'] }))
    const user = userEvent.setup()
    renderArrival()
    await user.click(await screen.findByRole('button', { name: 'Add Banh mi' }))
    await user.click(screen.getByRole('button', { name: /Place order/ }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/We could not place the demo order\..*Cash is not enabled for this order type\..*Error code: orders\.test\.cash_not_enabled/)
    expect(within(alert).getByText('orders.test.cash_not_enabled')).toHaveClass('odc-mono')
  })

  it('a refused place without an error code falls back to the HTTP status, and a network failure to its message', async () => {
    runtime.api.place.mockRejectedValueOnce(Object.assign(new Error('request_failed'), { status: 500, codes: [], messages: [] }))
    const user = userEvent.setup()
    renderArrival()
    await user.click(await screen.findByRole('button', { name: 'Add Banh mi' }))
    await user.click(screen.getByRole('button', { name: /Place order/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Error code: HTTP 500')
    runtime.api.place.mockRejectedValueOnce(new Error('network'))
    await user.click(screen.getByRole('button', { name: /Place order/ }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Error code: network'))
  })

  it('a failed step says so on that order and can be retried', async () => {
    runtime.api = makeApi({ orders: [{ id: 55, status: 0, is_test: true, summary: { total: 7 }, products: [{ name: 'Spring rolls', quantity: 1 }] }] })
    runtime.api.advance.mockRejectedValueOnce(new Error('boom'))
    const user = userEvent.setup()
    renderArrival()
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))
    await user.click(await live.findByRole('button', { name: 'Accept order' }))
    expect(await live.findByText('We could not update this order. Try again.')).toBeInTheDocument()
    await user.click(live.getByRole('button', { name: 'Accept order' }))
    expect(await live.findByRole('button', { name: 'Mark as ready for pickup' })).toBeInTheDocument()
    expect(live.queryByText('We could not update this order. Try again.')).not.toBeInTheDocument()
  })

  it('a refresh of Live orders that fails keeps the orders and says so with Try again; the notice stays busy while it retries and the focus lands on the title when it closes', async () => {
    runtime.api = makeApi({ orders: [{ id: 55, status: 0, is_test: true, summary: { total: 7 }, products: [{ name: 'Spring rolls', quantity: 1 }] }] })
    const user = userEvent.setup()
    renderArrival()
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))
    expect(await live.findByText('#55 · $7.00')).toBeInTheDocument()
    // accepting the order refreshes the list, and that refresh fails
    runtime.api.list.mockRejectedValueOnce(new Error('boom'))
    await user.click(live.getByRole('button', { name: 'Accept order' }))
    expect(await live.findByRole('alert')).toHaveTextContent('We could not load your demo orders.')
    expect(live.getByText('#55 · $7.00')).toBeInTheDocument()

    const retry = deferred()
    runtime.api.list.mockReturnValueOnce(retry.promise)
    await user.click(live.getByRole('button', { name: 'Try again' }))
    // while it retries: the same notice, busy, with the focus still on its button, and the list under it
    const button = live.getByRole('button', { name: 'Try again' })
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(document.activeElement).toBe(button)
    expect(live.getByRole('alert')).toBeInTheDocument()
    expect(live.getByText('#55 · $7.00')).toBeInTheDocument()

    await act(async () => retry.resolve([{ id: 55, status: 7, is_test: true, summary: { total: 7 }, products: [{ name: 'Spring rolls', quantity: 1 }] }]))
    await waitFor(() => expect(live.queryByRole('alert')).not.toBeInTheDocument())
    expect(document.activeElement).toBe(live.getByRole('heading', { level: 3, name: 'Live orders' }))
    expect(await live.findByRole('button', { name: 'Mark as ready for pickup' })).toBeInTheDocument()
  })

  it('with no orders yet, a failed first read offers Try again the same way and lands on the title', async () => {
    runtime.api.list.mockRejectedValueOnce(new Error('boom'))
    const user = userEvent.setup()
    renderArrival()
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))
    expect(await live.findByRole('alert')).toHaveTextContent('We could not load your demo orders.')

    const retry = deferred()
    runtime.api.list.mockReturnValueOnce(retry.promise)
    await user.click(live.getByRole('button', { name: 'Try again' }))
    expect(live.getByRole('button', { name: 'Try again' })).toHaveAttribute('aria-busy', 'true')
    expect(document.activeElement).toBe(live.getByRole('button', { name: 'Try again' }))

    await act(async () => retry.resolve([]))
    expect(await live.findByText('No orders yet')).toBeInTheDocument()
    expect(document.activeElement).toBe(live.getByRole('heading', { level: 3, name: 'Live orders' }))
  })

  it('a retry that fails again keeps the notice, no longer busy, with the focus on its button', async () => {
    runtime.api.list.mockRejectedValueOnce(new Error('boom')).mockRejectedValueOnce(new Error('boom again'))
    const user = userEvent.setup()
    renderArrival()
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))
    await user.click(await live.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(runtime.api.list).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(live.getByRole('button', { name: 'Try again' })).not.toHaveAttribute('aria-busy'))
    expect(live.getByRole('alert')).toBeInTheDocument()
    expect(document.activeElement).toBe(live.getByRole('button', { name: 'Try again' }))
  })

  it('does not take the focus back if the person moved it while the retry ran', async () => {
    runtime.api.list.mockRejectedValueOnce(new Error('boom'))
    const user = userEvent.setup()
    renderArrival()
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))
    await live.findByRole('alert')
    const retry = deferred()
    runtime.api.list.mockReturnValueOnce(retry.promise)
    await user.click(live.getByRole('button', { name: 'Try again' }))
    const elsewhere = live.getByRole('link', { name: 'Open Live orders' })
    elsewhere.focus()
    await act(async () => retry.resolve([]))
    await waitFor(() => expect(live.queryByRole('alert')).not.toBeInTheDocument())
    expect(document.activeElement).toBe(elsewhere)
  })

  it('loads the orders of the business on mount and links to /orders when allowed', async () => {
    runtime.api = makeApi({ orders: [{ id: 9, status: 7, is_test: true, summary: { total: 5 }, products: [{ name: 'Thai iced tea', quantity: 1 }] }] })
    const { onNavigate } = renderArrival()
    expect(await screen.findByText('#9 · $5.00')).toBeInTheDocument()
    expect(runtime.api.list).toHaveBeenCalledWith(12)
    const open = screen.getByRole('link', { name: 'Open Live orders' })
    expect(open).toHaveAttribute('href', '/orders')
    fireEvent.click(open)
    expect(onNavigate).toHaveBeenCalledWith('/orders')
  })

  it('never offers a step on an order that does not say it is a test, and does not count it for the checklist', async () => {
    runtime.api = makeApi({ orders: [{ id: 31, status: 0, summary: { total: 5 }, products: [{ name: 'Banh mi', quantity: 1 }] }, { id: 32, status: 0, is_test: 0, summary: { total: 5 }, products: [{ name: 'Banh mi', quantity: 1 }] }] })
    renderArrival()
    await waitFor(() => expect(runtime.api.list).toHaveBeenCalled())
    const live = within(document.querySelector('[data-slot="arrival-live-orders"]'))
    expect(live.queryByRole('button', { name: /Accept order|Mark as ready|Complete pickup/ })).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot="arrival-checklist"] li[data-step="test_order"]')).not.toHaveAttribute('data-done')
  })

  it('a business with no products says there is nothing to order', async () => {
    runtime.api = makeApi({ products: [] })
    renderArrival()
    expect(await screen.findByText('Your store has no products yet, so there is nothing to order.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add products' })).toHaveAttribute('href', '/stores/products')
    expect(screen.getByRole('button', { name: /Cart is empty/ })).toBeDisabled()
  })

  it('a products request that fails offers Try again, stays busy while it retries and lands on the card title', async () => {
    runtime.api.listMenu.mockRejectedValueOnce(new Error('boom'))
    const user = userEvent.setup()
    renderArrival()
    const card = within(document.querySelector('[data-slot="arrival-test-order"]'))
    expect(await card.findByText('We could not load your products.')).toBeInTheDocument()

    const retry = deferred()
    runtime.api.listMenu.mockReturnValueOnce(retry.promise)
    await user.click(card.getByRole('button', { name: 'Try again' }))
    const button = card.getByRole('button', { name: 'Try again' })
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(document.activeElement).toBe(button)
    expect(card.getByText('We could not load your products.')).toBeInTheDocument()

    await act(async () => retry.resolve(menuOf(PRODUCTS)))
    expect(await card.findByText('Pho tai')).toBeInTheDocument()
    expect(card.queryByText('We could not load your products.')).not.toBeInTheDocument()
    expect(document.activeElement).toBe(card.getByRole('heading', { level: 3, name: 'Try a demo order' }))
  })

  it('«Clear cart» empties the cart', async () => {
    const user = userEvent.setup()
    renderArrival()
    await user.click(await screen.findByRole('button', { name: 'Add Pho tai' }))
    await user.click(screen.getByRole('button', { name: 'Clear cart' }))
    expect(screen.getByRole('button', { name: /Cart is empty/ })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Clear cart' })).not.toBeInTheDocument()
  })
})

describe('getBookingUrl', () => {
  it('prefers the onboarding page, falls back to the trial offer, and accepts only https', () => {
    expect(getBookingUrl({ onboarding: { booking_url: 'https://a.example/x' }, trial_extension: { booking_url: 'https://b.example/y' } })).toBe('https://a.example/x')
    expect(getBookingUrl({ trial_extension: { booking_url: 'https://b.example/y' } })).toBe('https://b.example/y')
    expect(getBookingUrl({ onboarding: { booking_url: 'http://a.example/x' } })).toBeNull()
    expect(getBookingUrl({ onboarding: { booking_url: 'javascript:alert(1)' } })).toBeNull()
    expect(getBookingUrl(undefined)).toBeNull()
  })
})
