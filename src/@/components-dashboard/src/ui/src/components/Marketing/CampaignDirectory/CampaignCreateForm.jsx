import React, { useEffect, useId, useRef, useState } from 'react'

import { useConfig, useLanguage, useUtils } from '../../../../../index'
import { AlertDialog, Button, InlineNotice, RadioGroup, Skeleton, TextField } from '../../Shared/Product'
import { useConfirmStep } from '../../../hooks/useConfirmStep'
import { describeDateFormat, formatDay, formatVisibleDay } from '../../../../../utils/dateRange'
import { CampaignEmail } from '../CampaignEmail'
import { CampaignSMS } from '../CampaignSMS'
import { CampaignNotification } from '../CampaignNotification'
import { AUDIENCE_TYPES, CREATABLE_CHANNELS, RULE_TYPES, audienceLabel, audienceSentence, channelLabel, formatCount, ruleOf } from './campaignData'
import {
  actionOf,
  audienceKey,
  buildOverrides,
  conditionsKey,
  convertRulesForAudience,
  dateSettings,
  incompleteRule,
  isDirty,
  missingForSend,
  readFailure,
  ruleProblem,
  splitStamp,
  stampOf,
  toDraft
} from './campaignDraft'
import { CampaignBusinesses } from './CampaignBusinesses'
import { CampaignDelivery } from './CampaignDelivery'
import { CampaignForceConfirm } from './CampaignForceConfirm'
import { CampaignRules } from './CampaignRules'
import { CampaignSendConfirm } from './CampaignSendConfirm'
import './campaign-form.css'

// redesign CA-B5 (decision 3, decision 5, decision 7; M-CA1, M-CA2, M-CA7, M-CA9, M-CA12, M-CA13): the create form of a campaign. One column,
// no <form> element (the embedded settings list of the channel editors has its own saves and must not end up inside one):
//   Name · Channel · Audience (rules + the reach) · Message (the editor of the channel, ONCE) · Delivery (after an audience)
// and ONE button that says what it does: «Send now» (fixed, as soon as possible: it asks first), «Schedule campaign» (fixed, later) or
// «Create campaign» (dynamic). redesign D-6 (owner, 2026-10-19): a dynamic campaign that is ACTIVE also asks first («Create and
// activate»), because it starts sending to whoever already matches the rules; with «Active» off it is created without a dialog.
//
// HOW THE FOOTER REACHES RecordPanel (CA-B6 depends on this): RecordPanel pins `footer` under its body, outside its `children`, so the form
// cannot put the footer there by itself. `children` of this component is a RENDER PROP:
//
//     <CampaignCreateForm {...controllerProps} onDirtyChange={...} onCancel={...}>
//       {({ body, footer, dirty }) => (
//         <RecordPanel title=... closeLabel=... dirty={dirty} footer={footer} ...discardTexts>{body}</RecordPanel>
//       )}
//     </CampaignCreateForm>
//
// `body` holds the sections and the dialogs (the confirmation and the error), `footer` the reason line, «Cancel» and the one button, `dirty`
// the same boolean as `onDirtyChange`. Without a render prop the form draws `body` and then `footer`. It needs no `footerHost`.
//
// THE AUDIENCE (CA-B5 + the filter builder): the type (Fixed / Dynamic), the rules as a bar of filter chips (CampaignRules), the limit to
// businesses (CampaignBusinesses) and the reach: «Reaches N customers» from the preview (`audienceState`, the same request the controller
// makes on every change) with one plain sentence of what the rules say. A FIXED audience that reaches nobody cannot be sent (the button waits
// with «No customers match these rules»); a dynamic one may be empty now (people match later). An audience of more than 10,000 is refused by
// the API until the person confirms «Send anyway» (CampaignForceConfirm), which asks again with `force: true`; there is no cap.
//
// Props: everything K/CampaignDetail gives its UI (`formState`, `contactState`, `audienceState`, `categoryList`, `handleChangeInput`,
// `handleChangeItem`, `handleChangeType`, `handleChangeData`, `handleChangeContact`, `handleAddCampaign`, …) plus
//   - `onDirtyChange(bool)`: true as soon as any field has a value (name, title, body, a rule, a date);
//   - `onCancel()`: «Cancel» asks the host to close (the host's discard guard applies); without it, `onClose` of the controller.

const EDITORS = { email: CampaignEmail, sms: CampaignSMS, notification: CampaignNotification }

// The first thing that is missing, in words. A map of LITERAL t() calls (never a built key).
const REASONS = {
  name: (t) => t('CAMPAIGNS_MISSING_NAME', 'Add a name'),
  rules: (t) => t('CAMPAIGNS_MISSING_RULES', 'Add at least one rule'),
  end_date: (t) => t('CAMPAIGNS_MISSING_END_DATE', 'Choose an end date'),
  channel: (t) => t('CAMPAIGNS_MISSING_CHANNEL', 'Choose a channel'),
  audience: (t) => t('CAMPAIGNS_MISSING_AUDIENCE', 'Choose an audience: Fixed or Dynamic'),
  title: (t) => t('CAMPAIGNS_MISSING_TITLE', 'Add a title'),
  body: (t) => t('CAMPAIGNS_MISSING_BODY', 'Write the message'),
  schedule_date: (t) => t('REQUIRED_SCHEDULED_DATE', 'Scheduled date is required'),
  // a FIXED audience that reaches nobody cannot be sent: there is nobody to send it to
  no_match: (t) => t('CAMPAIGNS_AUDIENCE_NO_MATCH', 'No customers match these rules')
}

const ACTIONS = {
  send: (t) => t('CAMPAIGNS_ACTION_SEND_NOW', 'Send now'),
  schedule: (t) => t('CAMPAIGNS_ACTION_SCHEDULE', 'Schedule campaign'),
  create: (t) => t('CAMPAIGNS_ACTION_CREATE', 'Create campaign')
}

const REACH = {
  one: (t) => t('CAMPAIGNS_REACH_ONE', 'Reaches _count_ customer'),
  other: (t) => t('CAMPAIGNS_REACH_OTHER', 'Reaches _count_ customers')
}

// The figure goes in a node of its own (`odc-figure`, decision 11); the text around it is the translation's
const withFigure = (template, figure) => {
  const [before, ...rest] = template.split('_count_')
  if (rest.length === 0) return template
  return (
    <>
      {before}
      <span className='odc-figure'>{figure}</span>
      {rest.join('_count_')}
    </>
  )
}

// The messages of an error of the API: a string, a list of strings, or a list of lists
const messagesOf = (error) => {
  if (typeof error === 'string') return error.trim() ? [error] : []
  if (!Array.isArray(error)) return []
  return error.flat().filter(item => typeof item === 'string' && item.trim())
}

// The number of customers the audience endpoint counted, or null
const countOf = (audienceState) => {
  const total = audienceState?.pagination?.total
  if (total === null || total === undefined || total === '') return null
  const number = Number(total)
  return Number.isFinite(number) && number >= 0 ? number : null
}

// What the API refused about a part of the form, next to it (its text, already translated). `prefix` names the rule it is about.
const FieldError = ({ messages, prefix }) => {
  if (!Array.isArray(messages) || messages.length === 0) return null
  return (
    <div role='alert' className='odc-campaign-field-error'>
      {messages.map(message => <p key={message}>{prefix ? `${prefix}: ${message}` : message}</p>)}
    </div>
  )
}

export const CampaignCreateForm = (props) => {
  const { children, onDirtyChange, onCancel, ...controller } = props
  const {
    formState,
    contactState,
    audienceState,
    categoryList,
    handleChangeInput,
    handleChangeItem,
    handleChangeItems,
    handleChangeType,
    handleAddCampaign,
    getAudienceOptions,
    onClose
  } = controller

  const [languageState, t] = useLanguage()
  const locale = languageState?.language?.code // redesign CA-R1 (live check): the reach is written in the person's number format
  const [{ configs } = {}] = useConfig() || []
  const [{ parseDate, parsePrice } = {}] = useUtils() || []
  const { ask, dialog: activateDialog } = useConfirmStep() // redesign D-6: «create and start sending»
  const ids = { name: useId(), channel: useId(), audience: useId(), message: useId(), delivery: useId(), reason: useId() }

  // What only the form knows (see toDraft). The ASAP / later choice lives HERE, not in the delivery section, so no change of channel,
  // audience or section can lose it (M-CA12).
  const [delivery, setDelivery] = useState({ when: 'asap', scheduledTime: undefined, endTime: undefined })
  const [rows, setRows] = useState(() => (Array.isArray(formState?.changes?.conditions) ? formState.changes.conditions : []))
  const [configured, setConfigured] = useState(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  // the confirmation of an audience of more than 10,000: it takes the place of the confirmation that was open when the API said so
  const [forceOpen, setForceOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [failure, setFailure] = useState(null)
  // what the API refused, by where it belongs (see readFailure), with the draft it was refused for: it goes away when that part changes
  const [refusal, setRefusal] = useState(null)
  // the names of what the rules and the business limit point at (`business:12` -> «Downtown»): the form keeps only ids
  const [names, setNames] = useState({})
  const submittingRef = useRef(false)
  const messageHeading = useRef(null)

  const base = toDraft(formState, contactState, {
    when: delivery.when,
    scheduledTime: delivery.scheduledTime,
    endTime: delivery.endTime,
    conditions: rows,
    isConfigured: configured
  })

  // ---- the reach: a count is shown only while it is FRESH (auditor #3) --------------------------------------------------------------
  // The controller counts only when the rules or the business limit change and there is at least one rule. The count is the answer for the
  // rules, the businesses and the channel that were in the form when `loading` turned true; any other state of the form has no count to show.
  const loading = !!audienceState?.loading
  const controllerKey = audienceKey(formState?.changes?.conditions, formState?.changes?.businesses, formState?.changes?.exclude_businesses)
  const [snapshot, setSnapshot] = useState(null)
  useEffect(() => {
    if (loading) setSnapshot({ key: controllerKey, channel: base.channel })
  }, [loading])
  const count = countOf(audienceState)
  const fresh = !loading && !audienceState?.error && snapshot !== null && snapshot.key === controllerKey && snapshot.channel === base.channel && count !== null

  // `reach` is the customers the audience reaches NOW, only while the count is fresh: a fixed audience that reaches nobody cannot be sent
  const draft = { ...base, reach: fresh ? count : null }
  const missing = missingForSend(draft)
  const action = actionOf(draft)
  const dirty = isDirty(draft)

  useEffect(() => {
    if (typeof onDirtyChange === 'function') onDirtyChange(dirty)
  }, [dirty])

  // ---- what the rules and the business limit point at, by name (the form keeps ids) ----------------------------------------------------
  const keyOfName = (entity, id) => `${entity}:${id}`
  const nameOfRule = (type, id) => names[keyOfName(ruleOf(type)?.entity, id)]
  const nameOfBusiness = (id) => names[keyOfName('business', id)]
  const rememberName = (entity, id, name) => {
    if (name) setNames(current => ({ ...current, [keyOfName(entity, id)]: name }))
  }

  // ---- writes to the controller: ONE call per user action (its handlers close over the state of the last render) -------------------
  const onName = (value) => handleChangeInput({ target: { name: 'name', value } })

  const onChannel = (value) => {
    setConfigured(null) // the editor of the new channel tells it again when it mounts
    handleChangeType('contact_type', value)
  }

  // The audience type changes what a date means (a day of the calendar or a number of days back), so the rules are converted with it, in the
  // same write: the type and the rules the controller holds change together
  const onAudience = (value) => {
    const next = convertRulesForAudience(rows, draft.audience, value)
    setRows(next)
    const finished = next.filter(row => !ruleProblem(row, value)).map(row => ({ ...row }))
    handleChangeItems({
      audience_type: value,
      ...(conditionsKey(finished) !== conditionsKey(formState?.changes?.conditions) ? { conditions: finished } : {})
    })
  }

  const onRules = (next) => {
    setRows(next)
    // the controller counts and sends what it holds: only the finished rules (copies: the rows of the form are never touched)
    const finished = next.filter(row => !ruleProblem(row, draft.audience)).map(row => ({ ...row }))
    if (conditionsKey(finished) !== conditionsKey(formState?.changes?.conditions)) handleChangeItem('conditions', finished)
  }

  // the business limit is two keys of the request: one write
  const onBusinesses = ({ ids, exclude }) => {
    handleChangeItems({ businesses: ids, exclude_businesses: ids.length > 0 && exclude === true })
  }

  const onDelivery = (patch) => {
    if ('when' in patch) {
      setDelivery(current => ({ ...current, when: patch.when }))
      if (patch.when === 'asap' && draft.scheduledAt) handleChangeItem('scheduled_at', null)
    } else if ('scheduledDay' in patch) {
      handleChangeItem('scheduled_at', patch.scheduledDay ? stampOf(patch.scheduledDay, draft.scheduledTime) : null)
    } else if ('scheduledTime' in patch) {
      setDelivery(current => ({ ...current, scheduledTime: patch.scheduledTime }))
      const { day } = splitStamp(draft.scheduledAt)
      if (day) handleChangeItem('scheduled_at', stampOf(day, patch.scheduledTime))
    } else if ('enabled' in patch) {
      handleChangeItem('enabled', patch.enabled)
    } else if ('endDay' in patch) {
      handleChangeItem('end_at', patch.endDay ? stampOf(patch.endDay, draft.endTime) : null)
    } else if ('endTime' in patch) {
      setDelivery(current => ({ ...current, endTime: patch.endTime }))
      const { day } = splitStamp(draft.endAt)
      if (day) handleChangeItem('end_at', stampOf(day, patch.endTime))
    }
  }

  // ---- what the API refused ---------------------------------------------------------------------------------------------------------
  // The text is the API's (translated by it); the code says where it goes: next to the field, the rule, the businesses or the audience it is
  // about, or in the dialog when it is nothing in the form (a canceled campaign, a failure to save). A refusal goes away when its part changes.
  const refusalSnapshot = {
    name: draft.name,
    channel: `${draft.channel}|${configured}`,
    audience: `${draft.audience}|${audienceKey(rows, draft.businesses.ids, draft.businesses.exclude)}`,
    delivery: `${draft.when}|${draft.scheduledAt}|${draft.endAt}`,
    message: `${draft.title}|${draft.body}`
  }
  const showRefusal = (read) => {
    // the position the API names is the position in the list that was SENT: the finished rules, in the order of the form
    const sent = rows.filter(row => !ruleProblem(row, draft.audience))
    const byType = {}
    Object.keys(read.rules.byIndex).forEach(index => {
      const row = sent[Number(index)]
      const key = row ? row.type : null
      if (key) byType[key] = read.rules.byIndex[index]
      else read.rules.general.push(...read.rules.byIndex[index])
    })
    const sections = { ...read.sections }
    if (read.rules.general.length > 0) sections.audience = [...(sections.audience || []), ...read.rules.general]
    setRefusal({ at: refusalSnapshot, sections, byType })
    if (read.general.length > 0) {
      setFailure({ content: read.general })
    } else if (Object.keys(sections).length === 0 && Object.keys(byType).length === 0) {
      setFailure({ content: [t('CAMPAIGNS_CREATE_FAILED', 'The campaign could not be created.')] })
    }
  }
  // the refused part, while it is still as it was refused
  const refusedIn = (section) => (refusal && refusal.at[section] === refusalSnapshot[section] ? refusal.sections[section] || [] : [])
  const refusedRules = refusal && refusal.at.audience === refusalSnapshot.audience ? Object.keys(refusal.byType) : []

  // ---- send -------------------------------------------------------------------------------------------------------------------------
  // `force`: the person confirmed «Send anyway» to an audience of more than 10,000 customers
  const send = async ({ force = false } = {}) => {
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    try {
      const result = await handleAddCampaign(buildOverrides(draft, { force }))
      // whichever confirmation was open is over: the one of a large audience, if the API asks for it, takes its place
      setConfirmOpen(false)
      setForceOpen(false)
      if (result && result.ok === false) {
        const read = readFailure(result.error, result.error_codes)
        if (read.force) {
          setForceOpen(true)
        } else {
          showRefusal(read)
        }
      }
    } catch (error) {
      setConfirmOpen(false)
      setForceOpen(false)
      const messages = messagesOf(error?.message)
      setFailure({ content: messages.length ? messages : [t('CAMPAIGNS_CREATE_FAILED', 'The campaign could not be created.')] })
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  // The button. A campaign that goes out NOW never reaches `send` without the confirmation: this is the only way in for «Send now», and
  // the dialog's own confirm button the only one that calls `send` (M-CA1, decision 25).
  // redesign D-6 (owner, 2026-10-19): the same for a dynamic campaign that is Active (it starts sending to whoever matches the
  // rules and messages can't be unsent). Dynamic with «Active» off and fixed + later are created without a dialog, as main.
  const press = async () => {
    if (missing.length > 0 || submittingRef.current || formState?.loading) return
    if (action === 'send') {
      setConfirmOpen(true)
      return
    }
    if (draft.audience === 'dynamic' && draft.enabled !== false) {
      const label = draft.name.trim()
      const confirmed = await ask({
        title: label
          ? t('CAMPAIGNS_CREATE_ACTIVE_TITLE', 'Create "_name_" and start sending?').replace('_name_', () => label)
          : t('CAMPAIGNS_CREATE_ACTIVE_TITLE_UNNAMED', 'Create this campaign and start sending?'),
        body: t('CAMPAIGNS_ACTIVATE_BODY', 'It starts sending to the customers who match its rules. Sent messages can\'t be undone.'),
        confirmLabel: t('CAMPAIGNS_CREATE_ACTIVE_CONFIRM', 'Create and activate'),
        tone: 'primary'
      })
      if (!confirmed) return
    }
    send()
  }

  const goToSetup = () => {
    const heading = messageHeading.current
    if (!heading) return
    if (typeof heading.scrollIntoView === 'function') heading.scrollIntoView({ block: 'start' })
    heading.focus()
  }

  // ---- words ------------------------------------------------------------------------------------------------------------------------
  const channelName = draft.channel ? channelLabel(t, draft.channel) : ''
  const setupText = t('CAMPAIGNS_SETUP_NEEDED', 'Set up _channel_ before you can send').replace('_channel_', () => channelName)

  const reasonText = (id) => {
    if (id === 'setup') return setupText
    if (id === 'rule_incomplete') {
      const rule = incompleteRule(draft)
      const rule_ = rule ? ruleLabelOf(rule.type, t) : ''
      return t('CAMPAIGNS_MISSING_RULE', 'Finish the rule "_rule_"').replace('_rule_', () => rule_)
    }
    if (id === 'rule_fixed_operator') return t('CAMPAIGNS_FIXED_DATE_OPERATOR', 'When the audience is Fixed, a date must be a start, an end or a range')
    return Object.prototype.hasOwnProperty.call(REASONS, id) ? REASONS[id](t) : ''
  }
  const reason = missing.length > 0 ? reasonText(missing[0]) : ''

  // ---- date helpers for the rules ---------------------------------------------------------------------------------------------------
  const { dateFormat } = dateSettings(configs)
  const spec = describeDateFormat(dateFormat)
  const formatDate = (stamp) => {
    const day = typeof stamp === 'string' ? stamp.slice(0, 10) : ''
    return parseDate ? formatVisibleDay(day, parseDate) : formatDay(day, spec)
  }
  const formatMoney = parsePrice ? (amount) => parsePrice(amount) : undefined

  // «Customers who ordered at least 3 times in the last 30 days…»: the rules and the limit in one sentence, from the finished rules only
  const sentence = audienceSentence(
    t,
    rows.filter(row => !ruleProblem(row, draft.audience)),
    { ids: draft.businesses.ids, exclude: draft.businesses.exclude, nameOf: nameOfBusiness },
    { formatDate, formatMoney, nameOf: nameOfRule, locale }
  )

  // ---- the sections -----------------------------------------------------------------------------------------------------------------
  const Editor = EDITORS[draft.channel]
  const finishedCount = rows.filter(row => !ruleProblem(row, draft.audience)).length
  const reachLine = (() => {
    // nothing to count without a finished rule: the controller never asks, and an old answer would be about other rules
    if (finishedCount === 0) return null
    if (loading) {
      return (
        <p className='odc-campaign-reach' aria-busy='true'>
          <Skeleton size='40%' />
          <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
        </p>
      )
    }
    if (snapshot === null) return null
    if (audienceState?.error) return <p className='odc-campaign-reach'>{t('CAMPAIGNS_REACH_ERROR', 'Couldn\'t count the audience')}</p>
    if (!fresh) return <p className='odc-campaign-reach'>{t('CAMPAIGNS_REACH_UNAVAILABLE', 'Count not available')}</p>
    return <p className='odc-campaign-reach'>{withFigure(REACH[count === 1 ? 'one' : 'other'](t), formatCount(count, locale))}</p>
  })()

  // nobody matches: said next to the count, and (for a fixed audience) as the reason the button waits. A dynamic audience may be empty now.
  const emptyNote = fresh && count === 0 && finishedCount > 0
    ? (draft.audience === 'dynamic'
        ? t('CAMPAIGNS_REACH_ZERO_DYNAMIC', 'No customers match yet. Customers who match later will receive it.')
        : t('CAMPAIGNS_REACH_ZERO_FIXED', 'No customers match these rules. Change a filter to reach someone.'))
    : null

  const body = (
    <div className='odc-root odc-campaign-form'>
      <section className='odc-campaign-section' aria-labelledby={ids.name}>
        <h3 id={ids.name} className='odc-campaign-section-title'>{t('NAME', 'Name')}</h3>
        <TextField aria-label={t('NAME', 'Name')} value={draft.name} onChange={onName} error={refusedIn('name')[0]} />
      </section>

      <section className='odc-campaign-section' aria-labelledby={ids.channel}>
        <h3 id={ids.channel} className='odc-campaign-section-title'>{t('CHANNEL', 'Channel')}</h3>
        <RadioGroup
          hideLabel
          label={t('CHANNEL', 'Channel')}
          value={draft.channel}
          onValueChange={onChannel}
          options={CREATABLE_CHANNELS.map(channel => ({ value: channel, label: channelLabel(t, channel) }))}
        />
        {draft.channel && configured === false && !categoryList?.loading && (
          <InlineNotice
            tone='warning'
            action={<Button variant='link' onClick={goToSetup}>{t('CAMPAIGNS_GO_TO_SETUP', 'Go to setup')}</Button>}
          >
            {setupText}
          </InlineNotice>
        )}
        <FieldError messages={refusedIn('channel')} />
      </section>

      <section className='odc-campaign-section' aria-labelledby={ids.audience}>
        <h3 id={ids.audience} className='odc-campaign-section-title'>{t('AUDIENCE', 'Audience')}</h3>
        <RadioGroup
          hideLabel
          label={t('AUDIENCE', 'Audience')}
          value={draft.audience}
          onValueChange={onAudience}
          options={AUDIENCE_TYPES.map(type => ({
            value: type,
            label: audienceLabel(t, type),
            description: type === 'fixed'
              ? t('CAMPAIGN_FIXED_DESCRIPTION', 'Only people who match rules right now')
              : t('CAMPAIGN_DYNAMIC_DESCRIPTION', 'People who match rules now and in the future')
          }))}
        />
        <CampaignRules
          conditions={rows}
          onChange={onRules}
          audience={draft.audience}
          formatDate={formatDate}
          formatMoney={formatMoney}
          nameOf={nameOfRule}
          onPickEntity={(type, id, name) => rememberName(ruleOf(type)?.entity, id, name)}
          getAudienceOptions={getAudienceOptions}
          invalidTypes={refusedRules}
        />
        {refusedRules.map(type => (
          <FieldError key={type} messages={refusal.byType[type]} prefix={ruleLabelOf(type, t)} />
        ))}
        <CampaignBusinesses
          ids={draft.businesses.ids}
          exclude={draft.businesses.exclude}
          onChange={onBusinesses}
          nameOf={nameOfBusiness}
          onName={(id, name) => rememberName('business', id, name)}
          getAudienceOptions={getAudienceOptions}
          errors={refusedIn('businesses')}
        />
        {reachLine}
        {sentence && <p className='odc-campaign-summary'>{sentence}</p>}
        {emptyNote && <p className='odc-campaign-reach-note' role='status'>{emptyNote}</p>}
        <FieldError messages={refusedIn('audience')} />
      </section>

      <section className='odc-campaign-section' aria-labelledby={ids.message}>
        <h3 id={ids.message} ref={messageHeading} tabIndex={-1} className='odc-campaign-section-title'>{t('MESSAGE', 'Message')}</h3>
        {Editor
          // one editor, one embedded settings list: it keeps its own gate, «Tech Support» and the help link (decision 34)
          ? <Editor key={draft.channel} {...controller} hideActions onConfigStateChange={setConfigured} />
          : <p className='odc-campaign-muted'>{t('CAMPAIGNS_CHOOSE_CHANNEL_FIRST', 'Choose a channel first')}</p>}
        <FieldError messages={refusedIn('message')} />
      </section>

      {draft.audience && (
        <section className='odc-campaign-section' aria-labelledby={ids.delivery}>
          <h3 id={ids.delivery} className='odc-campaign-section-title'>{t('DELIVERY', 'Delivery')}</h3>
          <CampaignDelivery audienceType={draft.audience} draft={draft} onChange={onDelivery} />
          <FieldError messages={refusedIn('delivery')} />
        </section>
      )}

      <CampaignSendConfirm
        open={confirmOpen}
        name={draft.name}
        channel={draft.channel}
        count={fresh ? count : null}
        busy={submitting || !!formState?.loading}
        onConfirm={() => send()}
        onCancel={() => setConfirmOpen(false)}
      />
      {activateDialog}
      <CampaignForceConfirm
        open={forceOpen}
        count={fresh ? count : null}
        action={action}
        busy={submitting || !!formState?.loading}
        onConfirm={() => send({ force: true })}
        onCancel={() => setForceOpen(false)}
      />
      <AlertDialog
        open={failure !== null}
        title={t('CAMPAIGN', 'Campaign')}
        content={failure?.content}
        closeLabel={t('CLOSE', 'Close')}
        confirmLabel={t('ACCEPT', 'Accept')}
        onClose={() => setFailure(null)}
      />
    </div>
  )

  const footer = (
    // redesign CA-R2 (P1): `odc-campaign-foot` is the table's pagination foot; the form's footer has its own class
    <div className='odc-root odc-campaign-form-foot'>
      {reason && <p id={ids.reason} className='odc-campaign-form-foot-reason'>{reason}</p>}
      <div className='odc-campaign-form-foot-actions'>
        <Button onClick={onCancel || onClose}>{t('CANCEL', 'Cancel')}</Button>
        <Button
          variant='primary'
          busy={submitting || !!formState?.loading}
          disabled={missing.length > 0}
          aria-describedby={reason ? ids.reason : undefined}
          onClick={press}
        >
          {ACTIONS[action](t)}
        </Button>
      </div>
    </div>
  )

  if (typeof children === 'function') return children({ body, footer, dirty })
  return (
    <>
      {body}
      {footer}
    </>
  )
}

// The name of a rule type for the reason line (the same words the rows use)
const ruleLabelOf = (type, t) => RULE_TYPES.find(rule => rule.type === type)?.label(t) ?? t('CAMPAIGNS_RULE_UNKNOWN', 'Rule')
