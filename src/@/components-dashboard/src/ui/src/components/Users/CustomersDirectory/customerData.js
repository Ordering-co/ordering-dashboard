// redesign UC-B2 (decisions 5, 7): what the customers table, its cards and the dialogs read out of a user.
// No React, no network: plain functions over the user the list controller already gives (`wallets`, `orders_count`, …).

import { phoneOf, userFullName } from '../../../../../utils/userContact'

// redesign BO-B2 (a): the name and phone readers moved to `C/utils/userContact` (the business owners list shares them);
// the customers keep their import path and their «No name» fallback here.
export { phoneOf }

// «Name Lastname»; with both empty, the translated «No name» (a row never paints an empty title)
export const customerName = (user, t) => userFullName(user) || t('CUSTOMERS_NO_NAME', 'No name')

// `type` is 'cash' or 'credit_point'; the wallet object, or null
export const walletOf = (user, type) => (Array.isArray(user?.wallets) ? user.wallets.find(wallet => wallet?.type === type) : null) ?? null

// The existing customers table includes its cash column independently of the profile's wallet settings.
export const isCashWalletOn = () => true

export const getCustomerWalletAvailability = (configs, walletConfigReady) => {
  if (!walletConfigReady) return null
  const enabled = configs?.cash_wallet?.value === true && configs?.wallet_enabled?.value === '1'
  return {
    cash: enabled && configs?.wallet_cash_enabled?.value === '1',
    points: enabled && configs?.wallet_credit_point_enabled?.value === '1'
  }
}
