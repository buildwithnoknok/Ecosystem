<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Mini mushrooms for the noknok Knob and the noknok LED Button

Two small mushrooms in the style of the [mushroom lamp shade](../lamp-shades/README.md), for the Smart Lamp:
one pushes onto the Knob shaft (cap d18), one replaces the keycap on the LED Button (cap d24).

The LED Button mushroom works like a keycap: its stem ends in a square bowl that sits **around** the switch, and 12
diamond windows in the bowl let the backlight out sideways. Above the bowl the stem is a **hollow funnel** with two more
rings of 12 diamond holes that throw light up under the cap. The cross post is a d6 column that hangs from the neck
through the funnel. Print the stem in white or translucent filament.

![funnel cut open, print pose](out/preview_stem_ledbutton_section_print.png)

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

- **Knob:** bore 6.3 mm (6.2, which fits the shorter [Focus Timer](../products/focus-timer/README.md) cap, was very tight
  in this 10 mm long bore), push until the
  flat lines up. Assumes the Housing Configurator box (knob board 6.0 mm behind a 1.2 mm plate): the stem floats
  0.6 mm above the face. On the Focus Timer wedge (plate 2.0) it floats 0.2 mm.
- **LED Button:** the fitting copies Christopher's printed and proven *cheese keycap V2* (measured from its STL): cross
  4.15 mm with 1.35 mm arms in a round d6.0 post, post bottom flush with the skirt, bowl ceiling 5.0 mm above it. So
  the mushroom sits at the same height on the switch as that keycap, and the key travel is the same. The bowl is
  16.4 mm inside (wider than the keycap's 15.9, no draft), 18.8 mm outside; its cross lines up with the bowl sides.
  The mushroom prints with the socket opening **up** (the keycap printed opening down), so print the coupon first:
  1 dot = arms 1.30, 2 dots = 1.35 (keycap), 3 dots = 1.40. If 1 or 3 fits best, change `MX_ARM_X` / `MX_ARM_Y` in
  `build.py` and rebuild.
- **Key travel (estimate):** with the Cherry datasheet heights the bowl skirt sits about 5.9 mm above the housing face
  at rest and 1.9 mm at full press. That is only for the pictures; the real proof is the keycap, which works.
- **Spacing:** with both mushrooms side by side, keep the module centres at least **22 mm** apart (caps d18 + d24 leave
  1 mm). Two modules in neighbouring 20 mm tiles are too close.
- **Cap on stem:** sleeve 0.25 mm clear of the spigot, 6 ribs 0.08 mm clear, 0.4 mm lead-in chamfer at the opening.
  The lamp shade's values (0.15, ribs touching) made these small caps very hard to mount (print 5 Dec 2026).
