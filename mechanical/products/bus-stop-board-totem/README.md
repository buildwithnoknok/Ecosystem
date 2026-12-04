<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Bus Stop Board housing, version 3 "totem"

The third version of the Bus Stop Board housing, modelled on a Geneva (tpg) bus stop: one flat panel (the "totem") runs from
the base to the top, and the noknok Display sits behind a window in its upper face. There is no separate sign box, so
there is no screen frame to see. The base is version 2's base, unchanged.
Versions 1 ([bus-stop-board](../bus-stop-board/README.md)) and 2 ([bus-stop-board-slim](../bus-stop-board-slim/README.md))
stay as they are. 140 mm tall, base 86 x 52 x 30 mm, totem 56 x 15 x 110 mm. Product: poc `bus-stop-board-v1`.
Standard housing: the colour is the customer's filament.

**Status: designed and checked by computer only (4 Dec 2026, DEV-329). NOTHING IS PRINTED YET.**

![assembled, front, from behind](out/preview_assembly.png)
![cover off: Display and cable inside the totem](out/preview_open_back.png)

## Why a full-width totem and not two poles

Both ideas were weighed; the totem wins on every point that matters here:

- **It hides the screen frame completely.** The Display is behind a window in a big flat face that carries on above
  and below it. With two poles the sign is still a box hanging between them, and its 44 mm frame is still visible.
- **The whole panel is the cable channel.** It is hollow (52 x 11.4 mm inside) and open at the bottom over a 31 x 11 mm
  notch in the lid, so a JST plug drops straight through. There is no 8.5 mm bore to thread a cable through, as in v1 and v2.
- **It prints better.** The totem prints face down: the window is a hole in the first layer and every cavity opens
  upward. Two poles 110 mm tall would print upright as thin towers (they wobble at the top, and the wobble shows in
  the print), plus a third part for the sign.
- **Fewer parts and joints:** 5 parts (v2: 5, v1: 6), and the sign-to-pole joint (v1/v2's weakest point) is gone.
- It is the shape on the real tpg stops, so it reads as "bus stop" right away.

Downside: the totem stands at the back of the base, so the weight sits further back than in v2 (see "NOT checked").

## Parts (all in `out/`, STL in print pose, STEP after `python bus-stop-board-totem/build.py`)

| File | Print | Notes |
| --- | --- | --- |
| `bus-stop-board-totem_base.stl` | 1x, as is (floor down) | **v2's base, unchanged** (same code): tray 86 x 52 x 30, 4 hub standoffs, 7.5 mm plug gap in front, USB-C power slot at the back, side vents, ledges for the lid, 4 side screws |
| `bus-stop-board-totem_lid.stl` | 1x, **top down** (as in the STL) | Flat lid inside the tray walls (82 x 48 x 4). Printed top down, so its top surface is smooth and the two countersinks for the totem screws open upward. Cable notch (31 x 11) under the totem, a cable channel 6 x 2.5 mm in its underside from the notch to the front gap (it opens upward in the print pose, so no bridge), button pod opening, outlet grille |
| `bus-stop-board-totem_totem.stl` | 1x, **face down** | The panel 56 x 110 x 13.4, open at the back and at the bottom. Display window 37.5 x 18.4 (same as v1/v2), 4 Display bosses, 2 cover bosses at the top, 2 corner blocks at the bottom (lid screw from below + cover screw from behind) |
| `bus-stop-board-totem_cover.stl` | 1x, as is (outside down) | Back cover 56 x 110 x 1.6, flush with the back of the base. 4 countersunk screws, 5 chimney slots at the top |
| `bus-stop-board-totem_pod.stl` | 1x, top down | **v2's LED Button pod, unchanged**; in v3 it sits 4.6 mm further forward in the lid (left, in front of the totem) |

**Design notes**
- The **Display window is centred** on the panel; the Display's W socket is on the left, with 6.2 mm for the plug.
  There is a 14 mm "header" above the screen (room for a logo sticker, like the red tpg header).
- **Chimney:** the lid notch opens the base into the totem, and the cover has 5 slots at the top. Warm air from the
  PicoHub can rise through the panel and out at the top, on top of v2's side inlets and lid grille.
- **Both cables stay on bus A**, as in v2: the Display goes to J4, the LED Button to J3.
- Every bed edge is a 45 degree chamfer blended with a radius; every cavity opens upward in its print pose.

## Printing (Bambu Lab X1 Carbon)

PLA, 0.4 mm nozzle, 0.2 mm layers, 3-4 wall loops, 15 % infill, **no supports** in the pose of the STL.
Overhang check (`lib/check_print.py`), every patch inspected:

| Part | What overhangs | OK because |
| --- | --- | --- |
| totem | the tops of the 2 lid-screw pilots (d2.4, 8 mm long, horizontal in the print pose) | screw-hole tops |
| lid | the tops of the 4 side-screw pilots (d2.4, 5 mm) | screw-hole tops |
| cover | nothing | |
| base, pod | the same as v2: USB slot (15 mm bridge), vent tops, the pod's LED bosses where the key opening cuts them (3 mm) | unchanged v2 parts |

The totem and the cover lie flat (110 mm long, 13.4 and 1.6 mm high): no brim needed, and nothing tall to wobble.

Order for the first prints: **totem** (the Display window and fit against a real Display) > **lid** + **pod** > **cover** > base.
If you already printed v2's base or pod, reuse them: they are the same parts.

## Parts list

| What | Count | Where |
| --- | --- | --- |
| M2.5 x 6 self-tapping (steel) | 4 PicoHub, 4 lid (sides), 2 totem to lid (from below), 4 cover, 2 LED Button = **16** | pilot holes d2.4 |
| M2.5 x 4 self-tapping | 4 | Display |
| Qwiic / JST-SH 4-pin cable **200 mm** | 1 | PicoHub **J4** > channel under the lid > lid notch > up the totem > Display (W socket) |
| Qwiic / JST-SH 4-pin cable **100 mm** | 1 | PicoHub **J3** > front gap > LED Button (W socket) |
| rubber feet d10 x 1 mm, self-adhesive | 4 | flat bottom of the base |

## Assembly

1. **Display:** face down into the totem (glass into the window), 4x M2.5 x 4. Plug the 200 mm cable into its W socket
   and lay it down the left column, across above the corner block and out of the open bottom (see the picture above).
2. **Totem on the lid:** stand the totem on the lid, with its back flush with the lid's back edge and the cable through
   the notch. Then 2x M2.5 x 6 from under the lid into the corner blocks.
3. **Cover:** 4x M2.5 x 6 into the totem.
4. **Pod:** LED Button into the pod (2x M2.5 x 6), plug in the 100 mm cable, then press the pod into the lid until it clicks.
5. **Base:** Pico 2 W into the PicoHub, hub onto the standoffs (4x M2.5 x 6), USB-C **power** to the back. Lay the Display
   cable into the channel under the lid (it comes out at the front, right of centre) and plug it into **J4**; the LED
   cable goes into **J3**. Put the lid into the tray (it rests on the ledges), then 4x M2.5 x 6 through the side walls.

## Numbers you may want to change (top of `build.py`)

`TW` totem width (56), `TH` follows from `T` (140), `DV` screen height (14 mm header), `POD_CY` button position,
`NOTCH_X` / `GROOVE_X` cable notch and channel. The base, pod and module numbers come from v2's `build.py`, v1's `build.py` and `lib/nk_cad.py`.
Note: `build.py` imports v2 and sets `v2.POD_CY` before it builds the pod; if v2's pod changes, v3 changes with it.

## What is checked and what is NOT

Checked by computer (`build.py`, `lib/check_print.py`): every part is one valid, watertight solid. No part touches the
PicoHub, the Pico 2 W, the Display, the Display's W plug, the LED Button or its plug's way to the front gap. A 20 x 7.5
mm cable path from the lid notch up into the totem, and a 5 x 2.2 mm cable in the lid channel, are free. The parts do not overlap.

NOT checked (needs a print):
- **Stability:** the totem stands at the back, so the centre of mass is further back than in v2. Push it from the
  front and see; v1's ballast idea can go under this base if needed.
- Screw bite of the 2 totem screws (lid 4 mm with a countersink, then about 3.6 mm into the block).
- The cable in the lid channel over the Pico (0.9 mm above the Pico envelope + 2.5 mm channel, same idea as v2's groove).
- The lid is thin over the channel (1.5 mm): its two halves are held together by the totem screws and the side screws.
  Fine once assembled; handle the loose lid with care.
- The Display glass offset (`verified: false`, same as v1/v2). The pod snap, as in v2.
- Whether the chimney actually helps with heat (DEV-146).
