<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Bus Stop Board housing, version 3 "totem"

The third version of the Bus Stop Board housing, modelled on a Geneva (tpg) bus stop: one flat panel (the "totem") runs from
the base to the top, and the noknok Display sits behind a window in its upper face. There is no separate sign box, so
there is no screen frame to see. The base is version 2's base with grip pins; the LED Button sits in a press-fit cup,
centred in front of the totem. Since revision 5 there are **no screws at all**.
Versions 1 ([bus-stop-board](../bus-stop-board/README.md)) and 2 ([bus-stop-board-slim](../bus-stop-board-slim/README.md))
stay as they are. 140 mm tall, base 86 x 52 x 30 mm, totem 56 x 15 x 110 mm. Product: poc `bus-stop-board-v1`.
Standard housing: the colour is the customer's filament.

**Status: designed and checked by computer only (4 Dec 2026, DEV-329). NOTHING IS PRINTED YET.**
Revision 2 (4 Dec 2026, Christopher): totem 6 mm forward towards the base centre (tips back at 26.5 instead of 23.8
degrees), LED Button centred on the base and on the totem (on a pedestal), totem screws with proper head recesses.
Revision 3 (4 Dec 2026, Christopher): "noknok / Bus Stop" engraved below the screen, for a two-colour first layer.
Revision 4 (4 Dec 2026, Christopher): screwless. PicoHub and Display on columns + grip pins (the housing configurator's
print-confirmed pins), the totem and the button cup pushed into the lid by friction, a translucent keycap. Only the 4
lid side screws and the 4 cover screws are left.
Revision 5 (4 Dec 2026, Christopher): no screws at all. The lid clicks into the tray with 4 flexing latches (the
configurator's idea), the cover holds with 4 grip pins; the USB-C power hole is centred exactly on J1.
Revision 6 (8 Dec 2026, first print of base + lid): the base's corners printed open. Cause: v2's outside corner
radius 7.0 against the inside radius 2.5 left only 0.4 mm of wall on the corner diagonal. The base now has an outside
radius of 4.1 (inside 2.5 + wall 1.6), so the wall is 1.6 mm all round. v2's own base still has the thin corners.
Revision 7 (9 Dec 2026, print of the totem + cover): the cover was almost impossible to press on. Its pins used the
PCB-hole numbers (0.10 mm into the ribs), but a printed hole comes out smaller than a drilled one: the cover holes are
now d2.8 (0.05 mm nominal clearance to the ribs, the print's undersize makes the grip) and the pins 3 mm long. The
totem-peg and cup ribs got the same lesson (they now just touch nominally). The LED Button is turned so its cable
leaves the cup at the BACK, between cup and totem, instead of through a slot at the front (Christopher: did not look
good).
Revision 8 (10 Dec 2026, print: pressed hard, the key sometimes stayed down, also with the LED Button in the hand, on
several LED Buttons): the keycap socket was 5.4 mm deep but the MX cross stands only 3.6 mm above the switch housing,
so nothing stopped the cap at its height. Pushed hard, it slid further down the stem and at full travel its d6.0 post
wedged into the housing's opening. Now the socket is 3.0 deep (the cross top bottoms in it, so the cap always seats at
the same height, 0.6 mm above the housing) and the post is d5.5 like a standard MX keycap. Also: skirt-to-rim gap 0.7
(was 0.4), 0.9 mm walls and a 1.2 mm top, so the cap is lighter (about 2.5 g) and lets more light through.
Revision 9 (10 Dec 2026, Christopher): "STOP" lights up on the keycap, like the request button in a real bus. The
letters are cut into the inside of the cap's top (now 1.8 mm) and leave 0.4 mm, so they glow much brighter than the
rest. They sit in the front half (the MX post is in the middle), Lilita One, 20 x 6.5 mm.

![assembled, front, from behind](out/preview_assembly.png)
![cover off: Display and cable inside the totem](out/preview_open_back.png)
![printed with a dark first layer: the engraving shows in the body colour](out/preview_two_colour.png)
![cut at X 0: the button cup in the lid, LED Button on grip pins, keycap over the rim](out/preview_section_button.png)
![cut through the left totem peg: peg in the lid, lid columns clamping the PicoHub on its pins](out/preview_section_peg.png)
![cut through a lid latch: the detent clicked into the window in the side wall](out/preview_section_latch.png)
![keycap: the lit STOP letters, and from below](out/preview_keycap_lit.png)

## Why a full-width totem and not two poles

Both ideas were weighed; the totem wins on every point that matters here:

- **It hides the screen frame completely.** The Display is behind a window in a big flat face that carries on above
  and below it. With two poles the sign is still a box hanging between them, and its 44 mm frame is still visible.
- **The whole panel is the cable channel.** It is hollow (52 x 11.4 mm inside) and open at the bottom over a 33 x 11 mm
  notch in the lid, so a JST plug drops straight through. There is no 8.5 mm bore to thread a cable through, as in v1 and v2.
- **It prints better.** The totem prints face down: the window is a hole in the first layer and every cavity opens
  upward. Two poles 110 mm tall would print upright as thin towers (they wobble at the top, and the wobble shows in
  the print), plus a third part for the sign.
- **Fewer parts and joints:** 5 housing parts + a keycap (v2: 5, v1: 6), and the sign-to-pole joint (v1/v2's weakest point) is gone.
- It is the shape on the real tpg stops, so it reads as "bus stop" right away.

Downside: the totem cannot stand in the middle of the base, because the button needs the front half; its weight sits
behind the centre (see "Stability").

## Parts (all in `out/`, STL in print pose, STEP after `python bus-stop-board-totem/build.py`)

| File | Print | Notes |
| --- | --- | --- |
| `bus-stop-board-totem_base.stl` | 1x, as is (floor down) | v2's tray (same code, but outside corner radius 4.1 instead of 7.0 so the corners are 1.6 mm thick: 86 x 52 x 30, 7.5 mm plug gap in front, side vents, ledges for the lid). The 4 hub standoffs carry **grip pins** instead of screw holes. **4 latch windows** in the side walls (gable top) instead of screw holes. **USB-C hole** 12.8 x 6.8 with round ends, centred exactly on J1 (X -28.0, Z 8.73) |
| `bus-stop-board-totem_lid.stl` | 1x, **top down** (as in the STL) | Flat lid inside the tray walls (82 x 48 x 4), smooth top. **4 columns** underneath press the PicoHub onto its pins. **2 ribbed holes** for the totem pegs, a **chamfered hole** for the button cup, an opening from its back edge to the totem's notch for the LED cable. Cable notch (33 x 11) under the totem, cable channel 6 x 2.5 mm in its underside to the front gap, outlet grille. **4 flexing latches** (arms 8 x 1.2 x 10.5 under the side edges, 45 degree detents) click into the tray's windows |
| `bus-stop-board-totem_totem.stl` | 1x, **face down** | The panel 56 x 110 x 13.4, open at the back and at the bottom. Display window 37.5 x 18.4 (same as v1/v2), 4 Display columns with **grip pins**, 2 cover bosses at the top, 2 corner blocks at the bottom (d2.5 holes for the cover pins) with a **peg** underneath (7 x 12.4 x 3.8) that pushes into the lid. "noknok" (Lilita One 14) and "Bus Stop" (10) engraved 1.2 mm deep below the screen |
| `bus-stop-board-totem_cover.stl` | 1x, as is (outside down) | Back cover 56 x 110 x 1.6. **4 columns** press the Display onto its pins. **4 grip pins** (3 mm long) into d2.8 holes in the totem's bosses, a pry notch at the top edge, 5 chimney slots |
| `bus-stop-board-totem_pedestal.stl` | 1x, **upright** (floor down, as in the STL) | The button **cup** (Christopher's sketch): 22.8 square in the lid, 24.8 above it, rim 8.4 above the lid, open at the top. Floor with **2 columns + grip pins** for the LED Button, a 45 degree shoulder that seats in the lid's chamfer, 6 crush ribs, a plug slot (gable top) in the back wall, toward the totem |
| `bus-stop-board-totem_keycap.stl` | 1x, top down, **translucent** filament | 28 x 28 cap on the Cherry MX stem. The cross is the print-proven one from `../../mushroom-caps/` (Christopher's cheese keycap V2), but only 3.0 deep in a d5.5 post (r8), so the cap seats at one height. **STOP** cut into the inside of the top, 0.4 mm skin left over the letters: they glow (r9). Its skirt hangs 1.8 mm over the cup rim, 0.7 mm clear of it |

**Design notes**
- The **Display window is centred** on the panel; the Display's W socket is on the left, with 6.2 mm for the plug.
  There is a 14 mm "header" above the screen (room for a logo sticker, like the red tpg header).
- **Engraved text below the screen:** "noknok" in Lilita One (the wordmark font) and "Bus Stop" below it, centred
  between the screen window and the pedestal. The letters are cut as a 45 degree V, one 0.2 mm step per layer, each step
  0.2 mm narrower. Printed face down, no layer has to bridge across a letter stroke: every step is a 45 degree overhang,
  and the widest flat spot left at the bottom of the V is 0.73 mm (thick strokes; `lib/check_floors.py`).
- **Chimney:** the lid notch opens the base into the totem, and the cover has 5 slots at the top. Warm air from the
  PicoHub can rise through the panel and out at the top, on top of v2's side inlets and lid grille.
- **Screwless, the housing configurator way:** a board rests on columns; a **grip pin** (d2.3, as long as the PCB is
  thick, 3 crush ribs that reach 0.10 mm into the d2.5 hole) goes through each M2.5 hole, and a column from the other
  part presses the board down. Same numbers as the configurator's `gripPeg` (print-confirmed 17 Nov 2026; 0.15 mm was
  too hard). PicoHub: pins on the base standoffs, columns from the lid. Display: pins on the totem, columns from the cover.
- **LED Button without screws, although the Pico is below it:** it is not mounted from below any more. It sits in a
  cup, on two columns with grip pins on the cup's floor, and is **pushed on from above** like a keyboard switch into a
  keyboard. Pressing the key pushes the board further onto its pins. The cup's floor is 0.5 mm above the Pico envelope.
- **Friction fits** (totem pegs, cup): hole 0.1 mm per side larger than the peg, crush ribs 0.6 wide that just touch it
  nominally (r7; a printed hole comes out undersize, which makes the grip; the 0.10 mm of the PCB pins is too hard in
  plastic), stopping 0.4 mm before the entry so the part starts straight. The totem
  pegs are flush with its face (they lie on the bed when printed) and leave a 0.8 / 1 mm shoulder at the sides and the
  back, which sits on the lid. The cup's 45 degree shoulder sits in a 45 degree chamfer at the top of its lid hole.
- **No screws at all (r5).** Lid to tray: 4 flexing arms hang from the lid's side edges; their detents click into
  windows in the side walls, the way the housing configurator's covers close. Both detent faces are 45 degrees (they
  print without a ledge in the lid's top-down pose), so the lid clicks in and holds, and a firm pull or pushing the 4
  detents in through the windows (a pen tip) opens it. The arm bends 0.6 mm (about 1.3 % strain in PLA). Cover to totem:
  the 4 old screw places are now grip pins (4 mm long, the configurator's 0.10 mm ribs) in d2.5 holes; lift it off at
  the notch at the top.
- **USB-C power hole:** centred exactly on J1 (HRO TYPE-C-31-M-12 on the PCB top: centre 1.63 above the PCB). It is
  sized for the cable's overmold (12.4 x 6.4 + 0.2), not for the receptacle: the receptacle's mouth is 0.5 mm inside the
  back wall, which is 1.6 thick, so a receptacle-sized hole would stop the overmold 2.1 mm before the plug seats.
- **The LED Button's cable way** (r7: at the back): its plug sits under the board, at the height of the lid itself
  (Z 27-30), and sticks out 4 mm past the board edge, so it passes through a slot in the cup's back wall and an opening
  in the lid between the cup and the totem. From above only the 0.6 mm between keycap and totem shows. The cable runs
  under the totem's front wall into its notch, then forward in the lid channel together with the Display cable.
- **Both cables stay on bus A**, as in v2: the Display goes to J4, the LED Button to J3. Both run forward in the lid channel to
  the front gap.
- Every bed edge is a 45 degree chamfer blended with a radius; every cavity opens upward in its print pose.

## Printing (Bambu Lab X1 Carbon)

PLA, 0.4 mm nozzle, 0.2 mm layers, 3-4 wall loops, 15 % infill, **no supports** in the pose of the STL.
Overhang check (`lib/check_print.py`), every patch inspected:

| Part | What overhangs | OK because |
| --- | --- | --- |
| totem | the 0.2 mm steps of the engraved text (check_print counts them as about 370 mm2 of "overhang") | the text steps are a 45 degree V, widest flat spot 0.73 mm (`lib/check_floors.py`) |
| lid | the 4 latch detents (exactly 45 degrees, check_print counts them); the lower ends of the crush ribs (0.6 x 0.2) | 45 degrees; tiny |
| cover | nothing | |
| pedestal | the 45 degree shoulder (exactly 45, check_print counts it); the lower ends of the crush ribs (0.6 x 0.2) | 45 degrees; tiny |
| keycap | the lead-in of the MX cross (0.35 mm) | as the printed mushroom stems |
| base | the round top of the USB-C hole (10.9 mm, a smaller arc than v2's 15 mm flat bridge), v2's vent tops; latch windows have a 45 degree gable | short arc / as v2 |

The totem and the cover lie flat (110 mm long, 13.4 and 1.6 mm high): no brim needed, and nothing tall to wobble.

**Two colours for the text (totem only):** the face lies on the bed, so the first layer IS the face. Print the first
layer in one colour and the rest in another: the face takes the first colour and the engraved letters show the second.
In Bambu Studio: slice, then on the layer slider right-click layer 2 (0.2-0.4 mm) > "Add color change" (with an AMS) or
"Add pause" (swap the filament by hand). The first layer must be 0.2 mm. A dark first colour over a light body works
best: one 0.2 mm layer of a light colour lets a dark body show through. The rounded front edge then shows a thin frame
in the body colour too (the chamfer starts above the first layer).

Order for the first prints: **pedestal + keycap** (small: grip pins, key travel, cup in a test piece of lid) > **lid** (cup
and totem friction) > **totem** (Display window and pins against a real Display) > **cover** > base. v2's printed base
does NOT fit any more (it has screw holes, v3 needs the pins).

## Parts list

| What | Count | Where |
| --- | --- | --- |
| Screws | **none** | |
| Qwiic / JST-SH 4-pin cable **200 mm** | 1 | PicoHub **J4** > channel under the lid > lid notch > up the totem > Display (W socket) |
| Qwiic / JST-SH 4-pin cable **200 mm** | 1 | PicoHub **J3** > front gap > lid channel > under the totem > lid opening behind the cup > LED Button (W socket) |
| rubber feet d10 x 1 mm, self-adhesive | 4 | flat bottom of the base |

## Assembly

1. **Display:** plug the 200 mm cable into its W socket. Face down into the totem (glass into the window), holes over
   the 4 pins, press it down evenly. Lay the cable down the left column, across above the corner block and out of the
   open bottom (see the picture above).
2. **Cover:** press it on (4 pins into the totem's bosses). Its 4 columns now hold the Display.
3. **Totem into the lid:** cable through the notch, then push the two pegs into their holes until the totem sits flat.
4. **Button:** plug the second 200 mm cable into the LED Button's W socket. Lead it out through the slot in the cup's
   back wall, then push the LED Button onto the 2 pins in the cup (switch up). Push the keycap onto the switch. Feed the
   cable down through the opening behind the cup hole, then press the cup into the lid from the top.
5. **Base:** Pico 2 W into the PicoHub, hub onto the 4 pins (USB-C **power** to the back). Lay the Display cable into
   the channel under the lid and plug it into **J4**; the LED cable runs in the same channel and goes into **J3**. Push the lid into the tray until
   the 4 latches click (its 4 columns land on the hub corners and hold it).
   To take it apart: push the 4 detents in through the side windows (a pen tip) and lift the lid; the cover lifts off at
   its top notch; the boards pull off their pins by hand.

## Numbers you may want to change (top of `build.py`)

`TW` totem width (56), `TY0` totem position (31), `TH` follows from `T` (140), `DV` screen height (14 mm header),
`PX`/`PY` button position, `CUP_*`, `RIM_TOP`, `CAP_*` cup and keycap, `FIT_CLR`/`RIB_*` friction fits, `LATCH_*` lid latches (`LATCH_BITE` = how
hard they hold), `COVER_PIN`, `USB_HOLE_*`, `TEXT` (text, size, height) and `TEXT_D` (1.2) for the engraving, `NOTCH_X` / `GROOVE_X` cable notch and channel. The base and module numbers
come from v2's `build.py` (imported: if v2's tray changes, v3's base changes with it), v1's `build.py`, `lib/nk_cad.py`
(`grip_pin`, the configurator's pin) and `../../mushroom-caps/build.py` (MX socket).

## What is checked and what is NOT

Checked by computer (`build.py`, `lib/check_print.py`): every part is one valid, watertight solid. No part touches the
PicoHub, the Pico 2 W, the Display, the Display's W plug, the LED Button or its plug. A 20 x 7.5
mm cable path from the lid notch up into the totem, a 5 x 2.2 mm cable in the lid channel and the LED cable's 4 x 2 mm way from
the cup's back slot under the totem to that channel are free. The MX switch housing is clear of the keycap, and at full press (4 mm) the keycap touches neither the
cup, the lid nor the totem (skirt 2.6 mm above the lid). The parts do not overlap (since r7 the friction ribs just touch
nominally; the grip pins in the boards' holes bite 0.10 mm, as in the configurator). Columns and pins stand only on the boards' M2.5 holes (keep-out d4.4). A USB-C plug (shell 8.4 x 2.6) and a
12.4 x 6.4 overmold up to the back wall's inside face pass the USB-C hole. The latch detents sit in their windows
without touching the tray. The engraved text leaves no
flat spot wider than 0.73 mm (`lib/check_floors.py`, 0.025 mm raster per layer).

## Stability

Centre of mass from the part volumes (PLA, solid) plus the electronics (hub + Pico 20 g, Display 4 g, LED Button 4 g),
about 104 g in all. The angle is how far it can lean before it falls over:

| Version | Centre of mass from the back edge / height | Tips backwards at | Tips forwards at |
| --- | --- | --- | --- |
| v2 slim | 24.5 / 46.5 mm | 27.8 deg | 30.6 deg |
| v3 revision 1 (totem flush at the back) | 18.9 / 42.8 mm | 23.8 deg | 37.7 deg |
| **v3 revision 2/3** (totem 6 mm forward) | 21.4 / 42.9 mm | **26.5 deg** | 35.5 deg |

Revisions 4 and 5 were not recalculated: about 3 g more in front (cup + keycap instead of the pedestal), 18 screws
less (about 9 g, mostly low in the base), so it tips back about the same.

The totem cannot move further forward without moving the button off-centre. If it still falls too easily, weight in
the base helps most (v1's ballast block idea).

NOT checked (needs a print):
- **Stability** in real life (the table above is a calculation). Push it gently from the front and see.
- **The friction fits.** Totem pegs (3.8 mm deep): does the totem stay when you lift the whole thing by it? If not, add
  0.05 mm to `RIB_PROUD`, or glue. The cup: firm, but can you still pull it out (a fingernail under the rim)?
- **The LED Button on 2 pins only** (it has 2 holes, diagonal). Pressing is fine (it pushes onto the pins); pulling the
  keycap off may pull the board off its pins too. Hold the board through the cup's front slot, or accept it.
- The 28 mm keycap on one MX stem: does it wobble or tilt at the corners?
- The STOP letters: bright enough through 0.4 mm? Clear (natural) PETG or PLA works best; in a coloured filament
  the letters glow in that colour. Brighter: `STOP_SKIN` 0.2 (one layer: fragile).
- **The lid latches:** do they click in and hold against the 4 hub columns, and can you open them with a pen tip?
  If they hold too little, raise `LATCH_BITE` (0.6) to 0.8; too hard, 0.4.
- **The cover pins** (d2.8 holes since r7): firm enough, and can you lift the cover at the notch? Tighter: `COVER_HOLE`
  2.7; looser: 2.9.
- **Two cables in the lid channel** (6 x 2.5): Qwiic cables are about 2 mm thick; check both lie flat in it.
- The USB-C hole against your real power cable (overmolds vary; 12.4 x 6.4 is a common size).
- The cup floor 0.5 mm above the Pico envelope: check with the real Pico 2 W and its headers.
- The cable in the lid channel over the Pico (0.9 mm above the Pico envelope + 2.5 mm channel, same idea as v2's groove).
- The lid is thin over the channel (1.5 mm): its two halves are held together by the totem pegs and the latches.
  Fine once assembled; handle the loose lid with care.
- The Display glass offset (`verified: false`, same as v1/v2).
- The LED plug overhang (assumed 4 mm beyond the PCB edge; the tray wall is 0.8 mm beyond that).
- Whether the chimney actually helps with heat (DEV-146).
- How the engraving looks: the 0.73 mm floors, the colour change, and whether a light first layer is opaque enough.
