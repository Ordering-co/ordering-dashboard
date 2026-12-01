import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

import SCHEMA from './themeNodesFixture.json'
import palette from '../../../../../utils/__tests__/darkPaletteFixture.json'

vi.mock('../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  HtmlEditor: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

import { ThemeSchemaEditor } from '../ThemeSchemaEditor'

const resolvedWith = ({ color = palette.light, override, appearance = 'both' } = {}) => ({
  tokens: { color },
  modes: override ? { dark: { color: override } } : {},
  components: { theme: { base: { appearance } } }
})

const renderEditor = (extra = {}) => {
  const props = { schema: SCHEMA, current: {}, edits: {}, fieldErrors: {}, setValue: vi.fn(), resolved: resolvedWith(), ...extra }
  const view = renderWithProviders(<ThemeSchemaEditor {...props} />)
  return { rerender: (next) => view.rerender(<ThemeSchemaEditor {...props} {...next} />) }
}

const samples = () => screen.findByRole('region', { name: 'Light and dark colors' })
const cell = (region, token, mode) => within(region.querySelector(`tr[data-token="${token}"] td[data-mode="${mode}"]`))

describe('theme editor: light and dark colors', () => {
  it('shows each color in both modes, with the dark ones derived', async () => {
    renderEditor()
    const region = await samples()
    for (const token of ['background', 'surface', 'text', 'primary', 'on_primary', 'success', 'warning', 'danger', 'info']) {
      expect(cell(region, token, 'light').getByText(palette.light[token].toUpperCase())).toBeInTheDocument()
      expect(cell(region, token, 'dark').getByText(palette.golden.light[token].toUpperCase())).toBeInTheDocument()
      expect(cell(region, token, 'dark').getByText('Derived')).toBeInTheDocument()
    }
    expect(within(region).queryByText('Not shown')).not.toBeInTheDocument()
  })

  it('marks a color of modes.dark.color as an override', async () => {
    renderEditor({ resolved: resolvedWith({ override: { surface: '#101828' } }) })
    const region = await samples()
    expect(cell(region, 'surface', 'dark').getByText('#101828')).toBeInTheDocument()
    expect(cell(region, 'surface', 'dark').getByText('Override')).toBeInTheDocument()
    expect(cell(region, 'background', 'dark').getByText('Derived')).toBeInTheDocument()
  })

  it('works out a color the schema derives with its rule', async () => {
    const schema = JSON.parse(JSON.stringify(SCHEMA))
    const info = schema.tokens.color.info
    info.$extensions = { ...info.$extensions, 'co.ordering': { derive: { op: 'shade', from: '{color.primary}', amount: 0 } } }
    renderEditor({ schema })
    const region = await samples()
    expect(cell(region, 'info', 'dark').getByText(palette.golden.light.primary)).toBeInTheDocument()
  })

  it('tags as derived a color of a light theme that lands on the light one', async () => {
    renderEditor({ resolved: resolvedWith({ color: { ...palette.light, primary: '#F59E0B', on_primary: '#000000' } }) })
    const region = await samples()
    expect(cell(region, 'primary', 'dark').getByText('#F59E0B')).toBeInTheDocument()
    expect(cell(region, 'primary', 'dark').getByText('Derived')).toBeInTheDocument()
  })

  it('says a theme that is already dark keeps its colors', async () => {
    renderEditor({ resolved: resolvedWith({ color: palette.grill }) })
    const region = await samples()
    expect(cell(region, 'background', 'dark').getByText('Same as light')).toBeInTheDocument()
  })

  it.each([
    ['light', 'Appearance is Light: your website won’t show the dark colors.', 'Dark'],
    ['dark', 'Appearance is Dark: your website won’t show the light colors.', 'Light']
  ])('with appearance %s says the other mode is not shown', async (appearance, message, hidden) => {
    renderEditor({ resolved: resolvedWith({ appearance }) })
    const region = await samples()
    expect(within(region).getByText(message)).toBeInTheDocument()
    expect(within(region).getByRole('columnheader', { name: `${hidden} Not shown` })).toBeInTheDocument()
  })

  it('follows resolve, and keeps its last answer while the next one is pending or fails', async () => {
    const { rerender } = renderEditor()
    const region = await samples()
    const next = resolvedWith({ override: { surface: '#101828' } })
    rerender({ resolved: next })
    expect(cell(region, 'surface', 'dark').getByText('#101828')).toBeInTheDocument()
    // pending: the controller answers with the saved theme (`resolutionFromSaved`)
    rerender({ resolved: resolvedWith(), resolutionFromSaved: true })
    expect(cell(region, 'surface', 'dark').getByText('#101828')).toBeInTheDocument()
    expect(within(region).getByRole('table')).toHaveAttribute('aria-busy', 'true')
    rerender({ resolved: resolvedWith(), resolutionFromSaved: true, resolutionError: true })
    expect(within(region).getByText('These colors couldn’t be updated with your unsaved changes.')).toBeInTheDocument()
    expect(within(region).getByRole('table')).not.toHaveAttribute('aria-busy')
  })

  it('is not there for a schema without appearance', async () => {
    const schema = JSON.parse(JSON.stringify(SCHEMA))
    delete schema.components.theme.base.appearance
    renderEditor({ schema })
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(screen.queryByRole('region', { name: 'Light and dark colors' })).not.toBeInTheDocument()
  })
})
