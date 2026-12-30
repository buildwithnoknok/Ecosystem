# Electrical Guidelines

These guidelines define how noknok modules communicate, receive power, expose interfaces, and integrate into the broader ecosystem. They ensure compatibility, reproducibility, and long-term sustainability across all modules.

---

## 1. Connector Standards

### **Stemma QT / Qwiic (I2C) / JST-SH**
Use for:
- Low-power digital peripherals  
- Sensors, small displays, input devices  
- Modules requiring only I2C + power  

Characteristics:
- 4-pin JST-SH (1.0 mm pitch)  
- Hot-swappable in most cases  
- Supports daisy-chaining
- Follows the standard pinout as defined by **[Sparkfun: Qwiic](https://www.sparkfun.com/qwiic)** or **[Adafruit: Stemma QT](https://learn.adafruit.com/introducing-adafruit-stemma-qt/what-is-stemma-qt)**  

### **USB-C**
Use for:
- High-power modules  
- High-bandwidth communication  
- Modules exposing USB devices (audio, storage, connectivity, etc.)

Characteristics:
- Reversible, robust  
- Supports power + data  
- Mandatory for modules requiring > 500 mA or > I2C bandwidth  

**USB host ports on a Pico 2 W (PIO-USB) need external pull-downs on D+ and D-** (decided 23 Oct 2026):
5.1 k to GND on each line, 8.2 k at most. The RP2350's internal pull-downs latch high (erratum RP2350-E9),
so without external ones the host never sees a device unplug or restart and does not find it again until
the brain resets. Below the USB 15 k nominal on purpose; a full-speed device's 1.5 k pull-up still holds
D+ near 2.5 V. Harmless on an RP2040. Reference: MOD-0011 rev 1.1 (spec, section 2).

**Several USB modules on one host port: use a hub WITHOUT its own power supply** (bench-tested Dec 2026, DEV-190,
noknok LEDs 8x + LEDs 16x on the noknok PicoHub host port J2):
- A plain bus-powered hub works: J2 powers the hub and the modules (switched 5 V, up to 1.45 A). Enumeration,
  control, firmware update and rescue all worked through it.
- A hub with a power input ("USB-C PD pass-through" hubs, made to charge a laptop) does **not** connect while its
  supply is plugged in: its uplink then acts as a charger, and J2 never powers a charger, so neither side switches
  on. Unplug the hub's supply (it then works as a bus-powered hub). Do not plug the supply in while the hub is on J2.
- Behind a hub a LEDs 16x sees only default USB power and limits its LEDs to 450 mA (direct on J2: 1000 mA). Two
  modules at full brightness behind one hub: the whole PicoHub (brain and I2C modules included) drew about 3.7 W
  from its input, and the 16x still saw 4.73 V. Well inside the J2 limit.
- Hub quality matters. One cheap 4-port USB-A hub passed every short test but dropped single USB writes while a full
  product was running (the product stopped with `USBError`); a USB-C hub ran the same product for 40 minutes without
  an error. Test your hub with your product running, not only with a quick script.
  Since brain code.py 0.66 / noknok_usb 1.9 (DEV-303) such a drop no longer stops the product: the brain retries the
  write, finds the modules again and, if the hub left them in a stuck state, power-cycles J2 by itself (the LEDs go
  dark for about 20 s, then come back with their colours). A better hub still avoids those dark seconds.
- On a board without the pull-downs above, a module plugged into the hub while the brain runs is only found after
  a brain restart (or a J2 power cycle). With the pull-downs it should be found at once; not yet bench-tested
  through a hub.

---

## 2. Power Rules

### **Single-Power-Feed Philosophy**
All modules must be powered from a **single upstream source** (typically the Conductor or a power-distribution module).

Rules:
- No module may back-feed power upstream  
- No module may generate a second independent power rail unless isolated  
- Power consumption must be documented in the module's spec  
- USB-C modules must declare their maximum draw  

### **Voltage Levels**
- Standard system voltage: **3.3 V**  
- USB-C modules may use USB-PD **5 V**, **9 V**, **12 V** with up to **3 Amps** when powered by a USB-PD source of their own. The USB host port of the noknok PicoHub itself provides switched **5 V**, up to 1.45 A 

### **Daisy-Chain Power Budget (I²C 3.3 V rail)**

I²C modules draw power from the 3.3 V pin of the JST-SH connector. Two limits cap how many can be daisy-chained (independent of the I²C bus-capacitance limit in §3):

- **Host 3.3 V source budget** — the Pico's onboard 3V3 supplies ~**300 mA** usable; a **dedicated 3.3 V regulator** on the host/PicoHub (the PicoHub carries one, AP2114H-3.3, 1 A) gives ~**800 mA–1 A**.
- **Voltage drop** — in a daisy chain the **first cable link carries the sum of all downstream current**, so keep it short/thick to avoid browning out far modules (the CH32V003 is brownout-sensitive).

Approximate per-module current (**measure to confirm**):

| Module | Idle / typical | Peak |
| --- | --- | --- |
| Knob | ~3–7 mA | ~7 mA |
| Buzzer | ~3–7 mA | ~30–70 mA while sounding (brief) |
| LED Button | ~5–10 mA (LED dim/off) | **~60–100 mA at full-white** (RGB via the 4.3 V boost) |
| Status LED (every module) | +~0.6 mA | — |

Realistic daisy-chain count:

- **Knobs / buzzers / dim LED Buttons:** power is not the limit — the I²C bus capacitance caps you first at **~15–20** (see the [Pull-up Resistor Strategy ADR](https://noknokdev.atlassian.net/wiki/spaces/SD/pages/82280449)).
- **Several LED Buttons at full brightness:** **power-limited** — ~**3–6** on a Pico-3V3 host (~300 mA), ~**10–12** with a dedicated ~1 A regulator.

Guidance:

- For products with **several LED Buttons**, give the host/PicoHub a **dedicated 3.3 V regulator** (the PicoHub has one) rather than leaning on the Pico's onboard 3V3.
- Keep the **first cable link short** when chain current is high.
- Provide a firmware **global brightness / current cap** to bound the worst case.
- **Measure** actual per-module current before publishing a max-module figure.

---

## 3. I2C Standardization

### **Pinout Convention (Stemma QT / Qwiic)**
All I2C modules must follow standardized pin order as defined by **[Sparkfun: Qwiic](https://www.sparkfun.com/qwiic)** or **[Adafruit: Stemma QT](https://learn.adafruit.com/introducing-adafruit-stemma-qt/what-is-stemma-qt)**:  

1. **GND**  
2. **VCC (3.3 V)**  
3. **SDA**  
4. **SCL**

### **Pull-Ups**

> **Pull-up strategy (decided — Option C):** noknok modules carry **no** I²C pull-ups; the **host (Conductor) provides a single 3.3 kΩ** pair on SDA/SCL. One pull-up location only → the bus stays deterministic regardless of module count. For a third-party host without pull-ups, use the noknok pull-up PCB ([RDM-14](https://noknokdev.atlassian.net/browse/RDM-14)). Rationale, module-count limits, and scaling options (LTC4311 accelerator / P82B96 buffer / TCA9548A mux) are in the [ADR: I²C Pull-up Resistor Strategy](https://noknokdev.atlassian.net/wiki/spaces/SD/pages/82280449). (Legacy modules had 10 kΩ on-board; these are being removed in V2.)

### **Cable Length**
- Recommended maximum cable length per I2C connector (branch): **100 cm**  
- Total bus length (sum of all branches) should stay within **2–3 meters** for reliable operation at 100 kHz.
- For longer distances or electrically noisy environments, prefer **USB-C** instead of I2C.

---

## 4. I2C Addressing Rules

I2C addresses are **not fixed per module**. Every module boots at a shared staging address (`0x7F`), exposes a 64-bit unique ID, and the Conductor assigns each a runtime address (`0x08–0x77`, **excluding `0x50–0x57`**) during discovery — so identical modules never conflict and the bus is plug-and-play. A module the Conductor has seen before gets the same address again (stable addresses, DEV-18).

**Third-party devices on a noknok bus.** A Qwiic / Stemma QT board keeps its own fixed address (e.g. an SSD1306 OLED at `0x3C`). The Conductor scans each bus once at start-up and **never assigns an address where any device already answers**; it logs `device at 0x.. (bus A) is not a known noknok module - address skipped` (brain-Pico `noknok.py` 1.21, DEV-119). A remembered module is only restored at its old address if that device still answers the noknok version command (`0xB1`, first byte = protocol version), so a foreign board that now sits on a remembered address is not mistaken for the module. That check is interim: a full identity check (`0xB4 GET_ID`, UID + CRC) follows with DEV-21.

**Reserved: `0x50–0x57` = brain memory.** No noknok module may use `0x50–0x57`, and makers should avoid them for third-party parts on the same bus. `0x50` is the standard address of I2C EEPROM/FRAM parts: the brain probes it for an optional **I2C FRAM** (e.g. FM24CL64B, 8 KB) and, if one answers, keeps its runtime data there instead of in `nvm` — byte-atomic writes that survive a power cut. No noknok board is fitted with one today (the brain uses CircuitPython's `nvm`), but the range stays reserved so adding one later, or a maker wiring one up, can never collide with a module. Background: the brain's FAT filesystem cannot survive a power cut during a write (DEV-18), so nothing that changes at runtime is kept in a file.

The full discovery and address-assignment process (collision-avoidance backoff, CRC, state machine, and the module-side requirements) is specified in **[Software → Enumeration Protocol](../software/enumeration.md)**. Every I2C module must implement it.

---
## 5. PCB Design Guidelines

### **KiCad as the Standard Tool**
All modules must be designed in **KiCad** to ensure:
- Long-term open-source reproducibility  
- Consistent library usage  
- Easy community contributions  

### **noknok KiCad Library**
Shared custom symbols and footprints live in this repo:
- Symbols: `electrical/noknok.kicad_sym`
- Footprints: `electrical/noknok.pretty/`

Add both to KiCad with the library nickname **`noknok`**. Current parts:
- `noknok_FlashPads_I2C-module` (symbol) + `noknok_FlashPads_I2C-module_1x3_M2.5` (footprint) — the flashing interface for CH32V003 I2C modules, see §6.
- `noknok_FlashPads_USB-module` (symbol) + `noknok_FlashPads_USB-module_1x4_M2.5` (footprint) — the flashing interface for CH32V203 USB modules (2-wire SWD), see §6. Shares the I2C part's jig geometry.
- `noknok_MountingHole` (symbol) + `noknok_MountingHole_2.5mm_M2.5` (footprint) — the standard mounting hole, see [Mechanical guidelines](../mechanical/readme.md).
- `noknok_UART_debug_1x3_pogo` — 3 pogo pads (GND / TX / RX) for UART bring-up debugging.
- Display panels: `noknok_ER-TFT1.42-1`, `noknok_ER-TFT020-7`, `noknok_ER-OLED0.96-1B` (+ matching footprints where the panel is soldered).
- `noknok_Mezzanine_A` / `_B` / `_C` / `_D` (one symbol per cluster) + `noknok_Mezzanine_<X>_Pads_M2.5` (flat pads, hub bottom) / `noknok_Mezzanine_<X>_PogoPins_BWCD_M2.5` (spring pins, mezzanine top) — the PicoHub-to-mezzanine board-to-board interface, rev 2 (frozen 22 Sep 2026): 24 contacts on 3.5 mm pitch in four clusters, each beside a mounting hole and each a complete port on its own, so a mezzanine places only the clusters it uses. **Every footprint contains the real M2.5 mounting hole** (2.5 mm NPTH, the standard `noknok_MountingHole` geometry) at its origin, like the flash-pad footprints, so it replaces the plain hole at that corner (A → (3, 3), B → (37, 3), C → (37, 37), D → (3, 37) of the MOD-0008 pattern): place it at the hole position, rotation 0, on both boards, and the geometry matches without measuring. **A** (2×3): VBUS_PD ×4 + GND + MEZZ_EN — raw 5–20 V for boards with their own regulator. **D** (2×3): USB D±, GND, MEZZ_5V, MEZZ_PRESENT, MEZZ_FAULT — a USB port. **B** (2×4): SPI + IRQ + AIN + GND + MEZZ_5V — an SPI port. **C** (2×2): +3V3_A, GND, SDA_A, SCL_A — a Qwiic port. MEZZ_5V = switched 5 V (SY6280, 1.45 A) enabled by MEZZ_EN; PRESENT low = "I take the USB uplink". Pad numbers A1…D6, pin names = nets; coordinates and rules in the MOD-0011 spec §6. Each contact has a 0.5 mm local clearance (a pour cannot creep between the contacts; same-net GND contacts still merge with the plane, solid), and the M2.5 hole has a courtyard on **both** sides so nothing is placed under the screw head or standoff on either layer. The `_PogoPins_BWCD_M2.5` footprints are generated as the exact mirror of the `_Pads_M2.5` ones — edit only the pad footprints, then re-run `sync_mezz.ps1` in the MOD-0011 repo. Spring pin: BAT WIRELESS BWCD-L5.5W2.0H3.0 (LCSC C2826550), 4.5 mm board-to-board on M2.5 × 4.5 standoffs. (Rev 1, `noknok_Mezzanine_2x12`, was removed before any board used it.)
- `noknok_RaspberryPi_Pico_Socket_THT` (footprint only; symbol = KiCad's `Module:RaspberryPi_Pico_2W` or Pico W) — socket for a Pico on 2 × 1×20 female headers 2.54 mm (CONNFLY DS1023-1x20SF11, LCSC C7509519). Same 40 holes, silkscreen, antenna copper keep-out and USB-cable courtyard as KiCad's `RaspberryPi_Pico_Common_THT`, but the courtyard covers only the two header strips, so parts may be placed under the raised Pico (8.5 mm clearance) without DRC courtyard errors. Keep tall parts and the LDOs out from under it anyway; the antenna keep-out rule area stays.
- Parts KiCad has no symbol for, used by the PicoHub: `noknok_ME6203A33M3G` (40 V-in 3.3 V LDO, SOT-23-3), `noknok_AP2114H-3.3` (1 A LDO, SOT-223), `noknok_SY6280AAC` (load switch with current limit, SOT-23-5). Standard-package footprints from the KiCad library. (The CH32X035 is in KiCad: `MCU_WCH_RiscV:CH32X035G8U6`.)

### **ECAD Tools**
Read-only helper scripts for reviewing a design live in **[`electrical/tools/`](tools/readme.md)**.

- **`kicad_netlist.ps1`** — reconstructs the full netlist from a `.kicad_sch` and lists every net with its member pins. Flags **single-pin nets** (almost always a missed connection) and pins sitting on no wire. Handy as a review pass before sending a board to fab, or to confirm a rework landed where you intended. It does **not** replace KiCad's ERC — see the tool readme for its limits.

### **General PCB Rules**
- Module interconnect is via the **JST-SH (Qwiic / Stemma QT) connectors**. **Castellated edges are no longer used** — both the castellated I2C edge and the castellated flashing edge proved too unreliable to contact/clamp and have been removed.  
- Keep connectors on the **top side** whenever possible  
- Mounting holes, board sizes and fasteners follow the **[Mechanical guidelines](../mechanical/readme.md)** (M2.5, one consistent hole pattern per board class)  
- Use clear silkscreen labeling for: pin names, orientation, module name, version number  

### **Trace & Power Guidelines**
- Follow IPC-2221 for trace width  
- For power traces > 500 mA, use ≥ 0.5 mm width  
- Place decoupling capacitors close to ICs  

### **Component Longevity (strong recommendation)**
noknok products are meant to run for decades, so avoid the parts that wear out or fail badly:
- **Avoid aluminium electrolytic capacitors** — the electrolyte dries out; they are rated in thousands of hours at 105 °C and are the first component to die in old electronics.
- **Avoid tantalum capacitors** — their failure mode is a short circuit, occasionally with fire.
- **Prefer MLCC (ceramic)** for decoupling and converter input/output filtering. Mind DC-bias derating on higher-voltage rails (e.g. USB-PD 15–20 V): use 50 V-rated 1206/1210 parts or several in parallel — a 25 V 0805 can lose more than half its capacitance at 15 V.
- **Prefer solid polymer** where real bulk capacitance is unavoidable (no dry-out mechanism).
- **Prefer shielded, moulded power inductors** over wire-wound drum types.
- Resettable PTC fuses are fine.

This is a strong recommendation, not a hard rule — if a design genuinely needs an electrolytic, document why in the module README.

---

## 6. Flashing Interface & Status LED (MCU Modules)

MCU modules are flashed with a **pogo-pin clamp onto flat SMD pads** (not castellated edges). The pads and a keyed mounting hole are provided as a ready-made part in the noknok KiCad library (§5).

### **CH32V003 I2C modules — 3-pad, single-wire SWD**
Footprint: **`noknok:noknok_FlashPads_I2C-module_1x3_M2.5`**
- 3 round Ø1.5 mm SMD pads, **2.54 mm pitch**, on the **bottom side**, copper + soldermask only (no paste), **ENIG finish** for repeated pogo contact.
- Pin order: **1 = GND, 2 = SWIO, 3 = VCC**.
- The CH32V003 uses WCH **single-wire** debug (SWIO only); reset/halt is handled in-protocol by the WCH-LinkE, so **no RST or SWCLK pad is needed**.
- Recovery of a read-protected / factory chip: `minichlink -p` over SWIO (clears RDPR + mass-erase), then flash. **noknok modules ship read-protection OFF** (firmware is open/MIT; a protected module is bricked by a bootloader update, see [firmware-update.md](../software/firmware-update.md)).

### **Orientation key (the embedded mounting hole)**
The flashing footprint **embeds one of the board's two M2.5 mounting holes** (at the part origin), at a fixed offset from the pads. This:
- fixes the hole-to-pad spacing so every module is compatible with the same flashing jig, and
- **keys orientation** — the jig's locating post + the offset pad row can only seat one way. A 180° flip lands the pads on bare board, and because the pads are single-side, clamping the wrong side simply makes no contact (no reverse-power risk). A silk pin-1 triangle marks GND.

### **USB / CH32V203 modules — 4-pad, 2-wire SWD**
Footprint: **`noknok:noknok_FlashPads_USB-module_1x4_M2.5`**
- The CH32V203 uses standard **2-wire SWD: SWDIO (PA13) + SWCLK (PA14)** → 4 pads: **GND, SWDIO, VCC, SWCLK** (SWCLK added one 2.54 mm step beyond VCC).
- It reuses the **same hole-to-pad offset** as the I2C footprint, so **one pogo jig flashes both module families** — on a 3-pad I2C module the jig's unused 4th pogo just rests on bare board.
- **No RST pad, same reasoning as the I2C variant** — WCH-LinkE connects to the CH32V203 over SWDIO + SWCLK alone; reset/halt is handled in-protocol, confirmed against WCH's own SWD guidance for this chip family. A hardware NRST pad adds nothing for flashing or recovery.
- Replaces the Tag-Connect TC2030 pogo connector previously used on `module-usb-led` — first module to switch is its round V2 respin.

### **Status LED (on the SWIO / PD1 line)**
Every CH32V003 module carries a **status LED on PD1 — the SWIO line — using zero extra GPIO**:
- Wiring (active-low): `+3V3_PROT → 2.2 kΩ → LED anode; LED cathode → PD1/SWIO`.
- Parts: red 0603 LED (LCSC **C2286**) + 2.2 kΩ 0603 resistor (LCSC **C4190**). The 2.2 kΩ keeps the load on the SWD line minimal (~0.6 mA) while red stays clearly visible.
- **PD1 is the SWIO debug pin**, so firmware must release it before driving the LED: while SWD/SDI is enabled the debug module owns PD1 and GPIO writes do nothing (bench-proven, DEV-20). The bootloader disables SDI (`AFIO->PCFR1` `SWCFG = 0b100`) **after a ~2 s SWD flashing window**, then drives the LED; recovery is that window or `minichlink -u`. Full sequence + LED state scheme: [Firmware Updates (I2C Bootloader)](../software/firmware-update.md). Validated on hardware 18 Aug 2026.

---

## 7. Summary of Electrical Philosophy

- **Consistency** enables reproducibility  
- **Modularity** enables sustainability  
- **Standardization** enables community participation  
- **Abstraction** enables rapid innovation  

---

## 8. Safety & Responsibility Disclaimer

The electrical guidelines described in this document are intended to support reproducible, modular, and maker-friendly designs within the noknok ecosystem. They do **not** replace professional engineering judgment.

By using these guidelines, you acknowledge that:

- You are responsible for ensuring **electrical safety**, **mechanical safety**, and **structural integrity** of your designs.  
- You must verify that your modules, housings, and assemblies comply with relevant **local regulations**, **material limitations**, and **use-case requirements**.  
- noknok and its contributors are not liable for damages resulting from improper design, manufacturing, or use of modules or housings.

These guidelines are provided **as-is** to support creativity and reproducibility in the community.
