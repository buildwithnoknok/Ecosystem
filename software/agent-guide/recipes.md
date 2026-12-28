<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Building a noknok product: the workflow for AI agents

You are an AI agent and a maker asked you to build a noknok product. This page is your
workflow. The facts it relies on are in the other parts of this guide: the product contract
(authoring-products.md), the manifest spec (product-manifest.md + schema) and the module
API (modules.md). In llms-full.txt they all follow this page.

## What you deliver

One folder:

| File | What |
|---|---|
| `manifest.json` | The product manifest. Must pass the schema. |
| `product.py` | The script the brain runs. MIT, SPDX header in the first lines. |
| `README.md` | What the product does, how to wire it, and the licence line: "The script is MIT; the manifest and the picture are CC BY-SA 4.0." |
| `image.webp` | Optional. A real photo, WebP, 640 x 640 px, transparent background, at most 60 KB. Do not invent one. |
| `test_<id>.py` | A logic test against the PC simulator (step 5). Required for a product that goes into the noknok catalog. |

Firmware, the brain library and the app are NOT yours to change. If the product needs a
module or a module function that does not exist, stop and tell the maker.

## The workflow

1. **Pin down the product with the maker.** Which modules, how many of each, what each
   control does, what the customer can change in the app. Only modules listed in modules.md
   exist. Write the controls down: they become the manifest's `controls[]`.
2. **Pick the closest example and start from it.** The examples in llms-full.txt (and all
   products in the poc repo) are real, tested products:
   - one module, app settings: `button-light`
   - many identical modules used as a list: `whack-a-mole`
   - a USB LED module next to I2C modules: `breathing-guide`
   - a Display and public data from the internet: `bus-stop-board`
3. **Write `manifest.json`.** `id` kebab-case ending `-v1`, `"source": "community"`, and
   `"maker": {"name": ..., "url": ...}` if the maker wants a credit. `setup_pattern` and the
   module `type` values are controlled vocabulary (see the schema `enum`s). `module_firmware`
   gives a `min` for every required noknok module type (copy the value from a current
   example). Every `config_schema` entry has a `default` (except `info`). `files[]` has one
   entry with `"dest": "product.py"` and as `url` the raw address the script will have once
   published: `https://raw.githubusercontent.com/buildwithnoknok/poc/main/scripts/<name>.py`
   (the validator reads the local `product.py` next to the manifest). Then
   `python tools/validate_product.py --fix-hashes --folder <dir>` writes each file's `size` and
   `sha256`; run it again after every change. Helper modules or data files are extra `files[]`
   entries (at most 8 files, names not used by the brain; see product-manifest.md).
4. **Write `product.py`.** Follow the lifecycle in authoring-products.md: `Conductor()`,
   `enumerate()` (or `enumerate_all()` when a USB module is used), check the modules you need
   are there, signal ready, main loop. Use `c.settings` for everything the app may change.
5. **Test the logic on the PC.** Clone `https://github.com/buildwithnoknok/poc`. In
   `tools/sim/`, `fakebrain.py` runs a product.py against fake modules and a fake clock:
   ```python
   from fakebrain import Sim
   sim = Sim(buttons=2, knob=True, display=True, buzzer=True)   # leds16=True / leds=True for LEDs 16x / 8x
   sim.tap(0, t=1.0)                 # press LED Button 0 at 1 s
   sim.turn(2.0, 3)                  # turn the knob 3 steps at 2 s
   sim.run("product.py", seconds=10)
   print(sim.log)                    # (time, what, detail): what was shown, lit, played
   ```
   Copy a `test_*` function from `tools/sim/test_products.py` as a template; check what the
   product shows, plays and lights, not only that it runs. With brain-Pico cloned next to poc,
   the constants (and `noknok_feeds`) are the real library code. The simulator checks logic, not I2C
   or real timing.
   **A product that goes into the catalog needs this test:** the pull request adds it as a
   `test_<name>` function to `tools/sim/test_products.py`, and the check fails without it.
6. **Run the validator and fix every ERROR:**
   `python tools/validate_product.py --folder <your folder>` (poc repo root; Python 3,
   standard library only; add `--json` for machine-readable output). It checks the schema,
   the script (parses, size, header, forbidden calls) and the README licence line. WARNINGs
   are for the human reviewer; say in your answer which ones remain and why.
7. **Hand the folder back to the maker** with: what it does, the wiring, the validator
   result, the simulator result, and what still needs a test on a real brain.

## The rules (the validator enforces most of them)

- **No file writes** from product.py, ever (a power cut during a write can wipe the brain).
  Keep state in RAM; app settings go through `c.settings`; small values that must survive a
  power cut: `noknok.store()`. Details: authoring-products.md, Gotchas.
- **No network code.** No `socketpool`, `ssl`, `adafruit_requests`, `wifi`. Public data comes
  only through `noknok_feeds` (and then the manifest says `"needs": ["internet"]`).
- **No secrets** in any file: no passwords, keys, tokens. Never read `settings.toml` or call
  `os.getenv`.
- **No `storage` or `microcontroller` imports.** The brain owns them.
- **Small script:** under about 30 KB including comments (error above 45 KB). The brain keeps
  the script text in RAM.
- **Guard every read:** module reads can return `None`. Never treat `None` as 0.
- **Factory reset is the brain's.** Do not build your own; describe it in `controls[]` like
  the examples do.
- **Power:** many lit LEDs draw real current. Products with more than a few LED Buttons at
  full brightness, or a LED ring, need a proper USB-C power supply; say so in the README.

## Recipe prompts

A maker can give you one of these, or write their own in the same shape:

- "Build a noknok product for 2 players: each has an LED Button; the Buzzer starts a round
  after a random delay; the first to press wins and their button flashes. The Display shows
  the score. First to 5 wins; the target score is an app setting."
- "Build a noknok night light: the noknok LEDs 16x glow warm white, the Knob sets the
  brightness, a press on the Knob switches it off. Colour, brightness and an auto-off timer
  are app settings."
- "Build a noknok desk timer: the Knob sets minutes, the LED Button starts and stops, the
  Display counts down, the Buzzer rings at the end."

## Checklist before you hand back

- [ ] Only modules from modules.md; module `type` values from the schema.
- [ ] `manifest.json`: `id` ends `-v1`, `source` is `community`, `controls[]` describes every
      control including the factory reset, every setting has a default.
- [ ] `product.py`: SPDX MIT header, follows the lifecycle, `c.settings` for app values,
      no file writes, no network, no secrets, under 30 KB.
- [ ] `README.md` with wiring and the licence line.
- [ ] A `test_*` logic test that checks what the product does, passing in the simulator
      (or the reason it could not run).
- [ ] `validate_product.py --folder` shows no ERROR.

## Publishing (the maker does this, not you)

Everything about noknok products is open. A product reaches the noknok app in one of two ways:

- **Pull request:** fork `buildwithnoknok/poc`, put the files in `manifests/`, `scripts/`,
  `images/`, propose the product's line in `manifests/catalog.json` (see the poc README,
  "Contributing a product"), open a pull request. The same validator and the simulator tests
  run on it (a catalog product without a `test_*` function fails). A maker may propose catalog
  changes, but only the noknok team merges them. In the poc repo the script goes to
  `scripts/src/<name>.py`: every catalog product ships precompiled to `.mpy` (ADR-015), and the
  reviewer builds that from your source (poc README, "Precompiled products").
- **Without GitHub:** the noknok upload page, linked from the poc README.

To try it on their own brain first, the maker pairs the computer with the brain once, names their
GitHub source in the brain's settings, and then runs
`python tools/dev_install.py --manifest <raw URL of the pushed manifest> --brain <brain address>`
(poc repo). Every step, and a quick way to try a change without a push:
[own-product.md](https://github.com/buildwithnoknok/Ecosystem/blob/main/software/own-product.md).
Nothing is published by that.

After the automatic checks a person from the noknok team reads the script, because it will
run on customers' devices. Merged to `main` = published.

## About this guide

The module API reference and llms-full.txt are generated from the brain library and the
specs on every change, so they match the code. The version line at the top of llms-full.txt
says which versions it was built from. Found something wrong or missing? Open an issue in
`buildwithnoknok/Ecosystem`.
