# End-to-end create flows

A create flow is finished when the record exists and the person did not have to leave to make it possible. This file is the contract for that. Anatomy (dialog widths, dropdown rows, empty-state structure, the discard guard) is the brand's: the [Dashboard brand guide](../../../../docs/BRAND.md) and the existing Product wrappers.

## 1. Declare what the flow needs

Before designing, list every dependency the form reads from another list, and for each one note:

| Dependency | Required? | Can this user create it? | Small enough to create here? | What the form shows today when the list is empty / loading / failed |
| --- | --- | --- | --- | --- |
| Brand | yes | admins | yes (name, logo) | … |

Find "today" in code, not by guessing: look for the selector that renders the list and for `length === 0`, `NO_…` keys, `There are no`, empty `<option>` lists and `disabled={!…length}`.

## 2. The dependency path, in order of preference

### Create in place (quick-create)

- A **dialog on top** of the current panel or page (one panel level: never a second side panel). Brand width: 560 px for a short form.
- **Reuse** the dependency's existing create form and controller (the wired `~ui` export, rendered with no record so it is in create mode). Never write a second, smaller copy of the form: two forms drift, and the second one forgets a validation.
- Ask only for what the dependency needs to exist; the rest can be completed later on its own page. Say so if fields are left for later.
- On save:
  - the new item is added to the picker's options without refetching the whole list (and without losing pages already loaded);
  - it becomes the selected value;
  - **every other value of the draft is unchanged** — do not reset the form on reopen or on the list refresh;
  - the dialog closes and focus returns to the field that needed it;
  - a success message is optional; the selected value already says it.
- On failure: the dialog stays open with the typed values and the error in place.
- Closing the dialog with typed text passes the discard guard. Hosting the guard: the dialog owns its own `useLeaveGuardHost()` + `LeaveGuardContext` + `LeaveDialog` (`Shared/Product/LeaveGuard.jsx`); without a host `useLeaveGuard` is a no-op.

### "Create <object>" row in the picker

When the list has items and the user can create one, the select or combobox ends with a **Create <object>** action row (after the options, separated, keyboard reachable, never a selectable value). It opens the same quick-create. With search, the row can carry the typed text into the new item's name ("Create brand "Pizza Norte"").

### Field-level empty state

When the list is empty, the field itself shows the empty state — not a page-level message that hides the whole form. One sentence that says what is missing and why it matters, plus the action:

> There are no brands yet. Each bot answers for one brand. **[Create brand]**

Keep the rest of the form usable so the person can fill what does not depend on it. Loading shows the field's skeleton; an error shows what failed and Retry for that list only.

### Link and return

When the dependency is too big for a dialog (a store with its schedule, zones and payment methods), offer a link that:

- keeps the draft (query string, `sessionStorage` per form, or a saved draft record);
- opens the dependency's create flow with a `return` target;
- brings the person back to the same step with the new item selected.

A plain link that drops the draft is a dead end with extra steps.

### Permission message

If the user cannot create the dependency, say what is missing, why, and who can fix it, and offer what they can do ("Copy a request", "Contact an administrator"). Check permissions in `DASHBOARD_ROUTE_LEVELS` (`src/@/components-dashboard/src/utils/dashboardNavigation.js`) and the guards in `src/App.js`; do not show a Create button the API will refuse.

## 3. Forms in panels and dialogs

- **Order**: identity first (name, brand, store), then what it does, then how it connects (credentials, channels), then optional details collapsed or at the end. Progressive disclosure is fine (WhatsApp bots reveals channel settings after the basics), but say what unlocks the next part.
- **Focus**: the first useful field on open, not the title.
- **Labels**: persistent labels; placeholders are examples. Required vs optional marked one consistent way.
- **Validation**: in the field, on blur or submit, saying how to fix it. Never only in a toast.
- **Actions**: in the footer; primary on the right with verb + object ("Create brand", "Create bot"), secondary to its left. Disabled primary only with a visible reason nearby.
- **Saving**: the button shows progress; values stay on failure; the error says what failed and offers Try again.
- **Discard**: unsaved typed text passes the brand's discard guard on Esc, Close and backdrop.
- **Phone**: the panel is full screen; the footer stays reachable; no field wider than the viewport.

## 4. Worked cases

### WhatsApp bot without brands (fixed)

- Flow: Connect › WhatsApp bots › Add WhatsApp bot (`Connect/WhatsAppBots/WhatsAppBotCreate.js`).
- Dependency: brand (required, admins can create it, small: name + logo).
- Before: only «There are no brands yet.»; the form was hidden.
- After: full form; Brand field empty state with **Create brand** → dialog with `Stores/BusinessBrandGENDetail` in create mode → the new brand is selected, the draft is intact, focus on the brand picker; with brands, the picker ends with a "Create brand" row.

### Store without a delivery zone

- The dependency is the zone of a store that must exist before delivery orders reach it. A zone needs a map and a polygon or radius: too big for a small dialog, but it belongs to the store being edited.
- Today: the store's Delivery tab always shows **Add delivery zone**, with or without zones (`Stores/BusinessDeliveryZoneList/index.js`) — the editor itself is not a dead end.
- Design for the flows that depend on it (turning delivery on, a delivery custom order to that store): show in place "This store has no delivery zone yet, so it can't take delivery orders." with **Add delivery zone**, which opens the zones section of the same store panel (or links there and back, keeping the draft) and returns with the zone in place. Do not squeeze the map into a small dialog, do not stack a second side panel, and do not let delivery be turned on and fail silently at checkout.

### Product without a category

- A product lives in a category of a store's menu; an empty store has no categories.
- Today: in the store's Menu, "Add product" only appears once a category is chosen (`Stores/BusinessProductsListing/CatalogHeader.jsx`), so a store with no categories shows "Add category" instead, and a start guide opens once per empty store (`Stores/BusinessProductsListing/index.js`). There is a way forward, so it is not a dead end, but it is a detour: the person must know to create the category first.
- Better, when this flow is redesigned: let "Add product" open; the Category field with no categories shows "This store has no categories yet." with **Create category** → a quick-create dialog with the existing category form → the new category is selected and the product draft (name, price, description, image) is intact. With categories, the picker ends with "Create category". A hidden or disabled action is acceptable only while the next action sits where the person looks for it, as here.

### Link and return that already exists

- `Delivery/DriversGroupAddForm/MissingResourceNotice.jsx` + `missingResources.js`: a driver group without drivers, driver companies or managers explains what is missing and links to that list's create form (`<path>?add=1`); the link is replaced by the plain explanation when the user cannot open that route (`canOpenDashboardRoute`). Copy this for permission-aware links. What it still lacks: the draft of the group is not kept across the detour.
- `Orders/CreateCustomOrder/SelectCustomer/`: "New user" creates the customer inline in the same wizard step; the order draft stays open.

Current behavior of these and other flows is in [`docs/CREATE_FLOW_DEAD_ENDS.md`](../../../../docs/CREATE_FLOW_DEAD_ENDS.md).

## 5. Tests that prove the path

- The empty-dependency state renders the action (not just text).
- The quick-create posts the dependency, the new item is the selected value, and the draft fields kept their values; then the main create sends the new id.
- The "Create <object>" row is reachable by keyboard and does not change the value by itself.
- Closing the dialog with typed text asks first; with nothing typed it closes at once.
- At least one test renders the real reused form and the real providers (Api, Session, Language, Toast), mocking only the network — a mock of the reused form proves nothing about it.
