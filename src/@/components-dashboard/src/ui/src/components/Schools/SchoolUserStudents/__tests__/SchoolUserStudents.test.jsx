/* eslint-disable import/first */
import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const showToast = vi.fn()
const listGrades = vi.fn()
const listClassrooms = vi.fn()
const listParentStudents = vi.fn()
const createParentStudent = vi.fn()
const updateStudent = vi.fn()
const removeParentStudent = vi.fn()

const businessesChain = {
  asDashboard: () => businessesChain,
  select: () => businessesChain,
  where: () => businessesChain,
  get: () => Promise.resolve({ content: { result: [{ id: 67, name: 'Centreville' }], pagination: { total_pages: 1 } } })
}

vi.mock('../../../../../../index', () => ({
  useApi: () => [{ businesses: () => businessesChain }],
  useSession: () => [{ token: 'session-token' }],
  useLanguage: () => [null, (_key, fallback) => fallback],
  useToast: () => [null, { showToast }],
  ToastType: { Error: 'error', Success: 'success' }
}))

vi.mock('../../../../../../components/Schools/schoolApi', () => ({
  listGrades: (...args) => listGrades(...args),
  listClassrooms: (...args) => listClassrooms(...args),
  listParentStudents: (...args) => listParentStudents(...args),
  createParentStudent: (...args) => createParentStudent(...args),
  updateStudent: (...args) => updateStudent(...args),
  removeParentStudent: (...args) => removeParentStudent(...args)
}))

vi.mock('../../../../styles/Select/FirstSelect', () => ({
  Select: ({ placeholder, options = [], onChange }) => (
    <div>
      <span>{placeholder}</span>
      {options.map((opt) => (
        <button key={opt.value} type='button' onClick={() => onChange(opt.value)}>{opt.content}</button>
      ))}
    </div>
  )
}))

vi.mock('../../../../styles/MultiSelect', () => ({
  MultiSelect: () => null
}))

vi.mock('../../../Shared/SpinnerLoader', () => ({
  SpinnerLoader: () => <div data-testid='spinner' />
}))

import { SchoolUserStudents } from '..'

const openFormAndFillRequired = async () => {
  fireEvent.click(screen.getByText('Add student'))
  fireEvent.click(await screen.findByText('Centreville'))
  await screen.findByText('Room A')
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Ada' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Last name' }), { target: { value: 'Lovelace' } })
  fireEvent.click(screen.getByText('Room A'))
}

beforeEach(() => {
  vi.clearAllMocks()
  listGrades.mockResolvedValue({ error: false, result: [{ id: 5, name: '5th' }] })
  listClassrooms.mockResolvedValue({ error: false, result: [{ id: 10, name: 'Room A' }] })
  listParentStudents.mockResolvedValue({ error: false, result: [] })
  createParentStudent.mockResolvedValue({ error: false, result: { id: 9 } })
})

describe('SchoolUserStudents', () => {
  it('keeps the student draft on a backdrop click and closes with Escape', async () => {
    renderWithProviders(<SchoolUserStudents userId={1} />)
    await openFormAndFillRequired()
    const dialog = screen.getByRole('dialog', { name: 'Add student' })

    fireEvent.click(document.querySelector('.odc-overlay-backdrop'))
    expect(dialog).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Ada')

    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'Escape' })
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    expect(createParentStudent).not.toHaveBeenCalled()
  })

  it('keeps the removal confirmation open on a backdrop click and removes only on Accept', async () => {
    let finishReload
    listParentStudents
      .mockResolvedValueOnce({ error: false, result: [{ id: 9, name: 'Ada' }] })
      .mockImplementationOnce(() => new Promise(resolve => { finishReload = resolve }))
    let finishRemoval
    removeParentStudent.mockImplementationOnce(() => new Promise(resolve => { finishRemoval = resolve }))
    renderWithProviders(<SchoolUserStudents userId={1} />)
    const remove = await screen.findByRole('button', { name: 'Delete' })
    remove.focus()
    fireEvent.click(remove)
    const dialog = await screen.findByRole('alertdialog', { name: 'School' })
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    await waitFor(() => expect(cancel).toHaveFocus())

    fireEvent.click(document.querySelector('.odc-overlay-backdrop'))
    expect(dialog).toBeInTheDocument()
    expect(removeParentStudent).not.toHaveBeenCalled()

    fireEvent.keyDown(cancel, { key: 'Escape' })
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    await waitFor(() => expect(remove).toHaveFocus())
    expect(removeParentStudent).not.toHaveBeenCalled()

    fireEvent.click(remove)
    const confirmation = await screen.findByRole('alertdialog', { name: 'School' })
    const accept = within(confirmation).getByRole('button', { name: 'Accept' })
    expect(accept).toHaveAttribute('data-variant', 'danger')
    fireEvent.click(accept)
    expect(accept).toHaveAttribute('aria-busy', 'true')
    expect(within(confirmation).getByRole('button', { name: 'Cancel' })).toBeDisabled()
    fireEvent.click(accept)
    fireEvent.keyDown(accept, { key: 'Escape' })
    expect(confirmation).toBeInTheDocument()
    expect(removeParentStudent).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'session-token', 1, 9)

    await act(async () => finishRemoval({ error: false }))
    await waitFor(() => expect(confirmation).not.toBeInTheDocument())
    expect(remove).not.toBeInTheDocument()
    expect(screen.getByTestId('spinner')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add student' })).toHaveFocus())

    await act(async () => finishReload({ error: false, result: [] }))
    expect(await screen.findByText('No students yet')).toBeInTheDocument()
  })

  it('requires a grade before creating the student', async () => {
    renderWithProviders(<SchoolUserStudents userId={1} />)
    await openFormAndFillRequired()
    fireEvent.click(screen.getByText('Save'))
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('error', 'Grade is required'))
    expect(createParentStudent).not.toHaveBeenCalled()
  })

  it('creates the student with the picked grade', async () => {
    renderWithProviders(<SchoolUserStudents userId={1} />)
    await openFormAndFillRequired()
    fireEvent.click(screen.getByText('5th'))
    fireEvent.click(screen.getByText('Save'))
    await waitFor(() => expect(createParentStudent).toHaveBeenCalledWith(
      expect.anything(), 'session-token', 1, expect.objectContaining({ grade_id: 5, classroom_id: 10, school_id: 67 })
    ))
    expect(showToast).not.toHaveBeenCalledWith('error', 'Grade is required')
  })

  it('does not require a grade when the school has none configured', async () => {
    listGrades.mockResolvedValue({ error: false, result: [] })
    renderWithProviders(<SchoolUserStudents userId={1} />)
    await openFormAndFillRequired()
    fireEvent.click(screen.getByText('Save'))
    await waitFor(() => expect(createParentStudent).toHaveBeenCalled())
    expect(showToast).not.toHaveBeenCalledWith('error', 'Grade is required')
  })
})
