# noknok system releases

The public release notes for the noknok ecosystem as a whole. One entry per **system version**.
A system version is a pinned set of component versions that were tested together. Each component
keeps its own version and its own `CHANGELOG.md` in its repository; this file is the summary of all.

Newest first. Each entry has: date, pinned component versions, highlights, breaking changes with
migration notes, and links to the component changelogs. Written by the noknok team; internal test
reports and delivery checklists are not part of this file.

## Unreleased

## v1.7.0 - 2026-12-20

The brain moves to CircuitPython 11, with much more memory free for products, and the clock can now be set by hand.

### Pinned component versions

| Component | Version | Source |
|---|---|---|
| noknok Buzzer firmware | 3.6.0 | [module-I2C-buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer) |
| noknok Knob firmware | 2.4.0 | [module-I2C-knob](https://github.com/buildwithnoknok/module-I2C-knob) |
| noknok LED Button firmware | 2.5.0 | [module-I2C-ledbutton](https://github.com/buildwithnoknok/module-I2C-ledbutton) |
| noknok Display firmware | 0.8.0 | [module-I2C-1.42-display](https://github.com/buildwithnoknok/module-I2C-1.42-display) |
| noknok PicoHub firmware | 0.4.1 | [module-I2C-picohub-MOD-0011](https://github.com/buildwithnoknok/module-I2C-picohub-MOD-0011) |
| noknok LEDs firmware | 1.9.0 | [module-usb-led](https://github.com/buildwithnoknok/module-usb-led) |
| noknok LEDs 16x firmware | 2.3.0 | [module-usb-led-16x](https://github.com/buildwithnoknok/module-usb-led-16x) |
| Brain (code / noknok.py), CircuitPython 11.0.0 on Pico 2 W | 0.78 / 1.44 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Module bootloader (stage-1) | unchanged: I2C modules 1.2.0, PicoHub 1.0.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| USB module bootloader (stage-1) | 2.1.0 | [module-USB-bootloader](https://github.com/buildwithnoknok/module-USB-bootloader) |
| noknok app | 1.20.0 | noknok app (not open source) |
| Module registry | 2.2.0 | [Ecosystem](https://github.com/buildwithnoknok/Ecosystem) `software/modules.json` |

### Highlights

- The Pico 2 W brain now runs on CircuitPython 11.0.0. Products have far more free memory.
- Set the clock by hand, from the app or from a product menu, with or without WiFi.
- Rare, unrelated hiccups no longer add up until a product is stopped, and the Display now reports every error.
- USB LED modules with the new bootloader recover from firmware that hangs instead of restarting in a loop.
- Safer updates: firmware files that cannot be checked are skipped, and the restore script checks that it can
  finish before it erases anything.
- Housing configurator: a 5 mm grid, a sunk LED Button with keycaps (new open
  [keycap envelope](mechanical/keycap-envelope.md)), vents, feet, screw ears, inner walls, wall-mount holes and more
  logo sizes. The new options have not been test-printed yet.
- The maker agent guide is rebuilt automatically when the brain software or the products change. It is also
  available at https://buildwithnoknok.github.io/llms.txt.

There is no new ESP32-S3 brain image in this release.

### Breaking changes

Housing configurator only: design files have a new format (version 2). Open older design files in configurator V8.

### Known issues

- The brain can stay connected to WiFi but stop answering the app. Unplug it and plug it in again.
- Setup can fail while a VPN is on. Turn the VPN off for setup. The app tells you so, but this has not been tried
  on a phone with a VPN.
- During setup your noknok is sometimes missing from the list. Search again.
- If a required module is missing, setup can sometimes still report success. Check that all modules are plugged in.
- With a PicoHub and a charger that has no 9 V output (some older ones), only 5 V is available and USB modules
  stay off. Use a charger with 9 V.

## v1.6.0 - 2026-12-10

A second brain joins the family. The same brain software now runs on the Raspberry Pi Pico 2 W and, as an experimental
option, on the ESP32-S3, which can also be set up over Bluetooth.

**There is no module bootloader update in this release.** Modules keep the bootloader they have today.

### Pinned component versions

| Component | Version | Source |
|---|---|---|
| noknok Buzzer firmware | 3.6.0 | [module-I2C-buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer) |
| noknok Knob firmware | 2.4.0 | [module-I2C-knob](https://github.com/buildwithnoknok/module-I2C-knob) |
| noknok LED Button firmware | 2.5.0 | [module-I2C-ledbutton](https://github.com/buildwithnoknok/module-I2C-ledbutton) |
| noknok Display firmware | 0.8.0 | [module-I2C-1.42-display](https://github.com/buildwithnoknok/module-I2C-1.42-display) |
| noknok PicoHub firmware | 0.4.1 | [module-I2C-picohub-MOD-0011](https://github.com/buildwithnoknok/module-I2C-picohub-MOD-0011) |
| noknok LEDs firmware | 1.8.3 | [module-usb-led](https://github.com/buildwithnoknok/module-usb-led) |
| noknok LEDs 16x firmware | 2.2.2 | [module-usb-led-16x](https://github.com/buildwithnoknok/module-usb-led-16x) |
| Brain (code / noknok.py), CircuitPython 10.3.1 on Pico 2 W | 0.73 / 1.43 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Module bootloader (stage-1) | unchanged: I2C modules 1.2.0, PicoHub 1.0.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| USB module bootloader (stage-1) | 2.0.0 | [module-USB-bootloader](https://github.com/buildwithnoknok/module-USB-bootloader) |
| noknok app | 1.17.0 | noknok app (not open source) |
| Module registry | 2.1.1 | [Ecosystem](https://github.com/buildwithnoknok/Ecosystem) `software/modules.json` |

### Highlights

- **One brain codebase, two boards (ESP32-S3 experimental).** A board profile lets the same code run on the Pico 2 W and the ESP32-S3. The S3 drives
  the noknok LEDs 16x over USB with hot-plug, and can be recovered and updated without a USB drive. The Pico 2 W stays the supported brain.
- **Setup over Bluetooth or WiFi hotspot on the S3.** The customer chooses the route in the app, over an encrypted session for Bluetooth. When several
  brains are waiting for setup, the app lists them and you pick one.
- **Larger products fit.** Smart Alarm Maxi ships precompiled, so it no longer runs the Pico out of memory and drops off WiFi.
- **Multi-file products** install from the app, and a one-file brain image can be built for flashing a brain in one step.

### Breaking changes

None.

### Known limits

- Plugging a module into a running ESP32-S3 test board can restart it. This needs a carrier board with its own power supply, which does not exist yet.
- If you program noknok modules yourself with WCH-LinkUtility, choose "Disable MCU Code Read-Protect". A protected module cannot take a bootloader update.

### Also new

- Maker agent guide (DEV-174): `software/agent-guide/` gives a maker's AI agent everything it needs to build a noknok product from one address (`llms-full.txt`): the agent workflow, rules, checklist and publishing path (`recipes.md`), the product contract, the manifest spec and schema, four example products, and a module API reference generated from the brain library docstrings. `software/tools/build_agent_guide.py` builds it; the `agent-guide` workflow fails when the committed guide no longer matches the brain library, the specs or the examples (every push and nightly). Breaking: no.
- Mini mushrooms for the Smart Lamp: `mechanical/mushroom-caps/`, one that pushes onto the noknok Knob shaft (cap d18) and one that replaces the keycap on the noknok LED Button (cap d24; its stem is a keycap-style bowl around the switch and a hollow funnel, both with diamond windows for the backlight). The caps snap on with flexible fingers, two ribs in grooves stop them turning on the stem, and the Knob stem holds the shaft with a spring tongue, so the fits work across printers; a 15 min snap test print and a switch fit coupon are included. CadQuery source, STLs in print pose, STEP. Nothing printed yet. Breaking: no.
- Bus Stop Board housing (DEV-329): a 150 mm bus stop in `mechanical/products/bus-stop-board/`, six parts (base with the PicoHub, ballast block underneath with cells open upward for weight (its 4 screws are M2.5 x 8 with the heads sunk into the block: an M2.5 x 6 did not reach the base), lid + pole in one part, Display sign + cover, LED Button cap on top), rounded edges that print without support, Qwiic cables inside the pole. CadQuery source, STLs in print pose. Nothing printed yet. Breaking: no.
- Bus Stop Board housing version 2 "slim" (DEV-329): `mechanical/products/bus-stop-board-slim/`, 140 mm, base 86 x 52 x 30 mm, the pole in the middle, the Display sign on the right, the LED Button in a snap-in pod on the base, both cables on bus A. Version 1 is unchanged. Nothing printed yet. Breaking: no.
- Bus Stop Board housing version 3 "totem" (DEV-329): `mechanical/products/bus-stop-board-totem/`, like a Geneva bus stop: one flat panel (56 x 110 mm) from the base to the top with the Display behind a window in it, so there is no sign frame to see; the Qwiic cable runs inside the panel and in a channel under the lid. The totem stands just behind the base centre and pushes into the lid by friction; the LED Button sits in a press-fit cup centred in front of it, pushed onto grip pins from above, with a translucent keycap. The PicoHub and the Display sit on columns with the housing configurator's grip pins (`grip_pin()` in `lib/nk_cad.py`): the lid clicks into the base with 4 flexing latches and the cover holds with 4 grip pins: no screws at all. The USB-C power hole is centred on the PicoHub's J1. "noknok / Bus Stop" is engraved below the screen as a 45 degree V that prints face down without bridges: print the first layer in another colour and the letters show. New shared helper `engrave()` in `mechanical/products/lib/nk_cad.py` (Lilita One, OFL) and a floor check `lib/check_floors.py`. Reuses version 2's base. CadQuery source, STLs in print pose, STEP. Nothing printed yet. Breaking: no.
- Lamp shades for the noknok LEDs 16x: ready-made STLs in `mechanical/lamp-shades/` (mushroom, flutes, facet globe, rocket, moon and stars, police car, hero lamp, red egg, with optional diffusers), made by the Housing Configurator's shade buttons on the existing ø44 bayonet. Nothing printed yet. Breaking: no.

### Component changelogs

- [brain-Pico](https://github.com/buildwithnoknok/brain-Pico/blob/main/CHANGELOG.md)
- [Ecosystem software](https://github.com/buildwithnoknok/Ecosystem/tree/main/software)

## v1.5.0 - 2026-12-03

Every module can now say who it is. The noknok Buzzer, Knob, LED Button and Display, and the noknok PicoHub, answer a new
standard command that returns their unique ID and type. The brain uses it to check that the module sitting at a saved
address really is the module it remembers, so a Qwiic or Stemma QT board from another maker that ends up at the same
address is no longer mistaken for a noknok module.

**There is no bootloader update in this release.** Modules keep the bootloader they have today.

### Pinned component versions

| Component | Version | Source |
|---|---|---|
| noknok Buzzer firmware | 3.6.0 | [module-I2C-buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer) |
| noknok Knob firmware | 2.4.0 | [module-I2C-knob](https://github.com/buildwithnoknok/module-I2C-knob) |
| noknok LED Button firmware | 2.5.0 | [module-I2C-ledbutton](https://github.com/buildwithnoknok/module-I2C-ledbutton) |
| noknok Display firmware | 0.8.0 | [module-I2C-1.42-display](https://github.com/buildwithnoknok/module-I2C-1.42-display) |
| noknok PicoHub firmware | 0.4.1 | [module-I2C-picohub-MOD-0011](https://github.com/buildwithnoknok/module-I2C-picohub-MOD-0011) |
| Brain (code / noknok.py) | 0.56 / 1.34 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Module bootloader (stage-1) | unchanged: I2C modules 1.2.0, PicoHub 1.0.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| Module registry | 2.1.1 | [Ecosystem](https://github.com/buildwithnoknok/Ecosystem) `software/modules.json` |

### Highlights

- **Standard identity command (`0xB4`, GET_ID).** Write `0xB4`, read 10 bytes: the module's 8-byte unique ID, its type and a checksum, the same
  bytes it already sends during enumeration. It answers at any time once it has an address. Open spec in `software/readme.md`.
- **The brain checks identity before it restores a remembered module.** A different noknok module at a saved address is not restored but
  re-enumerated as itself; silence from a module that is known to answer `0xB4` means "something else is here" (a third-party board), and the
  brain leaves it alone. Modules with older firmware keep working with the older check.
- **Module apps carry their type in a small header** (Buzzer, Knob, LED Button, Display), a preparation for the bootloader work planned next.

### Breaking changes

None. Older modules and older brains keep working: a module without the new command is identified the old way.

### Known limits

- The bootloader at address `0x7E` does not answer the new command yet (apps only). Rescue of a module stuck in its bootloader works as before.

### Component changelogs

[Buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer/blob/main/CHANGELOG.md) |
[Knob](https://github.com/buildwithnoknok/module-I2C-knob/blob/main/CHANGELOG.md) |
[LED Button](https://github.com/buildwithnoknok/module-I2C-ledbutton/blob/main/CHANGELOG.md) |
[Display](https://github.com/buildwithnoknok/module-I2C-1.42-display/blob/main/CHANGELOG.md) |
[PicoHub](https://github.com/buildwithnoknok/module-I2C-picohub-MOD-0011/blob/main/CHANGELOG.md) |
[Bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader/blob/main/CHANGELOG.md)

*Release notes compiled with the help of AI; see the [safety and license page](https://buildwithnoknok.github.io/safety-and-license/).*

## v1.4.0 - 2026-12-03

Third-party boards, an updatable bootloader for the USB modules, and a calmer brain. The brain now recognises Qwiic and
Stemma QT boards from other makers, the noknok LEDs modules can update their own bootloader over the air, and the brain no longer
runs out of memory during the daily module update or under heavy app traffic.

### Pinned component versions

| Component | Version | Source |
|---|---|---|
| noknok Buzzer firmware | 3.6.0 | [module-I2C-buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer) |
| noknok Knob firmware | 2.4.0 | [module-I2C-knob](https://github.com/buildwithnoknok/module-I2C-knob) |
| noknok LED Button firmware | 2.5.0 | [module-I2C-ledbutton](https://github.com/buildwithnoknok/module-I2C-ledbutton) |
| noknok LEDs firmware | 1.8.3 | [module-usb-led](https://github.com/buildwithnoknok/module-usb-led) |
| noknok LEDs 16x firmware | 2.2.2 | [module-usb-led-16x](https://github.com/buildwithnoknok/module-usb-led-16x) |
| noknok Display firmware | 0.8.0 | [module-I2C-1.42-display](https://github.com/buildwithnoknok/module-I2C-1.42-display) |
| noknok PicoHub power manager firmware | 0.4.1 | [module-I2C-picohub-MOD-0011](https://github.com/buildwithnoknok/module-I2C-picohub-MOD-0011) |
| I2C module bootloader (stage-1) | unchanged: I2C modules 1.2.0, PicoHub 1.0.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| USB module bootloader (stage-1), CH32V203 | 2.0.0 (flash layout 4) | [module-USB-bootloader](https://github.com/buildwithnoknok/module-USB-bootloader) |
| Module registry (`software/modules.json`) | 2.1.1 | this repository |
| Third-party board registry (`software/thirdparty-boards.json`) | 1.0.0 | this repository |
| Brain library (`noknok.py`) | 1.34 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain USB driver (`noknok_usb.py`) | 1.4 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain app channel (`noknok_rpc.py`) | 0.7.2 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain data feeds (`noknok_feeds.py`) | 0.1.1 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain provisioning (`code.py`; program in `noknok_main.py`) | 0.56 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Products | Button Light 1.0.1, Smart Lamp Mini 1.0.0, Smart Lamp Midi 2.0.0, Smart Alarm Maxi 1.0.2, Smart Lamp Maxi 1.1.1, Multicolor Lamp 16x 1.0.0, Whack-a-Mole 1.0.0, Focus Timer 1.0.0, Quiz Buzzers 1.0.0 (catalog 2.9.0) | [poc](https://github.com/buildwithnoknok/poc) |
| noknok app | 1.13.3 (build 38; store rollout follows) | closed source |

Tested together with the module apps of v1.5.0 (released at the same time) on brain-Pico `main` at commit 70b2d63.

### Highlights

- **Third-party Qwiic and Stemma QT boards.** The brain recognises seven common boards from other makers on its I2C buses, lets
  you name a board it cannot identify, and warns when pull-up resistors overload a bus or two boards share an address. The app
  shows them on a new "Modules and boards" page, and products can use them. Registry and rules: `software/thirdparty-boards.json`
  and `authoring-products.md`.
- **USB modules can update their own bootloader.** noknok LEDs and LEDs 16x now have a two-stage bootloader: stage-0 never changes,
  stage-1 is updated over USB by the brain's daily check. Existing USB modules need one full-image flash to get it; a module that
  was not re-flashed keeps working as before.
- **Products say what they need.** A manifest can list what it needs from a brain (`requires`: USB host, second I2C bus,
  Bluetooth) and from the home network (`needs: ["internet"]`). The brain refuses a product it cannot run and the app checks
  before it sends your WiFi details.
- **Data products and a data-feed library.** Bus Stop Board, Weather Board and Power Price Board show public data through the new
  `noknok_feeds` library, so a product contains no network code.
- **A calmer brain.** The status reply fits in one network packet, a client that closes every connection no longer exhausts the
  brain's memory (31-35 % ping loss before, 0-4 % now), the app paces rapid settings changes, and the daily module update no longer
  runs out of memory when it saves its state or starts a large product.
- **Better setup.** Each brain's setup hotspot has its own name (`noknok-setup-xxxx`); the app finds the brain by name first, can
  join the hotspot for you, shows product pictures, supports Android password autofill for the WiFi password and accepts an open
  network for setup.
- **PicoHub power manager 0.4.1.** Power profile for 9 V / 3 A sources with an optional 12 V step, and a fix for a boot loop after
  the Pico reset command.
- **Steadier LED output.** LEDs 16x 2.2.2 and LEDs 1.8.3 no longer shift a frame by one bit when frames are re-sent quickly
  (about 4-5 % of fast re-sent frames before).
- **For makers.** Community products in the public poc show credit and a "Community" label; a submission validator and CI checks
  are in the repository.
- **Docs and CAD.** Printable housings for Focus Timer and Quiz Buzzers (CadQuery scripts, STL), a format for `3d_files` in
  manifests, and a rule for several USB modules behind one hub.

### Breaking changes

- **USB modules (LEDs, LEDs 16x): new flash layout 4.** To get the updatable bootloader, flash each module once with the
  `*_full.bin` image from its repository (SWD or BOOT0). Until then it keeps working and is not offered the stage-1 update.
- **Brain status reply (code 0.53):** the default `status` no longer contains third-party rows, `link` or `last_bad_request`. Use
  `status {"full": true}` for the old reply, `mem` for `link`, `status {"since": n}` for event pages. The app already does;
  bench tools and scripts that read those fields must switch.
- **Product start (code 0.56):** a product is imported instead of exec'd; one that relied on `__name__ == "__main__"` would not
  run its main block. No product in `poc` does.
- **Manifest `brain_type` is deprecated and ignored** (use `requires`); existing manifests still validate.
- **Setup hotspot name:** `noknok-setup-xxxx` per brain instead of one shared name; older app versions look for the old name.

### Known limitations

- Two apps talking to one brain at the same time can still stall its network for minutes (DEV-295, in the backlog).

Component details: each repository's `CHANGELOG.md` (links in the table).

*Release notes compiled with the help of AI; see the [safety and license page](https://buildwithnoknok.github.io/safety-and-license/).*

## v1.3.1 - 2026-11-10

A reliability follow-up to v1.3.0. Module updates now reach a running brain, a parked brain stays
reachable, recovery keeps your WiFi, and the matching app improvements follow with the next app update. Every change
was verified on the noknok bench, and the final code was checked together on a brain with all modules
attached next to non-noknok I2C boards. The module update path was also verified end to end on hardware:
a brain updated an LED Button from an older app to the current one through its own daily update check.

### Pinned component versions

| Component | Version | Source |
|---|---|---|
| noknok Buzzer firmware | 3.5.0 | [module-I2C-buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer) |
| noknok Knob firmware | 2.3.0 | [module-I2C-knob](https://github.com/buildwithnoknok/module-I2C-knob) |
| noknok LED Button firmware | 2.4.1 | [module-I2C-ledbutton](https://github.com/buildwithnoknok/module-I2C-ledbutton) |
| noknok LEDs firmware | 1.8.2 | [module-usb-led](https://github.com/buildwithnoknok/module-usb-led) |
| noknok LEDs 16x firmware | 2.2.1 | [module-usb-led-16x](https://github.com/buildwithnoknok/module-usb-led-16x) |
| noknok Display firmware | 0.7.1 | [module-I2C-1.42-display](https://github.com/buildwithnoknok/module-I2C-1.42-display) |
| noknok PicoHub power manager firmware | 0.3.1 | [module-I2C-picohub-MOD-0011](https://github.com/buildwithnoknok/module-I2C-picohub-MOD-0011) |
| I2C module bootloader (stage-1), CH32V003 | 1.2.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| I2C module bootloader (stage-1), CH32X035 | 1.0.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| USB module bootloader | 1.1.0 | [module-USB-bootloader](https://github.com/buildwithnoknok/module-USB-bootloader) |
| Module registry (`software/modules.json`) | 1.4.0 | this repository |
| Brain library (`noknok.py`) | 1.26 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain USB driver (`noknok_usb.py`) | 1.3 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain app channel (`noknok_rpc.py`) | 0.6.2 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain provisioning (`code.py`) | 0.43 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Products | Button Light 1.0.1, Smart Lamp Mini 1.0.0, Smart Lamp Midi 2.0.0, Smart Lamp Maxi 1.1.1, Multicolor Lamp 16x 1.0.0, Whack-a-Mole 1.0.0 | [poc](https://github.com/buildwithnoknok/poc) |
| noknok app | 1.5.7 in the store today; 1.5.11 follows | closed source |

Tested together on brain-Pico `main`, software at commit d5060da (code.py 0.43); later commits are documentation only.

### Highlights

- **Module updates reach a running brain.** The daily update check now downloads each module image in
  small pieces instead of one big block, so the PicoHub update (0.3.0 to 0.3.1) arrives over the air.
  Before, large images failed for lack of free memory.
- **Cleaner power-up of the PicoHub.** PicoHub firmware 0.3.1 stops the 5 V rail from being switched off
  while it is already running, so the modules no longer get a short double power-up at a cold start.
  This was the likely reason the noknok Display sometimes stayed dark after a cold start on a weak 5 V supply.
- **A parked brain stays reachable.** A brain that stopped its product after three crashes now joins
  WiFi, answers the app within about 10 seconds, and the app can restart it. It no longer needs a power cycle.
- **"Recover my device" keeps your WiFi.** Re-flashing a brain with the recovery image (not the wipe
  image) brings it back on your home WiFi by itself, also for brains set up before the WiFi copy was stored.
- **A swapped module is recognised.** If a different module sits at a saved address, the brain notices and
  sets it up again. It can no longer mistake it for the old module, so a PicoHub at an old Knob address
  does not trigger an accidental factory reset.
- **A wiped brain adopts modules that stayed powered.** After re-flashing with the wipe image while the
  modules keep their power, the brain finds them again.
- **App improvements follow (app 1.5.11).** The next app update retries a dropped request once, shows a
  plain-language message instead of a raw network error when the phone has no internet, polls the device
  page gently so it no longer overloads the brain, and lets setup recover when the phone changes WiFi band.

### Known limitations

- **Weak 5 V supply:** use a proper 5 V charger or USB-C PD power. PicoHub 0.3.1 improves the cold start;
  the long unattended power-cut proof with it (100 or more cuts) is still to come.
- **Weak WiFi can abort a module download.** The brain then skips that image and tries again at the next
  daily update check. In a bench test on a poor link, retrying the check completed the update.
- **Very slow or broken network clients** can still pause the brain for about 10 seconds. Normal app use
  is not affected.
- **After a power cut**, a module is rarely missing at power-on. Power-cycle the product again.
- **Module images larger than 16 KB** are updated over the air with the new download method; the largest
  real image today (16.8 KB) was verified, larger test images have not been tried on hardware yet.
- **Wiped brain next to other I2C boards:** a brain with no saved modules sends one identification
  request to each unknown I2C device. It never gives a foreign board an address or a driver.

### Breaking changes

None.

## v1.3.0 - 2026-11-03

A reliability release. The brain now copes much better with weak WiFi, power cuts and busy app traffic,
and it never sits silent without a reason. Every change was verified on the noknok bench, and the
release as a whole was checked on a brain with all modules attached, including a 7-hour soak with
486 real power cuts.

### Pinned component versions

| Component | Version | Source |
|---|---|---|
| noknok Buzzer firmware | 3.5.0 | [module-I2C-buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer) |
| noknok Knob firmware | 2.3.0 | [module-I2C-knob](https://github.com/buildwithnoknok/module-I2C-knob) |
| noknok LED Button firmware | 2.4.1 | [module-I2C-ledbutton](https://github.com/buildwithnoknok/module-I2C-ledbutton) |
| noknok LEDs firmware | 1.8.2 | [module-usb-led](https://github.com/buildwithnoknok/module-usb-led) |
| noknok LEDs 16x firmware | 2.2.1 | [module-usb-led-16x](https://github.com/buildwithnoknok/module-usb-led-16x) |
| noknok Display firmware | 0.7.1 | [module-I2C-1.42-display](https://github.com/buildwithnoknok/module-I2C-1.42-display) |
| noknok PicoHub power manager firmware | 0.3.0 | [module-I2C-picohub-MOD-0011](https://github.com/buildwithnoknok/module-I2C-picohub-MOD-0011) |
| I2C module bootloader (stage-1), CH32V003 | 1.2.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| I2C module bootloader (stage-1), CH32X035 | 1.0.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| USB module bootloader | 1.1.0 | [module-USB-bootloader](https://github.com/buildwithnoknok/module-USB-bootloader) |
| Module registry (`software/modules.json`) | 1.4.0 | this repository |
| Brain library (`noknok.py`) | 1.24 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain USB driver (`noknok_usb.py`) | 1.3 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain app channel (`noknok_rpc.py`) | 0.6.2 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain provisioning (`code.py`) | 0.39 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Products | Button Light 1.0.1, Smart Lamp Mini 1.0.0, Smart Lamp Midi 2.0.0, Smart Lamp Maxi 1.1.1, Multicolor Lamp 16x 1.0.0, Whack-a-Mole 1.0.0 | [poc](https://github.com/buildwithnoknok/poc) |
| noknok app | 1.5.7 | closed source |

Tested together on brain-Pico `main` at commit 45f0d93.

### Highlights

- **Steadier on weak WiFi.** After a weak signal or a router restart the brain now checks that the router
  really answers and rejoins by itself. The LED Button no longer lags or queues presses while the app is
  connected over a weak link.
- **A busy or broken network client cannot freeze the product.** A client that connects and closes
  without sending a request, or that stalls halfway, no longer blocks the brain. About 1 in 100 app
  requests used to fail on the Smart Lamp Maxi; this is fixed with a larger Python stack in
  `settings.toml`.
- **No more hangs from a connected computer.** Console output never blocks the brain, so a computer
  that holds the serial port open cannot freeze it, and the brain switches its radio off before a
  deliberate restart so it comes back cleanly.
- **Safer power cuts.** A power cut during a settings write no longer leaves the brain hanging, a brownout
  no longer leaves it in safe mode, and an interrupted module update is rescued on the next start.
- **More robust module updates and detection.** The noknok Display handles I2C glitches better
  (Display firmware 0.7.1), the USB host recovers when a USB module restarts during an update, an old Knob
  with the legacy bootloader is recognised correctly, and module bootloader versions are remembered
  correctly after a bootloader update.
- **Setup is more forgiving.** Setup retries the WiFi scan instead of refusing your home network after one
  missed scan, an offline brain retries WiFi, and the brain no longer hands a noknok module an address
  that a non-noknok I2C device already uses.
- **Smart Lamp Maxi:** a quick on/off/on/off no longer leaves the lamp in the wrong colour.
- **One-file brain image.** A single `.uf2` brain image is now available for factory flashing and recovery.

### Documentation

- DEV-184 - new [Firmware File Header & Versioning Standard](software/firmware-header.md): the source-file header and version block every module firmware carries, and the places a version must be kept in sync.
- DEV-184 - new [noknok ID Scheme](software/noknok-ids.md) (`MOD-xxxx` / `SET-xxxx`), published as a **draft** proposal.
- DEV-184 - `electrical/readme.md`: removed references to power and hub boards that are not products; power guidance now refers to the noknok PicoHub.
- DEV-184 - `software/enumeration.md`: USB modules are connected directly to the host port (hub operation is not validated yet); PicoHub type `0x07` driver status corrected.
- DEV-184 - `software/readme.md`: `GET_VERSION` text brought up to date, `0xB4 GET_ID` recorded as decided but not yet implemented, module type codes now point to the full list.

### Known limitations

- **Weak 5 V supply:** with a supply below about 4.9 V the noknok Display can stay dark after a cold
  power-up. Use a proper 5 V charger or USB-C PD power. We are investigating the exact threshold.
- **Very slow or broken network clients** can still pause the brain for about 10 seconds. Normal app use
  is not affected.
- **After a power cut**, a module is rarely missing at power-on. Power-cycle the product again.
- **Re-flashing the brain with a wipe image** while the PicoHub input is powered can leave the I2C modules
  unrecognised until you power-cycle the PicoHub input. Setting up from the app (factory reset) is not
  affected.

### Breaking changes

None.

## v1.2.0 - 2026-10-22

Two I2C buses, safer setup and updates, and first support for the noknok PicoHub. Every change was
verified on its own on the noknok bench, and the latest versions were checked together on a brain with
six modules on two buses plus USB. A full end-to-end regression of all components follows before the
first production batch.

### Pinned component versions

| Component | Version | Source |
|---|---|---|
| noknok Buzzer firmware | 3.5.0 | [module-I2C-buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer) |
| noknok Knob firmware | 2.3.0 | [module-I2C-knob](https://github.com/buildwithnoknok/module-I2C-knob) |
| noknok LED Button firmware | 2.4.1 | [module-I2C-ledbutton](https://github.com/buildwithnoknok/module-I2C-ledbutton) |
| noknok LEDs firmware | 1.8.2 | [module-usb-led](https://github.com/buildwithnoknok/module-usb-led) |
| noknok LEDs 16x firmware | 2.2.1 | [module-usb-led-16x](https://github.com/buildwithnoknok/module-usb-led-16x) |
| noknok Display firmware | 0.7.0 | [module-I2C-1.42-display](https://github.com/buildwithnoknok/module-I2C-1.42-display) |
| noknok PicoHub power manager firmware (new) | 0.3.0 | [module-I2C-picohub-MOD-0011](https://github.com/buildwithnoknok/module-I2C-picohub-MOD-0011) |
| I2C module bootloader (stage-1), CH32V003 | 1.2.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| I2C module bootloader (stage-1), CH32X035 (new) | 1.0.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| USB module bootloader | 1.1.0 | [module-USB-bootloader](https://github.com/buildwithnoknok/module-USB-bootloader) |
| Module registry (`software/modules.json`) | 1.4.0 | this repository |
| Brain library (`noknok.py`) | 1.18 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain USB driver (`noknok_usb.py`) | 1.2 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain app channel (`noknok_rpc.py`) | 0.1 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain provisioning (`code.py`) | 0.30 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Products | Button Light 1.0.1, Smart Lamp Mini 1.0.0, Smart Lamp Midi 2.0.0, Smart Lamp Maxi 1.1.0, Multicolor Lamp 16x 1.0.0, Whack-a-Mole 1.0.0 | [poc](https://github.com/buildwithnoknok/poc) |
| noknok app | 1.5.7 | closed source |

### Highlights

- **Two I2C buses.** The brain drives a second I2C bus, so all Qwiic ports of a two-bus carrier work.
  Modules keep their address when you move them between buses. Pins are set in `settings.toml`.
- **Clear feedback on a wrong WiFi password.** Setup now tells you the password was rejected and lets
  you try again; the setup hotspot comes back reliably.
- **Updates for every module.** The noknok Display and the noknok LEDs 16x are in the module registry,
  so the brain updates them like all other modules and can rescue a Display that was interrupted
  mid-update.
- **No more silently stuck modules.** If a module is stuck in its bootloader and cannot be rescued
  right now (for example offline), the brain reports it clearly and retries on the next boot with
  internet; with a cached image it is rescued even offline.
- **noknok PicoHub, first support.** The power manager of the PicoHub carrier is a standard noknok I2C
  module with its own update path. Early status: see the module repository for its current limits.
- Smaller fixes found during testing: steadier setup after a successful join, more free memory for
  product downloads, reliable LEDs 16x updates over the air.

### Breaking changes

- **I2C pins must be set in `settings.toml`.** The brain no longer assumes default pins. A brain
  without pin settings finds no I2C modules and reports this at boot. Migration: on a noknok PicoHub,
  install `software/settings.toml` from brain-Pico (it holds the PicoHub pins); on any other board, add
  `NOKNOK_I2C_SDA` / `NOKNOK_I2C_SCL` (for example `"GP8"` / `"GP9"`) and, for a second bus,
  `NOKNOK_I2C_B_SDA` / `NOKNOK_I2C_B_SCL`.
- **An external FRAM is used only when switched on.** The settings store uses an I2C FRAM at 0x50 only
  if `settings.toml` has `NOKNOK_FRAM = 1`; otherwise it uses the Pico's built-in memory and never
  touches that address. If you added an FRAM yourself, add that line.
- The brain's `/firmware/check` request and the `firmware.check` operation are removed; only the noknok
  app used them, and module updates happen automatically during the brain's update check.

## v1.1.0 - 2026-10-17

Reliability, app settings, and two new modules. Every change in this version was verified on its own
on the noknok bench. A full end-to-end run of all components together is planned before the first
production batch.

### Pinned component versions

| Component | Version | Source |
|---|---|---|
| noknok Buzzer firmware | 3.5.0 | [module-I2C-buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer) |
| noknok Knob firmware | 2.3.0 | [module-I2C-knob](https://github.com/buildwithnoknok/module-I2C-knob) |
| noknok LED Button firmware | 2.4.1 | [module-I2C-ledbutton](https://github.com/buildwithnoknok/module-I2C-ledbutton) |
| noknok LEDs firmware | 1.8.2 | [module-usb-led](https://github.com/buildwithnoknok/module-usb-led) |
| noknok LEDs 16x firmware (new) | 2.2.1 | [module-usb-led-16x](https://github.com/buildwithnoknok/module-usb-led-16x) |
| noknok Display firmware (new) | 0.7.0 | [module-I2C-1.42-display](https://github.com/buildwithnoknok/module-I2C-1.42-display) |
| I2C module bootloader (stage-1) | 1.2.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| USB module bootloader | 1.1.0 | [module-USB-bootloader](https://github.com/buildwithnoknok/module-USB-bootloader) |
| Brain library (`noknok.py`) | 1.13 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain USB driver (`noknok_usb.py`) | 1.1 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain app channel (`noknok_rpc.py`) | 0.1 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain provisioning (`code.py`) | 0.18 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Products | Button Light 1.0.1, Smart Lamp Mini 1.0.0, Smart Lamp Midi 2.0.0, Smart Lamp Maxi 1.1.0, Multicolor Lamp 16x 1.0.0, Whack-a-Mole 1.0.0 | [poc](https://github.com/buildwithnoknok/poc) |
| noknok app | 1.5.2 | closed source |

### Highlights

- **Unplug any time.** The brain no longer writes to its file system while a product runs, so
  pulling the cable cannot damage its files. Product settings live in a separate memory area.
- **Change settings from the app while the product runs.** The app builds a settings page from the
  product manifest (`config_schema` v2: toggle, slider, colour, select, text, time) and talks to
  the running product over WiFi. Products read their settings with `c.settings`.
- **Factory reset always works.** Holding the reset gesture now also works when no product is
  running.
- **Safer module updates.** The brain checks that a firmware image matches the bootloader layout
  of the module before installing it, and skips modules that would need a wired recovery.
- **New module: noknok LEDs 16x.** 16 RGBW LEDs with a power governor that respects the USB-C
  power budget and the board temperature. New product: Multicolor Lamp 16x.
- **New module: noknok Display.** 1.42" colour screen with all four orientations, plus the
  [Display Planner](software/display-planner/), a browser tool to lay out screen regions and icons
  and export the matching Python code. New product: Smart Lamp Maxi (lamp, clock, timer,
  wake-up light).
- Documentation now matches the code for enumeration, firmware updates, provisioning and settings.

### Breaking changes

- **`update_all()` needs the bootloader layout.** If you call `Conductor.update_all()` yourself
  with a firmware spec that has no `layout` field, I2C modules are now refused instead of updated.
  Migration: add `layout` to the spec (current I2C modules use layout 2). The app's update path is
  not affected; it already sends the layout.

## v1.0.0 - 2026-10-02 (baseline)

The MVP baseline. Everything listed here was working together on the noknok bench at this date.

### Pinned component versions

| Component | Version | Source |
|---|---|---|
| noknok Buzzer firmware | 3.5.0 | [module-I2C-buzzer](https://github.com/buildwithnoknok/module-I2C-buzzer) |
| noknok Knob firmware | 2.3.0 | [module-I2C-knob](https://github.com/buildwithnoknok/module-I2C-knob) |
| noknok LED Button firmware | 2.4.1 | [module-I2C-ledbutton](https://github.com/buildwithnoknok/module-I2C-ledbutton) |
| noknok LEDs firmware | 1.8.2 | [module-usb-led](https://github.com/buildwithnoknok/module-usb-led) |
| I2C module bootloader (stage-1) | 1.2.0 | [module-I2C-bootloader](https://github.com/buildwithnoknok/module-I2C-bootloader) |
| USB module bootloader | 1.1.0 | [module-USB-bootloader](https://github.com/buildwithnoknok/module-USB-bootloader) |
| Brain library (`noknok.py`) | 1.11 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Brain provisioning (`code.py`) | 0.18 | [brain-Pico](https://github.com/buildwithnoknok/brain-Pico) |
| Products | Button Light 1.0.1, Smart Lamp Mini 1.0.0, Smart Lamp Midi 2.0.0, Whack-a-Mole 1.0.0 | [poc](https://github.com/buildwithnoknok/poc) |
| noknok app | 1.5.2 | closed source |

### Highlights

- Modules enumerate automatically on both buses (I2C and USB); no hard-coded addresses.
- Over-the-air firmware updates for I2C and USB modules, power-loss safe, driven by each module's
  `firmware/index.json` (see [firmware-index.md](software/firmware-index.md)).
- The I2C bootloader is split into a frozen stage-0 and a field-updatable stage-1.
- Product manifests with an app-configurable settings schema.

### Breaking changes

None. This is the baseline; later entries list breaking changes and how to migrate.