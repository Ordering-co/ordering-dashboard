import React from 'react'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from 'styled-components'
import theme from '~/theme.json'
import { createDashboardTheme } from '~/brand/adapter'
import { UtilsProviders } from '../../../../../contexts/UtilsContext'
import { IntegrationLogsUI } from './IntegrationLogs'

vi.mock('../../../../../contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: { format_time: { value: '24' } } }]
}))

vi.mock('../../../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{ code: 'en', loading: false }, (key, fallback) => fallback || key]
}))

vi.mock('../../../../../index', async () => {
  const { useUtils } = await import('../../../../../contexts/UtilsContext')
  return {
    IntegrationLogs: () => null,
    useLanguage: () => [{ code: 'en', loading: false }, (key, fallback) => fallback || key],
    useUtils
  }
})

vi.mock('react-loading-skeleton', () => ({
  default: () => <span data-testid='skeleton' />
}))

vi.mock('react-syntax-highlighter', () => ({
  default: ({ children }) => <pre>{children}</pre>
}))

vi.mock('..', () => ({
  Modal: () => null,
  Pagination: () => null
}))

const here = dirname(fileURLToPath(import.meta.url))
const dashboardTheme = createDashboardTheme(theme)

const props = {
  model: 'Business',
  modelId: 18,
  logsList: {
    error: false,
    loading: false,
    logs: [{ id: 25, model: 'Business', model_id: 18, event: 'sync_menu_clover', type: 'info', created_at: '2026-11-13 18:05:41' }]
  },
  paginationProps: { currentPage: 1, from: 1, totalPages: 1 },
  getLogs: vi.fn(),
  selectedLogState: { loading: false, log: {} },
  setSelectedLogState: vi.fn(),
  relatedGroupEvent: '',
  setRelatedGroupEvent: vi.fn()
}

const renderLogs = (extra = {}) => render(
  <ThemeProvider theme={dashboardTheme}>
    <UtilsProviders>
      <IntegrationLogsUI {...props} {...extra} />
    </UtilsProviders>
  </ThemeProvider>
)

const container = () => document.querySelector('[data-slot="integration-logs"]')

describe('IntegrationLogs inside a content-sized dialog', () => {
  it('keeps the panel height by default', () => {
    renderLogs()

    expect(container()).not.toHaveAttribute('data-fit-content')
  })

  it('marks the container when it has to take the height of its rows', () => {
    renderLogs({ fitContent: true })

    expect(container()).toHaveAttribute('data-fit-content')
  })

  it('does not subtract the panel chrome from a container that fits its content', () => {
    const css = readFileSync(resolve(here, 'integration-log.css'), 'utf8')

    expect(css).toMatch(/\.od-integration-logs\)\[data-fit-content\] ?\{[^}]*height: ?auto/)
  })

  it('gives the spare width to the last column, whichever it is, after the per-column widths', () => {
    const css = readFileSync(resolve(here, 'integration-log.css'), 'utf8')
    const lastColumn = css.search(/th:last-child,\s*\.od-ui:where\(\.od-integration-log-table\) td:last-child ?\{[^}]*width: ?auto/)

    expect(lastColumn).toBeGreaterThan(-1)
    expect(lastColumn).toBeGreaterThan(css.lastIndexOf('th:nth-child('))
  })

  it('lets the table be as narrow as a dialog that fits its content', () => {
    const css = readFileSync(resolve(here, 'integration-log.css'), 'utf8')

    expect(css).toMatch(/\[data-fit-content\] \.od-ui:where\(\.od-integration-log-table\) ?\{[^}]*min-width: ?0/)
  })

  it('keeps every column title on one line when a narrow column gets a share of a narrow table', () => {
    const css = readFileSync(resolve(here, 'integration-log.css'), 'utf8')

    expect(css).toMatch(/\.od-integration-log-table\) th ?\{[^}]*white-space: ?nowrap/)
  })
})
