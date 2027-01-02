<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Authoring a noknok Product

**Read this first if you (human or LLM) want to build a new noknok product.**

A noknok "product" is not firmware and not an app build. It is **two files** the
noknok app installs onto a Pico brain:

1. a **manifest** (`poc/manifests/<product>.json`) — declares the modules, firmware and files the product needs, and
2. a **product script** (`poc/scripts/<product>.py`) — the game/behaviour, installed on the brain as `product.py`.

Everything else already exists: the modules, their firmware, the `noknok`
CircuitPython library, and the enumeration that finds modules and gives each a
unique address. **You almost never write firmware to make a new product** — you
compose existing modules.

This guide is intentionally thin. It is a **map plus the glue that isn't
documented elsewhere**. For the deep detail it points you at the canonical docs
rather than duplicating them (duplication drifts out of date).

---

## The 4 things you touch

| # | File | What it is |
|---|------|-----------|
| 1 | `poc/scripts/src/<product>.py` | The product logic, with comments. The only script you write: the poc tools turn it into the precompiled file the Pico runs (below). |
| 2 | `poc/manifests/<product>.json` | The manifest. Validate it against [`product-manifest.schema.json`](product-manifest.schema.json). |
| 3 | `poc/manifests/catalog.json` | Add one `{ id, manifest-url }` line so the app lists the product. Bump `catalog_version` + `updated`. |
| 4 | *(optional)* housing files + `README` | 3D housing (Theo) and docs, added when the physical product is designed. |

Both files live in the **public `poc` repo**. The manifest's `files[].url` are
**raw GitHub URLs** the brain fetches at provision time, so your script must be
pushed to `main` for the product to install. Each entry also carries the file's `size` and
`sha256`, written by `python tools/validate_product.py --fix-hashes <id>` (run it after every
change to a file). A product may ship helper modules and data files next to `product.py`
(DEV-120): see [`product-manifest.md`](product-manifest.md#files--what-gets-installed-on-the-brain).

**Every catalog product ships precompiled** (ADR-015, DEV-364). From your source
`scripts/src/<product>.py`, `python tools/build_product_mpy.py --all` (poc repo, mpy-cross 11.0.0)
makes `scripts/<product>_core.py` (a compact copy), `scripts/<product>_core.mpy` (that copy as
CircuitPython bytecode, what the brain runs) and `scripts/<product>.py`, the one-line stub
`import <product>_core` installed as `product.py`. The manifest's `files[]` lists the stub and the
`.mpy`, with `requires: ["files"]`. The pull request check rebuilds every `.mpy` and fails if one
byte differs, so the shipped file is always the open source. A maker may submit the source only;
the reviewer then builds the rest before merging. Details: the poc README, *Precompiled products*.

---

## The manifest

Full field reference + validation: **[`product-manifest.schema.json`](product-manifest.schema.json)**.
The parts that trip people up:

- **`setup_pattern`** is a *controlled vocabulary*, not free text. I2C-only
  products (buttons/knobs/buzzer/display) are `"Setup 1 (I2C only)"`. Anything
  using a USB module is a Setup 2/2b/3 variant. See the schema `enum`.
- **`modules_required[].type`** and the **`module_firmware`** keys are a
  *controlled vocabulary* too (`buzzer`, `knob`, `led_button`, `usb_leds`, …) —
  they must match what the Conductor exposes. See the schema `moduleType` enum.
- **`module_firmware`** declares a **floor**, not a pin: `{ "buzzer": { "min":
  "3.3.1" } }`. Module firmware is backwards compatible, so the brain installs
  whatever each module repo currently publishes (see
  [`firmware-index.md`](firmware-index.md)) and `min` only guards the case where
  a module is too old to run your product. Set it to the version you actually
  developed against and then leave it alone — you do **not** need to touch
  manifests when a module's firmware is bumped.
- **`roles`** — leave it **`[]`** unless the product needs to tell *identical*
  modules apart by their physical position. See "Modules: lists vs roles" below.
- **`config_schema`** — the settings the customer can change in the app. Since
  Sep 2026 (`c.settings`, DEV-34) these values reach `product.py` for real; see
  "Settings: `c.settings`" below and [`product-manifest.md`](product-manifest.md)
  for the six types. Every entry needs a `default`.

---

## The product.py lifecycle contract

Every product script follows the same shape. This isn't enforced by code — it's
the convention all products share, learned from the existing scripts. Copy it.

```python
from noknok import Conductor
import time

c = Conductor()
c.enumerate()          # discovers modules on the I2C bus, assigns addresses (~3 s)
# c.enumerate_all()    # use this instead if the product also has USB modules
c.load_roles()         # ONLY if the manifest declares roles; loads noknok_roles.json

# 1. Grab the modules you need and VALIDATE they're present.
#    By type-list (symmetric use):   c.buzzer[0], c.knob[0], c.ledbutton (whole list)
#    By role (stable per-module):    c.role["power_button"]
if not c.buzzer:
    raise SystemExit("No buzzer found — check wiring.")

# 2. Signal "ready" so the customer knows setup finished.
c.buzzer[0].tune(c.buzzer[0].STARTUP)

# 3. Main loop: poll modules, react, repeat.
while True:
    # ... product behaviour ...
    time.sleep(0.03)
```

Key facts about this contract:

- **The product runs entirely on the Pico**, in real time. There is no
  round-trip to the app during play. Good for games and instruments.
- **`enumerate()` populates per-type lists** in discovery order: `c.buzzer`,
  `c.knob`, `c.ledbutton`, `c.display`, `c.leds` (USB LEDs, 8× RGB) and
  `c.leds16` (USB LEDs 16x, 16× RGBW — same calls plus an optional `w=` white
  value, `white(level)` and `status()` / `temperature()`). Empty list = none found.
- **Say when your product must not be updated.** Automatic updates wait for the night and until nobody has
  used a knob or button for 30 minutes. If yours works without being touched (a timer, a light that is on),
  call `noknok.in_use(3600)` now and then: no automatic update for the next hour (noknok.py 1.53+).
- **Factory reset is the brain's job, not yours.** Every product shares one
  gesture: hold any LED Button or Knob button *while plugging in the power*,
  keep holding until the LED Buttons flash / the buzzer confirms (~8 s), and
  the brain wipes itself back to the setup AP. Your gestures are all yours —
  a single button can do short-press *and* long-press without reserving a
  hold for the reset. A product with nothing pressable is reset from the app.
  (`c.check_factory_reset(knob_status)` still exists if you want a runtime
  knob-hold as well.)
- **Reads can return `None`** on an I2C hiccup — guard every `.read()`.

Module APIs (methods, status objects) live as docstrings in
**[`brain-Pico/software/noknok.py`](https://github.com/buildwithnoknok/brain-Pico/tree/main/software)**.
That file is the API reference — read the class for the module you're using
(`NoknokBuzzer`, `NoknokKnob`, `NoknokLedButton`, …).

---

## Modules: lists vs roles

There are two ways to talk to modules, and picking the right one is the single
most important design decision in a product:

- **Type list — `c.ledbutton[i]`** — when modules of a type are
  **interchangeable**. Whack-a-Mole lights a *random* button; it doesn't matter
  which physical button is which. Use the list, set `roles: []`, and setup is
  just "plug in and play." This is the simplest product to build.
- **Roles — `c.role["ok_button"]`** — when a specific physical module must do a
  specific job (an "OK" vs "Cancel" button, a "brightness" vs "colour" knob).
  The manifest declares each role with a prompt; the app asks the customer to
  press/turn/identify the right module; the binding is saved by UID so it's
  stable across reboots. Full process: **[roles.md](roles.md)**.

Rule of thumb: **default to lists.** Only add roles when the product genuinely
needs to distinguish otherwise-identical modules.

---

## How "10 identical modules" works (no magic)

You can require 10 identical LED Buttons — or any count up to ~20 total modules
— and each one is still individually addressable. At power-on every module boots
with I2C off and joins the bus one at a time using a UID-derived backoff timer;
the Conductor assigns each a unique runtime address. You get `c.ledbutton` as a
list of 10 working modules with **no manual addressing and no new firmware**.
Full mechanism: **[enumeration.md](enumeration.md)**.

---

## Settings: `c.settings` (app-configurable values)

If your manifest declares a `config_schema`, the customer can change those values
from the app while the product runs, and a physical control can change the same
values. The Conductor gives you one object for it — no files, no endpoints:

```python
c = Conductor()
c.enumerate_all()

s = c.settings
s.defaults({"on": True, "brightness": 180, "color": "#FFAF5F"})   # same ids as config_schema

def apply(changed=None):            # paint the hardware from the current values
    lamp.set_brightness(s.get("brightness"))
    ...
s.on_change(apply)                  # the app changed something → called for you
apply()

while True:
    k = knob.read()
    if k.delta:                     # the knob changed something → tell the settings
        s.set("brightness", clamp(s.get("brightness") + k.delta * 5))
        apply()
    c.sleep(0.03)
```

- `defaults({...})` — declare once at start; fills in anything the app has not set
  yet. Use the **same ids** as your `config_schema`.
- `get(id, default=None)` / `set(id, value)` / `all()` — plain values; `set` from
  a knob is cheap, call it as often as you like.
- `on_change(callback)` — `callback(changed: dict)` runs when the app changed
  values. It is called **for you, between two of your module reads** (or inside
  `c.sleep()`), never in the middle of one — so it is safe to talk to modules in it.
- **Is there a date yet?** `noknok.time_valid()` (brain noknok 1.56+) is `False` after power-on and becomes `True`
  once the brain has internet time or the app sent its time; `noknok.time_source()` says `"ntp"` or `"app"`. The
  product starts without waiting for either: until then `time.time()` is near the year 2000. Show a sensible
  state (no date, dashes), never a wrong value. Only the date: time zones and summer time are the clock module's job.
- `c.sleep(seconds)` — use it instead of `time.sleep()` when your loop idles for
  long stretches. It keeps the app answered meanwhile. A loop that polls modules
  every few tens of ms needs nothing: every module read already services the app.
- **A product that freezes restarts by itself** (brain 0.139+): when it gives no sign of life for 8 s, no module read and
  no `c.sleep()`, the brain restarts it and counts a strike. A script that waits on purpose is recognised and left alone
  (`time.sleep(30)` in the loop keeps working), but it is then not guarded. So wait with `c.sleep()`, and put long work
  into `with noknok.long_step():`. Details: brain-Pico README, "When a product freezes".
- Persistence is handled for you: values are written to the brain's runtime Store
  only when changed and only after 5 s without further changes (a knob turn is
  dozens of changes per second — never a flash write each). They survive power
  cycles and a reinstall of the same product; a different product starts from
  its own defaults.
- Clamp what you read. The app validates against the schema, the brain stores
  verbatim; your product is the last line of defence.
- **Read-only values for the app (`info`):** to show something the customer can
  see but not change (a module temperature, a counter, a status line), declare a
  `config_schema` entry with `"type": "info"` (no `default`) and hand the brain a
  function that returns the current value:

  ```python
  leds = c.leds16[0]
  s.info("temperature", leds.temperature)            # -> 42.6, shown as "42.6 °C"
  s.info("light", lambda: "Dimmed (warm)" if leds.status()["limited"] else "Normal")
  ```

  The function runs each time the app asks (every ~3 s while the page is open),
  never in your loop, and its result is never stored. Keep it to one quick module
  read. If it raises, the app shows `—` instead of breaking. The app cannot change
  an `info` value, and `s.set()` on it is refused.
- The whole thing is optional: a product with no `config_schema` never touches
  `c.settings` and pays nothing.

## Gotchas (hard-won — read before you design)

- **Settings come from `c.settings`, never from a file you manage yourself.**
  See "Settings: `c.settings`" above. A product must still run sensibly with the
  defaults it declares — the app is optional, the knob is not.
- **Never write files from `product.py`. Ever.** The brain's filesystem is FAT on
  raw flash; a power cut during *any* write can wipe the whole directory —
  bench-proven (DEV-18, 15 Sep 2026: three pulls, three losses, one total). And
  unplugging is how a product is switched off. The filesystem is **read-only to
  the program** while a product runs: a plain `open(..., "w")` raises `OSError`,
  and `noknok.write_atomic()` is for the brain's setup/OTA moments only, not
  for products. Keep runtime state in RAM. If something genuinely must persist
  across power cycles, use the brain's runtime Store — it never touches the
  filesystem, but **it is not power-safe**: a cut during a Store write loses the
  whole record, so design every value to be self-healing (a sensible default is
  fine, a lost value must never break the product):
  `noknok.store().set("my_product", {...})` / `.get("my_product")` — small
  values only (< 1 KB), written **only when the value changed, never in a
  loop**. App-visible settings will be `c.settings` (DEV-34), built on the same
  Store. Details: brain-Pico README → *Filesystem policy*.
- **Power budget is real.** Each lit RGB LED (SK6812) can pull ~50–60 mA. Ten
  buttons at full brightness ≈ 0.5–0.6 A — more than the Pico's 3V3 regulator
  should source. High-count-LED products must be powered from the 5 V rail via a
  **PowerHub**, not bus-powered from a laptop. Flag power to Sam early.
- **One I2C bus, many ports.** All I2C modules share a single bus; a PicoHub has
  a limited number of physical ports, so high module counts need Qwiic
  branches / a hub to fan out. Electrically fine (that's what enumeration is
  for) — but it needs a wiring plan.
- **Product code has little RAM.** A `.py` the brain compiles itself needs its whole text plus
  the compiler in RAM: a 45 KB product stopped with `MemoryError` on a Pico 2 W (DEV-236). That
  is why every catalog product ships as a precompiled `.mpy` (above): comments cost nothing
  there. The code itself still takes RAM, so keep products lean; the validator limits a script to
  45 KB. More room for makers is planned (roadmap RDM-21).
- **Not every module has a library driver yet.** Check `noknok.py` for a
  `Noknok<Module>` class before you rely on a module.
- **File header.** Start scripts with the SPDX header
  (`# SPDX-License-Identifier: MIT`) followed by a `# <filename> — <title>`
  comment block. (Some older scripts predate this — match the newer ones.)

---

## A product that needs more power: the PicoHub (`c.picohub`)

On a noknok PicoHub the board chooses its input voltage by demand (9 V up to 20 V) and protects
itself; a product only steps in when it knows better. Example: a mezzanine that needs 20 V.

```python
c = Conductor()
c.enumerate()
hub = c.picohub                        # None when the brain is not on a PicoHub
if hub:
    if hub.set_min_input_voltage(20) == hub.NO_POWER:
        print("this charger cannot give 20 V - use a stronger USB-C PD charger")
    s = hub.status()
    if "weak_charger" in s["warnings"]:
        print("weak charger: %.1f V / %.1f A" % (s["contract_v"], s["contract_a"]))
```

The minimum survives a reboot of the brain; set it back with `hub.set_min_input_voltage(None)`.
Full API: brain-Pico README → *noknok PicoHub power manager*. Catch `noknok.PicoHubError` if your
product must keep running when the board does not answer.

---

## CircuitPython modules: what every noknok brain has

A noknok brain runs CircuitPython, but not every module of CircuitPython is in every brain. **A product that uses only the
modules in the first table runs on every noknok brain.**

**Guaranteed on every noknok brain:**

| For | Modules |
|---|---|
| Python basics | `array` `binascii` `collections` `errno` `gc` `hashlib` `io` `json` `math` `os` `random` `re` `select` `struct` `sys` `time` `traceback` `zlib` |
| Pins the brain does not use itself | `analogio` `board` `busio` `digitalio` `microcontroller` `neopixel_write` `pwmio` `supervisor` |
| Drivers for Qwiic / Stemma QT boards | `adafruit_bus_device` `adafruit_pixelbuf` |
| Network | `ipaddress` `socketpool` `ssl` `wifi` |

In every brain, but not allowed in a catalog product: `socketpool`, `ssl` and `microcontroller` (the product check refuses
them; use them only in your own product on your own brain).

You rarely need them: `noknok` covers the modules, `noknok_feeds` public data, `noknok_thirdparty` other boards.

**Parts that may be missing on some brains, no promise.** A product that imports one of these may not run on every noknok
brain, and a later version of the brain software may leave the module out:

| For | Modules |
|---|---|
| Parts on the brain's own pins | `analogbufio` `bitbangio` `countio` `keypad` `onewireio` `pulseio` `rotaryio` `rp2pio` `sdcardio` `touchio` |
| Other | `aesio` `alarm` `rainbowio` `usb_hid` `usb_midi` |

**On no noknok brain:**

| For | Modules | Use instead |
|---|---|---|
| Sound without a module | `audiocore` `audiomixer` `audiomp3` `audiopwmio` `audiobusio` `synthio` and the other `audio...` modules | noknok Buzzer |
| Screens on the brain's own pins | `displayio` `terminalio` `vectorio` `bitmaptools` `gifio` `jpegio` `framebufferio` and the other display modules | noknok Display, or a supported Qwiic / Stemma QT display board (next section) |
| Fast number arrays | `ulab` | plain Python lists, `array` |
| Other | `atexit` `floppyio` `i2ctarget` `imagecapture` `msgpack` `picodvi` `picogame` `qrio` `rgbmatrix` `usb_audio` `usb_video` `warnings` `_eve`, the web workflow (`circuitpython.local`) | |

**This means: a speaker, or an Adafruit screen that needs `displayio`, wired directly to the brain does not work.**

These modules were part of brain images before code.py 0.129. They left so that the image keeps room for new features and
security fixes: it must fit a fixed place in the brain's memory.

A module in none of these lists: do not count on it. A library in plain Python can always come with your product as an extra
file (`files[]` in the manifest).

---

## Third-party boards (Qwiic / Stemma QT)

A product can also use ready-made Qwiic (SparkFun) / Stemma QT (Adafruit) boards next to noknok modules. The brain
recognises the supported ones and a product reads them like a module. Everything about what a board *is* (addresses,
how it is recognised, bus load, what it measures, how to remove its pull-up) lives in ONE file,
[`thirdparty-boards.json`](thirdparty-boards.json); a manifest only names the type.

**Declare it in the manifest:** add the board to `modules_required` with `"thirdparty": true`:

```json
"modules_required": [
  { "type": "buzzer",  "count": 1 },
  { "type": "veml7700", "count": 1, "thirdparty": true }
]
```

`type` must be a key of `thirdparty-boards.json` when `thirdparty` is true, and a noknok module type otherwise (the
schema checks both). Third-party boards have no firmware minimum: leave them out of `module_firmware`.

**Optional boards and modules:** list what the product can do without in `modules_optional` (same entries), check for
each one in `product.py` (`light = c.veml7700[0] if c.veml7700 else None`) and never stop the product because one is
missing. State a board's fixed address with `"address": "0x30"` (no bus: the customer may use any port). Both fields:
[`product-manifest.md`](product-manifest.md). Example: Room Guard (`desk-guard-v1` in the poc repo).

**Supported boards (registry 1.0.0):**

| `type` | Board | Addresses | Tested with |
|---|---|---|---|
| `veml7700` | Light sensor (VEML7700) | 0x10 | Adafruit 4162 |
| `tmp102` | Temperature sensor (TMP102) | 0x48, 0x49 ... | SparkFun SEN-16304 |
| `ads1115` | Analog input (ADS1115) | 0x48, 0x49 ... | generic copy of Adafruit 1085 |
| `lsm6dsox` | Motion sensor (LSM6DSOX) | 0x6A, 0x6B | Adafruit 4438 |
| `msa311` | Motion sensor (MSA311) | 0x62 | generic copy of Adafruit 5309 |
| `ssd1306` | OLED display (SSD1306) | 0x3C, 0x3D | Adafruit 4440 (0.91in 128x32) |
| `soldered_pir` | Motion detector (PIR) | 0x30, 0x31 ... | Soldered PIR with easyC V1.1.0 |

**Rules for the customer's hands (put them in your assembly guide):**
- Plug third-party boards in with the brain **unplugged**. There are no reserved addresses: the boot scan gives the noknok
  modules their addresses around the boards that are already there.
- Boards add pull-up resistors to the bus. Three or more boards on one bus can overload it; the app's bus check says which
  board to move to the other bus or which pull-up jumper to cut (`pullups.removable` / `how` in the registry).
- Two identical boards on one address cannot be told apart: use the board's address jumper.
- Known edge case (ADR-011): a board plugged in onto a noknok module's address while the PicoHub keeps the bus powered
  through a brain reset can hide that module until the next full power-off. Unplugging the brain fixes it.
- The library is only imported by products that list a third-party board (`noknok_thirdparty`, brain-Pico). The brain code
  that serves them (status rows, naming, bus check) follows DEV-248 / DEV-249; this chapter and the registry are the
  contract the app and the brain both read.

`python software/tools/check_thirdparty_registry.py` fails when the registry, the manifest schema and the brain
library disagree (addresses, types, removable pull-ups), so the three cannot drift apart.

**Use it in `product.py`:** enumerate the noknok modules first, then attach the boards. Each supported type gets a list
on the Conductor, like `c.buzzer`:

```python
from noknok import Conductor
import noknok_thirdparty as tp

c = Conductor()
c.enumerate()                 # noknok modules first
tp.attach(c)                  # then the boards: c.veml7700, c.tmp102, ... (lists, maybe empty)

if not c.veml7700 or not c.tmp102:
    raise RuntimeError("This product needs a VEML7700 light sensor and a TMP102")
light, temp = c.veml7700[0], c.tmp102[0]   # keep these objects

while True:
    lux = light.lux               # None = no reading this time: skip, like a module that did not answer
    t = temp.temperature          # degrees C or None
    ...
```

What to know:

- **Readings can be `None`** (I2C hiccup, chip still settling, two chips answering on one address). Never treat `None`
  as 0. After a bus power loss the driver sets its chip up again by itself; there is nothing to call.
- **`c.thirdparty`** holds every attached board; `m.read()` gives a dict of its capabilities (keys as in the registry).
- **Boards without an ID** (the Soldered PIR) are never probed. Give the board its `address` in the manifest and the
  brain names it, on either bus (`noknok_thirdparty` 0.4.0, DEV-367). Older brains do not: there it shows up in
  `c.unknown_devices` with its `candidates`, and the user names it in the app. Keep these lines so that the product also
  works on an older brain (they do nothing on a newer one):

  ```python
  if not c.soldered_pir:
      for u in c.unknown_devices:
          if u.address == 0x30:                     # = `address` in the manifest
              tp.assign(c, "soldered_pir", u.i2c_bus, 0x30)
              break
  ```
- **Pull-ups:** `tp.attach()` logs a warning when a bus is overloaded; `tp.pullup_warnings(c)` returns the same text.
- **RAM:** each driver is loaded only when its chip is present, and products without third-party boards pay nothing.
  The measured figures are in the brain-Pico README (link below).
- Full API per board (properties, options such as the OLED height): brain-Pico README,
  [Third-party Qwiic / Stemma QT boards](https://github.com/buildwithnoknok/brain-Pico#third-party-qwiic--stemma-qt-boards-dev-248).

## Data feeds (`noknok_feeds`): public data in a product

A product that shows public data (the next buses at a stop, the weather, the electricity price) **never opens a socket
itself**: `socketpool`, `ssl` and `adafruit_requests` are rejected by the validator. It imports the brain library
`noknok_feeds` (brain-Pico `software/`, API and rules in the brain-Pico README, section "Data feeds"), which talks to a
fixed, reviewed list of providers and hands the product plain Python data.

```python
import noknok_feeds as nf
feeds = nf.attach(c)
feeds.add("deps", nf.departures, every=30, station="Bern, Bahnhof", limit=15)
while True:
    if feeds.poll():                    # at most ONE due feed per call; it blocks while it fetches
        draw(feeds.get("deps"))         # last good data, None before the first success
    c.sleep(0.05)
```

Providers today: `departures(station, limit)`, `weather(place, hours)`, `power_price(zone)`. The result has `src`, the
attribution line **the product must show** (the providers' terms require it).

Manifest: write `"needs": ["internet"]` (the app then says "needs your home Wi-Fi"); the validator makes it mandatory
for a script that imports `noknok_feeds`. Free text such as the stop or town is a `text` setting (see the manifest page).

Rules learned on a real Pico 2 W (bench 20 + 23 Nov 2026, weak Wi-Fi, so these are pessimistic):

- **One server per product, two at most.** Every HTTPS server costs 33-70 KB of heap; a third one hung the brain for 153 s.
- **The first connect takes 4-13 s** and the app channel (phone) is dead meanwhile; later fetches take 0.2-0.9 s. A reconnect
  stalls the app about 4 s every minute or two. Poll `every` >= 20 s and never close and reopen connections.
- **Blocking time is app time.** `feeds.poll()` blocks while it fetches. Do nothing heavy in the same loop turn, and keep
  your loop calling `c.sleep()` or a module read so the app is served between fetches.
- **Show "loading..." before the first fetch** (`feeds.get()` is `None`), and keep showing the last good data when a fetch fails
  (the library keeps it and retries with a backoff; `poll()` never raises).
- **Time:** `nf.clock_ok()` tells whether the brain's clock is set; the library converts to local time with `nf.local_hm(epoch)`.
  There is no `c.clock` on the brain at the moment: noknok.py 1.40 added it (DEV-296) and 1.41 took it out again (DEV-337, the brain
  went deaf after power-up). Do not write a product on `c.clock`; use `nf.local_hm()` / `nf.clock_ok()`. Smart Alarm Maxi 1.0.3 still
  looks for `c.clock` and shows UTC without it, until DEV-296 comes back.
- Test the logic on your PC first (see [Logic test](#logic-test-a-new-product--a-test_-function)): the simulator serves recorded provider answers.

The product still works when the network is away: it shows what it has and says so. A data product that needs the network
for its main function must say it on the product page (`needs`) and in its first screen.

---

## Worked example: Whack-a-Mole

The cleanest reference for the **symmetric-modules** pattern:

- Manifest: [`poc/manifests/whack-a-mole.json`](https://github.com/buildwithnoknok/poc/blob/main/manifests/whack-a-mole.json)
  — 10× `led_button` + `buzzer` + `knob`, `roles: []`, `config_schema: []`.
- Script: [`poc/scripts/whack_a_mole.py`](https://github.com/buildwithnoknok/poc/blob/main/scripts/whack_a_mole.py)
  — uses the whole `c.ledbutton` list, picks moles at random, difficulty chosen
  on the knob at runtime (not app config), screen-free score via buzzer + LEDs.

For a **role-based** product instead, read
[`poc/scripts/smart_lamp.py`](https://github.com/buildwithnoknok/poc/blob/main/scripts/smart_lamp.py)
— two identical knobs told apart by role, plus a combined USB + I2C setup.

---

## What a product can reach, and how it is reviewed

**A product is trusted code.** CircuitPython has no sandbox: `product.py` runs with the same rights as the
brain's own software. It could read the saved WiFi password and the setup code, change the brain's stored
values and use the network. Nothing on the device stops it. Two things protect a customer: a person
reads the product before it is published, and noknok signs the reviewed files. From code.py 0.140 on a brain
with the noknok image accepts only signed products from the catalog. Your own source needs no signature.

So write your product so that a reader sees at once what it does.

**Stay inside this:**

- Use the modules through `c` and your own settings through `c.settings`.
- Public data comes from `noknok_feeds` (above).
- Keep state in memory. Do not write files.

**Leave this alone.** A product has no reason to touch it, and the validator points the reviewer at it:

- the saved WiFi details (`wifi.json`, `settings.toml`) and the data folder `/data`
- the brain's Store (`noknok.store()`) and `microcontroller.nvm`
- the brain's own setup, update and pairing code, and names starting with `_`
- running code from text (`exec`, `eval`, `compile`, `__import__`): refused

**Say which hosts you contact.** List every internet host in the manifest, including the ones behind the
`noknok_feeds` providers you use:

```json
"needs": ["internet"],
"network": ["api.open-meteo.com", "geocoding-api.open-meteo.com"]
```

| Provider | Hosts |
| --- | --- |
| `departures` | `transport.opendata.ch` |
| `weather` | `api.open-meteo.com`, `geocoding-api.open-meteo.com` |
| `power_price` | `api.energy-charts.info` |

**How the review works.** `python tools/validate_product.py <id>` (poc repo) prints `ERROR` (must be fixed),
`WARNING` and `REVIEW` lines. `REVIEW` means a person looks, not that the product is refused: say in your pull
request why your product needs it. The reviewer's checklist is public:
[`poc/docs/product-review.md`](https://github.com/buildwithnoknok/poc/blob/main/docs/product-review.md).
Every new version is reviewed again.

**Testing your own product.** You need no review and no signature for your own brain: pair your computer with it,
allow your source, and install with `tools/dev_install.py`, step by step in [`own-product.md`](own-product.md). Only do this with code you wrote or have read. It gets the same full access.

---

## Logic test: a new product = a `test_*` function

**Every product in the catalog has a logic test** in the poc repo, and the pull request check
fails for a catalog product without one (DEV-297). `poc/tools/sim/` runs a `product.py` on the PC
against a fake brain with a fake clock, in seconds:

- Add a `test_<name>` function to `poc/tools/sim/test_products.py` (copy the closest one), script
  the presses / turns / sensor values (`sim.tap`, `sim.press`, `sim.turn`, `sim.at`), run the
  product with `script("<name>.py")`, and check what it showed, played and lit. Add the function
  to the list at the bottom of the file.
- Run it: `python tools/sim/test_products.py` from the poc repo root, with a brain-Pico clone next
  to poc (or `NK_BRAIN=<path>`). With brain-Pico the simulator uses the real library code where it
  can: the colour and rotation constants come from
  `noknok.py`, data products use the real `noknok_feeds` with recorded answers.
- `python tools/sim/test_fakebrain_api.py` checks that the fake brain offers nothing the real
  `noknok.py` lacks. CI runs it before the product tests, on every pull request and daily.
- It tests LOGIC (state machine, timing, what is shown and played, that text fits its region),
  not I2C, real timing or how the screen looks. It is not a replacement for the bench.

Details: [`poc/tools/sim/README.md`](https://github.com/buildwithnoknok/poc/blob/main/tools/sim/README.md).

---

## Publish checklist

1. Source in `poc/scripts/src/` (then `tools/build_product_mpy.py --all`, or leave that to the
   reviewer), manifest in `poc/manifests/`, picture (optional) in
   `poc/images/<product-id>.webp`: WebP, 640 x 640 px, transparent background, max 60 KB,
   a real photo (CC BY-SA 4.0). Point the manifest's `image` at its raw `main` URL; without
   one the app shows a placeholder. See `product-manifest.md`.
   Maker products: `"source": "community"` and optionally `"maker": {"name", "url"}` for the
   credit; open a pull request into `poc` (contributing notes in the poc README). Merged to
   `main` = published.
2. **Run the validator** (DEV-255) and fix every ERROR:
   `python tools/validate_product.py <product-id>` from the poc repo root (`--all` for every
   product; `--folder <dir>` for an upload folder with `manifest.json`, `product.py`,
   `image.webp`, `README.md`). It checks the manifest against `product-manifest.schema.json`,
   the script (parses, size, SPDX header, no direct network (use `noknok_feeds`) / file writes / settings.toml / secrets /
   dynamic imports or code from strings: `__import__`, `importlib`, `exec`, `eval`, `compile`)
   and the picture. Python 3 standard library only, works offline after the first run. The
   same check runs on every pull request; WARNINGs and REVIEW lines are for the human reviewer
   (see [What a product can reach](#what-a-product-can-reach-and-how-it-is-reviewed)).
3. Manifest `files[].url` point at raw `main` URLs, `size` / `sha256` are current
   (`--fix-hashes`); `module_firmware` declares a `min` per module type.
   Optional, recommended: the **`power` block** (the product's plain power figures; the app rounds them to the charger it recommends, and always asks for 5 V / 3 A or USB-PD, 15 W or more, when there is a USB module), computed from
   the modules, never typed by hand. With the Ecosystem repo cloned next to poc, from the Ecosystem
   root: `python software/tools/power_block.py --write ../poc/manifests/<product>.json`. Run it again
   when the product's modules change. Spec: [`product-manifest.md`, `power`](product-manifest.md).
4. **A `test_*` function** for the product in `poc/tools/sim/test_products.py`, passing
   (see [Logic test](#logic-test-a-new-product--a-test_-function)). The pull request check fails
   for a catalog product without one.
5. Added to `catalog.json` (new product line + bump `catalog_version` + `updated`).
6. `git push` — the app fetches from `main`, so unpushed = uninstallable.
7. Bench-test on real hardware: enumerate, run, verify behaviour.

---

## For LLMs / the AI Product Builder

This guide + the manifest schema are designed to be the knowledge base for
generating products — by hand today, and for the app's AI Product Builder
(Jira DEV-14). To build a product from a prompt you need exactly four inputs,
all linked above: **(1)** this contract, **(2)** the manifest schema, **(3)** the
module APIs in `noknok.py`, and **(4)** the constraints in Gotchas. Firmware is
out of scope — products compose existing modules only. **An agent that has nothing but a URL
loads [`agent-guide/llms-full.txt`](agent-guide/llms-full.txt)**: this guide, the manifest spec,
the module API generated from `noknok.py`, four example products and the agent workflow in one
file (DEV-174). **Before you hand a product back,
run `python tools/validate_product.py --folder <dir>` (poc repo) and fix every ERROR, and write
the product's `test_*` logic test**; the pull request runs both.
