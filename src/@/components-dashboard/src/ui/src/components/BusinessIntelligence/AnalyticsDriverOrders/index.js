import React, { useEffect, useRef, useState } from 'react'
import { Dialog, Skeleton, IconButton } from '../../Shared/Product'
import { Maximize2 as BsArrowsAngleExpand, Download as BsDownload } from '../../Shared/Icon'
import 'chartjs-adapter-moment'
import { lighten } from 'polished'
import { Line } from 'react-chartjs-2'
import { useLanguage, useUtils } from '../../../../../index'
import {
  Container,
  ChartContentWrapper,
  ChartHeaderContainer,
  ActionBlock,
  ChartFooterContainer,
  EmptyContent
} from './styles'
import { GraphLoadingMessage } from '../GraphLoadingMessage'

export const AnalyticsDriverOrders = (props) => {
  const {
    isOrders,
    chartDataList,
    countryCode
  } = props

  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const chartRef = useRef(null)
  const [isShowPreview, setIsShowPreview] = useState(false)
  const [dataOptions, setDataOptions] = useState(null)

  const generateData = () => {
    if (!isOrders) {
      const values = chartDataList.data.dataset.dataset.map((item, index) => {
        const list = []
        if (item?.data?.length > 0) {
          for (const value of item?.data) {
            list.push(value.y)
          }
        }
        return {
          label: item.label,
          data: [...list],
          fill: false,
          backgroundColor: 'rgba(75,192,192,0.2)',
          borderColor: lighten(index / 10, '#2C7BE5'),
          tension: 0.4,
          borderWidth: 3
        }
      })
      return values
    } else {
      const list = []
      if (chartDataList.data.dataset.dataset?.data?.length > 0) {
        for (const value of chartDataList.data.dataset.dataset?.data) {
          list.push(value.y)
        }
      }
      return [{
        label: chartDataList.data.dataset?.dataset?.label,
        data: [...list],
        fill: false,
        backgroundColor: 'rgba(75,192,192,0.2)',
        borderColor: '#2C7BE5',
        tension: 0.4,
        borderWidth: 3
      }]
    }
  }

  const generateLabel = () => {
    const values = []
    const chartData = isOrders ? chartDataList?.data?.dataset?.dataset?.data : chartDataList?.data?.dataset?.dataset?.[0]?.data
    chartData && chartData.forEach(data => {
      values.push(data.x)
    })
    return values
  }

  const options = {
    scales: {
      y: {
        beginAtZero: true,
        grid: {
          drawBorder: false
        },
        ticks: {
          font: {
            size: 12,
            color: '#CED4DA'
          }
        }
      }
    },
    plugins: {
      legend: {
        display: false
      }
    },
    pointRadius: 0
  }

  const TotalOrders = () => {
    let orders = 0
    if (!chartDataList?.data?.dataset?.dataset?.data || chartDataList?.data?.dataset?.dataset?.data.length === 0) return orders
    for (const data of chartDataList?.data?.dataset?.dataset?.data) {
      orders += data.y
    }
    return orders
  }

  const TotalSales = () => {
    let sales = 0
    if (!chartDataList?.data?.dataset?.dataset[0]?.data || chartDataList?.data?.dataset?.dataset[0]?.data.length === 0) return getFormattedValue(sales, countryCode)
    for (const data of chartDataList?.data?.dataset?.dataset[0]?.data) {
      sales += data.y
    }
    return getFormattedValue(sales, countryCode)
  }

  const getFormattedValue = (value, flag) => {
    const formattedValue = flag
      ? parsePrice(value.toFixed(2), { separator: '.' })
      : value.toFixed(2)
    return formattedValue
  }

  const downloadCSV = () => {
    let csv = `${t('TIME', 'Time')}, ${isOrders ? t('ORDERS', 'Orders') : t('SALES', 'Sales')}\n`
    const chartData = isOrders ? chartDataList?.data?.dataset?.dataset?.data : chartDataList?.data?.dataset?.dataset[0]?.data
    for (const row of chartData) {
      csv += `${row.x},`
      csv += `${row.y},`
      csv += '\n'
    }
    const downloadLink = document.createElement('a')
    const blob = new Blob(['\ufeff', csv])
    const url = URL.createObjectURL(blob)
    downloadLink.href = url
    const fileSuffix = new Date().getTime()
    const exportName = isOrders ? 'orders' : 'sales'
    downloadLink.download = `${exportName}_${fileSuffix}.csv`
    document.body.appendChild(downloadLink)
    downloadLink.click()
    document.body.removeChild(downloadLink)
  }

  const previewChart = () => {
    const chartData = isOrders ? chartDataList?.data?.dataset?.dataset?.data : chartDataList?.data?.dataset?.dataset[0]?.data
    if (chartData.length === 0) return
    setIsShowPreview(true)
  }

  useEffect(() => {
    const chartData = isOrders ? chartDataList?.data?.dataset?.dataset?.data : chartDataList?.data?.dataset?.dataset[0]?.data
    if (chartData && chartData?.length > 0) {
      const defaultData = {
        labels: generateLabel(),
        datasets: generateData()
      }
      setDataOptions(defaultData)
    }
  }, [chartDataList])

  const actionsDisabled = !(isOrders ? chartDataList?.data?.dataset?.dataset?.data : chartDataList?.data?.dataset?.dataset[0]?.data)?.length

  return (
    <>
      <Container aria-busy={chartDataList?.loading}>
        <ChartHeaderContainer>
          <p>{isOrders ? t('ORDERS', 'Orders') : t('SALES', 'Sales')}</p>
          <ActionBlock>
            <IconButton icon={BsArrowsAngleExpand} label={t('EXPAND', 'Expand')} disabled={actionsDisabled} onClick={previewChart} />
            <IconButton icon={BsDownload} label={t('DOWNLOAD_CSV', 'Download CSV')} disabled={actionsDisabled} onClick={downloadCSV} />
          </ActionBlock>
        </ChartHeaderContainer>
        <ChartContentWrapper>
          {
            chartDataList?.loading
              ? (
              <div>
                <Skeleton shape='box' block='var(--od-x-chart-height-compact)' />
                <GraphLoadingMessage />
              </div>
                )
              : (
                  ((isOrders ? chartDataList?.data?.dataset?.dataset?.data : chartDataList?.data?.dataset?.dataset[0]?.data)?.length > 0 && dataOptions) ? <Line data={dataOptions} options={options} ref={chartRef} /> : <EmptyContent>{t('NO_DATA', 'No data')}</EmptyContent>
                )
          }
        </ChartContentWrapper>
        <ChartFooterContainer>
          <h2>{chartDataList?.loading ? <Skeleton size='var(--od-x-control-height)' /> : (isOrders ? <TotalOrders /> : <TotalSales />)}</h2>
          {chartDataList?.loading
            ? (
            <Skeleton size='var(--od-x-sk-foot-jump)' />
              )
            : (
            <p>{isOrders ? t('ORDERS', 'Orders') : t('SALES', 'Sales')} {t('TOTALS', 'totals')}</p>
              )}
        </ChartFooterContainer>
      </Container>
      {isShowPreview && (
        <Dialog
          size='lg'
          closeLabel={t('CLOSE', 'Close')}
          title={isOrders ? t('ORDERS', 'Orders') : t('SALES', 'Sales')}
          open={isShowPreview}
          onOpenChange={setIsShowPreview}
        >
          <ChartContentWrapper>
            {dataOptions && <Line data={dataOptions} options={options} />}
          </ChartContentWrapper>
        </Dialog>
      )}
    </>
  )
}
