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
| `snap_test.stl` | 1, first | the filament you will use | a short post with the real stem top (upright) and a ring with the real snap fingers (flat). About 15 min. Click the ring on and pull it off: it should click on, sit without wobble and come off with a firm pull |
| `mx_fit_coupon.stl` | optional | any | three MX sockets, opening up as in the stem: 1 dot = arms 1.30, 2 dots = 1.35 (used), 3 dots = 1.40 |
| `mushroom_cap_knob.stl` | 1 | red or any | d18, brim down |
| `mushroom_stem_knob.stl` | 1 | white / translucent | upright, shaft hole opening down |
| `mushroom_cap_ledbutton.stl` | 1 | red or any | d24, brim down |
| `mushroom_stem_ledbutton.stl` | 1 | white / translucent | prints upside down: stem top on the bed, bowl opening up (use a slicer brim) |

0.12 mm layers and a 0.4 nozzle are suggested (small diamond holes, 0.7 mm snap fingers).

![snap section](out/preview_snap_section.png)
![snap test](out/preview_snap_test.png)

## How the parts hold (designed for any printer and filament)

Rigid press fits failed: on the first prints a 0.05 to 0.1 mm change flipped them between "very hard" and "no friction",
and every printer and filament differs by about that much. So the fits now hold with parts that **bend**:

- **Cap on stem: snap.** The cap's sleeve is split into 6 fingers (0.7 mm thick). A small hook on each finger clicks over
  the stem top into a groove (0.2 mm click). When seated the hook sits free in the groove (about 0.15 mm play), so
  nothing is under load. Both hook faces are 45 degrees: it clicks on and pulls off with about the same force, so the
  cap can be swapped. Finger strain at the click: 1.9 % nominal, 1.0 to 2.9 % for a printer 0.1 mm off either way
  (PLA cracks above about 3 to 4 %).
- **Knob stem on the shaft: spring tongue.** The shaft hole is 6.4 mm (loose on purpose). Two rigid lands, 0.1 mm clear
  of the shaft's flat, turn the knob. Between them a 3 mm wide tongue, rooted at the bottom of the flat, presses into
  the flat by up to 0.25 mm at its tip: it pushes the shaft against the far wall, so there is no wobble, and holds it
  by friction. The press grows from zero at the root, so the shaft slides in without a step.
- **LED Button:** the cross socket of the proven keycap (all three coupon sizes fitted).

## Fit

- **Knob:** push the stem on until the flat lines up; the stem floats 0.6 mm above the face of a Housing Configurator box
  (knob board 6.0 mm behind a 1.2 mm plate); on the Focus Timer wedge (plate 2.0) 0.2 mm.
- **LED Button:** cross 4.15 mm with 1.35 mm arms in a d6.0 post, post bottom flush with the skirt, bowl ceiling
  5.0 mm above it, all from Christopher's printed *cheese keycap V2*. So the mushroom sits on the switch like that
  keycap and the key travel is the same. Bowl 16.4 mm inside, 18.8 mm outside.
- **Key travel (estimate):** with the Cherry datasheet heights the bowl skirt sits about 5.9 mm above the housing face
  at rest and 1.9 mm at full press. Only for the pictures; the real proof is the keycap, which works.
- **Spacing:** with both mushrooms side by side, keep the module centres at least **22 mm** apart (caps d18 + d24).
