import React, { useRef } from 'react'
import { Skeleton, IconButton } from '../../Shared/Product'
import { Download as BsDownload, Star } from '../../Shared/Icon'
import { useLanguage } from '../../../../../index'
import {
  Container,
  CustomerSatisfactionHeader,
  ActionBlock,
  CustomerSatisfactionWrapper,
  SkeletonContainerWrapper,
  ScoreDiv,
  StarContent,
  EmptyContent,
  CustomerSatisfactionContent
} from './styles'
import { GraphLoadingMessage } from '../GraphLoadingMessage'

const Score = ({ star, text }) => (
  <ScoreDiv>
    <p>{text}</p>
    <StarContent>
      {
        [...Array(5).keys()].map(i => (
          star > i ? <Star key={i} fill='currentColor' /> : <Star key={i} />
        ))
      }
    </StarContent>
  </ScoreDiv>
)

export const AnalyticsCustomerSatisfaction = (props) => {
  const {
    dataList
  } = props

  const [, t] = useLanguage()
  const downloadElementRef = useRef(null)

  const downloadImage = () => {
    let csv = `${t('TYPE', 'Type')}, ${t('RATE', 'Rate')}\n`
    for (const row in dataList?.data) {
      csv += row + ','
      csv += `${dataList?.data[row]},`
      csv += '\n'
    }

    const link = document.createElement('a')
    const fileSuffix = new Date().getTime()
    link.download = `customer_satification_${fileSuffix}.csv`

    const blob = new Blob(['\ufeff', csv], { type: 'text/csv' })
    const reader = new FileReader()
    reader.readAsDataURL(blob)
    reader.onload = () => {
      link.href = reader.result
      link.click()
    }
  }

  const actionsDisabled = !dataList?.data?.general && !dataList?.data?.quality && !dataList?.data?.delivery && !dataList?.data?.service && !dataList?.data?.package

  return (
    <Container aria-busy={dataList?.loading}>
      <CustomerSatisfactionHeader>
        <p>{t('CUSTOMER_SATISFACTION', 'Customer satisfaction')}</p>
        <ActionBlock>
          <IconButton icon={BsDownload} label={t('DOWNLOAD', 'Download')} disabled={actionsDisabled} onClick={downloadImage} />
        </ActionBlock>
      </CustomerSatisfactionHeader>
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
          <CustomerSatisfactionWrapper>
            {(!dataList?.data?.general &&
              !dataList?.data?.quality &&
              !dataList?.data?.delivery &&
              !dataList?.data?.service &&
              !dataList?.data?.package
            )
              ? (<EmptyContent>{t('NO_DATA', 'No data')}</EmptyContent>
                )
              : (
                <CustomerSatisfactionContent ref={downloadElementRef}>
                  {dataList?.data?.general && <Score star={dataList?.data?.general} text={t('GENERAL', 'General')} />}
                  {dataList?.data?.quality && <Score star={dataList?.data?.quality} text={t('QUALITY', 'Quality')} />}
                  {dataList?.data?.delivery && <Score star={dataList?.data?.delivery} text={t('DELIVERY', 'Delivery')} />}
                  {dataList?.data?.service && <Score star={dataList?.data?.service} text={t('SERVICE', 'Service')} />}
                  {dataList?.data?.package && <Score star={dataList?.data?.package} text={t('PACKAGE', 'Package')} />}
                </CustomerSatisfactionContent>
                )}
          </CustomerSatisfactionWrapper>
            )
      }
    </Container>
  )
}
