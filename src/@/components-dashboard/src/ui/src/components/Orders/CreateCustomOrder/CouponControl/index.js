import React from 'react'
import { useLanguage, useOrder, CouponControl as CouponController } from '../../../../../../index'
import { AlertDialog, Button, ConfirmDialog, TextField } from '../../../Shared/Product'

import {
  CouponContainer
} from './styles'

const CouponControlUI = (props) => {
  const {
    couponDefault,
    couponInput,
    handleButtonApplyClick,
    handleRemoveCouponClick,
    onChangeInputCoupon,
    confirm,
    setConfirm
  } = props

  const [, t] = useLanguage()
  const [orderState] = useOrder()

  const onRemoveCoupon = () => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_COUPON', 'Are you sure that you want to delete the coupon?')
    })
  }

  const handleOnAccept = () => {
    if (!confirm.error) {
      handleRemoveCouponClick && handleRemoveCouponClick()
    }
    setConfirm({ ...confirm, open: false, error: false })
    onChangeInputCoupon('')
  }

  return (
    <CouponContainer>
      {couponDefault
        ? (
        <Button onClick={() => onRemoveCoupon()}>
          {t('REMOVE_COUPON', 'Remove Coupon')} {couponDefault}
        </Button>
          )
        : (
        <>
          <TextField
            value={couponInput ?? ''}
            aria-label={t('DISCOUNT_COUPON', 'Discount coupon')}
            placeholder={t('DISCOUNT_COUPON', 'Discount coupon')}
            onChange={(value) => onChangeInputCoupon(value)}
            autoComplete='off'
          />
          <Button
            variant='primary'
            disabled={!couponInput || orderState.loading}
            onClick={handleButtonApplyClick}
          >
            {t('APPLY', 'Apply')}
          </Button>
        </>
          )}
      {/* The legacy Confirm was both: with `confirm.error` it only told the message (one button), otherwise it asked. */}
      <AlertDialog
        title={t('COUPON', 'Coupon')}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        content={confirm?.content}
        open={!!confirm?.open && !!confirm?.error}
        onClose={handleOnAccept}
      />
      <ConfirmDialog
        open={!!confirm?.open && !confirm?.error}
        title={t('COUPON', 'Coupon')}
        confirmLabel={t('ACCEPT', 'Accept')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={handleOnAccept}
        onCancel={() => setConfirm({ ...confirm, open: false, error: false })}
      >
        {confirm?.content}
      </ConfirmDialog>
    </CouponContainer>
  )
}

export const CouponControl = (props) => {
  const couponProp = {
    ...props,
    UIComponent: CouponControlUI
  }
  return (
    <CouponController {...couponProp} />
  )
}
