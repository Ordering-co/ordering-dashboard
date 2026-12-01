# Evaluations

- `whatsapp-bot-without-brands/`, `store-without-delivery-zone/`, `product-without-category/`: scenario cases in the
  `claude plugin eval` layout (`prompt.md`, `case.yaml`, one assertion per file in `graders/`). Run them from this folder with
  `claude plugin eval . --allow-tools Write,Bash` or with the skill-creator workflow (with and without the skill).
- `trigger-queries.json`: 9 prompts that should load the skill and 10 near misses that should not (backend, controller-only,
  tests, translations, tokens, CI, plugin release, marketing copy, another repo). `trigger_in_repo.py` runs them inside the repo.
Use a local or synthetic project for these scenarios. Write results outside the
checkout. The optional trigger utility invokes the installed model CLI.
