/* eslint-disable import/first */
import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ language: { code: 'en' } }, (key, fallback) => fallback || key]
}))

import { ArrivalPending } from '../ArrivalPending'

describe('· ArrivalPending', () => {
  it('loading is a busy skeleton with a spoken status and no Home content', () => {
    const { container } = render(<ArrivalPending status='loading' />)
    const region = screen.getByRole('region', { name: 'Your demo' })
    expect(region).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Loading your store')
    expect(container.querySelectorAll('.odc-skeleton').length).toBeGreaterThan(4)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('loading a marketplace says in words that it is finding the menus, and keeps the skeleton', () => {
    const { container } = render(<ArrivalPending status='loading' progress={{ stage: 'stores', done: 0, total: 0, label: 'Finding menus for your stores…' }} />)
    expect(screen.getByRole('status')).toHaveTextContent('Finding menus for your stores…')
    expect(screen.queryByText('Loading your store')).not.toBeInTheDocument()
    expect(container.querySelectorAll('.odc-skeleton').length).toBeGreaterThan(4)
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('applying says «Preparing your store» with a progress bar and the step in a polite status', () => {
    render(<ArrivalPending status='applying' progress={{ stage: 'menu', done: 3, total: 12, label: 'Adding your menu…' }} />)
    expect(screen.getByRole('heading', { level: 3, name: 'Preparing your store' })).toBeInTheDocument()
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '3')
    expect(bar).toHaveAttribute('aria-valuemax', '12')
    expect(bar).toHaveAttribute('aria-valuetext', '3 of 12 done')
    expect(bar.style.getPropertyValue('--odc-guide-progress')).toBe('25%')
    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveTextContent('Adding your menu… · 3 of 12 done')
  })

  it('applying with no total yet shows the step only, without a bar', () => {
    render(<ArrivalPending status='applying' progress={{ stage: 'store', done: 0, total: 0, label: 'Creating your store…' }} />)
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Creating your store…')
  })

  it('applying without progress still says it is preparing', () => {
    render(<ArrivalPending status='applying' />)
    expect(screen.getByText('Preparing your store')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('an error says so and Try again calls retry, moving the focus to the region (the button goes away)', async () => {
    const onRetry = vi.fn()
    render(<ArrivalPending status='error' error='unavailable' onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('We could not load your store. The rest of your Home works as usual.')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('region', { name: 'Your demo' })).toHaveFocus()
  })

  it('a failed apply has its own sentence and can be retried', () => {
    render(<ArrivalPending status='error' error='apply_failed' onRetry={vi.fn()} />)
    expect(screen.getByRole('alert')).toHaveTextContent('We could not finish preparing your store.')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it.each(['unauthorized', 'forbidden', 'bad_response', 'storage_unavailable'])('%s repeats itself, so it has no Try again', (error) => {
    render(<ArrivalPending status='error' error={error} onRetry={vi.fn()} />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('store_inactive has no Try again, says the store is not active and links to Stores only when it can be opened', () => {
    const onNavigate = vi.fn()
    const { rerender } = render(<ArrivalPending status='error' error='store_inactive' onRetry={vi.fn()} canOpen={() => true} onNavigate={onNavigate} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Your store is not active yet. Open Stores to finish setting it up.')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Stores' })
    expect(link).toHaveAttribute('href', '/stores/list')
    fireEvent.click(link)
    expect(onNavigate).toHaveBeenCalledWith('/stores/list')
    rerender(<ArrivalPending status='error' error='store_inactive' onRetry={vi.fn()} canOpen={() => false} onNavigate={onNavigate} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Your store is not active yet.')
  })

  it('keeps one region across loading, applying and error, so the focus has somewhere to stay', () => {
    const { rerender } = render(<ArrivalPending status='error' error='unavailable' />)
    const region = screen.getByRole('region', { name: 'Your demo' })
    rerender(<ArrivalPending status='loading' />)
    expect(screen.getByRole('region', { name: 'Your demo' })).toBe(region)
    rerender(<ArrivalPending status='applying' progress={{ done: 1, total: 2, label: '' }} />)
    expect(screen.getByRole('region', { name: 'Your demo' })).toBe(region)
  })
})
