import React from 'react'

import { Megaphone, Smartphone, Ticket } from '../../Shared/Icon'

/** The picture of a template's card: its icon on the quiet surface (decorative; the card's name and help say what it is). */
export const TemplateMedia = ({ template }) => {
  const Icon = { app: Smartphone, offer: Ticket, announcement: Megaphone }[template]
  return <span className='odc-bm-media'>{Icon && <Icon className='odc-icon' aria-hidden='true' />}</span>
}
