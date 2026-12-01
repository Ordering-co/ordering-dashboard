import React from 'react'
import { Skeleton } from '../../Shared/Product'
import { Clock as GiAlarmClock } from '../../Shared/Icon'
import { useLanguage } from '../../../../../index'
import {
  Container,
  AnalyticsSpendListHeader,
  AnalyticsSpendListContent,
  TimeContentWrapper,
  ReviewContentWrapper,
  ReviewBlock,
  EmptyContent
} from './styles'
import { convertHMS } from '../../../utils'
import { GraphLoadingMessage } from '../GraphLoadingMessage'

export const AnalyticsSpendList = (props) => {
  const {
    dataList,
    title
  } = props

  const [, t] = useLanguage()

  return (
    <Container aria-busy={dataList?.loading}>
      <AnalyticsSpendListHeader>
        <p>{title}</p>
      </AnalyticsSpendListHeader>
      {
        dataList?.loading
          ? (
          <AnalyticsSpendListContent>
            <TimeContentWrapper>
              <Skeleton size='var(--od-x-sk-total)' block='var(--od-x-control-height-lg)' />
              <Skeleton size='var(--od-x-sk-total)' block='var(--od-space-5)' />
            </TimeContentWrapper>
            <ReviewContentWrapper>
              <Skeleton shape='box' size='var(--od-x-sk-foot-jump)' block='calc(var(--od-space-10) * 2)' />
              <Skeleton size='var(--od-x-sk-foot-jump)' block='var(--od-space-5)' />
            </ReviewContentWrapper>
            <GraphLoadingMessage />
          </AnalyticsSpendListContent>
            )
          : (
              dataList?.data
                ? (
            <AnalyticsSpendListContent>
              <TimeContentWrapper>
                <h1>{convertHMS(dataList?.data * 1)}</h1>
              </TimeContentWrapper>
              <ReviewContentWrapper>
                <ReviewBlock>
                  <GiAlarmClock />
                </ReviewBlock>
                <p>{t('REGULAR', 'Regular')}</p>
              </ReviewContentWrapper>
            </AnalyticsSpendListContent>
                  )
                : (
            <EmptyContent>{t('NO_DATA', 'No data')}</EmptyContent>
                  )
            )
      }
    </Container>
  )
}
