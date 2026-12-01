import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useApi } from '../../contexts/ApiContext'
import { useLanguage } from '../../contexts/LanguageContext'
import { useSession } from '../../contexts/SessionContext'
import { useToast, ToastType } from '../../contexts/ToastContext'
import {
  activateReferralProgram,
  deactivateReferralProgram,
  loadReferral,
  loadReferralProgram,
  loadReferrals,
  loadReferralTiers,
  returnReferralDiscount,
  saveReferralProgram,
  saveReferralTiers
} from './api'
import { clampInviteGrant, deliveryEventFor, extraInviteEveryOrders, nextTierOrders, referralActivationErrors, referralFailure, referralFormSnapshot, referralSaveErrors, returnableReward, spokenReferralError, updateTierGrant, updateTierOrders, valueKindFor } from './activation'

const emptyParticipant = () => ({
  reward_type: '',
  value: '',
  value_kind: 'amount',
  minimum_subtotal: '',
  eligibility: '',
  delivery_event: '',
  expires_in_days: ''
})

export const ReferralProgram = (props) => {
  const { UIComponent } = props
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [, t] = useLanguage()
  const [, { showToast }] = useToast()
  const [tab, setTab] = useState('rewards')
  const [program, setProgram] = useState(null)
  const [tiers, setTiers] = useState([])
  const [referrals, setReferrals] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [selectedId, setSelectedId] = useState(null)
  const [detail, setDetail] = useState(null)
  const openDetailId = useRef(null)
  const detailRequest = useRef(0)
  const listRequest = useRef(0)
  const [reason, setReason] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(null)
  const pendingRef = useRef(null)
  const [error, setError] = useState(null)
  const [listError, setListError] = useState(null)
  const [errorCodes, setErrorCodes] = useState([])
  const [errorAction, setErrorAction] = useState(null)
  const savedForm = useRef(referralFormSnapshot(null, []))

  const rememberForm = (nextProgram, nextTiers) => {
    savedForm.current = referralFormSnapshot(nextProgram, nextTiers)
  }

  const load = useCallback(async (nextPage = page, nextSize = pageSize) => {
    const requestId = ++listRequest.current
    setLoading(true)
    setListError(null)
    setError(null)
    setErrorAction(null)
    try {
      const [programResponse, tierResponse, listResponse] = await Promise.all([
        loadReferralProgram({ root: ordering.root, token }),
        loadReferralTiers({ root: ordering.root, token }),
        loadReferrals({
          root: ordering.root,
          token,
          page: nextPage,
          pageSize: nextSize,
          search,
          status
        })
      ])
      if (requestId !== listRequest.current) return
      const nextTiers = tierResponse.result || []
      rememberForm(programResponse.result, nextTiers)
      setProgram(programResponse.result)
      setTiers(nextTiers)
      setReferrals(listResponse.result || [])
      setPagination(listResponse.pagination || null)
    } catch (loadError) {
      if (requestId !== listRequest.current) return
      if ((loadError.codes || []).includes('referral_program.not_found')) {
        rememberForm(null, [])
        setProgram(null)
        setTiers([])
        setReferrals([])
        setPagination(null)
        setListError(null)
        setError(null)
        return
      }
      setListError(spokenReferralError(loadError.message, t))
    } finally {
      if (requestId === listRequest.current) setLoading(false)
    }
  }, [ordering.root, page, pageSize, search, status, token])

  useEffect(() => {
    if (token) load(page, pageSize)
  }, [token, page, pageSize, load])

  useEffect(() => {
    if (errorCodes.length === 0) return
    const live = new Set(referralActivationErrors(program))
    const next = errorCodes.filter((code) => live.has(code))
    if (next.length === errorCodes.length) return
    setErrorCodes(next)
    if (next.length === 0) {
      setError(null)
      setErrorAction(null)
    }
  }, [program, errorCodes])

  const closeReferral = () => {
    openDetailId.current = null
    detailRequest.current += 1
    setSelectedId(null)
    setDetail(null)
    setReason('')
  }

  const selectReferral = async (id, options = {}) => {
    if (!options.refresh && openDetailId.current === id) return
    openDetailId.current = id
    const requestId = ++detailRequest.current
    setSelectedId(id)
    setReason('')
    setDetail(null)
    try {
      const response = await loadReferral({ root: ordering.root, token, id })
      if (requestId !== detailRequest.current) return
      setDetail(response.result)
    } catch (detailError) {
      if (requestId !== detailRequest.current) return
      if (openDetailId.current === id) openDetailId.current = null
      setError(spokenReferralError(detailError.message, t))
      setErrorAction(null)
    }
  }

  const persist = async () => {
    const cleanParticipant = (participant = {}, role) => {
      const rewardType = participant.reward_type || null
      return {
        reward_type: rewardType,
        value: participant.value === '' || participant.value === null ? null : Number(participant.value),
        value_kind: valueKindFor(rewardType, participant.value_kind || 'amount'),
        minimum_subtotal: participant.minimum_subtotal === '' || participant.minimum_subtotal === null ? null : Number(participant.minimum_subtotal),
        delivery_event: deliveryEventFor(role, rewardType),
        expires_in_days: participant.expires_in_days === '' || participant.expires_in_days === null ? null : Number(participant.expires_in_days),
        ...(role === 'invitee' ? { eligibility: participant.eligibility || null } : {})
      }
    }
    const saved = await saveReferralProgram({
      root: ordering.root,
      token,
      body: {
        coupon_mode: program.coupon_mode,
        max_discount_returns: Number(program.max_discount_returns),
        extra_invite_every_orders: extraInviteEveryOrders(program.extra_invite_every_orders),
        extra_invites_granted: clampInviteGrant(program.extra_invites_granted),
        participants: {
          inviter: cleanParticipant(program.participants?.inviter, 'inviter'),
          invitee: cleanParticipant(program.participants?.invitee, 'invitee')
        }
      }
    })
    const savedTiers = await saveReferralTiers({
      root: ordering.root,
      token,
      tiers: tiers.map((tier, index) => ({
        position: index + 1,
        completed_orders_required: Number(tier.completed_orders_required),
        invites_granted: clampInviteGrant(tier.invites_granted)
      }))
    })
    const nextTiers = savedTiers.result || []
    rememberForm(saved.result, nextTiers)
    setProgram(saved.result)
    setTiers(nextTiers)
    return saved.result
  }

  const run = async (action, work) => {
    if (pendingRef.current) return
    pendingRef.current = action
    setPending(action)
    try {
      await work()
    } finally {
      pendingRef.current = null
      setPending(null)
    }
  }

  const startDraft = () => run('draft', async () => {
    setError(null)
    setErrorCodes([])
    setErrorAction(null)
    try {
      const saved = await saveReferralProgram({ root: ordering.root, token, body: {} })
      rememberForm(saved.result, [])
      setProgram(saved.result)
      setTiers([])
      setReferrals([])
      setPagination(null)
      setTab('configuration')
    } catch (startError) {
      const presented = referralFailure(startError.message, startError.codes, t)
      setError(presented.message)
      setErrorCodes(presented.codes)
      setErrorAction(null)
    }
  })

  const save = () => run('save', async () => {
    const blocked = referralSaveErrors(program)
    if (blocked.length > 0) {
      setError(null)
      setErrorCodes(blocked)
      setErrorAction(null)
      return
    }
    setError(null)
    setErrorCodes([])
    setErrorAction(null)
    try {
      const saved = await persist()
      const status = saved?.status ?? program.status
      showToast(ToastType.Success, status === 'active'
        ? t('REFERRAL_CHANGES_SAVED', 'Changes saved')
        : t('REFERRAL_DRAFT_SAVED', 'Draft saved'))
    } catch (saveError) {
      const presented = referralFailure(saveError.message, saveError.codes, t)
      setError(presented.message)
      setErrorCodes(presented.codes)
      setErrorAction(null)
      if (presented.message) showToast(ToastType.Error, presented.message)
    }
  })

  const activate = () => {
    const live = referralActivationErrors(program)
    if (live.length > 0) {
      setError(null)
      setErrorCodes(live)
      setErrorAction(null)
      return
    }
    return run('activate', async () => {
      setError(null)
      setErrorCodes([])
      setErrorAction(null)
      try {
        await persist()
        const response = await activateReferralProgram({ root: ordering.root, token })
        setProgram(response.result)
        showToast(ToastType.Success, t('REFERRAL_ACTIVATED', 'Referral program activated'))
      } catch (activateError) {
        const presented = referralFailure(activateError.message, activateError.codes, t)
        setError(presented.message)
        setErrorCodes(presented.codes)
        setErrorAction(null)
        if (presented.message) showToast(ToastType.Error, presented.message)
      }
    })
  }

  const deactivate = () => run('deactivate', async () => {
    setError(null)
    setErrorCodes([])
    setErrorAction(null)
    try {
      const response = await deactivateReferralProgram({ root: ordering.root, token })
      rememberForm(response.result, tiers)
      setProgram(response.result)
      showToast(ToastType.Success, t('REFERRAL_DEACTIVATED', 'Referral program turned off'))
    } catch (deactivateError) {
      const presented = referralFailure(deactivateError.message, deactivateError.codes, t)
      setError(presented.message)
      setErrorCodes(presented.codes)
      setErrorAction('deactivate')
    }
  })

  const submitReturn = async () => {
    const reward = returnableReward(detail?.rewards)
    if (!reward) return
    return run('return', async () => {
      setError(null)
      setErrorAction(null)
      try {
        await returnReferralDiscount({
          root: ordering.root,
          token,
          rewardId: reward.id,
          reason: reason.trim()
        })
        showToast(ToastType.Success, t('REFERRAL_RETURNED', 'Discount returned'))
        setReason('')
        await selectReferral(selectedId, { refresh: true })
      } catch (returnError) {
        const capReached = (returnError.codes || []).includes('referral_return.cap_reached')
        setError(capReached
          ? t('REFERRAL_RETURN_CAP', 'Maximum restore limit reached for this discount.')
          : spokenReferralError(returnError.message, t))
        setErrorCodes(returnError.codes || [])
        setErrorAction(null)
      }
    })
  }

  const changeParticipant = (role, field, value) => {
    setProgram((current) => {
      const previous = current.participants?.[role] || emptyParticipant()
      const next = { ...previous, [field]: value }
      if (field === 'reward_type') {
        next.delivery_event = deliveryEventFor(role, value)
        next.value_kind = valueKindFor(value, next.value_kind)
      }
      return {
        ...current,
        participants: { ...current.participants, [role]: next }
      }
    })
  }

  return (
    <UIComponent
      {...props}
      tab={tab}
      onTab={setTab}
      program={program}
      tiers={tiers}
      referrals={referrals}
      pagination={pagination}
      page={page}
      pageSize={pageSize}
      onPage={setPage}
      onPageSize={(size) => {
        const next = Number(size)
        if (!Number.isInteger(next) || next < 1 || next > 50 || next === pageSize) return
        setPage(1)
        setPageSize(next)
      }}
      selectedId={selectedId}
      detail={detail}
      reason={reason}
      onReason={setReason}
      search={search}
      onSearch={(value) => {
        setSearch(value)
        setPage(1)
      }}
      status={status}
      onStatus={(value) => {
        setStatus(value || '')
        setPage(1)
      }}
      loading={loading}
      pending={pending}
      dirty={referralFormSnapshot(program, tiers) !== savedForm.current}
      error={error}
      listError={listError}
      onRetry={() => load()}
      errorCodes={errorCodes}
      errorAction={errorAction}
      activationErrors={referralActivationErrors(program)}
      onChangeProgram={(field, value) => setProgram((current) => ({ ...current, [field]: value }))}
      onChangeParticipant={changeParticipant}
      onChangeTier={(index, value) => setTiers((current) => updateTierOrders(current, index, value))}
      onChangeTierGrant={(index, value) => setTiers((current) => updateTierGrant(current, index, value))}
      onAddTier={() => setTiers((current) => [...current, { position: current.length + 1, completed_orders_required: nextTierOrders(current), invites_granted: 1 }])}
      onRemoveTier={(index) => setTiers((current) => current.filter((_, position) => position !== index))}
      onStartDraft={startDraft}
      onSave={save}
      onActivate={activate}
      onDeactivate={deactivate}
      onSelect={selectReferral}
      onClose={closeReferral}
      onReturn={submitReturn}
    />
  )
}
