// the API reports a referral discount on order.summary.referral ({ name, role, amount, applied })
// and adds it into summary.discount. The bill shows it on its own «Referral discount» row and keeps
// only the rest (coupon or offer) on «Discount». Without an applied referral the split is a no-op.
export const getReferralDiscountSplit = (order) => {
  const discount = Number(order?.summary?.discount ?? order?.discount ?? 0) || 0
  const referral = order?.summary?.referral
  const amount = Number(referral?.amount ?? 0) || 0
  const referralAmount = referral?.applied && amount > 0 ? amount : 0
  const otherDiscount = Math.max(0, Math.round((discount - referralAmount) * 100) / 100)
  return { referralAmount, otherDiscount: referralAmount ? otherDiscount : discount }
}
