import React from 'react'

import { useLanguage } from '../../../../../index'
import { TestTag } from '../../Shared/Product'

// The small marker of a campaign the AI assistant created, for the list row and the header of the view. It is the quiet outlined tag
// the Dashboard already uses for «Test» orders (never a status color: it says where the campaign came from, not how it is doing).
// A manual campaign carries no marker, so the host calls this only for an AI one (`isAiCampaign`).
export const CampaignOriginBadge = ({ className }) => {
  const [, t] = useLanguage()
  return (
    <TestTag
      className={className}
      label={t('CAMPAIGNS_ORIGIN_AI', 'AI')}
      title={t('CAMPAIGNS_ORIGIN_AI_HINT', 'Created by the AI assistant')}
      data-origin='ai'
    />
  )
}
