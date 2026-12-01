import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

import SCHEMA from './themeNodesFixture.json'
import SCREENS from './screensSchemaFixture.json'

const state = vi.hoisted(() => ({ list: {}, editor: {}, showToast: vi.fn(), project: 'demo' }))

vi.mock('~/config', () => ({ default: { dashboard_project_allowlists: { app_design: ['example-app-design', 'example-app-design-secondary'] } } }))

vi.mock('../../../../../index', () => ({
  BuilderProductThemes: ({ UIComponent, ...props }) => <UIComponent {...props} {...state.list} />,
  BuilderThemeEditor: ({ UIComponent, ...props }) => <UIComponent {...props} {...state.editor} />,
  ToastType: { Success: 'SUCCESS', Error: 'ERROR' },
  useApi: () => [{ project: state.project }],
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useToast: () => [{}, { showToast: state.showToast }],
  useUtils: () => [{ parseDate: (value) => String(value) }]
}))
// redesign B3a: the themes list, the create panel and the editor shell no longer import `../../../styles`, `../../Shared`
// nor `../../Shared/SideBar`: their mocks went, and the assertions follow the Product markup (alertdialog, dialog, radio, menuitem).
// The schema editor inside is on Product pieces too since B3b, unmocked.

import { BuilderThemeEditorView, BuilderWebThemes } from '../BuilderWebTheme'
import { CreateThemePanel } from '../BuilderWebTheme/CreateThemePanel'

const product = { id: 45, name: 'Burger Town website', product_type: 'marketplace_website' }
const v1 = { id: 3, name: null, active: true, version: 1, preset: null, has_draft: false, updated_at: '2026-09-12 10:00:00' }
const summer = { id: 10, name: 'Summer 2026', active: false, version: 2, preset: { id: 1, name: 'Classic', version: 3 }, has_draft: true, updated_at: '2026-10-09 10:42:00' }

const renderList = (extra = {}) => {
  state.list = {
    themesState: { loading: false, error: false, themes: [v1, summer] },
    presetsState: { loading: false, loaded: true, presets: [], error: false },
    themeAction: null,
    reloadThemes: vi.fn(),
    getPresets: vi.fn(),
    createTheme: vi.fn(async () => ({ ok: true, errorCodes: [], theme: { id: 11 } })),
    activateTheme: vi.fn(async () => ({ ok: true, errorCodes: [] })),
    deleteTheme: vi.fn(async () => ({ ok: true, errorCodes: [] })),
    ...extra
  }
  const onEditTheme = vi.fn()
  renderWithProviders(<BuilderWebThemes product={product} onEditTheme={onEditTheme} />)
  return { onEditTheme }
}

const editorTheme = (extra = {}) => ({
  id: 10,
  name: 'Summer 2026',
  active: false,
  version: 2,
  preset: { id: 1, name: 'Classic', version: 3 },
  has_draft: false,
  updated_at: '2026-10-09 10:42:00',
  values: { tokens: { color: { primary: '#FF5500' } } },
  draft_values: null,
  ...extra
})

const schemaWithStoreList = {
  ...SCHEMA,
  components: { ...SCHEMA.components, ...SCREENS.components },
  editor: {
    ...SCHEMA.editor,
    sections: [
      ...SCHEMA.editor.sections.map(section => section.key === 'components'
        ? { ...section, groups: section.groups.map(group => group.key === 'parts' ? { ...group, paths: [...group.paths, ...SCREENS.component_paths] } : group) }
        : section),
      SCREENS.section
    ]
  }
}

// the same schema with the block that says which screens each kind of website has
const schemaWithAppliesWhen = {
  ...schemaWithStoreList,
  site: { ...SCHEMA.site, $extensions: { ...SCHEMA.site.$extensions, 'co.ordering.applies_when': SCREENS.applies_when } }
}

const renderEditor = (extra = {}) => {
  const theme = extra.theme || editorTheme()
  state.editor = {
    schemaState: { loading: false, error: false, schema: extra.schema || SCHEMA },
    themeState: { loading: false, error: false, notFound: false, theme },
    current: theme.draft_values ?? theme.values,
    edits: {},
    editCount: 0,
    fieldErrors: {},
    editorAction: null,
    reload: vi.fn(),
    setValue: vi.fn(),
    saveDraft: vi.fn(async () => ({ ok: true, errorCodes: [] })),
    publish: vi.fn(async () => ({ ok: true, errorCodes: [] })),
    discardDraft: vi.fn(async () => ({ ok: true, errorCodes: [] })),
    resetToPreset: vi.fn(async () => ({ ok: true, errorCodes: [] })),
    rename: vi.fn(async () => ({ ok: true, errorCodes: [] })),
    uploadImage: vi.fn(async () => ({ ok: true, errorCodes: [] })),
    ...extra
  }
  const onBack = vi.fn()
  const editor = () => <BuilderThemeEditorView product={product} themeId={10} onBack={onBack} />
  const { rerender } = renderWithProviders(editor())
  return { onBack, rerender: () => rerender(editor()) }
}

const click = async (element) => { await act(async () => { fireEvent.click(element) }) }

// redesign B3a: «Reset to preset» is a P/Menu: its items are menuitems in a popup that opens on a real press
const chooseReset = async (name) => {
  await userEvent.setup().click(screen.getByRole('button', { name: 'Reset to preset' }))
  await click(within(await screen.findByRole('menu')).getByRole('menuitem', { name }))
}

describe('Saved themes of a website', () => {
  beforeEach(() => { state.showToast.mockReset() })

  it('shows the previous version theme as the current one, with a way to make a new theme from it', () => {
    renderList()
    const card = screen.getByRole('region', { name: 'Saved themes' })
    expect(within(card).getByText('2 of 5')).toBeTruthy()
    expect(within(card).getByText('Current theme (previous version)')).toBeTruthy()
    expect(within(card).getByRole('button', { name: 'Create a new theme from this one' })).toBeTruthy()
    // The active theme can't be deleted or activated
    expect(within(card).queryByRole('button', { name: 'Delete Current theme (previous version)' })).toBe(null)
    expect(within(card).getByText('Based on Classic v3 · Updated 2026-10-09 10:42:00')).toBeTruthy()
    expect(within(card).getByText('Unpublished changes')).toBeTruthy()
  })

  it('marks a theme saved with an earlier version of the website', () => {
    renderList({ themesState: { loading: false, error: false, themes: [v1, { ...summer, upgraded_from: '26.1.0' }] } })
    expect(screen.getByText('Converted from 26.1.0')).toBeTruthy()
  })

  it('opens the editor of a theme', async () => {
    const { onEditTheme } = renderList()
    await click(screen.getByRole('button', { name: 'Edit: Summer 2026' }))
    expect(onEditTheme).toHaveBeenCalledWith(10)
  })

  it('activates a theme after confirming, saying the draft stays in the editor', async () => {
    renderList()
    await click(screen.getByRole('button', { name: 'Activate: Summer 2026' }))
    // redesign B3a: P/ConfirmDialog (alertdialog)
    const dialog = await screen.findByRole('alertdialog', { name: 'Activate Summer 2026?' })
    expect(within(dialog).getByText(/Its unpublished changes stay in the editor/)).toBeTruthy()
    await click(within(dialog).getByRole('button', { name: 'Activate' }))
    expect(state.list.activateTheme).toHaveBeenCalledWith(10)
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Summer 2026 is active. Your website shows it within 5 minutes.')
  })

  it('deletes an inactive theme after confirming', async () => {
    renderList()
    await click(screen.getByRole('button', { name: 'Delete Summer 2026' }))
    // redesign B3a: P/ConfirmDialog (alertdialog)
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Summer 2026?' })
    expect(within(dialog).getByText('You can’t undo this.')).toBeTruthy()
    await click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(state.list.deleteTheme).toHaveBeenCalledWith(10)
  })

  // review of B3a: the dialog stays mounted while it fades out; a second press then must not send the request again
  it('deletes once when Delete is pressed twice', async () => {
    renderList()
    await click(screen.getByRole('button', { name: 'Delete Summer 2026' }))
    const button = within(await screen.findByRole('alertdialog', { name: 'Delete Summer 2026?' })).getByRole('button', { name: 'Delete' })
    fireEvent.click(button)
    fireEvent.click(button)
    await waitFor(() => expect(state.list.deleteTheme).toHaveBeenCalledTimes(1))
  })

  // review of B3a: nothing closes while a theme is created, so Cancel says it (disabled) instead of doing nothing
  it('disables Cancel while it creates', () => {
    renderWithProviders(
      <CreateThemePanel
        hasActive
        initialSource='current'
        presetsState={{ loading: false, loaded: true, presets: [], error: false }}
        getPresets={vi.fn()}
        createState={{ loading: true }}
        onCreate={vi.fn()}
        onClose={vi.fn()}
      />
    )
    expect(within(screen.getByRole('dialog', { name: 'New theme' })).getByRole('button', { name: 'Cancel' })).toBeDisabled()
  })

  it('stops creating at 5 themes', () => {
    renderList({ themesState: { loading: false, error: false, themes: [v1, summer, { ...summer, id: 11 }, { ...summer, id: 12 }, { ...summer, id: 13 }] } })
    const create = screen.getByRole('button', { name: /New theme/ })
    expect(create.disabled).toBe(true)
    expect(screen.getByText('You already have 5 themes. Delete one to create another.')).toBeTruthy()
    // The reason is read with the disabled button
    expect(document.getElementById(create.getAttribute('aria-describedby')).textContent).toBe('You already have 5 themes. Delete one to create another.')
  })

  it('asks for a name before creating, and opens the new theme', async () => {
    const { onEditTheme } = renderList()
    await click(screen.getByRole('button', { name: /New theme/ }))
    // redesign B3a: a P/Sheet (dialog) named by its title; the sources are P/RadioGroup radios, checked by aria-checked
    const panel = screen.getByRole('dialog', { name: 'New theme' })
    expect(state.list.getPresets).toHaveBeenCalled()
    expect(within(panel).getByText('There are no presets for this kind of website yet.')).toBeTruthy()
    expect(within(panel).getByRole('radio', { name: 'Your current theme' }).getAttribute('aria-checked')).toBe('true')

    await click(within(panel).getByRole('button', { name: 'Create and edit' }))
    expect(state.list.createTheme).not.toHaveBeenCalled()
    expect(within(panel).getByRole('alert').textContent).toBe('Enter a name.')

    // redesign B3a: the label carries P/TextField's required mark, as main's input was `required`
    fireEvent.change(within(panel).getByLabelText(/^Name/), { target: { value: '  Night menu ' } })
    fireEvent.click(within(panel).getByRole('radio', { name: 'From scratch' }))
    await click(within(panel).getByRole('button', { name: 'Create and edit' }))
    expect(state.list.createTheme).toHaveBeenCalledWith({ name: 'Night menu', source: 'blank', presetId: null })
    expect(onEditTheme).toHaveBeenCalledWith(11)
  })

  it('says when the limit was reached meanwhile', async () => {
    renderList({ createTheme: vi.fn(async () => ({ ok: false, errorCodes: ['theme.limit'], theme: null })) })
    await click(screen.getByRole('button', { name: /New theme/ }))
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Night' } }) // redesign B3a: the required mark
    await click(screen.getByRole('button', { name: 'Create and edit' }))
    expect(screen.getByRole('alert').textContent).toBe('You already have 5 themes. Delete one to create another.')
  })
})

// redesign B3a: the themes list and the create panel on Product pieces, with every state of main
describe('Saved themes on Product pieces', () => {
  beforeEach(() => { state.showToast.mockReset() })

  it('shows a skeleton while the themes load', () => {
    renderList({ themesState: { loading: true, error: false, themes: [] } })
    const busy = document.querySelector('[aria-busy="true"]')
    expect(busy.querySelectorAll('.odc-skeleton').length).toBeGreaterThan(0)
  })

  it('announces a failed load and tries again', async () => {
    renderList({ themesState: { loading: false, error: true, themes: [] } })
    const alert = screen.getByRole('alert')
    expect(within(alert).getByRole('heading', { name: 'We couldn’t load the themes' })).toBeTruthy()
    expect(within(alert).getByText('Check your connection and try again.')).toBeTruthy()
    await click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(state.list.reloadThemes).toHaveBeenCalled()
  })

  it('draws the rows with Product badges and buttons, and the notice below', () => {
    renderList({ themesState: { loading: false, error: false, themes: [v1, { ...summer, upgraded_from: '26.1.0' }] } })
    const card = screen.getByRole('region', { name: 'Saved themes' })
    expect(within(card).getByText('Active').closest('.odc-badge').dataset.family).toBe('done')
    expect(within(card).getByText('Unpublished changes').closest('.odc-badge').dataset.family).toBe('pending')
    expect(within(card).getByText('Converted from 26.1.0').closest('.odc-bt-converted')).toBeTruthy()
    const remove = within(card).getByRole('button', { name: 'Delete Summer 2026' })
    expect(remove.classList.contains('odc-btn')).toBe(true)
    expect(remove.getAttribute('title')).toBe('Delete')
    expect(screen.getByRole('button', { name: /New theme/ }).classList.contains('odc-btn')).toBe(true)
    expect(screen.getByText('Activating a theme changes your website for everyone')).toBeTruthy()
    expect(screen.getByText(/Customers see it within 5 minutes/)).toBeTruthy()
  })

  // (updated): a new site already has a default theme active, so this shows only for a website with none at all
  // (an older one not yet backfilled, or a type with no schema), never from deleting one (the active theme can't be
  // deleted); the website still has a look and its settings still apply, so the text no longer implies it doesn't
  it('says the website keeps its default look and settings when it has no theme', () => {
    renderList({ themesState: { loading: false, error: false, themes: [] } })
    expect(screen.getByText('This website uses the default look, and its Website settings still apply. Create a theme to customize the look.')).toBeTruthy()
    expect(screen.getByText('0 of 5')).toBeTruthy()
  })

  it('locks the actions while a theme activates, and says which one', () => {
    renderList({ themeAction: { type: 'activate', themeId: 10 } })
    const activate = screen.getByRole('button', { name: 'Activate: Summer 2026' })
    expect(activate.textContent).toBe('Activating…')
    expect(activate.disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Delete Summer 2026' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: /New theme/ }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Create a new theme from this one' }).disabled).toBe(true)
  })

  it('activates a theme without a draft with its own text, and says when it failed', async () => {
    renderList({
      themesState: { loading: false, error: false, themes: [v1, { ...summer, has_draft: false }] },
      activateTheme: vi.fn(async () => ({ ok: false, errorCodes: [] }))
    })
    await click(screen.getByRole('button', { name: 'Activate: Summer 2026' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Activate Summer 2026?' })
    expect(within(dialog).getByText('Your customers see it within 5 minutes, instead of the current theme.')).toBeTruthy()
    await click(within(dialog).getByRole('button', { name: 'Activate' }))
    expect(state.showToast).toHaveBeenCalledWith('ERROR', 'We couldn’t activate it. Try again.')
  })

  it('says an active theme can’t be deleted', async () => {
    renderList({ deleteTheme: vi.fn(async () => ({ ok: false, errorCodes: ['theme.active'] })) })
    await click(screen.getByRole('button', { name: 'Delete Summer 2026' }))
    await click(within(await screen.findByRole('alertdialog', { name: 'Delete Summer 2026?' })).getByRole('button', { name: 'Delete' }))
    expect(state.showToast).toHaveBeenCalledWith('ERROR', 'Activate another theme before deleting this one.')
  })

  it('starts a new theme from the previous version one, or from a preset with its preview', async () => {
    const presets = [{ id: 7, name: 'Bold', version: 2, preview: 'https://cdn.test/bold.png' }, { id: 8, name: 'Plain', version: 1, preview: null }]
    renderList({ presetsState: { loading: false, loaded: true, presets, error: false } })
    await click(screen.getByRole('button', { name: 'Create a new theme from this one' }))
    const panel = screen.getByRole('dialog', { name: 'New theme' })
    expect(within(panel).getByRole('radio', { name: 'Your current theme' }).getAttribute('aria-checked')).toBe('true')
    const bold = within(panel).getByRole('radio', { name: 'Bold' })
    expect(bold.querySelector('img').getAttribute('src')).toBe('https://cdn.test/bold.png')
    expect(bold.textContent).toContain('Version 2')
    expect(within(panel).getByText('0/100')).toBeTruthy()
    fireEvent.click(bold)
    expect(bold.getAttribute('aria-checked')).toBe('true')
    expect(within(panel).getByRole('radio', { name: 'Your current theme' }).getAttribute('aria-checked')).toBe('false')
    fireEvent.change(within(panel).getByLabelText(/^Name/), { target: { value: 'Bold menu' } })
    expect(within(panel).getByText('9/100')).toBeTruthy()
    await click(within(panel).getByRole('button', { name: 'Create and edit' }))
    expect(state.list.createTheme).toHaveBeenCalledWith({ name: 'Bold menu', source: 'preset', presetId: 7 })
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Bold menu was created')
  })

  it('offers no current theme without an active one, and says when the presets are loading or failed', async () => {
    renderList({
      themesState: { loading: false, error: false, themes: [summer] },
      presetsState: { loading: true, loaded: false, presets: [], error: false }
    })
    await click(screen.getByRole('button', { name: /New theme/ }))
    const panel = screen.getByRole('dialog', { name: 'New theme' })
    expect(within(panel).queryByRole('radio', { name: 'Your current theme' })).toBeNull()
    expect(within(panel).getByRole('radio', { name: 'From scratch' }).getAttribute('aria-checked')).toBe('true')
    expect(panel.querySelectorAll('.odc-skeleton').length).toBeGreaterThan(0)
    cleanup()
    renderList({ presetsState: { loading: false, loaded: false, presets: [], error: true } })
    await click(screen.getByRole('button', { name: /New theme/ }))
    expect(within(screen.getByRole('dialog', { name: 'New theme' })).getByText('We couldn’t load the presets.').getAttribute('role')).toBe('alert')
  })

  it.each([
    [['preset.not_found'], 'That preset is no longer available. Choose another option.'],
    [['server'], 'We couldn’t create the theme. Try again.']
  ])('says why creating failed (%s)', async (errorCodes, text) => {
    renderList({ createTheme: vi.fn(async () => ({ ok: false, errorCodes, theme: null })) })
    await click(screen.getByRole('button', { name: /New theme/ }))
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Night' } })
    await click(screen.getByRole('button', { name: 'Create and edit' }))
    expect(screen.getByRole('alert').textContent).toBe(text)
  })

  it('marks the name the API refused', async () => {
    renderList({ createTheme: vi.fn(async () => ({ ok: false, errorCodes: ['name.max'], theme: null })) })
    await click(screen.getByRole('button', { name: /New theme/ }))
    const name = screen.getByLabelText(/^Name/)
    fireEvent.change(name, { target: { value: 'Night' } })
    await click(screen.getByRole('button', { name: 'Create and edit' }))
    expect(screen.getByRole('alert').textContent).toBe('Use 100 characters or fewer.')
    expect(name.getAttribute('aria-invalid')).toBe('true')
    fireEvent.change(name, { target: { value: 'Night 2' } })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  // main's SideBar never closed on an outside click (and Escape only from 1000px), so a typed name was never lost by accident
  describe('closing the create panel with a name typed', () => {
    const openWithName = async () => {
      renderList()
      await click(screen.getByRole('button', { name: /New theme/ }))
      const panel = screen.getByRole('dialog', { name: 'New theme' })
      fireEvent.change(within(panel).getByLabelText(/^Name/), { target: { value: 'Night menu' } })
      return panel
    }

    it('asks on Escape, and «Keep editing» keeps the name', async () => {
      const panel = await openWithName()
      fireEvent.keyDown(within(panel).getByLabelText(/^Name/), { key: 'Escape' })
      const ask = await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
      fireEvent.click(within(ask).getByRole('button', { name: 'Keep editing' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(within(screen.getByRole('dialog', { name: 'New theme' })).getByLabelText(/^Name/).value).toBe('Night menu')
    })

    it('asks on a click on the scrim and on Cancel, and «Discard» closes', async () => {
      const panel = await openWithName()
      fireEvent.click(document.querySelector('.odc-overlay-backdrop'))
      expect(await screen.findByRole('alertdialog', { name: 'Discard your changes?' })).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      fireEvent.click(within(panel).getByRole('button', { name: 'Cancel' }))
      fireEvent.click(within(await screen.findByRole('alertdialog', { name: 'Discard your changes?' })).getByRole('button', { name: 'Discard' }))
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New theme' })).toBeNull())
    })

    it('closes at once when nothing is typed', async () => {
      renderList()
      await click(screen.getByRole('button', { name: /New theme/ }))
      fireEvent.click(within(screen.getByRole('dialog', { name: 'New theme' })).getByRole('button', { name: 'Cancel' }))
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New theme' })).toBeNull())
      expect(screen.queryByRole('alertdialog')).toBeNull()
    })

    it('closes nothing while it creates', async () => {
      const panel = await openWithName()
      state.list.createTheme.mockImplementation(() => new Promise(() => {}))
      await click(within(panel).getByRole('button', { name: 'Create and edit' }))
      fireEvent.click(within(panel).getByRole('button', { name: 'Cancel' }))
      await act(async () => {})
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(screen.getByRole('dialog', { name: 'New theme' })).toBeTruthy()
      expect(state.list.createTheme).toHaveBeenCalledTimes(1)
    })
  })
})

describe('Theme editor', () => {
  beforeEach(() => {
    state.showToast.mockReset()
    window.history.replaceState(null, '', '/builder/45?tab=theme&theme=10')
  })

  it('shows the theme, and edits its values from the schema', () => {
    renderEditor()
    expect(screen.getByRole('heading', { name: 'Summer 2026' })).toBeTruthy()
    expect(screen.getByText(/This theme isn’t active/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Primary'), { target: { value: '#00aa00' } })
    expect(state.editor.setValue).toHaveBeenCalledWith(['tokens', 'color', 'primary'], '#00AA00')
  })

  it('saves the draft only with changes, and publishes', async () => {
    renderEditor()
    expect(screen.getByRole('button', { name: 'Save draft' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Publish' }).disabled).toBe(true)
    expect(screen.getByRole('status').textContent).toBe('No unsaved changes')
  })

  it('counts the unsaved changes and saves them', async () => {
    renderEditor({ editCount: 2, edits: { tokens: { color: { primary: '#00AA00', secondary: '#111111' } } } })
    expect(screen.getByRole('status').textContent).toBe('2 unsaved changes')
    await click(screen.getByRole('button', { name: 'Save draft' }))
    expect(state.editor.saveDraft).toHaveBeenCalled()
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Draft saved')
    await click(screen.getByRole('button', { name: 'Publish' }))
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Published. Activate the theme to show it on your website.')
  })

  it('asks before leaving with unsaved changes', async () => {
    const { onBack } = renderEditor({ editCount: 1, edits: { tokens: { color: { primary: '#00AA00' } } } })
    await click(screen.getByRole('button', { name: 'Back to themes' }))
    expect(onBack).not.toHaveBeenCalled()
    // redesign B3a: P/ConfirmDialog (alertdialog); its cancel is «Stay», as main's
    const dialog = await screen.findByRole('alertdialog', { name: 'Leave without saving?' })
    expect(within(dialog).getByRole('button', { name: 'Stay' })).toBeTruthy()
    await click(within(dialog).getByRole('button', { name: 'Leave' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('discards the draft after confirming', async () => {
    renderEditor({ theme: editorTheme({ has_draft: true }) })
    await click(screen.getByRole('button', { name: 'Discard draft' }))
    await click(within(await screen.findByRole('alertdialog', { name: 'Discard the draft?' })).getByRole('button', { name: 'Discard draft' }))
    expect(state.editor.discardDraft).toHaveBeenCalled()
  })

  it('resets the section open to the preset, a component with its platforms', async () => {
    renderEditor()
    // redesign B3a: menuitems of P/Menu and a P/ConfirmDialog (alertdialog)
    await chooseReset('Only this section')
    await click(within(await screen.findByRole('alertdialog', { name: 'Reset this section to the preset?' })).getByRole('button', { name: 'Reset' }))
    expect(state.editor.resetToPreset).toHaveBeenCalledWith(['tokens.color', 'tokens.opacity.scrim', 'components.theme.base.appearance'])
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await click(within(screen.getByRole('navigation', { name: 'Theme sections' })).getByRole('link', { name: 'Components' }))
    await chooseReset('Only this section')
    await click(within(await screen.findByRole('alertdialog', { name: 'Reset this section to the preset?' })).getByRole('button', { name: 'Reset' }))
    expect(state.editor.resetToPreset).toHaveBeenLastCalledWith(['components.button', 'platforms.mobile_web.components.button'])
  })

  it('says a theme is shown converted and what converting it lost, and saves it converted with no changes', async () => {
    renderEditor({ theme: editorTheme({ upgraded_from: '26.1.0', schema_version: '27.0.0', upgrade_dropped: ['tokens.color.rating'] }) })
    expect(screen.getByText(/saved with version 26\.1\.0 of the website and you see it converted to version 27\.0\.0/)).toBeTruthy()
    expect(screen.getByText('Converting it dropped these values, which take their default:')).toBeTruthy()
    expect(screen.getByText('tokens.color.rating')).toBeTruthy()
    const save = screen.getByRole('button', { name: 'Save draft' })
    expect(save.disabled).toBe(false)
    await click(save)
    expect(state.editor.saveDraft).toHaveBeenCalled()
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Draft saved')
  })

  it('marks the saved values this version drops, lists those the editor doesn’t show, and forgets one changed', () => {
    const invalid = [{ path: 'tokens.color.primary', code: 'tokens.color.primary.alpha' }, { path: 'tokens.color.gone', code: 'tokens.color.gone.unknown' }]
    renderEditor({ theme: editorTheme({ invalid }) })
    expect(screen.getByText(/^2 saved values aren’t valid in this version of the website/)).toBeTruthy()
    expect(screen.getByText('tokens.color.gone')).toBeTruthy()
    expect(screen.queryByText('tokens.color.primary')).toBeNull()
    const row = document.querySelector('[data-path="tokens.color.primary"]')
    expect(row.textContent).toContain('This color can’t be transparent. Choose an opaque one. It was saved before this version of the website and is dropped when you save.')
    cleanup()
    renderEditor({ theme: editorTheme({ invalid }), editCount: 1, edits: { tokens: { color: { primary: '#00AA00' } } } })
    expect(screen.getByText(/^1 saved value isn’t valid/)).toBeTruthy()
    expect(document.querySelector('[data-path="tokens.color.primary"]').textContent).not.toContain('dropped when you save')
  })

  it('says apart the saved values set to the closest limit and those dropped', () => {
    const invalid = [
      { path: 'tokens.color.gone', code: 'tokens.color.gone.unknown' },
      { path: 'tokens.typography.h1.size', code: 'tokens.typography.h1.size.out_of_range' },
      { path: 'components.gone.base.height', code: 'components.gone.base.height.out_of_range' }
    ]
    renderEditor({ theme: editorTheme({ invalid }) })
    expect(screen.getByText(/^1 saved value isn’t valid in this version of the website/)).toBeTruthy()
    expect(screen.getByText('2 saved values are outside the range this version of the website takes: they were set to the closest limit, and they’re saved like that when you save. The editor marks them where it shows them.')).toBeTruthy()
    expect(screen.getByText('components.gone.base.height')).toBeTruthy()
    expect(screen.queryByText('tokens.typography.h1.size')).toBeNull()
  })

  it('lists what a save refused where the editor shows nothing, and says so', async () => {
    const errors = [{ path: 'tokens.color.gone', code: 'tokens.color.gone.unknown' }]
    renderEditor({
      editCount: 1,
      edits: { tokens: { color: { primary: '#00AA00' } } },
      fieldErrors: { 'tokens.color.gone': 'tokens.color.gone.unknown' },
      saveDraft: vi.fn(async () => ({ ok: false, errorCodes: ['theme.invalid'], errors }))
    })
    const alert = screen.getByText('The website didn’t take these values, which aren’t in the editor:').closest('[role="alert"]')
    expect(alert.textContent).toContain('tokens.color.gone · tokens.color.gone.unknown')
    await click(screen.getByRole('button', { name: 'Save draft' }))
    expect(state.showToast).toHaveBeenCalledWith('ERROR', 'Some values aren’t valid and the editor doesn’t show them. They’re listed above the editor.')
  })

  it.each(['saved', 'refused'])('reports a %s Showcase badge error above the editor in Grid and at the field in Showcase', async (kind) => {
    const path = 'components.business_listing_page.base.showcase_featured_badge'
    const error = { path, code: `${path}.type` }
    const theme = editorTheme({
      values: { components: { business_listing_page: { base: { layout: 'grid', showcase_featured_badge: false } } } },
      invalid: kind === 'saved' ? [error] : []
    })
    const { rerender } = renderEditor({
      schema: schemaWithStoreList,
      theme,
      editCount: 1,
      fieldErrors: kind === 'refused' ? { [path]: error.code } : {},
      saveDraft: vi.fn(async () => ({ ok: false, errorCodes: ['theme.invalid'], errors: [error] }))
    })
    fireEvent.click(screen.getByRole('link', { name: 'Screen designs' }))
    const badge = () => screen.queryByRole('switch', { name: 'Showcase featured badge' })
    expect(badge()).toBeNull()
    expect(screen.getByText(path).closest('li')).toHaveTextContent(error.code)
    if (kind === 'refused') {
      await click(screen.getByRole('button', { name: 'Save draft' }))
      expect(state.showToast).toHaveBeenLastCalledWith('ERROR', 'Some values aren’t valid and the editor doesn’t show them. They’re listed above the editor.')
    }

    state.editor.edits = { components: { business_listing_page: { base: { layout: 'showcase' } } } }
    rerender()
    expect(screen.queryByText(path)).toBeNull()
    expect(badge()).not.toBeChecked()
    expect(document.querySelector(`[data-path="${path}"] .odc-te-error`)).toBeVisible()
    if (kind === 'refused') {
      await click(screen.getByRole('button', { name: 'Save draft' }))
      expect(state.showToast).toHaveBeenLastCalledWith('ERROR', 'Some values aren’t valid. Check the marked fields.')
    }
    expect(state.editor.setValue).not.toHaveBeenCalled()
  })

  it('opens Screen designs for a refused Showcase badge even when Components lists Store list', () => {
    const path = 'components.business_listing_page.base.showcase_featured_badge'
    window.history.replaceState(null, '', '/builder/45?tab=theme&theme=10&section=components&item=components.business_listing_page')
    const { rerender } = renderEditor({
      schema: schemaWithStoreList,
      theme: editorTheme({ values: { components: { business_listing_page: { base: { layout: 'showcase' } } } } })
    })
    expect(screen.getByRole('heading', { name: 'Store list page' })).toBeVisible()
    expect(screen.queryByRole('switch', { name: 'Showcase featured badge' })).toBeNull()
    state.editor.fieldErrors = { [path]: `${path}.type` }
    rerender()
    expect(screen.getByRole('heading', { level: 2, name: 'Screen designs' })).toBeVisible()
    expect(screen.getByRole('switch', { name: 'Showcase featured badge' })).toBeVisible()
    expect(document.querySelector(`[data-path="${path}"] .odc-te-error`)).toBeVisible()
  })

  it.each([
    ['Save draft', 'saveDraft', 'grid', 'showcase'],
    ['Publish', 'publish', 'showcase', 'grid']
  ])('reports a badge rejection at the current location after %s', async (button, action, before, after) => {
    const path = 'components.business_listing_page.base.showcase_featured_badge'
    const error = { path, code: `${path}.type` }
    let respond
    const pending = vi.fn(() => new Promise(resolve => { respond = resolve }))
    const { rerender } = renderEditor({
      schema: schemaWithStoreList,
      theme: editorTheme({ values: { components: { business_listing_page: { base: { layout: before } } } } }),
      editCount: 1,
      [action]: pending
    })
    fireEvent.click(screen.getByRole('link', { name: 'Screen designs' }))
    fireEvent.click(screen.getByRole('button', { name: button }))
    expect(pending).toHaveBeenCalledTimes(1)
    expect(state.showToast).not.toHaveBeenCalled()
    state.editor.edits = { components: { business_listing_page: { base: { layout: after } } } }
    rerender()

    state.editor.fieldErrors = { [path]: error.code }
    rerender()
    await act(async () => { respond({ ok: false, errorCodes: ['theme.invalid'], errors: [error] }) })
    if (after === 'showcase') {
      expect(screen.queryByText(path)).toBeNull()
      expect(document.querySelector(`[data-path="${path}"] .odc-te-error`)).toBeVisible()
      expect(state.showToast).toHaveBeenLastCalledWith('ERROR', 'Some values aren’t valid. Check the marked fields.')
    } else {
      expect(screen.getByText(path)).toBeVisible()
      expect(screen.queryByRole('switch', { name: 'Showcase featured badge' })).toBeNull()
      expect(state.showToast).toHaveBeenLastCalledWith('ERROR', 'Some values aren’t valid and the editor doesn’t show them. They’re listed above the editor.')
    }
  })

  it('resets all forty Screen designs settings, the phone ones among them, including the badge while the list hides it', async () => {
    window.history.replaceState(null, '', '/builder/45?tab=theme&theme=10&section=screens')
    renderEditor({ schema: schemaWithStoreList })
    expect(screen.getByRole('radio', { name: /Comparison list/ })).toBeChecked()
    expect(screen.queryByRole('switch', { name: 'Showcase featured badge' })).toBeNull()
    await chooseReset('Only this section')
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset this section to the preset?' })
    await click(within(dialog).getByRole('button', { name: 'Reset' }))
    expect(state.editor.resetToPreset).toHaveBeenCalledWith([
      'components.product_modal.base.layout',
      'components.product_modal.base.missing_choices',
      'components.header.base.scroll_behavior',
      'components.account_invite.base.flow',
      'components.auth_page.base.template',
      'components.business_listing_page.base.layout',
      'components.business_listing_page.base.closed_stores',
      'components.business_listing_page.base.filters',
      'components.business_listing_page.base.showcase_featured_badge',
      'components.store_page.base.template',
      'components.landing.base.template',
      'components.landing.base.order_bar',
      'components.landing.base.classic_title_size',
      'platforms.mobile_web.components.landing.base.classic_title_size',
      'components.landing.base.classic_section_space',
      'platforms.mobile_web.components.landing.base.classic_section_space',
      'components.landing.base.menu_title_size',
      'platforms.mobile_web.components.landing.base.menu_title_size',
      'components.landing.base.menu_hero_media',
      'components.landing.base.menu_dishes_per_category',
      'components.landing.base.magazine_display_size',
      'components.landing.base.magazine_letter_spacing',
      'components.landing.base.magazine_dish_ticker',
      'components.order_details.base.template',
      'components.checkout.base.template',
      'components.profile.base.template',
      'components.address_list.base.template',
      'components.wallets.base.template',
      'components.promotions.base.template',
      'components.orders_page.base.template',
      'components.messages_page.base.template',
      'components.saved_cards.base.template',
      'components.sessions.base.template',
      'components.favorites.base.template',
      'components.business_search.base.template',
      'components.user_verification.base.template',
      'components.reset_password.base.template',
      'components.help.base.template',
      'components.cms_page.base.template',
      'components.home_hero.base.template'
    ])
  })

  describe('Screen designs of the website', () => {
    const badge = 'components.business_listing_page.base.showcase_featured_badge'
    const oneStore = { ...product, business_id: 5, settings: { experience: 'ordering_only' } }
    const cards = () => [...document.querySelectorAll('.odc-te-card h3')].map(heading => heading.textContent)

    it('shows the screens of the saved website and follows it when the product changes', () => {
      window.history.replaceState(null, '', '/builder/45?tab=theme&theme=10&section=screens')
      const { rerender } = renderEditor({ schema: schemaWithAppliesWhen, product: oneStore })
      expect(cards()).not.toEqual(expect.arrayContaining(['Home page']))
      expect(cards()).not.toEqual(expect.arrayContaining(['Store list']))
      expect(cards()).not.toEqual(expect.arrayContaining(['Ordering home']))
      state.editor.product = { ...oneStore, settings: { experience: 'full_website' } }
      rerender()
      expect(cards()).toContain('Home page')
      expect(cards()).not.toContain('Store list')
      state.editor.product = { ...product, franchise_id: 9, settings: { experience: 'full_website' } }
      rerender()
      expect(cards()).toEqual(expect.arrayContaining(['Home page', 'Store list', 'Ordering home']))
    })

    it('keeps every Screen designs value in the reset of the section, whichever screens the website has', async () => {
      window.history.replaceState(null, '', '/builder/45?tab=theme&theme=10&section=screens')
      renderEditor({ schema: schemaWithAppliesWhen, product: { ...oneStore, settings: { tracking_only: true } } })
      expect(cards()).toEqual(['Header'])
      await chooseReset('Only this section')
      const dialog = await screen.findByRole('alertdialog', { name: 'Reset this section to the preset?' })
      await click(within(dialog).getByRole('button', { name: 'Reset' }))
      expect(state.editor.resetToPreset).toHaveBeenCalledWith(expect.arrayContaining([
        'components.business_listing_page.base.layout',
        'components.landing.base.template',
        'components.home_hero.base.template'
      ]))
      expect(state.editor.resetToPreset.mock.calls[0][0]).toHaveLength(40)
    })

    it('lists a refused value of a screen the website does not have instead of opening it', () => {
      window.history.replaceState(null, '', '/builder/45?tab=theme&theme=10&section=colors')
      renderEditor({
        schema: schemaWithAppliesWhen,
        product: oneStore,
        theme: editorTheme({ values: { components: { business_listing_page: { base: { layout: 'showcase' } } } } }),
        fieldErrors: { [badge]: `${badge}.type` }
      })
      expect(screen.getByText(badge).closest('li')).toHaveTextContent(`${badge}.type`)
      expect(screen.getByRole('heading', { level: 2, name: 'Colors' })).toBeVisible()
      fireEvent.click(screen.getByRole('link', { name: 'Screen designs' }))
      expect(screen.getByRole('heading', { level: 2, name: 'Screen designs' })).toBeVisible()
      expect(screen.queryByRole('switch', { name: 'Showcase featured badge' })).toBeNull()
      expect(state.editor.setValue).not.toHaveBeenCalled()
    })
  })

  it('says a preset this version no longer takes can’t be applied', async () => {
    renderEditor({ resetToPreset: vi.fn(async () => ({ ok: false, errorCodes: ['preset.incompatible'], errors: [] })) })
    // redesign B3a: menuitems of P/Menu and a P/ConfirmDialog (alertdialog)
    await chooseReset('The whole theme')
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset the whole theme to the preset?' })
    expect(within(dialog).getByText('The draft takes the values of Classic. Nothing changes on your website until you publish.')).toBeTruthy()
    await click(within(dialog).getByRole('button', { name: 'Reset' }))
    expect(state.editor.resetToPreset).toHaveBeenCalledWith([])
    expect(state.showToast).toHaveBeenCalledWith('ERROR', 'This preset was made for an earlier version of the website, so it can’t be applied. The draft didn’t change.')
  })

  it('opens the section of the first value the API refused', () => {
    renderEditor({ fieldErrors: { 'platforms.mobile_web.components.tabs.base.text': 'invalid' } })
    expect(screen.getByRole('heading', { level: 2, name: 'Components' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Tabs' })).toBeTruthy()
  })

  it('says when the website’s schema isn’t in the new format yet', () => {
    renderEditor({ schema: { tokens: { color: { primary: ['color', '#2C7BE5'] } } } })
    expect(screen.getByText('The editor for this website isn’t ready yet')).toBeTruthy()
  })
})

// redesign B3a: the editor shell on Product pieces, with every state of main
describe('Theme editor on Product pieces', () => {
  beforeEach(() => {
    state.showToast.mockReset()
    window.history.replaceState(null, '', '/builder/45?tab=theme&theme=10')
  })

  it('shows a skeleton while the theme or the schema load', () => {
    renderEditor({ themeState: { loading: true, error: false, notFound: false, theme: null } })
    const busy = document.querySelector('[aria-busy="true"]')
    expect(busy.querySelectorAll('.odc-skeleton').length).toBeGreaterThan(0)
  })

  it('says a theme doesn’t exist, with only the way back', async () => {
    const { onBack } = renderEditor({ themeState: { loading: false, error: true, notFound: true, theme: null } })
    const alert = screen.getByRole('alert')
    expect(within(alert).getByRole('heading', { name: 'This theme doesn’t exist' })).toBeTruthy()
    expect(within(alert).getByText('It may have been deleted.')).toBeTruthy()
    expect(within(alert).queryByRole('button', { name: 'Try again' })).toBeNull()
    await click(within(alert).getByRole('button', { name: 'Back to themes' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('announces a failed load and tries again', async () => {
    renderEditor({ themeState: { loading: false, error: true, notFound: false, theme: null } })
    const alert = screen.getByRole('alert')
    expect(within(alert).getByRole('heading', { name: 'We couldn’t load this theme' })).toBeTruthy()
    await click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(state.editor.reload).toHaveBeenCalled()
  })

  it('sends a theme of the previous editor back to the list', async () => {
    const { onBack } = renderEditor({ theme: editorTheme({ version: 1 }) })
    expect(screen.getByRole('heading', { name: 'This theme was made with the previous editor' })).toBeTruthy()
    expect(screen.getByText('Create a new theme from it to edit it here.')).toBeTruthy()
    await click(screen.getByRole('button', { name: 'Back to themes' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('draws the header and the save bar with Product pieces', () => {
    renderEditor({ editCount: 1, edits: { tokens: { color: { primary: '#00AA00' } } } })
    expect(screen.getByText('Not active').closest('.odc-badge').dataset.family).toBe('cancel')
    expect(screen.getByText('Unpublished changes').closest('.odc-badge').dataset.family).toBe('pending')
    expect(screen.getByText('Based on Classic v3 · This theme isn’t active, so publishing doesn’t change your website until you activate it.')).toBeTruthy()
    const bar = screen.getByRole('region', { name: 'Save and publish' })
    expect(within(bar).getByRole('button', { name: 'Publish' }).classList.contains('odc-btn')).toBe(true)
    // With changes not saved, the preset can't be applied yet: the trigger says why
    const reset = within(bar).getByRole('button', { name: 'Reset to preset' })
    expect(reset.disabled).toBe(true)
    expect(reset.getAttribute('title')).toBe('Save or discard your changes first.')
    expect(within(bar).getByRole('button', { name: 'Discard draft' })).toBeTruthy()
  })

  it('says when the draft was saved, and an active theme’s own texts', async () => {
    renderEditor({ theme: editorTheme({ active: true, has_draft: true }) })
    expect(screen.getByText('Active').closest('.odc-badge').dataset.family).toBe('done')
    expect(screen.getByRole('status').textContent).toBe('No unsaved changes · Draft saved 2026-10-09 10:42:00')
    // Publish asks nothing, as main
    await click(screen.getByRole('button', { name: 'Publish' }))
    expect(state.editor.publish).toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Published. Your website shows it within 5 minutes.')
  })

  it('renames the theme, and leaves the rename with Escape', async () => {
    renderEditor()
    await click(screen.getByRole('button', { name: 'Rename theme' }))
    let input = screen.getByRole('textbox', { name: 'Theme name' })
    expect(document.activeElement).toBe(input)
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('textbox', { name: 'Theme name' })).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Summer 2026' })).toBeTruthy()

    await click(screen.getByRole('button', { name: 'Rename theme' }))
    input = screen.getByRole('textbox', { name: 'Theme name' })
    fireEvent.change(input, { target: { value: '  ' } })
    await click(screen.getByRole('button', { name: 'Save' }))
    expect(state.editor.rename).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe('Enter a name.')
    fireEvent.change(input, { target: { value: ' Winter ' } })
    await click(screen.getByRole('button', { name: 'Save' }))
    expect(state.editor.rename).toHaveBeenCalledWith('Winter')
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Renamed to Winter')
  })

  it('says why a rename was refused, and shows it saving', async () => {
    renderEditor({ rename: vi.fn(async () => ({ ok: false, errorCodes: ['name.max'] })) })
    await click(screen.getByRole('button', { name: 'Rename theme' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Theme name' }), { target: { value: 'Winter' } })
    await click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert').textContent).toBe('Use 100 characters or fewer.')
    cleanup()
    renderEditor({ editorAction: 'rename' })
    await click(screen.getByRole('button', { name: 'Rename theme' }))
    expect(screen.getByRole('button', { name: 'Saving…' }).disabled).toBe(true)
  })

  it('warns before the page unloads with changes not saved', () => {
    renderEditor({ editCount: 1, edits: { tokens: { color: { primary: '#00AA00' } } } })
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  it('says when saving or publishing failed, or discarding', async () => {
    renderEditor({
      theme: editorTheme({ has_draft: true }),
      editCount: 1,
      edits: { tokens: { color: { primary: '#00AA00' } } },
      saveDraft: vi.fn(async () => ({ ok: false, errorCodes: [] })),
      publish: vi.fn(async () => ({ ok: false, errorCodes: [] })),
      discardDraft: vi.fn(async () => ({ ok: false, errorCodes: [] }))
    })
    await click(screen.getByRole('button', { name: 'Save draft' }))
    expect(state.showToast).toHaveBeenCalledWith('ERROR', 'We couldn’t save it. Try again.')
    await click(screen.getByRole('button', { name: 'Publish' }))
    expect(state.showToast).toHaveBeenCalledWith('ERROR', 'We couldn’t publish it. Try again.')
    await click(screen.getByRole('button', { name: 'Discard draft' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard the draft?' })
    expect(within(dialog).getByText('The theme goes back to what you last published. Changes you haven’t saved are lost too.')).toBeTruthy()
    await click(within(dialog).getByRole('button', { name: 'Discard draft' }))
    expect(state.showToast).toHaveBeenCalledWith('ERROR', 'We couldn’t discard the draft. Try again.')
  })
})

describe('Themes of an app with themes (has_themes)', () => {
  const app = { id: 46, name: 'Burger Town app', kind: 'app', product_type: 'marketplace_app', has_themes: true }
  const spring = { ...summer, id: 12, name: 'Spring', active: true, has_draft: false }
  const newThemePanel = () => screen.getByRole('dialog', { name: 'New theme' })

  beforeEach(() => { state.showToast.mockReset() })

  it('says the app, not the website, and that customers see it the next time they open the app', async () => {
    renderList({ product: app, themesState: { loading: false, error: false, themes: [spring, summer] } })
    expect(screen.getByText('Activating a theme changes your app for everyone')).toBeTruthy()
    expect(screen.queryByText(/website/)).toBeNull()
    await click(screen.getByRole('button', { name: 'Activate: Summer 2026' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Activate Summer 2026?' })
    expect(within(dialog).getByText('Your customers see what you published of it the next time they open the app. Its unpublished changes stay in the editor.')).toBeTruthy()
    await click(within(dialog).getByRole('button', { name: 'Activate' }))
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Summer 2026 is active. Your customers see it the next time they open the app.')
  })

  it('starts with no themes, like a website: the empty state and a new theme from scratch', async () => {
    renderList({ product: app, themesState: { loading: false, error: false, themes: [] } })
    expect(screen.getByText('This app uses the default look. Create a theme to customize it.')).toBeTruthy()
    expect(screen.getByText('0 of 5')).toBeTruthy()
    await click(screen.getByRole('button', { name: /New theme/ }))
    const panel = newThemePanel()
    expect(within(panel).queryByRole('radio', { name: 'Your current theme' })).toBeNull()
    expect(within(panel).getByRole('radio', { name: 'From scratch' }).getAttribute('aria-checked')).toBe('true')
    expect(within(panel).getByText('The standard look of this kind of app.')).toBeTruthy()
  })

  it('copies its active theme of this version, said of the app', async () => {
    renderList({ product: app, themesState: { loading: false, error: false, themes: [spring] } })
    await click(screen.getByRole('button', { name: /New theme/ }))
    const panel = newThemePanel()
    expect(within(panel).getByRole('radio', { name: 'Your current theme' }).getAttribute('aria-checked')).toBe('true')
    expect(within(panel).getByText('Copies the colors, fonts and rounding your app uses now.')).toBeTruthy()
    expect(within(panel).getByText('There are no presets for this kind of app yet.')).toBeTruthy()
  })

  it('doesn’t offer to copy an active theme of the previous version, which only a website converts', async () => {
    renderList({ product: app })
    expect(screen.queryByRole('button', { name: 'Create a new theme from this one' })).toBeNull()
    await click(screen.getByRole('button', { name: /New theme/ }))
    const panel = newThemePanel()
    expect(within(panel).queryByRole('radio', { name: 'Your current theme' })).toBeNull()
    expect(within(panel).getByRole('radio', { name: 'From scratch' }).getAttribute('aria-checked')).toBe('true')
  })

  it('says when the active theme couldn’t be copied', async () => {
    renderList({ product: app, themesState: { loading: false, error: false, themes: [spring] }, createTheme: vi.fn(async () => ({ ok: false, errorCodes: ['theme.no_schema'], theme: null })) })
    await click(screen.getByRole('button', { name: /New theme/ }))
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Night' } })
    await click(screen.getByRole('button', { name: 'Create and edit' }))
    expect(screen.getByRole('alert').textContent).toBe('Your current theme can’t be copied. Start from scratch or from a preset.')
  })

  it('says the app in the editor', async () => {
    renderEditor({ product: app, editCount: 1, edits: { tokens: { color: { primary: '#00AA00' } } }, theme: editorTheme({ active: true }) })
    expect(screen.getByText(/Your app uses this theme: publishing changes it the next time your customers open the app\./)).toBeTruthy()
    await click(screen.getByRole('button', { name: 'Publish' }))
    expect(state.showToast).toHaveBeenCalledWith('SUCCESS', 'Published. Your customers see it the next time they open the app.')
  })

  it('says a preset this version of the app no longer takes can’t be applied', async () => {
    renderEditor({ product: app, resetToPreset: vi.fn(async () => ({ ok: false, errorCodes: ['preset.incompatible'], errors: [] })) })
    await chooseReset('The whole theme')
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset the whole theme to the preset?' })
    expect(within(dialog).getByText('The draft takes the values of Classic. Nothing changes in your app until you publish.')).toBeTruthy()
    await click(within(dialog).getByRole('button', { name: 'Reset' }))
    expect(state.showToast).toHaveBeenCalledWith('ERROR', 'This preset was made for an earlier version of the app, so it can’t be applied. The draft didn’t change.')
  })

  it('says when the app’s schema isn’t in the new format yet', () => {
    renderEditor({ product: app, schema: { tokens: { color: { primary: ['color', '#2C7BE5'] } } } })
    expect(screen.getByText('The editor for this app isn’t ready yet')).toBeTruthy()
  })
})

describe('Theme editor links', () => {
  const at = (search) => window.history.replaceState(null, '', `/builder/45${search}`)
  const sectionsNav = () => screen.getByRole('navigation', { name: 'Theme sections' })
  const query = () => Object.fromEntries(new URLSearchParams(window.location.search))
  /** Clicks a link and tells whether the browser would follow it (a new tab), or the editor opened it in place. */
  const clickLink = async (link, init) => {
    let followed
    const watch = (e) => { followed = !e.defaultPrevented; e.preventDefault() }
    window.addEventListener('click', watch)
    await act(async () => { fireEvent.click(link, init) })
    window.removeEventListener('click', watch)
    return followed
  }

  beforeEach(() => { at('?tab=theme&theme=10') })

  it('opens the section and the component of the URL', () => {
    at('?tab=theme&theme=10&section=components&item=components.input')
    renderEditor()
    expect(screen.getByRole('heading', { level: 2, name: 'Components' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Field' })).toBeTruthy()
    expect(within(sectionsNav()).getByRole('link', { name: 'Components' }).getAttribute('aria-current')).toBe('true')
    expect(screen.getByRole('link', { name: 'Field' }).getAttribute('aria-current')).toBe('true')
    expect(query()).toEqual({ tab: 'theme', theme: '10', section: 'components', item: 'components.input' })
  })

  it('opens a page of the URL without its section, in the section that has it', () => {
    at('?tab=theme&theme=10&item=pages.checkout')
    renderEditor()
    expect(screen.getByRole('heading', { level: 2, name: 'Pages' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Checkout' })).toBeTruthy()
    expect(query()).toMatchObject({ section: 'pages', item: 'pages.checkout' })
  })

  it('opens the first section, or the first component, for a section or item it doesn’t have', () => {
    at('?tab=theme&theme=10&section=nope&item=components.nope')
    renderEditor()
    expect(screen.getByRole('heading', { level: 2, name: 'Colors' })).toBeTruthy()
    expect(query()).toEqual({ tab: 'theme', theme: '10', section: 'colors' })
    cleanup()

    at('?tab=theme&theme=10&section=components&item=pages.home')
    renderEditor()
    expect(screen.getByRole('heading', { level: 2, name: 'Components' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Button' })).toBeTruthy()
    expect(query()).toEqual({ tab: 'theme', theme: '10', section: 'components', item: 'components.button' })
  })

  it('links every section, component and page, and the URL follows what is open', async () => {
    renderEditor()
    expect(query()).toEqual({ tab: 'theme', theme: '10', section: 'colors' })
    const components = within(sectionsNav()).getByRole('link', { name: 'Components' })
    expect(components.getAttribute('href')).toBe('/builder/45?tab=theme&theme=10&section=components')
    expect(await clickLink(components)).toBe(false)
    expect(screen.getByRole('heading', { level: 2, name: 'Components' })).toBeTruthy()
    expect(query()).toEqual({ tab: 'theme', theme: '10', section: 'components', item: 'components.button' })

    const field = screen.getByRole('link', { name: 'Field' })
    expect(field.getAttribute('href')).toBe('/builder/45?tab=theme&theme=10&section=components&item=components.input')
    expect(await clickLink(field)).toBe(false)
    expect(screen.getByRole('heading', { level: 3, name: 'Field' })).toBeTruthy()
    expect(query().item).toBe('components.input')

    // Back in a section of cards, no component in the URL
    expect(within(sectionsNav()).getByRole('link', { name: 'Typography' }).getAttribute('href')).toBe('/builder/45?tab=theme&theme=10&section=typography')
    await clickLink(within(sectionsNav()).getByRole('link', { name: 'Typography' }))
    expect(query()).toEqual({ tab: 'theme', theme: '10', section: 'typography' })
  })

  it('leaves Cmd, Ctrl or Shift clicks to the browser (a new tab or window)', async () => {
    renderEditor()
    const pages = within(sectionsNav()).getByRole('link', { name: 'Pages' })
    expect(await clickLink(pages, { metaKey: true })).toBe(true)
    expect(await clickLink(pages, { ctrlKey: true })).toBe(true)
    expect(await clickLink(pages, { shiftKey: true })).toBe(true)
    expect(screen.getByRole('heading', { level: 2, name: 'Colors' })).toBeTruthy()
    expect(query().section).toBe('colors')
  })
})

describe('App design in the theme editor', () => {
  const withAppDesign = {
    ...SCHEMA,
    components: {
      ...SCHEMA.components,
      app_design: {
        $extensions: { 'co.ordering.editor': { label: { key: 'BUILDER_THEME_COMPONENT_APP_DESIGN', default: 'App design' } } },
        base: {
          layout: {
            $type: 'option',
            $value: 'original',
            $extensions: {
              'co.ordering': { options: ['original', 'maweja'] },
              'co.ordering.editor': { control: 'segmented', label: { default: 'Design' }, options: [{ value: 'original', label: { default: 'Original' } }, { value: 'maweja', label: { default: 'Maweja' } }] }
            }
          }
        }
      }
    },
    editor: {
      ...SCHEMA.editor,
      sections: SCHEMA.editor.sections.map(section => section.key === 'components'
        ? { ...section, groups: [...section.groups, { key: 'app_design', label: { default: 'App design' }, paths: ['components.app_design'] }] }
        : section)
    }
  }

  const componentsList = async () => {
    await click(within(screen.getByRole('navigation', { name: 'Theme sections' })).getByRole('link', { name: 'Components' }))
    return screen.getByRole('navigation', { name: 'Components' })
  }

  beforeEach(() => {
    state.showToast.mockReset()
    window.history.replaceState(null, '', '/builder/45?tab=theme&theme=10')
  })

  afterEach(() => { state.project = 'demo' })

  it('leaves it out for an unlisted project', async () => {
    state.project = 'demo'
    renderEditor({ schema: withAppDesign })
    expect(within(await componentsList()).queryByText('App design')).toBeNull()
  })

  it.each(['example-app-design', 'example-app-design-secondary', ' Example-App-Design '])('shows it to %s', async (project) => {
    state.project = project
    renderEditor({ schema: withAppDesign })
    expect(within(await componentsList()).getAllByText('App design')).toHaveLength(2)
  })
})
