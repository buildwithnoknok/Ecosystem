<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Maker agent guide

One address a maker gives their AI agent so it can build a noknok product (manifest +
product.py) without other help:

**https://raw.githubusercontent.com/buildwithnoknok/Ecosystem/main/software/agent-guide/llms-full.txt**

| File | Written by | What |
|---|---|---|
| [`llms.txt`](llms.txt) | hand | Entry point in the llms.txt style: what noknok is, links to the parts. |
| [`recipes.md`](recipes.md) | hand | The workflow for an agent: steps, rules, recipe prompts, checklist, publishing. |
| [`modules.md`](modules.md) | **generated** | Module API reference from the brain library docstrings (brain-Pico `software/`). |
| [`llms-full.txt`](llms-full.txt) | **generated** | Everything in one file: the above plus authoring-products.md, product-manifest.md, the schema, roles.md, the third-party registry and four complete example products from `poc`. |

## Keeping it current

- Rebuild after any change to the brain library API, the manifest spec or the examples:
  `python software/tools/build_agent_guide.py` (brain-Pico and poc cloned next to Ecosystem),
  then commit the result.
- The workflow `agent-guide.yml` runs `--check` on every push here and fails when the
  committed files are out of date. It also runs the validator on the four example products.
- Every night it rebuilds the guide against the current brain-Pico and poc `main` and commits
  `modules.md` + `llms-full.txt` itself when only those sources moved (a version bump or a
  better docstring in brain-Pico). A renamed or removed API, or an example that fails the
  validator, still turns the run red.
- Site mirror: https://buildwithnoknok.github.io/llms.txt is a byte copy of `llms.txt`
  (its links are absolute). The workflow fails when the two differ, so after editing
  `llms.txt` copy it to the root of the buildwithnoknok.github.io repo.
- An API that is renamed or removed in the brain library makes the build fail with the name,
  so the guide never points at a function that is gone.
- The version line at the top of both generated files says which versions they were built from.

Improve the module reference by improving the docstring in brain-Pico, never by editing
`modules.md`. Story: Jira DEV-174.
