# Module Discovery & Enumeration

How the Conductor finds every module on the I²C bus and gives each one a unique address.

---

## The Problem — Multiple identical modules on the same bus

Without enumeration, every noknok Buzzer would have the same hardcoded I²C address (e.g. `0x45`). Plug in three buzzers and all three respond at once — the wires fight each other and the Pico reads garbage. No module is individually addressable.

**The solution:** every module boots with I²C off. Modules join the bus one at a time using a UID-derived backoff timer. The Conductor assigns each one a unique runtime address before the next module appears.

---

## How it works — The backoff timeline

At power-on, every module independently calculates a unique wait time from its hardware UID. They stagger their arrival on the bus naturally:

```
Time →    0ms        500ms      1000ms     1500ms     2000ms     2500ms
          │          │          │          │          │          │
Module A  ░░░░░▓▓──────────────────────────────────────────────────────
          (320ms)  ↑ assigned → 0x08
                   
Module B  ░░░░░░░░░░░░░░░▓▓───────────────────────────────────────────
          (870ms)         ↑ assigned → 0x09

Module C  ░░░░░░░░░░░░░░░░░░░░░░░░░░░▓▓──────────────────────────────
          (1540ms)                    ↑ assigned → 0x0A

Module D  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░▓▓──────────────────────
          (2100ms)                             ↑ assigned → 0x0B

Conductor ···· polling 0x7F every 20 ms throughout ····················

░ = waiting (I²C off)   ▓ = active on 0x7F   ─ = assigned, normal operation
```

For 4 modules, total discovery time ≈ 3 s. Scales reliably to ~20 modules.

---

## Backoff formula — FNV-1a hash of hardware UID

```c
static uint32_t fnv_hash(uint32_t h)
{
    volatile uint8_t *uid = (volatile uint8_t*)0x1FFFF7E8;  // CH32V003 UID
    for (uint8_t i = 0; i < 8; i++) {
        h ^= uid[i];
        h *= 16777619UL;
    }
    return h;
}

// Initial backoff: pass the FNV-1a offset basis as starting value
backoff_ms = (fnv_hash(2166136261UL) % 2500) + 300;  // range: 300–2799 ms
```

> **Critical:** always pass `2166136261UL` (the FNV‑1a offset basis) directly — do **not** XOR it with any seed first. XORing collapses same-batch chips (near-identical UIDs) to near-identical backoff times, causing collisions.

The hash spreads even chips from the same manufacturing batch (which have sequential UIDs) reliably across the full 300–2799 ms range.

**Re-backoff on collision:** if a module sits at `0x7F` for more than 200 ms without being assigned, it assumes a collision and re-backs off using the current millisecond timestamp as seed, with a shorter range (50–549 ms). This resolves any edge-case collision automatically without any intervention.

---

## Module state machine

Every I²C module implements exactly these four states:

```
┌──────────────────┐                      ┌──────────────────┐
│  BOOT_WAITING    │                      │   ENUM_READY     │
│                  │  backoff expires     │                  │
│  I²C off         │ ──────────────────► │  I²C at 0x7F     │
│  Backoff timer   │                      │  Sends UID on    │
│  counting down   │ ◄────────────────── │  read; accepts   │
│  Invisible to    │  200 ms timeout,     │  address on      │
│  the bus         │  re-backoff          │  write           │
└──────────────────┘                      └────────┬─────────┘
                                                   │
                                    address written by Conductor
                                                   │
                                          ┌────────▼─────────┐
                                          │   ASSIGNING      │
                                          │                  │
                                          │  New address     │
                                          │  received in ISR │
                                          │  Switch pending  │
                                          │  in main loop    │
                                          └────────┬─────────┘
                                                   │
                                          ┌────────▼─────────┐
                                          │   ASSIGNED       │
                                          │                  │
                                          │  I²C at runtime  │
                                          │  address         │
                                          │  Normal module   │
                                          │  operation       │
                                          └──────────────────┘
```

> **Why ASSIGNING is a separate state:** The address switch must not happen inside the I²C ISR (which is still mid-transaction). The ISR sets `new_addr` and flags `DEV_ASSIGNING`. The main loop performs the actual peripheral reconfiguration on the next cycle, safely outside interrupt context.

---

## Byte-level protocol

### Step 1 — Conductor reads 10 bytes from `0x7F`

| Bytes | Content |
|-------|---------|
| 0–7 | 64‑bit hardware UID, little‑endian (from `0x1FFFF7E8` on CH32V003) |
| 8 | Module type code (see [Module Type Codes](#module-type-codes)) |
| 9 | CRC8 of bytes 0–8 (polynomial `0x07`, init `0x00`) |

The Conductor verifies the CRC. A mismatch means two modules activated simultaneously — it waits 50 ms and retries.

### Step 2 — Conductor assigns a runtime address

Conductor writes 2 bytes to `0x7F`:

| Byte | Value |
|------|-------|
| 0 | `0x1D` — ASSIGN register |
| 1 | New address: the module's previous address if it has one, else the lowest free address counting up from `0x08` (`0x50–0x57` are skipped). The Conductor sets no upper bound; at the module counts a bus supports (see FAQ) it never gets near the 7-bit limit `0x77`. |

The module switches to the new address and enters `ASSIGNED` state.

### Step 3 — Repeat

Conductor polls `0x7F` every 20 ms. Stops after **3000 ms** of no response.

> **Why 3000 ms?** The maximum backoff is 2799 ms. Waiting 3000 ms ensures even the slowest module is never missed — including when a saved state is restored and new modules are added simultaneously.

---

## Module type codes

| Code | Module name | Python class | Status |
|------|-------------|--------------|--------|
| `0x01` | noknokbuzzer | `NoknokBuzzer` | ✅ complete |
| `0x02` | noknokknob | `NoknokKnob` | ✅ complete |
| `0x03` | noknokledbutton | `NoknokLedButton` | ✅ complete |
| `0x04` | noknok LEDs (USB, 8× RGB) | `NoknokLEDs` | ✅ complete — USB modules use a different discovery scheme, see [USB Module Discovery & Identity](#usb-module-discovery--identity) |
| `0x05` | noknok Display (I²C) | `NoknokDisplay` | ✅ in use (firmware `MODULE_TYPE 0x05`) |
| `0x06` | noknok LEDs 16x (USB, 16× RGBW) | `NoknokLEDs16` (`c.leds16`) | ✅ driver in noknok_usb.py 1.1 / noknok.py 1.10 (DEV-46). Firmware v2.2.0+ answers `0xF0` with `4E 4E 06`. Its own board type (decided 29 Sep 2026), not a variant of `0x04`. Manifest type string `usb_leds_16x`. |
| `0x07` | picohub — noknok PicoHub power manager (I²C, on bus A of the carrier) | `NoknokPicoHub` (`c.picohub`) | ✅ firmware enumerates as `0x07`; brain driver in `noknok.py`. Telemetry and steering commands (charger contract, rails, minimum input voltage, Pico reset); the command map is in the PicoHub repo `firmware/readme.md`. |

The same code space is shared by I²C and USB modules — **never reuse a code**. For USB
modules the code is the third byte of the `0xF0` identity reply (see below).

---

## CRC8 implementation

Both firmware (C) and Conductor (Python) use the same CRC8:

**C (firmware):**
```c
static uint8_t crc8(const uint8_t *data, uint8_t len)
{
    uint8_t crc = 0x00;
    for (uint8_t i = 0; i < len; i++) {
        crc ^= data[i];
        for (uint8_t j = 0; j < 8; j++)
            crc = (crc & 0x80) ? (crc << 1) ^ 0x07 : (crc << 1);
    }
    return crc;
}
```

**Python (Conductor):**
```python
def _crc8(data):
    crc = 0x00
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = ((crc << 1) ^ 0x07) & 0xFF if crc & 0x80 else (crc << 1) & 0xFF
    return crc
```

---

## State persistence — fast restore on reboot

After enumeration, the Conductor saves module assignments (UID → address, type, bootloader
version) in the brain's **runtime Store** — CircuitPython's `nvm` (an optional I2C FRAM at
`0x50` is supported but no noknok board fits one) — **never as a file on the CIRCUITPY filesystem**
(DEV-18: a power cut during any FAT write can destroy the filesystem; see
[authoring-products.md](authoring-products.md) → Gotchas). On the next boot it pings each
saved address first; modules that respond are restored immediately (no `0x7F` handshake needed).
The Conductor then **still polls `0x7F` until 3000 ms of silence**, every time, so a newly
plugged module with a long backoff is never missed. Every `enumerate()` therefore takes at
least ~3 s, also after a soft reboot; this is deliberate.

**Addresses are stable.** A module the Conductor has seen before is assigned the **same
address again** when it re-enumerates from `0x7F` after a power cycle, and addresses of known
but absent modules stay reserved. The saved state therefore only changes when hardware is
added or removed — which is what keeps the Store write-free on a normal boot. Addresses
`0x50–0x57` are never assigned (reserved for brain memory — see
[electrical/readme.md](../electrical/readme.md) §4).

```
First boot:   enumerate() → waits up to 3 s → finds all modules → saves state (once)
Soft reboot:  enumerate() → pings saved addresses instantly → all respond → still polls
              0x7F for 3 s (nothing new) → done, no write
Power cycle:  enumerate() → modules back at 0x7F → each gets its previous address → no write
New module:   enumerate() → known ones restored/re-assigned → continues polling 0x7F
              → finds the new module → next free address → saves updated state
```

> A legacy `noknok_state.json` on the filesystem is still read (never written) as a
> fallback when the Store holds no state yet.

**The saved state is a cache; the module proves who it is (ADR-005, DEV-21).** Before a
remembered module is restored, the brain (noknok.py 1.28+) asks it `0xB4` GET_ID at its saved
address and expects the same 10 bytes the module sends at `0x7F` (`[UID x8][TYPE][CRC8]`):

| Answer at the saved address | Result |
|---|---|
| the saved UID and type, valid CRC-8 | restored |
| another noknok module (valid CRC-8, other UID) | not restored; sent to its bootloader and back so it re-enumerates at `0x7F` as itself |
| no valid answer, and the module was saved with firmware that answers `0xB4` | not restored: something else sits there (a Qwiic / Stemma QT board) |
| no valid answer, saved with older firmware | the older check: `0xB1` must start with protocol `0x01` (old and new modules mix) |

Zeros are not an answer (an older app replies zeros, and the CRC-8 of zeros is also 0). The
brain only asks at addresses its saved state lists (and at `0x7E` for a parked module it does
not know), never as a bus scan.

> **What answers `0xB4` today.** The apps (Buzzer 3.6.0, Knob 2.4.0, LED Button 2.5.0, Display 0.8.0,
> PicoHub 0.4.0+) answer it. The released stage-1 bootloaders (V003 1.2.0, X035 1.0.0) do **not**; a parked
> module at `0x7E` is identified by `0xB3` GET_UID and the saved state. The brain asks `0xB4` at `0x7E` only
> from stage-1 versions that are known to answer it (V003 1.3.0, planned, not released). Nothing changes
> for a module that is not parked.

---

## Role system: stable names across reboots

Discovery order can vary between boots, so the role system maps human-readable names
to module UIDs: your code always refers to the same physical module regardless of order.

See **[Role Assignment](roles.md)** for the full process, the role map format
(kept in the Store, with a setup-time copy in `/data/noknok_roles.json`), and the
Conductor API.

---

## Conductor Python implementation

Full implementation lives in [`brain-Pico/software/noknok.py`](https://github.com/buildwithnoknok/brain-Pico/tree/main/software).

```python
from noknok import Conductor

c = Conductor()       # bus pins from settings.toml (NOKNOK_I2C_SDA / _SCL), 100 kHz
c.enumerate()         # discovers all modules, assigns addresses (~3 s)

# Access by type + index (discovery order):
c.buzzer[0].play(440, 500)
c.buzzer[1].tune(c.buzzer[1].NOKIA)
c.knob[0].read()
c.ledbutton[0].set_color(0, 255, 0)

# Access by UID (deterministic, survives reorder):
c.by_uid("e290...").play(440, 200)
```

### Two I²C buses

A brain can have a second I²C bus (`noknok.py` 1.15+). The noknok PicoHub has two: bus A
(ports J3/J4) and bus B (ports J5/J6). Bus B is configured in `settings.toml`
(`NOKNOK_I2C_B_SDA` / `NOKNOK_I2C_B_SCL`); without those keys the brain is single-bus.

- **Each bus runs the protocol on its own.** Modules on bus B queue at their bus's `0x7F` and
  get their address on that bus. The Conductor polls both `0x7F` addresses in turn every 20 ms
  and stops once both have been quiet for 3 s, so a second bus adds no boot time.
- **One address space across both buses.** No runtime address is handed out twice, whichever
  bus a module is on. A module moved from one bus to the other therefore keeps its address.
- **One registry.** `c.buzzer`, `c.knob`, ... list the modules of both buses (bus A first);
  `by_uid()` and roles work across A, B and USB. Each module object has `i2c_bus` (`"A"` / `"B"`)
  and talks to its own bus; `c.i2c` is bus A, `c.i2c_b` bus B.
- **The saved state records the bus** (`"i2c_bus"` per UID; an entry without it is bus A).
  Restore pings each module on its recorded bus; one that moved is found by the next `0x7F`
  sweep on its new bus.
- **Firmware updates and rescue** follow the module's bus: `firmware_report()` entries carry
  `i2c_bus`, and the parked-module rescue probes `0x7E` on both buses.
- **The two buses must use different I²C peripherals** of the RP2040/RP2350 (PicoHub: GP10/11 =
  I2C1, GP20/21 = I2C0). A bus that cannot start is reported and the other keeps working.

### Mixing I2C and USB modules (unified control)

USB modules are discovered separately (see [USB Module Discovery & Identity](#usb-module-discovery--identity))
but join the **same** Conductor registry, so one product drives both buses uniformly.
Call `enumerate_all()` (or `enumerate()` then `enumerate_usb()`):

```python
c = Conductor()
c.enumerate_all()                 # I2C modules, then USB modules
c.load_roles()

c.knob[0].read()                  # I2C input module
c.leds[0].play_preset(c.leds[0].PRESET_RAINBOW)   # USB output module
c.role["lamp"].set_all(0, 255, 0)                 # by role, either bus
c.by_uid("cdab6f70...").off()                     # by USB serial, same as a UID
```

The Conductor tolerates a missing bus: no I2C pull-ups / no I2C modules → I2C is
skipped; no USB host support / no USB modules → USB is skipped. Each side fails soft.

---

## FAQ

**Are addresses permanent?**
Not on the module: the module stores nothing and comes back at `0x7F` after every power cycle. But they are **stable**: the Conductor remembers UID → address in its Store (nvm) and hands each known module the same address again. After a soft reboot (modules kept power) it fast-restores them from the Store without the `0x7F` handshake. No EEPROM writes on the module, no address conflicts between different products. A legacy `noknok_state.json` is only read as a fallback, never written.

**What if two timers collide?**
The Conductor sees a CRC mismatch and retries after 50 ms. Meanwhile both modules time out after 200 ms and re-back off with a different seed. Resolves automatically within one extra cycle.

**How many modules can be on one bus?**
~20 reliably. Average gap between backoffs ≈ 125 ms. Total boot time ≈ 3–4 s. I²C pull-up loading becomes the practical limit before the backoff algorithm does.

**Does the Conductor need to know module types in advance?**
No. The module type code in byte 8 tells the Conductor which Python driver class to instantiate. New module types can be added without changing the Conductor's core enumeration logic.

---

## USB Module Discovery & Identity

USB modules (e.g. **noknok LEDs**) attach to the Conductor as **USB devices on a host port** — the Pico acts as USB host (PIO-USB on a consecutive GPIO pair set in `settings.toml`; on the noknok PicoHub the host port is GP0/GP1). Connect a USB module **directly** to the host port: operation behind a hub is not validated yet. They do **not** use the I²C backoff/address-assignment scheme above: USB addressing is handled by the host stack. Discovery instead relies on each module carrying a **globally-unique USB serial number** so identical modules can be told apart — the USB counterpart of the I²C UID.

### The identity triple — symmetric with I²C

I²C enumeration yields **UID + type + version**. USB modules expose the same triple from native USB sources:

| Property | I²C source | USB source |
|----------|------------|------------|
| **Type** | `MODULE_TYPE` byte in the `0x7F` response | **`MODULE_TYPE` byte in the `0xF0` identity reply** `[0x4E, 0x4E, type]` — same code table |
| **Instance ID** | 8-byte hardware UID | **iSerialNumber** — the MCU's hardware unique ID |
| **Version** | `GET_VERSION` (`0xB1`) | `GET_VERSION` (`0xB1`) — identical command |

So a USB module's identity is: **VID = noknok, PID = "noknok app" (or bootloader), serial =
unique instance, `0xF0` → module type.** VID/PID are registered with
[pid.codes](https://pid.codes/1209/) under the shared community VID `0x1209`: application PID
`0x4E4E` ("NN"), bootloader PID `0x4E42` ("NB") — both **shared across the entire noknok USB
module family**, not per-product. The PID therefore says only *"a noknok module, running its
app"*; **it does not identify the module type** — ask `0xF0`. (Corrected 29 Sep 2026: an
earlier version of this page said "PID = module type"; that became wrong the moment a second
USB module type existed, the LEDs 16x `0x06` next to the LEDs `0x04`.) See
[module-USB-bootloader](https://github.com/buildwithnoknok/module-USB-bootloader#readme) for the
bootloader identity/re-enumeration details.

### Unique serial number

Every USB module derives its serial from the MCU's hardware unique ID, so it is **stable across power cycles** and **unique per physical unit**:

- **Source:** the 96-bit chip UID (CH32V203: ESIG `UNIID` at `0x1FFFF7E8`, three 32-bit words).
- **Format:** 24-character uppercase hex string, no separators (e.g. `A1B2C3D4E5F6A1B2C3D4E5F6`), written into the USB `iSerialNumber` string descriptor (UTF-16LE) at boot.

The Conductor and the role system treat this serial exactly as they treat an I²C UID — a unique hex-string identity.

### Discovery flow

```
1. Conductor opens the USB host port (PIO-USB) and scans the bus.
2. For each device whose VID = noknok:
     - keep only PID 0x4E4E (app). A module sitting in its bootloader
       (PID 0x4E42) is skipped: it is not part of enumeration.
     - read iSerialNumber    -> instance ID  (which physical module; no serial = ignored)
     - send 0xF0 identity    -> [0x4E, 0x4E, type] -> module type (which driver class;
                                unknown type = skipped, no answer = retried next scan)
     - send GET_VERSION 0xB1 -> firmware version
3. Create the driver for each module and add it to the Conductor registry
   { serial: driver } (the version is an attribute of the driver). Repeat the scan
   every 0.3 s.
```

No address assignment, no backoff, no collision handling — the host enumerates each device automatically and the serial provides the stable identity. Timing: discovery gives up after **6 s** if no module appears, otherwise stops **3 s after the last new module**, with a hard cap of **20 s**. USB modules are not written to the Store state; they are identified afresh on every boot.

> **Power is mandatory.** A USB module behind an *unpowered* hub enumerates its short descriptors but browns out on larger transfers. If a hub is used at all it must be externally powered, but no hub is a supported noknok part yet and a module behind a hub is not validated (DEV-190); connect USB modules directly to the host port.

### State & roles

Roles map **role → serial**, exactly as I²C maps **role → UID**. Because both identities are unique strings, the role map, the Conductor registry, and the product manifest handle I²C and USB modules **uniformly**. See [Role Assignment](roles.md).

> **Output-module role assignment.** Input modules (knob, button) are role-assigned by *interaction* — the customer touches the one to assign. Output-only USB modules (e.g. the LED ring) are assigned by *cue-and-confirm*: the Conductor lights each module in turn and the customer confirms which physical one responded.

---

## Related documentation

- [Software Guidelines](readme.md) — toolchain, languages, firmware conventions
- [Electrical Guidelines](../electrical/readme.md) — I²C connector standard, pull-ups, addressing rules