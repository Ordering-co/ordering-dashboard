import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import SCHEMA from './themeNodesFixture.json'
import { BuilderSiteSettings } from '../../../../../components/Builder/BuilderSiteSettings'

vi.mock('../../../../../index', () => ({ useLanguage: () => [{}, (_key, fallback) => fallback], HtmlEditor: ({ UIComponent, ...props }) => <UIComponent {...props} /> }))
vi.mock('../../Shared/RichHtmlEditor/CodeEditor', () => ({ default: () => null }))
vi.mock('../../../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'http://api/v400/en/development', appInternalName: 'dashboard' }] }))
vi.mock('../../../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'tok' }] }))

import { SiteSettingsEditor } from '../ThemeSchemaEditor/SiteSettings'

const schema = structuredClone(SCHEMA)
schema.site.experience = {
  $type: 'option',
  $value: 'online_ordering',
  $extensions: {
    'co.ordering': { options: ['online_ordering', 'full_website'] },
    'co.ordering.editor': {
      label: { default: 'Website experience' },
      control: 'cards',
      options: [
        { value: 'online_ordering', label: { default: 'Online Ordering Only' } },
        { value: 'full_website', label: { default: 'Full Website + Online Ordering' } }
      ]
    }
  }
}
schema.editor.sections.find(section => section.key === 'site').groups.push({ key: 'experience', label: { default: 'Website experience' }, paths: ['site.experience'] })

const siteFor = (mode) => ({
  current: { site: { experience: 'full_website' } },
  edits: {},
  fieldErrors: {},
  errorCodes: [],
  scope: { mode, businessId: mode === 'single_store' ? 7 : null, franchiseId: mode === 'franchise' ? 3 : null },
  scopeOptions: {},
  hasEdits: true,
  setValue: vi.fn(),
  setScope: vi.fn(),
  setScopeMode: vi.fn(),
  loadScopeOptions: vi.fn(),
  save: vi.fn(),
  discard: vi.fn()
})

describe('SiteSettings website experience', () => {
  it('removes the experience controls for tracking, restores them for each other type, and keeps the actions', () => {
    const site = siteFor('marketplace')
    const view = renderWithProviders(<SiteSettingsEditor schema={schema} site={site} />)
    expect(screen.getByRole('radio', { name: /Full Website \+ Online Ordering/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Order tracking' }))
    expect(site.setScopeMode).toHaveBeenCalledWith('tracking')
    view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, scope: siteFor('tracking').scope }} />)
    expect(screen.queryByText('Website experience')).toBeNull()
    expect(screen.queryByRole('radio', { name: /Online Ordering/ })).toBeNull()
    expect(site.setValue).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(site.save).toHaveBeenCalledOnce()
    expect(site.discard).toHaveBeenCalledOnce()
    for (const mode of ['marketplace', 'single_store', 'franchise']) {
      view.rerender(<SiteSettingsEditor schema={schema} site={{ ...site, scope: siteFor(mode).scope }} />)
      expect(screen.getByRole('radio', { name: /Full Website \+ Online Ordering/ })).toBeInTheDocument()
    }
  })

  it('does not mount the experience controls on opening a saved tracking site', () => {
    const site = siteFor('tracking')
    renderWithProviders(<SiteSettingsEditor schema={schema} site={site} />)
    expect(screen.queryByText('Website experience')).toBeNull()
    expect(screen.queryByRole('radio', { name: /Online Ordering/ })).toBeNull()
    expect(site.setValue).not.toHaveBeenCalled()
  })
})

const renderSavedSite = (trackingOnly) => {
  const saved = {
    id: 45,
    name: 'Burger Town',
    business_id: null,
    franchise_id: null,
    settings: { experience: 'full_website', tracking_only: trackingOnly }
  }
  const writes = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url, request) => {
    if (request?.method === 'GET' && url.endsWith('/products/45/theme/schema')) {
      return { ok: true, status: 200, json: async () => ({ result: { schema } }) }
    }
    if (request?.method === 'PUT' && url.endsWith('/products/45')) {
      const { settings, ...fields } = JSON.parse(request.body)
      writes({ ...fields, settings })
      return { ok: true, status: 200, json: async () => ({ result: { ...saved, ...fields, settings: { ...saved.settings, ...settings } } }) }
    }
    throw new Error(`Unexpected request: ${url}`)
  }))
  const Editor = (site) => site.schemaState.schema && <SiteSettingsEditor schema={site.schemaState.schema} site={site} />
  const Website = () => {
    const [product, setProduct] = React.useState(saved)
    return <BuilderSiteSettings UIComponent={Editor} productId={saved.id} product={product} onProductChange={setProduct} />
  }
  renderWithProviders(<Website />)
  return writes
}

const radio = (name) => screen.getByRole('radio', { name })
const save = () => screen.getByRole('button', { name: 'Save' })
const discard = () => screen.getByRole('button', { name: 'Discard' })

describe('saving Website settings as Order tracking', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('restores the experience draft before Save and keeps the saved experience after Save', async () => {
    const writes = renderSavedSite(false)
    await screen.findByRole('radio', { name: 'Marketplace' })
    expect(radio(/Full Website/)).toBeChecked()

    fireEvent.click(radio('Online Ordering Only'))
    fireEvent.click(radio('Order tracking'))
    expect(screen.queryByRole('radio', { name: /Online Ordering/ })).not.toBeInTheDocument()
    fireEvent.click(radio('Marketplace'))
    expect(radio('Online Ordering Only')).toBeChecked()

    fireEvent.click(radio('Order tracking'))
    fireEvent.click(save())
    await waitFor(() => expect(save()).toBeDisabled())
    expect(discard()).toBeDisabled()
    expect(radio('Order tracking')).toBeChecked()
    expect(writes).toHaveBeenCalledExactlyOnceWith({
      name: 'Burger Town',
      business_id: null,
      franchise_id: null,
      settings: { tracking_only: true }
    })

    fireEvent.click(radio('Marketplace'))
    expect(radio(/Full Website/)).toBeChecked()
  })

  it('clears the hidden draft without a PUT when the saved type is already Order tracking', async () => {
    const writes = renderSavedSite(true)
    await screen.findByRole('radio', { name: 'Order tracking', checked: true })
    fireEvent.click(radio('Marketplace'))
    fireEvent.click(radio('Online Ordering Only'))
    fireEvent.click(radio('Order tracking'))
    fireEvent.click(save())
    await waitFor(() => expect(save()).toBeDisabled())
    expect(discard()).toBeDisabled()
    expect(writes).not.toHaveBeenCalled()

    fireEvent.click(radio('Marketplace'))
    expect(radio(/Full Website/)).toBeChecked()
  })
})

describe('SiteSettings app QR', () => {
  it('uses the website’s active domain and offers both downloads in the app group', () => {
    renderWithProviders(<SiteSettingsEditor schema={schema} site={{ ...siteFor('marketplace'), product: { domain: 'shop.example.com', temporal_domain: 'preview.example.com' } }} />)
    expect(screen.getByRole('link', { name: 'https://shop.example.com/app' })).toHaveAttribute('href', 'https://shop.example.com/app')
    expect(screen.getByRole('img', { name: 'App download QR code' }).querySelector('path')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Download PNG' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download SVG' })).toBeInTheDocument()
  })
})

describe('SiteSettings tracking', () => {
  it('warns on the field only when the same ID appears in the effective third-party code', () => {
    const trackingSchema = structuredClone(schema)
    trackingSchema.site.tracking = {
      ga4_id: {
        $type: 'string',
        $value: '',
        $extensions: {
          'co.ordering': { pattern: '^G-[A-Z0-9]+$' },
          'co.ordering.editor': { label: { default: 'GA4 measurement ID' }, control: 'text' }
        }
      }
    }
    trackingSchema.editor.sections.find(section => section.key === 'site').groups.push({
      key: 'site_tracking', paths: ['site.tracking.ga4_id']
    })
    const site = {
      ...siteFor('marketplace'),
      current: { site: { tracking: { ga4_id: 'G-CODE123' }, third_party_code: { head: '<script>gtag("config", "G-CODE123")</script>' } } }
    }
    const notice = 'This ID is also in third-party code. The website loads it once.'
    const view = renderWithProviders(<SiteSettingsEditor schema={trackingSchema} site={site} />)
    const field = screen.getByRole('textbox', { name: 'GA4 measurement ID' })
    expect(field).toHaveAccessibleDescription(notice)
    fireEvent.change(field, { target: { value: 'wrong-format' } })
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(site.setValue).not.toHaveBeenCalled()
    fireEvent.blur(field)
    expect(field).toHaveValue('G-CODE123')
    view.rerender(<SiteSettingsEditor schema={trackingSchema} site={{ ...site, edits: { site: { third_party_code: { head: '<script>gtag("config", "G-CODE1234")</script>' } } } }} />)
    expect(screen.queryByText(notice)).toBeNull()
    view.rerender(<SiteSettingsEditor schema={trackingSchema} site={{ ...site, edits: { site: { third_party_code: { head: null } } } }} />)
    expect(screen.queryByText(notice)).toBeNull()
  })
})

describe('form recipients', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reads the franchise main store email, preserves the draft on an API error and reads back confirmation statuses', async () => {
    const confirmed = 'events@example.com'
    const pending = 'team@example.com'
    const added = 'booking@example.com'
    const saved = {
      id: 45,
      name: 'Burger Town',
      franchise_id: 3,
      settings: {
        experience: 'full_website',
        main_store: 7,
        form_recipients: { include_store: true, emails: [confirmed, pending], statuses: { [confirmed]: 'confirmed', [pending]: 'pending' } }
      }
    }
    const writes = vi.fn()
    const storeReads = vi.fn()
    const reply = (body, status = 200) => ({ ok: status === 200, status, json: async () => body })
    vi.stubGlobal('fetch', vi.fn(async (url, request) => {
      const { pathname, searchParams } = new URL(url)
      if (pathname.endsWith('/products/45/theme/schema')) return reply({ result: { schema } })
      if (pathname.endsWith('/businesses/7')) {
        storeReads(searchParams.get('params'))
        return reply({ result: { id: 7, email: 'main-store@example.com' } })
      }
      if (pathname.endsWith('/franchises/3')) return reply({ result: { id: 3, name: 'Burger Town' } })
      if (pathname.endsWith('/franchises/3/businesses')) return reply({ result: [{ id: 7 }] })
      if (request.method === 'PUT' && pathname.endsWith('/products/45')) {
        const body = JSON.parse(request.body)
        writes(body)
        if (writes.mock.calls.length === 1) {
          return reply({ error: true, error_codes: ['settings.invalid'], errors: [{ path: 'site.form_recipients', code: 'form_recipients.invalid' }] }, 400)
        }
        const recipients = { ...body.settings.form_recipients, statuses: { [confirmed]: 'confirmed', [added]: 'pending' } }
        return reply({ result: { ...saved, settings: { ...saved.settings, form_recipients: recipients } } })
      }
      throw new Error(`Unexpected request: ${url}`)
    }))
    const Editor = (site) => site.schemaState.schema && <SiteSettingsEditor schema={site.schemaState.schema} site={site} />
    const Website = () => {
      const [product, setProduct] = React.useState(saved)
      return <BuilderSiteSettings UIComponent={Editor} productId={saved.id} product={product} onProductChange={setProduct} />
    }
    renderWithProviders(<Website />)

    expect(await screen.findByText('main-store@example.com')).toBeVisible()
    expect(storeReads).toHaveBeenCalledWith('email')
    expect(screen.getByText('Confirmed')).toBeVisible()
    expect(screen.getByText('Pending confirmation')).toBeVisible()

    fireEvent.change(screen.getByRole('textbox', { name: 'Additional email' }), { target: { value: added } })
    fireEvent.click(screen.getByRole('button', { name: 'Add email' }))
    expect(screen.getByText('Invited on save')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: `Remove ${pending}` }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Send to the store email' }))
    fireEvent.click(save())
    expect(await screen.findByText('Use the store email or add up to 10 different, valid email addresses.')).toBeVisible()
    expect(screen.getByText(added)).toBeVisible()
    expect(screen.queryByText(pending)).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Additional email' })).toHaveAttribute('aria-invalid', 'true')

    fireEvent.click(save())
    await waitFor(() => expect(save()).toBeDisabled())
    expect(screen.getByText('Pending confirmation')).toBeVisible()
    expect(screen.queryByText('Invited on save')).not.toBeInTheDocument()
    for (const [body] of writes.mock.calls) {
      expect(body).toEqual({ name: saved.name, settings: { form_recipients: { include_store: false, emails: [confirmed, added] } } })
    }
  })
})
