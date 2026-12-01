# WhatsApp bots calibration fixtures

Each `<name>.js.txt` preserves a legacy component input containing literal
design values and legacy UI dependencies. Brand creation already uses a
Product component, so the fixture also exercises mixed component families.

`designCoherence.test.js` builds a temporary fixture tree, substitutes these
files for the live components and runs the same analyzer. The calibration
checks that the analyzer still detects literal values and legacy imports.
Keep executable tokens stable; neutral distribution comments do not change
that purpose. The `.txt` extension excludes these inputs from lint and UI
literal scans.
