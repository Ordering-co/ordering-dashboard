import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import dashboardTheme from '~/theme.json'

const state = vi.hoisted(() => ({ formState: { changes: {} }, handleUploadAudio: null, changeFormState: null }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback],
  ExamineClick: ({ children }) => <div>{children}</div>,
  DragAndDrop: ({ children }) => <div>{children}</div>,
  UploadAudio: ({ UIComponent, ...props }) => (
    <UIComponent {...props} formState={state.formState} changeFormState={state.changeFormState} handleUploadAudio={state.handleUploadAudio} />
  )
}))

import { UploadAudio } from '../index'

const setup = (formState = { changes: {} }) => {
  state.formState = formState
  state.handleUploadAudio = vi.fn()
  state.changeFormState = vi.fn()
  const onClose = vi.fn()
  renderWithProviders(<UploadAudio onClose={onClose} />, { theme: dashboardTheme })
  return { onClose }
}

describe('UploadAudio', () => {
  it('asks for the audio file in an alert when there is neither a file nor a link', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByRole('button', { name: 'Upload' }))
    const alert = await screen.findByRole('alertdialog', { name: 'Ordering.co' })
    expect(within(alert).getByText('Audio file is required!')).toBeInTheDocument()
    expect(state.handleUploadAudio).not.toHaveBeenCalled()
    await user.click(within(alert).getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('uploads when a link is given and sends what is typed in the link field', async () => {
    const user = userEvent.setup()
    setup({ changes: { url: 'https://cdn.test/a.mp3' } })
    const field = screen.getByRole('textbox', { name: 'Share your custom sounds link' })
    expect(field).toHaveValue('https://cdn.test/a.mp3')
    await user.type(field, 'x')
    expect(state.changeFormState).toHaveBeenLastCalledWith({ url: 'https://cdn.test/a.mp3x' })
    await user.click(screen.getByRole('button', { name: 'Upload' }))
    expect(state.handleUploadAudio).toHaveBeenCalledTimes(1)
  })

  it('shows the API error in the alert', async () => {
    setup({ changes: {}, error: ['The sound could not be saved'] })
    const alert = await screen.findByRole('alertdialog')
    expect(within(alert).getByText('The sound could not be saved')).toBeInTheDocument()
  })

  it('closes with Cancel', async () => {
    const user = userEvent.setup()
    const { onClose } = setup()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
