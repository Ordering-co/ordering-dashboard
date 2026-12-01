import React from 'react'
import { Link } from 'react-router-dom'
import { useSession } from '../../../../../index'
import { InlineNotice } from '../../Shared/Product'
import { canOpenDashboardRoute, getDashboardRoleFlags } from '../../../../../utils/dashboardNavigation'

// `showLink={false}`: the way to create it is not offered even to who may open it (the edit panel has unsaved changes a plain link would drop)
// `linkTo`: where the link goes when it is not the list's create form (`<path>?add=1`), as the store add (`/stores/add`)
export const MissingResourceNotice = ({ message, deniedMessage, path, linkText, linkTo, linkRef, showLink = true }) => {
  const [{ user }] = useSession()
  const canOpenPath = canOpenDashboardRoute(path, user?.level) && !getDashboardRoleFlags(user).isReadOnly

  return (
    <InlineNotice tone='info' action={showLink && canOpenPath && <Link innerRef={linkRef} to={linkTo ?? `${path}?add=1`}>{linkText}</Link>}>
      {canOpenPath ? message : deniedMessage ?? message}
    </InlineNotice>
  )
}
