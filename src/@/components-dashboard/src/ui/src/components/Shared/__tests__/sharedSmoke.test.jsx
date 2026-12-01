/* eslint-disable import/first */
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'

import { renderWithProviders } from '~/__tests__/helpers/testUtils'

vi.mock('../../../../../index.js', async () => ({
  useLanguage: () => [null, (_key, fallback) => fallback],
  useSession: () => [{ auth: true, user: { level: 0 } }],
  Popup: (await import('../../../../../components/Popup')).Popup
}))

vi.mock('../../PageNotFound', () => ({
  PageNotFound: () => <div>Page not found</div>
}))

import { AlertDialog } from '../Product/AlertDialog'
import { Button } from '../Product/Button'
import { ConfirmDialog, Dialog } from '../Product/Dialog'
import { Sheet } from '../Product/Sheet'
import { PaginationButton } from '../PaginationButton'
import { NotFoundSource } from '../NotFoundSource'
import { SpinnerLoader } from '../SpinnerLoader'
import { ProtectedRoute } from '../ProtectedRoute'
import { Image } from '../Image'
import { LinkableText } from '../LinkableText'
import { Tabs, Tab } from '../Tabs'
import { SimpleSpinner } from '../SimpleSpinner'

describe('Shared presentation components', () => {
  it('renders the sheet and closes it through its close control', () => {
    const onClose = vi.fn()

    renderWithProviders(
      <Sheet open title='Details' closeLabel='Close' onOpenChange={open => { if (!open) onClose() }}>
        <p>Sidebar content</p>
      </Sheet>
    )

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.getByText('Sidebar content')).toBeInTheDocument()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('renders dialog actions and closes on Escape', () => {
    const onClose = vi.fn()
    const onAccept = vi.fn()
    const onCancel = vi.fn()

    renderWithProviders(
      <Dialog
        open
        title='Edit order'
        closeLabel='Close'
        scrimDismissible={false}
        onOpenChange={open => { if (!open) onClose() }}
        footer={<><Button onClick={onAccept}>Accept</Button><Button variant='secondary' onClick={onCancel}>Cancel</Button></>}
      >
        <p>Modal body</p>
      </Dialog>
    )

    expect(screen.getByText('Edit order')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Edit order' }), { key: 'Escape', code: 'Escape' })

    expect(onAccept).toHaveBeenCalledOnce()
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalled()
  })

  it('renders confirmation actions and nested alert messages', () => {
    const onAccept = vi.fn()
    const onClose = vi.fn()

    const { unmount } = renderWithProviders(
      <ConfirmDialog
        open
        title='Confirm delete'
        closeLabel='Close'
        confirmLabel='Accept'
        cancelLabel='Cancel'
        onConfirm={onAccept}
        onCancel={onClose}
      >
        Deleting removes this record.
      </ConfirmDialog>
    )

    const confirmation = screen.getByRole('alertdialog', { name: 'Confirm delete' })
    expect(confirmation).toHaveAccessibleDescription('Deleting removes this record.')
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Accept' }))
    expect(onAccept).toHaveBeenCalledOnce()
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledOnce()
    unmount()

    const onAlertClose = vi.fn()
    renderWithProviders(
      <AlertDialog open title='Alert' closeLabel='Close' confirmLabel='Accept' content={['Plain message', ['First error', 'Nested error']]} onClose={onAlertClose} />
    )
    const alert = within(screen.getByRole('alertdialog', { name: 'Alert' }))
    expect(alert.getByText('Plain message')).toBeInTheDocument()
    expect(alert.getByText('First error')).toBeInTheDocument()
    expect(alert.getByText('Nested error')).toBeInTheDocument()
    fireEvent.click(alert.getByRole('button', { name: 'Accept' }))
    expect(onAlertClose).toHaveBeenCalledOnce()
  })

  it('renders pagination button range controls', () => {
    const prevPaginate = vi.fn()
    const nextPaginate = vi.fn()

    renderWithProviders(
      <PaginationButton
        pageSize={10}
        total={35}
        currentPage={2}
        totalPages={4}
        prevPaginate={prevPaginate}
        nextPaginate={nextPaginate}
      />
    )

    expect(screen.getByText('11-20 of 35')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button')[0])
    fireEvent.click(screen.getAllByRole('button')[1])
    expect(prevPaginate).toHaveBeenCalledOnce()
    expect(nextPaginate).toHaveBeenCalledOnce()
  })

  it('renders empty and loading helpers', () => {
    const onClickButton = vi.fn()

    renderWithProviders(
      <NotFoundSource content='No results' btnTitle='Retry' onClickButton={onClickButton} />,
      { theme: { colors: {}, images: { general: { notFound: '/nf.svg' } } } }
    )
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onClickButton).toHaveBeenCalledOnce()

    renderWithProviders(<SpinnerLoader content='Loading…' logotype='/logo.svg' />)
    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(screen.getByAltText('logo')).toHaveAttribute('src', '/logo.svg')

    renderWithProviders(<SimpleSpinner width='20px' height='20px' />)
    expect(document.getElementById('loading')).toBeInTheDocument()
  })

  it('renders image fallbacks, linkable text, tabs, and protected routes', () => {
    renderWithProviders(<Image src='' fallback={<span>Fallback avatar</span>} />)
    expect(screen.getByText('Fallback avatar')).toBeInTheDocument()

    renderWithProviders(<LinkableText text='Visit https://example.com today' />)
    expect(screen.getByRole('link', { name: 'https://example.com' })).toHaveAttribute('href', 'https://example.com')

    renderWithProviders(
      <Tabs>
        <Tab active>Active</Tab>
        <Tab>Idle</Tab>
      </Tabs>
    )
    expect(screen.getByText('Active')).toBeInTheDocument()

    renderWithProviders(
      <ProtectedRoute path='/' allowedLevels={[0]}>
        <div>Secret</div>
      </ProtectedRoute>,
      { initialEntries: ['/'], routePath: '/' }
    )
    expect(screen.getByText('Secret')).toBeInTheDocument()
  })
})
