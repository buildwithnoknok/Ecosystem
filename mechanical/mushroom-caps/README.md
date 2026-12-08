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
| `snap_test.stl` | 1, first | the filament you will use | a short post with the real stem top (upright) and a ring with the real snap fingers (flat). About 15 min. Turn the ring until its ribs drop into the grooves, click it on and pull it off 10 times: it should still need a firm pull at the end |
| `mx_fit_coupon.stl` | optional | any | three MX sockets, opening up as in the stem: 1 dot = arms 1.30, 2 dots = 1.35 (used), 3 dots = 1.40 |
| `mushroom_cap_knob.stl` | 1 | red or any | d18, brim down |
| `mushroom_stem_knob.stl` | 1 | white / translucent | upright, shaft hole opening down |
| `mushroom_cap_ledbutton.stl` | 1 | red or any | d24, brim down |
| `mushroom_stem_ledbutton.stl` | 1 | white / translucent | prints upside down: stem top on the bed, bowl opening up (use a slicer brim) |

0.12 mm layers and a 0.4 nozzle are suggested (small diamond holes, 0.7 mm snap fingers).

![snap section](out/preview_snap_section.png)
![cap from below with its two ribs, Knob stem with its two grooves](out/preview_ribs_grooves.png)
![snap test](out/preview_snap_test.png)

## How the parts hold (designed for any printer and filament)

Rigid press fits failed: on the first prints a 0.05 to 0.1 mm change flipped them between "very hard" and "no friction",
and every printer and filament differs by about that much. So the fits now hold with parts that **bend**:

- **Cap on stem: snap.** The cap's sleeve is split into 6 fingers (0.8 mm thick). A small hook on each finger clicks over
  the stem top into a groove (0.2 mm click). The push-on face is 45 degrees, the pull-off face 60 degrees, so pulling
  off takes about twice the force of pushing on, but the cap can still be swapped. When seated the hook sits in the
  groove with under 0.1 mm play, so nothing is under load. Finger strain at the click: 1.9 % nominal, 1.0 to 2.9 % for
  a printer 0.1 mm off either way (PLA cracks above about 3 to 4 %). Print 2 had 0.7 mm fingers and a 45 degree
  pull-off face: it clicked well but came off with no resistance after 10 on/offs.
- **Cap does not turn on the stem: ribs and grooves.** The sleeve's base ring is a closed circle with two small inward
  ribs (1.2 mm wide, 1 mm high, reaching 0.75 mm into the stem top), each right on a spoke so the ring cannot spread
  and let the rib ride out. They slide in two grooves (1.4 wide, 0.9 deep) down the stem top, 0.1 mm clear per side
  (print 4: ribs 0.6 wide between the spokes let the cap turn with a little force). Turn the cap until it drops in, then click it down; the cap turns with the stem.
  (Print 3 had keys in notches cut through the base ring, which weakened the sleeve.)
- **Knob stem on the shaft: spring tongue.** The shaft hole is 6.25 mm (print 3: 6.4 was too loose even with the tongue). Two rigid lands, 0.1 mm clear
  of the shaft's flat, turn the knob. Between them a 3 mm wide tongue, rooted at the bottom of the flat, presses into
  the flat by up to 0.32 mm at its tip (print 2: 0.25 was a tiny bit loose, no play when turning; real squeeze with the 6.25 hole about 0.2 mm): it pushes the shaft against the far wall, so there is no wobble, and holds it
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
