import React, { useState, useEffect } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage } from '../../../../../index'
import { Button, Dialog, IconButton, StatusBadge, Tabs } from '../../Shared/Product'
import { ArrowRight, CircleCheck, Maximize2, Minimize2 } from '../../Shared/Icon'
import { useWindowSize } from '../../../hooks/useWindowSize'

import {
  ExpandableSheet,
  PanelBody,
  ExpandRow,
  TitleRow,
  Description,
  SubHeader,
  MenuItem,
  GetStarted,
  YoutubeVideoWrapper
} from './styles'

const EXPAND_MIN_WIDTH = 576 // the sheet already takes the full width below it (sheet.css)

export const ItsaCheckmate = (props) => {
  const {
    onClose
  } = props

  const history = useHistory()
  const query = new URLSearchParams(useLocation().search)
  const [, t] = useLanguage()
  const { width } = useWindowSize()

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [isExpand, setIsExpand] = useState(false)

  const handleOpenMore = (isInitialRender) => {
    setSettingsOpen(true)
    if (!isInitialRender) {
      const id = query.get('id')
      history.replace(`${location.pathname}?id=${id}&more=settings`)
    }
  }

  const handleCloseDescription = () => {
    setSettingsOpen(false)
    const id = query.get('id')
    history.replace(`${location.pathname}?id=${id}`)
  }

  useEffect(() => {
    const more = query.get('more')
    if (more === 'settings') {
      handleOpenMore(true)
    }
  }, [])

  return (
    <>
      <ExpandableSheet
        open
        onOpenChange={(open) => { if (!open) onClose?.() }}
        title={(
          <TitleRow>
            {t('ITSACHECKMATE', 'ItsaCheckmate')}
            <StatusBadge family='progress' label={t('NEW', 'New')} />
          </TitleRow>
        )}
        closeLabel={t('CLOSE', 'Close')}
        data-expanded={isExpand ? '' : undefined}
      >
        <PanelBody>
          {width > EXPAND_MIN_WIDTH && (
            <ExpandRow>
              <IconButton
                icon={isExpand ? Minimize2 : Maximize2}
                label={isExpand ? t('COLLAPSE', 'Collapse') : t('EXPAND', 'Expand')}
                onClick={() => setIsExpand(prev => !prev)}
              />
            </ExpandRow>
          )}
          <Description>
            <SubHeader dangerouslySetInnerHTML={{ __html: t('ITSACHECKMATE_SUB_HEADER', 'Take control of all your <strong>Ordering Platform Menus</strong> in one place!') }} />
            <MenuItem>
              <CircleCheck />
              <p>{t('ITSACHECKMATE_MENU_1', '86 items & modifiers')}</p>
            </MenuItem>
            <MenuItem>
              <CircleCheck />
              <p>{t('ITSACHECKMATE_MENU_2', 'Turn on or off ordering platforms')}</p>
            </MenuItem>
            <MenuItem>
              <CircleCheck />
              <p>{t('ITSACHECKMATE_MENU_3', 'Manage delivery hours')}</p>
            </MenuItem>
            <MenuItem>
              <CircleCheck />
              <p>{t('ITSACHECKMATE_MENU_4', 'Add, edit, or delete items ')}</p>
            </MenuItem>
          </Description>
          <Button variant='primary' iconEnd={ArrowRight} onClick={() => handleOpenMore()}>
            {t('SETTINGS', 'All settings')}
          </Button>
        </PanelBody>
      </ExpandableSheet>
      <Dialog
        open={settingsOpen}
        onOpenChange={(open) => { if (!open) handleCloseDescription() }}
        size='lg'
        title={t('MORE_INFO', 'More Info')}
        closeLabel={t('CLOSE', 'Close')}
      >
        <Tabs
          label={t('GENERAL', 'General')}
          value='general'
          items={[{ value: 'general', label: t('GENERAL', 'General') }]}
        />
        <GetStarted>
          <h3>{t('GET_STARTED_RIGHT_HERE', 'Get started right here')}</h3>
          <p>{t('FILL_UP_THIS_FORM_TO_REQUEST_INFORMATION', 'Fill up this form to request more information')}</p>
          <Button
            variant='primary'
            onClick={() => window.open('https://share.hsforms.com/1vuXwaFtfTTeZf362zJgqSg3neff', '_blank', 'noopener,noreferrer')}
          >
            {t('SEND_FORM', 'Send Form')}
          </Button>
        </GetStarted>
        <YoutubeVideoWrapper>
          <iframe
            title='youtube'
            src='https://www.youtube.com/embed/_caZDl4ZFp0?feature=oembed'
          />
        </YoutubeVideoWrapper>
      </Dialog>
    </>
  )
}
