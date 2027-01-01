# Software Guidelines

The firmware guidelines define how code is written for both sides of the noknok ecosystem:

- The **Conductor** (central MCU — Raspberry Pi Pico)  
- The **Musicians** (module MCUs — typically CH32V003 or CH32V203)

These rules ensure consistent behavior, predictable communication, and long‑term maintainability across all modules.

---

## 1. Primary Languages

### Python — Conductor (Raspberry Pi Pico)

The Conductor runs the main application logic, orchestration routines, and module coordination.

- **CircuitPython** is the standard language for all Conductor‑side code.
- Recommended IDE: **Thonny**
- **Bus pins are configuration, not a fixed standard** (decided 17 Oct 2026; replaces the old
  "GP8/GP9 + GP10/GP11, carriers must follow" rule). Every brain names its pins in
  **`settings.toml`** (`NOKNOK_I2C_SDA` / `_SCL` for bus A, `NOKNOK_I2C_B_SDA` / `_B_SCL` for the
  optional bus B, `NOKNOK_USB_DP` / `_DM`) — never by editing `noknok.py`, and no code or script
  hard-codes a GPIO: since `noknok.py` 1.15 a missing pin group is off and reported, with a
  last-known-good copy for a lost file. I2C runs at 100 kHz. Reference: brain-Pico README →
  *settings.toml*.
- **Reference carrier = noknok PicoHub (MOD-0011)**, the board most brains sit on:

  | Bus | SDA / D+ | SCL / D− | Ports |
  | --- | --- | --- | --- |
  | I2C bus A | GP10 | GP11 | J3, J4 (+ the board's power manager) |
  | I2C bus B | GP20 | GP21 | J5, J6 |
  | USB host (PIO-USB) | GP0 | GP1 | J2 |

  The brain-Pico repo's `settings.toml` carries exactly these values. Both buses are enumerated
  into one registry with one address space; see [enumeration.md](enumeration.md) → *Two I²C buses*.
- The brain never writes its filesystem while a product runs (DEV-18 — bench-proven: a power cut during any FAT write can wipe the directory); products
  keep state in RAM or in the brain's runtime Store (`noknok.store()`, backed by CircuitPython `nvm`). See *authoring-products.md* → Gotchas.
- The Conductor uses the `noknok.py` library which provides:
  - `Conductor` class — handles enumeration and module discovery
  - Per-module driver classes (e.g. `NoknokBuzzer`) — high-level API
- **Put the library on the Pico precompiled, as `noknok.mpy`** (and `noknok_rpc.mpy`,
  `noknok_usb.mpy`, `module_flasher.mpy`), not as `.py` source. The Pico compiles every
  imported `.py` in RAM; `noknok.py` is ~190 KB of source and next to the brain's network
  code that runs out of contiguous memory (`MemoryError` at `import noknok`, Oct 2026).
  Build with `mpy-cross` **of the same CircuitPython version as the Pico** (brain-Pico
  `tools/build_mpy.ps1`; official builds on Adafruit's S3 under `bin/mpy-cross/`). Never keep
  `noknok.py` and `noknok.mpy` side by side on the Pico — the `.py` wins.

### C — Module MCUs (CH32V003 / CH32V203)

Each module contains its own MCU and runs firmware written in **C** using the **ch32v003fun** framework.

- Modules expose a virtual I2C slave device with:
  - A 64‑bit unique hardware ID
  - A module type code
  - A runtime‑assigned I2C address (no hardcoded addresses)
  - A standard command interface for control and status

---

## 2. Toolchains

### Conductor (CircuitPython)

| Tool | Purpose |
|------|---------|
| CircuitPython | Runtime on Raspberry Pi Pico |
| Thonny IDE | Development and file management |
| `noknok.py` | noknok module library (source; on the Pico as `noknok.mpy`) |
| `mpy-cross` | Precompiles the library to `.mpy` — version must match the Pico's CircuitPython |
| [Display Planner](display-planner/) | Browser tool: regions + icons for the noknok Display, exports `noknok.py` code — <https://buildwithnoknok.github.io/display-planner/> |

### Module MCUs (C)

| Tool | Purpose |
|------|---------|
| ch32v003fun | Build framework for CH32V003 / CH32V203 |
| RISC‑V GCC | Compiler (`riscv64-unknown-elf-gcc`) |
| minichlink | Flashing tool |
| WCH Link‑E | Programming adapter (SWDIO) |
| Raspberry Pi 4 | Build and flash host |

Build commands (from the module's `firmware/src/` directory on the RPi4):

```bash
make          # compile only
make flash    # compile and flash via WCH Link-E
```

---

## 3. Module Discovery & Enumeration

All I²C modules use the noknok dynamic enumeration protocol. There are no hardcoded addresses. Every module boots with I²C off, waits a UID-derived backoff delay (300–2799 ms), then joins the bus at staging address `0x7F`. The Conductor reads a 10-byte UID + type + CRC8 response, assigns a unique runtime address, and the module switches to it.

**→ Full specification: [software/enumeration.md](enumeration.md)**

This covers: backoff formula, state machine (4 states), byte protocol, CRC8, state persistence, the role system, and FAQ.

---

## 4. I²C Module Type Codes

Every I²C module reports its type in the enumeration response (byte 8). The Conductor uses this to instantiate the correct Python driver class.

> USB‑based modules do not use this enumeration protocol (they attach as USB devices and are identified by a chip‑UID serial). They share the same `0xB0`/`0xB1` standard commands and OTA model — see [Firmware Updates (USB Bootloader)](firmware-update-usb.md).

| Code | Module name | Python class |
|------|-------------|--------------|
| `0x01` | noknokbuzzer | `NoknokBuzzer` |
| `0x02` | noknokknob | `NoknokKnob` |
| `0x03` | noknokledbutton | `NoknokLedButton` |

This table lists the first three codes only. The complete, current list (USB LEDs, Display, LEDs 16x, PicoHub power manager and later) is in [Enumeration Protocol → Module type codes](enumeration.md#module-type-codes).

---

## 5. Standard System Commands

Beyond each module's own function-specific commands, every noknok I²C module **must** implement a small set of standard commands that behave identically across the whole ecosystem. These let the Conductor manage *any* module — query it or update it — without knowing what kind of module it is.

### Reserved command range `0xB0–0xBF`

Command bytes **`0xB0` through `0xBF` are reserved ecosystem-wide** for standard system commands. A module must **never** reuse a byte in this range for its own function-specific commands. Each module continues to use lower command bytes (e.g. `0x00`–`0x7F`) for its own features (play note, set colour, reset position, …).

| Command | Byte | Direction | Description |
|---------|------|-----------|-------------|
| `ENTER_BOOTLOADER` | `0xB0` | write | Warm-reset into the shared I²C bootloader for an over-the-wire firmware update. See the [bootloader repo](https://github.com/buildwithnoknok/module-I2C-bootloader). |
| `GET_VERSION` | `0xB1` | write, then read 4 bytes (5 from the bootloader) | Report protocol + firmware version (see below). **Also answered by the bootloader at `0x7E`** (stage-1 version; **5 bytes since stage-1 v1.2.0** — the 5th is the flash layout id, `0` if the stage-1 predates it) — the legacy monolithic bootloader does not implement `0xB1`: it answers its 2-byte status padded with zeros (`0,0,0,0,0`), so only a reply that starts with protocol `0x01` and a major ≥ 1 is a stage-1 (DEV-155). |
| `GET_DIAGNOSTIC` | `0xB2` | write, then read | USB bootloader only — DEV-12 boot-decision diagnostic. |
| `GET_UID` | `0xB3` | write, then read 8 bytes | **Bootloader only** (`0x7E`): the chip UID, same bytes and order as the enumeration reply, so a module parked in its bootloader can be matched to the type it enumerated as. See [bootloader-update.md](bootloader-update.md). |
| `GET_ID` | `0xB4` | write, then read 10 bytes | ADR-005: the same 10 bytes as the enumeration reply (`[UID×8][TYPE][CRC8]`, CRC-8 poly `0x07`), answerable at any time in the assigned state, latched in the I²C ISR at STOP like `0xB1`. **Apps** (DEV-21): Buzzer 3.6.0, Knob 2.4.0, LED Button 2.5.0, Display 0.8.0, PicoHub 0.4.0 and later. **Stage-1 bootloader at `0x7E`:** V003 stage-1 1.3.0 (DEV-22; not released: served 4-8 Dec 2026, then rolled back, the served version is 1.2.0) answers it - TYPE is the type of the last installed app, kept in word 3 of the metadata page and preserved across ERASE (`0` = unknown). V003 stage-1 1.2.0 and the served X035 stage-1 1.0.0 do **not** answer `0xB4`; such a parked module is identified by `0xB3` GET_UID plus the brain's saved state. The X035 stage-1 1.1.0 is withdrawn for now (DEV-317). The V003 apps carry it in a 20-byte header `{"NKA1","V003",2,version,type}` at app base + `0x100`; the PicoHub app reports its fixed type `0x07`. `0xB1` and `PROTOCOL_VERSION` stay unchanged. |
| `GET_PROTECTION` | `0xB5` | write, then read 3 bytes | Is the module's flash read-protected? Answer `[0xB5, state, state ^ 0xFF]`: `0x01` = not protected, `0x02` = protected. Anything else, or no answer, means **unknown**. Asked before a bootloader (stage-1) update, see [below](#get_protection-0xb5). **Apps:** Buzzer 3.7.0, Knob 2.5.0, LED Button 2.6.0, Display 0.9.0 and later. The bootloader at `0x7E`, the PicoHub and the USB modules do not answer it. |
| *reserved* | `0xB6`–`0xBF` | — | Reserved for future standard commands. Do not use. |

### `GET_VERSION` (`0xB1`) — mandatory for all modules

Lets the Conductor read a module's **installed** firmware version so it can compare it against the **current published** version — the `version` field of that module's [`firmware/index.json`](firmware-index.md) — and decide whether an update is needed. This is the prerequisite for the module-firmware update flow: the brain reads the installed version, compares it with the published one and flashes over the I²C bootloader when it is older.

> The product manifest does **not** name a version to install. It declares only a *floor* (`module_firmware[type].min`); what actually gets installed is whatever the module repo currently publishes. See [Module Firmware Index](firmware-index.md).

**Wire sequence** (at the module's runtime address, after enumeration):

1. Conductor **writes** one byte: `0xB1`.
2. Conductor **reads 4 bytes**:

| Byte | Field | Meaning |
|------|-------|---------|
| 0 | `PROTOCOL_VERSION` | The noknok protocol/API version this module speaks (`0x01` today). Tells the Conductor *which command set and wire formats* the module honours. Independent of the firmware version — bumped only when the shared protocol itself changes. |
| 1 | `FW_MAJOR` | Firmware major version |
| 2 | `FW_MINOR` | Firmware minor version |
| 3 | `FW_PATCH` | Firmware patch version |

After the read, the module returns to its normal read behaviour (its status/data bytes). The version is readable **at any time** during normal operation, not only at boot.

**Why a dedicated command and not part of enumeration:** the 10-byte enumeration response (`[UID×8][TYPE][CRC8]`) is a fixed, stable wire format. Version reporting is kept separate so the enumeration format never has to change and the version can be re-read whenever needed.

**Semantic versioning:** firmware versions follow [semver](https://semver.org) — `MAJOR.MINOR.PATCH`. The version reported here **must equal** the `version` in that module's `firmware/index.json`; that equality is what lets the Conductor decide whether an update is needed without downloading the binary first. When the reported version differs from the published one, the Conductor triggers the I²C-bootloader OTA flash. The source-file header and the places a version must be kept in sync are specified in [Firmware File Header & Versioning Standard](firmware-header.md).

**Firmware implementation notes (CH32V003):** the command is recognised in the `DEV_ASSIGNED` state. Receiving `0xB1` sets a one-shot `version_pending` latch **inside the I²C ISR at the STOP condition** — the same place the `0x1D` assign command is handled — so the very next read returns the version bytes race-free (no dependency on the main loop running first). `PROTOCOL_VERSION` and `FW_VERSION_{MAJOR,MINOR,PATCH}` are `#define`d at the top of each module's firmware and kept equal to the `version` in its `firmware/index.json`.

### `GET_PROTECTION` (`0xB5`)

A CH32V003 with read protection on refuses writes to its first 4 KB of flash. That is where the bootloader lives, so a **bootloader (stage-1) update bricks a protected module**; only a WCH-LinkE brings it back. Application updates work on a protected chip.

1. The brain **writes** one byte: `0xB5`.
2. The brain **reads 3 bytes**: `[0xB5, state, state ^ 0xFF]`.

| Reply | Meaning | Bootloader update | Application update |
|---|---|---|---|
| `B5 01 FE` | not read-protected | yes | yes |
| `B5 02 FD` | read-protected | **no**, alert E11 | yes |
| anything else, or none | unknown (older firmware, PicoHub, USB module) | **no** | yes |

The echo and the inverted byte are there because older firmware answers an unknown command with its normal status bytes. The brain asks right before the update and never remembers the answer.

**Firmware implementation notes (CH32V003):** latch `0xB5` in the I²C ISR at STOP, like `0xB1`. Answer `0x01` only if **both** are true: `FLASH->OBR` bit `RDPRT` is 0 (the state now) and the option byte `OB->RDPR` reads `0x5AA5` (the state after the next reset). Entering the bootloader is a reset, so a protection that is set but not active yet would brick the module too. Do not add `0xB5` to a chip family where this was not checked on a real protected chip: no answer is the safe answer.

---

## 6. Firmware Conventions

- **Non-blocking**: Module firmware must never block on `Delay_Ms()` during normal operation. Use hardware timers (TIM2 as 1 ms tick) for all timing.
- **Fire and forget**: The Conductor sends a command and returns immediately. The module handles all timing internally.
- **Interrupt on new command**: Any new command immediately overrides what is currently playing/running.
- **Startup confirmation**: Every module plays or signals a startup sequence on boot (e.g. a chime or LED flash) to confirm it is alive. This runs during the backoff period before I2C is enabled.
- **CRC on UID response**: The 10‑byte enumeration response must always include a valid CRC8 byte.
- **Watchdog + health handshake (DEV-31, mandatory)**: Start the independent watchdog right after `SystemInit()` (~2 s) and kick it every main-loop iteration; write `0` to `0x200007F8` the moment an I2C address is assigned. Stage-1 ≥ 1.2.0 arms the IWDG itself before jumping, so the app inherits a running watchdog and must kick within ~2 s. Stage-1 counts watchdog resets and parks an app that crashes three times in a row, so the module waits for help instead of dying. Full contract in [bootloader-update.md §3](bootloader-update.md).
- **Reserved RAM**: the top 16 B (`0x200007F0`–`0x200007FF`) belong to the bootloader chain — handoff cell, stage-0 attempt counter, app boot-attempt counter. Every linker script excludes them from the stack.

---

## 7. State Persistence

After enumeration, the Conductor saves module assignments in the brain's **runtime Store**
(CircuitPython `nvm`; an I2C FRAM at `0x50` is supported but not fitted on any noknok board)
— never as a file on the
CIRCUITPY filesystem. On the next run it pings each saved address first; modules that respond
are restored instantly. A module seen before gets the **same address** again after a power
cycle, so the saved state only changes when hardware changes.

```
First run:   enumerate() → finds modules on 0x7F → saves state to the Store (once)
Second run:  enumerate() → pings saved addresses → all respond → restored, no write
Power cycle: enumerate() → modules back at 0x7F → each re-assigned its old address → no write
```

> **Why no file:** on CircuitPython + RP2 flash a power cut during *any* filesystem write can
> destroy the filesystem (bench-proven, DEV-18). The brain therefore never writes files while
> a product runs. Details: [enumeration.md](enumeration.md) → State persistence, and the
> brain-Pico README → *Filesystem policy*.

---

## 8. Summary

| Topic | Standard |
|-------|---------|
| Conductor language | CircuitPython |
| Module language | C (ch32v003fun) |
| I2C standard | 3.3 V, 100 kHz, JST SH 4‑pin |
| Address assignment | Dynamic — FNV‑1a backoff enumeration |
| Staging address | `0x7F` |
| Runtime address pool | `0x08–0x77` |
| UID size | 64‑bit (8 bytes) |
| Enumeration response | 10 bytes (UID + type + CRC8) |
| Standard system commands | `0xB0`–`0xBF` reserved ecosystem-wide |
| Version reporting | `GET_VERSION` (`0xB1`) → 4 bytes `[protocol, major, minor, patch]` from apps; the bootloader at `0x7E` appends a 5th byte, the flash layout id (stage-1 ≥ 1.2.0) |
| Read protection | `GET_PROTECTION` (`0xB5`) → 3 bytes `[0xB5, state, state ^ 0xFF]`, from the CH32V003 apps; only "not protected" allows a bootloader update |
| Identity at any time | `GET_ID` (`0xB4`) → the 10-byte enumeration reply `[UID×8][TYPE][CRC8]`, from the apps (released). From the stage-1 bootloader at `0x7E` only with V003 stage-1 1.3.0 (not released); stage-1 1.2.0 / X035 1.0.0 do not answer it (ADR-005) |
| Bootloader | frozen 1 KB stage-0 + field-updatable 4 KB stage-1 (layout 2); apps linked at `0x1400` |
| App health | IWDG ~2 s + clear `0x200007F8` on address assignment — mandatory, and enforced: stage-1 ≥ 1.2.0 arms the IWDG before the jump, first kick due within ~2 s |
| Max modules per bus | ~20 (total boot time ≈ 3–4 s) |
| Hardcoded addresses | **Never** |

---

## 9. Related Documentation

- [Build your own product on your brain](own-product.md) — step by step: pair your computer, install your own script, go back
- [Authoring a noknok Product](authoring-products.md) — how to build a new product (manifest + product.py)
- [Maker agent guide](agent-guide/README.md) — one file a maker's AI agent loads to build a product (`llms.txt`, generated `llms-full.txt` and module API reference, DEV-174)
- [Third-party board registry](thirdparty-boards.json) — the supported Qwiic / Stemma QT boards (DEV-251); how to use them: [Authoring, third-party boards](authoring-products.md#third-party-boards-qwiic--stemma-qt)
- [Product Manifest — structure reference](product-manifest.md) — every field, what it means, full annotated example
- [Product Manifest schema](product-manifest.schema.json) — machine-checkable manifest spec
- [Firmware File Header & Versioning Standard](firmware-header.md) — the version block and source header every module firmware carries
- [noknok ID Scheme (draft)](noknok-ids.md) — `MOD-xxxx` / `SET-xxxx`
- [Module Firmware Index](firmware-index.md) — how the brain decides which firmware to install (`firmware/index.json` + `modules.json`)
- [Release Record](release-record.md) — one noknok release: every part with version, size and hash (`release.json`)
- [Enumeration Protocol — full spec](enumeration.md)
- [Firmware Updates (I2C Bootloader)](firmware-update.md)
- [Bootloader Updates & World Migration](bootloader-update.md) — updating the bootloader itself; the DEV-31 runbook
- [Firmware Updates (USB Bootloader)](firmware-update-usb.md)
- [Role Assignment](roles.md)
- [Light Signals](led-signals.md) — what each LED pattern means, on the brain and on modules
- [Electrical Guidelines](../electrical/readme.md)
- [Mechanical Guidelines](../mechanical/readme.md)

---

## 10. Safety & Responsibility Disclaimer

The overall guidelines described in this repository are intended to support reproducible, modular, and maker‑friendly designs within the noknok ecosystem. They do **not** replace professional engineering judgment.

By using these guidelines, you acknowledge that:

- You are responsible for ensuring **electrical safety**, **mechanical safety**, and **structural integrity** of your designs.
- You must verify that your modules, housings, and assemblies comply with relevant **local regulations**, **material limitations**, and **use‑case requirements**.
- noknok and its contributors are not liable for damages resulting from improper design, manufacturing, or use of modules or housings.

These guidelines are provided **as‑is** to support creativity and reproducibility in the community.