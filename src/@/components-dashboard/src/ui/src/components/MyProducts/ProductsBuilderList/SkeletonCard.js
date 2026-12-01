import React from 'react'
import { Skeleton } from '../../Shared/Product'

import { Container, Card, List, SectionTitle } from './styles'

const SkeletonItem = () => {
  return (
    <section aria-busy={true}>
      <SectionTitle>
        <Skeleton block='var(--od-x-control-height)' size='calc(var(--od-space-10) * 7 + var(--od-space-5))' />
      </SectionTitle>
      <SectionTitle>
        <Skeleton block='var(--od-space-5)' size='calc(var(--od-space-10) * 2 + var(--od-space-5))' />
      </SectionTitle>
      <List>
        {Array(4)
          .fill()
          .map((_, index) => (
            <Card key={index}>
              <Skeleton shape='box' block='calc(var(--od-space-10) * 4 + var(--od-space-5))' />
            </Card>
          ))}
      </List>
    </section>
  )
}

export const SkeletonCard = () => {
  return (
    <Container>
      <SkeletonItem />
      <SkeletonItem />
    </Container>
  )
}
