<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Mini mushrooms for the noknok Knob and the noknok LED Button

Two small mushrooms in the style of the [mushroom lamp shade](../lamp-shades/README.md), for the Smart Lamp:
one pushes onto the Knob shaft, one onto the LED Button's Cherry MX-style switch instead of a keycap.
Both stand level (brim about 15.5 mm above the housing face). Cap diameter 18 mm.

![pair](out/preview_pair.png)
![section](out/preview_section.png)

**Not printed yet.**

## Print (files in `out/`, STL already in print pose, no supports, STEP for CAD)

| File | How many | Filament | Notes |
| --- | --- | --- | --- |
| `mx_fit_coupon.stl` | 1, first | any | three MX sockets: 1 dot tight, 2 dots nominal, 3 dots loose |
| `mushroom_cap.stl` | 2 | red or any | brim down, same cap for both |
| `mushroom_stem_knob.stl` | 1 | white / translucent | D-shaped bore, opening down |
| `mushroom_stem_ledbutton.stl` | 1 | white / translucent | use a slicer brim, the foot is only 5.6 mm wide |

0.12 mm layers and a 0.4 nozzle are suggested (small diamond holes).

## Fit

- **Knob:** bore 6.2 mm (print-tested on the [Focus Timer](../products/focus-timer/README.md) cap), push until the
  flat lines up. Assumes the Housing Configurator box (knob board 6.0 mm behind a 1.2 mm plate): the stem floats
  0.6 mm above the face. On the Focus Timer wedge (plate 2.0) it floats 0.2 mm.
- **LED Button:** cross socket 4.15 x 1.30 / 1.20 mm, 4 mm deep. The arm widths are **not** print-tested: if the
  coupon says tight or loose is better, change `MX_ARM_X` / `MX_ARM_Y` by -0.1 / +0.1 in `build.py` and rebuild.
  The foot is a 5.6 mm post so the mushroom clears the switch over the whole key travel.
- **Cap on stem:** same spigot clearance and crush ribs as the printed lamp shade.
