import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

import { modalsSchema, modalsSettings } from './modalsSchemaFixture'

const state = vi.hoisted(() => ({ site: {}, setValue: null, showToast: null }))

// The controller is replaced by one that keeps the edits (what `setValue` does), so the screen reacts as it does with the real one
vi.mock('../../../../../index', async () => {
  const React = await import('react')
  const setIn = (tree, [key, ...rest], value) => ({ ...tree, [key]: rest.length ? setIn(tree?.[key] || {}, rest, value) : value })
  const Controller = ({ UIComponent, ...props }) => {
    const [edits, setEdits] = React.useState({})
    return (
      <UIComponent
        {...props}
        {...state.site}
        edits={edits}
        hasEdits={Object.keys(edits).length > 0}
        setValue={(path, value) => { state.setValue(path, value); setEdits(prev => setIn(prev, path, value)) }}
        discard={() => setEdits({})}
      />
    )
  }
  return {
    BuilderSiteSettings: Controller,
    ToastType: { Success: 'SUCCESS', Error: 'ERROR' },
    useLanguage: () => [{}, (_key, fallback) => fallback],
    useToast: () => [{}, { showToast: state.showToast }],
    // the project's date format (dates_general_format through parseDate): a marker, so a row shows it and not an ISO date
    useUtils: () => [{ parseDate: (value, options) => `date:${value}:${options?.dateOnly ? 'day' : 'full'}` }]
  }
})

import { BuilderWebModals } from '../BuilderWebModals'
import { SiteSettingsEditor } from '../ThemeSchemaEditor/SiteSettings'

const product = { id: 45, name: 'Burger Town website', product_type: 'marketplace_website' }
const APP_IDS = { smart_banner: { apple_id: '123456789', android_id: '' } }

const app = { enabled: true, name: 'App: 15% first order', template: 'app', variant: 'a', title: '15% off', trigger: 'delay', delay_seconds: 5, devices: 'mobile', cta_target: 'app_store' }
const offer = { enabled: true, name: '$12 Meals', template: 'offer', variant: 'b', code: 'PARTY10', starts_on: '2999-12-01' }
const news = { enabled: false, name: 'Thanksgiving hours', template: 'announcement', variant: 'a' }

const renderModals = ({ settings = modalsSettings(app, offer, news, APP_IDS), schema = modalsSchema(), ...extra } = {}) => {
  state.site = {
    schemaState: { loading: false, error: false, schema, format: null },
    reloadSchema: vi.fn(),
    current: { site: settings },
    fieldErrors: {},
    errorCodes: [],
    saving: false,
    uploadImage: vi.fn(),
    save: vi.fn(async () => ({ ok: true, errorCodes: [] })),
    ...extra
  }
  return renderWithProviders(<BuilderWebModals product={product} onGoToSettings={extra.onGoToSettings} />)
}

const row = (name) => screen.getByRole('button', { name }).closest('tr')

describe('Modals tab: the list', () => {
  beforeEach(() => {
    cleanup()
    state.setValue = vi.fn()
    state.showToast = vi.fn()
  })

  it('lists a row per slot in use, with its template, status, when and where, in priority order', () => {
    renderModals()
    const names = screen.getAllByRole('button').map(button => button.textContent).filter(text => [app.name, offer.name, news.name].includes(text))
    expect(names).toEqual([app.name, offer.name, news.name])
    const first = within(row(app.name))
    expect(first.getByText('App with discount')).toBeInTheDocument()
    expect(first.getByText('Active')).toBeInTheDocument()
    expect(first.getByText('After 5 s · Home, Store and menu · Phone')).toBeInTheDocument()
    expect(within(row(offer.name)).getByText('Scheduled · date:2999-12-01:day')).toBeInTheDocument()
    expect(within(row(news.name)).getByText('Draft')).toBeInTheDocument()
  })

  it('says Ended for a modal whose end date passed, and names a modal by its headline or template without a name', () => {
    renderModals({ settings: modalsSettings({ ...app, name: '', title: '', ends_on: '2000-01-01' }, null, null, APP_IDS) })
    expect(screen.getByText('Ended')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'App with discount' })).toBeInTheDocument()
  })

  it('shows Views and Clicks as pending backend, and says the tracking events carry them', () => {
    renderModals()
    expect(screen.getByRole('columnheader', { name: 'Views' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Clicks' })).toBeInTheDocument()
    expect(screen.getAllByText('Pending backend')).toHaveLength(6)
    expect(screen.getByText(/modal_view and modal_click/)).toBeInTheDocument()
    expect(screen.getByText(/Google Analytics 4, Google Tag Manager or Meta Pixel/)).toBeInTheDocument()
  })

  it('moves a modal up or down by swapping the values of the two slots', () => {
    renderModals()
    expect(within(row(app.name)).getByRole('button', { name: /Move .* up/ })).toBeDisabled()
    fireEvent.click(within(row(offer.name)).getByRole('button', { name: `Move ${offer.name} up` }))
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm1', 'template'], 'offer')
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm2', 'template'], 'app')
    // what a slot doesn't set takes its default back
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm1', 'eyebrow'], null)
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('empties a slot after asking, and the row goes', () => {
    renderModals()
    fireEvent.click(within(row(news.name)).getByRole('button', { name: `Delete ${news.name}` }))
    const dialog = screen.getByRole('alertdialog')
    expect(within(dialog).getByText(`Delete ${news.name}?`)).toBeInTheDocument()
    expect(state.setValue).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete modal' }))
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm3', 'template'], null)
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm3', 'enabled'], null)
    expect(screen.queryByRole('button', { name: news.name })).toBeNull()
  })

  it('disables Create modal with the reason when the 3 places are in use', () => {
    renderModals()
    expect(screen.getByRole('button', { name: 'Create modal' })).toBeDisabled()
    expect(screen.getByText('All 3 places are in use. Delete a modal to create another.')).toBeInTheDocument()
  })
})

describe('Modals tab: create', () => {
  beforeEach(() => {
    cleanup()
    state.setValue = vi.fn()
    state.showToast = vi.fn()
  })

  it('offers the first free slot to a new modal and opens its editor', () => {
    renderModals({ settings: modalsSettings(app, null, news, APP_IDS) })
    fireEvent.click(screen.getByRole('button', { name: 'Create modal' }))
    const dialog = screen.getByRole('dialog', { name: 'Choose a template' })
    fireEvent.click(within(dialog).getByRole('radio', { name: /Promotion or coupon/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Use template' }))
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm2', 'template'], 'offer')
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm2', 'cta_target'], 'promotions')
    expect(screen.getByRole('heading', { level: 2, name: 'Promotion or coupon' })).toBeInTheDocument()
    // a promotion has a code, an app has the app switch
    expect(screen.getByRole('textbox', { name: 'Code' })).toBeInTheDocument()
    expect(screen.queryByRole('switch', { name: 'Only if they don’t have the app' })).toBeNull()
  })

  it('doesn’t let the App template be chosen without app IDs, and says where to set them up', () => {
    const onGoToSettings = vi.fn()
    renderModals({ settings: modalsSettings(null, null, null), onGoToSettings })
    fireEvent.click(screen.getByRole('button', { name: 'Create modal' }))
    const dialog = screen.getByRole('dialog', { name: 'Choose a template' })
    const appCard = within(dialog).getByRole('radio', { name: /App with discount/ })
    expect(appCard).toBeDisabled()
    expect(within(dialog).getByText(/Set up the app in Settings › Your app\./)).toBeInTheDocument()
    expect(within(dialog).getByRole('radio', { name: /Promotion or coupon/ })).toBeChecked()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open Website settings' }))
    expect(onGoToSettings).toHaveBeenCalled()
  })

  it('lets the App template be chosen with an app ID', () => {
    renderModals({ settings: modalsSettings(null, null, null, APP_IDS) })
    fireEvent.click(screen.getByRole('button', { name: 'Create modal' }))
    const appCard = within(screen.getByRole('dialog', { name: 'Choose a template' })).getByRole('radio', { name: /App with discount/ })
    expect(appCard).toBeEnabled()
    expect(appCard).toBeChecked()
  })

  it('says there are no modals yet, with the way to create one', () => {
    renderModals({ settings: modalsSettings(null, null, null, APP_IDS) })
    expect(screen.getByRole('heading', { level: 2, name: 'No modals yet' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Create modal' })).toHaveLength(1)
  })

  it('says so when the website’s schema has no modals', () => {
    renderModals({ schema: modalsSchema({ withModals: false }) })
    expect(screen.getByRole('heading', { level: 2, name: 'This website has no modals yet' })).toBeInTheDocument()
  })
})

describe('Modals tab: the editor', () => {
  beforeEach(() => {
    cleanup()
    state.setValue = vi.fn()
    state.showToast = vi.fn()
  })

  const open = (name) => fireEvent.click(screen.getByRole('button', { name }))

  it('edits a modal, shows it in the preview as it is written, and saves with a toast', async () => {
    renderModals()
    open(app.name)
    const headline = screen.getByRole('textbox', { name: 'Headline' })
    expect(headline).toHaveValue('15% off')
    fireEvent.change(headline, { target: { value: 'Get 20% off' } })
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm1', 'title'], 'Get 20% off')
    const preview = screen.getByRole('complementary', { name: 'Preview' })
    expect(within(preview).getByText('Get 20% off')).toBeInTheDocument()
    expect(preview.querySelector('.odc-bm-modal')).toHaveAttribute('data-device', 'mobile')
    fireEvent.click(within(preview).getByRole('button', { name: 'Computer' }))
    expect(preview.querySelector('.odc-bm-modal')).toHaveAttribute('data-device', 'desktop')
    fireEvent.click(screen.getByRole('button', { name: 'B' }))
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm1', 'variant'], 'b')
    expect(preview.querySelector('.odc-bm-modal')).toHaveAttribute('data-variant', 'b')
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })) })
    expect(state.site.save).toHaveBeenCalled()
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Modals saved')
  })

  it('writes its switch, trigger, pages, devices, frequency and dates under site.modals.<slot>', () => {
    renderModals()
    open(offer.name)
    fireEvent.click(screen.getByRole('switch', { name: 'Active' }))
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm2', 'enabled'], false)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Other pages' }))
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm2', 'page_other'], true)
    fireEvent.click(screen.getByRole('button', { name: 'Computers' }))
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm2', 'devices'], 'desktop')
    fireEvent.change(screen.getByLabelText('Until (included)'), { target: { value: '2999-12-31' } })
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm2', 'ends_on'], '2999-12-31')
  })

  it('shows Checkout and payment as never shown, and the metrics as pending', () => {
    renderModals()
    open(app.name)
    expect(screen.getByText('Checkout and payment')).toBeInTheDocument()
    expect(screen.getByText('Never shown')).toBeInTheDocument()
    expect(screen.getAllByText('Pending backend')).toHaveLength(2)
    expect(screen.getByText(/modal_view, modal_click and modal_close/)).toBeInTheDocument()
  })

  it('checks the schema’s rules next to the field, and doesn’t save while one is broken', () => {
    renderModals()
    open(offer.name)
    fireEvent.change(screen.getByRole('textbox', { name: 'Code' }), { target: { value: 'not valid!' } })
    expect(screen.getByText('Use only letters, numbers, - and _.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByText('Fix the marked fields to save.')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('textbox', { name: 'Code' }), { target: { value: 'PARTY-10' } })
    expect(screen.queryByText('Use only letters, numbers, - and _.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('checks the link and that the end isn’t before the start', () => {
    renderModals()
    open(offer.name)
    fireEvent.click(screen.getByRole('combobox', { name: /Button goes to/ }))
    fireEvent.click(screen.getByRole('option', { name: 'Another link' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Link' }), { target: { value: 'catering' } })
    expect(screen.getByText('Start with / for a page of the website, or with https:// for another site.')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('textbox', { name: 'Link' }), { target: { value: '/catering' } })
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2999-02-01' } })
    fireEvent.change(screen.getByLabelText('Until (included)'), { target: { value: '2999-01-01' } })
    expect(screen.getByText('The end can’t be before the start.')).toBeInTheDocument()
  })

  it('sends the App template to the stores only: no destination to choose, no link', () => {
    renderModals()
    open(app.name)
    expect(screen.queryByRole('combobox', { name: /Button goes to/ })).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Link' })).toBeNull()
    expect(screen.getByText('App Store or Google Play (by phone)')).toBeInTheDocument()
  })

  it('fixes the destination when the template changes to App, and gives it back when it changes away', () => {
    renderModals({ settings: modalsSettings({ ...offer, enabled: true, starts_on: '' }, null, null, APP_IDS) })
    open(offer.name)
    fireEvent.click(screen.getByRole('radio', { name: /App with discount/ }))
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm1', 'template'], 'app')
    expect(state.setValue).toHaveBeenCalledWith(['site', 'modals', 'm1', 'cta_target'], 'app_store')
    expect(screen.queryByRole('combobox', { name: /Button goes to/ })).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: /Announcement/ }))
    expect(state.setValue).toHaveBeenLastCalledWith(['site', 'modals', 'm1', 'cta_target'], null)
    expect(screen.getByRole('combobox', { name: /Button goes to/ })).toBeInTheDocument()
  })

  it('asks for a link when the button has text and nowhere to go, and doesn’t save', () => {
    renderModals({ settings: modalsSettings(null, { ...offer, starts_on: '', cta_target: 'url', cta_label: 'Order now' }, null, APP_IDS) })
    open(offer.name)
    expect(screen.getByText('Add a link or clear the button text.')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('textbox', { name: 'Headline' }), { target: { value: 'x' } })
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.change(screen.getByRole('textbox', { name: 'Link' }), { target: { value: '/catering' } })
    expect(screen.queryByText('Add a link or clear the button text.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('goes back to the list, and Discard of an unsaved new modal leaves its place free', () => {
    renderModals({ settings: modalsSettings(null, null, null, APP_IDS) })
    fireEvent.click(screen.getByRole('button', { name: 'Create modal' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Use template' }))
    expect(screen.getByRole('heading', { level: 2, name: 'App with discount' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(screen.getByRole('heading', { level: 2, name: 'No modals yet' })).toBeInTheDocument()
  })

  it('warns that an App modal doesn’t show without an app ID', () => {
    renderModals({ settings: modalsSettings(app, null, null) })
    open(app.name)
    expect(screen.getByText(/doesn’t show on the website until the app has an ID/)).toBeInTheDocument()
  })
})

describe('Website settings leave the modals to their own tab', () => {
  it('doesn’t draw site.modals in the generic editor, whichever group holds them', () => {
    const schema = modalsSchema({ groups: [{ key: 'modals', label: { default: 'Modals' }, paths: ['site.modals'] }, { key: 'modals_slot', paths: ['site.modals.m1', 'site.modals.m2.title'] }] })
    schema.site.modals.m1.title.$extensions['co.ordering.editor'] = { label: { default: 'Modal headline' }, control: 'text' }
    schema.editor.sections.push({ key: 'modals', store: 'site', label: { default: 'Modals section' }, groups: [{ key: 'only', paths: ['site.modals'] }] })
    const site = { current: { site: {} }, edits: {}, fieldErrors: {}, errorCodes: [], scope: { mode: 'marketplace' }, scopeOptions: {}, setValue: vi.fn(), save: vi.fn(), discard: vi.fn() }
    renderWithProviders(<SiteSettingsEditor schema={schema} site={site} />)
    expect(screen.getByRole('textbox', { name: 'Website name' })).toBeInTheDocument()
    expect(screen.queryByText('Modal headline')).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Modal headline' })).toBeNull()
    expect(screen.queryByText('Modals')).toBeNull()
    expect(screen.queryByText('Modals section')).toBeNull()
  })
})
