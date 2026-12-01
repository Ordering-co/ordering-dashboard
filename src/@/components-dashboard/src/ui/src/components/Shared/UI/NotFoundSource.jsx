import React from 'react'

import { Inbox } from '../Icon'
import { Button } from '../Product/Button'
import { EmptyState } from '../Product/Feedback'

export const NotFoundSource = ({ content, btnTitle, onClickButton, children }) => (
  <EmptyState
    id='not-found-source'
    className='od-not-found-source'
    data-slot='not-found-source'
    icon={Inbox}
    title={content}
    titleAs='h1'
    action={onClickButton
      ? <Button variant='primary' onClick={() => onClickButton()}>{btnTitle}</Button>
      : children}
  />
)
