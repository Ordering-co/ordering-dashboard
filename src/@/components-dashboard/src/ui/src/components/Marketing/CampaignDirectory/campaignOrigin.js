// Where a campaign came from: written by a person in the Dashboard (`manual`) or created by the AI assistant (`ai`). The API owns the
// field: it is read-only for the client and the only thing the client does with it is filter the list by it and mark the AI ones.

/** The two origins the API stores, in the order the Origin pill lists them. */
export const ORIGINS = ['manual', 'ai']

const ORIGIN_LABELS = {
  manual: (t) => t('CAMPAIGNS_ORIGIN_MANUAL', 'Manual'),
  ai: (t) => t('CAMPAIGNS_ORIGIN_AI', 'AI')
}

/** The label of an origin for a pill, a chip and a filter option; the raw value when the API sends one this build does not know. */
export const originLabel = (t, id) => (
  Object.prototype.hasOwnProperty.call(ORIGIN_LABELS, id) ? ORIGIN_LABELS[id](t) : String(id ?? '—')
)

/** The options of the Origin pill, as `{ id, name }` for ChecklistPopover. */
export const originOptions = (t) => ORIGINS.map(id => ({ id, name: originLabel(t, id) }))

/** True for a campaign the AI assistant created. A manual campaign, a record without the field and an unknown origin are not marked. */
export const isAiCampaign = (campaign) => campaign?.origin === 'ai'
