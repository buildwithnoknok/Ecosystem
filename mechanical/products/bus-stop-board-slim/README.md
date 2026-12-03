<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Bus Stop Board housing, version 2 "slim"

The less bulky version of the [Bus Stop Board housing](../bus-stop-board/README.md) (version 1 stays as it is). The pole
stands in the middle of the base, the noknok Display is the sign on the right of the pole, and the noknok LED Button sits
on the base. 140 mm tall, base 86 x 52 x 30 mm (v1: 150 mm, base 100 x 57 x 37 mm). Product: poc `bus-stop-board-v1`.
Standard housing: the colour is the customer's filament.

**Status: designed and checked by computer only (3 Dec 2026, DEV-329). NOTHING IS PRINTED YET.**

![assembled, front, side](out/preview_assembly.png)
![section through the button pod](out/preview_section_pod.png)

## Parts (all in `out/`, STL in print pose, STEP after `python bus-stop-board-slim/build.py`)

| File | Print | Notes |
| --- | --- | --- |
| `bus-stop-board-slim_base.stl` | 1x, as is (floor down) | Tray 86 x 52 x 30, as tight around the PicoHub as it goes. 4 hub standoffs, 7.5 mm gap in front for the Qwiic plugs, USB-C power slot (15 x 9) at the back, side vents, two 45 degree ledges that carry the lid, 4 countersunk side screws into the lid edge |
| `bus-stop-board-slim_top.stl` | 1x, as is (lid down, pole up, 114 mm tall) | Lid (sits inside the tray walls, flush) + pole 14 mm square in the middle, one part. Cable bore d8.5 ending in a 45 degree tip, a V-groove under the lid for the Display cable, pod opening, outlet grille |
| `bus-stop-board-slim_sign.stl` | 1x, face down | Same sign as v1, but the pole is on its left (W) side: cable window and the 2 pole screws are in the W wall |
| `bus-stop-board-slim_sign_cover.stl` | 1x, outside down | v1's cover, unchanged |
| `bus-stop-board-slim_pod.stl` | 1x, top down | LED Button pod: snaps into the lid on the left, its 26.6 mm flange stands 1.2 mm proud. Key opening 16.4 x 16.2 in a 1.2 mm plate (print-tuned configurator values), 2 LED bosses, plug slot to the front |

**Why it looks like this**
- **Pole in the middle:** it stands over the Pico 2 W, so the cable cannot drop straight onto a port. It runs from the
  pole in a 45 degree V-groove under the lid to the front gap (5 mm wide, 2.5 mm deep; a groove with a flat top would
  print in the air).
- **LED Button on the base, left:** the Pico takes the right half of the PicoHub; the left half (USB-C host port, buck)
  is low, so the button hangs into the base there. The button is turned 90 degrees so its plug points to the front gap.
- **Flag on the right**, so the button and the sign do not sit on the same side.
- **Both cables on bus A** (J3 and J4): no dependency on bus B, unlike v1.
- **No ballast block.** The pole is centred; the sign overhangs the base by 18 mm on the right. If it tips too easily,
  the v1 ballast idea can be added under this base too (tell Theo).
- Every bed edge is a 45 degree chamfer blended with a radius; every cavity opens upward in its print pose.

## Printing (Bambu Lab X1 Carbon)

PLA, 0.4 mm nozzle, 0.2 mm layers, 3-4 wall loops, 15 % infill, **no supports** in the pose of the STL. Short bridges:
the USB slot (15 mm), the cable window (5 mm), screw-hole and vent tops. The pod's two LED bosses have a 3 mm overhang
where the key opening cuts them (same as v1's cap and the configurator's front posts). The top part is tall: use a brim.

Order for the first prints: **pod** (small: LED Button fit and the snap) > **sign** > **top** > **base** > cover.

## Parts list

| What | Count | Where |
| --- | --- | --- |
| M2.5 x 6 self-tapping (steel) | 4 PicoHub, 4 lid (sides), 2 LED Button, 2 sign-to-pole, 2 sign cover = **14** | pilot holes d2.4 |
| M2.5 x 4 self-tapping | 4 | Display |
| Qwiic / JST-SH 4-pin cable **200 mm** | 1 | PicoHub **J4** > groove > pole > Display (W socket) |
| Qwiic / JST-SH 4-pin cable **100 mm** | 1 | PicoHub **J3** > front gap > LED Button (W socket) |
| rubber feet d10 x 1 mm, self-adhesive | 4 | flat bottom of the base |

## Assembly

1. **Pod:** LED Button into the pod (key through the opening, its W socket at the plug slot), 2x M2.5 x 6 through the PCB.
   Plug the 100 mm cable in.
2. **Display cable:** feed the 200 mm cable from under the lid up the bore and out of the sign window in the pole.
3. **Sign:** Display face down into the sign, 4x M2.5 x 4, plug the cable into its W socket. Sign against the pole (window on
   window), 2x M2.5 x 6 from inside through the left wall into the pole. Cover on, 2x M2.5 x 6.
4. **Base:** Pico 2 W into the PicoHub, hub onto the standoffs (4x M2.5 x 6), USB-C **power** to the back. Display cable into
   **J4**, LED cable into **J3**.
5. Press the pod into the lid from above until it clicks. Lay the Display cable into the groove under the lid, the LED
   cable along the front gap. Put the top part into the tray (it rests on the ledges), 4x M2.5 x 6 through the side walls.

## Numbers you may want to change (top of `build.py`)

`T` height (140), `BW`/`BD` base (86 x 52), `POD_CX`/`POD_CY` button position, `GROOVE_X` cable groove, `WIN2`/`SCREW2_V`
on the pole. The sign and module numbers come from v1's `build.py` and `lib/nk_cad.py`.

## What is checked and what is NOT

Checked by computer (`build.py`, `lib/check_print.py`): every part is one valid, watertight solid; no part touches the
PicoHub, the Pico 2 W (18 mm incl. margin), the Display, the LED Button or the LED plug's way to the front gap; a 6.6 mm
plug fits the bore; the parts do not overlap.

NOT checked (needs a print): the pod snap (0.35 mm bump, 0.15 mm gap) and key travel, the side screws in the 4 mm lid
edge, the cable in the V-groove over the Pico (0.9 mm + 2.5 mm groove), the real height of the parts on the free half
of the PicoHub under the pod (assumed under 13 mm), the USB-C plug through the slot, stability, heat (DEV-146).
