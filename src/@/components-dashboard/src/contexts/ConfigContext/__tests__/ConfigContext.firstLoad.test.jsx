/* eslint-disable import/first */
import React, { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  languageLoading: true,
  token: null,
  project: 'development',
  configsGet: vi.fn()
}))

vi.mock('../../ApiContext', () => ({
  useApi: () => {
    const configs = () => ({
      asDictionary: () => ({
        get: mocks.configsGet
      })
    })
    return [{
      project: mocks.project,
      configs,
      setAccessToken: () => ({ configs })
    }]
  }
}))

vi.mock('../../LanguageContext', () => ({
  useLanguage: () => [{ loading: mocks.languageLoading }]
}))

vi.mock('../../SessionContext', () => ({
  useSession: () => [{ token: mocks.token }]
}))

import { ConfigProvider, useConfig } from '../index'

const Probe = ({ onConfigStateChange, onRefreshAvailable }) => {
  const [state, { refreshConfigs }] = useConfig()
  useEffect(() => { onConfigStateChange?.() }, [state, onConfigStateChange])
  useEffect(() => { onRefreshAvailable?.(refreshConfigs) }, [onRefreshAvailable, refreshConfigs])
  return (
    <div>
      <span data-testid='loading'>{String(state.loading)}</span>
      <span data-testid='primary'>
        {state.configs?.dashboard_buttons_colors?.value || ''}
      </span>
      <span data-testid='keys'>{Object.keys(state.configs || {}).join(',')}</span>
      <span data-testid='fetchedWithToken'>{String(Boolean(state.fetchedWithToken))}</span>
      <span data-testid='authenticatedConfigReady'>{String(state.authenticatedConfigReady)}</span>
      <button type='button' onClick={refreshConfigs}>Refresh configuration</button>
    </div>
  )
}

const renderProvider = () => render(
  <ConfigProvider>
    <Probe />
  </ConfigProvider>
)

const apiConfigs = {
  dashboard_buttons_colors: { value: '#00AA88' }
}

describe('ConfigProvider first_load hydrate', () => {
  beforeEach(() => {
    mocks.languageLoading = true
    mocks.token = null
    mocks.project = 'development'
    mocks.configsGet.mockReset()
    mocks.configsGet.mockResolvedValue({
      content: { error: false, result: apiConfigs }
    })
    delete window.__FIRST_LOAD__
    delete window.__CONFIG__
    global.fetch = vi.fn().mockResolvedValue({
      json: async () => ({ country_code: 'US', country_calling_code: '+1' })
    })
  })

  afterEach(() => {
    delete window.__FIRST_LOAD__
    delete window.__CONFIG__
  })

  it('hydrates from __FIRST_LOAD__.configs with loading false', () => {
    window.__FIRST_LOAD__ = {
      configs: { dashboard_buttons_colors: { value: '#112233' } }
    }

    renderProvider()

    expect(screen.getByTestId('loading').textContent).toBe('false')
    expect(screen.getByTestId('primary').textContent).toBe('#112233')
    expect(mocks.configsGet).not.toHaveBeenCalled()
  })

  it('hydrates from __FIRST_LOAD__.result.configs with loading false', () => {
    window.__FIRST_LOAD__ = {
      result: {
        configs: { dashboard_buttons_colors: { value: '#445566' } }
      }
    }

    renderProvider()

    expect(screen.getByTestId('loading').textContent).toBe('false')
    expect(screen.getByTestId('primary').textContent).toBe('#445566')
  })

  it('hydrates from __FIRST_LOAD__ when the worker resolved the active project', () => {
    window.__CONFIG__ = { project: 'development' }
    window.__FIRST_LOAD__ = {
      configs: { dashboard_buttons_colors: { value: '#112233' } }
    }

    renderProvider()

    expect(screen.getByTestId('loading').textContent).toBe('false')
    expect(screen.getByTestId('primary').textContent).toBe('#112233')
  })

  it('ignores __FIRST_LOAD__ from another project and waits for the API', async () => {
    let resolveConfigs
    mocks.languageLoading = false
    mocks.project = 'exampletenant'
    mocks.configsGet.mockImplementation(() => new Promise(resolve => {
      resolveConfigs = resolve
    }))
    window.__CONFIG__ = { project: 'orderingplus' }
    window.__FIRST_LOAD__ = {
      configs: { dashboard_buttons_colors: { value: '' } }
    }

    renderProvider()

    expect(screen.getByTestId('loading').textContent).toBe('true')
    expect(screen.getByTestId('primary').textContent).toBe('')

    resolveConfigs({ content: { error: false, result: apiConfigs } })

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false')
    })
    expect(screen.getByTestId('primary').textContent).toBe('#00AA88')
  })

  it('keeps loading true until the API when first_load is missing', async () => {
    let resolveConfigs
    mocks.languageLoading = false
    mocks.configsGet.mockImplementation(() => new Promise(resolve => {
      resolveConfigs = resolve
    }))

    renderProvider()

    expect(screen.getByTestId('loading').textContent).toBe('true')
    expect(screen.getByTestId('primary').textContent).toBe('')

    resolveConfigs({ content: { error: false, result: apiConfigs } })

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false')
    })
    expect(screen.getByTestId('primary').textContent).toBe('#00AA88')
  })

  it('still refreshes from the API after hydrate without flipping loading true', async () => {
    window.__FIRST_LOAD__ = {
      configs: { dashboard_buttons_colors: { value: '#112233' } }
    }

    const { rerender } = renderProvider()

    expect(screen.getByTestId('loading').textContent).toBe('false')
    expect(screen.getByTestId('primary').textContent).toBe('#112233')

    mocks.languageLoading = false
    rerender(
      <ConfigProvider>
        <Probe />
      </ConfigProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('primary').textContent).toBe('#00AA88')
    })
    expect(screen.getByTestId('loading').textContent).toBe('false')
    // Hydrated and refreshed without a session token: account-level configs are not known yet.
    expect(screen.getByTestId('fetchedWithToken').textContent).toBe('false')
  })

  it('flags configs as fetched with the session token only after that request succeeds', async () => {
    let resolveConfigs
    window.__FIRST_LOAD__ = {
      configs: { dashboard_buttons_colors: { value: '#112233' } }
    }
    mocks.languageLoading = false
    mocks.token = 'session-token'
    mocks.configsGet.mockImplementation(() => new Promise(resolve => {
      resolveConfigs = resolve
    }))

    renderProvider()

    expect(screen.getByTestId('loading').textContent).toBe('false')
    expect(screen.getByTestId('fetchedWithToken').textContent).toBe('false')
    expect(screen.getByTestId('authenticatedConfigReady')).toHaveTextContent('false')

    resolveConfigs({ content: { error: false, result: { white_label_module: { value: '1' } } } })

    await waitFor(() => {
      expect(screen.getByTestId('fetchedWithToken').textContent).toBe('true')
    })
    expect(screen.getByTestId('keys').textContent).toContain('white_label_module')
    expect(screen.getByTestId('authenticatedConfigReady')).toHaveTextContent('true')
  })

  it('drops fetchedWithToken when the session token changes until the new request succeeds', async () => {
    let resolveFirst
    mocks.languageLoading = false
    mocks.token = 'token-a'
    mocks.configsGet.mockImplementation(() => new Promise(resolve => {
      resolveFirst = resolve
    }))

    const { rerender } = renderProvider()
    resolveFirst({ content: { error: false, result: { white_label_module: { value: '0' } } } })
    await waitFor(() => {
      expect(screen.getByTestId('fetchedWithToken').textContent).toBe('true')
    })

    let resolveNext
    mocks.token = 'token-b'
    mocks.configsGet.mockImplementation(() => new Promise(resolve => {
      resolveNext = resolve
    }))
    rerender(
      <ConfigProvider>
        <Probe />
      </ConfigProvider>
    )

    expect(screen.getByTestId('fetchedWithToken').textContent).toBe('false')

    resolveNext({ content: { error: false, result: { white_label_module: { value: '1' } } } })
    await waitFor(() => {
      expect(screen.getByTestId('fetchedWithToken').textContent).toBe('true')
    })
    expect(screen.getByTestId('keys').textContent).toContain('white_label_module')
  })

  it('ignores a config response that belongs to the previous token', async () => {
    let resolveStale
    mocks.languageLoading = false
    mocks.token = 'token-a'
    mocks.configsGet.mockImplementation(() => new Promise(resolve => {
      resolveStale = resolve
    }))

    const { rerender } = renderProvider()

    let resolveNext
    mocks.token = 'token-b'
    mocks.configsGet.mockImplementation(() => new Promise(resolve => {
      resolveNext = resolve
    }))
    rerender(
      <ConfigProvider>
        <Probe />
      </ConfigProvider>
    )

    resolveStale({ content: { error: false, result: { stale_flag: { value: '1' } } } })
    await act(async () => {})
    expect(screen.getByTestId('fetchedWithToken').textContent).toBe('false')
    expect(screen.getByTestId('keys').textContent).not.toContain('stale_flag')

    resolveNext({ content: { error: false, result: { white_label_module: { value: '1' } } } })
    await waitFor(() => {
      expect(screen.getByTestId('fetchedWithToken').textContent).toBe('true')
    })
    expect(screen.getByTestId('keys').textContent).toContain('white_label_module')
    expect(screen.getByTestId('keys').textContent).not.toContain('stale_flag')
  })

  it('does not flag configs as fetched with the session token when that request fails', async () => {
    mocks.languageLoading = false
    mocks.token = 'session-token'
    mocks.configsGet.mockResolvedValue({ content: { error: true, result: 'boom' } })

    renderProvider()

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false')
    })
    expect(screen.getByTestId('fetchedWithToken').textContent).toBe('false')
  })

  it('withdraws authenticated readiness on failed refresh and restores it on retry', async () => {
    mocks.languageLoading = false
    mocks.token = 'session-token'
    renderProvider()
    const readiness = screen.getByTestId('authenticatedConfigReady')
    await waitFor(() => expect(readiness).toHaveTextContent('true'))

    mocks.configsGet.mockResolvedValueOnce({ content: { error: true, result: 'boom' } })
    fireEvent.click(screen.getByRole('button', { name: 'Refresh configuration' }))
    await waitFor(() => expect(readiness).toHaveTextContent('false'))
    expect(screen.getByTestId('primary')).toHaveTextContent('#00AA88')
    expect(screen.getByTestId('fetchedWithToken')).toHaveTextContent('true')

    mocks.configsGet.mockRejectedValueOnce(new Error('offline'))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Refresh configuration' })))
    expect(readiness).toHaveTextContent('false')

    fireEvent.click(screen.getByRole('button', { name: 'Refresh configuration' }))
    await waitFor(() => expect(readiness).toHaveTextContent('true'))
  })

  it('does not use a previous project’s successful configuration while the new project loads or fails', async () => {
    mocks.languageLoading = false
    mocks.token = 'same-session-token'
    const { rerender } = renderProvider()
    const readiness = screen.getByTestId('authenticatedConfigReady')
    await waitFor(() => expect(readiness).toHaveTextContent('true'))

    let resolveNext
    mocks.project = 'next-project'
    mocks.configsGet.mockImplementationOnce(() => new Promise(resolve => { resolveNext = resolve }))
    rerender(<ConfigProvider><Probe /></ConfigProvider>)
    expect(readiness).toHaveTextContent('false')
    await act(async () => resolveNext({ content: { error: true, result: 'boom' } }))
    expect(readiness).toHaveTextContent('false')
  })

  it('does not rerun an existing consumer effect when the provider rerenders without a config change', async () => {
    mocks.languageLoading = false
    mocks.token = 'same-session-token'
    const onConfigStateChange = vi.fn()
    const content = () => <ConfigProvider><Probe onConfigStateChange={onConfigStateChange} /></ConfigProvider>
    const { rerender } = render(content())
    await waitFor(() => expect(screen.getByTestId('authenticatedConfigReady')).toHaveTextContent('true'))
    onConfigStateChange.mockClear()
    const requests = mocks.configsGet.mock.calls.length

    rerender(content())

    expect(onConfigStateChange).not.toHaveBeenCalled()
    expect(mocks.configsGet).toHaveBeenCalledTimes(requests)
  })

  it('ignores a refresh retained by another session even when invoked after the new request', async () => {
    mocks.languageLoading = false
    mocks.token = 'token-a'
    let currentRefresh
    const onRefreshAvailable = (callback) => { currentRefresh = callback }
    const content = () => <ConfigProvider><Probe onRefreshAvailable={onRefreshAvailable} /></ConfigProvider>
    const { rerender } = render(content())
    const readiness = screen.getByTestId('authenticatedConfigReady')
    await waitFor(() => expect(readiness).toHaveTextContent('true'))
    const oldRefresh = currentRefresh

    mocks.token = 'token-b'
    mocks.configsGet.mockResolvedValueOnce({
      content: { error: false, result: { dashboard_buttons_colors: { value: '#224466' } } }
    })
    rerender(content())
    await waitFor(() => expect(screen.getByTestId('primary')).toHaveTextContent('#224466'))
    expect(readiness).toHaveTextContent('true')
    const requests = mocks.configsGet.mock.calls.length

    await act(async () => oldRefresh())

    expect(mocks.configsGet).toHaveBeenCalledTimes(requests)
    expect(screen.getByTestId('primary')).toHaveTextContent('#224466')
    expect(readiness).toHaveTextContent('true')
  })
})
