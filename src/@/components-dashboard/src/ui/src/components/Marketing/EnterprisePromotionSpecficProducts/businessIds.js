// redesign (create-flow dead end 5): the businesses a condition can pick from are the ones the offer has NOW, saved or staged
// (`selectedBusinessIds`; main read only the saved record, so a business chosen and not yet saved never showed up). A host that does not pass
// `selectedBusinessIds` keeps main's rule: the saved record, or the staged list of a new offer.
export const businessIdsOf = ({ selectedBusinessIds, promotionState, formState }) => {
  if (Array.isArray(selectedBusinessIds)) return selectedBusinessIds
  if (Object.keys(promotionState?.promotion ?? {}).length) {
    return promotionState.promotion.businesses?.reduce((ids, business) => [...ids, business.id], []) ?? []
  }
  return formState?.changes?.businesses ? [...formState.changes.businesses] : []
}
