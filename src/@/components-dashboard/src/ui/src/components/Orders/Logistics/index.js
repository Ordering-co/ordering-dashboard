import React from 'react'
import { useLanguage, useUtils, Logistics as LogisticsController } from '../../../../../index'
import { Skeleton } from '../../Shared/Product/Feedback'
import { Tooltip } from '../../Shared/Product/Tooltip'
import { Button } from '../../Shared/Product/Button'

import {
  WraaperLogs,
  BubbleConsole,
  TimeofSent,
  Reason
} from './styles'

const LogisticsUI = (props) => {
  const {
    logisticList,
    parseLog,
    getLogistics
  } = props

  const [, t] = useLanguage()
  const [{ getTimeAgo, parseDate }] = useUtils()

  return (
    <div aria-busy={!!logisticList.loading}>
      {logisticList.loading
        ? (
        <WraaperLogs aria-hidden='true'>
            <Skeleton size='var(--od-x-sk-foot-jump)' block='var(--od-x-control-height)' shape='box' />
            {Array.from({ length: 5 }, (_, index) => (
              <BubbleConsole key={index}>
                <Skeleton size='80%' />
                <TimeofSent><Skeleton size='var(--od-x-sk-tab)' /></TimeofSent>
              </BubbleConsole>
            ))}
        </WraaperLogs>
          )
        : (
        <WraaperLogs role='log' aria-live='polite'>
          <Button
            type='button'
            variant='primary'
            onClick={() => getLogistics()}
          >
            {t('RELOAD', 'Reload')}
          </Button>
          {logisticList.logs.map((log) => (
            <BubbleConsole key={log.id}>
              <div dangerouslySetInnerHTML={{
                __html: parseLog(log)
              }}
              />
              {log.event === 'logistic_expired' && (
                <Reason>{t('REASON', 'Reason')}: {log?.data?.reason}</Reason>
              )}
              <Tooltip content={parseDate(log.updated_at)}>
                <TimeofSent>{getTimeAgo(log.updated_at)}</TimeofSent>
              </Tooltip>
            </BubbleConsole>
          ))}
        </WraaperLogs>
          )}
    </div>
  )
}

export const Logistics = (props) => {
  const logisticsProps = {
    ...props,
    orderId: props.orderId,
    UIComponent: LogisticsUI
  }
  return <LogisticsController {...logisticsProps} />
}
