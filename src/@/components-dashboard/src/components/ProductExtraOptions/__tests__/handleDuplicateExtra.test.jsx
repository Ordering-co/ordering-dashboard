import React from 'react'
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProductExtraOptions } from '../index'

const mocks = vi.hoisted(() => ({
  showToast: vi.fn(),
  fetch: vi.fn()
}))

vi.mock('../../../contexts/SessionContext', () => ({
  useSession: () => [{ token: 'test-token' }]
}))
vi.mock('../../../contexts/ApiContext', () => ({
  useApi: () => [{ root: 'https://api.test' }]
}))
vi.mock('../../../contexts/ToastContext', () => ({
  useToast: () => [{}, { showToast: mocks.showToast }],
  ToastType: { Info: 'info', Success: 'success', Error: 'error' }
}))
vi.mock('../../../contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (key, text) => text]
}))

const SOURCE_EXTRA = {
  id: 7,
  name: 'Alitas o boneless',
  options: [{ id: 12, extra_id: 7, name: 'Alitas', suboptions: [{ id: 34, extra_option_id: 12, name: 'elotes' }] }],
  metafields: [{ id: 57, model: 'Extra', object_id: 7, name: 'original' }]
}

const makeClone = id => {
  const optionId = id + 10
  const suboptionId = id + 20
  return {
    id,
    name: 'Alitas o boneless 2',
    options: [{
      id: optionId,
      extra_id: id,
      name: 'Alitas',
      suboptions: [{ id: suboptionId, extra_option_id: optionId, name: 'elotes' }]
    }],
    metafields: [{ id: id + 100, model: 'Extra', object_id: id, name: 'copy' }]
  }
}

const draw = (source = JSON.parse(JSON.stringify(SOURCE_EXTRA))) => {
  let ui
  let state
  const setExtrasState = vi.fn()
  const handleUpdateBusinessState = vi.fn()
  const Harness = () => {
    const [business, setBusiness] = React.useState({ id: 3, extras: [source] })
    const [extrasState, setExtrasStateValue] = React.useState({ extras: [source], loading: false })
    state = { business, extrasState }
    const updateExtrasState = next => {
      setExtrasState(next)
      setExtrasStateValue(next)
    }
    const updateBusinessState = next => {
      handleUpdateBusinessState(next)
      setBusiness(next)
    }
    const UI = props => {
      ui = props
      return null
    }

    return (
      <ProductExtraOptions
        UIComponent={UI}
        business={business}
        extra={source}
        extrasState={extrasState}
        setExtrasState={updateExtrasState}
        handleUpdateBusinessState={updateBusinessState}
      />
    )
  }

  render(<Harness />)

  return { getUI: () => ui, getState: () => state, setExtrasState, handleUpdateBusinessState, source }
}

const answer = (...contents) => {
  contents.forEach(content => mocks.fetch.mockResolvedValueOnce({ json: async () => content }))
}

const deferred = () => {
  let resolve
  const promise = new Promise(_resolve => { resolve = _resolve })
  return { promise, resolve }
}

beforeEach(() => {
  mocks.showToast.mockReset()
  mocks.fetch.mockReset()
  vi.stubGlobal('fetch', mocks.fetch)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ProductExtraOptions controller · handleDuplicateExtra', () => {
  it('uses the returned clone with fresh nested IDs while preserving the source', async () => {
    const { getUI, getState, source, handleUpdateBusinessState } = draw()
    const original = JSON.parse(JSON.stringify(source))
    const clone = makeClone(91)
    answer({ error: false, result: clone })

    await act(async () => { await getUI().handleDuplicateExtra() })

    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    const [url, request] = mocks.fetch.mock.calls[0]
    expect(url).toBe('https://api.test/business/3/extras/7/duplicate')
    expect(request.method).toBe('POST')
    expect(JSON.parse(request.body)).toEqual({ copy_options: 'metafields,options,suboptions' })
    const updatedExtras = getState().extrasState.extras
    expect(updatedExtras).toHaveLength(2)
    expect(updatedExtras[0]).toEqual(original)
    expect(updatedExtras[1]).toEqual(clone)
    expect(updatedExtras[1].options[0].id).not.toBe(original.options[0].id)
    expect(updatedExtras[1].options[0].extra_id).toBe(updatedExtras[1].id)
    expect(updatedExtras[1].options[0].suboptions[0].id).not.toBe(original.options[0].suboptions[0].id)
    expect(updatedExtras[1].options[0].suboptions[0].extra_option_id).toBe(updatedExtras[1].options[0].id)
    expect(updatedExtras[1]).not.toBe(source)
    expect(source).toEqual(original)
    expect(handleUpdateBusinessState).toHaveBeenCalledWith({ id: 3, extras: updatedExtras })
    expect(getState().business.extras).toEqual(updatedExtras)
  })

  it('keeps an empty option list empty when duplicating', async () => {
    const source = { ...JSON.parse(JSON.stringify(SOURCE_EXTRA)), options: [] }
    const { getUI, getState } = draw(source)
    const clone = { ...makeClone(92), options: [] }
    answer({ error: false, result: clone })

    await act(async () => { await getUI().handleDuplicateExtra() })

    expect(JSON.parse(mocks.fetch.mock.calls[0][1].body)).toEqual({ copy_options: 'metafields,options,suboptions' })
    expect(getState().extrasState.extras[1]).toEqual(clone)
  })

  it('blocks a concurrent duplicate request and adds the first result once', async () => {
    const { getUI, getState } = draw()
    const request = deferred()
    const clone = makeClone(93)
    mocks.fetch.mockReturnValueOnce(request.promise)
    let firstRequest
    let concurrentRequest

    await act(async () => {
      firstRequest = getUI().handleDuplicateExtra()
      concurrentRequest = getUI().handleDuplicateExtra()
      expect(mocks.fetch).toHaveBeenCalledTimes(1)
      request.resolve({ json: async () => ({ error: false, result: clone }) })
      await Promise.all([firstRequest, concurrentRequest])
    })

    expect(getState().extrasState.extras).toEqual([SOURCE_EXTRA, clone])
    expect(mocks.showToast.mock.calls.map(([type]) => type)).toEqual(['info', 'success'])
  })

  it('allows a later duplicate and preserves prior clones in stateful catalog state', async () => {
    const { getUI, getState } = draw()
    const firstClone = makeClone(94)
    const secondClone = makeClone(95)
    answer({ error: false, result: firstClone }, { error: false, result: secondClone })

    await act(async () => { await getUI().handleDuplicateExtra() })
    await act(async () => { await getUI().handleDuplicateExtra() })

    const extras = getState().extrasState.extras
    expect(extras).toHaveLength(3)
    expect(extras.map(extra => extra.id)).toEqual([7, 94, 95])
    expect(getState().business.extras).toEqual(extras)
    expect(mocks.fetch).toHaveBeenCalledTimes(2)
  })

  it('shows API errors and allows a later retry', async () => {
    const { getUI, getState, handleUpdateBusinessState } = draw()
    const clone = makeClone(96)
    answer({ error: true, result: ['Unable to duplicate'] }, { error: false, result: clone })

    await act(async () => { await getUI().handleDuplicateExtra() })

    expect(getState().extrasState.extras).toHaveLength(1)
    expect(handleUpdateBusinessState).not.toHaveBeenCalled()
    expect(mocks.showToast).toHaveBeenLastCalledWith('error', 'Unable to duplicate')

    await act(async () => { await getUI().handleDuplicateExtra() })

    expect(getState().extrasState.extras[1]).toEqual(clone)
    expect(mocks.fetch).toHaveBeenCalledTimes(2)
  })

  it('reports network failures and allows a later retry', async () => {
    const { getUI, getState } = draw()
    const clone = makeClone(97)
    mocks.fetch.mockRejectedValueOnce(new Error('Network down'))
    answer({ error: false, result: clone })

    await act(async () => { await getUI().handleDuplicateExtra() })

    expect(getState().extrasState.extras).toHaveLength(1)
    expect(mocks.showToast).toHaveBeenLastCalledWith('error', 'Network down')

    await act(async () => { await getUI().handleDuplicateExtra() })

    expect(getState().extrasState.extras[1]).toEqual(clone)
    expect(mocks.fetch).toHaveBeenCalledTimes(2)
  })
})
