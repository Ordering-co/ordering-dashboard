import React, { useState, useEffect } from 'react'
import { Button, Dialog, Skeleton } from '../../Shared/Product'
import { useLanguage } from '../../../../../index'
import { Switch } from '../../../styles'
import { ColumnAllowSettingPopover } from '../../Shared'
import { MarketingPagination } from '../MarketingPagination'
import { addQueryToUrl } from '../../../utils'

import {
  Container,
  Table,
  Tbody,
  PagesBottomContainer,
  SwitchWrapper,
  StatusWrapper,
  StatusPoint,
  LinkText
} from './styles'
import { CampaignUserList } from '../CampaignUsersList'

export const CampaignList = (props) => {
  const {
    campaignList,
    getCampaignList,
    paginationProps,
    setPaginationProps,
    handleOpenDetail,
    selectedCampaign,
    handleUpdateCampaign,
    setSelectedCampaign,
    isUseQuery
  } = props

  const hideUnsubscribedAndBouncesColumns = true

  const [, t] = useLanguage()
  const [openModal, setOpenModal] = useState(false)
  const [openUnsubscribed, setOpenUnsubscribed] = useState(false)
  const [openBounced, setOpenBounced] = useState(false)

  const [allowColumns, setAllowColumns] = useState({
    campaign: true,
    contact_type: true,
    audience: true,
    in_queue: true,
    sent_count: true,
    open_count: true,
    unsubscribed_count: !hideUnsubscribedAndBouncesColumns,
    bounced_count: !hideUnsubscribedAndBouncesColumns
    // update: true,
    // actions: true
  })

  const optionsDefault = [
    {
      value: 'campaign',
      content: t('CAMPAIGN', 'Campaign')
    },
    {
      value: 'contact_type',
      content: t('CONTACT_TYPE', 'Contact type')
    },
    {
      value: 'audience',
      content: t('AUDIENCE', 'Audience')
    },
    {
      value: 'in_queue',
      content: t('IN_QUEUE', 'In Queue')
    },
    {
      value: 'sent_count',
      content: t('SENT', 'Sent')
    },
    {
      value: 'open_count',
      content: t('OPENS', 'Opens')
    },
    ...(!hideUnsubscribedAndBouncesColumns
      ? [
          {
            value: 'unsubscribed_count',
            content: t('UNSUBSCRIBED', 'Unsubscribed')
          },
          {
            value: 'bounced_count',
            content: t('BOUNCES', 'Bounces')
          }
        ]
      : [])
    // {
    //   value: 'update',
    //   content: t('UPDATE', 'Update')
    // },
    // {
    //   value: 'actions',
    //   content: t('ACTIONS', 'Actions')
    // }
  ]

  const checkColor = (status) => {
    const index = status.toLocaleLowerCase()
    if (index === 'ended') return '#00D27A'
    else if (index === 'scheduled') return '#FFC700'
    else if (index === 'draft') return '#E9ECEF'
    else return '#E9ECEF'
  }

  const handleChangeAllowColumns = (type) => {
    setAllowColumns({
      ...allowColumns,
      [type]: !allowColumns[type]
    })
  }

  const handleChangePage = (page) => {
    getCampaignList(page, paginationProps?.pageSize)
  }

  const handleChangePageSize = (pageSize) => {
    const expectedPage = Math.ceil(paginationProps.from / pageSize)
    setPaginationProps({ ...paginationProps, pageSize })
    getCampaignList(expectedPage, pageSize)
  }

  const handleClickCampaign = (e, campaign) => {
    const inValid = e.target.closest('.enable_control') || e.target.closest('.opens')
    if (inValid) return
    handleOpenDetail(campaign)
  }

  const handleOpens = (campaign) => {
    setSelectedCampaign(campaign)
    setOpenModal(true)
  }

  const handleOpenUnsubscribed = (campaign) => {
    setSelectedCampaign(campaign)
    setOpenUnsubscribed(true)
  }

  const handleOpenBounced = (campaign) => {
    setSelectedCampaign(campaign)
    setOpenBounced(true)
  }

  useEffect(() => {
    if (campaignList?.loading || campaignList?.campaigns?.length > 0 || paginationProps?.totalPages <= 1) return
    if (paginationProps?.currentPage !== paginationProps?.totalPages) {
      handleChangePage(paginationProps?.currentPage)
    } else {
      handleChangePage(paginationProps?.currentPage - 1)
    }
  }, [campaignList?.campaigns, paginationProps])

  useEffect(() => {
    if (!isUseQuery || !paginationProps?.currentPage || !paginationProps?.pageSize || !paginationProps?.totalPages) return
    addQueryToUrl({
      page: paginationProps.currentPage,
      pageSize: paginationProps.pageSize
    })
  }, [paginationProps?.currentPage, paginationProps?.pageSize, paginationProps?.totalPages])

  return (
    <>
      <Container>
        <Table aria-busy={campaignList?.loading} isRelative={campaignList?.campaigns?.length > 5}>
          <thead>
            <tr>
              {allowColumns?.campaign && (
                <th>{t('CAMPAIGN', 'Campaign')}</th>
              )}
              {allowColumns?.contact_type && (
                <th>{t('CONTACT_TYPE', 'Contact type')}</th>
              )}
              {allowColumns?.audience && (
                <th>{t('AUDIENCE', 'Audience')}</th>
              )}
              {allowColumns?.in_queue && (
                <th>{t('IN_QUEUE', 'In Queue')}</th>
              )}
              {allowColumns?.sent_count && (
                <th>{t('SENT', 'Sent')}</th>
              )}
              {allowColumns?.open_count && (
                <th>{t('OPENS', 'Opens')}</th>
              )}
              {!hideUnsubscribedAndBouncesColumns && allowColumns?.unsubscribed_count && (
                <th>{t('UNSUBSCRIBED', 'Unsubscribed')}</th>
              )}
              {!hideUnsubscribedAndBouncesColumns && allowColumns?.bounced_count && (
                <th>{t('BOUNCES', 'Bounces')}</th>
              )}
              <th className='allow-colums action'>
                <ColumnAllowSettingPopover
                  allowColumns={allowColumns}
                  optionsDefault={optionsDefault}
                  handleChangeAllowColumns={handleChangeAllowColumns}
                  title={t('DISPLAYED_DATA_THE_ORDER', 'Displayed data the order')}
                />
              </th>
            </tr>
          </thead>
          {campaignList?.loading
            ? (
                [...Array(8).keys()].map(i => (
              <Tbody key={i}>
                <tr>
                  {allowColumns?.campaign && (
                    <td>
                      <Skeleton size='calc(var(--od-space-10) * 3)' block='var(--od-space-5)' />
                    </td>
                  )}
                  {allowColumns?.contact_type && (
                    <td>
                      <Skeleton size='calc(var(--od-space-10) * 2 + var(--od-space-5))' block='var(--od-space-5)' />
                    </td>
                  )}
                  {allowColumns?.audience && (
                    <td>
                      <Skeleton size='calc(var(--od-space-10) * 2 + var(--od-space-5))' block='var(--od-space-5)' />
                    </td>
                  )}
                  {allowColumns?.in_queue && (
                    <td>
                      <Skeleton size='calc(var(--od-space-10) * 2 + var(--od-space-5))' block='var(--od-space-5)' />
                    </td>
                  )}
                  {allowColumns?.sent_count && (
                    <td>
                      <Skeleton size='calc(var(--od-space-10) * 2 + var(--od-space-5))' block='var(--od-space-5)' />
                    </td>
                  )}
                  {allowColumns?.open_count && (
                    <td>
                      <Skeleton size='calc(var(--od-space-10) * 2 + var(--od-space-5))' block='var(--od-space-5)' />
                    </td>
                  )}
                  {!hideUnsubscribedAndBouncesColumns && allowColumns?.unsubscribed_count && (
                    <td>
                      <Skeleton size='calc(var(--od-space-10) * 2 + var(--od-space-5))' block='var(--od-space-5)' />
                    </td>
                  )}
                  {!hideUnsubscribedAndBouncesColumns && allowColumns?.bounced_count && (
                    <td>
                      <Skeleton size='calc(var(--od-space-10) * 2 + var(--od-space-5))' block='var(--od-space-5)' />
                    </td>
                  )}
                  <td>
                    <SwitchWrapper>
                      <p className='campaign-enabled'><Skeleton size='var(--od-x-sk-foot-jump)' block='var(--od-space-5)' /></p>
                      <Skeleton size='var(--od-x-control-height-lg)' block='var(--od-space-5)' />
                    </SwitchWrapper>
                  </td>
                </tr>
              </Tbody>
                ))
              )
            : (
                campaignList?.campaigns.map((campaign, i) => (
              <Tbody
                key={i}
                className={selectedCampaign?.id === campaign.id && campaign?.status !== 'ended' ? 'active' : ''}
                onClick={(e) => campaign?.status === 'ended' ? null : handleClickCampaign(e, campaign)}
                isDisabled={campaign?.status === 'ended'}
              >
                <tr>
                  {allowColumns?.campaign && (
                    <td className='right-border'>
                      <div>
                        <p className='bold'>{campaign?.name}</p>
                      </div>
                    </td>
                  )}
                  {allowColumns?.contact_type && (
                    <td>{campaign?.contact_type}</td>
                  )}
                  {allowColumns?.audience && (
                    <td>{campaign?.audience_type}</td>
                  )}
                  {allowColumns?.in_queue && (
                    <td>
                      {
                        ((typeof campaign?.audience_count !== 'undefined') && (typeof campaign?.sent_count !== 'undefined'))
                          ? (campaign?.audience_count - campaign?.sent_count)
                          : 0
                      }
                    </td>
                  )}
                  {allowColumns?.sent_count && (
                    <td>{(campaign?.contact_type === 'sms' || campaign?.contact_type === 'push') ? t('NA', 'N/A') : (campaign?.sent_count || 0)}</td>
                  )}
                  {allowColumns?.open_count && (
                    <td>
                      {(campaign?.contact_type === 'sms' || campaign?.contact_type === 'push')
                        ? t('NA', 'N/A')
                        : (
                          <LinkText isDisabled={campaign?.open_count < 1} onClick={() => campaign?.open_count > 0 && handleOpens(campaign)} className='opens'>
                            {campaign?.open_count || 0}
                          </LinkText>
                          )}
                    </td>
                  )}
                  {!hideUnsubscribedAndBouncesColumns && allowColumns?.unsubscribed_count && (
                    <td>
                      {(campaign?.contact_type === 'sms' || campaign?.contact_type === 'push')
                        ? t('NA', 'N/A')
                        : (
                          <LinkText isDisabled={campaign?.unsubscribed_count < 1} onClick={() => campaign?.unsubscribed_count > 0 && handleOpenUnsubscribed(campaign)} className='opens'>
                            {campaign?.unsubscribed_count || 0}
                          </LinkText>
                          )}
                    </td>
                  )}
                  {!hideUnsubscribedAndBouncesColumns && allowColumns?.bounced_count && (
                    <td>
                      {(campaign?.contact_type === 'sms' || campaign?.contact_type === 'push')
                        ? t('NA', 'N/A')
                        : (
                          <LinkText isDisabled={campaign?.bounced_count < 1} onClick={() => campaign?.bounced_count > 0 && handleOpenBounced(campaign)} className='opens'>
                            {campaign?.bounced_count || 0}
                          </LinkText>
                          )}
                    </td>
                  )}
                  <td>
                    {campaign?.audience_type === 'dynamic' && campaign?.status !== 'ended' && (
                      <SwitchWrapper>
                        <p className='campaign-enabled'>{t('ENABLE', 'Enable')}</p>
                        <Switch
                          defaultChecked={campaign?.enabled}
                          onChange={val => handleUpdateCampaign(campaign.id, { enabled: val })}
                          className='enable_control'
                        />
                      </SwitchWrapper>
                    )}
                    {(campaign?.audience_type === 'fixed' || campaign?.status === 'ended') && (
                      <StatusWrapper>
                        <p>{campaign?.status}</p>
                        <StatusPoint style={{ background: checkColor(campaign?.status) }} />
                      </StatusWrapper>
                    )}
                  </td>
                </tr>
              </Tbody>
                ))
              )}
        </Table>
      </Container>
      {!campaignList.loading && (
        <PagesBottomContainer>
          <Button
            variant='link'
            onClick={() => handleOpenDetail({})}
          >
            {t('ADD_NEW_CAMPAIGN', 'Add new campaign')}
          </Button>
          {campaignList?.campaigns?.length > 0 && (
            <MarketingPagination
              page={paginationProps?.currentPage}
              pageSize={paginationProps?.pageSize}
              totalPages={paginationProps?.totalPages}
              totalItems={paginationProps?.totalItems}
              onPageChange={handleChangePage}
              onPageSizeChange={handleChangePageSize}
            />
          )}
        </PagesBottomContainer>
      )}
      {openModal && (
        <Dialog
          size='lg'
          title={t('OPENS', 'Opens')}
          closeLabel={t('CLOSE', 'Close')}
          open={openModal}
          onOpenChange={setOpenModal}
        >
          <CampaignUserList
            hideHeading
            isOpens
            title={t('OPENS', 'Opens')}
            campaignId={selectedCampaign?.id}
          />
        </Dialog>
      )}
      {openUnsubscribed && (
        <Dialog
          size='lg'
          title={t('UNSUBSCRIBED', 'Unsubscribed')}
          closeLabel={t('CLOSE', 'Close')}
          open={openUnsubscribed}
          onOpenChange={setOpenUnsubscribed}
        >
          <CampaignUserList
            hideHeading
            title={t('UNSUBSCRIBED', 'Unsubscribed')}
            campaignId={selectedCampaign?.id}
          />
        </Dialog>
      )}
      {openBounced && (
        <Dialog
          size='lg'
          title={t('BOUNCES', 'Bounces')}
          closeLabel={t('CLOSE', 'Close')}
          open={openBounced}
          onOpenChange={setOpenBounced}
        >
          <CampaignUserList
            hideHeading
            isBounces
            title={t('BOUNCES', 'Bounces')}
            campaignId={selectedCampaign?.id}
          />
        </Dialog>
      )}
    </>
  )
}
