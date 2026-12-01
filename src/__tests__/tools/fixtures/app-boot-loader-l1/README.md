# App boot loader migration fixture

`styles.js.txt` preserves the legacy theme expressions described by the
`l1-app-boot-loader` ruleset in `migration-rules.json`. The live loader uses
design tokens, so this fixed input keeps testing the migration tool against
the original expression shapes.

`brandSystemMigration.test.js` applies the same rules and assertions to this
fixture. Keep its executable tokens stable. The `.txt` extension keeps the
fixture outside lint and UI literal scans.
