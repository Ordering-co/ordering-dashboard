/* eslint-disable import/first */
// The small «AI» tag of a campaign the AI assistant created: its words come from the catalog and it explains itself on hover.
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ catalog: {} }))

vi.mock('../../../../../../index', () => ({
  useLanguage: () => [{ dictionary: {} }, (key, text) => mocks.catalog[key] ?? text]
}))

import { CampaignOriginBadge } from '../CampaignOriginBadge'

afterEach(() => {
  cleanup()
  mocks.catalog = {}
})

describe('CampaignOriginBadge', () => {
  it('is the word «AI» with the long form as its title', () => {
    render(<CampaignOriginBadge />)
    const tag = screen.getByText('AI')
    expect(tag).toHaveAttribute('title', 'Created by the AI assistant')
    expect(tag).toHaveAttribute('data-origin', 'ai')
  })

  it('takes its words from the catalog and keeps the class the host gives it', () => {
    mocks.catalog = { CAMPAIGNS_ORIGIN_AI: 'IA', CAMPAIGNS_ORIGIN_AI_HINT: 'Creada por el asistente de IA' }
    render(<CampaignOriginBadge className='host-class' />)
    const tag = screen.getByText('IA')
    expect(tag).toHaveAttribute('title', 'Creada por el asistente de IA')
    expect(tag).toHaveClass('odc-test-tag', 'host-class')
  })
})
