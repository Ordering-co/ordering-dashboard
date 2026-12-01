import React from 'react'
import { useLanguage, useSession, useEvent } from '../../../../../index'
import { FileText, Upload, Monitor } from '../../Shared/Icon'
import { canOpenDashboardRoute } from '../../../../../utils/dashboardNavigation'
import './product-start-guide.css'

export const ProductStartGuide = (props) => {
  const { business, onClose, onImportMenu } = props
  const [, t] = useLanguage()
  const [{ user }] = useSession()
  const [events] = useEvent()

  const handleIntegratePos = () => {
    onClose()
    events.emit('go_to_page', { page: 'pos_menu', search: `?id=${business?.id}` })
  }

  const guideList = [
    {
      id: 'empty',
      title: t('START_WITH_AN_EMPTY_MENU', 'Start with an empty Menu'),
      description: t('START_WITH_AN_EMPTY_MENU_DESC', 'Start with an empty Menu and enter your menu items'),
      icon: <FileText />,
      enabled: true,
      onClick: onClose
    },
    {
      id: 'import',
      title: t('IMPORT_YOUR_MENU', 'Import your menu'),
      description: t('IMPORT_YOUR_MENU_DESC', 'Bring your menu from DoorDash, Uber Eats, GloriaFood or another Ordering.co store.'),
      icon: <Upload />,
      enabled: canOpenDashboardRoute('/connect/importers', user?.level),
      onClick: onImportMenu
    },
    {
      id: 'pos',
      title: t('INTEGRATE_MY_POS_TO_EXTRACT_MENU', 'Integrate my POS to extract the menu'),
      description: t('INTEGRATE_MY_POS_TO_EXTRACT_MENU_DESC', 'Connect Square, Clover, Simphony or Wansoft and sync your menu automatically.'),
      icon: <Monitor />,
      enabled: canOpenDashboardRoute('/connect/pos-menu', user?.level),
      onClick: handleIntegratePos
    }
  ]

  return (
    <div className='odc-start-guide'>
      {guideList.filter(guide => guide.enabled).map(guide => (
        // bugs E D21: the guide items were clickable divs the keyboard could not reach. Same div and look: a named button in the tab order that Enter or Space activate like the click.
        <div
          className='odc-start-guide-item'
          key={guide.id}
          role='button'
          tabIndex={0}
          aria-label={`${guide.title}. ${guide.description}`}
          onClick={guide.onClick}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            guide.onClick()
          }}
          data-testid={`product-start-guide-${guide.id}`}
        >
          <div className='odc-start-guide-icon'>
            {guide.icon}
          </div>
          <div className='odc-start-guide-info'>
            <h3>{guide.title}</h3>
            <p>{guide.description}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
