import React from 'react'
import { LoaderCircle as CgSpinnerTwoAlt } from '../../Shared/Icon'
import { useLanguage } from '../../../../../index'
import { LoadingMessage } from './styles'

export const GraphLoadingMessage = () => {
  const [, t] = useLanguage()

  return (
    <LoadingMessage>
      <CgSpinnerTwoAlt />
      {t('WAIT_WHILE_LOADING_ALL_INFORMATION', 'please wait while we load all the information')}
    </LoadingMessage>
  )
}
