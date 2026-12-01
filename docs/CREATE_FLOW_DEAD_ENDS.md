# Create-flow dead ends

## What a dead end is

A create/add form (page, side panel, modal, wizard) needs another object to exist first
(a brand, store, delivery zone, category, product, driver, driver group/company, tax,
customer, etc.). The rule we want everywhere: **never show a text with no action** when
that dependency is missing. Instead:

- Create the missing dependency in place (a quick-create dialog, or a "Create" row inside
  the select) with the draft intact and the new item selected afterwards, or
- Link out to where it's created and bring the person back with the draft intact
  (link-and-return), or
- If the reason is a missing permission, say so explicitly instead of showing an empty list.

## Method

Searched `src/@/components-dashboard/src/ui/src/components/**` and
`src/@/components-dashboard/src/components/**` for create/add forms (`CREATE`, `ADD_`,
`isAdd`, `?add=1`, create handlers) and, inside them, for selectors fed by lists and for
empty-list copy (`There are no…`, `No … yet`, `… not found`, `NotFoundSource`, empty
`<option>` lists, `disabled={!…length}`). Each row below was confirmed by reading the
component (cited as `file:line`); a row marked Probable needs a live check in the
browser, with the reason given in its row. The four scenarios called out for focused review
(store without a delivery zone, product without a category, promotion/campaign without
stores or products, driver without a driver group/company, custom order without
stores/customers) were checked one by one; results are split between the dead-ends table
and "Checked and fine" below.

Keep this inventory current as each flow changes.

## Dead ends

| # | Flow (menu path) | Route | Blocks at | Missing dependency | Current behavior (file:line) | Proposal | Priority | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | Connect › WhatsApp bots › Add WhatsApp bot | `/connect/whatsapp-bots` | Brand field | Brand | Shows only `t('WHATSAPP_BOT_NO_BRANDS', 'There are no brands yet.')`, no link | link-and-return to Brands | P1 | Resolved |
| 2 | Delivery › Driver groups › Add group, Businesses section | `/delivery/drivers-groups?add=1` | Businesses picker (required: "Select at least one business") | Store/business | With no stores, the earlier flow offered Add new store and kept the draft in the tab, but the operator had to reopen the group form after creating the store. | Link and return to the draft, with the new store selected | P1 | Resolved |
| 3 | Delivery › Driver groups › Edit group › Businesses tab | `/delivery/drivers-groups?id=<id>&tab=businesses` | Businesses picker | Store/business | the earlier flow offered Add new store from a clean edit panel, but the operator had to find the same group and reopen Businesses after creating the store. | Link and return to the same group and tab, with the new selection ready to save | P2 | Resolved |
| 4 | Delivery › Drivers › [driver] › Driver group tab | `/delivery/drivers-list` (`DriverPanel.jsx` case `driver_group` → `DriverGroupSetting`) | Group list | Driver group | `DriverGroupSetting/index.js` maps `filteredGroups`; with 0 groups nothing renders at all — no text, no link | at minimum an empty-state message; ideally link-and-return to Driver groups | P2 | Confirmed |
| 5 | Marketing › Promotions (enterprise) › condition "Products" | `/marketing/promotions-enterprise` (`EnterprisePromotionSpecficProducts/index.js:93-116`) | Product picker inside the condition modal | The promotion must already have ≥1 business selected | Shows `t('SELECT_BUSINESS_BEFORE_PRODUCT', 'Please select a business before selecting your products.')`, no link back to the Businesses step | link back to the Businesses condition/step from inside the modal | P2 | Resolved: the empty state now has a «Choose businesses» button that goes to the Businesses section, and «Back to …» reopens the condition with the draft intact. |
| 6 | Marketing › Promotion journeys › product picker | within `/marketing/promotions-enterprise` (`Marketing/PromotionJourneysListing/JourneyProductPicker.js:433`) | Product tree | Product (chosen store/catalog has none) | Shows `t('NO_PRODUCTS_FOUND', 'No products found.')`, no link to add a product to that store | link-and-return to that store's catalog | P2/P3 | Resolved: with no products the picker offers «Open store catalog» (new tab, so the draft stays); a search with no match offers «Clear search» instead. |
| 7 | Orders › Create custom order › Select business step | within `/orders` (`CreateCustomOrder/SelectBusinesses/index.js:90-92`) | Business picker | Store (project has none open, or none match the search — same message for both) | Shows `t('NO_BUSINESSES_FOUND', 'No businesses found')`, no link, no distinction between "no stores at all" and "no matches for this search" | link-and-return to Stores when the project truly has none; keep the plain text for a search with no match | P2 | Confirmed |
| 8 | Orders › Create custom order › Select products step | within `/orders` (`CreateCustomOrder/SelectProducts/index.js:115-117`) | Product picker | Product (selected store has none) | Shows `t('NO_PRODUCTS_FOUND', 'No products found.')`, no link to that store's catalog | link-and-return to the store's product catalog | P2 | Confirmed |

| 9 | Stores › Add new store › Orders and payments | `/stores/add` (`StoreAddOrders.jsx`) | Payment methods field | Eligible payment method | If the enabled payment-method catalog is empty, the required picker has no options. On submit it reports "At least a payment method is required" with no recovery action. Reproduced with an empty synthetic catalog. | Explain the empty catalog and give the operator a route to enable an eligible method or contact an administrator. | P1 | Confirmed with intercepted API |

## Checked and fine

- **Store without a delivery zone** (Stores › [store] › Delivery tab): `BusinessDeliveryZoneList/index.js:60-64` always renders an "Add delivery zone" button below the list, whether or not zones exist — no dead end.
- **Product without a category** (Stores › [store] › Menu, `BusinessProductsListing/index.js:308-314,393-397`): "Add product" is not rendered until a category is chosen (`canAddProduct` in `BusinessProductsListing/index.js:393`, `CatalogHeader.jsx:216-218`; `addProductDisabled` also disables it while the store has 0 categories), but "Add category" stays available, and a `ProductStartGuide` modal auto-opens once per empty store with guidance and an "Import menu" shortcut. A real path forward exists; this is not a text-only dead end.
- **Driver group creation, missing drivers / driver companies / driver managers**: `DriversGroupAddForm/GeneralForm/index.js:113-119,146-158` with `missingResources.js` — each shows an explanation naming exactly what's missing and a working `MissingResourceNotice` link.
- **Taxes catalog empty on a store's Taxes & Fees tab**: `BusinessTaxAndFees/index.js:386-400` always shows "Add new tax" next to the empty-taxes message — no dead end.
- **Custom order without a customer**: `CreateCustomOrder/SelectCustomer/index.js` offers "New user" inline, both in the phone-search suggestions (when no match) and as a persistent button next to the search field — the draft order stays open underneath. No dead end.

## Good patterns already in the repo

- `src/@/components-dashboard/src/ui/src/components/Delivery/DriversGroupAddForm/MissingResourceNotice.jsx` + `missingResources.js` — link-and-return via `${path}?add=1`, and the link itself is hidden (replaced by the plain explanation) when the signed-in user lacks permission to open that path (`canOpenDashboardRoute` + the read-only check) — the clearest existing template for this inventory's rule.
- `src/@/components-dashboard/src/ui/src/components/Orders/CreateCustomOrder/SelectCustomer/index.js` — quick-create ("New user") inline in the same wizard step; the draft order is never left.
- `src/@/components-dashboard/src/ui/src/components/Stores/BusinessProductsListing/index.js` — always-visible "Add category" action plus a one-time guide modal for a store with no categories yet.
- `src/@/components-dashboard/src/ui/src/components/Stores/BusinessDeliveryZoneList/index.js` — always-visible "Add delivery zone" action regardless of list state.
- `src/@/components-dashboard/src/ui/src/components/Stores/BusinessTaxAndFees/index.js` — always-visible "Add new tax" action next to the empty list.
