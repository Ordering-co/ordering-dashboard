import React from 'react'
import { HelmetTags } from '../../components/HelmetTags'
import { ReferralProgramPage } from '~ui'

export const Referrals = (props) => (
  <>
    <HelmetTags page='referrals' />
    <ReferralProgramPage {...props} />
  </>
)
