import React from 'react'
import { Skeleton } from '../../Shared/Product/Feedback'
import {
  SettingItemContainer,
  TitleContainer,
  IconWrapper,
  SettingItemContent,
  Title,
  SettingItemDescription
} from './styles'

export const SettingItemUI = (props) => {
  const {
    isSkeleton,
    active,
    disabledFeature,
    icon,
    title,
    description
  } = props

  return (
    <SettingItemContainer aria-busy={!!isSkeleton} active={!isSkeleton && active} disabledFeature={disabledFeature}>
      <IconWrapper>
        {
          isSkeleton
            ? <Skeleton size='var(--od-x-avatar)' block='var(--od-x-avatar)' shape='box' />
            : icon
        }
      </IconWrapper>
      <SettingItemContent>
        {
          isSkeleton
            ? <Skeleton size='80%' block='var(--od-space-4)' />
            : (
              <TitleContainer>
                <Title>{title}</Title>
              </TitleContainer>
              )
        }
        {
          isSkeleton
            ? (<><Skeleton block='var(--od-x-skeleton-line)' /><Skeleton block='var(--od-x-skeleton-line)' /></>)
            : (
              <SettingItemDescription>{description}</SettingItemDescription>
              )
        }
      </SettingItemContent>
    </SettingItemContainer>
  )
}
