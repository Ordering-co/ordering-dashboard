import React from 'react'
import { Button, Skeleton } from '../../Shared/Product'
import { useLanguage } from '../../../../../index'
import { DragScroll } from '../../Shared'
import {
  Container,
  SkeletonWrapper
} from './styles'

export const OccupationsFilter = (props) => {
  const {
    occupationsState,
    selectedOccupation,
    handleSelectOccupation
  } = props

  const [, t] = useLanguage()

  return (
    <Container>
      <DragScroll>
        {occupationsState.loading
          ? (
              [...Array(3).keys()].map(i =>
            <SkeletonWrapper key={i}>
              <Skeleton />
            </SkeletonWrapper>
              )
            )
          : (
              occupationsState.occupations.length > 0 && (
            <>
              <Button
                variant={selectedOccupation ? 'secondary' : 'primary'}
                onClick={() => handleSelectOccupation(null)}
              >
                {t('ALL', 'All')}
              </Button>
              {occupationsState.occupations.map(occupation => (
                <Button
                  key={occupation.id}
                  variant={selectedOccupation === occupation.id ? 'primary' : 'secondary'}
                  onClick={() => handleSelectOccupation(occupation.id)}
                >
                  {occupation.name}
                </Button>
              ))}
            </>
              )
            )}
      </DragScroll>
    </Container>
  )
}
