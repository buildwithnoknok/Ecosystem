<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Bus Stop Board housing, version 3 "totem"

The third version of the Bus Stop Board housing, modelled on a Geneva (tpg) bus stop: one flat panel (the "totem") runs from
the base to the top, and the noknok Display sits behind a window in its upper face. There is no separate sign box, so
there is no screen frame to see. The base is version 2's base, unchanged; the LED Button stands on a small pedestal,
centred in front of the totem.
Versions 1 ([bus-stop-board](../bus-stop-board/README.md)) and 2 ([bus-stop-board-slim](../bus-stop-board-slim/README.md))
stay as they are. 140 mm tall, base 86 x 52 x 30 mm, totem 56 x 15 x 110 mm. Product: poc `bus-stop-board-v1`.
Standard housing: the colour is the customer's filament.

**Status: designed and checked by computer only (4 Dec 2026, DEV-329). NOTHING IS PRINTED YET.**
Revision 2 (4 Dec 2026, Christopher): totem 6 mm forward towards the base centre (tips back at 26.5 instead of 23.8
degrees), LED Button centred on the base and on the totem (on a pedestal), totem screws with proper head recesses.
Revision 3 (4 Dec 2026, Christopher): "noknok / Bus Stop" engraved below the screen, for a two-colour first layer.

![assembled, front, from behind](out/preview_assembly.png)
![cover off: Display and cable inside the totem](out/preview_open_back.png)
![printed with a dark first layer: the engraving shows in the body colour](out/preview_two_colour.png)

## Why a full-width totem and not two poles

Both ideas were weighed; the totem wins on every point that matters here:

- **It hides the screen frame completely.** The Display is behind a window in a big flat face that carries on above
  and below it. With two poles the sign is still a box hanging between them, and its 44 mm frame is still visible.
- **The whole panel is the cable channel.** It is hollow (52 x 11.4 mm inside) and open at the bottom over a 33 x 11 mm
  notch in the lid, so a JST plug drops straight through. There is no 8.5 mm bore to thread a cable through, as in v1 and v2.
- **It prints better.** The totem prints face down: the window is a hole in the first layer and every cavity opens
  upward. Two poles 110 mm tall would print upright as thin towers (they wobble at the top, and the wobble shows in
  the print), plus a third part for the sign.
- **Fewer parts and joints:** 5 parts (v2: 5, v1: 6), and the sign-to-pole joint (v1/v2's weakest point) is gone.
- It is the shape on the real tpg stops, so it reads as "bus stop" right away.

Downside: the totem cannot stand in the middle of the base, because the button needs the front half; its weight sits
behind the centre (see "Stability").

## Parts (all in `out/`, STL in print pose, STEP after `python bus-stop-board-totem/build.py`)

| File | Print | Notes |
| --- | --- | --- |
| `bus-stop-board-totem_base.stl` | 1x, as is (floor down) | **v2's base, unchanged** (same code): tray 86 x 52 x 30, 4 hub standoffs, 7.5 mm plug gap in front, USB-C power slot at the back, side vents, ledges for the lid, 4 side screws |
| `bus-stop-board-totem_lid.stl` | 1x, **top down** (as in the STL) | Flat lid inside the tray walls (82 x 48 x 4). Printed top down, so its top surface is smooth and the two head recesses for the totem screws open upward. Cable notch (33 x 11) under the totem, a cable channel 6 x 2.5 mm in its underside from the notch to the front gap (it opens upward in the print pose, so no bridge), pedestal opening, outlet grille |
| `bus-stop-board-totem_totem.stl` | 1x, **face down** | The panel 56 x 110 x 13.4, open at the back and at the bottom. Display window 37.5 x 18.4 (same as v1/v2), 4 Display bosses, 2 cover bosses at the top, 2 corner blocks at the bottom (lid screw from below + cover screw from behind). "noknok" (Lilita One 14, 44 mm wide) and "Bus Stop" (10) engraved 1.2 mm deep below the screen |
| `bus-stop-board-totem_cover.stl` | 1x, as is (outside down) | Back cover 56 x 110 x 1.6. 4 countersunk screws, 5 chimney slots at the top |
| `bus-stop-board-totem_pedestal.stl` | 1x, top down | LED Button housing 26.6 x 26.6, standing 5.7 mm proud of the lid, centred on the base and on the totem. Key opening 16.4 x 16.2 in a 1.2 mm plate, 2 LED bosses, a skirt that sits in the lid with v2's 0.35 mm snap bumps, a plug slot in the skirt's front wall |

**Design notes**
- The **Display window is centred** on the panel; the Display's W socket is on the left, with 6.2 mm for the plug.
  There is a 14 mm "header" above the screen (room for a logo sticker, like the red tpg header).
- **Engraved text below the screen:** "noknok" in Lilita One (the wordmark font) and "Bus Stop" below it, centred
  between the screen window and the pedestal. The letters are cut as a 45 degree V, one 0.2 mm step per layer, each step
  0.2 mm narrower. Printed face down, no layer has to bridge across a letter stroke: every step is a 45 degree overhang,
  and the widest flat spot left at the bottom of the V is 0.73 mm (thick strokes; `lib/check_floors.py`).
- **Chimney:** the lid notch opens the base into the totem, and the cover has 5 slots at the top. Warm air from the
  PicoHub can rise through the panel and out at the top, on top of v2's side inlets and lid grille.
- **Why the button stands on a pedestal:** centred on the base (X = 0), the LED Button is over the Pico 2 W. In v2's
  flush pod its underside parts would hit the Pico envelope by about 4 mm. Raising it 4.5 mm leaves 0.3 mm above the
  envelope (which already includes a margin). The pedestal also makes the button easier to find and press.
- **Both cables stay on bus A**, as in v2: the Display goes to J4, the LED Button to J3. The LED cable leaves the
  pedestal through its skirt slot and drops straight into the front gap.
- Every bed edge is a 45 degree chamfer blended with a radius; every cavity opens upward in its print pose.

## Printing (Bambu Lab X1 Carbon)

PLA, 0.4 mm nozzle, 0.2 mm layers, 3-4 wall loops, 15 % infill, **no supports** in the pose of the STL.
Overhang check (`lib/check_print.py`), every patch inspected:

| Part | What overhangs | OK because |
| --- | --- | --- |
| totem | the tops of the 2 lid-screw pilots (d2.4, 8 mm long, horizontal in the print pose); the 0.2 mm steps of the engraved text (check_print counts them as about 370 mm2 of "overhang") | screw-hole tops; the text steps are a 45 degree V, widest flat spot 0.73 mm (`lib/check_floors.py`) |
| lid | the tops of the 4 side-screw pilots (d2.4, 5 mm); the head recesses open upward | screw-hole tops |
| cover | nothing | |
| pedestal | the 2 LED bosses where the key opening cuts them (3 mm) and the 2 snap bumps (0.4 mm) | same as v2's pod |
| base | the same as v2: USB slot (15 mm bridge), vent tops | unchanged v2 part |

The totem and the cover lie flat (110 mm long, 13.4 and 1.6 mm high): no brim needed, and nothing tall to wobble.

**Two colours for the text (totem only):** the face lies on the bed, so the first layer IS the face. Print the first
layer in one colour and the rest in another: the face takes the first colour and the engraved letters show the second.
In Bambu Studio: slice, then on the layer slider right-click layer 2 (0.2-0.4 mm) > "Add color change" (with an AMS) or
"Add pause" (swap the filament by hand). The first layer must be 0.2 mm. A dark first colour over a light body works
best: one 0.2 mm layer of a light colour lets a dark body show through. The rounded front edge then shows a thin frame
in the body colour too (the chamfer starts above the first layer).

Order for the first prints: **pedestal** (small: LED Button fit, key travel, snap) > **totem** (the Display window against
a real Display) > **lid** > **cover** > base. If you already printed v2's base, reuse it: it is the same part.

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
2. **Totem on the lid:** stand the totem on the lid over the notch, with the cable through the notch. Then 2x M2.5 x 6
   from under the lid into the corner blocks; the heads sink into the recesses.
3. **Cover:** 4x M2.5 x 6 into the totem.
4. **Pedestal:** LED Button into the pedestal (key through the opening, its W socket at the skirt slot), 2x M2.5 x 6.
   Plug in the 100 mm cable, lead it out of the slot, then press the pedestal into the lid until it clicks.
5. **Base:** Pico 2 W into the PicoHub, hub onto the standoffs (4x M2.5 x 6), USB-C **power** to the back. Lay the Display
   cable into the channel under the lid (it comes out at the front, right of centre) and plug it into **J4**; the LED
   cable goes into **J3**. Put the lid into the tray (it rests on the ledges), then 4x M2.5 x 6 through the side walls.

## Numbers you may want to change (top of `build.py`)

`TW` totem width (56), `TY0` totem position (31), `TH` follows from `T` (140), `DV` screen height (14 mm header),
`PX`/`PY`/`RAISE` button position and height, `TEXT` (text, size, height) and `TEXT_D` (1.2) for the engraving, `NOTCH_X` / `GROOVE_X` cable notch and channel. The base and module numbers
come from v2's `build.py` (imported: if v2's tray changes, v3's base changes with it), v1's `build.py` and `lib/nk_cad.py`.

## What is checked and what is NOT

Checked by computer (`build.py`, `lib/check_print.py`): every part is one valid, watertight solid. No part touches the
PicoHub, the Pico 2 W, the Display, the Display's W plug, the LED Button or its plug's way to the front gap. A 20 x 7.5
mm cable path from the lid notch up into the totem, a 5 x 2.2 mm cable in the lid channel and the LED cable's drop into the
front gap are free. The totem screw heads sit inside the lid. The parts do not overlap. The engraved text leaves no
flat spot wider than 0.73 mm (`lib/check_floors.py`, 0.025 mm raster per layer).

## Stability

Centre of mass from the part volumes (PLA, solid) plus the electronics (hub + Pico 20 g, Display 4 g, LED Button 4 g),
about 104 g in all. The angle is how far it can lean before it falls over:

| Version | Centre of mass from the back edge / height | Tips backwards at | Tips forwards at |
| --- | --- | --- | --- |
| v2 slim | 24.5 / 46.5 mm | 27.8 deg | 30.6 deg |
| v3 revision 1 (totem flush at the back) | 18.9 / 42.8 mm | 23.8 deg | 37.7 deg |
| **v3 now** (totem 6 mm forward) | 21.4 / 42.9 mm | **26.5 deg** | 35.5 deg |

The totem cannot move further forward without moving the button off-centre. If it still falls too easily, weight in
the base helps most (v1's ballast block idea).

NOT checked (needs a print):
- **Stability** in real life (the table above is a calculation). Push it gently from the front and see.
- Screw bite of the 2 totem screws (head about 2.3 mm up in the 4 mm lid, then about 4.2 mm into the block).
- The LED Button parts 0.3 mm above the Pico envelope: check with the real Pico 2 W and its headers.
- The cable in the lid channel over the Pico (0.9 mm above the Pico envelope + 2.5 mm channel, same idea as v2's groove).
- The lid is thin over the channel (1.5 mm): its two halves are held together by the totem screws and the side screws.
  Fine once assembled; handle the loose lid with care.
- The Display glass offset (`verified: false`, same as v1/v2). The pedestal snap (v2's bump, not printed yet).
- Whether the chimney actually helps with heat (DEV-146).
- How the engraving looks: the 0.73 mm floors, the colour change, and whether a light first layer is opaque enough.
