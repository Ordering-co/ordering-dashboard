import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'

const state = vi.hoisted(() => ({ props: {} }))

vi.mock('../../../../../index', () => ({
  BuilderProductDomain: ({ UIComponent, ...props }) => <UIComponent {...props} {...state.props} />,
  ToastType: { Success: 'SUCCESS', Error: 'ERROR' },
  useLanguage: () => [{}, (_key, fallback) => fallback],
  useToast: () => [{}, { showToast: vi.fn() }]
}))

import { BuilderWebOverview } from '../BuilderProductDetail/BuilderWebOverview'

const web = { id: 43, name: 'Burger Town online', kind: 'web', product_type: 'marketplace_website', product_status: 'draft', domain: null, temporal_domain: 't.my-sites.app' }
const base = { ok: false, cnameTarget: null, own: null, heldBy: null, txt: null }
const TXT = { name: '_ordering-verify.www.example.com', value: 'ordering-verify=abc' }

const renderWith = (...answers) => {
  const saveDomain = vi.fn()
  answers.forEach(a => saveDomain.mockResolvedValueOnce({ ...base, ...a }))
  state.props = {
    domainState: { loading: false, error: false, domain: { temporal_domain: 't.my-sites.app', cname_target: 'cname.my-sites.app', own: null } },
    domainAction: null,
    reloadDomain: vi.fn(),
    saveDomain,
    removeDomain: vi.fn(),
    verifyDomain: vi.fn()
  }
  renderWithProviders(<BuilderWebOverview product={web} />)
  fireEvent.change(screen.getByLabelText('Your domain'), { target: { value: 'www.example.com' } })
  return saveDomain
}
const click = async (name) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })) }) }

describe('Moving a domain', () => {
  const held = { errorCodes: ['domain.held_by_site'], heldBy: { siteId: 34, name: 'Old web' } }

  it('asks before moving a domain another website uses', async () => {
    const saveDomain = renderWith(held, { ok: true, errorCodes: [] })
    await click('Save domain')
    const dialog = await screen.findByRole('alertdialog')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(within(dialog).getByText('This domain is used by another website')).toBeTruthy()
    expect(within(dialog).getByText('Old web uses www.example.com. Move it to this website? Old web will stop opening at www.example.com.')).toBeTruthy()
    await click('Move domain')
    expect(saveDomain).toHaveBeenLastCalledWith('www.example.com', { transfer: true })
  })

  it('shows the normalized domain in the confirmation, and sends what was typed', async () => {
    const saveDomain = renderWith(held, { ok: true, errorCodes: [] })
    fireEvent.change(screen.getByLabelText('Your domain'), { target: { value: ' https://WWW.Example.com/menu?x=1 ' } })
    await click('Save domain')
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Old web uses www.example.com. Move it to this website? Old web will stop opening at www.example.com.')).toBeTruthy()
    await click('Move domain')
    expect(saveDomain).toHaveBeenLastCalledWith('https://WWW.Example.com/menu?x=1', { transfer: true })
  })

  it('names the other website neutrally when it has no name', async () => {
    renderWith({ errorCodes: ['domain.held_by_site'], heldBy: { siteId: 34, name: '' } })
    await click('Save domain')
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Another website uses www.example.com. Move it to this website? Another website will stop opening at www.example.com.')).toBeTruthy()
  })

  it('shows a site name as it is, whatever characters it has', async () => {
    renderWith({ errorCodes: ['domain.held_by_site'], heldBy: { siteId: 34, name: "Pizza $& $1 _domain_ $'" } })
    await click('Save domain')
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText("Pizza $& $1 _domain_ $' uses www.example.com. Move it to this website? Pizza $& $1 _domain_ $' will stop opening at www.example.com.")).toBeTruthy()
  })

  it('falls back to the generic message when a held answer comes without its details', async () => {
    renderWith({ errorCodes: ['domain.held_by_site'], heldBy: null }, { errorCodes: ['domain.held_by_other_project'], txt: null })
    await click('Save domain')
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(screen.getByRole('alert').textContent).toBe('We couldn’t save the domain. Try again.')
    await click('Save domain')
    expect(screen.getByRole('alert').textContent).toBe('We couldn’t save the domain. Try again.')
    expect(screen.queryByRole('button', { name: 'Verify and move' })).toBeNull()
  })

  it('keeps the typed domain when the move is cancelled', async () => {
    const saveDomain = renderWith(held)
    await click('Save domain')
    await click('Cancel')
    expect(saveDomain).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Your domain').value).toBe('www.example.com')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows the TXT record to add when another project has the domain', async () => {
    const saveDomain = renderWith({ errorCodes: ['domain.held_by_other_project'], txt: TXT }, { ok: true, errorCodes: [] })
    await click('Save domain')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText(TXT.name)).toBeTruthy()
    expect(screen.getByText(TXT.value)).toBeTruthy()
    expect(screen.getByRole('button', { name: `Copy ${TXT.name}` })).toBeTruthy()
    expect(screen.getByRole('button', { name: `Copy ${TXT.value}` })).toBeTruthy()
    await click('Verify and move')
    expect(saveDomain).toHaveBeenLastCalledWith('www.example.com', { transfer: true })
  })

  it('keeps the TXT instructions when the record is not found yet', async () => {
    renderWith({ errorCodes: ['domain.held_by_other_project'], txt: TXT }, { errorCodes: ['domain.txt_missing'], txt: TXT })
    await click('Save domain')
    await click('Verify and move')
    expect(screen.getByText(TXT.value)).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toBe("We couldn't find the TXT record yet. DNS changes can take a few minutes.")
  })

  it('drops the TXT block when the domain is edited', async () => {
    const saveDomain = renderWith({ errorCodes: ['domain.held_by_other_project'], txt: TXT })
    await click('Save domain')
    fireEvent.change(screen.getByLabelText('Your domain'), { target: { value: 'www.other.com' } })
    expect(screen.queryByRole('button', { name: 'Verify and move' })).toBeNull()
    expect(screen.queryByText(TXT.value)).toBeNull()
    expect(saveDomain).toHaveBeenCalledTimes(1)
  })

  it('shows the support message when the domain cannot be moved', async () => {
    renderWith({ errorCodes: ['domain.transfer_unavailable'] })
    await click('Save domain')
    expect(screen.getByRole('alert').textContent).toBe("This domain can't be moved automatically. Contact support.")
  })
})
