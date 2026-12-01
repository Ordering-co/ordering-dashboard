import React from 'react'
import { Skeleton } from '../../Shared/Product'
import { Clock as GiAlarmClock } from '../../Shared/Icon'
import { useLanguage } from '../../../../../index'
import {
  Container,
  OrdersAcceptSpendHeader,
  OrdersAcceptSpendContent,
  TimeContentWrapper,
  ReviewContentWrapper,
  ReviewBlock,
  EmptyContent
} from './styles'
import { convertHMS } from '../../../utils'
import { GraphLoadingMessage } from '../GraphLoadingMessage'

export const AnalyticsOrdersAcceptSpend = (props) => {
  const {
    dataList
  } = props

  const [, t] = useLanguage()

  return (
    <Container aria-busy={dataList?.loading}>
      <OrdersAcceptSpendHeader>
        <p>{t('ORDER_ACCEPT_SPEND', 'TIME SPENT TO ACCEPT ORDER')}</p>
      </OrdersAcceptSpendHeader>
      {
        dataList?.loading
          ? (
          <OrdersAcceptSpendContent>
            <TimeContentWrapper>
              <Skeleton size='var(--od-x-sk-total)' block='var(--od-x-control-height-lg)' />
              <Skeleton size='var(--od-x-sk-total)' block='var(--od-space-5)' />
            </TimeContentWrapper>
            <ReviewContentWrapper>
              <Skeleton shape='box' size='var(--od-x-sk-foot-jump)' block='calc(var(--od-space-10) * 2)' />
              <Skeleton size='var(--od-x-sk-sla)' block='var(--od-space-5)' />
            </ReviewContentWrapper>
            <GraphLoadingMessage />
          </OrdersAcceptSpendContent>
            )
          : (
              dataList?.data
                ? (
            <OrdersAcceptSpendContent>
              <TimeContentWrapper>
                <h1>{dataList?.data && convertHMS(dataList?.data * 1)}</h1>
              </TimeContentWrapper>
              <ReviewContentWrapper>
                <ReviewBlock>
                  <GiAlarmClock />
                </ReviewBlock>
                <p>{t('REGULAR', 'Regular')}</p>
              </ReviewContentWrapper>
            </OrdersAcceptSpendContent>
                  )
                : (
            <EmptyContent>
              {t('NO_DATA', 'No data')}
            </EmptyContent>
                  )
            )
      }

    </Container>
  )
}
