# Module Firmware Index (`firmware/index.json`)

Every module repo publishes one small file that answers a single question:
**what is the current firmware for this module, and what does it need in order to
run?**

It lives next to the binary it describes:

```
module-I2C-buzzer/
  firmware/
    bin/buzzer_firmware.bin
    index.json              <- this file
```

## Why this exists

Product manifests used to pin an exact firmware version *and* a download URL —
the version in the `poc` repo, the bytes in the module repo. Two repos, one
fact, no link between them. The URL pointed at `main`, so it always served the
newest binary while the manifest still claimed an old version number. The two
drifted apart silently.

That drift is not cosmetic. On 11 Sep 2026 all four CH32V003 apps were relinked
from `0x1000` to `0x1400` for bootloader layout 2. The new images are fully
backwards compatible at the protocol level and will still hard-fault a module
running the legacy monolithic bootloader, because the break is in *where the
code expects to live*, not in what it says on the wire. A manifest pinning
`2.2.0` would happily have fetched that image and bricked the module.

Two conclusions shape this file:

1. **The version belongs in the same commit as the binary.** Then they cannot
   disagree. That is the whole design.
2. **Backwards compatibility is a promise about the protocol, not about
   installability.** Some firmware cannot be installed on some modules. Only the
   firmware author knows when that is true, so the firmware declares it.

## The file

```json
{
  "module": "buzzer",
  "version": "3.5.0",
  "url": "https://raw.githubusercontent.com/buildwithnoknok/module-I2C-buzzer/main/firmware/bin/buzzer_firmware.bin",
  "layout": 2,
  "size": 2980,
  "crc32": "7dc9883d",
  "released": "2026-09-11"
}
```

| Field | Required | Meaning |
| --- | --- | --- |
| `module` | yes | Module type string, from the manifest controlled vocabulary (`buzzer`, `knob`, `led_button`, `usb_leds`, `display`, …). |
| `version` | yes | Semver of the binary at `url`. **Must match what the firmware reports over `0xB1 GET_VERSION`** — that equality is what lets the brain decide without downloading anything. |
| `url` | yes | Raw URL to the `.bin`. Pointing at `main` is fine: index and binary move together in one commit, so there is nothing to drift. |
| `layout` | I²C: yes | The **flash layout this image is linked for**. See below. Omit for USB (CH32V203) **apps**: their base is `0x2000` under both the single-stage bootloader 1.x and layout 4 (2.0.0), so one app image runs on both. The USB **stage-1** index does carry `layout` (4). |
| `size` | yes | Byte length of the `.bin`. |
| `crc32` | yes | zlib CRC32 of the `.bin`, lower-case hex, no prefix (`python3 -c "import zlib,sys;print('%08x'%zlib.crc32(open(sys.argv[1],'rb').read()))" firmware/bin/x.bin`). |
| `released` | no | ISO date, for humans reading the file. |
| `format` | no | Schema version of this file; absent means `1`. A brain skips an index (or registry) whose `format` is newer than it understands — fail closed, so a future schema change can never be misread by an older brain in the field. Bump it only when a change would break an old reader. |

`size` and `crc32` are what let the brain **verify a download before it touches
a module**. The bootloader's own CRC cannot catch a truncated or corrupted
download — it is computed over whatever bytes the brain sends — so without them
a short download would be flashed, pass verification, hang the module, get
parked, and be downloaded again. The brain checks both when present and logs a
warning when absent. Generate them from the binary in the same commit; never
type them by hand.

### `layout` — the flash layout the image is linked for

An application image is linked for one place in flash (its *app base*). The
bootloader writes at the base **it** knows. The CRC is computed over image
bytes, not the link address. So an image linked for the wrong layout passes
every check the bootloader has and then hangs the module the moment it runs.

| `layout` | Bootloader | App base | Stage-1 version |
| --- | --- | --- | --- |
| `0` | legacy monolithic | `0x1000` | none — does not implement `0xB1` (answers its status padded with zeros, `0,0,0,0,0`; DEV-155) |
| `1` | stage-0 / stage-1 | `0x1000` | 1.0.x |
| `2` | stage-0 / stage-1 | `0x1400` | 1.1.x and later |
| `3` | stage-0 / stage-1, **CH32X035** (noknok PicoHub power manager, DEV-124) | `0x1400` | X035 line 1.0.x |

Layout ids are unique across chip families: a layout says which chip AND which map, so the exact
match below also keeps one chip's image off another.

Read it off the module's `app.ld` `ORIGIN`: `0x1000` under stage-1 1.0.x is
layout 1, `0x1400` is layout 2.

**The match is exact.** A "newer" bootloader is not a "compatible" one:
layouts 1 and 2 both answer `0xB1` and are mutually unrunnable. **The
bootloader states its own layout** — byte 4 of stage-1's `0xB1` reply, since
stage-1 1.2.0 — and the brain (`Conductor.bootloader_layout()`) compares it to
the index. Nothing host-side infers a layout from a version number. It refuses
on a mismatch and **fails closed**: an index with no `layout` for an I²C module,
a legacy bootloader (no real `0xB1` reply), or a stage-1 older than 1.2.0 (answers `0` for
the layout byte — "did not say") is refused rather than guessed at. A module on
the wrong layout, or on a stage-1 too old to say, must be moved with a stage-1
update or over SWD; it cannot receive an app until it can state its layout.

> This field replaced an earlier `requires_bootloader: legacy | stage1 | any`
> on 12 Sep 2026, after the coarser check passed a layout-2 image to a layout-1
> buzzer on the bench and hung it. Legacy-vs-stage-1 was one level too coarse.
> The same day, stage-1 1.2.0 started reporting its layout on the bus, so the
> interim host-side version→layout table was retired before it shipped anywhere.

Every new layout is a new stage-1 minor version; the bootloader reports it and
the index declares it, and that is the whole contract.

## Finding it — the module registry

A product manifest names module *types*, not repos, so the brain needs one lookup
from type to index URL. That is [`modules.json`](modules.json) in this directory:

```json
{
  "registry_version": "2.0.0",
  "modules": {
    "buzzer": {
      "repo": "module-I2C-buzzer",
      "index": "https://raw.githubusercontent.com/buildwithnoknok/module-I2C-buzzer/main/firmware/index.json"
    }
  }
}
```

One file, one fetch, and the only place a module repo's location is written down.
Since registry 2.2.0 an entry may also carry an optional `power` object (and the file a top-level
`brain_power`): what the module draws, used to compute a product's recommended charger
([product-manifest.md, `power`](product-manifest.md)). The brain ignores both.
Adding a module type to the ecosystem is a line here — **not** a change to every
product manifest, and not a Pico library update.

> **A module's repo must be public** for the brain to fetch its index over a raw
> URL, so a module type gets its registry entry when its repo goes public. All six
> module types (`buzzer`, `knob`, `led_button`, `usb_leds`, `display`,
> `usb_leds_16x`) are listed. A type missing from the registry is a safe no-op: it
> is logged and no firmware is installed, cached or rescued for it. The check
> `brain-Pico/tools/test_registry_complete.py` fails when a module type the brain
> knows has no entry here (and, with `--online`, when an entry's index or image
> does not load or does not match).

## The bootloader has an index too

The stage-1 bootloader is a field-updatable component (DEV-31), and it is
distributed exactly like an app image. There is **one stage-1 per chip family**
(different chips, different machine code), each with its own version line, flash
layout and index, all in repo `module-I2C-bootloader`:

| Chip family | Used by | Index | Image | Layout |
| --- | --- | --- | --- | --- |
| `CH32V003` | Buzzer, Knob, LED Button, Display | `firmware/index.json` | `firmware/bin/noknok_stage1.bin` | 2 |
| `CH32X035` | PicoHub power manager (MOD-0011) | `firmware/index_x035.json` | `firmware/bin/noknok_stage1_x035.bin` | 3 (**not offered by the brain at present**, see below) |
| `CH32V203` | LEDs, LEDs 16x (USB) | `module-USB-bootloader/firmware/index_v203.json` | `module-USB-bootloader/firmware/bin/noknok_usb_stage1.bin` | 4 |

The CH32V203 entry is in a different repo (`module-USB-bootloader`) and needs USB bootloader
2.0.0 on the module; a module on the single-stage 1.x reports no layout and is never offered it.

The CH32V003 index, as an example (the index sits in the same commit as its image):

```json
{
  "format": 1,
  "component": "stage1",
  "version": "1.2.0",
  "url": "https://raw.githubusercontent.com/buildwithnoknok/module-I2C-bootloader/main/firmware/bin/noknok_stage1.bin",
  "layout": 2,
  "size": 2984,
  "crc32": "5b0f52d3",
  "released": "2026-09-12"
}
```

An index may also carry `"chip"` (for example `"CH32X035"`): information only.
**All of `version`, `url`, `layout`, `size` and `crc32` are required** — a
bootloader update destroys the app region and has no rollback, so nothing about
it is guessed.

The registry names every stage-1 under `bootloader.stage1`, **keyed by chip
family** (registry 2.0.0, DEV-128; 2.1.0 adds `CH32V203`, DEV-237):

```json
"bootloader": {
  "stage1": {
    "CH32V003": { "repo": "module-I2C-bootloader", "index": ".../firmware/index.json" },
    "_CH32X035_withdrawn": "note only: no CH32X035 entry while stage-1 1.1.0 is withdrawn",
    "CH32V203": { "repo": "module-USB-bootloader", "index": ".../firmware/index_v203.json" }
  }
}
```

**How the brain picks the stage-1 for a module: by layout, never by name.** Each
module's stage-1 reports its own flash layout (`0xB1` byte 4), and layout ids are
unique across chip families. The brain loads every listed stage-1 index and
offers a module only the one whose `layout` equals the module's own layout. A
module whose layout matches none is left alone. So an image for one chip can never
be offered to another, and a new chip family is one more key here, with no
special case in the brain.

> **CH32X035 is deliberately not listed (registry 2.1.1, 2 Dec 2026).** The X035 stage-1 1.1.0 was
> withdrawn (DEV-317), so the brain offers the PicoHub power manager no bootloader update. Stage-1 1.0.0,
> already on every PicoHub, stays valid. The entry comes back, with `index_x035.json`, only when a fixed
> 1.1.0 is republished. The brain skips any key that is not an object with an `index` (the `_CH32X035_withdrawn`
> note), so older brains read the file unchanged.
> **Rolled back 8 Dec 2026 (DEV-351): the served V003 stage-1 is 1.2.0.** A module with read protection on is bricked by a stage-1 update, so 1.3.0 stays unpublished until the protection check (DEV-359) is in place. It is not part of system v1.6.0.

> Registry 1.x had a single `bootloader.stage1: {repo, index}` (CH32V003 only).
> Brains older than DEV-128 find no `index` field in the 2.0.0 shape, log that no
> stage-1 is published and skip only the bootloader pass; module app updates keep
> working. The registry `format` stays 1 for that reason.

How the brain applies it, on a due check, **before** the app pass:

- Each I²C module's installed stage-1 version is read **once** (a bootloader
  round-trip: `0xB0`, `0xB1`, `BOOT`, re-enumerate) and remembered in the
  Conductor's saved state in the brain's runtime Store (not a file;
  `"bl": [proto, major, minor, patch, layout]`, or `null`
  for a legacy monolithic bootloader). After that, a newer published stage-1 is
  a free comparison.
- A module below the published version gets the new stage-1 **and its current
  app back in the same transaction** (the staging area is the app region) —
  so the module's app image must already be in the cache, for the **same
  layout** as the new stage-1.
- **Same layout only.** A stage-1 for a different layout is refused by the
  module itself (`VERIFY_STAGE1`, error 8), so the brain refuses it first
  rather than transferring it. A layout change is a combined stage-1 + all-apps
  release — see `bootloader-update.md` §7.
- A legacy bootloader (no real `0xB1` reply) cannot self-update; it is logged once and
  left for SWD.

Outcomes go to the brain's event log (kept in the Store, not a file) as `[BL]` lines, and a refusal or failure
triggers the customer alert like any other.

**When:** on the first connected boot after provisioning, then at most **once
every 24 hours** (the time of the last completed check is kept in the brain's
non-volatile memory, not its filesystem, and survives a power cycle). Other
boots make no GitHub round-trips at all; a parked module is still rescued from
the on-device cache. On that first boot the brain also **warms the cache** —
fetches the current image for every I²C type the product uses — so any of them
can be rescued later without the internet.

**Per module, not per type:** if a type has several modules and one cannot
run the new image (wrong flash layout), only that one is refused; the others
still update.

On a due check, for each module type the product needs:

1. Read the product manifest's floor — `module_firmware: { "buzzer": { "min": "3.3.1" } }`.
2. Look the type up in `modules.json` and fetch the module's `index.json`.
3. If `index.version` is **below** the product's `min`, refuse: the product needs
   a firmware feature that has not shipped. This should never happen in practice
   and means someone published a product against an unreleased firmware.
4. If the on-device cache for this type is not already `index.version` with the
   matching `crc32`, download the image, verify it against `size` and `crc32`,
   and store it with a sidecar. **All downloads happen here, before the brain
   talks to any module** — a download attempted after the module bus has been
   brought up can hang on this board.
5. Bring up the bus. Compare `index.version` to what each module reports
   installed. Equal or newer installed → nothing to do.
6. For each outdated module, check `layout` against that module's own
   bootloader layout — exact match. Mismatch → refuse that module and tell the
   customer (buzzer error motif, LED Buttons red), rather than flashing an image
   it cannot run. The other modules of the type still update.
7. Flash from the cache. The network is not involved from here on.

The cache is kept: it is also the source for rescuing a module parked in its
bootloader when there is no internet.

Net effect: **modules converge on the newest firmware automatically**, products
never need editing when firmware improves, and the one case that bricks a module
is refused instead of attempted.

## What to do when cutting a firmware release

Same commit, every time:

1. Build, and update `firmware/bin/<module>_firmware.bin`.
2. Bump the version in the source (the `GET_VERSION` reply) **and** in the
   README changelog.
3. Set `version` in `index.json` to the same number.
4. Set `layout` to match the image's `app.ld` `ORIGIN` — it changes only when
   the app is relinked for a new stage-1.
5. Regenerate `size` and `crc32` from the new binary (see the field table).

A CI check in each module repo — `layout` matches `app.ld` `ORIGIN`, `size` and
`crc32` match the committed binary, `version` matches the source — catches the
human error at the source, before a brain ever fetches it.

If step 3 is skipped, the fleet simply does not see the release — the brain
never downloads a binary it has not been told about. That is the intended
failure mode: silent no-op, not a silent mismatch.

## Related

- `release-record.md` — the tested set of all parts, built from these index files.
- `product-manifest.schema.json` — the `module_firmware` floor.
- `authoring-products.md` — writing a product manifest.
- `bootloader-update.md` — the stage-0 / stage-1 runbook (DEV-31).
- `firmware-update.md` / `firmware-update-usb.md` — the OTA transport.
