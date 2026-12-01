import React from 'react'
import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiProvider, useApi } from '../../ApiContext'
import { WebStrategy } from '../../../webStrategy'
import { LanguageProvider, useLanguage } from '..'

const EN = { id: 1, code: 'en', rtl: false, enabled: true, default: true }
const AR = { id: 2, code: 'ar', rtl: true, enabled: true, default: false }
const CURRENT = { id: 3, code: 'de', rtl: false, enabled: true, default: true }
const FOREIGN = { id: 4, code: 'es-419-1', rtl: true }
const readSaved = () => JSON.parse(localStorage.getItem('language'))
const writeSaved = language => localStorage.setItem('language', JSON.stringify(language))
const settings = project => ({ project, api: { url: 'https://api.test', version: 'v400', language: 'en' } })
const requests = []
let current

const Probe = () => {
  const [ordering] = useApi()
  const [state, translate, actions] = useLanguage()
  current = { ordering, state, translate, actions }
  return null
}

const tree = project => {
  const config = settings(project)
  return (
    <ApiProvider settings={config}>
      <LanguageProvider strategy={new WebStrategy(config)} settings={config}>
        <Probe />
      </LanguageProvider>
    </ApiProvider>
  )
}

const request = async path => {
  await waitFor(() => expect(requests.some(item => item.path === path)).toBe(true))
  return requests.find(item => item.path === path)
}

const respond = async (request, result, error = false) => act(async () => request.reply({ error, result }))

beforeEach(() => {
  localStorage.clear()
  requests.length = 0
  vi.stubGlobal('XMLHttpRequest', class {
    open (method, url) {
      expect(method).toBe('GET')
      this.path = new URL(url).pathname
    }

    setRequestHeader () {}

    send () {
      requests.push({
        path: this.path,
        reply: body => {
          this.status = 200
          this.response = JSON.stringify(body)
          this.onload()
        }
      })
    }
  })
})

afterEach(() => vi.unstubAllGlobals())

describe('Dashboard language boot', () => {
  it('does not publish an unvalidated stored code to the SDK during boot', async () => {
    writeSaved(FOREIGN)
    render(tree('demo'))

    const languages = await request('/v400/en/demo/languages')
    expect(current.ordering.root).toBe('https://api.test/v400/en/demo')
    expect(current.state.language).toBeUndefined()
    expect(requests.map(item => item.path)).toEqual(['/v400/en/demo/languages'])

    await respond(languages, [EN, AR])
    expect(current.state.languageList.map(language => language.code)).toEqual(['en', 'ar'])
    expect(readSaved()).toEqual({ id: 1, code: 'en', rtl: false })
    await request('/v400/en/demo/translations')
    expect(requests.some(item => item.path.includes(FOREIGN.code))).toBe(false)
  })

  it('falls back to the default when an enabled row has the same ID and a different code', async () => {
    writeSaved(FOREIGN)
    render(tree('demo'))
    await respond(await request('/v400/en/demo/languages'), [CURRENT, { ...AR, id: FOREIGN.id }])

    expect(current.state.language).toEqual({ id: 3, code: 'de', rtl: false })
    expect(readSaved()).toEqual(current.state.language)
    expect(current.ordering.language).toBe('de')
    await request('/v400/de/demo/translations')
  })

  it('restores a matching enabled selection with RTL from the API and the same client language', async () => {
    writeSaved({ id: AR.id, code: AR.code, rtl: false })
    render(tree('demo'))
    await respond(await request('/v400/en/demo/languages'), [EN, AR])

    expect(current.state.language).toEqual({ id: 2, code: 'ar', rtl: true })
    expect(readSaved()).toEqual(current.state.language)
    expect(current.ordering.language).toBe('ar')
    await request('/v400/ar/demo/translations')
  })

  it('starts a different project with the configured code and clears rows on an empty response', async () => {
    const { rerender } = render(tree('old'))
    await respond(await request('/v400/en/old/languages'), [CURRENT])
    await respond(await request('/v400/de/old/translations'), { TITLE: 'Old project' })
    expect(current.state.languageList).toHaveLength(1)

    rerender(tree('new'))
    expect(current.ordering.language).toBe('en')
    expect(current.state.languageList).toEqual([])
    expect(current.translate('TITLE', 'Fallback')).toBe('Fallback')

    await respond(await request('/v400/en/new/languages'), [])
    expect(current.state).toMatchObject({ loading: false, languageList: [] })
    expect(current.state.language).toBeUndefined()
    expect(current.ordering.language).toBe('en')
  })

  it('ignores a late language list from the previous project', async () => {
    const { rerender } = render(tree('old'))
    const previous = await request('/v400/en/old/languages')
    rerender(tree('new'))
    await respond(await request('/v400/en/new/languages'), [CURRENT])
    await respond(previous, [AR])

    expect(current.state.languageList.map(language => language.code)).toEqual(['de'])
    expect(readSaved()).toEqual({ id: 3, code: 'de', rtl: false })
    expect(current.ordering.root).toBe('https://api.test/v400/de/new')
  })

  it('ignores translations for the previous project even if both projects use the same code', async () => {
    const { rerender } = render(tree('old'))
    await respond(await request('/v400/en/old/languages'), [EN])
    const previous = await request('/v400/en/old/translations')
    rerender(tree('new'))
    await respond(await request('/v400/en/new/languages'), [EN])
    await respond(await request('/v400/en/new/translations'), { TITLE: 'New project' })
    await respond(previous, { TITLE: 'Old project' })

    expect(current.translate('TITLE')).toBe('New project')
  })

  it('keeps the latest dictionary when two refreshes finish out of order', async () => {
    render(tree('demo'))
    await respond(await request('/v400/en/demo/languages'), [EN])
    const previous = await request('/v400/en/demo/translations')
    act(() => { void current.actions.refreshTranslations() })
    const latest = requests.filter(item => item.path === '/v400/en/demo/translations').at(-1)
    expect(latest).not.toBe(previous)
    await respond(latest, { TITLE: 'Latest' })
    await respond(previous, { TITLE: 'Previous' })

    expect(current.translate('TITLE')).toBe('Latest')
  })

  it('ignores a late account selection from a project that is no longer active', async () => {
    vi.stubGlobal('location', { ...window.location, reload: vi.fn() })
    const { rerender } = render(tree('old'))
    const initial = await request('/v400/en/old/languages')
    await respond(initial, [EN, AR])
    act(() => { void current.actions.setLanguage(AR, true) })
    const selection = requests.filter(item => item.path === '/v400/en/old/languages').at(-1)
    expect(selection).not.toBe(initial)

    rerender(tree('new'))
    await respond(await request('/v400/en/new/languages'), [EN])
    await respond(selection, [AR])

    expect(readSaved()).toEqual({ id: 1, code: 'en', rtl: false })
    expect(current.ordering.root).toBe('https://api.test/v400/en/new')
    expect(location.reload).not.toHaveBeenCalled()
  })
})
