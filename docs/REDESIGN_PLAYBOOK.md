# Maintain a Dashboard surface

1. Identify the route, access rules, API contract, tenant settings and existing
   tests. Keep permission checks and route behavior with the feature.
2. Use the existing Product wrappers and semantic tokens where they fit. Keep
   feature logic outside the shared UI. See [Brand](BRAND.md).
3. Exercise loading, empty, partial and error states. Check light and dark,
   right-to-left, narrow and desktop layouts, zoom, keyboard focus and touch.
   Use local fixtures for accounts, orders and integrations.
4. Classify new routes and actions for the [command palette](COMMAND_PALETTE.md).
   Use unprefixed translation keys in UI code, regenerate catalogs and run
   `pnpm i18n:check-generated` and `pnpm i18n:verify`.
5. Run focused Vitest and browser tests, followed by the build and the guards
   for the files you changed. Use the [audit rubric](redesign/audit-rubric.md)
   for a new or substantially changed surface.

```sh
pnpm brand:check
pnpm brand:test
pnpm ui:check
pnpm redesign:ratchet
pnpm redesign:orders-imports
pnpm redesign:dates
pnpm redesign:ui-literals
pnpm redesign:ownership
pnpm redesign:coherence
pnpm exec playwright test --config scripts/product-ui/playwright.config.mjs
```

The Product gallery tests assert rendering, theme and direction, viewport,
focus, overlays and accessibility in a real browser. Test outputs belong in
ignored output folders or CI artifacts. Review appearance separately when
changing layout or styling.

## Design checks

- Use semantic tokens and Product wrappers for any new or changed UI. Assign
  new component and page directories to their family in
  `scripts/redesign/families.json`. Record a reason for any ownership exception.
- The UI literal and design coherence checks track design values, Product
  wrapper use and legacy imports. Keep the guards active. Regenerate baselines
  only with their scripts after reducing findings. Do not edit thresholds or
  add allowances to get a check to pass.
- To inspect the design coherence measures locally, run
  `pnpm redesign:coherence:report <markdown-output> <json-output>` with output
  paths outside the checkout. Keep review output and screenshots outside the
  source tree. Use intercepted local requests for browser assertions on focus,
  overflow, computed styles and the payloads sent by a form.
- For pages, dialogs and forms, start with the
  [Dashboard design skill](../.claude/skills/ordering-dashboard-design/SKILL.md)
  and the [create-flow inventory](CREATE_FLOW_DEAD_ENDS.md). Walk the form from
  an empty project and a populated fixture. Verify that the user can create
  missing dependencies or return to the same step with their draft preserved.
