/* eslint-disable import/first */
// the add form keeps its draft in sessionStorage, one entry per project, so it survives the detour to create a store.
// The form saves it on every change, hands it to the controller when it opens (`initialChanges`), and a broken storage changes nothing.
// (Clearing it on Cancel, Close and after saving is the page's: DriversGroupsDirectory/__tests__/DriversGroupsListing.test.jsx.)
import React from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from 'styled-components'

import theme from '~/theme.json'
import { createDashboardTheme } from '~/brand/adapter'

const seen = vi.hoisted(() => ({ initialChanges: 'unset', project: 'acme', userId: 7 }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useConfig: () => [{ configs: {} }],
  useSession: () => [{ user: { id: seen.userId, level: 0 } }],
  useApi: () => [{ project: seen.project }],
  DriversGroupDetails: ({ UIComponent, changes, initialChanges, ...props }) => {
    seen.initialChanges = initialChanges
    return <UIComponent {...props} changesState={changes} actionState={{}} />
  }
}))
vi.mock('../GeneralForm', () => ({ GeneralForm: () => null }))
vi.mock('../BusinessesForm', () => ({ BusinessesForm: () => null }))
vi.mock('../PaymethodsForm', () => ({ PaymethodsForm: () => null }))
vi.mock('../AdvancedLogisticsForm', () => ({ AdvancedLogisticsForm: () => null }))
vi.mock('../ScheduleForm', () => ({ ScheduleForm: () => null }))

import { DriversGroupAddForm } from '..'
import { clearDraft, readDraft, writeDraft } from '../draft'

const KEY = 'od:draft:acme:7:drivers-group-add'
const wrap = node => <ThemeProvider theme={createDashboardTheme(theme)}>{node}</ThemeProvider>

beforeEach(() => {
  seen.initialChanges = 'unset'
  seen.project = 'acme'
  seen.userId = 7
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.sessionStorage.clear()
})

describe('DriversGroupAddForm · draft', () => {
  it('saves the changes under the project and the form, on every change', () => {
    const { rerender } = render(wrap(<DriversGroupAddForm changes={{ type: 0 }} />))
    expect(JSON.parse(window.sessionStorage.getItem(KEY))).toEqual({ type: 0 })
    rerender(wrap(<DriversGroupAddForm changes={{ type: 0, name: 'North' }} />))
    expect(JSON.parse(window.sessionStorage.getItem(KEY))).toEqual({ type: 0, name: 'North' })
  })

  it('does not save an empty report (the controller starts with `{}` before its defaults)', () => {
    writeDraft('acme', 7, { name: 'kept' })
    render(wrap(<DriversGroupAddForm changes={{}} />))
    expect(readDraft('acme', 7)).toEqual({ name: 'kept' })
  })

  it('another project has its own draft', () => {
    seen.project = 'other'
    render(wrap(<DriversGroupAddForm changes={{ name: 'Other' }} />))
    expect(window.sessionStorage.getItem(KEY)).toBeNull()
    expect(JSON.parse(window.sessionStorage.getItem('od:draft:other:7:drivers-group-add'))).toEqual({ name: 'Other' })
  })

  it('gives the saved draft to the controller when it opens, and nothing when there is none', () => {
    render(wrap(<DriversGroupAddForm changes={{}} />))
    expect(seen.initialChanges).toBeUndefined()
    cleanup()
    writeDraft('acme', 7, { name: 'North', business: '[2]' })
    render(wrap(<DriversGroupAddForm changes={{}} />))
    expect(seen.initialChanges).toEqual({ name: 'North', business: '[2]' })
  })

  it('ignores a draft that is not an object or not JSON', () => {
    window.sessionStorage.setItem(KEY, '[1,2]')
    render(wrap(<DriversGroupAddForm changes={{}} />))
    expect(seen.initialChanges).toBeUndefined()
    cleanup()
    window.sessionStorage.setItem(KEY, '{broken')
    render(wrap(<DriversGroupAddForm changes={{}} />))
    expect(seen.initialChanges).toBeUndefined()
  })

  // a browser that blocks storage throws on reading `sessionStorage` itself; one with a full quota throws on each call
  describe.each([
    ['sessionStorage itself throws', () => ({ get () { throw new Error('blocked') } })],
    ['every call throws', () => ({ value: { getItem () { throw new Error('blocked') }, setItem () { throw new Error('quota') }, removeItem () { throw new Error('blocked') } } })]
  ])('with a storage that fails (%s)', (_name, descriptor) => {
    const original = Object.getOwnPropertyDescriptor(window, 'sessionStorage')
    beforeEach(() => Object.defineProperty(window, 'sessionStorage', { configurable: true, ...descriptor() }))
    afterEach(() => Object.defineProperty(window, 'sessionStorage', original))

    it('the form renders and nothing fails', () => {
      expect(() => render(wrap(<DriversGroupAddForm changes={{ name: 'North' }} />))).not.toThrow()
      expect(seen.initialChanges).toBeUndefined()
      expect(() => clearDraft('acme', 7)).not.toThrow()
      expect(() => writeDraft('acme', 7, { a: 1 })).not.toThrow()
      expect(readDraft('acme', 7)).toBeUndefined()
    })
  })

  it('another user of the same browser has his own draft', () => {
    seen.userId = 8
    render(wrap(<DriversGroupAddForm changes={{ name: 'Eight' }} />))
    expect(window.sessionStorage.getItem(KEY)).toBeNull()
    expect(JSON.parse(window.sessionStorage.getItem('od:draft:acme:8:drivers-group-add'))).toEqual({ name: 'Eight' })
    cleanup()
    seen.userId = 7
    render(wrap(<DriversGroupAddForm changes={{}} />))
    expect(seen.initialChanges).toBeUndefined()
  })

  it('without a project or a user there is no draft (a key without them would leak between them)', () => {
    writeDraft(undefined, 7, { name: 'x' })
    writeDraft('acme', undefined, { name: 'x' })
    expect(window.sessionStorage.length).toBe(0)
    expect(readDraft(undefined, 7)).toBeUndefined()
    expect(readDraft('acme', undefined)).toBeUndefined()
  })

  it('clearDraft removes only its own project and user entry', () => {
    writeDraft('acme', 7, { a: 1 })
    writeDraft('other', 7, { b: 2 })
    writeDraft('acme', 8, { c: 3 })
    clearDraft('acme', 7)
    expect(readDraft('acme', 7)).toBeUndefined()
    expect(readDraft('other', 7)).toEqual({ b: 2 })
    expect(readDraft('acme', 8)).toEqual({ c: 3 })
  })
})
