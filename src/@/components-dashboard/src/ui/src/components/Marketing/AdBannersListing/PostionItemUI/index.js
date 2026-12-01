import React from 'react'
import { Skeleton } from '../../../Shared/Product'
import {
  ItemContainer,
  TitleContainer,
  IconWrapper,
  ItemContent,
  Title,
  Description
} from './styles'

export const PostionItemUI = (props) => {
  const {
    isSkeleton,
    active,
    icon,
    title,
    description
  } = props

  return (
    <ItemContainer
      as='button'
      type='button'
      aria-busy={isSkeleton || undefined}
      active={!isSkeleton && active}
      aria-pressed={!isSkeleton && active}
      onClick={() => props.onClick()}
    >
      <IconWrapper>
        {
          isSkeleton
            ? <Skeleton shape='box' size='var(--od-space-6)' block='var(--od-space-6)' />
            : icon
        }
      </IconWrapper>
      <ItemContent>
        {
          isSkeleton
            ? <Skeleton size='80%' block='var(--od-space-5)' className='odc-banner-position-skeleton-title' />
            : (
              <TitleContainer>
                <Title>{title}</Title>
              </TitleContainer>
              )
        }
        {
          isSkeleton
            ? (<><Skeleton block='var(--od-type-control-line)' /><Skeleton block='var(--od-type-control-line)' /></>)
            : (
              <Description>{description}</Description>
              )
        }
      </ItemContent>
    </ItemContainer>
  )
}
