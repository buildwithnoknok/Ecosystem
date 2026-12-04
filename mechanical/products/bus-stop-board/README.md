<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Bus Stop Board housing

A small bus stop: a base with the brain inside, a pole, the noknok Display as the sign and the noknok LED Button on top.
150 mm tall, base 100 x 57 mm. Product: poc `bus-stop-board-v1` (next departures of a Swiss stop). Standard housing: the
colour is the customer's filament.

**Status: designed and checked by computer only (3 Dec 2026, DEV-329). NOTHING IS PRINTED YET.**

![assembled, front, side](out/preview_assembly.png)
![section through the pole](out/preview_section.png)

## Parts (all in `out/`, STL in print pose, STEP for CAD after `python bus-stop-board/build.py`)

| File | Print | Notes |
| --- | --- | --- |
| `bus-stop-board_base.stl` | 1x, as is (floor down) | Tray 100 x 57 x 26. PicoHub on 4 standoffs, USB-C power slot (15 x 9) in the back wall, side vents, 4 corner columns (lid screws from the top, ballast screws from below) |
| `bus-stop-board_ballast.stl` | 1x, as is (cells up) | Ballast block 100 x 57 x 8 under the base: 3 cells open upward (20.6 cm3, about 95 g of washers or steel balls), 4 screws from below with their heads in 4 mm recesses (45 degree top, no ceiling), flat bottom for the feet. No bridge at all |
| `bus-stop-board_top.stl` | 1x, as is (lid down, pole up, 102 mm tall) | Lid + pole + flared capital + platform in one part: no joint to break. Pole 14 mm square, cable bore d8.5 from the base into the button cap, two cable windows into the sign, outlet grille in the lid |
| `bus-stop-board_sign.stl` | 1x, face down | Sign 54 x 44 x 13.4 for the Display (landscape), window 37.5 x 18.4 frames the glass, 4 Display bosses, 2 cover bosses, 2 screw holes into the pole |
| `bus-stop-board_sign_cover.stl` | 1x, as is (outside down) | Back of the sign, 2 countersunk screws, 2 locating lips |
| `bus-stop-board_cap.stl` | 1x, top down | Button cap 32 x 25 x 18.3, key opening 16.4 x 16.2 (print-tuned configurator value), 2 LED Button bosses, slides over the platform |

**Rounded edges that print without support:** every edge that lies on the bed is a 45 degree chamfer that blends into the wall
with a radius (looks round, never overhangs more than 45 degrees); edges facing up are plain fillets. The flare under the
button cap is 45 degrees.

## Printing (Bambu Lab X1 Carbon)

PLA, 0.4 mm nozzle, 0.2 mm layers, 3-4 wall loops, 15 % infill, **no supports** in the pose of the STL. Short bridges to
expect: the cable windows (8 mm), the USB slot (15 mm), screw holes. Nothing else prints in the air (v1 had the weight
pocket open downward, with 20-30 mm ceilings: replaced by the ballast block, 3 Dec 2026).
The top part is tall and thin: a brim helps if the lid lifts at the corners.

Order for the first prints: **cap** (small, checks the LED Button fit) > **sign** (checks the Display window) > **top** >
**base** + **ballast** > cover.

## Parts list

| What | Count | Where |
| --- | --- | --- |
| M2.5 x 6 self-tapping (steel) | 4 PicoHub, 4 lid, 2 LED Button, 2 cap-to-platform, 2 sign-to-pole, 2 sign cover = **16** | pilot holes d2.4 (fit coupon) |
| M2.5 x 8 self-tapping (steel), pan head | 4 | ballast block to base (heads sink into the block, about 4 mm bite in the corner columns) |
| M2.5 x 4 self-tapping | 4 | Display (shallow bosses) |
| Qwiic / JST-SH 4-pin cable **200 mm** | 1 | PicoHub J5 > up the pole > Display |
| Qwiic / JST-SH 4-pin cable **100 mm** | 1 | Display > up the pole > LED Button |
| rubber feet d10 x 1 mm, self-adhesive | 4 | flat bottom of the ballast block, near the corners |
| weight (optional) | about 95 g of steel | M10 washers (d20), steel balls or coins in the 3 ballast cells (each 23.3 x 49 x 6 mm) |

## Assembly

1. **Cap:** LED Button face up into the cap (key through the opening), 2x M2.5 x 6 from below through the PCB into the bosses.
2. **Cables through the pole:** feed the 200 mm cable from the bottom of the top part up the bore and out of the **lower**
   window; feed the 100 mm cable into the **upper** window and up through the platform. A stiff wire helps to pull them.
3. **Sign:** Display face down into the sign frame (glass into the window), 4x M2.5 x 4. Plug the lower cable into the Display's
   W socket and the upper cable into its N socket. Hold the sign against the pole (its windows on the pole windows) and screw it
   on from inside, 2x M2.5 x 6 through the right-hand wall. Then the cover, 2x M2.5 x 6.
4. **Button:** plug the upper cable into the LED Button, slide the cap over the platform, 2x M2.5 x 6 from the sides.
5. **Base:** Pico 2 W into the PicoHub; hub onto the standoffs (4x M2.5 x 6) with its USB-C **power** connector to the back wall.
   Plug the 200 mm cable into **J5**, put the top part on, 4x M2.5 x 6 from above.
6. **Ballast:** lay the block on the table cells up, fill the cells (optional), put the base on it and screw them together
   from below (4x **M2.5 x 8** through the block into the corner columns; the heads sink into the recesses). The tray floor closes the cells. Feet on.

**Cable to J5 = PicoHub bus B.** The pole stands over J5/J6 (the back edge of the hub), so the cable is shortest there. Bus B
works when the brain's `settings.toml` has `NOKNOK_I2C_B_SDA` / `_SCL` (the brain-Pico default for the PicoHub has them).

## Numbers you may want to change (top of `build.py`)

`T` total height (150), `S_Z0` sign height (80), `BW`/`BD` base size, `BAL` ballast block, `BORE` cable bore (8.5),
`SCREW_V`/`WIN_V` positions on the pole. Module data comes from `lib/nk_cad.py` (`M25_PILOT` 2.4, key 16.4 x 16.2, Display window).

## What is checked and what is NOT

Checked by computer (`build.py`, `lib/check_print.py`): every part is one valid, watertight solid; no part touches the
PicoHub, the Pico 2 W (18 mm incl. margin), the Display or the LED Button stand-ins; a 6.6 mm plug fits the whole bore;
the printed parts do not overlap each other; only short bridges as overhang.

NOT checked (needs a print): LED key fit and travel in the cap (1.2 mm plate as in the configurator), Display glass
offset (`verified: false`), screw bite in all bosses, the cable bends in the base and the sign, the USB-C plug through
the slot, stability without weight, heat (DEV-146: the PicoHub vents through the lid grille only, nothing measured).
