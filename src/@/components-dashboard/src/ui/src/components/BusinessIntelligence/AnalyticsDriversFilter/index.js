import React from 'react'
import { Button, Skeleton } from '../../Shared/Product'
import { Square as RiCheckboxBlankLine, SquareCheck as RiCheckboxFill, SquareMinus } from '../../Shared/Icon'
import { useLanguage, AnalyticsDriversFilter as AnalyticsDriversFilterController } from '../../../../../index'
import {
  AnalyticsDriversFilterContainer,
  FilterBtnWrapper,
  TreeViewItemContainer,
  TreeViewParentItem,
  TreeViewParentLabel,
  TreeViewChildrenItem,
  TreeViewChildrenLabel,
  TreeViewChildrenContainer,
  SelectBtnWrapper
} from './styles'

const AnalyticsDriversFilterUI = (props) => {
  const {
    usersList,
    handleClickFilterButton,
    groupList,
    handleChangeCollapse,
    userIds,
    handleChangeUserId,
    isParentCheck,
    parentClick,
    isAllCheck,
    changeAllCheckStatus
  } = props

  const [, t] = useLanguage()

  const isCheckEnableSate = (id) => {
    const found = userIds?.find(userId => userId === id)
    let valid = false
    if (found) {
      valid = true
    }
    return valid
  }

  return (
    <AnalyticsDriversFilterContainer aria-busy={usersList.loading}>
      {usersList.loading
        ? (
        <>
          <SelectBtnWrapper>
            {
              [...Array(2).keys()].map(i => (
                <Skeleton size='var(--od-x-sk-total)' key={i} block='var(--od-x-control-height)' />
              ))
            }
          </SelectBtnWrapper>
          {
            [...Array(10).keys()].map(i => (
              <TreeViewParentItem key={i}>
                <Skeleton shape='box' size='var(--od-x-checkbox-box)' block='var(--od-type-control-line)' />
                <TreeViewParentLabel>
                  <Skeleton size='calc(var(--od-space-10) * 3)' block='var(--od-space-6)' />
                </TreeViewParentLabel>
              </TreeViewParentItem>
            ))
          }
        </>
          )
        : (
        <div>
          <SelectBtnWrapper>
            <Button
              variant={(isAllCheck === 'all') ? 'primary' : 'secondary'}
              onClick={() => changeAllCheckStatus('all')}
            >
              {t('SELECT_ALL', 'Select All')}
            </Button>
            <Button
              variant={(isAllCheck === 'none') ? 'primary' : 'secondary'}
              onClick={() => changeAllCheckStatus('none')}
            >
              {t('SELECT_NONE', 'Select None')}
            </Button>
          </SelectBtnWrapper>

          {
            groupList?.map((group, i) => (
              <TreeViewItemContainer key={i}>
                <TreeViewParentItem>
                  <div onClick={(() => parentClick(group.id))}>
                    {(isParentCheck(group.id) === 'all')
                      ? (
                      <RiCheckboxFill className='fill' />
                        )
                      : ((isParentCheck(group.id) === 'some')
                          ? <SquareMinus className='fill' />
                          : <RiCheckboxBlankLine />
                        )}
                  </div>
                  <TreeViewParentLabel onClick={() => handleChangeCollapse(group.id)}>{group.name}</TreeViewParentLabel>
                </TreeViewParentItem>
                {
                  group.isCollapse && (
                    <TreeViewChildrenContainer>
                      {
                        group?.children.map((user, i) => (
                          <TreeViewChildrenItem key={i}>
                            <div onClick={() => handleChangeUserId(user.id)}>
                              {isCheckEnableSate(user.id)
                                ? (
                                <RiCheckboxFill className='fill' />
                                  )
                                : (
                                <RiCheckboxBlankLine />
                                  )}
                            </div>
                            <TreeViewChildrenLabel>{user.name}</TreeViewChildrenLabel>
                          </TreeViewChildrenItem>
                        ))
                      }
                    </TreeViewChildrenContainer>
                  )
                }
              </TreeViewItemContainer>
            ))
          }
        </div>
          )}
      <FilterBtnWrapper>
        <Button
          variant='primary'
          disabled={usersList.loading}
          onClick={handleClickFilterButton}
        >
          {t('FILTER', 'Filter')}
        </Button>
      </FilterBtnWrapper>
    </AnalyticsDriversFilterContainer>
  )
}

export const AnalyticsDriversFilter = (props) => {
  const analyticsDriversFilterProps = {
    ...props,
    propsToFetch: ['id', 'name', 'driver_groups'],
    UIComponent: AnalyticsDriversFilterUI
  }
  return <AnalyticsDriversFilterController {...analyticsDriversFilterProps} />
}
