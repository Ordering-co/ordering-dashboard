import React, { useState } from 'react'
import { useLanguage } from '../../../../../index'
import { explainDistanceSurcharge, hasDecreasingFee } from '../../../../../utils/distancePricing'
import { Button, IconButton, InlineNotice, NumberField, RadioGroup, SegmentedControl, SelectField, TextField } from '../../Shared/Product'
import { Plus, Trash2, TriangleAlert } from '../../Shared/Icon'
import { DECIMALS, DEFAULT_SIMULATION_KM, MAX_TIERS, formatAmount, formatKm, tierStart, toNumber } from './zoneForm'
import './zone-sections.css'

// The distance part of the price of a zone: how the fee grows with the distance (a fixed fee, a base + a price per km, or tiers), the
// way the km are counted, and a simulator that shows what a distance would cost. It edits one `distance_pricing` object; the form
// decides where it is written (the zone, or the link of a store to a shared zone) and which modes it offers.
//
// `errors` is `{ [path]: message }` with the paths of validateDistancePricing (`included_km`, `rounding`, `tiers`, `tiers.1.up_to_km`…).

const withValues = (template, values) => Object.entries(values)
  .reduce((text, [key, value]) => text.replace(`_${key}_`, () => value), template)

const tierPath = (index, field) => `tiers.${index}.${field}`

/** «At 7.9 km: 3.32 + 3 × 0.46 = 4.70», plus «+ 5% of subtotal» when the zone charges a percentage. */
const simulatorText = ({ pricing, base, percentage, percentageOf, km, t }) => {
  const distance = toNumber(km)
  if (distance == null || base == null) return null
  const { surcharge, parts } = explainDistanceSurcharge(pricing, distance)
  const percent = Number(percentage) > 0
    ? ` ${withValues(percentageOf === 'total'
      ? t('ZONE_PRICE_SIM_PERCENT_TOTAL', '+ _percentage_% of total')
      : t('ZONE_PRICE_SIM_PERCENT_SUBTOTAL', '+ _percentage_% of subtotal'), { percentage: formatKm(percentage) })}`
    : ''
  if (parts.length === 0) {
    return withValues(t('ZONE_PRICE_SIM_NO_SURCHARGE', 'At _km_ km: _amount_ (no distance surcharge)'), { km: formatKm(distance), amount: formatAmount(base) }) + percent
  }
  const formula = [
    formatAmount(base),
    ...parts.map(part => (part.type === 'fixed'
      ? formatAmount(part.amount)
      : `${formatKm(part.km)} × ${formatAmount(part.amount)}`))
  ].join(' + ')
  return withValues(t('ZONE_PRICE_SIM_RESULT', 'At _km_ km: _formula_ = _total_'), {
    km: formatKm(distance),
    formula,
    total: formatAmount(Number(base) + surcharge)
  }) + percent
}

export const DistanceSimulator = ({ pricing, base, percentage, percentageOf }) => {
  const [, t] = useLanguage()
  const [km, setKm] = useState(DEFAULT_SIMULATION_KM)
  const result = simulatorText({ pricing, base, percentage, percentageOf, km, t })
  return (
    <div className='odc-bdzi-sim'>
      <NumberField
        label={`${t('ZONE_PRICE_SIM_LABEL', 'Try a distance')} (${t('KM', 'km')})`}
        min={0}
        format={DECIMALS}
        value={km}
        onChange={setKm}
        fieldClassName='odc-bdzi-sim-field'
      />
      <InlineNotice tone='info' live={false} className='odc-bdzi-sim-result'>
        {result ?? t('ZONE_PRICE_SIM_EMPTY', 'Enter a distance to see the price.')}
      </InlineNotice>
      <p className='odc-bdzi-note'>{t('ZONE_PRICE_SIM_NOTE', 'Distance is measured in a straight line from the store.')}</p>
    </div>
  )
}

/**
 * @param {object} props
 * @param {object|null} props.pricing the `distance_pricing` being edited
 * @param {'fixed'|'per_km'|'tiers'} props.mode
 * @param {string[]} props.modes the modes the segmented control offers
 * @param {(mode: string) => void} props.onModeChange
 * @param {(pricing: object) => void} props.onPricingChange gets the whole next pricing
 * @param {object} props.errors messages by path
 * @param {React.ReactNode} props.baseField the base price field, drawn first (the zone's or the store's own)
 * @param {number|null} props.base the base price, for the simulator
 * @param {number|string|null} props.percentage the price percentage, for the simulator
 * @param {string|null} props.percentageOf `subtotal` or `total`
 * @param {string} [props.modeLabel] the name of the segmented control; without it the control is not drawn
 */
export const DistancePricingEditor = ({
  pricing,
  mode,
  modes,
  onModeChange,
  onPricingChange,
  errors = {},
  baseField,
  base,
  percentage,
  percentageOf,
  modeLabel
}) => {
  const [, t] = useLanguage()
  const tiers = Array.isArray(pricing?.tiers) ? pricing.tiers : []
  const modeNames = {
    fixed: t('ZONE_PRICE_MODE_FIXED', 'Fixed'),
    per_km: t('ZONE_PRICE_MODE_PER_KM', 'Base + per km'),
    tiers: t('ZONE_PRICE_MODE_TIERS', 'By tiers')
  }
  const patch = (changes) => onPricingChange({ ...pricing, ...changes })
  const setTier = (index, changes) => patch({ tiers: tiers.map((tier, at) => (at === index ? { ...tier, ...changes } : tier)) })
  const openTier = tiers[tiers.length - 1]
  const decreasing = mode === 'tiers' && hasDecreasingFee(pricing)

  const includedField = (
    <NumberField
      label={`${t('ZONE_PRICE_INCLUDED', 'Includes up to')} (${t('KM', 'km')})`}
      name='included_km'
      min={0}
      format={DECIMALS}
      error={errors.included_km}
      data-zone-field='pricing:included_km'
      value={toNumber(pricing?.included_km)}
      onChange={next => patch({ included_km: next })}
    />
  )

  const roundingField = (
    <div className='odc-bdzi-rounding'>
      <RadioGroup
        label={t('ZONE_PRICE_ROUNDING', 'How extra km are charged')}
        orientation='horizontal'
        value={pricing?.rounding ?? ''}
        onValueChange={next => patch({ rounding: next })}
        options={[
          { value: 'per_started_km', label: t('ZONE_PRICE_ROUNDING_STARTED', 'Per started km') },
          { value: 'proportional', label: t('ZONE_PRICE_ROUNDING_PROPORTIONAL', 'Proportional') }
        ]}
      />
      {errors.rounding && <p className='odc-bdzi-error' role='alert'>{errors.rounding}</p>}
      <p className='odc-bdzi-note'>
        {t('ZONE_PRICE_ROUNDING_HINT', 'Per started km: at 5.2 km with 5 km included, 1 extra km is charged. Proportional: 0.2 km is charged.')}
      </p>
    </div>
  )

  return (
    <div className='odc-bdzi-pricing'>
      {modeLabel && (
        <SegmentedControl
          label={modeLabel}
          value={mode}
          onValueChange={onModeChange}
          options={modes.map(value => ({ value, label: modeNames[value] }))}
        />
      )}

      {mode === 'fixed' && baseField}

      {mode === 'per_km' && (
        <>
          <div className='odc-bdzi-row' data-columns='3'>
            {baseField}
            {includedField}
            <NumberField
              label={t('ZONE_PRICE_THEN_PER_KM', 'Then, per km')}
              name='per_km_amount'
              min={0}
              format={DECIMALS}
              error={errors['tiers.0.amount']}
              data-zone-field='pricing:tiers.0.amount'
              value={toNumber(openTier?.amount)}
              onChange={next => setTier(0, { amount: next })}
            />
          </div>
          {roundingField}
        </>
      )}

      {mode === 'tiers' && (
        <>
          <div className='odc-bdzi-row'>
            {baseField}
            {includedField}
          </div>
          <div className='odc-bdzi-tiers'>
            {tiers.map((tier, index) => {
              const last = index === tiers.length - 1
              const start = tierStart(pricing, index)
              const number = index + 1
              return (
                <div
                  key={index}
                  className='odc-bdzi-tier'
                  role='group'
                  aria-label={withValues(t('ZONE_PRICE_TIER_N', 'Tier _number_'), { number })}
                >
                  <TextField
                    label={t('ZONE_PRICE_TIER_FROM', 'From')}
                    readOnly
                    value={`${formatKm(toNumber(start) ?? 0)} ${t('KM', 'km')}`}
                  />
                  {last
                    ? (
                      <TextField
                        label={t('ZONE_PRICE_TIER_TO', 'To')}
                        readOnly
                        value={t('ZONE_PRICE_TIER_AND_BEYOND', 'and beyond')}
                      />
                      )
                    : (
                      <NumberField
                        label={`${t('ZONE_PRICE_TIER_TO', 'To')} (${t('KM', 'km')})`}
                        min={0}
                        format={DECIMALS}
                        error={errors[tierPath(index, 'up_to_km')]}
                        data-zone-field={`pricing:${tierPath(index, 'up_to_km')}`}
                        value={toNumber(tier.up_to_km)}
                        onChange={next => setTier(index, { up_to_km: next })}
                      />
                      )}
                  <SelectField
                    label={t('ZONE_PRICE_TIER_CHARGE', 'Charge')}
                    value={tier.type ?? ''}
                    error={errors[tierPath(index, 'type')]}
                    options={[
                      { value: 'per_km', label: t('ZONE_PRICE_TIER_PER_KM', 'Per km') },
                      { value: 'fixed', label: t('ZONE_PRICE_TIER_FIXED', 'Fixed') }
                    ]}
                    onValueChange={next => setTier(index, { type: next })}
                  />
                  <NumberField
                    label={tier.type === 'fixed' ? t('ZONE_PRICE_TIER_AMOUNT_FIXED', 'Fixed amount') : t('ZONE_PRICE_TIER_AMOUNT_PER_KM', 'Amount per km')}
                    min={0}
                    format={DECIMALS}
                    error={errors[tierPath(index, 'amount')]}
                    data-zone-field={`pricing:${tierPath(index, 'amount')}`}
                    value={toNumber(tier.amount)}
                    onChange={next => setTier(index, { amount: next })}
                  />
                  {!last && (
                    <IconButton
                      icon={Trash2}
                      label={withValues(t('ZONE_PRICE_TIER_REMOVE', 'Remove tier _number_'), { number })}
                      className='odc-bdzi-tier-remove'
                      onClick={() => onPricingChange({ ...pricing, tiers: tiers.filter((_, at) => at !== index) })}
                    />
                  )}
                </div>
              )
            })}
            {errors.tiers && <p className='odc-bdzi-error' role='alert'>{errors.tiers}</p>}
            <div className='odc-bdzi-tiers-foot'>
              <Button
                icon={Plus}
                disabled={tiers.length >= MAX_TIERS}
                onClick={() => {
                  // a new tier goes before the open one, which stays the last; its end is for the person to say
                  const added = { up_to_km: null, type: 'per_km', amount: null }
                  onPricingChange({ ...pricing, tiers: [...tiers.slice(0, -1), added, ...tiers.slice(-1)] })
                }}
              >
                {t('ZONE_PRICE_ADD_TIER', 'Add tier')}
              </Button>
              {tiers.length >= MAX_TIERS && (
                <span className='odc-bdzi-note'>
                  {withValues(t('ZONE_PRICE_TIERS_MAX', 'A zone can have up to _count_ tiers.'), { count: MAX_TIERS })}
                </span>
              )}
            </div>
          </div>
          {roundingField}
        </>
      )}

      {errors.distance_pricing && <p className='odc-bdzi-error' role='alert'>{errors.distance_pricing}</p>}

      {decreasing && (
        <InlineNotice tone='warning' icon={TriangleAlert} className='odc-bdzi-inline-notice'>
          {t('ZONE_PRICE_DECREASING', 'A longer distance costs less than a shorter one. You can still save; this is only a warning.')}
        </InlineNotice>
      )}

      {mode !== 'fixed' && (
        <DistanceSimulator pricing={pricing} base={toNumber(base)} percentage={percentage} percentageOf={percentageOf} />
      )}
    </div>
  )
}
