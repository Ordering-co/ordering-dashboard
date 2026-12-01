import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ImageField } from '../../Shared/Product/ImageField'

const props = { label: 'Logo', changeLabel: 'Change logo', crop: false, prepareFileError: 'Conversion failed' }
const file = name => new File([name], name + '.png', { type: 'image/png' })

describe('ImageField async preparation', () => {
  it('only the last selection can deliver a result or error', async () => {
    let rejectFirst
    const first = new Promise((_resolve, reject) => { rejectFirst = reject })
    const onChange = vi.fn()
    const prepareFile = vi.fn().mockReturnValueOnce(first).mockImplementationOnce(async selected => selected)
    const { container } = render(<ImageField {...props} prepareFile={prepareFile} onChange={onChange} />)
    const input = container.querySelector('input[type=file]')
    fireEvent.change(input, { target: { files: [file('old')] } })
    fireEvent.change(input, { target: { files: [file('new')] } })
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange.mock.calls[0][0]).toBe('data:image/png;base64,bmV3')
    await act(async () => { rejectFirst(new Error('old failure')); await first.catch(() => {}) })
    expect(screen.queryByText('Conversion failed')).toBeNull()
  })

  it('shows a preparation error and never emits a value', async () => {
    const onChange = vi.fn()
    const { container } = render(<ImageField {...props} prepareFile={async () => { throw new Error('failed') }} onChange={onChange} />)
    fireEvent.change(container.querySelector('input[type=file]'), { target: { files: [file('bad')] } })
    expect(await screen.findByText('Conversion failed')).toBeTruthy()
    expect(onChange).not.toHaveBeenCalled()
  })
})
