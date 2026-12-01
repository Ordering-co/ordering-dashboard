import React from 'react'
import { Link } from 'react-router-dom'
import { useUtils } from '../../../../../index'
import { canSubmitReturn } from '../../../../../components/Referrals/activation'
import { Avatar, Button, Menu, RecordPanel, Skeleton, Status, TextField } from '../../Shared/Product'
import { ArrowRight, Settings, Tag, Ticket, Wallet } from '../../Shared/Icon'
import { fill, formatWhen, personName, rewardAmount, rewardFacts, rewardHeading, rewardKindLabel, rewardOrder, rewardStatus } from './referralFormat'

const orderHref = (id) => `/orders?id=${id}`
const userHref = (id) => `/users/customers?id=${id}`

const OrderIdLink = ({ id, children }) => (
  <Link className='odc-ref-inline-link' to={orderHref(id)}>{children}</Link>
)

const statusLabel = (status) => {
  if (status?.orderId == null) return status?.label
  return <OrderIdLink id={status.orderId}>{status.label}</OrderIdLink>
}

const RewardGlyph = ({ type }) => {
  if (type === 'coupon') return <Ticket className='odc-icon' />
  if (type === 'cash' || type === 'credit_point') return <Wallet className='odc-icon' />
  return <Tag className='odc-icon' />
}

const Identity = ({ person, role, t }) => {
  const name = personName(person) || t('REFERRAL_UNKNOWN_PERSON', 'Unknown')
  return (
    <span className='odc-ref-person'>
      <Avatar name={name} className={`odc-ref-avatar-${role}`} />
      <span className='odc-ref-person-copy'>
        <span className='odc-ref-person-name'>{name}</span>
        {person?.id != null && (
          <Link className='odc-ref-id odc-figure odc-ref-inline-link' to={userHref(person.id)}>
            {fill(t('REFERRAL_ID_BADGE', 'ID #_id_'), { _id_: person.id })}
          </Link>
        )}
      </span>
    </span>
  )
}

const InviteeSwitch = ({ person, others, place, total, t, onOpen }) => {
  const name = personName(person) || t('REFERRAL_UNKNOWN_PERSON', 'Unknown')
  const count = fill(t('REFERRAL_SWITCH_COUNT', '_current_/_total_'), { _current_: place, _total_: total })
  return (
    <Menu
      label={(
        <span className='odc-ref-person'>
          <Avatar name={name} className='odc-ref-avatar-invitee' />
          <span className='odc-ref-person-copy'>
            <span className='odc-ref-person-name'>{name}</span>
            <span className='odc-ref-id odc-figure'>
              {person?.id != null ? `${fill(t('REFERRAL_ID_BADGE', 'ID #_id_'), { _id_: person.id })} ` : ''}
              {`(${count})`}
            </span>
          </span>
        </span>
      )}
      align='start'
      triggerVariant='ghost'
      className='odc-ref-switch'
      triggerProps={{ 'aria-label': fill(t('REFERRAL_SWITCH_INVITEE', 'Switch invited person, _name_'), { _name_: name }) }}
      items={others.map((row) => ({
        key: String(row.id),
        label: `${personName(row.invitee) || t('REFERRAL_UNKNOWN_PERSON', 'Unknown')} (#${row.id})`,
        onSelect: () => onOpen(row.id)
      }))}
    />
  )
}

const EditCustomer = ({ person, t }) => {
  if (person?.id == null) return null
  const label = fill(t('REFERRAL_EDIT_CUSTOMER', 'Edit customer (#_id_)'), { _id_: person.id })
  return (
    <Link
      className='odc-btn'
      data-variant='ghost'
      data-size='sm'
      data-icon-only=''
      to={userHref(person.id)}
      aria-label={label}
      title={label}
    >
      <Settings className='odc-icon' />
    </Link>
  )
}

const RewardHead = ({ role, title, status, person, t }) => (
  <header className='odc-ref-reward-head'>
    <span className='odc-ref-reward-label'>
      <span className='odc-ref-dot' data-role={role} aria-hidden='true' />
      {title}
    </span>
    <span className='odc-ref-reward-end'>
      {status && <Status family={status.family} label={statusLabel(status)} wrap />}
      <EditCustomer person={person} t={t} />
    </span>
  </header>
)

const RewardPane = ({ role, person, items, t, parseDate, program, reward, reason, onReason, saving, errorCodes, onReturn }) => {
  const [{ parsePrice, parseNumber }] = useUtils()
  const title = rewardHeading(person, role, t)
  if (items.length === 0) {
    return (
      <article className='odc-ref-reward' data-role={role}>
        <RewardHead role={role} title={title} person={person} t={t} />
        <p className='odc-ref-reward-empty'>{t('REFERRAL_NO_REWARD_YET', 'No reward generated yet — unlocks once the qualifying order condition is met.')}</p>
      </article>
    )
  }
  const cap = program?.max_discount_returns
  return items.map((item) => {
    const used = item.return_count ?? 0
    const capped = item.reward_type === 'discount' && cap != null && used >= Number(cap)
    const eligible = item.id === reward?.id
    const history = Array.isArray(item.conditions?.returns) ? item.conditions.returns : []
    const facts = rewardFacts(item, t, cap, (value) => formatWhen(value, parseDate))
    return (
      <article key={item.id} className='odc-ref-reward' data-role={role}>
        <RewardHead role={role} title={title} status={rewardStatus(item, t)} person={person} t={t} />
        <div className='odc-ref-reward-main'>
          <span className='odc-ref-reward-identity'>
            <span className='odc-ref-reward-icon' data-type={item.reward_type}><RewardGlyph type={item.reward_type} /></span>
            <span>
              <span className='odc-ref-reward-amount odc-figure'>{rewardAmount(item, t, parsePrice, parseNumber)}</span>
              <span className='odc-ref-reward-kind'>{rewardKindLabel(item.reward_type, t)}</span>
            </span>
          </span>
          {facts.length > 0 && (
            <dl className='odc-ref-facts'>
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd className='odc-figure'>
                    {fact.href
                      ? <Link className='odc-ref-inline-link' to={fact.href}>{fact.value}</Link>
                      : fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {history.length > 0 && (
          <div className='odc-ref-history'>
            <span className='odc-ref-reward-label'>{t('REFERRAL_RESTORE_HISTORY', 'Restore history')}</span>
            {history.map((entry, index) => {
              const admin = entry.admin_id != null && entry.admin_id !== ''
                ? fill(t('REFERRAL_RESTORE_ADMIN', 'admin #_id_'), { _id_: entry.admin_id })
                : ''
              return (
                <p key={`${item.id}-${index}`}>
                  {formatWhen(entry.at, parseDate)}
                  {entry.reason ? ` — ${entry.reason}` : ''}
                  {admin ? ` — ${admin}` : ''}
                </p>
              )
            })}
          </div>
        )}
        {eligible && capped && (
          <p className='odc-ref-cap'>
            {fill(t('REFERRAL_CAP_NOTICE', 'Maximum restore limit reached (_count_/_max_ restores used).'), { _count_: used, _max_: cap })}
          </p>
        )}
        {eligible && !capped && (
          <div className='odc-ref-return'>
            <TextField
              label={t('REFERRAL_REASON', 'Reason')}
              value={reason}
              onChange={(value) => onReason(value)}
              error={errorCodes.includes('referral_return.cap_reached') ? t('REFERRAL_RETURN_CAP', 'Maximum restore limit reached for this discount.') : undefined}
            />
            <Button variant='primary' busy={saving} disabled={!canSubmitReturn(reward, reason)} onClick={onReturn}>
              {t('REFERRAL_RETURN', 'Return discount')}
            </Button>
          </div>
        )}
      </article>
    )
  })
}

const PanelSkeleton = () => (
  <div className='odc-ref-panel-body' aria-busy='true'>
    <div className='odc-ref-relation'>
      <Skeleton shape='round' size='var(--od-x-avatar)' block='var(--od-x-avatar)' />
      <Skeleton size='40%' />
      <Skeleton shape='round' size='var(--od-x-avatar)' block='var(--od-x-avatar)' />
    </div>
    {[0, 1].map((card) => (
      <div key={card} className='odc-ref-reward'>
        <Skeleton size='60%' />
        <Skeleton size='40%' />
      </div>
    ))}
  </div>
)

export const ReferralPanel = ({
  t, parseDate, referrals, selectedId, detail, program, reward, reason, onReason, saving, errorCodes, onReturn, onOpen, onClose
}) => {
  const selected = detail || referrals.find((row) => row.id === selectedId)
  const sameInviter = (row) => selected?.inviter?.id != null && String(row?.inviter?.id) === String(selected.inviter.id)
  const loadedFamily = (referrals || []).filter(sameInviter)
  const family = loadedFamily.some((row) => row.id === selected?.id) || selected?.id == null
    ? loadedFamily
    : [...loadedFamily, selected]
  const otherInvitees = family.filter((row) => row.id !== selected?.id)
  const inviteePlace = Math.max(1, family.findIndex((row) => row.id === selected?.id) + 1)

  return (
    <RecordPanel
      className='odc-ref-panel'
      title={selected?.id != null ? fill(t('REFERRAL_RELATION', 'Referral #_id_'), { _id_: selected.id }) : ''}
      subtitle={selected?.created_at ? formatWhen(selected.created_at, parseDate) : undefined}
      closeLabel={t('CLOSE', 'Close')}
      onClose={onClose}
    >
      {!detail && <PanelSkeleton />}
      {detail && (
        <div className='odc-ref-panel-body'>
          <div className='odc-ref-relation'>
            <Identity person={selected?.inviter} role='inviter' t={t} />
            <ArrowRight className='odc-icon odc-ref-relation-arrow' />
            {otherInvitees.length > 0
              ? <InviteeSwitch person={selected?.invitee} others={otherInvitees} place={inviteePlace} total={family.length} t={t} onOpen={onOpen} />
              : <Identity person={selected?.invitee} role='invitee' t={t} />}
          </div>
          {rewardOrder(detail, selected).map((pane) => (
            <RewardPane
              key={pane.role}
              role={pane.role}
              person={pane.person}
              items={pane.items}
              t={t}
              parseDate={parseDate}
              program={program}
              reward={reward}
              reason={reason}
              onReason={onReason}
              saving={saving}
              errorCodes={errorCodes}
              onReturn={onReturn}
            />
          ))}
        </div>
      )}
    </RecordPanel>
  )
}
