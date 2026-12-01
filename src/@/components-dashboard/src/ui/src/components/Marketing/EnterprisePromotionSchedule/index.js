import React from 'react'
import { useLanguage } from '../../../../../index'
import { getScheduleLabels } from '../../../utils/scheduleLabels'
import { Button, ScheduleEditor } from '../../Shared/Product'
import '../EnterprisePromotionEditCondition/condition-editor.css'

// redesign (promotions-enterprise): the schedule limit of a promotion on the Product ScheduleEditor. It is the same
// controller (K/Schedule) as the legacy Schedule: the same `scheduleList` in and the same `{ schedule }` staged out. The dialog that
// Conditions opens for it brings the title.
export const EnterprisePromotionSchedule = (props) => {
  const {
    promotionState,
    handleChangeItem,
    onClickDone
  } = props

  const [, t] = useLanguage()

  return (
    <div className='odc-pcond'>
      <ScheduleEditor
        scheduleList={
          promotionState.promotion?.schedule
        }
        handleChangeScheduleState={val => handleChangeItem({ schedule: val })}
        labels={getScheduleLabels(t)}
      />
      <div className='odc-pcond-actions'>
        <Button variant='primary' onClick={() => onClickDone()}>
          {t('DONE', 'Done')}
        </Button>
      </div>
    </div>
  )
}
