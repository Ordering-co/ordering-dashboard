import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { InfoTip } from '../ReferralConfiguration'

describe('InfoTip', () => {
  it('opens the note when the info icon is pressed', async () => {
    const user = userEvent.setup()
    render(<InfoTip name='Invitee eligibility' text='**New account** requires a brand-new sign-up.' />)
    await user.click(screen.getByRole('button', { name: 'Invitee eligibility' }))
    const tip = await screen.findByRole('tooltip')
    expect(tip).toHaveTextContent('New account requires a brand-new sign-up.')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
