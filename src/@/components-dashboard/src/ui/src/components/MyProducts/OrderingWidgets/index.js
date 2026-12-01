import React from 'react'
import { useLanguage } from '../../../../../index'
import { useTheme } from 'styled-components'
import { useInfoShare } from '../../../contexts/InfoShareContext'
import { useWebsiteUrl } from '../../../hooks/useWebsiteUrl'
import { Menu as MenuIcon } from '../../Shared/Icon'
import { IconButton, TextArea, TextField } from '../../Shared/Product'
// the scripts a website pastes in: customer-page text, not dashboard styling (same strings as the store widgets, one source)
import { widgetBot, widgetInline, widgetPopup } from '../../../../../utils/businessWidgetSnippetsContent'
import {
  Container,
  HeaderTitleContainer,
  Content,
  PopupContainer,
  FormGroup,
  InlineContainer
} from './styles'

export const OrderingWidgets = (props) => {
  // redesign ordering-website B4 (D1): `hideTitle` (opt-in) leaves out the title row, its h1 and the menu button: the
  // sections editor gives the section its own heading. Without it the component is what it was (it is also the /ordering-widgets route).
  const { hideSideBar, hideTitle } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  const websiteUrl = useWebsiteUrl()
  const [{ isCollapse }, { handleMenuCollapse }] = useInfoShare()

  const url = websiteUrl || ''
  const color = theme.colors.primary

  return (
    <Container hideSideBar={hideSideBar}>
      {!hideTitle && (
        <HeaderTitleContainer>
          {isCollapse && !hideSideBar && (
            <IconButton
              icon={MenuIcon}
              label={t('OPEN_MENU', 'Open menu')}
              onClick={() => handleMenuCollapse(false)}
            />
          )}
          <h1>{t('ORDERING_WIDGETS', 'Ordering Widgets')}</h1>
        </HeaderTitleContainer>
      )}
      <Content>
        <PopupContainer>
          <h2>{t('INTEGRATION_WEBSITE', 'Integration on your website')}: {t('POPUP', 'Popup')}</h2>
          <h3>{t('BUTTON_WITH_MODAL_STYLE', 'Button with modal style')}</h3>
          <FormGroup>
            <TextField
              label={<>1* {t('INSERT_ON_DIV_DISPLAY', 'Insert in the div where you want to display it.')}</>}
              placeholder={t('CODE', 'Code')}
              defaultValue={`<button onclick="toggleOrderingWidget()">${t('Online_Ordering', 'Online Ordering')}</button>`}
              disabled
            />
          </FormGroup>
          <FormGroup>
            <TextField
              label={<>2* {t('INSERT_ON_END_BODY', 'Insert at the end of the body tag')} ({t('IF_USED_PAYPALEXPRESS', 'Use only if Paypal Express is used')})</>}
              placeholder={t('CODE', 'Code')}
              defaultValue='<script src="https://www.paypalobjects.com/api/checkout.js"></script>'
              disabled
            />
          </FormGroup>
          <FormGroup>
            <TextArea
              label={<>3* {t('INSERT_ON_END_BODY', 'Insert at the end of the body tag')}</>}
              placeholder={t('CODE', 'Code')}
              value={websiteUrl ? widgetPopup(url) : ''}
              disabled
            />
          </FormGroup>
          <h3>{t('CHAT_STYLE_INTEGRATION', 'Chat style integration')}</h3>
          <FormGroup>
            <TextField
              label={<>1* {t('INSERT_ON_END_BODY', 'Insert at the end of the body tag')} ({t('IF_USED_PAYPALEXPRESS', 'Use only if Paypal Express is used')})</>}
              placeholder={t('CODE', 'Code')}
              defaultValue='<script src="https://www.paypalobjects.com/api/checkout.js"></script>'
              disabled
            />
          </FormGroup>
          <FormGroup>
            <TextArea
              label={<>2* {t('INSERT_ON_END_BODY', 'Insert at the end of the body tag')}</>}
              placeholder={t('CODE', 'Code')}
              value={websiteUrl ? widgetBot(url, color) : ''}
              disabled
            />
          </FormGroup>
        </PopupContainer>
        <InlineContainer>
          <h2>{t('INTEGRATION_WEBSITE', 'Integration on your website')}: {t('INLINE', 'Inline')}</h2>
          <FormGroup>
            <TextField
              label={<>1* {t('INSERT_ON_END_BODY', 'Insert at the end of the body tag')} ({t('IF_USED_PAYPALEXPRESS', 'Use only if Paypal Express is used')})</>}
              placeholder={t('CODE', 'Code')}
              defaultValue='<script src="https://www.paypalobjects.com/api/checkout.js"></script>'
              disabled
            />
          </FormGroup>
          <FormGroup>
            <TextArea
              label={<>2* {t('INSERT_ON_DIV_DISPLAY', 'Insert in the div where you want to display it.')}</>}
              placeholder={t('CODE', 'Code')}
              value={websiteUrl ? widgetInline(url) : ''}
              disabled
            />
          </FormGroup>
          <FormGroup>
            <TextArea
              label={<>3* .htaccess</>}
              placeholder={t('CODE', 'Code')}
              defaultValue='RewriteEngine On
              RewriteRule ^inline/(.+)$ /inline/ [NC,L] #where inline is the folder'
              disabled
            />
          </FormGroup>
        </InlineContainer>
      </Content>
    </Container>
  )
}
