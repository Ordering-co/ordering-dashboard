# Website themes (Builder, themes v2)

How a Builder website's look is edited in the dashboard, and who owns each part. Read this before changing the theme editor, the website's settings in Builder, or the theme calls in `builderApi.js`.

This document describes how things work **today**. It is not a changelog: when any of this changes (an API contract, a control, a notice, an owner), edit this file in the same change so it stays true.

Not covered here: the dashboard's own look ([`docs/BRAND.md`](./BRAND.md), `src/theme.json`) and the legacy website and app editors under My Products.

## Who owns what

| Owner | Owns | Does not |
| --- | --- | --- |
| **ordering-theme-engine** (PHP package `orderingco/ordering-theme-engine`, TypeScript CLI `ordering-theme`) | The schema format (`docs/schema-format.md`, `docs/creating-a-schema.md`): nodes, types, `co.ordering` and `co.ordering.editor` extensions, the meta-schema, migrations (`co.ordering.migrate`), the resolver, the validation rules and their error codes, `runtimeRules(schema)` | Store themes or serve anything |
| **The product's repo** (`website-marketplace-v26` for `marketplace_website`) | Its schema `product.schema.json`: every key, default, image and page; the `editor` block (sections, groups, order); each node's label, help, control, range and options. Publishes it on every deploy (`pnpm theme:publish:<env>`). Renders the theme | Edit themes |
| **api-core** | The authority. Registers and re-validates each schema version; serves the current one (`GET …/theme/schema`); stores themes, drafts and the website's settings; validates every write; resolves; converts what was saved with another version (another base, or a rollback); clamps stored numbers out of range; presets; theme images. See the API theme and schema contract documentation | Decide how the editor looks |
| **ordering-dashboard** (this repo) | The Builder screens: the themes list, the theme editor and the website's settings. Draws the editor from the schema with a fixed catalog of controls; says what the API answers (refusals, conversions, values dropped or clamped); translates its own texts and the schema's label keys | Know theme keys, defaults or rules. A new component, property, image or page needs no dashboard change |
| **websites-router** | Serves the websites | Read the theme |

The dashboard follows api-core's current contract only: no fallbacks for fields or formats api-core no longer answers.

## Where it is

Route: `/builder/:productId` (admins). A website's detail has the tabs `general`, `site` and `theme`.

- `?tab=theme`: the themes list. `&theme=<id>` opens one in the editor; `&section=<key>` and, in a list section, `&item=<path>` (`components.button`) say what the editor has open, so a link opens it again. An unknown section or item opens the first one. Leaving the editor drops `theme`, `section` and `item`.
- `?tab=site`: the website's settings.

My Products' legacy website pages never create a website and send to Builder: a project with no website sees "Websites are now made in Builder". The legacy website's migration to Builder (`MyProducts/WebsiteMigration`) shows only when the build sets `VITE_WEBSITE_MIGRATION=true`; without it, a website already migrated also sees "Websites are now made in Builder".

| What | Controller (`src/@/components-dashboard/src/components/Builder/`) | UI (`src/@/components-dashboard/src/ui/src/components/Builder/`) |
| --- | --- | --- |
| API calls and their contract (doc comment on each) | `builderApi.js` | |
| Themes list: create, activate, delete, presets | `BuilderProductThemes` | `BuilderWebTheme/index.js`, `CreateThemePanel.js` |
| Theme editor: edits, resolve, save, publish, discard, reset, rename, images | `BuilderThemeEditor` | `BuilderWebTheme/ThemeEditor.js` (header, notices, save bar) |
| Editor drawn from the schema | | `ThemeSchemaEditor/` (`index.js` sections and lists, `SchemaGroup.js` groups and fields, `controls.js` the controls, `ThemeColorField.jsx` a component's colour (theme colour, alpha or custom hex, in a popover), `schemaNodes.js` schema and path helpers) |
| Website settings (`site` of the schema, scope) | `BuilderSiteSettings` | `ThemeSchemaEditor/SiteSettings.js`, `ScopeControl.js` |

The API advertises theme support through `has_themes`. An app with that flag uses
the same themes list and editor as a website, and its colors come from the theme.
An app without theme support keeps its Appearance tab. When the flag is absent,
the Dashboard offers the theme editor for websites. Without an active theme the
runtime uses schema defaults. The previous theme format can be imported only
where the API supplies a compatible schema.

Creating a website with a registered theme schema also creates and activates
a default theme. The default counts toward the theme limit. Only inactive
themes can be deleted. Apps, older websites without a default, and websites
without a registered schema can open the theme list without an active theme.

## How the editor is drawn

1. `GET …/products/{id}/theme/schema` gives the `schema` and the common `format` (token names, `fonts`, derived colors and roles the API works out and the editor hides). A schema without `editor.sections` shows "The editor for this website isn't ready yet".
2. `editor.sections` gives the sections, their groups and order.
   - A card section shows exactly its groups' `paths`.
   - A list section (Components, Pages) walks every child in `order`, with a detail per item; a component shows a tab per part (`part`, `placement` of its cards).
   - A value a card section shows in its own groups (not `hidden`, not placed in pages or components) is left out of the component's Base, so it is edited in one place. Website › Screen designs (schema 1.4.0, `screens`: Product window, Header, Account invitation, Store list, Store page) works this way. Hiding its group brings the value back to Base. It has no tabs per platform: its paths are not under `visibility`.
   - An option's `drawing` (`"Name:variant"`) names a picture of `drawings.js`; an unknown name draws nothing. The Screen designs pictures show a computer and a phone (`ScreenPair`, `odc-tc-screen-*` in `theme-controls.css`). A new screen needs its drawing in the dashboard, deployed before the schema that names it; until then its cards show without one.
   - Store list edits `components.business_listing_page.base` in this order: `layout` (Grid or Showcase), `closed_stores` (`last` by default puts closed stores after open stores, `mixed` keeps the search order), `filters` (`inline` by default shows shortcuts beside search, `sheet` opens them from one Filters button), and `showcase_featured_badge`. The dashboard presents the two selects as illustrated cards whose labels and values come from the schema. The badge switch is visible in Showcase and defaults to on for its hero and result cards. Grid uses `visibility.business_card.featured`, default off.
   - Product window offers Product card (`card`, the website schema's default), Product showcase (`showcase`), Sheet and two columns (`sheet`), and Side panel, step by step (`steps`). Product card has a full-width photo above a single column, collapsed instructions and a bottom action bar. Product showcase has a full-height photo beside scrolling options on computers and a photo band in a sheet on phones. A theme with a saved layout keeps that choice. In Components, Product window's header background is visible for `sheet` and `steps` through the schema's `visible_if`. The Navigation piece offers size for the group tabs or chips. Product option's Required badge defaults to `neutral`.
3. Each node's control comes from `co.ordering.editor.control`, looked up in `CONTROLS` (`controls.js`): `color`, `level`, `range`, `select`, `segmented`, `toggle`, `border`, `shadow`, `typography`, `font`, `image`, `text`, `html`, `cards`, `scope`, plus `sortable_sections` for a page's sections. A control the dashboard doesn't know, or a value of the wrong shape, shows read-only.
   - `html` uses the shared, lazy-loaded RichHtmlEditor. It opens in visual mode and warns when the editor cannot round-trip the markup. Opening the field leaves the value unchanged. Editing in visual mode can drop unsupported markup. Use Edit as HTML to see and preserve that markup. The Settings CMS, campaign emails, cart recovery and product content also use the shared editor.
4. Nodes marked `hidden` or `$deprecated` are left out. Inside offers scoped components whose `visible_if` holds and disappears when none are visible. Product window therefore offers Tabs for `card` and `showcase` and keeps its saved Tabs settings when switching to `sheet` or `steps`. A slot shows a select only for the `fields` it declares, so a key left out of them (`components.product_modal.slots.navigation`'s `variant`) isn't edited. `visible_if`, `disabled_if`, `platform` (per-platform values, `co.ordering.platforms`) and `co.ordering.follows` (a prop that follows Identity until set) shape what shows.
5. Texts are `{ key, default }`, shown with `t(key, default)` (`formatText`).
6. A saved value outside a control's options still shows as the chosen one.

In Website settings, `SiteSettingsEditor` gives `site.mode` the `scope` control whatever its schema declares (the published `marketplace_website` schema says `cards`), so the renderer has no special case for it. A `scope` node reads the product's `business_id` / `franchise_id`, never `settings.mode`: the selected type shows the project's store or franchise picker, and Marketplace clears both IDs. It shows as changed while it isn't its default (Marketplace), and its reset sets Marketplace with `setScopeMode`. Read-only, it shows the product's type. Other nodes still use their schema's control.

The website reads its type and settings from `values.site`, which `first_load` delivers whether or not the website has an active theme: without one, the website still takes its type, store or franchise and the rest of these settings, painted with its schema's default look. The Website settings tab shows no notice about the theme.

Rich HTML fields use the shared editor. Read the warning before editing markup
that the visual editor cannot round-trip. Where HTML, CSS and Preview tabs are
available, saving CSS scopes its selectors to the content wrapper; existing
content stays unchanged until edited. Preview is sandboxed and renders the saved
markup without executing scripts. Test round-tripping HTML that uses classes,
inline styles, tables, media conditions or data attributes.

## Editing a theme

- Changes stay in the editor (`edits`, shaped like the theme; `null` takes the default back) until saved. A moment after the last change (`RESOLVE_DELAY`, 300 ms) `POST …/resolve` shows how the theme looks with them, and where each value comes from (`sources`). While resolution is pending or fails, the editor uses the saved resolution for values unaffected by local edits and reads the current edits for affected paths.
- **Save draft**: `PUT …/draft` with the changes only, never the whole tree.
- **Publish**: saves what is pending, then `POST …/publish`. The active theme is the one customers see.
- **Discard draft**: `DELETE …/draft`.
- **Reset to preset**: `POST …/reset`, the whole theme or some sections (up to `BUILDER_RESET_MAX` paths per call).
- **Images**: `POST …/images` with the schema's image key; the API checks formats and limits and answers the url, set in the draft.
- The themes list holds up to `BUILDER_THEMES_MAX` (5). A new theme starts inactive from `blank`, the `current` one or a preset. Only an inactive theme can be deleted.

## What the editor says about saved values

api-core answers these; the dashboard only shows them.

| api-core answers | The dashboard shows |
| --- | --- |
| `upgraded_from` (theme detail, each list row): the theme was saved with another version (another base, or a later one the website went back from) and comes converted to `schema_version` | A band above the editor; a "Converted from _version_" pill in the list. Save draft is enabled with no changes and sends `values: {}`, which saves the conversion |
| `upgrade_dropped` (theme detail): paths converting it lost | Listed in that band |
| `invalid: [{ path, code }]` (theme detail): saved values this version no longer takes | Marked on their control and counted in a band; those the editor doesn't show are listed. A code ending `.out_of_range` is a number the API clamped to its closest limit: it shows there and saves there. Any other code is dropped on the next save. A change to the value clears its mark |
| `theme.invalid` (400) with `errors: [{ path, code }]` on save or publish | Each error on its control (a typography field's on its text style). Errors the editor doesn't show are listed in an alert, with a toast. Texts by code ending: `.alpha`, `.alias`, `.out_of_range`, `.format`, else a generic one |
| `preset.incompatible` (409) on reset | A toast: the preset can't be applied, the draft didn't change |
| `settings_invalid`, `settings_upgrade_dropped` (product) | The same for the website's settings, on the `site` tab; `settings` comes already cleaned or clamped. `settings.invalid` (400) refuses a save by path |

## Translations

- The editor's own texts are `t('BUILDER_THEME_*', 'Default')` in the code; `pnpm i18n:generate` picks them up.
- The schema's label keys (`BUILDER_THEME_SECTION_COLORS`…) aren't in any `t()` call. When a schema version adds keys, add them to `i18n/translations.json` by hand (generate keeps them) and fill every locale (using your translation workflow). Until then the schema's `default` shows.

## Tests

`src/@/components-dashboard/src/components/Builder/__tests__/` (controllers, `builderApi`) and `src/@/components-dashboard/src/ui/src/components/Builder/__tests__/` (`ThemeSchemaEditor`, `BuilderWebTheme`, `schemaNodes`, `ScopeControl`…). `themeNodesFixture.json` is a copy of a published `marketplace_website` schema. `screensSchemaFixture.json` adds the Screen designs section and the component excerpts it exercises. Refresh the fixtures when the website schema changes what the editor reads.

## Changing it

- **The API contract changes**: update `builderApi.js` doc comments, the controller, the UI, tests and this file together. Drop what api-core no longer answers.
- **A schema adds keys, components, images or pages**: nothing in the dashboard, beyond translating new label keys.
- **The format adds a control or editor metadata**: add it to `CONTROLS` or the reader in `ThemeSchemaEditor/`, with tests, and list it here.

- Thirteen drawings are for a franchise's screens: `FranchiseHome:brand`, `my_store`, `editorial`, `party_shoppe`, `deals`, `hospitality`, `mosaic`, `neighborhood` and `daypart` (the franchise home, `components.landing.base.franchise_home`), and `StoreSelector:cards`, `nearest`, `steps` and `list_map` (the store selector, `components.store_selector.base.layout`).

- The franchise home setting is named «Franchise home» (not the landing's «Layout») and has its own line of help. `withFranchiseHome` in `schemaNodes.js` hides it for a website that is not a franchise (`site.mode`; it hides the node too where the schema places it in a component's Base) and, for a franchise, drops `site.experience` from the `applies_when` of its Screen designs card, so the card shows on any experience with the notice «Choose Full Website in Site settings to use it.» (`fieldNotice`) until Full Website is chosen. The saved value never changes.

## Project-specific app design

The editor shows the optional app design component only for deployments that allow the project through `dashboard_project_allowlists.app_design`. Matching is case-insensitive and ignores surrounding whitespace in the current project code. A hidden component’s existing value remains saved and served. Empty component groups are hidden.

## Modals of the website

`?tab=modals`, last tab of a website, shown only when its schema has `site.modals`: `BuilderProductDetail` reads the schema once for that (`siteHasModals`). The website's modals are three fixed slots of the website's settings, `site.modals.m1`…`m3` (the engine takes no lists), so they are read and saved by `BuilderSiteSettings` like any website setting: `setValue(['site', 'modals', slot, key], value)`, `save`, `discard`, `uploadImage`. No endpoint of its own. The generic Website settings editor leaves every `site.modals.*` path out (`SiteSettings.js`, `isModalsPath`), whichever group or section the schema puts it in.

- A slot with `template` other than `none` is a modal; the order of the slots is the priority (the first that applies shows). Create takes the first free slot; move up or down swaps the values of two slots; delete empties a slot (every key back to its default). All of it stays in the editor's changes until Save.
- Status: Draft (`enabled` off), Scheduled (`starts_on` after today), Ended (`ends_on` before today), else Active (`stateOf`).
- Defaults, options, `max_length`, `pattern` and a number's range come from the schema (`rulesOf`); `MODAL_FALLBACKS` is only for a key the schema doesn't carry. What the modal doesn't use isn't checked (the link when the button doesn't go to a link, the code outside an offer). A broken rule shows under its field and blocks Save.
- The App template is chosen only when `site.smart_banner.apple_id` or `android_id` is set (edit or saved); a saved App modal without them says it doesn't show.
- Views and Clicks are «Pending backend»: the website sends `modal_view`, `modal_click` and `modal_close` to its tracking (GA4, GTM, Meta Pixel) and there is no endpoint to read them. Don't invent numbers.
- The preview (`ModalPreview`) is a facsimile on the Dashboard's tokens, not the website: phone (bottom sheet) or computer (centered), the six variants, drawn at the device's size and scaled to the panel.
- Browser check: `e2e/builder-modals.spec.js` (synthetic session, API answered by the spec).
