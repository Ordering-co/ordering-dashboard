---
name: ordering-dashboard-design
description: Design, change or review the usability of a page, side panel, modal/dialog, popover, wizard, inline edit or form of the Ordering Dashboard (this repo) so every task, above all every create flow, can be finished start to end without leaving it. Use it whenever someone asks to design, redesign, add, fix, or review the UX/usability of a Dashboard screen, panel, sheet, wizard, modal, form, empty state or "Add/Create <thing>" flow; to add a "Create <thing>" option or action to a select, combobox or picker; or reports that a user got stuck ("there are no X yet", "can't create", "dead end", "had to go somewhere else first"), even if they don't say "design". It decides the surface, makes missing dependencies creatable in place (draft kept, new item selected) and walks the flow from an empty project. Use it with the public Dashboard brand guide and the existing Product components for tokens and component anatomy. Not for backend, API, controller-only, build, CI, test-only, translation-only or copy-only work with no UI decision.
---

# Ordering Dashboard design

The Dashboard is a tool people use to get work done: create a store, a product, a promotion, a bot. The measure of a design here is whether the person **finishes the task in the flow they started**, without hunting for a prerequisite somewhere else and coming back to an empty form. Visual polish matters, but a beautiful form that ends in "There are no brands yet." with nothing to click is a broken form.

This skill covers the product decisions: which surface to use, what the flow needs, how it handles missing data and how to review it. For component anatomy, use the Dashboard [brand guide](../../../docs/BRAND.md), the published tokens and the existing Product wrappers.

Read the [Dashboard guidance](../../../CLAUDE.md), the [redesign playbook](../../../docs/REDESIGN_PLAYBOOK.md) and the [create-flow inventory](../../../docs/CREATE_FLOW_DEAD_ENDS.md).

## Workflow

Do these in order. Each step has a short output you write down (in the PR, the plan or your answer) so a reviewer can check it.

### 1. Name the task and its dependencies

Write one line: who does what, and what must exist first.

> "A marketplace admin creates a WhatsApp bot. Needs: a brand (required), a language (required, fixed list), Meta credentials (required, external)."

List every dependency the form reads from another list: brands, stores, delivery zones, menus, categories, products, payment methods, driver groups, cities, taxes, customers. For each one, find in code what the form shows when that list is empty, still loading, failed, or the user cannot create it. This is the step that finds dead ends; skipping it is how they ship. [references/create-flows.md](references/create-flows.md) has the full contract.

### 2. Choose the surface

Pick page, side panel, dialog, popover or inline edit from the length of the task, whether the user must keep seeing what is behind, and how much it interrupts. Use the table in [references/surfaces.md](references/surfaces.md); each row has a real example in this repo. State the choice and the reason in one line. Default for "create one record from a list" is the side panel that list already uses; default for "create a missing dependency from inside a form" is a dialog on top (one panel level only — never stack a second side panel).

### 3. Design the dependency path

For every dependency from step 1, choose one, in this order of preference:

1. **Create in place**: a quick-create dialog on top of the current form that reuses the dependency's existing create form/controller (never a second copy of the form). On save it returns to the flow with the draft intact, the new item selected and focus on that field.
2. **Create row in the picker**: when the list has items, the select/combobox ends with "Create <object>" that opens the same quick-create.
3. **Link and return**: when the dependency is too big to create here (a store with its schedule and zones), a link that keeps the draft (URL state or saved draft) and brings the user back to the same step.
4. **Permission message**: when the user cannot create it, say why and who can ("Only administrators can create brands. Ask one to add a brand, then come back.").

Never a sentence with no action. A disabled Create button with no reason is the same dead end.

### 4. Design the form

Fields in the order the person thinks about the task (identity → what it does → how it connects → optional details). Focus on the first useful field on open. Actions in the footer, primary on the right. Validate a field when it loses focus or on submit, in the field, in words that say how to fix it. Keep typed values on a failed save. Unsaved typed text passes the brand's discard guard on Esc, Close and backdrop. Details in [references/create-flows.md](references/create-flows.md) › Forms in panels and dialogs.

### 5. Cover every state

For the page/panel and for each field fed by a list: loading (skeleton in the final layout), empty (first use, with an action), no results (clear filters), error (what failed + Retry, in place), no permission (why + who). Anatomy is the brand's; what this skill adds is that **a field-level empty state is still an empty state** and needs its action.

### 6. Review usability from an empty project

Walk the flow twice: from a project with nothing (no brands, stores, zones, menus, categories, products) and from one with data. Use the checklist in [references/usability-review.md](references/usability-review.md) (Nielsen's heuristics adapted to the Dashboard). Report every dead end as `route › step › missing dependency › what the user sees › proposal`. If you find dead ends outside your change, add them to `docs/CREATE_FLOW_DEAD_ENDS.md` instead of fixing them silently.

### 7. Prove it

- Unit tests for the empty-dependency path: the quick-create opens, saves, the new item is selected and the draft fields kept their values. Render the real controller and providers of the reused form; mock only the network.
- Browser check at 1440 px and 390 px with the API intercepted (the fixture app in `e2e/brand-system-app` mounts real routes without a session); assert the writes the flow sends.
- Keep verification cheap: DOM assertions in Playwright (no horizontal overflow, computed styles of key pieces, console without errors, intercepted writes with their payload) and at most one screenshot read per route and width (1440, 390); store review evidence outside the repository. While working run only eslint and vitest on touched files; the public CI quality checks before handing over. Rules for baselines, guard false positives, legacy-module imports, rulesets and fixed-route tests: [`docs/REDESIGN_PLAYBOOK.md`](../../../docs/REDESIGN_PLAYBOOK.md) §5.
- The repo gates the playbook lists (`pnpm brand:check`, `pnpm brand:test`, `node scripts/redesign/gates.mjs --ratchet`, `pnpm redesign:ui-literals`, `pnpm redesign:ownership`, `pnpm redesign:coherence`, `pnpm redesign:gates <family>`, `pnpm palette:coverage`, `pnpm i18n:verify`, lint of changed files). Never weaken a gate or bump a baseline to pass.

## Good and bad, from this repo

**Bad (fixed in this skill's first case):** Connect › WhatsApp bots › Add WhatsApp bot (`Connect/WhatsAppBots/WhatsAppBotCreate.js`) used to render only «There are no brands yet.» when the project had no brands, and hid the rest of the form. The user had to leave, find Stores › Brands, create one, come back, reopen the panel and start over.

**Good (the fix):** the same panel renders the whole form; the Brand field shows "There are no brands yet. Each bot answers for one brand." with **Create brand**, which opens a dialog with the existing brand form (`Stores/BusinessBrandGENDetail`, same `POST /franchises`). On save the brand appears in the picker already selected, the language and colors the user typed are still there, and focus is on the brand picker. With brands, the picker ends with a "Create brand" row.

**Good patterns to copy:**

- Reusing a form instead of copying it: render the wired `~ui` export inside the other surface with its `onSelected…`/`handleUpdate…List` callbacks, as `Stores/BusinessBrandListing/BrandPanel.jsx` does with `BusinessBrandGENDetail`.
- Permission-aware "missing resource" message with a link: `Delivery/DriversGroupAddForm/MissingResourceNotice.jsx` + `missingResources.js`.
- Create the dependency inline in a wizard step: "New user" in `Orders/CreateCustomOrder/SelectCustomer/`.

**Remaining examples:** Create custom order with no stores or products. The [create-flow inventory](../../../docs/CREATE_FLOW_DEAD_ENDS.md) describes the remaining cases and the approach for resolved paths, including returning to a driver group after creating its store.

### An incoherent page: WhatsApp bots

Connect › WhatsApp bots (`/connect/whatsapp-bots`, `Connect/WhatsAppBots/`) works, but it is not coherent with the Design System, and it is the calibration case for the repo's design gates. What is wrong, measured in `Connect/WhatsAppBots/styles.js` and its components:

- Legacy pieces: the styled-components `Button` with `borderRadius='8px'`, the legacy `SideBar`, the bootstrap-style `ToggleSwitchContainer`, native `<select>`s styled locally, `react-bootstrap-icons`. The Product equivalents exist (`Shared/Product/`: Button, Sheet/RecordPanel, Switch, Select, Field/TextField, Dialog).
- Values outside the tokens: about 245 `px` values and 7 literal hex colors (for example the warning icon `#B88A00` and the default bot colors), against one `var(--od-*)`; colors come from the old `theme.colors.*`.
- Behavior: the Business Login hint is a toast instead of a message in place; hints and help mix two patterns (`Hint` text and `FieldHelp` popovers).

For new work on this route, use the Product data table and status, Product sheet or record panel, Product fields, the save bar and semantic tokens. Keep the brand dependency flow described above. The shared coherence check tracks changes across routes. See the [redesign playbook](../../../docs/REDESIGN_PLAYBOOK.md#design-checks) for the local command and the baseline rules.

More cases, including a store without a delivery zone and a product without a category, are in [references/create-flows.md](references/create-flows.md) › Worked cases.

## What to hand back

When you design or review, answer with:

1. Task line and dependency list (step 1).
2. Surface and why (step 2).
3. For each dependency: path chosen (create in place / create row / link and return / permission) and the reused form or route.
4. Form order, focus, actions, validation, discard behavior.
5. States covered.
6. Usability findings (dead ends in the format above) and what remains.
7. Evidence: tests, gates, screenshots at 1440/390 — or what was not measured.
