import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const state = vi.hoisted(() => ({ session: {}, handlers: {}, emit: vi.fn(), merge: vi.fn() }))
vi.mock('~components', () => ({
  useSession: () => [state.session],
  useLanguage: () => [{ language: { rtl: false } }, (_key, fallback) => fallback],
  useEvent: () => [{ emit: state.emit, on: (name, handler) => { state.handlers[name] = handler }, off: (name) => { delete state.handlers[name] } }]
}))
vi.mock('~ui/src/contexts/ThemeContext', () => ({ useTheme: () => [{ rtl: false }, { merge: state.merge }] }))
vi.mock('~/@/components-dashboard/src/ui/src/components/PageNotFound', () => ({ PageNotFound: () => <div>Denied</div> }))
import { ListenPageChanges } from '../index'
import { ProtectedRoute } from '~/@/components-dashboard/src/ui/src/components/Shared/ProtectedRoute'

const Location = () => <div data-testid='location'>{useLocation().pathname}</div>

const renderRoute = (entry = '/home') => renderWithProviders(
  <ListenPageChanges>
    <Location />
    <ProtectedRoute path='/marketing/referrals' allowedLevels={[0]}><h1>Referral program</h1></ProtectedRoute>
  </ListenPageChanges>,
  { initialEntries: [entry] }
)

describe('referral program navigation', () => {
  beforeEach(() => { state.session = { auth: true, user: { level: 0 } }; state.handlers = {}; state.emit.mockClear() })

  it('resolves the sidebar event and marks the current view', () => {
    renderRoute()
    act(() => state.handlers.go_to_page({ page: 'referrals' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/marketing/referrals')
    expect(state.emit).toHaveBeenCalledWith('change_view', { page: 'referrals', params: {}, query: {} })
  })

  it('recognizes a direct visit to the referral route', () => {
    renderRoute('/marketing/referrals')
    expect(state.emit).toHaveBeenCalledWith('change_view', { page: 'referrals', params: {}, query: {} })
  })
})
