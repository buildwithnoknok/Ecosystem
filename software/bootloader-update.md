# Bootloader Updates & World Migration (Runbook)

How a noknok module's **bootloader itself** is updated in the field, what every module
firmware must do to take part, and how a fleet is carried from one "world" (protocol /
identity scheme) to the next without stranding anyone. This is the runbook DEV-31 asked
for; the mechanism behind it is bench-proven (11 Sep 2026).

> Applies to CH32V003 I2C modules and, since DEV-124, to the CH32X035 power manager of the noknok
> PicoHub (flash layout 3, its own stage-1 version line starting at 1.0.0; addresses in
> [firmware-update.md](firmware-update.md) "Other chips"). The brain's automatic stage-1 rollout
> below covers the CH32V003 stage-1 only; an X035 stage-1 is updated with the same commands
> (`Conductor.stage1_update()`), not yet over the registry.
> The CH32V203 USB modules have this design from USB bootloader **2.0.0 (flash layout 4)**:
> a frozen stage-0 + a stage-1 that updates itself over USB with the same `VERIFY_STAGE1`
> (`0x06`) close and the same three stage-0 gates; `0xB1` answers 5 bytes with layout 4. Since
> USB stage-1 2.1.0 the watchdog / boot-attempt counter and parking exist on USB too, opt-in per
> app (ADR-017; rescue = the brain's USB pass). Not ported to USB: `0xB3`. USB
> bootloader 1.1.0 and older is single-stage (no stage-0, no self-update, no `0xB1`) and is
> updated over SWD / BOOT0 only. Detail: [Firmware Updates (USB Bootloader)](firmware-update-usb.md).
> Design and implementation detail: `module-I2C-bootloader/docs/stage0-design.md`.

## 1. Why this exists

Everything on a module was already field-updatable — the application over the bus, the
Conductor and product scripts via the manifest — except the bootloader. That mattered
because the big protocol/identity refactor is deliberately deferred until after
crowdfunding: whatever we decide then has to reach units already in backers' hands.

So the bootloader is split in two:

| | | Field-updatable? |
|---|---|---|
| **Stage-0** | 1 KB at `0x0000`, frozen at manufacture. Only two jobs: install a pending stage-1 update (verified copy from a staging area), then jump to stage-1. Speaks no bus. | **Never** — and it never needs to |
| **Stage-1** | **4 KB** at `0x0400` (layout 2, since 11 Sep 2026; was 3 KB). The real bootloader: I2C flashing, app validation, and now its own replacement. | Yes, via stage-0 |
| Application | `0x1400` (layout 2; `0x1000` under layout 1 and the legacy monolithic bootloader). | Yes, via stage-1 |

**Stage-0 never speaks a bus.** The *running stage-1* receives its own replacement into the
app region (used as staging), CRC-verifies it, writes a control block, and warm-resets.
Stage-0 finds the control block, verifies everything again itself, copies staging into the
stage-1 region page by page with read-back, clears the block, and resets into the new
stage-1. The application is destroyed by this (staging *is* the app region) and is re-pushed
straight afterwards.

## 2. Reserved values (firmware standard)

Additions to the [firmware-update](firmware-update.md) table. Fixed ecosystem-wide.

| Item | Value |
|---|---|
| Stage-0 region | 1 KB at `0x0000` — frozen forever |
| Stage-1 region | 4 KB at `0x0400` — **base must be 1 KB aligned** (the vector table lives there and `mtvec` ignores the low bits) |
| Application offset | `0x1400` (layout 2). Every app is linked here; a layout-1 / legacy-bootloader app (`0x1000`) cannot run on a layout-2 module and vice versa — the fleet moves together. The stage-1 image header carries the layout id, so `VERIFY_STAGE1` refuses a cross-layout stage-1 (error 8). |
| Bootloader control block | 64 B at `0x3F80` (stage-1 writes, stage-0 clears) |
| App metadata | 64 B at `0x3FC0` (unchanged) |
| Reserved no-init RAM | top 16 B, `0x200007F0`–`0x200007FF`, kept out of every linker's stack: `…F0` handoff cell (app → bootloader), `…F4` stage-0 install-attempt counter, `…F8` app boot-attempt counter |
| `VERIFY_STAGE1` | bootloader command `0x06` — same payload as `VERIFY`, arms a stage-1 update |
| `GET_VERSION` | `0xB1` — now answered by the **bootloader at `0x7E`** as well as by every app |
| `GET_PROTECTION` | `0xB5` — app only, asked before a stage-1 update ([readme.md](readme.md#get_protection-0xb5)) |
| `GET_UID` | `0xB3` — bootloader only; 8-byte chip UID, same bytes/order as the enumeration reply |
| Stage-1 image header | 16 B at image offset `0x100`: `{"NKS1", base, layout, version}` |

## 3. What every module firmware must do (the app-side contract)

Beyond the existing rules (link at `0x1400`, reserve the top 16 B of RAM, implement `0xB0`
and `0xB1`), every application **must**:

1. **Run the independent watchdog.** Start the IWDG right after `SystemInit()` (~2 s: LSI/64,
   reload 4095) and kick it once per main-loop iteration — and inside any loop that can
   legitimately run for a while. A hang thereby becomes a warm reset that stage-1 can count.
   **Since stage-1 v1.2.0 (12 Sep 2026) this is enforced, not merely required:** stage-1
   arms the IWDG itself (same ~2 s) immediately before jumping to the app, so the app
   *inherits a running watchdog*. Its own `iwdg_init()` just re-configures it (PSCR/RLDR
   stay writable after start) — keep the call, it documents the timeout and keeps the app
   correct on a bench build without a bootloader. The watchdog cannot be stopped: an app
   that never kicks is parked after three strikes (~6 s), and **the first kick must come
   within ~2 s of the jump** (ours: < 300 ms; a long blocking startup animation or self-test
   must kick inside it, as the Display does in its backlight ramp). This closes the case
   hardening C alone could not: an app that faults *before* reaching `iwdg_init()` — a
   wrongly-linked image, an early crash — used to hang silently and needed SWD; now it is
   reset, counted and parked like any other unhealthy app.
2. **Clear the boot-attempt counter once healthy.** Write `0` to `0x200007F8` the moment an
   I2C address has been assigned (`DEV_ASSIGNING → DEV_ASSIGNED`). That is the strongest
   "I work" signal an app has: enumeration completed, so I2C demonstrably works.

Why: stage-1 counts every boot of the app and, after **three** consecutive **watchdog** resets
without the counter being cleared (any other reset cause — power-on, software, SWD — starts a
fresh series), stops booting it and parks in the bootloader with
`last_error = 7` ("app unhealthy"). Without these two lines, an application with a *valid
CRC* that crashes or hangs is booted forever and the module is dead until SWD. With them, it
gets three tries (~6 s) and then waits at `0x7E` for the Conductor to rescue it (§6).

A `0xB0` reset never counts. A cold power-on randomises the counter (reads as 0), so a user
power-cycling the product gives the app three fresh tries — the right behaviour for a
transient. Reference implementations: LED Button v2.3, Buzzer v3.4.0, Knob v2.2.0,
Display v0.4.0 (identical ~20-line block in each).

### 3a. Status LED on PD1: the app turns SWD off itself (CH32V003, decided 22 Nov 2026)

> **Rolled back 8 Dec 2026 (DEV-351): the served V003 stage-1 is 1.2.0.** A module with read protection on is bricked by a stage-1 update, so 1.3.0 stays unpublished until the protection check (DEV-359) is in place. It is not part of system v1.6.0. The behaviour below is that of stage-1 V003 **1.3.0** (DEV-22, ADR-012).
> Never read-protect a module (WCH-LinkUtility: "Disable MCU Code Read-Protect"; rule and check:
> [firmware-update.md](firmware-update.md)). The brain asks the app `0xB5` before a stage-1 update and sends it only to a
> module that says "not protected" ([readme.md](readme.md#get_protection-0xb5)).

PD1 is both the SWD pin (SWIO) and the status LED. Stage-1 (V003 1.3.0, DEV-22) does **not** touch
SDI or PD1 when it starts a valid app: stage-1 has no automatic rollback, an app is OTA-fixable.
An app that drives the status LED must therefore turn SDI off **itself**, by this rule:

1. **Not before ~2 s of uptime.** Keep PD1 untouched for the first ~2000 ms after start-up; that
   is the SWD window after every power-up (a plain SWD connect or `minichlink -u` catches it).
2. **Non-blocking, once.** From the main loop, `status_led_service(now_ms)`: when `now_ms >= 2000` and
   SDI is still on, set `AFIO->PCFR1` SWCFG = `0b100` (`AFIO_PCFR1_SWCFG_DISABLE`, AFIO clock on),
   configure PD1 push-pull and drive it OFF (active-low: high). Never in an ISR, never before
   `iwdg_init()`, never a blocking delay (the watchdog contract above still applies).
3. **Bench escape hatch.** A build flag `NOKNOK_KEEP_SWD` compiles the call out, for bench builds
   that need SWD while the app runs.
4. **Recovery stays open in every state.** The 2 s window after any power-up; `minichlink -u`
   (power-cycle unbrick); a parked / invalid / `0xB0` module sits in stage-1 with its own full ~2 s
   window; OTA over I2C never needs SWD; an app that crashes after the SDI-off is parked by the
   three-strikes rule (§3) and re-flashed over I2C.
5. **After an OTA the app starts with SDI already off** (stage-1 sat in flash mode past its window):
   SWD then needs a power cycle. Expected, not a fault.

Tests before an app with this ships (tier M): SWD attaches within 2 s of power-up and fails after
3 s; `minichlink -u` recovers; a parked module keeps its window; I2C OTA recovers a module with SDI
off; a crash after the SDI-off is parked and recovered; 20 power cuts, the app returns every time.

## 4. How a bootloader update runs

**It is the same transfer as an application update.** Same `ERASE`, same `WRITE_CHUNK`, same
staging area — only the closing command differs, so the Conductor needs almost no new
machinery:

```
application update:  0xB0 -> ERASE -> WRITE_CHUNK xN -> VERIFY(0x04)        -> BOOT
stage-1 update:      0xB0 -> ERASE -> WRITE_CHUNK xN -> VERIFY_STAGE1(0x06) -> BOOT
                            -> (module vanishes ~300 ms while stage-0 installs)
                            -> new stage-1 at 0x7E -> push the application -> BOOT
```

In the Conductor: `noknok.py` `stage1_update(entry, stage1_image, app_image)` does all of
it, including re-pushing the app and re-enumerating. `bootloader_version(entry)` reads the
installed stage-1 version. Both are I2C-only; the USB bootloader 2.0.0 uses the same
sequence over CDC (`module-USB-bootloader/tools/usb_flash.py --stage1`). On a Pico brain a USB
module is updated in *bootloader visits* around hard resets instead (`Conductor.usb_fw_pass()`,
brain-Pico code.py 0.54): its version is read whenever it is in its bootloader anyway, once by
a dedicated visit otherwise; a stage-1 update is ask -> install -> push the app -> verify, one
brain reset each. A USB bootloader 1.x (no `0xB1`) is never offered a stage-1. Details:
brain-Pico `README.md`.

**What gets checked, and by whom, before anything is erased:**

| Check | Where | Refuses with |
|---|---|---|
| Staged image fits the stage-1 region (4 KB) | stage-1, `VERIFY_STAGE1` | error 4 |
| Staged image CRC matches what the host declared | stage-1 | error 5 |
| Staged image **is a stage-1 for this layout** (header at `+0x100`: `NKS1`, base `0x0400`, layout 2; CH32X035: at `+0x200`, layout 3, target `X035`; CH32V203: at `+0x100`, layout 4, target `V203`, stage-1 region 7 KB) | stage-1 | error 8 |
| Control block descriptor intact (its own CRC) | **stage-0** | not pending → boots old stage-1 |
| Descriptor geometry sane (can only ever address the stage-1 region) | stage-0 | not pending |
| Staged image CRC — **recomputed by stage-0**, it does not trust stage-1 | stage-0 | not pending |
| Every erased and programmed page read back | stage-0 | retry; then reset and retry the whole install (up to 4 boots); then halt (SWD) |

The last row is the answer to a brownout during install — the highest-current operation the
chip does. Stage-0 also waits ~50 ms before its first flash access on the update path.

**Host-side rule:** after `BOOT`, the *old* stage-1 is still answering at `0x7E` for a
moment. Wait for it to **disappear, then reappear**, then read `0xB1` to confirm the version
actually changed. Waiting only for it to appear returns the old one and you learn nothing.
(I2C only: USB modules have no bootloader self-update.)

## 5. Failure and recovery at every step

Every window recovers without physical access. Each row below is demonstrated on hardware
(`module-I2C-bootloader/firmware/stage0/test/run_swd_tests.sh`, 10/10).

| Power lost during… | Next boot | Recovery |
|---|---|---|
| staging transfer | no control block; stage-1 intact | boots stage-1 → flash mode → host retries |
| control-block write, before the magic | not a pending update | boots stage-1 → host retries |
| control-block write, after the magic (descriptor garbage) | **rejected** by stage-0's descriptor CRC | boots stage-1; marker left set, stage-1 rewrites it next time |
| stage-0 erase/copy | marker still set, staging untouched | stage-0 redoes the whole copy — idempotent |
| marker clear | copy already complete, marker still set | stage-0 redoes it (harmless), clears, boots new stage-1 |
| the application, any time | valid-CRC app crashes/hangs | watchdog → warm reset → stage-1 counts → after 3, parks with error 7 (§3) |

**What cannot be recovered without SWD:** a stage-1 that *installs* but is itself broken
(e.g. its I2C does not work). There is no flash for a second copy on a 16 KB part, so there
is no rollback. The header check removes the "wrong file" version of this; the rest is
process — §7.

**When a module needs SWD** (it went silent after an update, layout mismatch, broken stage-1): the
hands-on restore runbook is in the bootloader repo, [module-I2C-bootloader README, "Runbook: a module
went silent after an update"](https://github.com/buildwithnoknok/module-I2C-bootloader#4-runbook-a-module-went-silent-after-an-update-swd-restore)
(full image per module, power mode per module, UNIID gate, read-back compare, reading failures).

## 6. The Conductor's rescue path

A module parked in its bootloader does not enumerate, so nothing else in the Conductor would
ever see it. `rescue_parked_module(get_image)` runs **first, before `enumerate()`**:

1. Probe `0x7E`. Nothing there → normal start-up.
2. Something there → `GET_VERSION`. No stage-1 reply (no answer, or the legacy bootloader's
   status padded with zeros, `0,0,0,0,0` — anything not starting with protocol `0x01` and a
   major ≥ 1) → legacy monolithic bootloader; it cannot be identified over the bus. Log it; a human flashes it over SWD.
3. `GET_UID` → look the UID up in the Conductor's saved state (the brain's runtime Store,
   key `state`; a legacy `noknok_state.json` is only read as a fallback when the Store is
   empty) → the type it enumerated as last time.
4. `get_image(entry)` for that type (the entry also carries the bootloader's layout from
   step 2) → `flash()` (already in the bootloader) → `BOOT`. The brain only supplies a
   cached image whose layout equals the module's.

Two things this depends on:

- **The Conductor must not forget modules that don't answer.** `_save_state()` merges into
  the saved state rather than replacing it (a bug found and fixed on 11 Sep 2026: one
  enumeration with a module parked wiped its entry, and the rescue reported "unknown UID"
  for the very module it exists to rescue).
- **Rescue before any new update.** With a module already at `0x7E`, starting another update
  would put two modules there and neither could be reached. Doing rescue first is what
  keeps the "one module in the bootloader at a time" rule true in practice.

**When the rescue runs (brain `code.py` 0.20 and later):** on **every** boot that starts a
product. Offline boots, connected boots whose daily update check is not due, and connected
boots that cannot run the update (the product manifest has no `module_firmware`, the HTTPS
session cannot be set up, or nothing resolves, for example the registry is unreachable) all
rescue from the on-device image cache. A connected boot that runs the full update rescues
after refreshing that cache. If the rescue cannot help (no cached image for the module's
type, an image whose layout does not match the module's bootloader, or a module the brain
does not remember), the brain says so loudly: a log line, a `[RESCUE]` entry in the event
history the app reads, and the buzzer/LED alert. Every later boot tries again. One probe of
`0x7E` per boot, so at most one parked module is rescued per boot. USB modules (since
brain code.py 0.27): every boot that rescues also flashes any noknok USB module it finds
waiting in its USB bootloader (PID `0x4E42`) with the cached app for its type (remembered
per USB serial, which the bootloader reports unchanged), at most twice per module, then
hard-resets the brain so the app is seen again (the Pico's USB host does not see a
re-enumeration within one session).

## 7. Releasing a stage-1 (the process that stands in for rollback)

Because a broken stage-1 cannot be rolled back over the bus, every stage-1 release goes
through this, no exceptions:

1. **Build with a version bump** (`S1_VERSION_*` in `noknok_stage1.c`, or
   `make build EXTRA_CFLAGS=-DS1_VERSION_PATCH=n` for test payloads). The image header
   carries the version; `GET_VERSION` reports it.
2. **Run the regression:** `sh firmware/stage0/test/regress_all.sh` on the bench Pi (module-
   I2C-bootloader repo). One command, ~4 min, must end in `ALL PASS`. It builds stage-0 and
   stage-1 from source and runs the ten stage-0 SWD images (`test_chain` with the new
   stage-1), the real self-update over I2C cross-checked over SWD, the Conductor's
   `stage1_update()` with app restore, the wrong-file refusal, the hanging-app park, the silent-app park
   (stage-1 v1.2.0 arms the IWDG before the jump) and the parked-module rescue. What each step proves and what a FAIL means: `TESTS.md` next to it.
3. **Publish it: update the chip's index in the same commit as the binary**
   (`firmware/index.json` for CH32V003, `firmware/index_x035.json` for CH32X035) — `version`,
   `layout`, `size`, `crc32` (all required; generate from the binary, never type). That file
   is what every brain in the field reads (registry `bootloader.stage1.<chip>`, see
   [firmware-index.md](firmware-index.md); the brain matches by layout). Pushing it **is** the rollout: on each brain's next
   due check (≤ once/24 h) the stage-1 pass takes every I²C module below that version to it,
   restoring the module's current app in the same transaction — same layout only. The
   bootloader's `0xB1` reply carries the **flash layout id as a 5th byte** since v1.2.0
   (`[proto, major, minor, patch, layout]`; `0` = pre-1.2.0, did not say); the brain
   compares it to the index rather than inferring anything from the version (the 12 Sep 2026
   incident: a layout-2 app pushed onto a layout-1 module). A brain reads each module's
   stage-1 version once and remembers it in its saved state in the Store (`"bl"`).
   **There is no canary channel** — the index reaches every brain at once. The staging is
   steps 1–2: nothing goes into `index.json` that has not passed the regression and a
   bench install through `bench_stage1_rollout.py`.
4. **Record** the version, sizes, and regression result in the bootloader repo's spec and on
   DEV-31 before anything ships.

Stage-1 v1.2.0 is 2984 B in its 4 KB (layout 2 since 11 Sep 2026 — grown from 3 KB exactly this
way when the hardening round left 164 B and DEV-22 still had to land). If it ever has to grow
again, the same procedure applies: move the application base (stage-0 reads it as data), bump
the header layout id, relink every app — a combined stage-1 + all-apps release, and a
decision, not a build flag.

## 8. World migration (v1 → v2 protocol / identity)

When the post-crowdfunding refactor lands, this is how a fleet moves:

1. **App** updates via the Play Store — it now knows both worlds.
2. **Conductor + `product.py`** update via the manifest `files[]` — the Conductor must keep
   speaking v1 to modules that have not moved yet.
3. **Per module, one at a time**, driven by the Conductor:
   - `bootloader_version()` — is this even a stage-0/stage-1 module? (Silence on `0xB1` at
     `0x7E` = legacy world; it needs a one-time SWD reflash, not an OTA.)
   - if a new stage-1 is part of the migration: `stage1_update()` with the new stage-1
     *and* the new application in one call;
   - otherwise just `update_module()` with the new application.
4. **Version negotiation keeps a half-migrated set working.** Every app already reports
   `PROTOCOL_VERSION` via `0xB1`; the Conductor talks v1 to modules reporting 1 and v2 to
   those reporting 2 until the set is complete. No new "world" byte was needed.
5. **Escape hatches:** the app-level boot-attempt counter (§3) for anything that crashes;
   the button-hold factory-reset on modules that have a button (DEV-22); SWD in-house.

**What the maker sees:** "Your modules can be upgraded" in the app → a guided flow → each
module blinks through its update in turn → done. Any I²C module that fails is parked, not
bricked, and a later start-up rescues it (see §6 for which boots run the rescue).

## 9. Bench validation summary (11 Sep 2026)

| What | Result |
|---|---|
| CH32V003 64-byte erase granularity | 2432 erases, isolation exact, CPU keeps running from the sector being erased |
| Stage-0 SWD suite (jump / update / all four power-loss windows / corrupt descriptor / corrupt staging / real-stage-1 chain) | 10/10 |
| Stage-1 self-update over I2C | v1.0.0 → v1.0.1 in 284 ms, SWD cross-check identical |
| Through the Conductor with app restore | v1.0.1 → v1.0.2, 9.4 s, module re-enumerated |
| Unhealthy app (valid CRC, hangs) | booted exactly 3 times, then parked with error 7 |
| Rescue of a parked module by UID | identified, re-flashed, back at its address |
| Wrong file as a stage-1 (valid CRC, no header) | refused, error 8, nothing armed |
| Full regression `regress_all.sh` (all of the above, one command, stage-1 2908 B, layout 1) | 6/6 PASS, 11 Sep 2026 evening |
| Layout 2 (stage-1 4 KB, apps at `0x1400`) | full image boots, LED Button 2.4.0 enumerates, `bootloader_version()` 1.1.1, boots back (smoke test; full regression pending) |
| Stage-1 v1.2.0 (IWDG armed before the jump, `0xB1` 5 bytes) | built 12 Sep 2026, 2984 B. **Released:** published in `module-I2C-bootloader/firmware/index.json` (released 2026-09-12), so every brain's daily check rolls it out to its I²C modules. It is the stage-1 of the v1.0.0 system baseline (2 Oct 2026). |

## Related documentation

- [Firmware Updates (I2C Bootloader)](firmware-update.md) — the application update flow
- [Firmware Updates (USB Bootloader)](firmware-update-usb.md)
- [Software Guidelines](readme.md) — standard commands, firmware conventions
- `module-I2C-bootloader/docs/stage0-design.md` — the full design spec
