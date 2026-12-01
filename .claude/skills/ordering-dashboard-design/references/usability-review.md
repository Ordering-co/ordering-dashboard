# Usability review for Dashboard flows

Review the flow by using it, not by reading the diff. Two walks, one checklist, one report.

## Two walks

1. **Empty project.** No brands, stores, delivery zones, menus, categories, products, customers, drivers or payment methods. This is where new customers start, and where dead ends hide. In the fixture app (`e2e/brand-system-app`) answer the list endpoints with empty results.
2. **Project with data.** Several pages of each list, long names, a disabled item, an item without a logo. Check the picker, search, the "Create" row and the selected value.

For each walk, start from the entry point a real user uses (the sidebar, ⌘K, a Home card, `?add=1`), and go to the end: the record exists and is visible where the user expects it.

At each step ask: *Can I continue from here without leaving?* If not, it is a dead end.

## Checklist (Nielsen's heuristics, for the Dashboard)

Score each 0–4 (0 = not met, 4 = fully met), or `n/a` with a reason. Anything at 0–1 is a finding.

| # | Heuristic | What to check in a Dashboard flow |
| --- | --- | --- |
| 1 | Visibility of system status | Loading uses the final layout; saving shows on the button; the result is visible (the new item selected, the row in the list). Nothing changes silently. |
| 2 | Match with the real world | Words the operator uses (brand, store, zone, menu), not API names (`franchise`, `business_id`). Field order follows how they think about the task. |
| 3 | User control and freedom | Esc, Close and Cancel always work; typed text passes the discard guard; a quick-create can be abandoned without losing the main draft. |
| 4 | Consistency and standards | `Shared/Product/` pieces and `--od-*` tokens; same verb for the same action across pages; dialogs and panels behave as the brand says. A legacy piece next to a Product piece is a finding. |
| 5 | Error prevention | Required dependencies are offered before the user reaches the end; impossible choices are explained, not just disabled. |
| 6 | Recognition rather than recall | The user never has to remember to "go create X first". Pickers show name and logo; the selected value is shown even if it is not in the loaded page. |
| 7 | Flexibility and efficiency | Keyboard path works (Tab, arrows, Enter, Esc); search in long pickers; ⌘K reaches the create form. |
| 8 | Aesthetic and minimalist design | One primary action; no repeated explanations; optional details out of the way. |
| 9 | Recover from errors | Errors say what failed and how to fix it, in place, with Retry; typed values survive a failed save. |
| 10 | Help and documentation | Help next to the field that needs it (`FieldHelp`), not a separate page; empty states teach what the thing is for. |

Also check: 390 px width (nothing clipped, footer reachable, buttons full width in dialogs), 200 % zoom, a long name in every language the project ships (`i18n/`), RTL for Arabic.

## Dead-end report

One line per dead end, in this format, and add it to `docs/CREATE_FLOW_DEAD_ENDS.md` if it is not fixed in the same change:

```
route › step › missing dependency › what the user sees (file:line) › proposal (create in place / create row / link and return / permission message) › priority
```

Example:

```
/connect/whatsapp-bots › Add WhatsApp bot › brand › «There are no brands yet.», form hidden (Connect/WhatsAppBots/WhatsAppBotCreate.js:141) › create in place with Stores/BusinessBrandGENDetail in a dialog; "Create brand" row in BrandSelect › P1
```

Priority: **P1** blocks a primary create flow; **P2** blocks a secondary flow or forces a detour that loses the draft; **P3** an extra step or a missing explanation, but the user can finish.

## Independent review

The person who built the flow is the worst reviewer of its dead ends. For a redesign or a new create flow, ask a second reviewer (another agent with a fresh context, or a person) to do the empty-project walk without reading the implementation first, then compare findings. Use the [redesign playbook](../../../../docs/REDESIGN_PLAYBOOK.md) for the public checks.
