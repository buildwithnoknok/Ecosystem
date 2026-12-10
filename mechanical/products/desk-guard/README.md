<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Desk Guard housing

Housing for the Desk Guard (poc `desk-guard-v1`): a box for the desk or the wall, after Christopher's sketch (10 Dec 2026),
**with no screws in the housing**. Boards sit on grip pins (the housing configurator's print-confirmed pins), the cover
clicks in with 4 flexing latches, the shell hangs on the wall plate with a slide-and-click. Only the wall plate itself
needs 2 wall screws (or double-sided tape). 108 x 90 x 39.5 mm, the PIR dome stands about 10 mm proud.
Standard housing (CC BY-SA 4.0): the colour is the customer's filament.

**Status: designed and checked by computer only (10 Dec 2026). NOTHING IS PRINTED YET.**

![assembled](out/preview_assembly.png)
![exploded: wall plate, shell, cover](out/preview_exploded.png)
![cover from the inside](out/preview_cover_inside.png)
![shell, cover off](out/preview_shell_open.png)

## Parts

| Part | Print pose | Holds |
| --- | --- | --- |
| `desk-guard_shell.stl` | back down, open front up | PicoHub MOD-0011 + Pico 2 W (upright, 8 grip pins), MSA311 (back wall), LED Button (two 32 mm columns) |
| `desk-guard_cover.stl` | face down | Display, Soldered PIR, VEML7700, TMP102, Buzzer (columns + grip pins) |
| `desk-guard_plate.stl` | flat, studs up | optional wall plate |

PLA, 0.4 mm nozzle, 0.2 mm layers, 15 % infill, no supports. Expect one short bridge: the top of the USB-C tunnel (6 mm).

## Layout and why

- **PicoHub upright at the back left, Pico facing the cover.** The USB-C power port (J1) then faces the LEFT wall, low
  (Y 15): the cable leaves the side, which works on a desk and on a wall. A cable out of the bottom would stop the box
  from standing on the desk. A 9 mm tunnel (overmold size 12.8 x 6.8) guides the plug onto J1 blind.
- **TMP102 bottom right, 26.5 mm from the PicoHub** (its profile asks for 20 mm: the hub runs warm), low in the box
  (warm air rises), with its shield ring and air holes in the cover. Its E socket is against the wall: the TMP102 must
  be the LAST board on its chain (use its W socket).
- **LED Button on the shell, not on the cover.** A key press pushes the board backwards: on two columns from the back
  wall it is pushed ONTO its pins. On cover columns it would be pushed off them.
- **MSA311 on the back wall**, so a bump on the desk reaches it through rigid plastic. Its columns are behind the board
  (the back is bare), so the power-LED hole is used too.
- Display (pocket: plate 1.2 thick over it, glass 0.12 under the face, as on the print-tuned configurator box), PIR
  (dia 23 hole, dome through), VEML7700 (dia 8 light hole, top left, away from the Display's glow) and Buzzer
  (configurator grille 5 x 5) on the cover.
- Air: slots in the top and bottom walls over/under the PicoHub and in the left wall; two rails under the bottom keep
  the bottom slots open on the desk.

## Assembly

1. Shell: push the PicoHub (Pico plugged in, facing you) onto its 8 pins, the MSA311 onto its 4 pins, the LED Button onto
   its 2 pins. Plug the Qwiic cables into the PicoHub first (J3/J4 face right, J5/J6 face left).
2. Cover: push Display, PIR, VEML7700, TMP102 and Buzzer onto their pins. Cable them (100 mm Qwiic cables; see the bus
   rule in the product's assembly guide: TMP102 on the other bus than VEML7700 + MSA311).
3. Fold the cover on, lip into the shell, press until the 4 latches click.
4. Open: push the 4 detents in through the windows in the top and bottom walls (pen tip) and lift the cover.
5. Wall: screw the plate to the wall (2 countersunk screws, 3.5-4 mm), hold the box 7 mm above its place with the studs
   in the round holes, slide it down until the tongue clicks. Lift firmly to take it off.

## What is checked and what is NOT

Checked by computer (`build.py`, `lib/check_print.py`): every part is one valid, watertight solid. No part touches a board,
the Pico, the PIR lens and dome, the Display glass, the MX switch, the Buzzer, any JST plug in use, or the USB-C overmold.
The parts do not overlap each other (latch detents sit in their windows, studs in their slots). Cable room between the
Pico top and the deepest cover board: 3.3 mm.

NOT checked (needs a print):
- **Everything mechanical**: latch click force (`LATCH_BITE` 0.6), grip-pin fit of the 3.2 / 3.3 mm holes (PIR, TMP102,
  configurator rule, not yet printed there either), the slide-and-click on the wall plate.
- The LED Button columns (32 mm long, d5): stiff enough when the key is hammered?
- Cable routing: 7 boards on 4 ports, 3.3 mm over the Pico. Real Qwiic cables may need routing round the sides.
- Display glass position (`verified: false` in the Display profile, same as every Display housing).
- Heat (DEV-146) and how far the TMP102 reads high in the box.
- Stability on the desk (about 24 deg backwards by calculation, without the cable).

## Change

All numbers are at the top of `build.py` (module positions in `COVER_MODS`, `BTN_O`, `MSA_O`, hub `HX0`/`HY1`).
`python desk-guard/build.py` then `python desk-guard/preview.py` (Python 3.12: CadQuery has no build for 3.15 yet).
`TEXT = None` removes the engraved "noknok".
