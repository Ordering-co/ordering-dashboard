/* eslint-disable import/first */
// The build deadline's day, written by the project's own date helper (`parseDate` of UtilsContext, the project's date format and the
// user's language): `2027-01-10` is a calendar day, so it reads the same in every time zone.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const mocks = vi.hoisted(() => ({ configs: {}, code: 'en' }))

vi.mock('../../../../../../contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: mocks.configs }]
}))
vi.mock('../../../../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{ loading: false, language: { code: mocks.code } }, (_key, fallback) => fallback]
}))
vi.mock('../../../../../../contexts/SessionContext', () => ({ useSession: () => [{ token: 'jwt' }] }))
vi.mock('../../../../../../contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.test/v400/en/demo' }] }))
vi.mock('../../../../../../index', async () => {
  const { AppMigration } = await vi.importActual('../../../../../../components/AppMigration')
  const { useUtils } = await vi.importActual('../../../../../../contexts/UtilsContext')
  return {
    AppMigration,
    useUtils,
    useLanguage: () => [{ language: { code: mocks.code } }, (_key, fallback) => fallback],
    useEvent: () => [{ emit: vi.fn() }]
  }
})

import { UtilsProviders } from '../../../../../../contexts/UtilsContext'
import { AppMigration } from '..'

const answer = (overrides) => {
  global.fetch = vi.fn(() => Promise.resolve({
    ok: true,
    status: 200,
    json: async () => ({ error: false, result: { status: 'eligible', moved: [], not_moved: [], warnings: [], build_until: '2027-01-10', builds_open: true, ...overrides } })
  }))
}

const ZONES = ['UTC', 'America/Chicago', 'Pacific/Auckland', 'Pacific/Kiritimati']

describe.each(ZONES)('the deadline day in %s', (tz) => {
  const originalTZ = process.env.TZ

  beforeEach(() => {
    process.env.TZ = tz
    mocks.configs = {}
    mocks.code = 'en'
  })

  afterEach(() => {
    if (originalTZ === undefined) delete process.env.TZ
    else process.env.TZ = originalTZ
  })

  it('is the same calendar day, in the project’s default date format', async () => {
    answer()
    renderWithProviders(<UtilsProviders><AppMigration appId={12} /></UtilsProviders>)
    expect(await screen.findByText('You can keep building this app until 10 Jan 2027. After that day it can only be migrated.')).toBeInTheDocument()
  })

  it('follows the project’s date format and the user’s language', async () => {
    mocks.configs = { dates_general_format: { value: 'MM/DD/YYYY HH:mm' } }
    answer({ builds_open: false })
    renderWithProviders(<UtilsProviders><AppMigration appId={12} /></UtilsProviders>)
    expect(await screen.findByText('This app could be built from My products until 01/10/2027. Migrate it to the new app to keep publishing updates.')).toBeInTheDocument()
  })
})

describe('the deadline day in the user’s language', () => {
  beforeEach(() => {
    mocks.configs = {}
    mocks.code = 'es'
  })

  it('writes the month in Spanish', async () => {
    answer()
    renderWithProviders(<UtilsProviders><AppMigration appId={12} /></UtilsProviders>)
    expect(await screen.findByText(/until 10 ene 2027\./)).toBeInTheDocument()
  })
})
