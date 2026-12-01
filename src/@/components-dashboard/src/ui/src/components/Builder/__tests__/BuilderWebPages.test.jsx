import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const state = vi.hoisted(() => ({ pages: {}, loadingLanguages: false, showToast: vi.fn() }))

const LANGUAGES = [
  { id: 1, code: 'en', name: 'English', enabled: true, default: true },
  { id: 2, code: 'es', name: 'Spanish', enabled: true, default: false },
  { id: 3, code: 'fr', name: 'French', enabled: false, default: false }
]

vi.mock('../../../../../index', () => ({
  BuilderSitePages: ({ UIComponent, ...props }) => <UIComponent {...props} {...state.pages} />,
  ToastType: { Success: 'SUCCESS', Error: 'ERROR' },
  useLanguage: () => [state.loadingLanguages ? { loading: true, languageList: [], language: { code: 'en' } } : { languageList: LANGUAGES, language: { code: 'en' } }, (_key, fallback) => fallback],
  useToast: () => [{}, { showToast: state.showToast }]
}))

import { BuilderWebPages } from '../BuilderWebPages'
import { SECTION_TYPES, draftFromPage, nextSectionId, toChanges, validate, withoutSection } from '../BuilderWebPages/pageModel'
import { getWebDetailTabs } from '../utils'

const product = { id: 45, name: 'Burger Town website', product_type: 'marketplace_website', settings: { experience: 'full_website' } }

const KITCHEN = {
  id: 7,
  site_id: 45,
  slug: 'our-kitchen',
  name: 'Our kitchen',
  enabled: true,
  public: true,
  seo_title: 'Kitchen | Luna',
  seo_description: 'Meet our kitchen',
  seo_image: null,
  sections: [
    { id: 'intro', type: 'rich_text', order: 0, visible: true, settings: { image: 'https://assets.example/kitchen.jpg' } },
    { id: 'order', type: 'order_cta', order: 1, visible: true, settings: {} }
  ],
  translations: {
    en: { name: 'Our kitchen', section_texts: { intro: { title: 'Our kitchen', body: 'Fresh every day.' }, order: { label: 'Order now' } } },
    es: { name: 'Nuestra cocina', section_texts: { intro: { title: 'Nuestra cocina', body: 'Fresco cada día.' }, order: { label: 'Pedir ahora' } } }
  }
}

const renderPages = (extra = {}, navigation) => {
  state.pages = {
    pagesState: { loading: false, error: false, pages: [] },
    reloadPages: vi.fn(),
    getPage: vi.fn(async () => ({ ok: true, errorCodes: [], page: KITCHEN })),
    createPage: vi.fn(async (body) => ({ ok: true, errorCodes: [], page: { id: 9, site_id: 45, enabled: true, public: true, ...body } })),
    updatePage: vi.fn(async (id, changes) => ({ ok: true, errorCodes: [], page: { ...KITCHEN, ...changes } })),
    deletePage: vi.fn(async () => ({ ok: true, errorCodes: [] })),
    ...extra
  }
  return renderWithProviders(<BuilderWebPages product={navigation ? { ...product, settings: { ...product.settings, navigation } } : product} />)
}

const withPages = { pagesState: { loading: false, error: false, pages: [KITCHEN, { ...KITCHEN, id: 8, slug: 'contact', name: 'Contact', enabled: false }] } }

const textbox = (name) => screen.getByRole('textbox', { name: new RegExp(`^${name}`) })

const addSection = async (user, name) => {
  await user.click(screen.getByRole('button', { name: 'Add section' }))
  await user.click(await screen.findByRole('menuitem', { name }))
  return screen.getByRole('group', { name })
}

const chooseLanguage = async (user, name) => {
  await user.click(screen.getByRole('combobox', { name: /^Language of the texts/ }))
  await user.click(await screen.findByRole('option', { name }))
}

describe('Pages tab of a Full Website', () => {
  beforeEach(() => {
    cleanup()
    state.showToast.mockReset()
    state.loadingLanguages = false
  })

  it('shows the tabs only on a Full Website, after Website settings', () => {
    expect(getWebDetailTabs(true, true).map(tab => tab.value)).toEqual(['general', 'site', 'pages', 'navigation', 'theme'])
    expect(getWebDetailTabs(true).map(tab => tab.value)).toEqual(['general', 'site', 'theme'])
  })

  it('invites to create the first page when there are none, and opens the editor from it', async () => {
    const user = userEvent.setup()
    renderPages()
    expect(screen.getByRole('heading', { name: 'No pages yet' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Create your first page' }))
    expect(screen.getByRole('heading', { level: 2, name: 'New page' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Create page' }).disabled).toBe(true)
  })

  it('lists the pages with their address and state', () => {
    renderPages(withPages)
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]).getByRole('button', { name: 'Our kitchen' })).toBeTruthy()
    expect(within(rows[0]).getByText('/page/our-kitchen')).toBeTruthy()
    expect(within(rows[0]).getByText('Published')).toBeTruthy()
    expect(within(rows[1]).getByText('/page/contact')).toBeTruthy()
    expect(within(rows[1]).getByText('Off')).toBeTruthy()
  })

  it('offers to retry a list that doesn’t load', () => {
    const reloadPages = vi.fn()
    renderPages({ pagesState: { loading: false, error: true, pages: [] }, reloadPages })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(reloadPages).toHaveBeenCalled()
  })

  it('creates a page with two sections and two languages: the contract’s body', async () => {
    const user = userEvent.setup()
    renderPages()
    await user.click(screen.getByRole('button', { name: 'Create your first page' }))
    await user.type(textbox('Page name'), 'Our kitchen')
    // The address follows the name until it is edited
    expect(textbox('Address').value).toBe('our-kitchen')
    await user.type(textbox('Search title'), 'Kitchen | Luna')
    await user.type(textbox('Search description'), 'Meet our kitchen')

    const intro = await addSection(user, 'Text and image')
    await user.type(within(intro).getByRole('textbox', { name: /^Title/ }), 'Our kitchen')
    await user.type(within(intro).getByRole('textbox', { name: /^Text/ }), 'Fresh every day.')
    await user.type(within(intro).getByRole('textbox', { name: /^Image link/ }), 'https://assets.example/kitchen.jpg')
    const order = await addSection(user, 'Order button')
    await user.type(within(order).getByRole('textbox', { name: /^Button text/ }), 'Order now')

    // The other language falls back to the default one, and says so
    await chooseLanguage(user, 'Spanish')
    expect(screen.getByText('Anything you leave empty shows in English, the default language.')).toBeTruthy()
    expect(textbox('Page name').getAttribute('placeholder')).toBe('Our kitchen')
    await user.type(textbox('Page name'), 'Nuestra cocina')
    await user.type(within(screen.getByRole('group', { name: 'Text and image' })).getByRole('textbox', { name: /^Title/ }), 'Nuestra cocina')
    await user.type(within(screen.getByRole('group', { name: 'Text and image' })).getByRole('textbox', { name: /^Text/ }), 'Fresco cada día.')
    await user.type(within(screen.getByRole('group', { name: 'Order button' })).getByRole('textbox', { name: /^Button text/ }), 'Pedir ahora')

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create page' })) })
    expect(state.pages.createPage).toHaveBeenCalledTimes(1)
    expect(state.pages.createPage).toHaveBeenCalledWith({
      slug: 'our-kitchen',
      name: 'Our kitchen',
      seo_title: 'Kitchen | Luna',
      seo_description: 'Meet our kitchen',
      sections: [
        { id: 'rich_text-1', type: 'rich_text', order: 0, visible: true, settings: { image: 'https://assets.example/kitchen.jpg' } },
        { id: 'order_cta-1', type: 'order_cta', order: 1, visible: true, settings: {} }
      ],
      translations: {
        en: { name: 'Our kitchen', section_texts: { 'rich_text-1': { title: 'Our kitchen', body: 'Fresh every day.' }, 'order_cta-1': { label: 'Order now' } } },
        es: { name: 'Nuestra cocina', section_texts: { 'rich_text-1': { title: 'Nuestra cocina', body: 'Fresco cada día.' }, 'order_cta-1': { label: 'Pedir ahora' } } }
      }
    })
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Page created')
    // The page is now an existing one: nothing to save
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true)
  })

  it('sends only what changed: reordering and hiding sections replace the sections, nothing else', async () => {
    const user = userEvent.setup()
    renderPages(withPages)
    await user.click(screen.getByRole('button', { name: 'Our kitchen' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Our kitchen' })).toBeTruthy()
    expect(state.pages.getPage).toHaveBeenCalledWith(7)

    await user.click(screen.getByRole('button', { name: 'Move Order button up' }))
    await user.click(screen.getByRole('switch', { name: 'Show Text and image' }))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })) })
    expect(state.pages.updatePage).toHaveBeenCalledWith(7, {
      sections: [
        { id: 'order', type: 'order_cta', order: 0, visible: true, settings: {} },
        { id: 'intro', type: 'rich_text', order: 1, visible: false, settings: { image: 'https://assets.example/kitchen.jpg' } }
      ]
    })
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Page saved')
  })

  it('removes a section with its texts and keeps the rest, and Discard goes back to what is saved', async () => {
    const user = userEvent.setup()
    renderPages(withPages)
    await user.click(screen.getByRole('button', { name: 'Our kitchen' }))
    await screen.findByRole('heading', { level: 2, name: 'Our kitchen' })
    await user.click(screen.getByRole('button', { name: 'Remove Order button' }))
    expect(screen.queryByRole('button', { name: 'Move Order button up' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(screen.getByRole('button', { name: 'Move Order button up' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Remove Order button' }))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })) })
    const [, changes] = state.pages.updatePage.mock.calls[0]
    expect(changes.sections.map(section => section.id)).toEqual(['intro'])
    // The removed section’s texts go from every language
    expect(changes.translations.en.section_texts).toEqual({ intro: { title: 'Our kitchen', body: 'Fresh every day.' } })
    expect(changes.translations.es.section_texts).toEqual({ intro: { title: 'Nuestra cocina', body: 'Fresco cada día.' } })
  })

  it('checks the address before asking the API', async () => {
    const user = userEvent.setup()
    renderPages()
    await user.click(screen.getByRole('button', { name: 'Create your first page' }))
    await user.type(textbox('Page name'), 'Our kitchen')
    await user.clear(textbox('Address'))
    await user.type(textbox('Address'), 'Our Kitchen!')
    expect(screen.getByText('Use lowercase letters, numbers and hyphens.')).toBeTruthy()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create page' })) })
    expect(state.pages.createPage).not.toHaveBeenCalled()
    await user.clear(textbox('Address'))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create page' })) })
    expect(screen.getByText('Enter the address of the page.')).toBeTruthy()
    expect(state.pages.createPage).not.toHaveBeenCalled()
  })

  it('shows slug.unique under the address, and clears it once the address changes', async () => {
    const user = userEvent.setup()
    renderPages({ createPage: vi.fn(async () => ({ ok: false, errorCodes: ['slug.unique'], page: null })) })
    await user.click(screen.getByRole('button', { name: 'Create your first page' }))
    await user.type(textbox('Page name'), 'Contact')
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create page' })) })
    expect(screen.getByText('Another page already uses this address. Choose a different one.')).toBeTruthy()
    // What was typed stays
    expect(textbox('Address').value).toBe('contact')
    await user.type(textbox('Address'), '-us')
    expect(screen.queryByText('Another page already uses this address. Choose a different one.')).toBeNull()
  })

  it.each([
    ['page.invalid', 'Some details of this page aren’t valid. Check the ones marked and try again.'],
    ['sections.invalid', 'A section isn’t valid. Check that each form has a type and each image is a link.'],
    ['translations.invalid', 'A translation isn’t valid. Check the texts of each language.'],
    ['page.not_found', 'This page doesn’t exist anymore. Go back to the list.']
  ])('shows %s as an alert and keeps the editor', async (code, message) => {
    const user = userEvent.setup()
    renderPages({ createPage: vi.fn(async () => ({ ok: false, errorCodes: [code], page: null })) })
    await user.click(screen.getByRole('button', { name: 'Create your first page' }))
    await user.type(textbox('Page name'), 'Contact')
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create page' })) })
    expect(screen.getByRole('alert').textContent).toBe(message)
    expect(textbox('Page name').value).toBe('Contact')
  })

  it('doesn’t take app as an address, before asking the API or from it', async () => {
    const user = userEvent.setup()
    renderPages({ createPage: vi.fn(async () => ({ ok: false, errorCodes: ['slug.reserved'], page: null })) })
    await user.click(screen.getByRole('button', { name: 'Create your first page' }))
    await user.type(textbox('Page name'), 'App')
    expect(textbox('Address').value).toBe('app')
    const message = 'The address “app” is kept for the app download. Choose a different one.'
    expect(screen.getByText(message)).toBeTruthy()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create page' })) })
    expect(state.pages.createPage).not.toHaveBeenCalled()

    // The API's slug.reserved lands under the address too (a client that is behind the API), and goes once it changes
    await user.clear(textbox('Address'))
    await user.type(textbox('Address'), 'our-app')
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create page' })) })
    expect(state.pages.createPage).toHaveBeenCalledTimes(1)
    expect(screen.getByText(message)).toBeTruthy()
    // Only the field's own error: no generic message above
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(textbox('Address').getAttribute('aria-invalid')).toBe('true')
    await user.type(textbox('Address'), '-2')
    expect(screen.queryByText(message)).toBeNull()
  })

  it('starts a new section empty even when it takes the id of one removed before', async () => {
    const user = userEvent.setup()
    renderPages()
    await user.click(screen.getByRole('button', { name: 'Create your first page' }))
    await user.type(textbox('Page name'), 'Order')
    const first = await addSection(user, 'Order button')
    await user.type(within(first).getByRole('textbox', { name: /^Button text/ }), 'Order now')
    await user.click(screen.getByRole('button', { name: 'Remove Order button' }))
    const second = await addSection(user, 'Order button')
    expect(within(second).getByRole('textbox', { name: /^Button text/ }).value).toBe('')
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create page' })) })
    expect(state.pages.createPage.mock.calls[0][0].translations.en.section_texts).toEqual({})
  })

  it('shows the thumbnail of an image link, and hides it when the image doesn’t load', async () => {
    const user = userEvent.setup()
    const view = renderPages()
    await user.click(screen.getByRole('button', { name: 'Create your first page' }))
    const intro = await addSection(user, 'Text and image')
    await user.type(within(intro).getByRole('textbox', { name: /^Image link/ }), 'https://assets.example/missing.jpg')
    const thumb = () => view.container.querySelector('.odc-bp-thumb')
    expect(thumb().getAttribute('src')).toBe('https://assets.example/missing.jpg')
    fireEvent.error(thumb())
    expect(thumb()).toBeNull()
    // Another link gets its own try
    await user.type(within(intro).getByRole('textbox', { name: /^Image link/ }), '2')
    expect(thumb().getAttribute('src')).toBe('https://assets.example/missing.jpg2')
  })

  it('waits for the project’s languages before opening the editor', async () => {
    const user = userEvent.setup()
    state.loadingLanguages = true
    const view = renderPages(withPages)
    await user.click(screen.getByRole('button', { name: 'New page' }))
    expect(screen.queryByRole('textbox', { name: /^Page name/ })).toBeNull()
    expect(screen.getByText('Loading')).toBeTruthy()
    state.loadingLanguages = false
    view.rerender(<BuilderWebPages product={product} />)
    expect(textbox('Page name')).toBeTruthy()
  })

  it('asks before changing the address of a page the navigation links to', async () => {
    const user = userEvent.setup()
    const navigation = { header: [{ type: 'page', target: 'our-kitchen', order: 0, labels: { en: 'Kitchen' } }], footer: [] }
    renderPages(withPages, navigation)
    await user.click(screen.getByRole('button', { name: 'Our kitchen' }))
    await screen.findByRole('heading', { level: 2, name: 'Our kitchen' })
    await user.clear(textbox('Address'))
    await user.type(textbox('Address'), 'the-kitchen')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Change the address of this page?' })
    expect(state.pages.updatePage).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(state.pages.updatePage).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await act(async () => { fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Change address' })) })
    expect(state.pages.updatePage).toHaveBeenCalledWith(7, { slug: 'the-kitchen' })
  })

  it('changes the address without asking when the navigation doesn’t link to it', async () => {
    const user = userEvent.setup()
    renderPages(withPages, { header: [{ type: 'page', target: 'contact', order: 0, labels: { en: 'Contact' } }], footer: [] })
    await user.click(screen.getByRole('button', { name: 'Our kitchen' }))
    await screen.findByRole('heading', { level: 2, name: 'Our kitchen' })
    await user.clear(textbox('Address'))
    await user.type(textbox('Address'), 'the-kitchen')
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })) })
    expect(state.pages.updatePage).toHaveBeenCalledWith(7, { slug: 'the-kitchen' })
  })

  it('asks before deleting a page, and deletes it', async () => {
    const user = userEvent.setup()
    renderPages(withPages)
    await user.click(screen.getByRole('button', { name: 'Delete Contact' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Contact?' })
    expect(state.pages.deletePage).not.toHaveBeenCalled()
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Delete page' })) })
    expect(state.pages.deletePage).toHaveBeenCalledWith(8)
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Page deleted')
  })

  it('asks before leaving an editor with changes', async () => {
    const user = userEvent.setup()
    renderPages(withPages)
    await user.click(screen.getByRole('button', { name: 'Our kitchen' }))
    await screen.findByRole('heading', { level: 2, name: 'Our kitchen' })
    await user.click(screen.getByRole('button', { name: 'All pages' }))
    // Nothing changed: back to the list
    expect(screen.getByRole('button', { name: 'New page' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Our kitchen' }))
    await screen.findByRole('heading', { level: 2, name: 'Our kitchen' })
    await user.click(screen.getByRole('switch', { name: 'Enabled' }))
    await user.click(screen.getByRole('button', { name: 'All pages' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Leave without saving?' })
    await user.click(within(dialog).getByRole('button', { name: 'Leave' }))
    expect(screen.getByRole('button', { name: 'New page' })).toBeTruthy()
  })
})

describe('page model', () => {
  const draft = draftFromPage(KITCHEN, 'en')

  it('reads a page as a draft and gives it back with nothing changed', () => {
    expect(toChanges(draft, draftFromPage(KITCHEN, 'en'), 'en')).toEqual({})
  })

  it('sends a cleared SEO field as null and a changed language whole', () => {
    const next = { ...draft, seo_title: '', translations: { ...draft.translations, es: { name: 'Nuestra cocina', section_texts: {} } } }
    expect(toChanges(draft, next, 'en')).toEqual({
      seo_title: null,
      translations: { es: { name: 'Nuestra cocina', section_texts: {} } }
    })
  })

  it('drops a FAQ’s blank rows and the texts that are empty', () => {
    const faq = { ...draft, sections: [{ id: 'faq-1', type: 'faq', visible: true, settings: {} }], translations: { en: { name: 'Our kitchen', section_texts: { 'faq-1': { title: ' ', items: [{ question: 'Open?', answer: 'Yes' }, { question: '', answer: '' }] } } } } }
    expect(toChanges(draft, faq, 'en').translations.en.section_texts).toEqual({ 'faq-1': { items: [{ question: 'Open?', answer: 'Yes' }] } })
  })

  it('numbers section ids without repeating one, and knows the whole catalog', () => {
    expect(nextSectionId('faq', [{ id: 'faq-1' }, { id: 'faq-3' }])).toBe('faq-2')
    expect(SECTION_TYPES).toEqual(['rich_text', 'gallery', 'form', 'faq', 'order_cta', 'app_cta', 'html', 'reviews', 'visit', 'locations'])
  })

  it('takes a removed section’s texts out of every language', () => {
    const next = withoutSection(draft, 'order')
    expect(next.sections.map(section => section.id)).toEqual(['intro'])
    expect(Object.keys(next.translations.en.section_texts)).toEqual(['intro'])
    expect(Object.keys(next.translations.es.section_texts)).toEqual(['intro'])
    expect(draft.translations.en.section_texts.order).toEqual({ label: 'Order now' })
  })

  it('validates the address, the name and the image links', () => {
    const bad = { ...draft, slug: 'Our kitchen', seo_image: 'ftp://x', translations: { en: { name: '', section_texts: {} } }, sections: [{ id: 'g', type: 'gallery', visible: true, settings: { images: ['nope'] } }] }
    expect(validate(bad, 'en')).toEqual({ slug: 'format', name: 'required', seo_image: 'url', 'section.g.images': 'url' })
    expect(validate(draft, 'en')).toEqual({})
    expect(validate({ ...draft, slug: 'app' }, 'en')).toEqual({ slug: 'reserved' })
    expect(validate({ ...draft, slug: 'app-2' }, 'en')).toEqual({})
  })
})
