import React, { useRef } from 'react'

import { isLight } from '@orderingco/ordering-theme-engine/colors'
import { darkColors } from '../../../../../utils/darkPalette'
import { Info, TriangleAlert } from '../../Shared/Icon'
import { Button, InlineNotice } from '../../Shared/Product'
import { byKind } from '../utils'
import { formatColor } from './colors'
import { editorOf, engineOf, formatText, getAt, labelOf, parseAlias } from './schemaNodes'
import { groupsAt, ownColorsIn, sameColorGroups, separatedColors } from './colorCollisions'
import './theme-palette.css'

// the theme's colors in light and in dark, as the website works them out. Loaded on demand (ThemeSchemaEditor),
// so the palette math and the engine's colors stay out of the dashboard's first bundle.

const TOKENS = ['background', 'surface', 'text', 'primary', 'on_primary', 'success', 'warning', 'danger', 'info']

/** The schema's derive rules of the colors, by token name: what the website reads from its theme.dark-map.json. */
const deriveRules = (schema) => Object.fromEntries(Object.entries(schema.tokens.color)
  .map(([name, node]) => [name, !name.startsWith('$') && engineOf(node).derive])
  .filter(([, rule]) => rule))

const SameColorsNotice = ({ ctx, light, dark }) => {
  const { t, schema, setValue } = ctx
  const names = Object.keys(schema.tokens.color).filter(name => !name.startsWith('$') && !editorOf(schema.tokens.color[name]).hidden && name in light)
  const lightOf = (name) => light[name]
  const darkOf = (name) => dark[name]
  const colorOf = (value) => {
    const alias = parseAlias(value)
    return alias && alias[0] === 'color' ? light[alias[1]] : value
  }
  const own = ownColorsIn([ctx.current?.components, ctx.edits?.components, ctx.current?.platforms, ctx.edits?.platforms], colorOf)
  const groups = groupsAt(sameColorGroups(names, lightOf, darkOf), own, lightOf)
  if (groups.length === 0) return null
  const labelFor = (name) => formatText(t, labelOf(schema, ['tokens', 'color', name]), { fallback: name })
  const listed = groups.map(group => group.map(labelFor).join(', ')).join('; ')
  const separate = () => Object.entries(separatedColors(groups, names, lightOf, darkOf)).forEach(([name, color]) => setValue(['tokens', 'color', name], color))
  return (
    <InlineNotice
      tone='warning'
      icon={TriangleAlert}
      className='odc-tp-notice'
      action={<Button size='sm' onClick={separate}>{t('BUILDER_THEME_DARK_SEPARATE_COLORS', 'Separate colors')}</Button>}
    >
      {t('BUILDER_THEME_DARK_SAME_COLORS', '_names_ share one color in light mode, so dark mode can mix them up. Separating them changes each one by an amount you can’t see.').replace('_names_', listed)}
    </InlineNotice>
  )
}

const PaletteSamples = ({ ctx }) => {
  const { t, schema, kind } = ctx
  // While `resolve` is pending or failed `ctx.resolved` is the saved theme: keep the last answer instead of going back to it
  const last = useRef(null)
  if (!ctx.resolutionFromSaved) last.current = ctx.resolved
  const resolved = (ctx.resolutionFromSaved && last.current) || ctx.resolved
  const light = resolved?.tokens?.color
  if (!light) return null

  const override = resolved.modes?.dark?.color || {}
  const dark = darkColors(light, override, deriveRules(schema))
  const appearance = resolved.components?.theme?.base?.appearance
  const hidden = appearance === 'light' ? 'dark' : appearance === 'dark' ? 'light' : null
  const modes = [
    { key: 'light', label: t('BUILDER_THEME_OPTION_LIGHT', 'Light'), colors: light },
    { key: 'dark', label: t('BUILDER_THEME_OPTION_DARK', 'Dark'), colors: dark }
  ]
  const alreadyDark = isLight(light.background) === false
  const source = (token) => Object.prototype.hasOwnProperty.call(override, token)
    ? { custom: true, text: t('BUILDER_THEME_PALETTE_OVERRIDE', 'Override') }
    // only a theme that is already dark keeps its colors; in a light one, a worked out color may land on the light one
    : alreadyDark && dark[token] === light[token]
      ? { text: t('BUILDER_THEME_PALETTE_SAME', 'Same as light') }
      : { text: t('BUILDER_THEME_PALETTE_DERIVED', 'Derived') }
  const title = t('BUILDER_THEME_PALETTE_TITLE', 'Light and dark colors')

  return (
    <section className='odc-te-card odc-tp' aria-label={title}>
      <div className='odc-te-card-head'>
        <h3>{title}</h3>
        <p>{t('BUILDER_THEME_PALETTE_HELP', 'A derived dark color is worked out from the light one. An override is a dark color the theme sets itself.')}</p>
      </div>
      {hidden && (
        <InlineNotice tone='info' icon={Info} className='odc-tp-notice'>
          {hidden === 'dark'
            ? byKind(kind, t('BUILDER_THEME_PALETTE_ONLY_LIGHT', 'Appearance is Light: your website won’t show the dark colors.'), t('BUILDER_APP_THEME_PALETTE_ONLY_LIGHT', 'Appearance is Light: your app won’t show the dark colors.'))
            : byKind(kind, t('BUILDER_THEME_PALETTE_ONLY_DARK', 'Appearance is Dark: your website won’t show the light colors.'), t('BUILDER_APP_THEME_PALETTE_ONLY_DARK', 'Appearance is Dark: your app won’t show the light colors.'))}
        </InlineNotice>
      )}
      {ctx.resolutionFromSaved && ctx.resolutionError && (
        <InlineNotice tone='warning' icon={TriangleAlert} className='odc-tp-notice'>
          {t('BUILDER_THEME_PALETTE_STALE', 'These colors couldn’t be updated with your unsaved changes.')}
        </InlineNotice>
      )}
      {kind === 'app' && hidden !== 'dark' && <SameColorsNotice ctx={ctx} light={light} dark={dark} />}
      <table className='odc-tp-table' aria-busy={ctx.resolutionFromSaved && !ctx.resolutionError ? 'true' : undefined}>
        <thead>
          <tr>
            <th scope='col'>{t('BUILDER_THEME_PALETTE_COLOR', 'Color')}</th>
            {modes.map(mode => (
              <th key={mode.key} scope='col'>
                {mode.label}
                {hidden === mode.key && <> <span className='odc-te-tag'>{t('BUILDER_THEME_PALETTE_HIDDEN', 'Not shown')}</span></>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TOKENS.filter(token => getAt(schema, ['tokens', 'color', token])).map(token => (
            <tr key={token} data-token={token}>
              <th scope='row'>{formatText(t, labelOf(schema, ['tokens', 'color', token]), { fallback: token })}</th>
              {modes.map(mode => {
                const tag = mode.key === 'dark' ? source(token) : null
                return (
                  <td key={mode.key} data-mode={mode.key}>
                    <div className='odc-tp-sample'>
                      <span className='odc-te-swatch odc-tp-swatch' style={{ '--odc-te-swatch': mode.colors[token] }} aria-hidden='true' />
                      <span className='odc-tp-value'>
                        <span>{formatColor(mode.colors[token])}</span>
                        {tag && <span className='odc-te-tag' data-custom={tag.custom ? 'true' : undefined}>{tag.text}</span>}
                      </span>
                    </div>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default PaletteSamples
