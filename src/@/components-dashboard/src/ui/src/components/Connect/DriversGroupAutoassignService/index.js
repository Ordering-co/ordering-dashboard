import React, { useId } from 'react'
import { useLanguage, DriversGroupAutoassign as DriversGroupAutoassignController } from '../../../../../index'
import { Checkbox, TextField } from '../../Shared/Product'

import {
  AutoassignContainer,
  RowGroupContainer,
  FieldContainer,
  InputsGroup,
  CheckboxWrapper,
  CheckboxContainer
} from './styles'

const DriversGroupAutoassignUI = (props) => {
  const {
    autoAssign,
    autoRejectOrderGroup,
    curDriversGroup,
    changesState,
    onChangeSave,
    onChangeAutoRejectOrderGroup
  } = props

  const [, t] = useLanguage()
  // redesign bugs-d row 61: each checkbox is named by its own text, the time inputs by their unit inside a group named by the label
  const timeLabelId = useId()

  return (
    <AutoassignContainer>
      <RowGroupContainer>
        {(autoAssign !== 2 && (changesState?.autoassign_amount_drivers < 2 || (typeof changesState?.autoassign_amount_drivers === 'undefined' && curDriversGroup?.autoassign_amount_drivers < 2))) && (
          <CheckboxContainer>
            {(typeof changesState?.autoassign_autoaccept_by_driver === 'undefined' ? !curDriversGroup?.autoassign_autoaccept_by_driver : !changesState?.autoassign_autoaccept_by_driver) && (
              <CheckboxWrapper>
                <Checkbox
                  checked={!!(changesState?.autoassign_autoassign_driver ?? curDriversGroup?.autoassign_autoassign_driver)}
                  onCheckedChange={checked => onChangeSave({ autoassign_autoassign_driver: checked })}
                >
                  {t('ASSIGN_AUTOMATICALLY', 'Assign Automatically')}
                </Checkbox>
              </CheckboxWrapper>
            )}
          </CheckboxContainer>
        )}
      </RowGroupContainer>
      <CheckboxWrapper isPadding>
        <Checkbox
          checked={!!(changesState?.autoreject_after_expiration ?? curDriversGroup?.autoreject_after_expiration)}
          onCheckedChange={checked => onChangeSave({ autoreject_after_expiration: checked })}
        >
          {t('AUTOREJECT_AFTER_EXPIRATION', 'Autoreject after expiration')}
        </Checkbox>
      </CheckboxWrapper>
      {(((typeof changesState?.autoassign_autoaccept_by_driver === 'undefined' ? !curDriversGroup?.autoassign_autoaccept_by_driver : !changesState?.autoassign_autoaccept_by_driver) &&
        (typeof changesState?.autoassign_autoassign_driver === 'undefined' ? !curDriversGroup?.autoassign_autoassign_driver : !changesState?.autoassign_autoassign_driver)) ||
        (changesState?.type === 1 || (typeof changesState?.type === 'undefined' && curDriversGroup?.type === 1))) && (
          <FieldContainer>
            <label id={timeLabelId}>{t('AUTO_REJECT_ORDER_GROUP_NOT_ASSIGN', 'Auto reject Order if not assign in')}</label>
            <InputsGroup role='group' aria-labelledby={timeLabelId}>
              <TextField
                aria-label={t('HOURS', 'Hours')}
                value={autoRejectOrderGroup?.hour ?? ''}
                onChange={value => onChangeAutoRejectOrderGroup(value, 'hour')}
                maxLength={1}
              />
              <strong>&#8282;</strong>
              <TextField
                aria-label={t('MINUTES', 'Minutes')}
                value={autoRejectOrderGroup?.minute ?? ''}
                onChange={value => onChangeAutoRejectOrderGroup(value, 'minute')}
                maxLength={2}
              />
              <strong>&#8282;</strong>
              <TextField
                aria-label={t('SECONDS', 'Seconds')}
                value={autoRejectOrderGroup?.second ?? ''}
                onChange={value => onChangeAutoRejectOrderGroup(value, 'second')}
                maxLength={2}
              />
            </InputsGroup>
          </FieldContainer>
      )}
    </AutoassignContainer>
  )
}

export const DriversGroupAutoassignService = (props) => {
  const driversGroupAutoassignProps = {
    ...props,
    UIComponent: DriversGroupAutoassignUI,
    lazyload: true
  }
  return <DriversGroupAutoassignController {...driversGroupAutoassignProps} />
}
