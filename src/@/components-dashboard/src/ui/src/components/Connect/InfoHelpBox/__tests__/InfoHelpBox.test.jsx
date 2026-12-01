// redesign the help box of /connect on Product Dialog. Same data in, same behaviour out: close calls
// handleOnClose, the video is a YouTube frame or a mp4 with a play button, and the two links open in a new tab.
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [null, (_key, fallback) => fallback]
}))

import { InfoHelpBox } from '../index'

afterEach(cleanup)

const renderBox = (data, props = {}) => {
  const handleOnClose = vi.fn()
  render(<InfoHelpBox open data={data} handleOnClose={handleOnClose} {...props} />)
  return handleOnClose
}

describe('InfoHelpBox', () => {
  it('names the dialog after the item and falls back to «How it works?» without a description', () => {
    renderBox({ name: 'Importers' })
    expect(screen.getByRole('dialog', { name: 'Importers' })).toBeTruthy()
    expect(screen.getByText('How it works?')).toBeTruthy()
  })

  it('shows the description when there is one', () => {
    renderBox({ name: 'Importers', description: 'Bring a menu in' })
    expect(screen.getByText('Bring a menu in')).toBeTruthy()
    expect(screen.queryByText('How it works?')).toBeNull()
  })

  it('renders nothing while closed', () => {
    renderBox({ name: 'Importers' }, { open: false })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes with the item cleared', async () => {
    const handleOnClose = renderBox({ name: 'Importers' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Close' }))
    expect(handleOnClose).toHaveBeenCalledWith({ open: false, data: null })
  })

  it('embeds a YouTube video as a frame', () => {
    renderBox({ name: 'Importers', video: 'https://www.youtube.com/watch?v=abc123&t=5' })
    const frame = document.querySelector('iframe')
    expect(frame.getAttribute('src')).toBe('https://www.youtube.com/embed/abc123?autoplay=1&mute=1')
    expect(screen.queryByRole('button', { name: 'Play video' })).toBeNull()
  })

  it('plays a mp4 from the play button', async () => {
    renderBox({ name: 'Importers', video: 'https://cdn.example.com/help.mp4' })
    const video = document.querySelector('video')
    video.play = vi.fn()
    expect(video.querySelectorAll('source')).toHaveLength(2)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Play video' }))
    expect(video.play).toHaveBeenCalledTimes(1)
  })

  it('has no buttons without links', () => {
    renderBox({ name: 'Importers' })
    expect(screen.queryByRole('button', { name: 'More info' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Tech support' })).toBeNull()
  })

  it('opens the links in a new tab without opener', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderBox({ name: 'Importers', more_info: 'https://docs.example.com/importers', support_url: 'https://support.example.com' })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'More info' }))
    await user.click(screen.getByRole('button', { name: 'Tech support' }))
    expect(open).toHaveBeenNthCalledWith(1, 'https://docs.example.com/importers', '_blank', 'noopener,noreferrer')
    expect(open).toHaveBeenNthCalledWith(2, 'https://support.example.com', '_blank', 'noopener,noreferrer')
    open.mockRestore()
  })

  it('points «More info» at the docs when only a support link comes', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderBox({ name: 'Importers', support_url: 'https://support.example.com' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'More info' }))
    expect(open).toHaveBeenCalledWith('https://docs.ordering.co/docs/products/dashboard/settings-overview/', '_blank', 'noopener,noreferrer')
    open.mockRestore()
  })
})
