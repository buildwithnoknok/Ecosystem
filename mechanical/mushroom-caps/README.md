<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Mini mushrooms for the noknok Knob and the noknok LED Button

Two small mushrooms in the style of the [mushroom lamp shade](../lamp-shades/README.md), for the Smart Lamp:
one pushes onto the Knob shaft (cap d18), one replaces the keycap on the LED Button (cap d24).

The LED Button mushroom works like a keycap: its stem ends in a square bowl that sits **around** the switch, the cross
post hangs from the bowl ceiling, and 12 diamond windows in the bowl let the backlight out. Above the bowl the stem is
solid, so in white or translucent filament it carries light up into the cap.

![pair](out/preview_pair.png)
![section at rest](out/preview_section.png)
![section, key fully pressed](out/preview_section_pressed.png)

**Not printed yet.** Knob parts are unchanged from the first version (only the cap file got a new name).

## Print (files in `out/`, STL already in print pose, no supports, STEP for CAD)

| File | How many | Filament | Notes |
| --- | --- | --- | --- |
| `mx_fit_coupon.stl` | 1, first | any | three MX sockets, opening up as in the stem: 1 dot tight, 2 dots nominal, 3 dots loose |
| `mushroom_cap_knob.stl` | 1 | red or any | d18, brim down |
| `mushroom_stem_knob.stl` | 1 | white / translucent | D-shaped bore, opening down |
| `mushroom_cap_ledbutton.stl` | 1 | red or any | d24, brim down |
| `mushroom_stem_ledbutton.stl` | 1 | white / translucent | prints upside down: spigot on the bed, bowl opening up (use a slicer brim) |

0.12 mm layers and a 0.4 nozzle are suggested (small diamond holes).

## Fit

- **Knob:** bore 6.2 mm (print-tested on the [Focus Timer](../products/focus-timer/README.md) cap), push until the
  flat lines up. Assumes the Housing Configurator box (knob board 6.0 mm behind a 1.2 mm plate): the stem floats
  0.6 mm above the face. On the Focus Timer wedge (plate 2.0) it floats 0.2 mm.
- **LED Button:** cross socket 4.15 x 1.30 / 1.20 mm, 3.8 mm deep, in a d5.5 post (standard keycap). The arm widths
  are **not** print-tested: if the coupon says tight or loose is better, change `MX_ARM_X` / `MX_ARM_Y` by -0.1 / +0.1
  in `build.py` and rebuild. The bowl is 16.4 mm inside (switch body 15.9 x 15.7), 18.8 mm outside, and its cross
  lines up with the bowl sides, so the square sits square on the switch.
- **Key travel:** the bowl skirt sits 4.9 mm above the housing face at rest and 0.9 mm at full press (4 mm travel);
  the switch top stays 0.6 mm below the bowl ceiling. This assumes the stem top of the switch is **9.5 mm above the
  housing face** (Cherry datasheet, configurator box). Please measure it on the real button: if it is lower, the skirt
  touches the face before the click; change `STEM_TOP_ABOVE_FACE` and `SKIRT` in `build.py`.
- **Spacing:** with both mushrooms side by side, keep the module centres at least **22 mm** apart (caps d18 + d24 leave
  1 mm). Two modules in neighbouring 20 mm tiles are too close.
- **Cap on stem:** same spigot clearance and crush ribs as the printed lamp shade.
