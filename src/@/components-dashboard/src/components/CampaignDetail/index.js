import React, { useEffect, useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import { useSession } from '../../contexts/SessionContext'
import { useApi } from '../../contexts/ApiContext'
import { useLanguage } from '../../contexts/LanguageContext'
import { useToast, ToastType } from '../../contexts/ToastContext'
import { CONFIG_CATEGORIES_VERSION } from '../../utils'
import { businessesBody, businessesKey, cleanConditions } from '../../utils/campaignAudience'

const categoryHideList = ['cloudinary', 'tookan', 'order_messages', 'others']
const configHideList = [
  'search_by_address',
  'distance_unit_km',
  'pickup',
  'orders_metafields_strategy',
  'order_validate',
  'time_format',
  'driver_close_distance',
  'lazy_load_products_when_necessary',
  'advanced_business_search_enabled'
]

// The lists the audience pickers read: where each one lives, and what is asked of it. Only the fields a picker shows are asked for (a
// delivery zone also carries its map, which a project with thousands of zones must not send to a dropdown).
const OPTION_SOURCES = {
  business: { path: 'business', query: 'mode=dashboard&params=id,name,slug' },
  product: { path: 'products', query: 'params=id,name,category,business' },
  category: { path: 'categories', query: 'params=id,name,business' },
  zone: { path: 'delivery_zones', query: 'params=id,name' },
  loyalty_level: { path: 'loyalty_levels', query: 'params=id,name', local: true }
}

// The second line of an option: the business a product or a category belongs to
const optionSecondary = (kind, item) => {
  if (kind === 'product') return item?.category?.business?.name ?? null
  if (kind === 'category') return item?.business?.name ?? null
  return null
}

const readContactData = (value) => {
  try {
    const data = typeof value === 'string' ? JSON.parse(value) : value
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
  } catch {
    return {}
  }
}

export const CampaignDetail = (props) => {
  const {
    campaign,
    campaignId,
    campaignList,
    UIComponent,
    handleSuccessUpdateCampaign,
    handleSuccessAddCampaign,
    handleSuccessDeleteCampaign
  } = props

  const [, t] = useLanguage()
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [, { showToast }] = useToast()

  const [campaignState, setCampaignState] = useState({ campaign, loading: !campaign, error: null })
  const [formState, setFormState] = useState({ loading: false, changes: {}, error: null })
  const [isAddMode, setIsAddMode] = useState(false)
  const [audienceState, setAudienceState] = useState({ loading: false, audience: 0, error: null })
  const [categoryList, setCategoryList] = useState({ loading: false, categories: [], error: null })
  const [contactState, setContactState] = useState({ loading: false, changes: {}, error: null })
  const savedContactData = campaignState.campaign?.contact_data
  // A write response or older record can carry the same contact data as a JSON string.
  const savedContact = useMemo(() => readContactData(savedContactData), [savedContactData])
  const contactDraft = isAddMode ? formState.changes : contactState.changes
  const contactType = contactDraft.contact_type ?? campaignState.campaign?.contact_type ?? ''
  const contactData = isAddMode
    ? contactDraft.contact_data ?? {}
    : { ...savedContact, ...contactDraft.contact_data }

  /**
   * Clean formState
   */
  const cleanFormState = () => setFormState({ loading: false, changes: {} })

  /**
   * Update credential data
   * @param {EventTarget} e Related HTML event
   */
  const handleChangeInput = (e) => {
    setFormState({
      ...formState,
      changes: { ...formState.changes, [e.target.name]: e.target.value }
    })
  }

  /**
   * Update credential data
   * @param {EventTarget} e Related HTML event
   */
  const handleChangeContactData = (e) => {
    handleChangeParentContact(e.target.name, e.target.value)
  }

  /**
 * Update credential data
 * @param {EventTarget} e Related HTML event
 */
  const handleChangeParentContact = (name, value) => {
    setFormState(state => ({
      ...state,
      changes: {
        ...state.changes,
        contact_data: { ...state.changes.contact_data, [name]: value }
      }
    }))
  }

  /**
   * Update parameter data
   * @param {string} key parameters to change
   * @param {string} value parameters to change
   */
  const handleChangeItem = (key, value) => {
    const changes = { ...formState.changes, [key]: value }
    if (key === 'scheduled_at') {
      changes.status = value ? 'scheduled' : 'pending'
    }

    setFormState({
      ...formState,
      changes
    })
  }

  /**
   * Update several parameters in ONE state write (this handler closes over the state of the last render, so two calls in a row would
   * keep only the last one). Used where a choice owns more than a key: the audience type with its rules, the business limit with its mode.
   * @param {Object} patch keys to change
   */
  const handleChangeItems = (patch) => {
    setFormState(state => ({ ...state, changes: { ...state.changes, ...patch } }))
  }

  /**
   * Update parameter data
   * @param {string} name parameters to change
   * @param {string} value parameters to change
   */
  const handleChangeType = (name, value) => {
    if (isAddMode) {
      handleChangeItem(name, value)
      return
    }
    setContactState(state => ({ ...state, changes: { ...state.changes, [name]: value } }))
  }

  /**
   * Method to remove the key of changes
   * @param {String} key
   */
  const handleRemoveKey = (key) => {
    const _changes = { ...formState?.changes }
    delete _changes[key]
    setFormState({
      ...formState,
      changes: _changes
    })
  }

  /**
   * Default fuction for recovery action workflow
   */
  const handleUpdateClick = async () => {
    try {
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setFormState({ ...formState, loading: true, error: null })
      const changes = { ...formState?.changes }
      for (const key in changes) {
        if ((typeof changes[key] === 'object' && changes[key] !== null) || Array.isArray(changes[key])) {
          changes[key] = JSON.stringify(changes[key])
        }
      }
      if (changes?.conditions) delete changes.conditions
      const requestOptions = {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(changes)
      }

      const response = await fetch(`${ordering.root}/marketing_campaigns/${campaign.id}`, requestOptions)
      const content = await response.json()

      if (!content.error) {
        // A General response can arrive after a newer Content save.
        const applyGeneralResult = current => changes.contact_data === undefined && current?.contact_data !== undefined
          ? { ...content.result, contact_data: current.contact_data }
          : content.result
        setCampaignState(state => ({ ...state, campaign: applyGeneralResult(state.campaign) }))
        setFormState({ ...formState, loading: false, error: null, changes: {} })
        if (handleSuccessUpdateCampaign) {
          const updatedCampaigns = campaignList?.campaigns.filter(_action => {
            if (_action.id === campaign.id) {
              Object.assign(_action, applyGeneralResult(_action))
            }
            return true
          })
          handleSuccessUpdateCampaign(updatedCampaigns)
        }
        cleanFormState()
        showToast(ToastType.Success, t('CAMPAIGN_SAVED', 'Campaign saved'))
      } else {
        setFormState({
          ...formState,
          loading: false,
          error: content.result
        })
      }
    } catch (err) {
      setFormState({
        ...formState,
        loading: false,
        error: err.message
      })
    }
  }

  /**
   * Method to add new campaign from API
   */
  const handleAddCampaign = async (overrides) => {
    try {
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setFormState({ ...formState, loading: true, error: null })

      // redesign CA-B1 (M-CA12, M-CA13): overrides win over the form for this request only; an `undefined` value
      // stays undefined through the loop below and JSON.stringify drops the key from the body
      const changes = { ...formState?.changes, ...(overrides || {}) }

      // The API validates a key that is present as null, so the conditions travel as clean copies (the form keeps its own rows), and the
      // business limit travels as an array, only when there is one: «all businesses» sends neither key
      const businesses = businessesBody(changes.businesses, changes.exclude_businesses)
      delete changes.businesses
      delete changes.exclude_businesses
      if (Array.isArray(changes.conditions)) changes.conditions = cleanConditions(changes.conditions)

      for (const key in changes) {
        if ((typeof changes[key] === 'object' && changes[key] !== null) || Array.isArray(changes[key])) {
          changes[key] = JSON.stringify(changes[key])
        }
      }
      Object.assign(changes, businesses)

      const requestOptions = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(changes)
      }

      const response = await fetch(`${ordering.root}/marketing_campaigns`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        setFormState({ ...formState, loading: false, error: null })
        handleSuccessAddCampaign && handleSuccessAddCampaign(content.result)
        showToast(ToastType.Success, t('CAMPAIGN_ADDED', 'Campaign added'))
        props.onClose && props.onClose()
        return { ok: true, error: null, result: content.result }
      } else {
        setFormState({
          ...formState,
          loading: false,
          error: content.result
        })
        // `error_codes` says WHICH refusal it is (a rule, the audience, too many customers…); `result` is the text to show
        return { ok: false, error: content.result, error_codes: Array.isArray(content.error_codes) ? content.error_codes : [] }
      }
    } catch (err) {
      setFormState({
        ...formState,
        loading: false,
        error: err.message
      })
      return { ok: false, error: err.message, error_codes: [] }
    }
  }

  /**
   * Method to delete a campaign
   */
  const handleDeleteCampaign = async () => {
    try {
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setFormState({ ...formState, loading: true, error: null })
      const requestOptions = {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const response = await fetch(`${ordering.root}/marketing_campaigns/${campaign.id}`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        handleSuccessDeleteCampaign && handleSuccessDeleteCampaign(campaign.id)
        showToast(ToastType.Success, t('CAMPAIGN_DELETED', 'Campaign deleted'))
        setFormState({ ...formState, loading: false, error: null })
        props.onClose && props.onClose()
        return { ok: true, error: null }
      } else {
        setFormState({
          ...formState,
          loading: false,
          error: content.result
        })
        return { ok: false, error: content.result }
      }
    } catch (err) {
      setFormState({
        ...formState,
        loading: false,
        error: err.message
      })
      return { ok: false, error: err.message }
    }
  }

  /**
   * Method to delete a campaign
   */
  const handleDeleteCondition = async (conditionId) => {
    try {
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setFormState({ ...formState, loading: true, error: null })
      const requestOptions = {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const response = await fetch(`${ordering.root}/marketing_campaigns/${campaign.id}/conditions/${conditionId}`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        showToast(ToastType.Success, t('CONDITION_DELETED', 'Condition deleted'))
        setFormState({ ...formState, loading: false, error: null })
        if (handleSuccessUpdateCampaign) {
          const updatedCampaigns = campaignList?.campaigns.map(_action => {
            if (_action.id === campaign.id) {
              const conditions = _action.conditions.filter(item => item.id !== content.result.id)
              return {
                ..._action,
                conditions
              }
            }
            return _action
          })
          handleSuccessUpdateCampaign(updatedCampaigns)
        }
        const updatedConditions = campaignState?.campaign?.conditions.filter(item => item.type !== content?.result?.type)
        setCampaignState({
          ...campaignState,
          campaign: {
            ...campaignState?.campaign,
            conditions: updatedConditions
          }
        })
      } else {
        setFormState({
          ...formState,
          loading: false,
          error: content.result
        })
      }
    } catch (err) {
      setFormState({
        ...formState,
        loading: false,
        error: err.message
      })
    }
  }

  /**
   * Method to get audience from API
   */
  const getAudience = async (conditions, contactType, limit = {}) => {
    try {
      // Nothing to count without a list of conditions (the panel mounts before the campaign is loaded): no request, as before
      if (!Array.isArray(conditions)) throw new TypeError('The conditions are not a list')
      setAudienceState({ ...audienceState, loading: true })

      // Copies, never the rows of the form; the business limit travels as an array and only when there is one
      const changes = {
        conditions: JSON.stringify(cleanConditions(conditions)),
        contact_type: contactType,
        ...businessesBody(limit.businesses, limit.excludeBusinesses)
      }

      const requestOptions = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(changes)
      }

      const response = await fetch(`${ordering.root}/marketing_campaigns/audience`, requestOptions)
      const content = await response.json()
      if (!content.error) {
        setAudienceState({
          ...audienceState,
          loading: false,
          error: null,
          audience: content?.result,
          pagination: content?.pagination
        })
      } else {
        setAudienceState({
          ...audienceState,
          loading: false,
          error: content.result
        })
      }
    } catch (err) {
      setAudienceState({
        ...audienceState,
        loading: false,
        error: err.message
      })
    }
  }

  /**
   * One page of a list an audience rule picks from (a business, a product, a category, a delivery zone, a loyalty level), matched by
   * name. It keeps no state: the picker owns what it shows. Resolves `{ ok, items, total, error }`, never throws.
   * @param {string} kind business | product | category | zone | loyalty_level
   * @param {Object} options { search, page, pageSize }
   */
  const getAudienceOptions = async (kind, { search = '', page = 1, pageSize = 20 } = {}) => {
    const source = Object.prototype.hasOwnProperty.call(OPTION_SOURCES, kind) ? OPTION_SOURCES[kind] : null
    if (!source) return { ok: false, items: [], total: 0, error: [`Unknown list: ${kind}`] }
    try {
      const needle = String(search ?? '').trim()
      // A short list (the loyalty levels) is read whole and matched here; the others are paged by the API
      const query = [source.query]
      if (!source.local) {
        query.push(`page=${page}`, `page_size=${pageSize}`)
        if (needle) {
          const where = { conditions: [{ attribute: 'name', value: { condition: 'ilike', value: encodeURI(`%${needle}%`) } }], conector: 'AND' }
          query.push(`where=${JSON.stringify(where)}`)
        }
      }
      const response = await fetch(`${ordering.root}/${source.path}?${query.join('&')}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
      })
      const content = await response.json()
      if (content.error) return { ok: false, items: [], total: 0, error: content.result }
      let items = (Array.isArray(content.result) ? content.result : [])
        .filter(item => item && item.id !== null && item.id !== undefined)
        .map(item => ({ id: item.id, name: String(item.name ?? `#${item.id}`), secondary: optionSecondary(kind, item) }))
      if (source.local && needle) {
        const lower = needle.toLocaleLowerCase()
        items = items.filter(item => item.name.toLocaleLowerCase().includes(lower))
      }
      const total = source.local ? items.length : Number(content.pagination?.total ?? items.length)
      return { ok: true, items, total, error: null }
    } catch (err) {
      return { ok: false, items: [], total: 0, error: [err.message] }
    }
  }

  /**
   * Method to get parent categoryid
   */
  const getParentCategory = async () => {
    try {
      setCategoryList({ ...categoryList, loading: true })
      const requestOptions = {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }

      const filterConditons = []
      filterConditons.push({ attribute: 'key', value: 'key_pro' })

      const functionFetch = `${ordering.root}/config_categories?version=${CONFIG_CATEGORIES_VERSION}&where=${JSON.stringify(filterConditons)}`

      const response = await fetch(functionFetch, requestOptions)
      const { error, result } = await response.json()

      if (!error && result.length > 0) {
        getConfigList(result[0].id)
      } else {
        setCategoryList({
          ...categoryList,
          loading: false,
          error: result
        })
      }
    } catch (err) {
      setCategoryList({
        ...categoryList,
        loading: false,
        error: err
      })
    }
  }

  /**
   * Method to get Configration List
   */
  const getConfigList = async (id) => {
    try {
      setCategoryList({ ...categoryList, loading: true })
      const requestOptions = {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }

      const filterConditons = []
      filterConditons.push({ attribute: 'parent_category_id', value: parseInt(id) })

      const functionFetch = `${ordering.root}/config_categories?version=${CONFIG_CATEGORIES_VERSION}&orderBy=rank&where=${JSON.stringify(filterConditons)}`

      const response = await fetch(functionFetch, requestOptions)
      const { error, result } = await response.json()

      if (!error) {
        const _result = result.filter(setting => !categoryHideList.includes(setting.key)).map(setting => {
          const configs = setting.configs?.filter(config => !configHideList.includes(config.key)).sort((a, b) => (a.rank * 1 > b.rank * 1) ? 1 : -1)
          return {
            ...setting,
            configs: [...configs]
          }
        })
        setCategoryList({
          ...categoryList,
          loading: false,
          categories: _result
        })
      } else {
        setCategoryList({
          ...categoryList,
          loading: true,
          error: result
        })
      }
    } catch (err) {
      setCategoryList({
        ...categoryList,
        loading: false,
        error: err
      })
    }
  }

  const handleUpdateCategoryList = (categories) => {
    setCategoryList({
      ...categoryList,
      categories
    })
  }

  const getCampaign = async () => {
    try {
      setCampaignState({
        ...campaignState,
        loading: true
      })
      const requestOptions = {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
      const functionFetch = `${ordering.root}/marketing_campaigns/${campaignId}`
      const response = await fetch(functionFetch, requestOptions)
      const { result, error } = await response.json()
      if (!error) {
        setCampaignState({
          loading: false,
          campaign: result,
          error: null
        })
      } else {
        setCampaignState({
          ...campaignState,
          loading: false,
          error: result
        })
      }
    } catch (error) {
      setCampaignState({
        ...campaignState,
        loading: false,
        error: [error.message]
      })
    }
  }

  /**
   * Update credential data
   * @param {EventTarget} e Related HTML event
   */
  const handleChangeData = (e) => {
    handleChangeContact(e.target.name, e.target.value)
  }

  /**
 * Update credential data
 */
  const handleChangeContact = (name, value) => {
    if (isAddMode) {
      handleChangeParentContact(name, value)
      return
    }

    setContactState(state => ({
      ...state,
      changes: {
        ...state.changes,
        contact_data: { ...state.changes.contact_data, [name]: value }
      }
    }))
  }

  /**
   * Default fuction for recovery action workflow
   */
  const handleUpdateContact = async () => {
    const sentEdits = contactState.changes.contact_data
    const id = campaignState.campaign?.id
    try {
      setContactState(state => ({ ...state, loading: true }))

      // The API replaces contact_data as a whole, so send the saved fields and the edits together.
      const changes = { contact_data: JSON.stringify(contactData) }
      const requestOptions = {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(changes)
      }

      const response = await fetch(`${ordering.root}/marketing_campaigns/${id}`, requestOptions)
      const content = await response.json()

      if (response.ok && !content.error) {
        const savedData = content.result?.contact_data ?? contactData
        setCampaignState(state => ({
          ...state,
          campaign: { ...state.campaign, contact_data: savedData }
        }))
        setContactState(state => {
          // An input can change while the request is pending. Clear only the edits sent with it.
          const remainingEdits = Object.entries(state.changes.contact_data ?? {})
            .filter(([name, value]) => value !== sentEdits?.[name])
          return {
            ...state,
            loading: false,
            error: null,
            changes: { ...state.changes, contact_data: Object.fromEntries(remainingEdits) }
          }
        })
        if (handleSuccessUpdateCampaign) {
          const updatedCampaigns = campaignList?.campaigns.filter(_campaign => {
            if (_campaign.id === id) {
              _campaign.contact_data = savedData
            }
            return true
          })
          handleSuccessUpdateCampaign(updatedCampaigns)
        }
        showToast(ToastType.Success, t('CAMPAIGN_SAVED', 'Campaign saved'))
      } else {
        setContactState(state => ({ ...state, loading: false, error: content.result || true }))
      }
    } catch (err) {
      setContactState(state => ({ ...state, loading: false, error: err?.message || true }))
    }
  }

  useEffect(() => {
    if (Object.keys(campaign).length === 0) {
      if (campaignId) {
        setIsAddMode(false)
        cleanFormState()
        getCampaign()
      } else {
        setIsAddMode(true)
        setFormState({
          ...formState,
          changes: {
            enabled: true,
            conditions: [],
            status: 'pending'
          }
        })
        setCampaignState({
          loading: false,
          campaign: {},
          error: null
        })
      }
    } else {
      setIsAddMode(false)
      cleanFormState()
      setCampaignState({
        ...campaignState,
        campaign
      })
    }
  }, [campaign, campaignId])

  // The business limit of a saved campaign rides on the same request as its conditions: both arrive in the one response, so it adds no run
  const savedLimit = { businesses: campaignState?.campaign?.businesses, excludeBusinesses: campaignState?.campaign?.exclude_businesses }
  const savedLimitKey = businessesKey(savedLimit.businesses, savedLimit.excludeBusinesses)
  useEffect(() => {
    getAudience(campaignState?.campaign?.conditions, campaignState?.campaign?.contact_type, savedLimit)
  }, [JSON.stringify(campaignState?.campaign?.conditions), savedLimitKey])

  // What the form limits the audience to (`businesses` / `exclude_businesses`); empty while it is «all businesses»
  const draftLimitKey = businessesKey(formState?.changes?.businesses, formState?.changes?.exclude_businesses)
  useEffect(() => {
    if (!isAddMode || !formState?.changes?.conditions) return
    const contactType = formState?.changes?.contact_type || campaignState?.campaign?.contact_type
    if (formState?.changes?.conditions?.length > 0 && contactType) {
      getAudience(formState?.changes?.conditions, contactType, {
        businesses: formState?.changes?.businesses,
        excludeBusinesses: formState?.changes?.exclude_businesses
      })
    }
    // redesign (row 56 Q-P3): the channel is a dependency too, so changing it with rules set recounts the audience
  }, [JSON.stringify(formState?.changes?.conditions), formState?.changes?.contact_type, draftLimitKey])

  useEffect(() => {
    getParentCategory()
  }, [])

  useEffect(() => {
    setContactState({ loading: false, changes: {}, error: null })
  }, [campaignState.campaign?.id])

  return (
    <>
      {
        UIComponent && (
          <UIComponent
            {...props}
            isAddMode={isAddMode}
            audienceState={audienceState}
            campaignState={campaignState}
            contactState={{ ...contactState, changes: { contact_type: contactType, contact_data: contactData } }}
            formState={formState}
            handleChangeItem={handleChangeItem}
            handleChangeItems={handleChangeItems}
            getAudienceOptions={getAudienceOptions}
            handleChangeType={handleChangeType}
            handleChangeData={handleChangeData}
            handleChangeContact={handleChangeContact}
            handleUpdateContact={handleUpdateContact}
            handleChangeInput={handleChangeInput}
            handleAddCampaign={handleAddCampaign}
            handleDeleteCampaign={handleDeleteCampaign}
            handleUpdateClick={handleUpdateClick}
            handleRemoveKey={handleRemoveKey}
            handleChangeContactData={handleChangeContactData}
            handleChangeParentContact={handleChangeParentContact}
            setCampaignState={setCampaignState}
            handleDeleteCondition={handleDeleteCondition}
            categoryList={categoryList}
            handleUpdateCategoryList={handleUpdateCategoryList}
          />
        )
      }
    </>
  )
}

CampaignDetail.propTypes = {
  /**
   * UI Component, this must be containt all graphic elements and use parent props
   */
  UIComponent: PropTypes.elementType
}
