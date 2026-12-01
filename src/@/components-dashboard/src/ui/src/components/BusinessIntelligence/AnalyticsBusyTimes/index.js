import React, { useRef, useState } from 'react'
import { Dialog, Skeleton, IconButton } from '../../Shared/Product'
import { Download as BsDownload, Maximize2 as BsArrowsAngleExpand } from '../../Shared/Icon'
import { useLanguage, useUtils } from '../../../../../index'
import { Bar } from 'react-chartjs-2'
import moment from 'moment'
import {
  Container,
  ChartHeaderContainer,
  ActionBlock,
  BarChartWrapper,
  EmptyContent
} from './styles'
import { GraphLoadingMessage } from '../GraphLoadingMessage'

export const AnalyticsBusyTimes = (props) => {
  const {
    filterList,
    busyTimesList
  } = props

  const [, t] = useLanguage()
  const [{ parseNumber }] = useUtils()
  const chartRef = useRef(null)
  const [isShowPreview, setIsShowPreview] = useState(false)

  const generateLabels = () => {
    const labels = []
    if (busyTimesList?.data?.busy) {
      for (const label of busyTimesList?.data?.busy?.sort((a, b) => new Date(a.at) - new Date(b.at))) {
        const timeConvert = getTimeFormat(label.at, filterList?.lapse)
        labels.push(timeConvert)
      }
    }

    return labels
  }

  const getTimeFormat = (date, lapse) => {
    let newDate
    switch (lapse) {
      case 'today':
      case 'yesterday':
        newDate = moment(date).format('HH:00')
        break
      case 'last_7_days':
      case 'last_30_days':
        newDate = moment(date).format('MMM DD')
        break
      default: {
        const _lapse = lapse.split(',')
        const from = moment(_lapse[0] + ' 00:00:00')
        const to = moment(_lapse[1] + ' 24:00:00')
        const duration = moment.duration(from.diff(to))
        const hours = Math.abs(duration.asHours())
        const days = Math.abs(duration.asDays())
        const months = Math.abs(duration.asMonths())
        if (hours <= 24) {
          newDate = moment(date).format('HH:MM:SS')
        } else if (days <= 30) {
          newDate = moment(date).format('MMM DD')
        } else if (months <= 12) {
          newDate = moment(date).format('YYYY-MM')
        } else {
          newDate = moment(date).format('YYYY-MM')
        }
        break
      }
    }
    return newDate
  }

  const generateBusyData = () => {
    const datasets = []
    if (busyTimesList?.data?.busy) {
      for (const data of busyTimesList?.data?.busy?.sort((a, b) => new Date(a.at) - new Date(b.at))) {
        const _time = parseNumber((data.time / 3600), { separator: '.' })
        datasets.push(_time)
      }
    }

    return datasets
  }

  const generateNotBusyData = () => {
    const datasets = []
    if (busyTimesList?.data?.not_busy?.sort((a, b) => new Date(a.at) - new Date(b.at))) {
      for (const data of busyTimesList?.data?.not_busy) {
        const _time = parseNumber((data.time / 3600), { separator: '.' })
        datasets.push(_time)
      }
    }

    return datasets
  }

  const downloadCSV = () => {
    let csv = `${t('TIME', 'Time')}, ${t('BUSY', 'Busy')}(h), ${t('NOT_BUSY', 'Not busy')}(h)\n`
    for (const row of busyTimesList?.data?.busy) {
      csv += `${row.at},`
      csv += `${parseNumber((row.time / 3600), { separator: '.' })},`
      const notBusy = busyTimesList?.data?.not_busy.find(item => item.at === row.at)
      csv += notBusy ? `${parseNumber((notBusy.time / 3600), { separator: '.' })},` : 0
      csv += '\n'
    }
    const downloadLink = document.createElement('a')
    const blob = new Blob(['\ufeff', csv])
    const url = URL.createObjectURL(blob)
    downloadLink.href = url
    const fileSuffix = new Date().getTime()
    downloadLink.download = `busy_times_${fileSuffix}.csv`
    document.body.appendChild(downloadLink)
    downloadLink.click()
    document.body.removeChild(downloadLink)
  }

  const data = {
    labels: generateLabels(),
    datasets: [
      {
        label: t('NOT_BUSY', 'Not Busy'),
        data: generateNotBusyData(),
        fill: true,
        borderColor: '#A9E4FE',
        backgroundColor: '#A9E4FE',
        borderWidth: 2,
        borderRadius: { topRight: 7.6, topLeft: 7.6 },
        borderSkipped: true
      },
      {
        label: t('BUSY', 'Busy'),
        data: generateBusyData(),
        fill: true,
        borderColor: '#52C9FD',
        backgroundColor: '#52C9FD',
        borderWidth: 2,
        borderRadius: { topRight: 7.6, topLeft: 7.6 }
      }
    ]
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: {
        grid: {
          drawBorder: false,
          display: false
        },
        ticks: {
          font: {
            size: 12,
            color: '#B1BCCC'
          }
        }
      },
      y: {
        grid: {
          drawBorder: false
        },
        ticks: {
          font: {
            size: 12,
            color: '#B1BCCC'
          }
        }
      }
    },
    plugins: {
      legend: {
        position: 'bottom',
        borderRadius: 7.6
      }
    },
    pointRadius: 0
  }

  const previewChart = () => {
    if ((busyTimesList?.data?.busy?.length > 0 || busyTimesList?.data?.not_busy?.length > 0)) setIsShowPreview(true)
  }

  const actionsDisabled = !(busyTimesList?.data?.busy?.length > 0 || busyTimesList?.data?.not_busy?.length > 0)

  return (
    <>
      <Container aria-busy={busyTimesList?.loading}>
        <ChartHeaderContainer>
          <p>{t('BUSY_TIMES', 'Busy Times')}</p>
          <ActionBlock>
            <IconButton icon={BsArrowsAngleExpand} label={t('EXPAND', 'Expand')} disabled={actionsDisabled} onClick={previewChart} />
            <IconButton icon={BsDownload} label={t('DOWNLOAD_CSV', 'Download CSV')} disabled={actionsDisabled} onClick={downloadCSV} />
          </ActionBlock>
        </ChartHeaderContainer>
        {
          busyTimesList?.loading
            ? (
            <div>
              <Skeleton shape='box' block='var(--od-x-chart-height-compact)' />
              <GraphLoadingMessage />
            </div>
              )
            : (
                (busyTimesList?.data?.busy?.length > 0 || busyTimesList?.data?.not_busy?.length > 0)
                  ? (
              <BarChartWrapper>
                <Bar data={data} options={options} ref={chartRef} />
              </BarChartWrapper>
                    )
                  : (
              <EmptyContent>{t('NO_DATA', 'No data')}</EmptyContent>
                    )
              )
        }
      </Container>
      {isShowPreview && (
        <Dialog
          size='lg'
          closeLabel={t('CLOSE', 'Close')}
          title={t('BUSY_TIMES', 'Busy Times')}
          open={isShowPreview}
          onOpenChange={setIsShowPreview}
        >
          <BarChartWrapper>
            <Bar data={data} options={options} />
          </BarChartWrapper>
        </Dialog>
      )}
    </>
  )
}
