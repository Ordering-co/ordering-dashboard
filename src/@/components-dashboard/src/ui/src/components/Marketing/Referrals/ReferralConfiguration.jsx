import React, { useEffect, useRef, useState } from 'react'
import {
  allowedInvites, clampInviteGrant, clampSimulatorOrders, deliveryEventFor, nearestProgressStop, nextInviteAt, nextInviteGrant,
  progressionStops, SIMULATOR_ORDER_LIMIT, sortedTierSlots, stepProgressOrders
} from '../../../../../components/Referrals/activation'
import { Button, Field, IconButton, Select, Switch, Tooltip } from '../../Shared/Product'
import { focusFrameControl } from '../../Shared/Product/Field'
import { Clock, Info, Minus, Plus, Trash2, UserCheck, UserPlus } from '../../Shared/Icon'
import { useConfig, useUtils } from '../../../../../index'
import { changeGrant, ELIGIBILITY, fill, inlineHint, renderMarked, REWARD_TYPES, roleLabel, tickLeft, VALUE_KINDS, WALLETS } from './referralFormat'

const optionsOf = (pairs) => pairs.filter(([value]) => value !== '').map(([value, label]) => ({ value, label }))
const placeholderOf = (pairs) => pairs.find(([value]) => value === '')?.[1]

// A press cancels a Product tooltip that is not open yet. These notes open on that press.
export const InfoTip = ({ name, text }) => (
  <Tooltip closeOnClick={false} content={<span className='odc-ref-tip'>{renderMarked(text)}</span>}>
    <IconButton icon={Info} label={name} variant='ghost' size='sm' className='odc-ref-info' />
  </Tooltip>
)

const FieldHead = ({ text, info }) => (
  <div className='odc-ref-label'>
    <span>{text}</span>
    {info}
  </div>
)

// A text input in a Product field box, with an optional unit before or after the number.
const AffixInput = ({ label, error, prefix, suffix, className, ...input }) => (
  <Field aria-label={label} error={error || undefined} fieldClassName={className}>
    <div className='odc-field-box odc-ref-affix' onMouseDown={event => focusFrameControl(event.currentTarget, event)}>
      {prefix && <span className='odc-ref-affix-text' aria-hidden='true'>{prefix}</span>}
      <input className='odc-field-input odc-figure' aria-label={label} {...input} />
      {suffix && <span className='odc-ref-affix-text' aria-hidden='true'>{suffix}</span>}
    </div>
  </Field>
)

const GrantControl = ({ value, label, suffix, onChange }) => (
  <span className='odc-ref-grant'>
    <span aria-hidden='true'>+</span>
    <input
      className='odc-ref-grant-input odc-figure'
      style={{ '--odc-ref-chars': String(value ?? 1).length }}
      value={value ?? 1}
      inputMode='numeric'
      aria-label={label}
      onChange={(event) => changeGrant(event.target.value, onChange)}
      onBlur={() => onChange(clampInviteGrant(value))}
    />
    <span>{suffix}</span>
  </span>
)

const SentenceInput = ({ value, label, reward, onChange, onBlur }) => (
  <span className='odc-ref-sentence-field' data-reward={reward ? '' : undefined}>
    {reward && <span aria-hidden='true'>+</span>}
    <input
      className='odc-ref-sentence-input odc-figure'
      style={{ '--odc-ref-chars': String(value ?? '').length }}
      value={value ?? ''}
      inputMode='numeric'
      aria-label={label}
      onChange={onChange}
      onBlur={onBlur}
    />
  </span>
)

const grantCopy = (role, rewardType, t) => {
  if (role === 'inviter') {
    return rewardType === 'discount'
      ? t('REFERRAL_GRANT_INVITER_DISCOUNT', 'Unlocked when the invited friend\'s order is completed. The inviter can then activate and use this discount on their own future checkout.')
      : t('REFERRAL_GRANT_INVITER_OTHER', 'Granted automatically once the invited friend\'s order reaches a completed status.')
  }
  return rewardType === 'discount'
    ? t('REFERRAL_GRANT_INVITEE_DISCOUNT', 'Applied directly at checkout on the invited friend\'s first qualifying order.')
    : t('REFERRAL_GRANT_INVITEE_OTHER', 'Granted to the invited friend once their qualifying order is completed.')
}

const ParticipantCard = ({ role, title, program, errorCodes, onChangeParticipant, t }) => {
  const [{ configs }] = useConfig()
  const [{ parseNumber }] = useUtils()
  const currency = String(configs?.format_number_currency?.value || '').trim()
  const currencyOnLeft = String(configs?.currency_position?.value || 'left').toLowerCase() !== 'right'
  const amountPlaceholder = typeof parseNumber === 'function' ? parseNumber(0) : ''
  const participant = program?.participants?.[role] || {}
  const rewardType = participant.reward_type || ''
  const wallet = WALLETS.includes(rewardType)
  const percentage = !wallet && (participant.value_kind || 'amount') === 'percentage'
  const timed = rewardType === 'coupon' || rewardType === 'discount'
  const overPercentage = errorCodes.includes(`referral_program.${role}.percentage_above_100`)
  const invalid = (field) => errorCodes.includes(`referral_program.${role}.${field}`) || (field === 'value' && overPercentage)
  const fieldHint = (field) => {
    if (field === 'value' && overPercentage) return t('REFERRAL_ERROR_PERCENTAGE', 'Percentage cannot be above 100')
    return invalid(field) ? inlineHint(field, t) : undefined
  }
  const changeRewardType = (value) => {
    onChangeParticipant(role, 'reward_type', value)
    onChangeParticipant(role, 'delivery_event', deliveryEventFor(role, value))
    if (WALLETS.includes(value)) onChangeParticipant(role, 'value_kind', 'amount')
  }
  const changeValue = (raw) => {
    if (raw === '') {
      onChangeParticipant(role, 'value', '')
      return
    }
    if (percentage) {
      const next = Number(raw)
      if (!Number.isFinite(next)) return
      onChangeParticipant(role, 'value', String(Math.min(100, next)))
      return
    }
    onChangeParticipant(role, 'value', raw)
  }
  const rewardTypeField = (
    <div className='odc-ref-field' data-wide=''>
      <FieldHead
        text={t('REFERRAL_REWARD_TYPE', 'Reward type')}
        info={<InfoTip name={`${title} reward type`} text={t('REFERRAL_REWARD_TYPE_INFO_DISCOUNT_DELIVERY', '**Wallet/Cashback** adds funds to the wallet. **Coupon** creates a personal code. **Discount**: the invited friend\'s discount applies automatically on their first order; the inviter\'s discount waits in their account and they choose it in Offers and coupons at checkout.')} />}
      />
      <Field aria-label={`${title} reward type`} error={fieldHint('reward_type')}>
        <Select
          label={`${title} reward type`}
          aria-label={`${title} reward type`}
          options={optionsOf(REWARD_TYPES)}
          placeholder={placeholderOf(REWARD_TYPES)}
          value={rewardType}
          invalid={invalid('reward_type')}
          onValueChange={changeRewardType}
        />
      </Field>
    </div>
  )
  return (
    <section className='odc-ref-card' data-role={role} aria-label={title}>
      <header className='odc-ref-card-head'>
        <span className='odc-ref-role-icon' data-role={role}>
          {role === 'inviter' ? <UserCheck className='odc-icon' /> : <UserPlus className='odc-icon' />}
        </span>
        <h2 className='odc-ref-card-title'>{title}</h2>
        <span className='odc-ref-role-pill' data-role={role}>{roleLabel(role, t)}</span>
      </header>
      <p className='odc-ref-card-hint'>
        {role === 'inviter'
          ? t('REFERRAL_INVITER_HINT', 'The reward for the person who invites.')
          : t('REFERRAL_INVITEE_HINT', 'Who qualifies to be invited and the reward they receive.')}
      </p>
      {role === 'invitee' && (
        <div className='odc-ref-field' data-wide=''>
          <FieldHead
            text={t('REFERRAL_ELIGIBILITY', 'Eligibility')}
            info={<InfoTip name='Invitee eligibility' text={t('REFERRAL_ELIGIBILITY_INFO', '**New account** requires a brand-new sign-up. **No prior valid order** includes existing accounts with zero completed orders.')} />}
          />
          <Field aria-label='Invitee eligibility' error={fieldHint('eligibility')}>
            <Select
              label='Invitee eligibility'
              aria-label='Invitee eligibility'
              options={optionsOf(ELIGIBILITY)}
              placeholder={placeholderOf(ELIGIBILITY)}
              value={participant.eligibility || ''}
              invalid={invalid('eligibility')}
              onValueChange={(value) => onChangeParticipant(role, 'eligibility', value)}
            />
          </Field>
        </div>
      )}
      {role === 'inviter' && rewardTypeField}
      <hr className='odc-ref-divider' />
      <div className='odc-ref-grid'>
        {role === 'invitee' && rewardTypeField}
        <div className='odc-ref-field'>
          <FieldHead text={t('REFERRAL_VALUE_KIND', 'Value kind')} />
          <Field aria-label={`${title} value kind`} error={fieldHint('value_kind')} hint={wallet ? t('REFERRAL_WALLET_AMOUNT_NOTE', 'Wallet rewards always grant a fixed amount.') : undefined}>
            <Select
              label={`${title} value kind`}
              aria-label={`${title} value kind`}
              options={optionsOf(VALUE_KINDS.filter(([value]) => !wallet || value === 'amount'))}
              value={wallet ? 'amount' : (participant.value_kind || 'amount')}
              disabled={wallet}
              invalid={invalid('value_kind')}
              onValueChange={(value) => {
                onChangeParticipant(role, 'value_kind', value)
                if (value !== 'percentage') return
                const current = Number(participant.value)
                if (Number.isFinite(current) && current > 100) onChangeParticipant(role, 'value', '100')
              }}
            />
          </Field>
        </div>
        <div className='odc-ref-field'>
          <FieldHead text={t('REFERRAL_VALUE', 'Value')} />
          <AffixInput
            label={`${title} value`}
            error={fieldHint('value')}
            prefix={!percentage && currencyOnLeft ? currency : null}
            suffix={percentage ? '%' : (!currencyOnLeft ? currency : null)}
            value={participant.value ?? ''}
            placeholder={percentage ? '0' : amountPlaceholder}
            max={percentage ? 100 : undefined}
            inputMode='decimal'
            onChange={(event) => changeValue(event.target.value)}
          />
        </div>
        <div className='odc-ref-field' data-wide=''>
          <FieldHead
            text={t('REFERRAL_MINIMUM_PURCHASE', 'Minimum purchase')}
            info={<InfoTip name={`${title} minimum purchase`} text={t('REFERRAL_MINIMUM_PURCHASE_INFO', 'Optional. The order\'s product subtotal after discounts — without taxes, delivery or tip — must reach this amount for the reward to apply.')} />}
          />
          <AffixInput
            label={`${title} minimum purchase`}
            error={fieldHint('minimum_subtotal')}
            prefix={currencyOnLeft ? currency : null}
            suffix={!currencyOnLeft ? currency : null}
            value={participant.minimum_subtotal ?? ''}
            placeholder={amountPlaceholder}
            inputMode='decimal'
            onChange={(event) => onChangeParticipant(role, 'minimum_subtotal', event.target.value)}
          />
        </div>
        {timed && (
          <div className='odc-ref-field' data-wide=''>
            <FieldHead
              text={t('REFERRAL_EXPIRES_IN_DAYS', 'Expires in days')}
              info={<InfoTip name={`${title} expiry`} text={t('REFERRAL_EXPIRES_IN_DAYS_INFO', 'Validity in days from the moment the coupon or discount is created. Wallet rewards follow standard wallet rules.')} />}
            />
            <AffixInput
              label={`${title} expiry`}
              error={fieldHint('expires_in_days')}
              suffix={t('REFERRAL_DAYS_SUFFIX', 'days')}
              value={participant.expires_in_days ?? ''}
              placeholder={t('REFERRAL_DAYS_PLACEHOLDER', 'e.g. 30')}
              inputMode='numeric'
              onChange={(event) => onChangeParticipant(role, 'expires_in_days', event.target.value)}
            />
          </div>
        )}
      </div>
      {rewardType && (
        <div className='odc-ref-grant-note'>
          <span className='odc-ref-grant-note-label'>
            <Clock className='odc-icon' />
            {t('REFERRAL_WHEN_GRANTED', 'When is it granted?')}
          </span>
          <p>{grantCopy(role, rewardType, t)}</p>
        </div>
      )}
    </section>
  )
}

const DiscountRules = ({ program, errorCodes, onChangeProgram, t }) => {
  const inviterDiscount = program?.participants?.inviter?.reward_type === 'discount'
  const inviteeDiscount = program?.participants?.invitee?.reward_type === 'discount'
  if (!inviterDiscount && !inviteeDiscount) return null
  const scope = inviterDiscount && inviteeDiscount ? 'both' : inviterDiscount ? 'inviter' : 'invitee'
  const scopeLabel = scope === 'both'
    ? t('REFERRAL_DISCOUNT_SCOPE_BOTH', 'Active for: Both sides')
    : scope === 'inviter'
      ? t('REFERRAL_DISCOUNT_SCOPE_INVITER', 'Active for: Person inviting')
      : t('REFERRAL_DISCOUNT_SCOPE_INVITEE', 'Active for: Invited person')
  const couponInvalid = errorCodes.includes('referral_program.coupon_mode')
  const returnsInvalid = errorCodes.includes('referral_program.max_discount_returns')
  return (
    <section className='odc-ref-section' aria-label={t('REFERRAL_DISCOUNT_RULES', 'Referral Discount Rules')}>
      <header className='odc-ref-section-head'>
        <div>
          <h2 className='odc-ref-card-title'>{t('REFERRAL_DISCOUNT_RULES', 'Referral Discount Rules')}</h2>
          <p className='odc-ref-card-hint'>{t('REFERRAL_DISCOUNT_RULES_HINT', 'Shared checkout and cancellation rules that apply to any referral reward set as a \'Discount\'.')}</p>
        </div>
        <span className='odc-ref-scope' data-scope={scope}>
          {(scope === 'both' ? ['inviter', 'invitee'] : [scope]).map((role) => <span key={role} className='odc-ref-dot' data-role={role} aria-hidden='true' />)}
          {scopeLabel}
        </span>
      </header>
      <div className='odc-ref-grid'>
        <div className='odc-ref-field'>
          <FieldHead
            text={t('REFERRAL_COUPON_MODE', 'Combine with promo coupons')}
            info={<InfoTip name='Combine with promo coupons' text={t('REFERRAL_COUPON_MODE_INFO', 'Combinable lets customers use both a promo coupon and the referral discount. Exclusive applies only whichever gives the larger discount.')} />}
          />
          <Field aria-label='Combine with promo coupons' error={couponInvalid ? inlineHint('coupon_mode', t) : undefined}>
            <Select
              label='Combine with promo coupons'
              aria-label='Combine with promo coupons'
              options={[
                { value: 'combinable', label: t('REFERRAL_COMBINABLE', 'Combinable') },
                { value: 'exclusive', label: t('REFERRAL_EXCLUSIVE', 'Exclusive') }
              ]}
              value={program.coupon_mode || 'combinable'}
              invalid={couponInvalid}
              onValueChange={(value) => onChangeProgram('coupon_mode', value)}
            />
          </Field>
        </div>
        <div className='odc-ref-field'>
          <FieldHead
            text={t('REFERRAL_MAX_RETURNS', 'Max restores on cancellation')}
            info={<InfoTip name='Max restores on cancellation' text={t('REFERRAL_MAX_RETURNS_INFO', 'Maximum times this referral discount is restored to the customer if their order is canceled. Does not extend the original expiration date.')} />}
          />
          <AffixInput
            label='Max restores on cancellation'
            error={returnsInvalid ? inlineHint('max_discount_returns', t) : undefined}
            suffix={t('REFERRAL_RESTORES_SUFFIX', 'restores')}
            value={program.max_discount_returns ?? ''}
            inputMode='numeric'
            onChange={(event) => onChangeProgram('max_discount_returns', event.target.value)}
          />
        </div>
      </div>
    </section>
  )
}

const tierCaption = (slots, slotOrders, t) => {
  if (slotOrders === null) return ''
  const total = slots.reduce((sum, item) => (
    item.orders !== null && item.orders <= slotOrders ? sum + clampInviteGrant(item.tier.invites_granted) : sum
  ), 0)
  if (slotOrders === 0 && total === 1) return t('REFERRAL_TIER_IMMEDIATE', 'Unlocked immediately → 1 total invite')
  if (slotOrders === 0) return fill(t('REFERRAL_TIER_IMMEDIATE_MANY', 'Unlocked immediately → _total_ total invites'), { _total_: total })
  if (total === 1) return fill(t('REFERRAL_TIER_AT_ONE', 'At _orders_ orders → 1 total invite'), { _orders_: slotOrders })
  return fill(t('REFERRAL_TIER_AT_MANY', 'At _orders_ orders → _total_ total invites'), { _orders_: slotOrders, _total_: total })
}

const grantWord = (count, t) => count === 1 ? t('REFERRAL_GRANT_ONE', 'invite') : t('REFERRAL_GRANT_MANY', 'invites')

const InviteTiers = ({ program, tiers, onChangeProgram, onChangeTier, onChangeTierGrant, onAddTier, onRemoveTier, t }) => {
  const slots = sortedTierSlots(tiers)
  const extraEvery = program?.extra_invite_every_orders
  const rememberedEvery = useRef(5)
  const everyNumber = Number(extraEvery)
  if (Number.isInteger(everyNumber) && everyNumber > 0) rememberedEvery.current = everyNumber
  const extraOn = everyNumber > 0 || extraEvery === ''
  const scale = progressionStops(tiers, extraEvery)
  const slotOrders = slots.flatMap((slot) => (slot.orders === null ? [] : [slot.orders]))
  const lastSlotOrders = slotOrders.length ? Math.max(...slotOrders) : null
  const hasSlots = slotOrders.length > 0
  const triggerMilestones = extraOn && Number.isInteger(everyNumber) && everyNumber > 0
    ? [1, 2, 3].map((step) => (lastSlotOrders ?? 0) + everyNumber * step).join(', ')
    : ''
  const extraGrant = clampInviteGrant(program.extra_invites_granted)

  const [simulatedOrders, setSimulatedOrders] = useState(0)
  const [orderText, setOrderText] = useState('0')
  const previewTouched = useRef(false)
  const setOrders = (next) => {
    previewTouched.current = true
    const value = clampSimulatorOrders(next)
    setSimulatedOrders(value)
    setOrderText(String(value))
  }
  useEffect(() => {
    if (previewTouched.current || lastSlotOrders === null) return
    setSimulatedOrders(lastSlotOrders)
    setOrderText(String(lastSlotOrders))
  }, [lastSlotOrders])
  const orders = Math.max(0, simulatedOrders)
  const sliderValue = Math.min(orders, scale.max)
  const invites = allowedInvites(orders, tiers, extraEvery, program?.extra_invites_granted)
  const nextAt = nextInviteAt(orders, tiers, extraEvery)
  const nextGrant = nextInviteGrant(orders, tiers, extraEvery, program?.extra_invites_granted)
  const addSlot = <Button icon={Plus} onClick={onAddTier}>{t('REFERRAL_ADD_INVITE_TIER', 'Add invite slot')}</Button>

  return (
    <section className='odc-ref-section' aria-label={t('REFERRAL_TIERS', 'Invite tiers')}>
      <header className='odc-ref-section-head'>
        <div>
          <h2 className='odc-ref-card-title'>
            <span className='odc-ref-label'>
              <span>{t('REFERRAL_TIERS', 'Invite tiers')}</span>
              <InfoTip name='Invite tiers' text={t('REFERRAL_TIERS_INFO', 'Slots are cumulative—customers unlock more invites as they complete orders. Card order doesn\'t matter; thresholds are sorted automatically.')} />
            </span>
          </h2>
          <p className='odc-ref-card-hint'>{t('REFERRAL_TIERS_SUBTITLE', 'Prevent referral abuse by unlocking invites as customers complete more orders.')}</p>
        </div>
        {slots.length > 0 && addSlot}
      </header>
      <div className='odc-ref-tiers'>
        {slots.map(({ tier, index, orders: required }, slotIndex) => {
          const slot = slotIndex + 1
          const caption = tierCaption(slots, required, t)
          return (
            <div key={tier.id || `slot-${index}`} className='odc-ref-tier'>
              <div className='odc-ref-tier-head'>
                <span className='odc-ref-tier-badge'>{fill(t('REFERRAL_SLOT_TITLE', 'Slot #_number_'), { _number_: slot })}</span>
                <GrantControl
                  value={tier.invites_granted ?? 1}
                  label={`Slot ${slot} invites`}
                  suffix={grantWord(clampInviteGrant(tier.invites_granted), t)}
                  onChange={(value) => onChangeTierGrant(index, value)}
                />
                <IconButton icon={Trash2} label={t('REFERRAL_REMOVE_TIER', 'Remove')} variant='ghost' size='sm' className='odc-ref-tier-remove' onClick={() => onRemoveTier(index)} />
              </div>
              <FieldHead text={t('REFERRAL_COMPLETED_ORDERS', 'Completed orders required')} />
              <AffixInput
                label={`Slot ${slot} completed orders`}
                suffix={t('REFERRAL_ORDERS_SUFFIX', 'orders')}
                value={tier.completed_orders_required ?? ''}
                inputMode='numeric'
                onChange={(event) => onChangeTier(index, event.target.value)}
              />
              {caption && <p className='odc-ref-tier-caption'>{caption}</p>}
            </div>
          )
        })}
        {slots.length === 0 && <div className='odc-ref-tier-empty'>{addSlot}</div>}
      </div>

      <div className='odc-ref-extra'>
        <div className='odc-ref-extra-copy'>
          <div className='odc-ref-extra-title'>
            <Switch
              checked={extraOn}
              label={t('REFERRAL_EXTRA_TOGGLE', 'Recurring extra invites')}
              onCheckedChange={() => onChangeProgram('extra_invite_every_orders', extraOn ? 0 : rememberedEvery.current)}
            />
            <h3>{t('REFERRAL_EXTRA_TITLE', 'After reaching the highest slot')}</h3>
          </div>
          <p className='odc-ref-card-hint'>
            {fill(t('REFERRAL_EXTRA_CONTEXT', 'Keep rewarding customers automatically after Slot #_slot_ (_orders_ completed orders).'), { _slot_: slots.length, _orders_: lastSlotOrders ?? 0 })}
          </p>
        </div>
        {extraOn && (
          <div className='odc-ref-extra-rule'>
            <p className='odc-ref-sentence'>
              <span>{t('REFERRAL_EXTRA_GRANT_VERB', 'Grant')}</span>
              <SentenceInput
                reward
                value={program.extra_invites_granted ?? 1}
                label={t('REFERRAL_EXTRA_GRANT', 'Extra invites each step')}
                onChange={(event) => changeGrant(event.target.value, (value) => onChangeProgram('extra_invites_granted', value))}
                onBlur={() => onChangeProgram('extra_invites_granted', extraGrant)}
              />
              <span className='odc-ref-sentence-unit' data-reward=''>{grantWord(extraGrant, t)}</span>
              <span>{t('REFERRAL_EXTRA_EVERY', 'every')}</span>
              <SentenceInput
                value={extraEvery ?? ''}
                label={t('REFERRAL_EXTRA_ORDERS', 'Completed orders between extra invites')}
                onChange={(event) => {
                  const raw = event.target.value
                  if (raw === '' || /^\d+$/.test(raw)) onChangeProgram('extra_invite_every_orders', raw === '' ? '' : String(Math.min(1000, Number(raw))))
                }}
                onBlur={() => {
                  if (!Number.isInteger(everyNumber) || everyNumber < 1) onChangeProgram('extra_invite_every_orders', rememberedEvery.current)
                }}
              />
              <span className='odc-ref-sentence-unit'>{t('REFERRAL_ORDERS_SUFFIX', 'orders')}</span>
            </p>
            {triggerMilestones && (
              <p className='odc-ref-card-hint'>
                {fill(t('REFERRAL_EXTRA_TRIGGERS', 'Next (+_grant_) drops at _milestones_... orders'), { _grant_: extraGrant, _milestones_: triggerMilestones })}
              </p>
            )}
          </div>
        )}
      </div>

      <div className='odc-ref-preview'>
        <div className='odc-ref-preview-head'>
          <h3>{t('REFERRAL_SIMULATOR_TITLE', 'Customer Progression Simulator')}</h3>
          {hasSlots && (
            <span className='odc-ref-invite-badge'>
              {invites === 1
                ? t('REFERRAL_SIMULATOR_UNLOCKED_ONE', '1 total invite unlocked')
                : fill(t('REFERRAL_SIMULATOR_UNLOCKED_MANY', '_number_ total invites unlocked'), { _number_: invites })}
            </span>
          )}
        </div>
        {!hasSlots
          ? <p className='odc-ref-preview-warning'>{t('REFERRAL_PREVIEW_EMPTY', 'No invite slots configured. Customers currently have 0 invites.')}</p>
          : (
            <div className='odc-ref-simulator'>
              <span className='odc-ref-simulator-label'>{t('REFERRAL_SIMULATOR_LABEL', 'If a customer completes:')}</span>
              <span className='odc-ref-simulator-count'>
                <IconButton icon={Minus} label={t('REFERRAL_SIMULATOR_FEWER', 'Fewer orders')} size='sm' disabled={orders <= 0} onClick={() => setOrders(stepProgressOrders(orders, scale.stops, -1))} />
                <input
                  className='odc-ref-order-input odc-figure'
                  type='number'
                  min={0}
                  max={SIMULATOR_ORDER_LIMIT}
                  style={{ '--odc-ref-chars': String(orderText).length }}
                  value={orderText}
                  aria-label={t('REFERRAL_SIMULATOR_INPUT', 'Simulated orders')}
                  onChange={(event) => {
                    const raw = event.target.value
                    if (raw === '') {
                      setOrderText('')
                      return
                    }
                    if (/^\d+$/.test(raw)) setOrders(raw)
                  }}
                  onBlur={() => setOrderText(String(orders))}
                />
                <span>{t('REFERRAL_ORDERS_SUFFIX', 'orders')}</span>
                <IconButton icon={Plus} label={t('REFERRAL_SIMULATOR_MORE', 'More orders')} size='sm' disabled={orders >= SIMULATOR_ORDER_LIMIT} onClick={() => setOrders(stepProgressOrders(orders, scale.stops, 1))} />
              </span>
              <div className='odc-ref-slider'>
                <div className='odc-ref-track'>
                  <span className='odc-ref-rail' aria-hidden='true'>
                    <span className='odc-ref-rail-fill' style={{ '--odc-ref-at': tickLeft(sliderValue, scale.max) }} />
                    {scale.stops.map((stop) => (
                      <span key={stop} className='odc-ref-stop' data-on={orders >= stop ? '' : undefined} style={{ '--odc-ref-at': tickLeft(stop, scale.max) }} />
                    ))}
                    <span className='odc-ref-thumb' style={{ '--odc-ref-at': tickLeft(sliderValue, scale.max) }} />
                  </span>
                  <input
                    key={scale.stops.join('-')}
                    className='odc-ref-range'
                    type='range'
                    min={0}
                    max={scale.max}
                    step={1}
                    value={sliderValue}
                    onChange={(event) => setOrders(nearestProgressStop(event.target.value, scale.stops))}
                    aria-label={t('REFERRAL_SIMULATOR_LABEL', 'If a customer completes:')}
                  />
                </div>
                <div className='odc-ref-ticks'>
                  {scale.stops.map((stop) => {
                    const openEnded = scale.every > 0 && stop === scale.max
                    const label = openEnded ? `${stop}+ ∞` : String(stop)
                    return (
                      <button
                        key={stop}
                        type='button'
                        className='odc-ref-tick odc-figure'
                        data-on={orders === stop || (openEnded && orders > scale.max) ? '' : undefined}
                        style={{ '--odc-ref-at': tickLeft(stop, scale.max) }}
                        onClick={() => setOrders(stop)}
                        aria-label={label}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
            )}
        {hasSlots && (
          <p className='odc-ref-simulator-next'>
            {nextAt === null
              ? t('REFERRAL_SIMULATOR_MAX', 'Max invites reached')
              : nextGrant === 1
                ? fill(t('REFERRAL_SIMULATOR_NEXT', 'Next (+1) unlocks at _number_ orders'), { _number_: nextAt })
                : fill(t('REFERRAL_SIMULATOR_NEXT_MANY', 'Next (+_grant_) unlocks at _number_ orders'), { _grant_: nextGrant, _number_: nextAt })}
          </p>
        )}
      </div>
    </section>
  )
}

export const ReferralConfiguration = ({
  t, program, tiers, errorCodes, onChangeProgram, onChangeParticipant, onChangeTier, onChangeTierGrant, onAddTier, onRemoveTier
}) => (
  <div className='odc-ref-config'>
    <div className='odc-ref-cards'>
      <ParticipantCard role='inviter' title={t('REFERRAL_PERSON_INVITING', 'Person inviting')} program={program} errorCodes={errorCodes} onChangeParticipant={onChangeParticipant} t={t} />
      <ParticipantCard role='invitee' title={t('REFERRAL_INVITED_PERSON', 'Invited person')} program={program} errorCodes={errorCodes} onChangeParticipant={onChangeParticipant} t={t} />
    </div>
    <DiscountRules program={program} errorCodes={errorCodes} onChangeProgram={onChangeProgram} t={t} />
    <InviteTiers
      program={program}
      tiers={tiers}
      onChangeProgram={onChangeProgram}
      onChangeTier={onChangeTier}
      onChangeTierGrant={onChangeTierGrant}
      onAddTier={onAddTier}
      onRemoveTier={onRemoveTier}
      t={t}
    />
  </div>
)
