# Product Manifest — Structure Reference

A **product manifest** is one JSON file that tells the noknok app and the brain
everything needed to turn a pile of modules into a working product: which
modules it needs, which firmware they must be new enough to run, which script to
install, and how to guide the customer through setup.

It is an **open spec** — anyone can publish a product by publishing a manifest.

- Machine-checkable version: [`product-manifest.schema.json`](product-manifest.schema.json)
- How to build a product start to finish: [`authoring-products.md`](authoring-products.md)
- This file: what every field means and why.

Manifests live in the public [`poc`](https://github.com/buildwithnoknok/poc) repo
under `manifests/`, and are listed in `catalog.json`, which the app fetches first.

---

## Full example

```json
{
  "id": "smart-lamp-v1",
  "name": "Smart Lamp",
  "version": "1.0.0",
  "author": "buildwithnoknok",
  "requires": ["usb_host"],
  "price": 0.0,
  "setup_pattern": "Setup 3 (USB-C + I2C)",
  "description": "A configurable lamp: a USB LEDs module for light, a button to switch it on/off, one knob for brightness and one for colour, and a buzzer for confirmation sounds.",

  "modules_required": [
    { "type": "usb_leds",   "count": 1 },
    { "type": "led_button", "count": 1 },
    { "type": "knob",       "count": 2 },
    { "type": "buzzer",     "count": 1 }
  ],

  "module_firmware": {
    "usb_leds":   { "min": "1.8.1" },
    "led_button": { "min": "2.1.0" },
    "knob":       { "min": "2.1.0" },
    "buzzer":     { "min": "3.3.1" }
  },

  "files": [
    {
      "dest": "product.py",
      "url": "https://raw.githubusercontent.com/buildwithnoknok/poc/main/scripts/smart_lamp.py",
      "version": "1.0.0",
      "required": true,
      "size": 13634,
      "sha256": "7384f9e060a1b7003cfda6f94a6bca35111a58b6755af8583bd2343b328d452c"
    }
  ],

  "3d_files": [],
  "assembly_guide": [
    "Connect the USB LEDs module to the DataHub, and the DataHub to the PicoHub.",
    "Connect the LED Button, both Knobs and the Buzzer to the PicoHub I2C ports.",
    "Plug the Pico into power.",
    "Run setup in the noknok app — you'll be asked which button and which knob does what."
  ],

  "roles": [
    { "id": "power_button",    "module_type": "led_button", "prompt": "Press the button you want to use to switch the lamp on and off" },
    { "id": "brightness_knob", "module_type": "knob",       "prompt": "Turn the knob you want to use for brightness" },
    { "id": "color_knob",      "module_type": "knob",       "prompt": "Turn the knob you want to use for colour" }
  ],

  "config_schema": []
}
```

---

## Identity

| Field | Required | Notes |
| --- | --- | --- |
| `id` | yes | Kebab-case, ending `-v<major>`, e.g. `smart-lamp-v1`. Must match the `id` in `catalog.json`. Bump the `-v<n>` suffix only for a breaking redesign — it is a different product, not a new version. |
| `name` | yes | Human-facing name shown in the app. |
| `version` | yes | Semver of the **product** (manifest + script together). Bump on any change to either. |
| `author` | yes | `buildwithnoknok` for first-party; a maker handle for community products. |
| `price` | no | In the app's currency. `0.0` for free. |
| `description` | yes | One-paragraph plain-language pitch for the app's listing. |

## Hardware shape

| Field | Required | Notes |
| --- | --- | --- |
| `requires` | no | Brain capabilities the product needs beyond I2C (DEV-268): `usb_host` (a USB host port, for USB modules), `i2c_b` (a second I2C bus), `ble`, `files` (installs a multi-file product, code.py 0.65+). Leave it out and it is derived: `usb_host` when `modules_required` has a `usb_*` module, `files` when `files[]` has more than one entry, else nothing. The brain reports what it has in `hello.capabilities` (code.py 0.49+); the app does not send the WiFi details to a brain that lacks a need, and the brain refuses `provision` with reason `brain_lacks`. A written list that leaves out `usb_host` while a USB module is required is a validator error. |
| `noknok` | no | The oldest noknok release the product runs on, e.g. `"2.1"` (schema 1.4.0, DEV-395). See [`noknok`](#noknok--the-release-a-product-needs). **Do not use it in catalog products yet.** |
| `network` | no | The internet hosts the product contacts, as plain host names (schema 1.5.0, DEV-403), e.g. `["api.open-meteo.com"]`, including those of the `noknok_feeds` providers it uses. It is for the human review and the product page: the brain cannot enforce it. `validate_product.py` flags a host in the code that is missing here (a flag, not an error). |
| `needs` | no | What the customer's home must provide that is not a module (DEV-281): `["internet"]` = the product reads public data over the home Wi-Fi (bus departures, weather, power price). The app shows "needs your home Wi-Fi" on the product page. Unlike `requires` the brain never refuses a product because of `needs`: it is information, and a product must keep working (show "no data") when the network is away. `validate_product.py` makes `needs: ["internet"]` mandatory when the script imports `noknok_feeds`. |
| `brain_type` | no | **Deprecated** (DEV-268), ignored. It named a board (`pico_w`) instead of a need, which would have hidden every product from another brain (ESP32-S3, RDM-24). Old manifests may keep it; the validator warns. |
| `setup_pattern` | yes | Controlled vocabulary describing bus topology, **not** free text. I2C-only products are `"Setup 1 (I2C only)"`; anything using a USB module is a Setup 2/2b/3 variant. See the schema `enum`. |
| `modules_required` | yes | `[{ type, count }]` — what the customer must own. The app checks these against what enumerates on the brain. Identical modules are fine; enumeration gives each a unique address. An entry may carry `"thirdparty": true` for a Qwiic / Stemma QT board from `thirdparty-boards.json` (see authoring-products.md, "Third-party boards"). |
| `modules_optional` | no | Same entries as `modules_required` (schema 1.2.0, DEV-360): modules the product uses when they are there and runs without. The app lists them under "Optional" and never reports them missing; older apps ignore the field. A type is required or optional, not both. `product.py` must check for each one (`if c.display:`). They count in the `power` block, and `module_firmware` may name a minimum for them. |

**Fixed addresses (`address`, schema 1.2.0, DEV-360).** noknok modules get their address from enumeration. A
third-party board has a fixed one, and an entry with `"thirdparty": true` can state it: `{ "type": "soldered_pir",
"count": 1, "thirdparty": true, "address": "0x30" }`. It must be one of the board's addresses in
[`thirdparty-boards.json`](thirdparty-boards.json), with `count` 1 (one entry per board). There is no bus on purpose: the
customer may use any port. The brain recognises boards that have an ID by itself. A board without one (the Soldered PIR)
it names from this field (brain library `noknok_thirdparty` 0.4.0, DEV-367). Older brains do not read the field, so
`product.py` also names the board at the same address, and `validate_product.py` checks that the script uses it.

`type` comes from a controlled vocabulary shared with `module_firmware` and
`roles`: `buzzer`, `knob`, `led_button`, `usb_leds`, `usb_leds_16x`,
`usb_datahub`, `usb_powerhub`, `usb_picohub`, `display`. It must match what the
Conductor exposes (`c.buzzer`, `c.knob`, `c.ledbutton`, `c.leds`, `c.leds16`,
`c.display`). `usb_leds` (8× RGB) and `usb_leds_16x` (16× RGBW) are different
modules: a product written for one does not get the other.

## `noknok` — the release a product needs

```json
"noknok": "2.1"
```

One number instead of a list of minimum versions: a [noknok release](release-record.md) is one tested set of brain code
and module firmware. The brain (code.py 0.89+) compares it before it downloads any product file:

| Brain is on | Product says `"2.1"` |
| --- | --- |
| 2.1.0, 2.3.2 | installs |
| 2.0.0 | refused: update the brain first |
| 3.0.0 or 1.9.0 | refused: made for another major number |
| `unknown` (never brought to a release) | refused: update the brain first |

A refused product changes nothing: the old one keeps running. Older brains ignore the field, so keep `module_firmware`.
A product from a maker's own source (`NOKNOK_DEV_SOURCES`) is not checked, so parts can be tested before their release.

Brains with code.py 0.95 or newer do not refuse an older release or `unknown`: they install the newest release first, then the product.

## The signature file (`<manifest>.sig`)

A manifest can have a signature next to it, for example `smart-lamp-v1.json.sig`. The manifest itself does not change.
A brain with the noknok image installs a catalog product only with a good signature made by noknok, from code.py 0.140 on (comes with
release 2.1.0; `NOKNOK_ALLOW_UNSIGNED = 1` in `settings.toml` switches it off for a bench). Every change to a signed manifest, also a space, needs a new signature.

**Makers need no signature:** products from your own source (`NOKNOK_DEV_SOURCES`) install without one.
All catalog products are signed. The `signatures` check in poc fails on a wrong or missing signature. Details:
[brain-Pico `tools/signing`](https://github.com/buildwithnoknok/brain-Pico/blob/main/tools/signing/README.md).

## `module_firmware` — a floor, not a pin

```json
"module_firmware": { "buzzer": { "min": "3.3.1" } }
```

**This is the field people get wrong, so it is worth being precise.** A manifest
does **not** say which firmware version to install, and does **not** carry a
`.bin` URL. It states the *oldest* firmware the product works against. What
actually gets installed is whatever that module's repo currently publishes.

| Key | Required | Notes |
| --- | --- | --- |
| `min` | yes | Oldest firmware version this product works against, semver. |

Why it works this way:

- **Module firmware is backwards compatible**, so a product written against
  buzzer 3.3.1 runs fine on 3.5.0. Pinning an exact version would mean editing
  every manifest each time any firmware is fixed, and would hold the fleet back
  on old firmware for no reason.
- **The old design was actively unsafe.** It pinned a version *and* a URL — the
  version in the `poc` repo, the bytes in the module repo, with the URL pointing
  at `main`. So the URL always served the newest binary while the manifest still
  named an old version, and the two drifted apart silently.

`min` should therefore change **rarely** — only when the product starts relying
on a firmware feature that did not exist before. Provisioning refuses to install
if the module's published firmware is somehow *older* than `min`, which means
someone published a product against firmware that never shipped.

Where "current" comes from: the brain reads
[`modules.json`](modules.json) to find the module's repo, then that repo's
`firmware/index.json`. Full mechanism, including the flash-`layout` safety
gate, is in [`firmware-index.md`](firmware-index.md).

## `files` — what gets installed on the brain

A product is `product.py` plus, if it wants, up to seven more files: helper modules (`.py` or
`.mpy`), a driver for a non-noknok board, or data files (`.json`, `.txt`, `.bmp`, `.bin`).

**How it is installed (DEV-120, code.py 0.65+).** The app sends the brain the manifest's own raw
URL (`manifest_url`); the brain reads `files[]` itself. It downloads every entry into a free slot
folder (`/data/p0` or `/data/p1`), checks each file (size and `sha256` against the manifest, a
compile check for `.py`, the format header for `.mpy`), and only when every `required` file is in
switches to the new slot. A failed required file or a power cut leaves the old product running;
never half a product. A file with `"required": false` that fails is left out and the product
starts without it.

**`size` and `sha256` are required for every entry** (DEV-365, code.py 0.87+), also for an optional file and
for a manifest from your own source: the brain refuses the whole install before it downloads a file, and it
installs nothing without a `manifest_url` (apps before 1.16.0).

- **Sources.** The brain accepts files only from the reviewed `poc` repo:
  `https://raw.githubusercontent.com/buildwithnoknok/poc/main/...` (decided 4 Dec 2026). To try an
  unpublished product on your own brain, add your source to its `settings.toml`
  (`NOKNOK_DEV_SOURCES = "https://raw.githubusercontent.com/<you>/"`, needs USB access to the brain), pair
  your computer with it and use `tools/dev_install.py`: [own-product.md](own-product.md).
- **Importing a helper.** The product runs from its slot folder, which is first on the import path:
  `import my_helper` finds `my_helper.py` / `my_helper.mpy`. A data file is read next to the
  script: `open(__file__.rsplit("/", 1)[0] + "/stops.json")`. Read only — never write files.
- **Names.** Lower-case letters, digits and `_`, no folders. Names the brain itself uses are
  refused so a helper can never replace brain code: `noknok*`, `adafruit_*`, `code`, `boot`,
  `main`, `safemode`, `settings`, `product` (except `product.py`), built-ins such as `json`, and any
  library already on the brain.
- **Limits.** At most 8 files and 128 KB together. Prefer `.mpy` for big helpers (less RAM; build
  it with the `mpy-cross` of the brain's CircuitPython version).
- **More than one file** means older brains (before code.py 0.65) cannot run the product: the
  validator then derives `requires: ["files"]`, and the app refuses such a brain with "update the
  brain" instead of installing half of it.
- **Older apps** send only `script_url` (the `product.py` entry). The brain then installs
  `product.py` alone, as it always did, without the hash check.
- **Catalog products are precompiled** (ADR-015, DEV-364): `product.py` is a one-line stub
  `import <product>_core` and the program is `<product>_core.mpy` (mpy-cross 11.0.0, format 6),
  built in the poc repo from the open source `scripts/src/<product>.py`; the compact
  `<product>_core.py` it was compiled from sits next to it. So every catalog manifest has two
  files and `requires: ["files"]`; an older app or brain that installs only `product.py` would
  have the stub alone, and current apps refuse such a brain with "update the brain".

| Key | Required | Notes |
| --- | --- | --- |
| `dest` | yes | File name on the brain (rules above). Exactly one entry is `product.py`. |
| `url` | yes | Raw URL in the `poc` repo (`.../poc/main/scripts/...`). Must be pushed to `main`: unpushed means uninstallable. |
| `version` | yes | Version of this file. Informational. |
| `required` | yes | `true`: the install fails when this file can't be fetched or checked, and the old product keeps running. `false`: optional. `product.py` is always required. |
| `size` | yes | Bytes. Written by `python tools/validate_product.py --fix-hashes <folder or id>` in `poc`, never typed. |
| `sha256` | yes | Lower-case hex SHA-256 of the file, written by the same `--fix-hashes`. The validator fails when it no longer matches the file (run `--fix-hashes` after every change); the brain refuses a file that does not match. |

## `roles` — telling identical modules apart

```json
"roles": [
  { "id": "brightness_knob", "module_type": "knob", "prompt": "Turn the knob you want to use for brightness" }
]
```

| Key | Required | Notes |
| --- | --- | --- |
| `id` | yes | Used in `product.py` as `c.role["<id>"]`. |
| `module_type` | yes | From the module-type vocabulary. |
| `prompt` | yes | Shown to the customer. Input modules ask for an interaction (press / turn); output modules use cue-and-confirm. |

**Leave `roles` as `[]`** unless the product needs to tell *identical* modules
apart by physical position. Whack-a-Mole has ten LED Buttons and no roles — every
button is interchangeable, so it iterates `c.ledbutton` instead. Smart Lamp has
two knobs that do different jobs, so it needs roles. See [`roles.md`](roles.md).

## Presentation and extras

| Field | Required | Notes |
| --- | --- | --- |
| `assembly_guide` | no | Ordered plain-language steps shown in the app. |
| `source` | no | `"noknok"` (default) or `"community"` for maker products (ADR-010). Community products get a small "Community" label in the app. |
| `maker` | no | Maker credit: `{ "name": "Ada", "url": "https://ada.example" }`; `url` optional and https only (other links are ignored). Shown on the product page as "Made by Ada", tappable when a link is given. Leave it out for no credit. |
| `image` | no | Product picture for the app's catalog, product page and setup screens: raw URL of `images/<product-id>.webp` in the public `poc` repo. WebP, 640 x 640 px, transparent background, subject centred (~8% margin), max 60 KB, a real photo, CC BY-SA 4.0. Missing, unreachable or broken = a neutral placeholder; the app keeps a copy for offline starts. Replacing a picture: new file name (`<id>-v2.webp`) + update the field (the raw host caches ~5 min). |
| `3d_files` | no | Printable housing, one entry per part (DEV-280): `{ "part": "Base", "file": "https://raw.githubusercontent.com/.../focus-timer-base.stl", "qty": 1, "orientation": "face down", "notes": "PLA, 0.2 mm, no supports" }`. `part` and `file` are required; `qty` defaults to 1 (4 pucks = `qty: 4`); `orientation` and `notes` are short plain text for the print dialog. The file is STL or 3MF; STEP sources are not listed here (they are release assets of the repo that owns the housing). Add the list when the housing is designed and printed; a part that was not printed yet stays out. |
| `config_schema` | no | Customer-configurable settings (v2, DEV-34) — rendered by the app, read by `product.py` via `c.settings`. See below. |

### `config_schema` v2 — the manifest carries the schema, the device carries the values

Since brain-Pico `code.py` 0.17 / `noknok.py` 1.8 (Sep 2026) this is real: the app
renders a settings page from the list, reads and writes the values over the device
protocol (`settings.get` / `settings.set`, see `brain-Pico/docs/provisioning-http-api.md`),
and `product.py` reads them with `c.settings.get(id)`. A knob turn and the app change
the same value; the device is the source of truth, last write wins.

```json
"config_schema": [
  { "id": "on",          "type": "toggle", "label": "Lamp on",     "default": true },
  { "id": "brightness",  "type": "slider", "label": "Brightness",  "min": 0, "max": 255, "step": 1, "default": 180 },
  { "id": "color",       "type": "color",  "label": "Lamp colour", "default": "#FFAF5F" },
  { "id": "mode",        "type": "select", "label": "Mode",        "options": [{"value": "solid", "label": "Solid"}, {"value": "breathe", "label": "Breathe"}], "default": "solid" },
  { "id": "name",        "type": "text",   "label": "Name",        "max_length": 24, "default": "" },
  { "id": "sundown_at",  "type": "time",   "label": "Sundown at",  "default": "21:00" },
  { "id": "temperature", "type": "info",   "label": "Temperature", "unit": "°C", "decimals": 1,
    "help": "Chip temperature of the LED module" }
]
```

| type | value | extra keys |
| --- | --- | --- |
| `toggle` | `true` / `false` | — |
| `slider` | number in `[min, max]` | `min`, `max` (required), `step`, `unit` |
| `color` | `"#RRGGBB"` | — |
| `select` | one of `options[].value` | `options: [{value, label}]` (required) |
| `text` | string | `max_length`, optional `help` (shown under the field) |
| `time` | `"HH:MM"` local time | — |
| `info` | **read-only**: number, string, boolean or `null`, supplied live by `product.py` | `unit`, `decimals`; **no** `default` |

**`text` settings carry free text from the customer** (a bus stop, a town, a line filter). Rules: always set `max_length`
(the brain stores the value verbatim) and a `default` that works (the Bus Stop Board defaults to `Bern, Bahnhof`); in the
script treat the value as untrusted: `str(...).strip()`, fall back to the default when empty, never use it as a file name or
in `eval`. A data product passes it to a `noknok_feeds` provider, which URL-encodes it. The app asks for the text once, the
brain keeps it in the settings Store (see `authoring-products.md`, "Settings").

**`info` — a live value the customer can see but not change** (noknok.py 1.11+, DEV-46),
e.g. a module's temperature, a counter, "Brightness limited (warm)". `product.py`
provides it with `c.settings.info(id, fn)`; the brain calls `fn` every time the app asks
(about every 3 s while the settings page is open) and returns the results in
`settings.get` as `info{}`. Never stored, never written to flash, never in
`config_defaults`, and `settings.set` rejects it as `read-only`. The app shows `—` while
the value is `null` (no provider registered yet, or the provider failed).

Rules: `default` is **required** for every entry except `info` (the app sends all defaults to the
brain at install as `config_defaults`, so device and app agree from first boot);
`id` is lowercase snake_case; optional `group` sections the page, `help` adds a hint.
The **app validates** input fully against the schema (ranges, options, lengths). The
**brain** never sees the schema, so it checks only what it can derive from the
defaults: the value's type must match its default (boolean / number / string), a
default shaped `#RRGGBB` or `HH:MM` forces that format, and size limits apply (32 keys,
key ≤ 32 chars, string ≤ 256 chars, scalars only). Mismatches come back in `rejected`.
Ranges and `select` options are **not** checked by the brain, so `product.py` clamps
(never trust a value blindly). The app finds the product through `hello`: it returns
`product.id` (the manifest id saved with the WiFi credentials at setup) and the script
file name; the app takes the catalog manifest with that id, or, for older setups without
an id, the one whose `product.py` URL ends in that file name.

Lifetimes: same product reinstalled → values **kept** (new entries get defaults,
removed ones are dropped); different product → **replaced** by its defaults;
`settings.reset` → defaults; factory reset → everything wiped. Values live in the
brain's runtime Store (nvm) — never in a file (DEV-18) — written only when
changed and only after 5 s without further changes.

`time` caveat: the brain has no battery clock. Online products get the time via NTP
(brain `noknok_clock`: time zones + summer time, re-sync every 6 h, DEV-296). Without
internet, or on purpose (some set a clock a few minutes ahead), the clock can be set by
hand (DEV-370, noknok_clock 1.2.0): the app's clock card (`/rpc clock.set`) or the
product's own menu (`clk.set_local(h, m, zone)`). A time set by hand is always accepted and
kept as an offset to internet time: it survives NTP syncs and, with WiFi, power cuts
(saved in the brain's Store). Without WiFi there is no time after a power cut until it is
set again. Setting the clock back to internet time (or the app's "Use internet time")
clears it. `clk.source` (`ntp` / `manual` / `none`) lets a product show it differently
(Smart Alarm Maxi: amber digits). Set `clk.zone` to the product's time zone so the app's
"Set time" uses it too. The app shows its clock card for any product whose brain offers
`clock.get` / `clock.set`.

## `controls` — the user manual (optional)

```json
"controls": [
  { "control": "Button short press",   "action": "Next brightness: off → 1 → 2 → 3 → 4 → 5 → off" },
  { "control": "Button hold (1 s)",    "action": "Next colour — one step per hold" },
  { "control": "Hold button while plugging in", "action": "Factory reset (keep holding until the LED flashes)" }
]
```

One row per gesture, in the order a customer should learn them, `control` = the
gesture, `action` = what happens. The app renders the list on the device page as
**How to use**. Keep rows to one line each — it is a table on a phone, not a manual.
Always end with the factory-reset row (the boot-hold gesture, see
authoring-products.md) or, for a product with nothing pressable, a row that says
to reset from the app. The brain never reads this field.

---

## `power` — what supply the product needs (optional, schema 1.1.0)

> **Status: in the schema since 1.1.0 (DEV-214, 10 Dec 2026).** Optional: a manifest without `power`
> stays valid. This section is the single home for the field's definition; the module numbers live in
> [`modules.json`](modules.json). The brain does not read this block.

A product declares its power figures, so the app can tell the customer which charger to use
("Use a USB-C charger with 5 V / 3 A or USB-PD, 15 W or more"). The manifest holds the **plain figures** of its modules,
with no margin and no rounding (DEV-363, schema 1.3.0); the app rounds them up (see *Where rounding
happens* below). The block is **computed**, not hand-written: the
generator [`tools/power_block.py`](tools/power_block.py) adds up the module values for the product's
`modules_required` and `modules_optional` (x `count`). The brain does not read this block; it reports what it measures, and
the app compares the two.

```
python software/tools/power_block.py --write ../poc/manifests/my-product.json   # from the Ecosystem root
python software/tools/power_block.py --check ../poc/manifests/*.json            # stale blocks -> exit 1
```

Run `--write` again whenever the product's modules change, and bump the product's `version`.

```json
"power": {
  "min_v": 4.75,
  "typ_a": 0.51,
  "peak_a": 1.19,
  "estimate": true,
  "computed_from": "modules.json power, registry <version>"
}
```

| Key | Meaning |
|---|---|
| `min_v` | lowest 5 V rail voltage at which every module of the product works: the highest module `min_v`, never below the USB floor of 4.75 V |
| `typ_a` / `peak_a` | current at the 5 V input: sum of the modules' typical / peak current plus the brain base. Adding the peaks is deliberately conservative |
| `supply` | **legacy** (schema 1.1.0 / 1.2.0): the rounded recommendation. No longer written; a manifest that still has it stays valid and `--check` ignores it |
| `estimate` | `true` while any module value used is not measured yet, or a module has no values (it then counts as 0 mA and is named in `computed_from`). Estimated numbers only choose the recommended supply; the app never raises a warning from them |
| `computed_from` | where the numbers came from: `modules.json power, registry <version>` |

**Where rounding happens (DEV-363).** In the **app**, never in the manifest, and not in the brain (it does
not read this block, ADR-008). The app recommends a 5 V charger of `peak_a` x 1.25, rounded up to
1 / 1.5 / 2 / 3 A; above 3 A rounded up to 0.5 A steps. USB Power Delivery (USB-PD): required above 3 A,
recommended with a USB module, else not needed.

**A product with a USB module** (`usb_*` in `modules_required` or `modules_optional`) gets at least
**"USB-C charger with 5 V / 3 A or USB-PD, 15 W or more"**, however little it draws (DEV-486). The reason is not the
current it uses: on a plain 5 V charger the PicoHub powers its USB port only if the charger *announces* at least
1.5 A over USB-C. The amps printed on a charger are not what it announces. A tester's 5 V / 2 A charger left the
LEDs 16x dark, a 5 V / 3 A one worked at once (this is the probable cause, it was not measured). A charger with an older USB-A socket cannot be relied on for this.
The rule lives in the app: a manifest needs no change for it.

The app writes the words. Reference implementation and its table:
`recommend()` in [`tools/power_block.py`](tools/power_block.py) (tested in `tools/test_power_block.py`).

**Module values** live in [`modules.json`](modules.json) (registry 2.2.0+) as an optional `power`
entry per module, `{"min_v", "typ_ma", "peak_ma", "measured"}` at the 5 V input: `min_v` in V or
`null` (no limit above the USB floor), `typ_ma` / `peak_ma` in mA, `measured` naming the evidence when
all three values are measured, else `null`. The brain base (Pico 2 W + PicoHub, WiFi on) is the
top-level `brain_power`, added once per product. Third-party boards (DEV-251) can carry the same
`power` entry in `thirdparty-boards.json`; none does yet. Current values:

| Module | min_v | typ | peak | Measured? |
|---|---|---|---|---|
| Brain base (Pico 2 W + PicoHub, WiFi on) | 3.5 V | ~50 mA | 250 mA | typ yes; peak estimated |
| noknok Display | 3.8 V | ~70 mA | 150 mA | min_v and typ yes; peak estimated |
| noknok LEDs 16x | - | ~350 mA (standard USB budget) | ~630 mA (full white, 3 A source) | yes |
| noknok LED Button | - | 20 mA | 50 mA | estimated |
| noknok Knob | - | 10 mA | 10 mA | estimated |
| noknok Buzzer | - | 5 mA | 100 mA (beep) | estimated |
| noknok LEDs (8x) | - | ~150 mA | ~500 mA (8 LEDs full white) | estimated |

**Worked example, Smart Lamp Maxi** (LEDs 16x, LED Button, Knob, Buzzer, Display): typical 0.05 + 0.35
+ 0.07 + 0.02 + 0.01 + 0.005 = **0.51 A**; peak 0.25 + 0.63 + 0.15 + 0.05 + 0.01 + 0.10 = **1.19 A**;
1.19 x 1.25 = 1.49 A, which would round to 2 A; the USB module raises it to **5 V / 3 A**, USB-PD recommended, `estimate: true`.
Note for products with a USB module on the PicoHub: on a charger without USB-PD, the hub powers its
USB port only if the charger advertises at least 1.5 A, so such a product cannot run on a 0.5 A
supply at all.

**What a charger can tell us:** a plain 5 V adapter does not announce how much current it can give.
Over USB-C it shows only a coarse class (0.5 / 1.5 / 3 A), and a USB-A-to-C cable always shows
0.5 A. So the check on the device is based on what it measures (the 5 V rail sagging under load), not
on the adapter's rating.

### Schema versions

The schema carries its version in `$comment`. Changes are additive within a major version: a manifest
valid under an older 1.x schema stays valid.

| Schema | Date | Change |
|---|---|---|
| 1.5.0 | 2026-12-26 | DEV-403: optional `network`, the internet hosts a product contacts |
| 1.4.0 | 2026-12-23 | DEV-395: optional `noknok`, the oldest release the product runs on |
| 1.3.0 | 2026-12-13 | DEV-363: `power.supply` no longer required (legacy, still accepted): the manifest holds plain figures, the app rounds |
| 1.2.0 | 2026-12-10 | DEV-360: `modules_optional`; `address` of a third-party board |
| 1.1.0 | 2026-12-10 | DEV-214: optional `power` block |
| 1.0.0 | before 2026-12-10 | first versioned state (no `$comment` yet) |

## Size limit

Keep the manifest file under **5500 bytes** (`validate_product.py` refuses more, DEV-360). The brain reads it in one piece
during setup, next to the memory HTTPS needs; a 6.2 KB manifest ended in a MemoryError and the product did not install.
If yours is too big, write one entry per line without indentation and shorten the texts.

## Validating a manifest

```bash
python3 -c "import json,jsonschema; jsonschema.validate(json.load(open('manifests/smart-lamp.json')), json.load(open('product-manifest.schema.json'))); print('PASS')"
```

## Publish checklist

1. Script in `poc/scripts/`, manifest in `poc/manifests/`.
2. Manifest validates against the schema.
3. `files[].url` point at raw `main` URLs; `module_firmware` declares a `min` per module type.
4. Added to `catalog.json` (+ bump `catalog_version` and `updated`).
5. `git push` — the app fetches from `main`, so unpushed means uninstallable.
6. Bench-test on real hardware: enumerate, run, verify behaviour.

## Related

- [`authoring-products.md`](authoring-products.md) — the full how-to
- [`product-manifest.schema.json`](product-manifest.schema.json) — machine-checkable spec
- [`firmware-index.md`](firmware-index.md) — how firmware is resolved and installed
- [`roles.md`](roles.md) — role assignment in depth
