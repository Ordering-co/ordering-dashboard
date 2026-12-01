import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const state = vi.hoisted(() => ({ nav: {}, loadingLanguages: false, showToast: vi.fn() }))

const LANGUAGES = [
  { id: 1, code: 'en', name: 'English', enabled: true, default: true },
  { id: 2, code: 'es', name: 'Spanish', enabled: true, default: false }
]

vi.mock('../../../../../index', () => ({
  BuilderSiteNavigation: ({ UIComponent, ...props }) => <UIComponent {...props} {...state.nav} />,
  ToastType: { Success: 'SUCCESS', Error: 'ERROR' },
  useLanguage: () => [state.loadingLanguages ? { loading: true, languageList: [], language: { code: 'en' } } : { languageList: LANGUAGES, language: { code: 'en' } }, (_key, fallback) => fallback],
  useToast: () => [{}, { showToast: state.showToast }]
}))

import { BuilderWebNavigation } from '../BuilderWebNavigation'
import { defaultNavigation, draftFromNavigation, toNavigation } from '../BuilderWebNavigation/navigationModel'

// The sections of the home page the schema names (pages.landing.sections)
const SCHEMA = {
  pages: {
    landing: {
      sections: {
        $type: 'sections',
        $value: [{ key: 'hero' }, { key: 'menu' }, { key: 'about' }],
        $extensions: {
          'co.ordering.editor': {
            options: [
              { value: 'hero', label: { key: 'BUILDER_THEME_PAGE_SECTION_LANDING_HERO', default: 'Hero' } },
              { value: 'menu', label: { key: 'BUILDER_THEME_PAGE_SECTION_LANDING_MENU', default: 'The menu' } },
              { value: 'about', label: { key: 'BUILDER_THEME_PAGE_SECTION_LANDING_ABOUT', default: 'Our story' } }
            ]
          }
        }
      }
    }
  }
}

const PAGES = [{ id: 1, slug: 'our-kitchen', name: 'Our kitchen' }, { id: 2, slug: 'catering', name: 'Catering' }]

const slugsOf = (...slugs) => slugs.map((slug, index) => ({ id: 10 + index, slug, name: slug }))
const DEFAULT_PAGES = slugsOf('our-story', 'contact-us', 'privacy', 'terms', 'accessibility')

const failure = (extra = {}) => ({ ok: false, errorCodes: ['settings.invalid'], errors: [{ path: 'site.navigation', code: 'navigation.invalid' }], ...extra })

const renderNavigation = ({ navigation, ...extra } = {}) => {
  state.nav = {
    pagesState: { loading: false, error: false, pages: PAGES },
    schemaState: { loading: false, error: false, schema: SCHEMA },
    reloadTargets: vi.fn(),
    saving: false,
    saveNavigation: vi.fn(async () => ({ ok: true, errorCodes: [], errors: [] })),
    ...extra
  }
  const product = { id: 45, name: 'Burger Town website', settings: { experience: 'full_website', ...(navigation === undefined ? {} : { navigation }) } }
  return renderWithProviders(<BuilderWebNavigation product={product} />)
}

const region = (name) => screen.getByRole('region', { name })

/** Adds a link to a list, opens on its fields, and fills them: `type` and `target` are the options' names. */
const addLink = async (user, list, { type, target, label, labels = {}, url }) => {
  await user.click(within(region(list)).getByRole('button', { name: 'Add link' }))
  const group = await screen.findByRole('group', { name: 'Link without a label' })
  if (type) {
    await user.click(within(group).getByRole('combobox', { name: /^Goes to/ }))
    await user.click(await screen.findByRole('option', { name: type }))
  }
  if (target) {
    await user.click(within(group).getByRole('combobox', { name: /^(Page|Section|Opens)/ }))
    await user.click(await screen.findByRole('option', { name: target }))
  }
  if (url) await user.type(within(group).getByRole('textbox', { name: /^Address/ }), url)
  await user.type(within(group).getByRole('textbox', { name: /^Text in English/ }), label)
  if (labels.es) await user.type(within(group).getByRole('textbox', { name: /^Text in Spanish/ }), labels.es)
  // Closing the row leaves the next new one alone on screen
  await user.click(within(region(list)).getByRole('button', { name: new RegExp(`^${label}`) }))
}

const EMPTY = { header: [], footer: [] }

describe('Navigation tab of a Full Website', () => {
  beforeEach(() => {
    cleanup()
    state.showToast.mockReset()
    state.loadingLanguages = false
  })

  it('starts from the contract’s default while nothing is saved, and saves nothing until something changes', async () => {
    const user = userEvent.setup()
    renderNavigation({ pagesState: { loading: false, error: false, pages: [...PAGES, ...DEFAULT_PAGES] } })
    expect(screen.getByText(/This is the default navigation/)).toBeTruthy()
    const header = within(region('Header')).getAllByRole('listitem').map(item => item.querySelector('.odc-bp-toggle-text').firstChild.textContent)
    expect(header).toEqual(['Menu', 'Our Story', 'Contact Us', 'Order now'])
    expect(within(region('Footer')).getAllByRole('listitem')).toHaveLength(9)
    // The footer keeps the links the website fills itself
    expect(within(region('Footer')).getByText('Built-in page · Social profiles')).toBeTruthy()
    expect(within(region('Footer')).getByText('Built-in page · App store badges')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Use default navigation' }).disabled).toBe(true)

    await user.click(within(region('Header')).getByRole('button', { name: 'Remove Contact Us' }))
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true)
    expect(state.nav.saveNavigation).not.toHaveBeenCalled()
  })

  it('seeds the default without the links to pages the site doesn’t have', () => {
    renderNavigation({ pagesState: { loading: false, error: false, pages: [...PAGES, ...slugsOf('our-story', 'privacy')] } })
    const names = (list) => within(region(list)).getAllByRole('listitem').map(item => item.querySelector('.odc-bp-toggle-text').firstChild.textContent)
    expect(names('Header')).toEqual(['Menu', 'Our Story', 'Order now'])
    expect(names('Footer')).toEqual(['Menu', 'Our Story', 'Order now', 'Privacy', 'Social', 'Get the app'])
    // The seed is the baseline: nothing to save
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true)
  })

  it('waits for the project’s languages and the pages before it shows the links', () => {
    state.loadingLanguages = true
    const view = renderNavigation()
    expect(screen.queryByRole('region', { name: 'Header' })).toBeNull()
    expect(screen.getByText('Loading')).toBeTruthy()
    state.loadingLanguages = false
    state.nav.pagesState = { loading: true, error: false, pages: [] }
    view.rerender(<BuilderWebNavigation product={{ id: 45, name: 'Burger Town website', settings: { experience: 'full_website' } }} />)
    expect(screen.queryByRole('region', { name: 'Header' })).toBeNull()
    state.nav.pagesState = { loading: false, error: false, pages: DEFAULT_PAGES }
    view.rerender(<BuilderWebNavigation product={{ id: 45, name: 'Burger Town website', settings: { experience: 'full_website' } }} />)
    expect(region('Header')).toBeTruthy()
  })

  it('keeps showing a built-in page saved outside the list of the Builder', async () => {
    const user = userEvent.setup()
    renderNavigation({ navigation: { header: [{ type: 'system', target: '/old-page', order: 0, labels: { en: 'Old' } }], footer: [] } })
    await user.click(within(region('Header')).getByRole('button', { name: /^Old/ }))
    expect(screen.getByRole('combobox', { name: /^Opens/ }).textContent).toContain('/old-page')
  })

  it('adds a link of each type and saves the navigation of the contract', async () => {
    const user = userEvent.setup()
    renderNavigation({ navigation: EMPTY })
    await addLink(user, 'Header', { target: 'Our kitchen', label: 'Kitchen' })
    await addLink(user, 'Header', { type: 'Home page section', target: 'The menu', label: 'Our menu' })
    await addLink(user, 'Header', { type: 'Online ordering', label: 'Order' })
    await addLink(user, 'Header', { type: 'Built-in page', target: 'Gift cards', label: 'Gift cards' })
    await addLink(user, 'Header', { type: 'External link', url: 'https://example.com/blog', label: 'Blog', labels: { es: 'Bitácora' } })

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })) })
    expect(state.nav.saveNavigation).toHaveBeenCalledTimes(1)
    expect(state.nav.saveNavigation).toHaveBeenCalledWith({
      header: [
        { type: 'page', target: 'our-kitchen', order: 0, labels: { en: 'Kitchen' } },
        { type: 'section', target: 'menu', order: 1, labels: { en: 'Our menu' } },
        { type: 'order', target: '/order', order: 2, labels: { en: 'Order' } },
        { type: 'system', target: '/gift-cards', order: 3, labels: { en: 'Gift cards' } },
        { type: 'external', target: 'https://example.com/blog', order: 4, labels: { en: 'Blog', es: 'Bitácora' } }
      ],
      footer: []
    })
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Navigation saved')
  })

  it('reorders links, and copies one to the other list', async () => {
    const user = userEvent.setup()
    renderNavigation({
      navigation: {
        header: [
          { type: 'page', target: 'our-kitchen', order: 0, labels: { en: 'Kitchen' } },
          { type: 'order', target: '/order', order: 1, labels: { en: 'Order' } }
        ],
        footer: [{ type: 'system', target: 'social', order: 0, labels: { en: 'Social' } }]
      }
    })
    await user.click(screen.getByRole('button', { name: 'Move Order up' }))
    await user.click(screen.getByRole('button', { name: 'Also add Kitchen to the footer' }))
    // What the website fills itself in is a footer link only
    expect(screen.getByRole('button', { name: 'Also add Social to the header' }).disabled).toBe(true)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })) })
    expect(state.nav.saveNavigation).toHaveBeenCalledWith({
      header: [
        { type: 'order', target: '/order', order: 0, labels: { en: 'Order' } },
        { type: 'page', target: 'our-kitchen', order: 1, labels: { en: 'Kitchen' } }
      ],
      footer: [
        { type: 'system', target: 'social', order: 0, labels: { en: 'Social' } },
        { type: 'page', target: 'our-kitchen', order: 1, labels: { en: 'Kitchen' } }
      ]
    })
  })

  it('doesn’t save a link without its text in the default language, a target, or a http(s) address', async () => {
    const user = userEvent.setup()
    renderNavigation({ navigation: EMPTY })
    await user.click(within(region('Footer')).getByRole('button', { name: 'Add link' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(state.nav.saveNavigation).not.toHaveBeenCalled()
    expect(screen.getByText('Write the text of the link in the default language.')).toBeTruthy()
    expect(screen.getByText('Choose where this link goes.')).toBeTruthy()

    const group = screen.getByRole('group', { name: 'Link without a label' })
    await user.click(within(group).getByRole('combobox', { name: /^Goes to/ }))
    await user.click(await screen.findByRole('option', { name: 'External link' }))
    await user.type(within(group).getByRole('textbox', { name: /^Address/ }), 'ftp://example.com')
    await user.type(within(group).getByRole('textbox', { name: /^Text in English/ }), 'Files')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(state.nav.saveNavigation).not.toHaveBeenCalled()
    expect(screen.getByText('Enter a link that starts with https://')).toBeTruthy()
  })

  it('goes back to the default navigation after asking, sending null', async () => {
    const user = userEvent.setup()
    renderNavigation({ navigation: defaultNavigation('en', ['en', 'es']) })
    expect(screen.queryByText(/This is the default navigation/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Use default navigation' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Use the default navigation?' })
    expect(state.nav.saveNavigation).not.toHaveBeenCalled()
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Use default navigation' })) })
    expect(state.nav.saveNavigation).toHaveBeenCalledWith(null)
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'The website uses the default navigation')
  })

  it('shows settings.invalid for site.navigation on the tab and keeps the changes', async () => {
    const user = userEvent.setup()
    renderNavigation({ navigation: EMPTY, saveNavigation: vi.fn(async () => failure()) })
    await addLink(user, 'Header', { type: 'Online ordering', label: 'Order' })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })) })
    expect(screen.getByRole('alert').textContent).toBe('The navigation isn’t valid. Check that every link has a target and text in the default language.')
    expect(within(region('Header')).getAllByRole('listitem')).toHaveLength(1)
    expect(state.showToast).not.toHaveBeenCalled()
  })

  it('offers to retry when the pages and sections to link to don’t load', () => {
    const reloadTargets = vi.fn()
    renderNavigation({ navigation: EMPTY, pagesState: { loading: false, error: true, pages: [] }, reloadTargets })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(reloadTargets).toHaveBeenCalled()
  })
})

describe('navigation model', () => {
  it('seeds the default labels in the default language, and in English when the project has it', () => {
    const only = defaultNavigation('es', ['es'])
    expect(only.header[0]).toEqual({ type: 'order', target: '/order', order: 0, labels: { es: 'Menu' } })
    expect(defaultNavigation('es', ['es', 'en']).header[1].labels).toEqual({ es: 'Our Story', en: 'Our Story' })
    expect(only.footer.map(link => `${link.type}:${link.target}`)).toEqual([
      'order:/order', 'page:our-story', 'page:contact-us', 'order:/order', 'page:privacy', 'page:terms', 'page:accessibility', 'system:social', 'system:app_badges'
    ])
  })

  it('leaves out the links to pages that aren’t in the site’s pages', () => {
    const links = (navigation) => navigation.footer.map(link => `${link.order}:${link.target}`)
    expect(links(defaultNavigation('en', ['en'], ['privacy', 'terms']))).toEqual(['0:/order', '1:/order', '2:privacy', '3:terms', '4:social', '5:app_badges'])
    expect(defaultNavigation('en', ['en'], []).header.map(link => link.target)).toEqual(['/order', '/order'])
    expect(defaultNavigation('en', ['en']).header).toHaveLength(4)
  })

  it('reads a saved navigation by its order and gives it back as it was', () => {
    const saved = {
      header: [{ type: 'page', target: 'b', order: 1, labels: { en: 'B' } }, { type: 'page', target: 'a', order: 0, labels: { en: 'A' } }],
      footer: []
    }
    expect(toNavigation(draftFromNavigation(saved)).header.map(link => link.target)).toEqual(['a', 'b'])
    expect(toNavigation(draftFromNavigation(toNavigation(draftFromNavigation(saved))))).toEqual(toNavigation(draftFromNavigation(saved)))
  })
})
