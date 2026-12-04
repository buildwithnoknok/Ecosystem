# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Bus Stop Board, version 3 "totem": one flat panel from the base to the top, like a Geneva (tpg) stop sign.

    python bus-stop-board-totem/build.py   # writes bus-stop-board-totem/out/*.step, *.stl

Versions 1 (`../bus-stop-board/`) and 2 (`../bus-stop-board-slim/`) stay as they are. This file reuses v2's base tray
and button pod unchanged (only the pod moves 4.6 mm forward) and v1's helpers.
Needs: pip install cadquery trimesh numpy matplotlib   (Python 3.12)

World frame: X right, Y away from the viewer, Z up (you look from -Y). Parts:
  base   - v2's tray, unchanged: 86 x 52 x 30, PicoHub turned 180 deg (USB-C power at the back, Qwiic bus A in front).
  lid    - flat lid inside the tray walls (now its own part, printed TOP DOWN: smooth top, the countersinks open
           upward). Carries the totem (2 screws from below), the button pod, the outlet grille, a cable notch.
  totem  - the panel: 56 wide, 15 deep, 110 tall, standing at the back of the base, its back flush with the base.
           Hollow shell open at the back and at the bottom; the noknok Display sits behind a window in its upper
           face, so there is no separate sign and no frame to see. Prints FACE DOWN: every cavity opens upward.
  cover  - back cover of the totem, flat, with chimney slots at the top.
  pod    - v2's LED Button pod, unchanged, in the lid in front of the totem on the left.

Cable: PicoHub J4 (bus A, front) -> channel in the lid underside, over the Pico -> up through the lid notch
-> inside the totem -> Display W socket. No bore to thread: the whole panel is the cable channel.
"""
import os, sys, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "lib"))
import cadquery as cq
from nk_cad import box, cyl, union, to_mesh, volume, MODULES, PICOHUB, PCB_T, M25_PILOT, M25_CLEAR

_spec = importlib.util.spec_from_file_location("bsb_v2", os.path.join(HERE, "..", "bus-stop-board-slim", "build.py"))
v2 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(v2)
v1 = v2.v1
soft_edge, countersink = v1.soft_edge, v1.countersink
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
TH = T - LID_Z1               # 110: the totem stands on the lid and on the tray's back wall
TX0 = -TW / 2                 # totem left edge (centred)
TY0 = BD - TD                 # totem front face: Y 37; its back (= cover outside) is flush with the base back (Y 52)
TR = 5.0                      # top corner radius (bottom corners stay square: they stand on the lid)
DU = TW / 2 - DISP["feature"][1]   # Display PCB origin in totem coords: window centred (u 8.2, 6.2 mm for the W plug)
DV = TH - 14.0 - DISP["h"]         # 14 mm "header" above the Display PCB, like the tpg sign
BLK_V = 16.0                  # bottom corner blocks: lid screws from below (pilot along v) + cover screws (along z)
SCREW_U = WALL + 2.9          # 4.9: cover screws and lid screws share this column on both sides
COVER_V = (12.0, TH - WALL - 2.9)
NOTCH_X = 14.0                # lid notch for the cable: X -14..17 (to the channel), from the totem's inside front to the back
GROOVE_X, GROOVE_W, GROOVE_D = 14.0, 6.0, 2.5   # cable channel under the lid, over the Pico, notch -> front gap (J4)
# button pod: v2's, moved forward so its flange clears the totem (flange Y 8.7-35.3, totem from 37)
POD_CY = 22.0
v2.POD_CY = POD_CY            # v2.pod() and v2.led_xy() read this module global


def totem_to_world(w):
    """Totem local (u right, v up, z = 0 front face, -SD back) -> world: X = TX0 + u, Y = TY0 - z, Z = LID_Z1 + v."""
    return w.rotate((0, 0, 0), (1, 0, 0), 90).translate((TX0, TY0, LID_Z1))


def outline(u0, u1, v0, v1_, z0, z1, r):
    """Box in totem coords with only its two TOP corners rounded."""
    b = box(u0, u1, v0, v1_, z0, z1)
    return b.edges("|Z").edges(">Y").fillet(r)


def ycyl(u, z, v0, v1_, d):
    """Cylinder along +v (local Y) at (u, z)."""
    return cq.Workplane("XZ").workplane(offset=-v0).center(u, z).circle(d / 2).extrude(-(v1_ - v0))


# ---------------- parts ----------------
def totem():
    s = outline(0, TW, 0, TH, -FD, 0, TR)
    s = soft_edge(s, ">Z", 1.2, 3.0)                              # front edges (on the bed in the print pose)
    inner = box(WALL, TW - WALL, -1, TH - WALL, -FD - 1, -SF).edges("|Z").edges(">Y").fillet(TR - WALL)
    s = s.cut(inner)                                               # open at the back AND at the bottom (cable)
    adds = []
    for (hx, hy) in DISP["holes"]:                                 # Display bosses, M2.5 x 4 from behind, 0.6 skin
        x, y = DU + hx, DV + hy
        adds.append(cyl(x, y, -SF - DISP["ct"], -SF + 0.4, 5.8).cut(cyl(x, y, -SF - DISP["ct"] - 0.1, -0.6, M25_PILOT)))
    for u in (SCREW_U, TW - SCREW_U):
        # top cover bosses
        adds.append(cyl(u, COVER_V[1], -FD, -SF + 0.1, 5.4).cut(cyl(u, COVER_V[1], -FD - 0.1, -FD + 8.0, M25_PILOT)))
        # bottom corner blocks: full depth, glued to the side wall and the face; both pilots end inside the block
        blk = box(u - 2.9 - 0.1 if u < TW / 2 else u - 2.9, u + 2.9 if u < TW / 2 else u + 2.9 + 0.1, 0, BLK_V, -FD, -SF + 0.1)
        blk = blk.cut(cyl(u, COVER_V[0], -FD - 0.1, -FD + 8.0, M25_PILOT))          # cover screw (from the back)
        blk = blk.cut(ycyl(u, -(SF + FD) / 2, -0.1, 8.0, M25_PILOT))               # lid screw (from below)
        adds.append(blk)
    s = s.union(union(*adds))
    _, fx, fy, fw, fh = DISP["feature"]                             # window frames the whole glass
    s = s.cut(box(DU + fx - fw / 2, DU + fx + fw / 2, DV + fy - fh / 2, DV + fy + fh / 2, -SF - 1, 1))
    return s


def cover():
    c = outline(0, TW, 0, TH, -SD, -FD, TR)
    c = soft_edge(c, "<Z", 0.6, 1.5)                               # outside edges (on the bed in the print pose)
    for u in (SCREW_U, TW - SCREW_U):
        for v in COVER_V:
            c = c.cut(countersink(u, v, -SD, down=False))
    for u in (16.0, 22.0, 28.0, 34.0, 40.0):                       # chimney: warm air from the base leaves at the top
        c = c.cut(box(u - 1.0, u + 1.0, TH - 13.0, TH - 6.0, -SD - 1, -FD + 1))
    return c


def lid():
    l = v1.rrect(-IN_X + LID_C, IN_X - LID_C, IN_Y0 + LID_C, IN_Y1 - LID_C, LID_Z0, LID_Z1, IN_R - LID_C)
    l = soft_edge(l, ">Z", 0.5, 0.8)                               # top edge (on the bed: the lid prints top down)
    # totem screws from below: countersink faces down in use, so it opens UPWARD in the print pose
    zc = -(SF + FD) / 2
    for u in (SCREW_U, TW - SCREW_U):
        l = l.cut(countersink(TX0 + u, TY0 - zc, LID_Z0, down=False))
    # cable notch under the totem's hollow, open to the back edge
    l = l.cut(box(-NOTCH_X, GROOVE_X + GROOVE_W / 2, TY0 + SF, BD, LID_Z0 - 1, LID_Z1 + 1))   # meets the channel
    # cable channel in the lid underside, from the notch to the front gap: it opens UPWARD in the print pose (no bridge)
    l = l.cut(box(GROOVE_X - GROOVE_W / 2, GROOVE_X + GROOVE_W / 2, IN_Y0 - 1, TY0 + SF + 1, LID_Z0 - 1, LID_Z0 + GROOVE_D))
    # LED pod opening (v2 pod, moved to POD_CY)
    o = v2.POD_IN / 2 + v2.POD_W + 0.15
    l = l.cut(box(v2.POD_CX - o, v2.POD_CX + o, POD_CY - o, POD_CY + o, LID_Z0 - 1, LID_Z1 + 1))
    # side-screw pilots (v2's tray screws, unchanged)
    zc2 = (LID_Z0 + LID_Z1) / 2
    for sx in (-1, 1):
        xe = sx * (IN_X - LID_C)
        for y in v2.LID_SCREW_Y:
            l = l.cut(cq.Workplane("YZ").workplane(offset=min(xe, xe - sx * 5.0)).center(y, zc2).circle(M25_PILOT / 2).extrude(5.0))
    # outlet grille over the Pico, in front of the totem
    for x in (24.0, 28.0, 32.0, 36.0):
        l = l.cut(box(x - 1.0, x + 1.0, 14.0, 33.0, LID_Z0 - 1, LID_Z1 + 1))
    return l


def ghosts():
    g = {}
    hub_xy = v2.hub_xy
    HUB_Z0 = v2.HUB_Z0
    g["hub_pcb"] = box(-40, 40, v2.HUB_Y0, v2.HUB_Y0 + 40, HUB_Z0 + 0.01, HUB_Z0 + PCB_T + 5.0)
    xa, ya = hub_xy(52.37, 30.46)
    xb, yb = hub_xy(1.37, 9.46)
    g["pico"] = box(xa, xb, ya, yb, HUB_Z0 + PCB_T, HUB_Z0 + PCB_T + PICOHUB["ct"])
    d = box(DU, DU + 40, DV, DV + 30, -SF - DISP["ct"] - PCB_T - DISP["cb"], -SF - DISP["ct"] - 0.01)
    g["display"] = totem_to_world(d)
    # Display W plug + cable dropping down the left column behind the face
    g["display_plug"] = totem_to_world(box(DU - 6.0, DU, DV + 11.0, DV + 19.0, -SF - DISP["ct"] - PCB_T - 4.5, -SF - DISP["ct"] - 0.01))
    # the cable's way up: behind the Pico, through the lid notch, up inside the totem to the Display
    g["cable_up"] = box(-10.0, 10.0, TY0 + SF + 0.5, TY0 + SF + 8.5, LID_Z0 - 2.0, LID_Z1 + DV - 2.0)
    g["cable_run"] = box(GROOVE_X - 2.5, GROOVE_X + 2.5, IN_Y0 + 1.0, TY0 + SF + 2.0, LID_Z0 + 0.05, LID_Z0 + 2.3)
    bt = v2.LED_TOP
    g["ledbutton"] = box(v2.POD_CX - 10, v2.POD_CX + 10, POD_CY - 10, POD_CY + 10, bt - PCB_T - BTN["cb"], bt - 0.01)
    sx_, sy_ = v2.led_xy(3.1, 15.5)
    g["led_plug"] = box(sx_ - 3.0, sx_ + 3.0, v2.HUB_Y0 - 3.0, sy_ - 2.0, bt - PCB_T - 3.0, bt - PCB_T - 0.01)
    return g


def print_pose(w, flip):
    if flip:
        w = w.rotate((0, 0, 0), (1, 0, 0), 180)
    bb = w.val().BoundingBox()
    return w.translate((-(bb.xmin + bb.xmax) / 2, -(bb.ymin + bb.ymax) / 2, -bb.zmin))


def main():
    parts = {
        "base": v2.tray(),
        "lid": lid(),
        "totem": totem_to_world(totem()),
        "cover": totem_to_world(cover()),
        "pod": v2.pod(),
    }
    bad = []
    for gn, gh in ghosts().items():
        for pn, p in parts.items():
            v = volume(p.intersect(gh))
            if v > 1.0:
                bad.append((gn, pn, round(v, 1)))
    print("collisions >1 mm3:", bad if bad else "none")
    names = list(parts)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            v = volume(parts[a].intersect(parts[b]))
            if v > 1.0:
                print("  part overlap %s / %s: %.1f mm3" % (a, b, v))
    for n, p in parts.items():
        bb = p.val().BoundingBox()
        print("%-6s valid=%s solids=%d volume=%.0f mm3 bbox=%.1f x %.1f x %.1f (X %.1f..%.1f Y %.1f..%.1f Z %.1f..%.1f)" % (
            n, p.val().isValid(), len(p.solids().vals()), volume(p), bb.xlen, bb.ylen, bb.zlen,
            bb.xmin, bb.xmax, bb.ymin, bb.ymax, bb.zmin, bb.zmax))
        cq.exporters.export(p, os.path.join(OUT, "bus-stop-board-totem_%s.step" % n))
        to_mesh(p, os.path.join(OUT, "_assembly_%s.stl" % n))
    to_mesh(print_pose(parts["base"], False), os.path.join(OUT, "bus-stop-board-totem_base.stl"))
    to_mesh(print_pose(parts["lid"], True), os.path.join(OUT, "bus-stop-board-totem_lid.stl"))
    to_mesh(print_pose(totem(), True), os.path.join(OUT, "bus-stop-board-totem_totem.stl"))
    to_mesh(print_pose(cover(), False), os.path.join(OUT, "bus-stop-board-totem_cover.stl"))
    to_mesh(print_pose(parts["pod"], True), os.path.join(OUT, "bus-stop-board-totem_pod.stl"))
    print("height %.1f; totem %.0f x %.0f x %.0f at Y %.0f-%.0f; Display PCB Z %.0f-%.0f; DU %.1f" % (
        T, TW, TD, TH, TY0, TY0 + TD, LID_Z1 + DV, LID_Z1 + DV + 30, DU))
    return parts


if __name__ == "__main__":
    main()
