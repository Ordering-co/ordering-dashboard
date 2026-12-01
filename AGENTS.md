# Agent guidance

Read CLAUDE.md and setup.md before editing. Configure development and optional services with your own authorized project and accounts. Changes to settings must follow docs/SETTINGS.md and docs/SETTINGS_DISTRIBUTION.md. Preserve the in-tree controllers/UI, dependency lockfile and third-party notices. Never commit credentials or local tenant secrets.

Run lint, build, i18n generation/completeness and relevant tests. Keep Settings in its existing hub; preserve addon visibility and route/palette indexing. Publication, deploy, live sync and authenticated operations require the repository owner's authorization.

## Dashboard UI

Use the existing Product wrappers and semantic tokens for new and changed UI.
Read [Brand](docs/BRAND.md) and the [redesign playbook](docs/REDESIGN_PLAYBOOK.md).
Assign new UI directories to a family in the ownership configuration and run the
UI literal, ownership and design coherence checks. Keep the checks and their
baselines enforcing the existing limits.

For pages, panels and forms, use the local
[Dashboard design skill](.claude/skills/ordering-dashboard-design/SKILL.md).
Walk through the flow in an empty project using local fixtures. Help people
create a missing dependency from the form or return to the same step with their
draft intact. Explain what to do when permissions prevent either path.

Optional dashboard modules are managed under Settings > Dashboard > Modules.
The Schools page uses the same toggle. See the [menu import guide](docs/MENU_IMPORT.md)
for image publication and resuming a checkpointed import.
