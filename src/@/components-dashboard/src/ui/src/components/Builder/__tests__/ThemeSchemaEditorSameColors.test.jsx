import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

import SCHEMA from './themeNodesFixture.json'
import { sameColorGroups, separatedColors } from '../ThemeSchemaEditor/colorCollisions'

vi.mock('../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  HtmlEditor: ({ UIComponent, ...props }) => <UIComponent {...props} />
}))

import { ThemeSchemaEditor } from '../ThemeSchemaEditor'

const NAMES = ['background', 'surface', 'on_primary', 'text']
const LIGHT = { background: '#FFFFFF', surface: '#ffffff', on_primary: '#FFFFFF', text: '#1A1A1F' }

function SCHEMA_COLORS () {
  return Object.fromEntries(Object.entries(SCHEMA.tokens.color).filter(([name, node]) => !name.startsWith('$') && typeof node?.$value === 'string' && node.$value.startsWith('#')).map(([name, node]) => [name, node.$value]))
}

describe('sameColorGroups()', () => {
  it('finds colors that share a light value and part in dark', () => {
    const dark = { background: '#0B0B0D', surface: '#1C1C1F' }
    expect(sameColorGroups(NAMES, name => LIGHT[name], name => dark[name])).toEqual([['background', 'surface', 'on_primary']])
  })

  it('leaves alone colors that stay equal in dark too', () => {
    expect(sameColorGroups(NAMES, name => LIGHT[name], () => undefined)).toEqual([])
    const same = { background: '#000000', surface: '#000000', on_primary: '#000000' }
    expect(sameColorGroups(NAMES, name => LIGHT[name], name => same[name])).toEqual([])
  })

  it('skips values that are not plain colors', () => {
    expect(sameColorGroups(['a', 'b'], () => 'rgba(0,0,0,0.4)', name => (name === 'a' ? '#000000' : '#FFFFFF'))).toEqual([])
  })
})

describe('separatedColors()', () => {
  it('keeps the first color and moves each other dark color by an invisible, neutral step', () => {
    const dark = { background: '#0B0B0D', surface: '#1C1C1F' }
    const changes = separatedColors([['on_primary', 'background', 'surface']], NAMES, name => LIGHT[name], name => dark[name])
    expect(changes).toEqual({ surface: '#FDFDFD', on_primary: '#FBFBFB' })
  })

  it('keeps the page background, then the surface, the colors other colors come from', () => {
    const dark = { on_secondary: '#0B0B0D', background: '#0B0B0D', surface: '#1C1C1F' }
    const light = { on_primary: '#FFFFFF', on_secondary: '#FFFFFF', background: '#FFFFFF', surface: '#FFFFFF' }
    const changes = separatedColors([Object.keys(light)], Object.keys(light), name => light[name], name => dark[name])
    expect(changes).toEqual({ surface: '#FDFDFD', on_primary: '#FBFBFB' })
  })

  it('lets colors that end equal in dark keep sharing one value', () => {
    const dark = { b: '#000000', c: '#000000', d: '#222222' }
    const light = { a: '#FFFFFF', b: '#FFFFFF', c: '#FFFFFF', d: '#FFFFFF', e: '#FFFFFF' }
    expect(separatedColors([['a', 'b', 'c', 'd', 'e']], Object.keys(light), name => light[name], name => dark[name])).toEqual({ b: '#FDFDFD', c: '#FDFDFD', d: '#FBFBFB' })
  })

  it('never lands on a color another token already has', () => {
    const light = { a: '#101010', b: '#101010', c: '#121212' }
    const dark = { b: '#FFFFFF' }
    expect(separatedColors([['a', 'b']], ['a', 'b', 'c'], name => light[name], name => dark[name])).toEqual({ b: '#141414' })
  })
})

describe('ThemeSchemaEditor same colors notice (app)', () => {
  const light = { ...SCHEMA_COLORS(), background: '#FFFFFF', surface: '#FFFFFF' }
  const render = ({ kind = 'app', appearance = 'both', own = { button: { base: { color: '#FFFFFF' } } } } = {}) => {
    const setValue = vi.fn()
    renderWithProviders(
      <ThemeSchemaEditor
        schema={SCHEMA}
        kind={kind}
        current={{ components: { theme: { base: { appearance } }, ...own } }}
        edits={{}}
        fieldErrors={{}}
        setValue={setValue}
        resolved={{ tokens: { color: light }, modes: {}, components: { theme: { base: { appearance } } } }}
      />
    )
    return setValue
  }

  it('names the colors that share a light value and part in dark, and separates them', async () => {
    const setValue = render()
    expect(await screen.findByText(/Page background, Surface.*share one color in light mode/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Separate colors' }))
    const changed = Object.fromEntries(setValue.mock.calls.map(([keys, value]) => [keys.join('.'), value]))
    expect(changed['tokens.color.background']).toBeUndefined()
    expect(changed['tokens.color.surface']).toMatch(/^#F[0-9A-F]{5}$/)
  })

  it('says nothing with appearance Light, on a website, or without a color of the theme\'s own on the shared value', async () => {
    render({ appearance: 'light' })
    render({ kind: 'web' })
    render({ own: {} })
    await screen.findAllByRole('region', { name: 'Light and dark colors' })
    expect(screen.queryByRole('button', { name: 'Separate colors' })).toBeNull()
  })
})

describe('ThemeSchemaEditor dark mode images', () => {
  const withDarkImages = () => {
    const schema = JSON.parse(JSON.stringify(SCHEMA))
    schema.images['logo.dark'] = JSON.parse(JSON.stringify(schema.images.logo))
    schema.images['logo.dark'].$extensions['co.ordering.editor'] = { label: { key: 'BUILDER_THEME_IMAGES_LOGO_DARK', default: 'Logo (dark mode)' }, group: 'dark_images', order: 1, control: 'image' }
    schema.editor.sections.find(section => section.key === 'images').groups.push({
      key: 'dark_images',
      label: { key: 'BUILDER_THEME_GROUP_DARK_IMAGES', default: 'Dark mode images' },
      paths: ['images.logo.dark']
    })
    return schema
  }
  const render = (appearance) => renderWithProviders(
    <ThemeSchemaEditor schema={withDarkImages()} current={{ components: { theme: { base: { appearance } } } }} edits={{}} fieldErrors={{}} setValue={vi.fn()} focus='images.logo' />
  )

  it('hides the dark mode images with appearance Light', () => {
    render('light')
    expect(screen.queryByRole('heading', { name: 'Dark mode images' })).toBeNull()
  })

  it('shows them with appearance Both or Dark', () => {
    render('both')
    expect(screen.getByRole('heading', { name: 'Dark mode images' })).toBeInTheDocument()
  })
})
