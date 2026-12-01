import React from 'react'
import { Link } from 'react-router-dom'

import { useLanguage, useSession } from '../../../../../index'
import { useBuilderSites } from '../../../contexts/BuilderSitesContext'
import { LockKeyhole } from '../../Shared/Icon'

const OwnerLink = () => {
  const [, t] = useLanguage()
  const [{ user }] = useSession()
  if (user?.level !== 0) return null // /settings is the owner's
  return (
    <Link className='odc-btn' data-variant='ghost' to='/settings?group=website&category=store_visibility'>
      <LockKeyhole className='odc-icon' />
      {t('STORE_VISIBILITY', 'Who can see your store')}
    </Link>
  )
}

/** the way from «My sites» and the Builder to the password, the demo link and Make public. Only while the store is private. */
export const StoreVisibilityLink = () => useBuilderSites().previewPrivacy?.private === true ? <OwnerLink /> : null
