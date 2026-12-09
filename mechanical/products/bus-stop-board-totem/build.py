# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Bus Stop Board, version 3 "totem": one flat panel from the base to the top, like a Geneva (tpg) stop sign.

    python bus-stop-board-totem/build.py   # writes bus-stop-board-totem/out/*.step, *.stl

Versions 1 (`../bus-stop-board/`) and 2 (`../bus-stop-board-slim/`) stay as they are. This file reuses v2's base tray
unchanged and v1's helpers.
Needs: pip install cadquery trimesh numpy matplotlib   (Python 3.12)

World frame: X right, Y away from the viewer, Z up (you look from -Y). Parts:
  base     - v2's tray: 86 x 52 x 30, PicoHub turned 180 deg (USB-C power at the back, Qwiic bus A in front). r4: the
             PicoHub sits on grip pins (housing configurator pins) instead of screws. r5: latch windows instead of
             side screws, USB-C hole centred on J1. NO SCREWS anywhere since r5.
  lid      - flat lid inside the tray walls, printed TOP DOWN (smooth top; every recess opens upward). Four columns
             under it clamp the PicoHub onto its pins; 4 flexing latches click it into the tray. Holds the totem (2 friction pegs in ribbed holes) and the button
             cup (press fit), the outlet grille, a cable notch and channel.
  totem    - the panel: 56 wide, 15 deep, 110 tall, standing on the lid, Y 31-46 (r2: moved 6 mm forward for
             stability; r1 stood flush with the back of the base). Hollow shell open at the back and at the bottom; the noknok Display sits behind a
             window in its upper face, so there is no separate sign and no frame to see. "noknok / Bus Stop" is
             engraved below the screen (45 deg V, no bridges; print the first layer in another colour). Prints FACE DOWN.
             r4: the Display sits on grip pins; two pegs under the corner blocks push into the lid (no screws).
  cover    - back cover of the totem, flat, chimney slots at the top, 4 columns that clamp the Display onto its pins,
             4 grip pins into the totem (r5, no screws).
  pedestal - r4: a press-fit cup for the LED Button (Christopher's sketch, 4 Dec 2026): open at the top, floor with two
             columns + grip pins. The LED Button is pushed onto the pins FROM ABOVE, so no screws and no columns from
             below (the Pico is under it). The cup pushes into a chamfered lid hole (45 deg shoulder, crush ribs).
  keycap   - translucent cap on the Cherry MX stem; its skirt hangs over the cup rim.

Cable: PicoHub J4 (bus A, front) -> channel in the lid underside, over the Pico -> up through the lid notch
-> inside the totem -> Display W socket. LED Button W socket (r7: facing the totem) -> slot in the cup's back wall
-> lid opening behind the cup, under the totem's front wall -> totem
notch -> the same lid channel as the Display cable, forward -> front gap -> J3.
"""
import os, sys, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "lib"))
import cadquery as cq
from nk_cad import (box, cyl, union, to_mesh, volume, engrave, grip_pin, FONT_LILITA, MODULES, PICOHUB, PCB_T, M25_PILOT,
                    POST_D, PIN_LEN, PIN_D)

_spec = importlib.util.spec_from_file_location("bsb_v2", os.path.join(HERE, "..", "bus-stop-board-slim", "build.py"))
v2 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(v2)
v1 = v2.v1
_spec = importlib.util.spec_from_file_location("mushroom", os.path.join(HERE, "..", "..", "mushroom-caps", "build.py"))
mush = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mush)                # Cherry MX keycap socket, print-proven ("cheese keycap V2")
soft_edge, countersink, rrect = v1.soft_edge, v1.countersink, v1.rrect
SF, SD, FD = v1.SF, v1.SD, v1.FD          # front plate 2.0, depth 15, frame depth 13.4 (as v1's sign)

OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
DISP, BTN = MODULES["display"], MODULES["led_button"]

# ---------------- dimensions (mm) ----------------
T = v2.T                      # 140: top of the totem, same height as v2
BW, BD = v2.BW, v2.BD         # base 86 x 52 (v2's tray)
LID_Z0, LID_Z1, LID_C = v2.LID_Z0, v2.LID_Z1, v2.LID_C
IN_X, IN_Y0, IN_Y1, IN_R = v2.IN_X, v2.IN_Y0, v2.IN_Y1, v2.IN_R
WALL = 2.0                    # totem walls (as v1's sign)
TW, TD = 56.0, SD             # totem width, depth
TH = T - LID_Z1               # 110: the totem stands on the lid
TX0 = -TW / 2                 # totem left edge (centred)
TY0 = 31.0                    # totem front face (r1: 37, back flush with the base). Now Y 31-46: as far forward as the
                              # button pedestal in front of it allows (pedestal Y 2.5-29.1, 1.9 mm gap)
TR = 5.0                      # top corner radius (bottom corners stay square: they stand on the lid)
DU = TW / 2 - DISP["feature"][1]   # Display PCB origin in totem coords: window centred (u 8.2, 6.2 mm for the W plug)
DV = TH - 14.0 - DISP["h"]         # 14 mm "header" above the Display PCB, like the tpg sign
# engraved text below the screen (r3): (text, font size, centre v). The free face runs from the pedestal top (v 5.7)
# to the window bottom (v 71.8); the two lines sit centred in it. Lilita One = the noknok wordmark font.
TEXT = (("noknok", 14.0, 47.0), ("Bus Stop", 10.0, 31.0))
TEXT_D = 1.2                  # engraving depth (45 deg V, 6 layers); the front plate is 2.0
BLK_V = 16.0                  # bottom corner blocks: carry the cover pin holes (along z) and the lid pegs
SCREW_U = WALL + 2.9          # 4.9: cover pin column on both sides
COVER_V = (12.0, TH - WALL - 2.9)
NOTCH_X = 14.0                # lid notch for the cable: X -14..19 (to the channel), under the totem's hollow
GROOVE_X, GROOVE_W, GROOVE_D = 16.0, 6.0, 2.5   # cable channel under the lid, over the Pico, notch -> front gap (J4, and J3 for the LED cable)
# r4 friction fit, totem -> lid: one peg under each corner block, 1 mm shoulder all round, in a lid hole 0.1 mm per
# side larger; crush ribs on the hole walls reach 0.1 mm into the peg (the configurator pin's 0.10, print-confirmed)
PEG_U = ((0.8, 7.8), (TW - 7.8, TW - 0.8))      # totem u ranges (side wall + corner block; 0.8 mm shoulder outside)
PEG_Z = (-FD + 1.0, 0.0)                        # totem z range: flush with the face (it lies on the bed when printed),
                                                # 1 mm shoulder at the back
PEG_H = 3.8                                     # into the 4.0 lid; never pokes out below
FIT_CLR, RIB_W, RIB_PROUD, RIB_LEAD = 0.1, 0.6, 0.1, 0.4   # ribs just touch the peg nominally (r6 had 0.1 into it):
                              # printed holes come out undersize, which gives the grip (see COVER_HOLE)
# r5: no screws at all
COVER_PIN = 3.0               # cover -> totem: 4 grip pins this long in holes in the totem bosses
COVER_HOLE = 2.8              # print 9 Dec 2026: d2.5 (the PCB-hole value, 0.10 mm into the ribs) made the cover almost
                              # impossible to fit. A PRINTED hole comes out smaller than a drilled PCB hole, so plastic in
                              # plastic gets 0.05 mm nominal clearance to the ribs (r 1.35 in r 1.40); the print's undersize
                              # makes the grip. Same lesson as the mushroom caps (ribs 0.08 clear).
# lid -> tray: 4 flexing latches (housing configurator idea): an arm hangs from the lid edge, its 45 deg detent clicks
# into a window in the tray's side wall. To open, push the detents in through the windows (a pen tip) and lift the lid.
LATCH_Y = (18.0, 40.0)        # clear of the lid's hub columns (Y 9.4-13.4, 44.9-48.9) and the vents' Z
LATCH_W, LATCH_T = 8.0, 1.2   # arm width (Y) and thickness (X)
LATCH_ROOT_DROP = 10.5        # arm length below the lid
LATCH_BUMP_DZ = 9.0           # detent centre below the lid underside
LATCH_BUMP_W = 5.0            # detent width (Y)
LATCH_BITE = 0.6              # how far the detent reaches past the wall's inside face (arm bends 0.6: strain ~1.3 %)
# USB-C power (J1, HRO TYPE-C-31-M-12, top mount, shell 8.94 x 3.26, mouth 0.81 past the hub edge): the hole is centred
# exactly on the receptacle and sized for the cable's overmold, because the mouth sits 0.5 + 1.6 mm (gap + wall)
# inside: a receptacle-sized hole would stop the overmold before the plug seats.
USB_SHELL_H = 3.26
USB_HOLE_W, USB_HOLE_H = 12.8, 6.8    # typical USB-C overmold 12.4 x 6.4 + 0.2 per side; round ends (stadium)
# r4 button cup (centred in X on the base and the totem). Heights bottom-up: floor just above the Pico envelope (Z 25.1,
# margin included), 2 columns as tall as the LED Button's underside parts, PCB on grip pins, rim, keycap.
PX = 0.0
PY = 16.4                     # cup centre: keycap Y 2.4-30.4 (0.6 to the totem face), plug end >= 2.4 (tray wall 2.0)
CUP_IN, CUP_WALL = 20.4, 1.2  # inside: LED Button 20 x 20 + 0.2 per side
CUP_OUT = CUP_IN + 2 * CUP_WALL     # 22.8: the part inside the lid hole
SHOULDER = 1.0                # 45 deg shoulder: the cup widens by 1 mm per side in the top 1 mm of the lid (seat)
RIM_OUT = CUP_OUT + 2 * SHOULDER    # 24.8: the rim above the lid
FLOOR_Z0 = LID_Z0 - 0.4       # 25.6: cup bottom, 0.5 above the Pico envelope
FLOOR_T = 1.2
LED_BOT = FLOOR_Z0 + FLOOR_T + BTN["cb"] + 0.2   # 30.0: LED PCB back (columns 3.2 tall)
LED_TOP = LED_BOT + PCB_T     # 31.6: LED PCB front
LED_LOW = LED_BOT - BTN["cb"] # 27.0: lowest LED Button part
RIM_TOP = LED_TOP + 6.8       # 38.4: the keycap skirt stays above the lid at full press (rest 36.6, pressed 32.6)
SEAT_Z = LID_Z1 - SHOULDER    # 29.0: where the shoulder starts
# keycap: MX socket from mushroom-caps; post bottom = MX housing top (PCB + 11.6) at rest, as the proven cheese keycap
CAP_GAP, CAP_WALL, CAP_TOP_T = 0.7, 0.9, 1.8   # (top 1.8 since r9, for the lit letters) r8 (print 10 Dec 2026: the key sometimes stuck down): skirt-to-rim gap
                              # 0.4 -> 0.7, so a cap tilted by an off-centre press no longer rubs the rim; walls 2 lines
                              # (0.9) and a 1.2 top: lighter (about 2.4 g instead of 3.3 g) and lets more light through
CAP_OUT = RIM_OUT + 2 * (CAP_GAP + CAP_WALL)     # 28.0
# r8 (print 10 Dec 2026: pressed HARD, the key stays down; also with the LED Button in the hand, on several modules).
# Cause: the socket was 5.4 deep but the MX cross stands only 3.6 above the housing, so nothing stopped the cap at its
# height; pushed hard it slid further down the stem and at full travel its d6.0 post wedged into the housing's opening.
# Now: socket 3.0 deep, so the cross top bottoms in it and the cap seats at ONE height (post 0.6 above the housing), and
# a d5.5 post like a standard MX keycap stem, which passes the housing opening.
CAP_SOCKET_D = 3.0
# r9 (Christopher): "STOP" lights up like the request button in a real bus. The letters are cut into the INSIDE of the
# cap top and leave only STOP_SKIN of plastic, so they glow much brighter than the 1.8 mm top around them. Front half
# of the cap (the MX post is in the middle), readable from the front. Prints top down: the letters are pockets that open
# upward, no bridges.
STOP_TEXT, STOP_SIZE, STOP_DY, STOP_SKIN = "STOP", 9.0, -7.0, 0.4   # Lilita One 9: 20.1 x 6.5 mm, Y -10.3..-3.8
CAP_POST_D = 5.5
CAP_POST_BOT = LED_TOP + 15.2 - CAP_SOCKET_D     # 43.8: cross top (PCB + 15.2) at the socket floor
CAP_CEIL = CAP_POST_BOT + mush.MX_CEIL           # 48.8
CAP_TOP = CAP_CEIL + CAP_TOP_T                   # 49.8
CAP_SKIRT = RIM_TOP - 1.8                        # 36.6: skirt overlaps the rim by 1.8 at rest (cap is longer since r8)


def led_xy(lx, ly):
    """LED Button payload coords -> world, turned so its W socket points BACK (+Y), to the totem (r7, Christopher: the
    cable slot in front did not look good). The plug ends 0.6 mm in front of the totem face; the cable goes down
    through the lid opening between cup and totem, into the totem's notch and forward in the lid channel to J3."""
    return (PX + (ly - 10.0), PY - (lx - 10.0))


def totem_to_world(w):
    """Totem local (u right, v up, z = 0 front face, -SD back) -> world: X = TX0 + u, Y = TY0 - z, Z = LID_Z1 + v."""
    w = w.rotate((0, 0, 0), (1, 0, 0), 90).translate((TX0, TY0, LID_Z1))
    return cq.Workplane("XY").add([x.fix() for x in w.vals()])     # the rotation can trip OCC's tolerance check


def outline(u0, u1, v0, v1_, z0, z1, r):
    """Box in totem coords with only its two TOP corners rounded."""
    b = box(u0, u1, v0, v1_, z0, z1)
    return b.edges("|Z").edges(">Y").fillet(r)


def ycyl(u, z, v0, v1_, d):
    """Cylinder along +v (local Y) at (u, z)."""
    return cq.Workplane("XZ").workplane(offset=-v0).center(u, z).circle(d / 2).extrude(-(v1_ - v0))


def seat_block(cx, cy, w, z0, z1, r, c):
    """Rounded square w x w from z0 to z1, its bottom edge chamfered by c at 45 deg: the cup's shoulder and, 0.1 larger,
    the matching seat in the lid."""
    return rrect(cx - w / 2, cx + w / 2, cy - w / 2, cy + w / 2, z0, z1, r).faces("<Z").chamfer(c)


def ribs_on_rect(x0, x1, y0, y1, z0, z1, xs, ys, inward):
    """Vertical crush ribs on the walls of a rectangle: at the given x positions on the front/back walls and y
    positions on the left/right walls. inward=True: ribs stand INTO the rectangle (on a hole's walls); False: outward
    (on a peg's walls). Each rib is RIB_W wide and RIB_PROUD proud."""
    a, b = (0.05, RIB_PROUD) if inward else (RIB_PROUD, 0.05)     # depth outside / inside the rectangle edge
    out = []
    for x in xs:
        out += [box(x - RIB_W / 2, x + RIB_W / 2, y0 - a, y0 + b, z0, z1), box(x - RIB_W / 2, x + RIB_W / 2, y1 - b, y1 + a, z0, z1)]
    for y in ys:
        out += [box(x0 - a, x0 + b, y - RIB_W / 2, y + RIB_W / 2, z0, z1), box(x1 - b, x1 + a, y - RIB_W / 2, y + RIB_W / 2, z0, z1)]
    return out


def peg_world():
    """The two totem pegs in world coords as (x0, x1, y0, y1) (Y = TY0 - z)."""
    return [(TX0 + u0, TX0 + u1, TY0 - PEG_Z[1], TY0 - PEG_Z[0]) for (u0, u1) in PEG_U]


# ---------------- parts ----------------
def usb_xz():
    """World X and Z of the centre of J1's receptacle."""
    jx, _ = v2.hub_xy(*PICOHUB["usb_power"])
    return jx, v2.HUB_Z0 + PCB_T + USB_SHELL_H / 2


def base():
    """v2's tray with: grip pins (configurator gripPeg: 0.10 mm crush ribs, print-confirmed) on the 4 hub standoffs
    instead of screw pilots; no side screw holes (latch windows instead); the USB-C hole centred on J1."""
    # Build v2's tray without its side screw holes, and with an outside corner radius that keeps the wall 1.6 mm thick
    # all round. v2's BR 7.0 against the inside radius 2.5 leaves only 0.4 mm on the corner diagonal: the first print
    # (8 Dec 2026) showed open, badly printed corners. Outside radius = inside radius + wall = 4.1.
    keep = (v2.LID_SCREW_Y, v2.BR)
    v2.LID_SCREW_Y, v2.BR = (), v2.IN_R + v2.WALL
    try:
        t = v2.tray()
    finally:
        v2.LID_SCREW_Y, v2.BR = keep
    for (hx, hy) in PICOHUB["holes"]:
        x, y = v2.hub_xy(hx, hy)
        t = t.union(cyl(x, y, 0.0, v2.HUB_Z0, M25_PILOT + 0.2)).union(grip_pin(x, y, v2.HUB_Z0, up=True))
    # USB-C: close v2's 15 x 9 slot again, cut a stadium centred exactly on J1
    jx, jz = usb_xz()
    zs = v2.HUB_Z0 + PCB_T + 1.6
    t = t.union(box(jx - 7.5, jx + 7.5, BD - v2.WALL - 0.05, BD, zs - 4.5, zs + 4.5))
    t = t.cut(cq.Workplane("XZ").workplane(offset=-(BD - v2.WALL - 1)).center(jx, jz)
              .slot2D(USB_HOLE_W, USB_HOLE_H).extrude(-(v2.WALL + 2)))
    # latch windows in the side walls, gable top (no bridge in the upright print)
    for sx in (-1, 1):
        for y in LATCH_Y:
            zb = LID_Z0 - LATCH_BUMP_DZ
            h = LATCH_BUMP_W / 2 + 0.3
            lo, hi = zb - LATCH_BITE - 0.25 - 0.3, zb + LATCH_BITE + 0.25 + 0.3
            pts = [(y - h, lo), (y + h, lo), (y + h, hi), (y, hi + h), (y - h, hi)]
            x0 = IN_X - 0.5 if sx > 0 else -BW / 2 - 1
            t = t.cut(cq.Workplane("YZ").workplane(offset=x0).polyline(pts).close().extrude(BW / 2 - IN_X + 1.5))
    return t


def latch(sx, y):
    """Flexing arm under the lid edge with a 45/45 deg detent (both faces print at 45 deg in the lid's top-down pose)."""
    xe = sx * (IN_X - LID_C)                                       # lid edge
    xi = xe - sx * LATCH_T
    z0 = LID_Z0 - LATCH_ROOT_DROP
    arm = box(min(xe, xi), max(xe, xi), y - LATCH_W / 2, y + LATCH_W / 2, z0, LID_Z0 + 0.01)
    arm = arm.edges("|Y").edges("<Z").chamfer(0.5)                 # lead-in at the tip
    zb = LID_Z0 - LATCH_BUMP_DZ
    out = LID_C + LATCH_BITE
    pts = [(xe - sx * 0.01, zb - out), (xe + sx * out, zb), (xe - sx * 0.01, zb + out)]
    bump = v2.xz_prism(pts, y - LATCH_BUMP_W / 2, y + LATCH_BUMP_W / 2)
    return arm.union(bump)


def totem():
    s = outline(0, TW, 0, TH, -FD, 0, TR)
    s = soft_edge(s, ">Z", 1.2, 3.0)                              # front edges (on the bed in the print pose)
    inner = box(WALL, TW - WALL, -1, TH - WALL, -FD - 1, -SF).edges("|Z").edges(">Y").fillet(TR - WALL)
    s = s.cut(inner)                                               # open at the back AND at the bottom (cable)
    adds = []
    z_pcb = -SF - DISP["ct"]                                       # Display PCB front face
    for (hx, hy) in DISP["holes"]:                                 # Display: columns + grip pins (no screws)
        x, y = DU + hx, DV + hy
        adds.append(cyl(x, y, z_pcb, -SF + 0.4, 5.8))
        adds.append(grip_pin(x, y, z_pcb, up=False))               # points to the back = UP in the face-down print
    for u in (SCREW_U, TW - SCREW_U):
        # top cover bosses
        adds.append(cyl(u, COVER_V[1], -FD, -SF + 0.1, 5.4).cut(cyl(u, COVER_V[1], -FD - 0.1, -FD + COVER_PIN + 0.5, COVER_HOLE)))
        # bottom corner blocks: full depth, joined to the side wall and the face; cover pin hole ends inside the block
        x0 = u - 3.0 if u < TW / 2 else u - 2.9
        blk = box(x0, x0 + 5.9, 0, BLK_V, -FD, -SF + 0.1)
        adds.append(blk.cut(cyl(u, COVER_V[0], -FD - 0.1, -FD + COVER_PIN + 0.5, COVER_HOLE)))
    for (u0, u1) in PEG_U:                                         # friction pegs into the lid, under the corner blocks
        adds.append(box(u0, u1, -PEG_H, 0.01, PEG_Z[0], PEG_Z[1]).edges("|Y").chamfer(0.4))
    s = s.union(union(*adds))
    _, fx, fy, fw, fh = DISP["feature"]                             # window frames the whole glass
    s = s.cut(box(DU + fx - fw / 2, DU + fx + fw / 2, DV + fy - fh / 2, DV + fy + fh / 2, -SF - 1, 1))
    for (txt, size, v) in TEXT:                                     # engraved into the face (on the bed when printed)
        s = s.cut(engrave(txt, size, TW / 2, v, depth=TEXT_D))
    return cq.Workplane("XY").add(s.val().fix())


def cover():
    c = outline(0, TW, 0, TH, -SD, -FD, TR)
    c = soft_edge(c, "<Z", 0.6, 1.5)                               # outside edges (on the bed in the print pose)
    for u in (SCREW_U, TW - SCREW_U):                              # 4 grip pins into the totem bosses (no screws)
        for v in COVER_V:
            c = c.union(grip_pin(u, v, -FD - 0.01, up=True, length=COVER_PIN))
    c = c.cut(box(TW / 2 - 5, TW / 2 + 5, TH - 1.2, TH + 1, -SD - 1, -FD + 0.01))   # pry notch: fingernail in, lift off
    for u in (16.0, 22.0, 28.0, 34.0, 40.0):                       # chimney: warm air from the base leaves at the top
        c = c.cut(box(u - 1.0, u + 1.0, TH - 13.0, TH - 6.0, -SD - 1, -FD + 1))
    z_back = -SF - DISP["ct"] - PCB_T                               # Display PCB back
    for (hx, hy) in DISP["holes"]:                                 # columns press the Display onto its pins
        c = c.union(cyl(DU + hx, DV + hy, -FD - 0.01, z_back, POST_D))
    return c


def lid():
    l = rrect(-IN_X + LID_C, IN_X - LID_C, IN_Y0 + LID_C, IN_Y1 - LID_C, LID_Z0, LID_Z1, IN_R - LID_C)
    l = soft_edge(l, ">Z", 0.5, 0.8)                               # top edge (on the bed: the lid prints top down)
    # cable notch under the totem's hollow (closed hole: the totem now stands fully on the lid)
    l = l.cut(box(-NOTCH_X, GROOVE_X + GROOVE_W / 2, TY0 + SF, TY0 + FD, LID_Z0 - 1, LID_Z1 + 1))
    # cable channel in the lid underside, notch -> front gap: opens UPWARD in the print pose (no bridge)
    l = l.cut(box(GROOVE_X - GROOVE_W / 2, GROOVE_X + GROOVE_W / 2, IN_Y0 - 1, TY0 + SF + 1, LID_Z0 - 1, LID_Z0 + GROOVE_D))
    # totem peg holes with crush ribs (ribs stop RIB_LEAD below the top, where the peg goes in)
    ribs = []
    for (x0, x1, y0, y1) in peg_world():
        x0, x1, y0, y1 = x0 - FIT_CLR, x1 + FIT_CLR, y0 - FIT_CLR, y1 + FIT_CLR
        l = l.cut(box(x0, x1, y0, y1, LID_Z0 - 1, LID_Z1 + 1))
        ribs += ribs_on_rect(x0, x1, y0, y1, LID_Z0, LID_Z1 - RIB_LEAD, [(x0 + x1) / 2], [(y0 + y1) / 2 - 3, (y0 + y1) / 2 + 3], True)
    # button cup hole: straight part + 45 deg seat at the top (opens toward the bed in the print pose: 45 deg, fine)
    h = CUP_OUT / 2 + FIT_CLR
    l = l.cut(rrect(PX - h, PX + h, PY - h, PY + h, LID_Z0 - 1, LID_Z1 + 1, 2.0 + FIT_CLR))
    l = l.cut(seat_block(PX, PY, RIM_OUT + 2 * FIT_CLR, SEAT_Z, LID_Z1 + 1, 3.0 + FIT_CLR, SHOULDER))
    # LED Button cable: opening from the back of the cup hole to the totem's notch (under the totem's front wall);
    # from above only the 0.6 mm between keycap and totem shows
    sx_, _ = led_xy(3.1, 15.5)
    l = l.cut(box(sx_ - 4.0, sx_ + 4.0, PY + h - 0.5, TY0 + SF + 0.5, LID_Z0 - 1, LID_Z1 + 1))
    # latches into the tray's side walls (no screws)
    for sx in (-1, 1):
        for y in LATCH_Y:
            ribs.append(latch(sx, y))
    # outlet grille over the Pico, right of the cup, in front of the totem (starts at Y 14: clear of the hub column)
    for x in (24.0, 28.0, 32.0, 36.0):
        l = l.cut(box(x - 1.0, x + 1.0, 14.0, 28.0, LID_Z0 - 1, LID_Z1 + 1))
    # columns down onto the PicoHub corner holes: they clamp the board on its grip pins (in the print pose they
    # stand UP from the lid)
    hub_top = v2.HUB_Z0 + PCB_T
    for (hx, hy) in PICOHUB["holes"]:
        x, y = v2.hub_xy(hx, hy)
        ribs.append(cyl(x, y, hub_top, LID_Z0 + 0.01, POST_D))
    return l.union(union(*ribs))


def pedestal():
    """Press-fit cup for the LED Button, printed UPRIGHT (floor on the bed, open at the top: nothing hangs)."""
    o, r_ = CUP_OUT / 2, RIM_OUT / 2
    p = rrect(PX - o, PX + o, PY - o, PY + o, FLOOR_Z0, SEAT_Z + 0.01, 2.0)
    p = p.union(seat_block(PX, PY, RIM_OUT, SEAT_Z, RIM_TOP, 3.0, SHOULDER))
    try:
        p = p.faces(">Z").edges().fillet(0.8)                      # rounded rim (Christopher's sketch)
    except Exception:
        pass
    i_ = CUP_IN / 2
    p = p.cut(rrect(PX - i_, PX + i_, PY - i_, PY + i_, FLOOR_Z0 + FLOOR_T, RIM_TOP + 1, 1.0))
    adds = ribs_on_rect(PX - o, PX + o, PY - o, PY + o, FLOOR_Z0 + RIB_LEAD, SEAT_Z, [PX - 5.0], [PY - 5.0, PY + 5.0], False)
    for (lx, ly) in BTN["holes"]:                                  # 2 columns + grip pins: the LED Button pushes on from above
        x, y = led_xy(lx, ly)
        adds.append(cyl(x, y, FLOOR_Z0 + FLOOR_T - 0.01, LED_BOT, POST_D))
        adds.append(grip_pin(x, y, LED_BOT, up=True))
    p = p.union(union(*adds))
    # plug slot in the BACK wall at the W socket, toward the totem (gable top: no bridge in the upright print)
    sx_, _ = led_xy(3.1, 15.5)
    pts = [(sx_ - 4.0, FLOOR_Z0 - 1), (sx_ + 4.0, FLOOR_Z0 - 1), (sx_ + 4.0, LED_BOT + 0.3), (sx_, LED_BOT + 4.3),
           (sx_ - 4.0, LED_BOT + 0.3)]
    return p.cut(v2.xz_prism(pts, PY + i_ - 0.01, PY + r_ + 1))


def keycap():
    """Translucent keycap on the Cherry MX stem (socket = mushroom-caps' print-proven one). Its skirt hangs over the
    cup rim. World pose at rest; prints top down (skirt and post point up)."""
    o, oi = CAP_OUT / 2, CAP_OUT / 2 - CAP_WALL
    c = rrect(PX - o, PX + o, PY - o, PY + o, CAP_SKIRT, CAP_TOP, 4.0)
    c = soft_edge(c, ">Z", 0.8, 1.5)                               # top edge (on the bed)
    c = c.cut(rrect(PX - oi, PX + oi, PY - oi, PY + oi, CAP_SKIRT - 1, CAP_CEIL, 4.0 - CAP_WALL))
    c = c.union(cyl(PX, PY, CAP_POST_BOT, CAP_CEIL + 0.01, CAP_POST_D))
    keep, mush.MX_DEPTH = mush.MX_DEPTH, CAP_SOCKET_D            # mushroom-caps' cross (print-proven), but shallow
    try:
        sock = mush.mx_socket()
    finally:
        mush.MX_DEPTH = keep
    c = c.cut(sock.translate((PX, PY, CAP_POST_BOT)))
    return c.cut(stop_letters(CAP_CEIL - 0.1, CAP_TOP - STOP_SKIN))


def stop_letters(z0, z1):
    """The keycap's "STOP" as a solid from z0 to z1 (the cut, and a thin copy for the lit preview picture)."""
    return (cq.Workplane("XY").workplane(offset=z0)
            .text(STOP_TEXT, STOP_SIZE, z1 - z0, fontPath=FONT_LILITA, halign="center", valign="center", combine=False)
            .translate((PX, PY + STOP_DY, 0)))


def ghosts():
    g = {}
    hub_xy = v2.hub_xy
    HUB_Z0 = v2.HUB_Z0
    keep = lambda w, pts, z0, z1, d: w.cut(union(*[cyl(x, y, z0, z1, d) for (x, y) in pts]))
    hub_holes = [hub_xy(hx, hy) for (hx, hy) in PICOHUB["holes"]]
    # PCB + parts, minus the hole + column keep-out (d4.4) at the 4 corner holes
    g["hub_pcb"] = keep(box(-40, 40, v2.HUB_Y0, v2.HUB_Y0 + 40, HUB_Z0 + 0.01, HUB_Z0 + PCB_T + 5.0), hub_holes,
                        HUB_Z0 - 1, HUB_Z0 + 10, POST_D + 0.4)
    xa, ya = hub_xy(52.37, 30.46)
    xb, yb = hub_xy(1.37, 9.46)
    g["pico"] = box(xa, xb, ya, yb, HUB_Z0 + PCB_T, HUB_Z0 + PCB_T + PICOHUB["ct"])
    dh = [(DU + hx, DV + hy) for (hx, hy) in DISP["holes"]]
    d = box(DU, DU + 40, DV, DV + 30, -SF - DISP["ct"] - PCB_T - DISP["cb"], -SF - DISP["ct"] - 0.01)
    g["display"] = totem_to_world(keep(d, dh, -20, 1, POST_D + 0.4))
    # Display W plug + cable dropping down the left column behind the face
    g["display_plug"] = totem_to_world(box(DU - 6.0, DU, DV + 11.0, DV + 19.0, -SF - DISP["ct"] - PCB_T - 4.5, -SF - DISP["ct"] - 0.01))
    # the cable's way: through the lid notch up into the totem, and along the channel under the lid
    g["cable_up"] = box(-10.0, 10.0, TY0 + SF + 0.5, TY0 + SF + 8.5, LID_Z0 + 0.05, LID_Z1 + DV - 2.0)
    g["cable_run"] = box(GROOVE_X - 2.5, GROOVE_X + 2.5, IN_Y0 + 1.0, TY0 + SF + 2.0, LID_Z0 + 0.05, LID_Z0 + 2.3)
    lh = [led_xy(lx, ly) for (lx, ly) in BTN["holes"]]
    g["ledbutton_pcb"] = keep(box(PX - 10, PX + 10, PY - 10, PY + 10, LED_BOT + 0.01, LED_TOP - 0.01), lh, 0, 60, 2.8)
    g["ledbutton_parts"] = keep(box(PX - 10, PX + 10, PY - 10, PY + 10, LED_LOW, LED_BOT - 0.01), lh, 0, 60, POST_D + 0.4)
    sw = box(PX - 7.95, PX + 7.95, PY - 7.85, PY + 7.85, LED_TOP + 0.01, LED_TOP + 11.6).cut(box(PX - 4, PX + 4, PY - 4, PY + 4, 0, 60))
    g["mx_switch"] = sw                                            # MX housing; the stem slides in the middle 8 x 8
    sx_, sy_ = led_xy(3.1, 15.5)
    g["led_plug"] = box(sx_ - 3.0, sx_ + 3.0, sy_ - 2.0, PY + 14.0, LED_BOT - 3.0, LED_BOT - 0.01)
    jx, jz = usb_xz()                                               # USB-C power plug in J1: metal shell, overmold
    g["usb_plug"] = box(jx - 4.2, jx + 4.2, v2.HUB_Y0 + 40 + 0.81, BD + 1, jz - 1.3, jz + 1.3)
    g["usb_overmold"] = (cq.Workplane("XZ").workplane(offset=-(BD - v2.WALL)).center(jx, jz)    # rounded, 12.4 x 6.4
                         .slot2D(USB_HOLE_W - 0.4, USB_HOLE_H - 0.4).extrude(-15))
    # LED cable: down behind the plug into the lid opening, back under the totem's front wall into its notch, right
    # to the lid channel (it shares it with the Display cable: 2 cables of about 2 mm in 6 x 2.5), forward to the gap
    g["led_cable"] = box(sx_ - 2.0, sx_ + 2.0, PY + 12.5, TY0 + SF + 2.0, LID_Z0 + 0.05, LID_Z0 + 2.05)
    g["led_cable_across"] = box(sx_ - 2.0, GROOVE_X + 2.0, TY0 + SF + 0.1, TY0 + SF + 2.0, LID_Z0 + 0.05, LID_Z0 + 2.05)
    return g


def clearances(parts):
    """Ghost-to-ghost gaps the part collision test cannot see, and the keycap at full press."""
    pico_top = v2.HUB_Z0 + PCB_T + PICOHUB["ct"]
    print("LED Button lowest part Z %.1f, cup floor Z %.1f..%.1f, Pico envelope top Z %.1f" % (
        LED_LOW, FLOOR_Z0, FLOOR_Z0 + FLOOR_T, pico_top))
    print("keycap skirt bottom Z %.1f at rest, %.1f pressed (lid top %.1f, rim top %.1f)" % (
        CAP_SKIRT, CAP_SKIRT - mush.MX_TRAVEL, LID_Z1, RIM_TOP))
    pressed = parts["keycap"].translate((0, 0, -mush.MX_TRAVEL))
    sw = ghosts()["mx_switch"]
    for n in ("lid", "pedestal", "totem"):
        print("  keycap pressed vs %s: %.2f mm3" % (n, volume(pressed.intersect(parts[n]))))
    print("  keycap pressed vs MX housing: %.2f mm3" % volume(pressed.intersect(sw)))


def print_pose(w, flip):
    if flip:
        w = w.rotate((0, 0, 0), (1, 0, 0), 180)
    bb = w.val().BoundingBox()
    return w.translate((-(bb.xmin + bb.xmax) / 2, -(bb.ymin + bb.ymax) / 2, -bb.zmin))


def main():
    parts = {
        "base": base(),
        "lid": lid(),
        "totem": totem_to_world(totem()),
        "cover": totem_to_world(cover()),
        "pedestal": pedestal(),
        "keycap": keycap(),
    }
    bad = []
    for gn, gh in ghosts().items():
        for pn, p in parts.items():
            v = volume(p.intersect(gh))
            if v > 1.0:
                bad.append((gn, pn, round(v, 2)))
    print("collisions:", bad if bad else "none")
    clearances(parts)
    names = list(parts)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            v = volume(parts[a].intersect(parts[b]))
            if v > 0.01:
                print("  part overlap %s / %s: %.2f mm3" % (a, b, v))
    for n, p in parts.items():
        bb = p.val().BoundingBox()
        print("%-8s valid=%s solids=%d volume=%.0f mm3 bbox=%.1f x %.1f x %.1f (X %.1f..%.1f Y %.1f..%.1f Z %.1f..%.1f)" % (
            n, p.val().isValid(), len(p.solids().vals()), volume(p), bb.xlen, bb.ylen, bb.zlen,
            bb.xmin, bb.xmax, bb.ymin, bb.ymax, bb.zmin, bb.zmax))
        cq.exporters.export(p, os.path.join(OUT, "bus-stop-board-totem_%s.step" % n))
        to_mesh(p, os.path.join(OUT, "_assembly_%s.stl" % n))
    to_mesh(print_pose(parts["base"], False), os.path.join(OUT, "bus-stop-board-totem_base.stl"))
    to_mesh(print_pose(parts["lid"], True), os.path.join(OUT, "bus-stop-board-totem_lid.stl"))
    to_mesh(print_pose(totem(), True), os.path.join(OUT, "bus-stop-board-totem_totem.stl"))
    to_mesh(print_pose(cover(), False), os.path.join(OUT, "bus-stop-board-totem_cover.stl"))
    to_mesh(print_pose(parts["pedestal"], False), os.path.join(OUT, "bus-stop-board-totem_pedestal.stl"))
    to_mesh(print_pose(parts["keycap"], True), os.path.join(OUT, "bus-stop-board-totem_keycap.stl"))
    to_mesh(stop_letters(CAP_TOP + 0.02, CAP_TOP + 0.12), os.path.join(OUT, "_preview_stop.stl"))   # picture only
    print("height %.1f; totem %.0f x %.0f x %.0f at Y %.0f-%.0f; Display PCB Z %.0f-%.0f; cup at (%.1f, %.1f), rim Z %.1f, "
          "keycap top Z %.1f" % (T, TW, TD, TH, TY0, TY0 + TD, LID_Z1 + DV, LID_Z1 + DV + 30, PX, PY, RIM_TOP, CAP_TOP))
    return parts


if __name__ == "__main__":
    main()
