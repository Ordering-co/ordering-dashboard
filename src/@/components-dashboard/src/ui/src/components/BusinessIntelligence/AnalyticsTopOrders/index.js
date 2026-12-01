import React, { useRef } from 'react'
import { Skeleton, IconButton } from '../../Shared/Product'
import { Download as BsDownload } from '../../Shared/Icon'
import { useLanguage } from '../../../../../index'
import {
  Container,
  AnalyticsTopOrdersHeader,
  ActionBlock,
  TopOrdersContainerWrapper,
  TopOrdersContent,
  SkeletonContainerWrapper,
  PercentContainer,
  EmptyContent,
  ProductCategoryContainer,
  ValueWrapper,
  ValueContainer
} from './styles'
import { GraphLoadingMessage } from '../GraphLoadingMessage'

export const AnalyticsTopOrders = (props) => {
  const {
    dataList
  } = props

  const [, t] = useLanguage()
  const downloadElementRef = useRef(null)

  const downloadCSV = () => {
    let csv = `${t('NAME', 'Name')}, ${t('ORDERS', 'Orders')}\n`
    for (const row of dataList?.data) {
      csv += row.name + ','
      csv += `${row.orders_count},`
      csv += '\n'
    }
    const downloadLink = document.createElement('a')
    const blob = new Blob(['\ufeff', csv])
    const url = URL.createObjectURL(blob)
    downloadLink.href = url
    const fileSuffix = new Date().getTime()
    downloadLink.download = `top_orders_${fileSuffix}.csv`
    document.body.appendChild(downloadLink)
    downloadLink.click()
    document.body.removeChild(downloadLink)
  }

  const actionsDisabled = dataList?.data?.length === 0

  return (
    <Container aria-busy={dataList?.loading}>
      <AnalyticsTopOrdersHeader>
        <p>{t('TOP_ORDERS', 'Top Orders')}</p>
        <ActionBlock>
          <IconButton icon={BsDownload} label={t('DOWNLOAD_CSV', 'Download CSV')} disabled={actionsDisabled} onClick={downloadCSV} />
        </ActionBlock>
      </AnalyticsTopOrdersHeader>
      {
        dataList?.loading
          ? (
          <SkeletonContainerWrapper>
            {
              [...Array(5).keys()].map(i => (
                <div key={i}>
                  <Skeleton block='var(--od-x-control-height)' />
                </div>
              ))
            }
            <GraphLoadingMessage />
          </SkeletonContainerWrapper>
            )
          : (
          <TopOrdersContainerWrapper>
            {
              dataList?.data.length > 0
                ? (
                <ProductCategoryContainer ref={downloadElementRef}>
                  {
                    dataList?.data.map((item, i) => (
                      <TopOrdersContent key={i}>
                        <p>{item?.name}</p>
                        <ValueWrapper>
                          <ValueContainer percent={item?.orders_percentage}>{item?.orders_count}</ValueContainer>
                          <PercentContainer percent={item?.orders_percentage}>{parseFloat(item?.orders_percentage)?.toFixed(2)}%</PercentContainer>
                        </ValueWrapper>
                      </TopOrdersContent>
                    ))
                  }
                </ProductCategoryContainer>
                  )
                : (
                <EmptyContent>{t('NO_DATA', 'No data')}</EmptyContent>
                  )
            }
          </TopOrdersContainerWrapper>
            )
      }

    </Container>
  )
}
