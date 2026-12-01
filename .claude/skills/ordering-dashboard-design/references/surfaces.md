# Choosing the surface

Pick the smallest surface that lets the person finish the task without losing their place. Sizes, layout and overlay behavior (split view from 1280 px, 480–560 px panel, dialogs of 400/560/720 px, Esc and focus return, one panel level) are the brand's: the [Dashboard brand guide](../../../../docs/BRAND.md) and the existing Product wrappers › "Side panel, split view, and dialogs" and "Layering and Escape". This file decides *which* surface.

Paths are relative to `src/@/components-dashboard/src/ui/src/components/`.

## Decision table

| Surface | Use when | Avoid when | Example in this repo |
| --- | --- | --- | --- |
| **Page** | The task is long or has several sections or steps (a store, Settings), the user returns to it often, or it needs its own URL to share. | The user must keep seeing the list they came from. | Settings hub `/settings` (`Settings/`); the business wizard `Stores/WizardBusiness/` on `Shared/Product/Wizard`. |
| **Side panel** (split view / sheet) | Create or edit one record of a list while the list stays visible; a detail with tabs. | It would open a second panel on top of another panel; the task needs more than one column of fields. | Stores › Brands `Stores/BusinessBrandListing/BrandPanel.jsx` on `P/RecordPanel`; Connect › WhatsApp bots create and detail (`Connect/WhatsAppBots/`, legacy `SideBar` today). |
| **Dialog** | A short, focused task that interrupts on purpose: a confirmation, a decision, or creating a **missing dependency** from inside a form (quick-create). One to five fields. | The content is long, scrolls a lot, or the user needs to compare with what is behind. Not as the first idea for an ordinary edit (inline or the panel is usually better). | `Connect/WhatsAppBots/PinMissingConfirm.js` (decision before create); the quick-create brand dialog in `WhatsAppBotCreate.js`; `P/ConfirmDialog`, `P/AlertDialog` for destructive actions. |
| **Popover** (non-modal) | Choose or narrow without leaving the view: filters, date ranges, columns, a menu of actions. Closes on outside click and keeps the click. | It holds a form with validation or anything that can be lost on an outside click. | `Stores/StoresList/StoresFilters.jsx` with `P/FilterPopover`; `P/DateRangePopover`; `P/ColumnManager` in `Stores/Markups/`. |
| **Inline edit** | One value that saves on its own and is safe to change: a switch, a rename, a quantity. Shows saving and failure in place and rolls back on error. | The change needs a confirmation, affects money or other records, or depends on other fields. | `P/AsyncSwitch` in `Stores/BusinessDeviceListing/`; the enabled switch of each bot in `Connect/WhatsAppBots/index.js`. |

## Questions that decide it

1. **How long is the task?** One value → inline. One to five fields → dialog (if it interrupts) or panel (if it belongs to a list). One column of fields → panel. Several sections or steps → page or wizard.
2. **Must the list stay visible?** Yes → panel (split view). No → page or dialog.
3. **Is this a detour from another task?** Yes → dialog on top of the current surface, and come back to it. Never stack a second side panel.
4. **Is it destructive or money?** Yes → confirmation dialog with the brand's verb + object button, never inline.
5. **Does it need a URL?** If people will link to it or reload it, it is a page or a panel driven by the query string (`?id=`, `?add=1`), and the ⌘K palette must index it (`pnpm palette:coverage`).
6. **Phone (390 px)?** Panels become full screen with Back; dialogs keep their content but buttons go full width; popovers must stay inside the viewport. Check it, don't assume it.

## Anti-patterns

- A modal as the first idea for every edit. Prefer inline or the panel the list already has.
- A second side panel opened from a panel (use a tab of the panel, or a dialog for a detour).
- A toast that carries the only explanation of why an action did nothing (WhatsApp bots' Business Login hint today). Say it in place, next to the action.
- A page that the user must leave to create a prerequisite and then re-enter from scratch.
