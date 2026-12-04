# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Bus Stop Board, version 3 "totem": one flat panel from the base to the top, like a Geneva (tpg) stop sign.

    python bus-stop-board-totem/build.py   # writes bus-stop-board-totem/out/*.step, *.stl

Versions 1 (`../bus-stop-board/`) and 2 (`../bus-stop-board-slim/`) stay as they are. This file reuses v2's base tray
unchanged and v1's helpers.
Needs: pip install cadquery trimesh numpy matplotlib   (Python 3.12)

World frame: X right, Y away from the viewer, Z up (you look from -Y). Parts:
  base     - v2's tray, unchanged: 86 x 52 x 30, PicoHub turned 180 deg (USB-C power at the back, Qwiic bus A in front).
  lid      - flat lid inside the tray walls, printed TOP DOWN (smooth top; every recess opens upward). Carries the totem
             (2 screws from below in head recesses), the button pedestal, the outlet grille, a cable notch and channel.
  totem    - the panel: 56 wide, 15 deep, 110 tall, standing on the lid, Y 31-46 (r2: moved 6 mm forward for
             stability; r1 stood flush with the back of the base). Hollow shell open at the back and at the bottom; the noknok Display sits behind a
             window in its upper face, so there is no separate sign and no frame to see. "noknok / Bus Stop" is
             engraved below the screen (45 deg V, no bridges; print the first layer in another colour). Prints FACE DOWN.
  cover    - back cover of the totem, flat, with chimney slots at the top.
  pedestal - LED Button housing, centred on the base and on the totem, right in front of the totem. It stands 5.7 mm
             proud of the lid because at X = 0 the button is over the Pico 2 W: the raise keeps the LED Button's
             underside parts above the Pico. Snaps into the lid (v2's 0.35 mm bump), prints top down.

Cable: PicoHub J4 (bus A, front) -> channel in the lid underside, over the Pico -> up through the lid notch
-> inside the totem -> Display W socket. LED Button W socket -> slot in the pedestal skirt -> straight down into the
front gap -> J3.
"""
import os, sys, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "lib"))
import cadquery as cq
from nk_cad import box, cyl, union, to_mesh, volume, engrave, MODULES, PICOHUB, PCB_T, M25_PILOT, M25_CLEAR

_spec = importlib.util.spec_from_file_location("bsb_v2", os.path.join(HERE, "..", "bus-stop-board-slim", "build.py"))
v2 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(v2)
v1 = v2.v1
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
BLK_V = 16.0                  # bottom corner blocks: lid screws from below (pilot along v) + cover screws (along z)
SCREW_U = WALL + 2.9          # 4.9: cover screws and lid screws share this column on both sides
COVER_V = (12.0, TH - WALL - 2.9)
NOTCH_X = 14.0                # lid notch for the cable: X -14..19 (to the channel), under the totem's hollow
GROOVE_X, GROOVE_W, GROOVE_D = 16.0, 6.0, 2.5   # cable channel under the lid, over the Pico, notch -> front gap (J4)
HEAD_D, HEAD_REC = 5.0, 2.0   # recess for an M2.5 pan head under the lid (head 4.5 x 1.7): head stays inside the lid
# button pedestal (centred in X on the base and the totem; as far forward as the lid allows)
PX = 0.0
PY = IN_Y0 + LID_C + 0.65 + 13.3   # 15.8: pedestal front edge 0.65 behind the lid's front edge
PED, PED_R = 26.6, 3.0        # pedestal outside (= v2's pod flange)
P_IN, P_SK = 20.6, 1.6        # inside, skirt wall (= v2's pod body); skirt sits in the lid opening (0.15 gap)
P_T = 1.2                     # top plate (print-tuned configurator value, as v1/v2)
RAISE = 4.5                   # pedestal top this much higher than v2's pod: LED Button underside parts end 0.3 above the
                              # Pico envelope (Z 25.1, which already includes a margin)
P_TOP = LID_Z1 + P_T + RAISE  # 35.7
LED_TOP = P_TOP - P_T - BTN["ct"]  # 30.0: LED PCB front
LED_LOW = LED_TOP - PCB_T - BTN["cb"]   # 25.4: lowest LED Button part
SKIRT_Z0 = LID_Z0 - 0.5       # 25.5: skirt bottom, carries the snap bumps (they reach down to LID_Z0 - 0.4)


def led_xy(lx, ly):
    """LED Button payload coords -> world, turned 90 deg so its W socket points to the front gap (-Y), as v2."""
    return (PX - (ly - 10.0), PY + (lx - 10.0))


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


def head_recess(x, y, z_face):
    """Screw from below through a plate whose underside is z_face: clearance hole + a d5.0 recess for the pan head,
    closed by a 45 deg cone (no flat ceiling). The head ends up inside the plate."""
    hole = cyl(x, y, z_face - 1, z_face + 20, M25_CLEAR)
    rec = cyl(x, y, z_face - 1, z_face + HEAD_REC, HEAD_D)
    cone = (cq.Workplane("XY").workplane(offset=z_face + HEAD_REC - 0.01).center(x, y).circle(HEAD_D / 2)
            .workplane(offset=(HEAD_D - M25_CLEAR) / 2).circle(M25_CLEAR / 2).loft())
    return hole.union(rec).union(cone)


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
        # bottom corner blocks: full depth, joined to the side wall and the face; both pilots end inside the block
        x0 = u - 3.0 if u < TW / 2 else u - 2.9
        blk = box(x0, x0 + 5.9, 0, BLK_V, -FD, -SF + 0.1)
        blk = blk.cut(cyl(u, COVER_V[0], -FD - 0.1, -FD + 8.0, M25_PILOT))          # cover screw (from the back)
        blk = blk.cut(ycyl(u, -(SF + FD) / 2, -0.1, 8.0, M25_PILOT))               # lid screw (from below)
        adds.append(blk)
    s = s.union(union(*adds))
    _, fx, fy, fw, fh = DISP["feature"]                             # window frames the whole glass
    s = s.cut(box(DU + fx - fw / 2, DU + fx + fw / 2, DV + fy - fh / 2, DV + fy + fh / 2, -SF - 1, 1))
    for (txt, size, v) in TEXT:                                     # engraved into the face (on the bed when printed)
        s = s.cut(engrave(txt, size, TW / 2, v, depth=TEXT_D))
    return cq.Workplane("XY").add(s.val().fix())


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
    l = rrect(-IN_X + LID_C, IN_X - LID_C, IN_Y0 + LID_C, IN_Y1 - LID_C, LID_Z0, LID_Z1, IN_R - LID_C)
    l = soft_edge(l, ">Z", 0.5, 0.8)                               # top edge (on the bed: the lid prints top down)
    # totem screws from below, heads in recesses (they open UPWARD in the print pose)
    for u in (SCREW_U, TW - SCREW_U):
        l = l.cut(head_recess(TX0 + u, TY0 + (SF + FD) / 2, LID_Z0))
    # cable notch under the totem's hollow (closed hole: the totem now stands fully on the lid)
    l = l.cut(box(-NOTCH_X, GROOVE_X + GROOVE_W / 2, TY0 + SF, TY0 + FD, LID_Z0 - 1, LID_Z1 + 1))
    # cable channel in the lid underside, notch -> front gap: opens UPWARD in the print pose (no bridge)
    l = l.cut(box(GROOVE_X - GROOVE_W / 2, GROOVE_X + GROOVE_W / 2, IN_Y0 - 1, TY0 + SF + 1, LID_Z0 - 1, LID_Z0 + GROOVE_D))
    # pedestal opening (its skirt + 0.15)
    o = P_IN / 2 + P_SK + 0.15
    l = l.cut(box(PX - o, PX + o, PY - o, PY + o, LID_Z0 - 1, LID_Z1 + 1))
    # side-screw pilots (v2's tray screws, unchanged)
    zc2 = (LID_Z0 + LID_Z1) / 2
    for sx in (-1, 1):
        xe = sx * (IN_X - LID_C)
        for y in v2.LID_SCREW_Y:
            l = l.cut(cq.Workplane("YZ").workplane(offset=min(xe, xe - sx * 5.0)).center(y, zc2).circle(M25_PILOT / 2).extrude(5.0))
    # outlet grille over the Pico, right of the pedestal, in front of the totem
    for x in (24.0, 28.0, 32.0, 36.0):
        l = l.cut(box(x - 1.0, x + 1.0, 10.0, 28.0, LID_Z0 - 1, LID_Z1 + 1))
    return l


def pedestal():
    o_f, o_s, o_i = PED / 2, P_IN / 2 + P_SK, P_IN / 2
    p = rrect(PX - o_f, PX + o_f, PY - o_f, PY + o_f, LID_Z1, P_TOP, PED_R)
    p = soft_edge(p, ">Z", 0.5, 1.2)                               # top edge (on the bed in the print pose)
    p = p.union(rrect(PX - o_s, PX + o_s, PY - o_s, PY + o_s, SKIRT_Z0, LID_Z1 + 0.01, 1.0))   # skirt in the lid
    p = p.cut(rrect(PX - o_i, PX + o_i, PY - o_i, PY + o_i, LID_Z0 - 1, P_TOP - P_T, 0.8))          # open below
    adds = []
    for (lx, ly) in BTN["holes"]:                                  # LED Button bosses, M2.5 x 6 from below
        x, y = led_xy(lx, ly)
        adds.append(cyl(x, y, LED_TOP, P_TOP - P_T + 0.4, 5.8).cut(cyl(x, y, LED_TOP - 0.1, P_TOP - 0.6, M25_PILOT)))
    p = p.union(union(*adds))
    _, fx, fy, fw, fh = BTN["feature"]
    kx, ky = led_xy(fx, fy)
    p = p.cut(box(kx - fh / 2, kx + fh / 2, ky - fw / 2, ky + fw / 2, P_TOP - P_T - 1, P_TOP + 1))   # turned 90 deg
    # plug slot in the skirt's front wall at the W socket, open at the bottom: the cable drops into the front gap
    sx_, _ = led_xy(3.1, 15.5)
    p = p.cut(box(sx_ - 4.0, sx_ + 4.0, PY - o_s - 1, PY - o_i + 0.01, LID_Z0 - 1, LED_TOP - PCB_T + 0.3))
    # snap bumps under the lid on the left and right skirt walls (v2's: flat top catches the lid, 45 deg below)
    for s in (-1, 1):
        xw = PX + s * o_s
        pts = [(LID_Z0 - 0.05, 0.0), (LID_Z0 - 0.05, 0.35), (LID_Z0 - 0.4, 0.0)]      # (z, out)
        bump = (cq.Workplane("XZ").polyline([(xw + s * d, z) for (z, d) in pts]).close()
                .extrude(-6.0).translate((0, PY - 3.0, 0)))
        p = p.union(bump)
    return p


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
    # the cable's way: through the lid notch up into the totem, and along the channel under the lid
    g["cable_up"] = box(-10.0, 10.0, TY0 + SF + 0.5, TY0 + SF + 8.5, LID_Z0 + 0.05, LID_Z1 + DV - 2.0)
    g["cable_run"] = box(GROOVE_X - 2.5, GROOVE_X + 2.5, IN_Y0 + 1.0, TY0 + SF + 2.0, LID_Z0 + 0.05, LID_Z0 + 2.3)
    g["ledbutton"] = box(PX - 10, PX + 10, PY - 10, PY + 10, LED_LOW, LED_TOP - 0.01)
    sx_, sy_ = led_xy(3.1, 15.5)
    g["led_plug"] = box(sx_ - 3.0, sx_ + 3.0, IN_Y0 + 2.4, sy_ + 2.0, HUB_Z0 + PCB_T + 4.0, LED_TOP - PCB_T - 0.01)
    # pan heads of the totem screws (d4.5 x 1.7) must sit inside the lid
    for i, u in enumerate((SCREW_U, TW - SCREW_U)):
        g["screw_head_%d" % i] = cyl(TX0 + u, TY0 + (SF + FD) / 2, LID_Z0 + HEAD_REC - 1.7, LID_Z0 + HEAD_REC - 0.05, 4.5)
    return g


def clearances():
    """Ghost-to-ghost gaps that the part collision test cannot see."""
    pico_top = v2.HUB_Z0 + PCB_T + PICOHUB["ct"]
    print("LED Button lowest part Z %.1f, Pico envelope top Z %.1f: gap %.1f mm" % (LED_LOW, pico_top, LED_LOW - pico_top))
    print("pedestal skirt bottom Z %.2f (Pico envelope %.1f)" % (SKIRT_Z0, pico_top))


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
        "pedestal": pedestal(),
    }
    bad = []
    for gn, gh in ghosts().items():
        for pn, p in parts.items():
            v = volume(p.intersect(gh))
            if v > 1.0 or (gn.startswith("screw_head") and v > 0.01):
                bad.append((gn, pn, round(v, 2)))
    print("collisions:", bad if bad else "none")
    clearances()
    names = list(parts)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            v = volume(parts[a].intersect(parts[b]))
            if v > 1.0:
                print("  part overlap %s / %s: %.1f mm3" % (a, b, v))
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
    to_mesh(print_pose(parts["pedestal"], True), os.path.join(OUT, "bus-stop-board-totem_pedestal.stl"))
    print("height %.1f; totem %.0f x %.0f x %.0f at Y %.0f-%.0f; Display PCB Z %.0f-%.0f; pedestal at (%.1f, %.1f), top Z %.1f" % (
        T, TW, TD, TH, TY0, TY0 + TD, LID_Z1 + DV, LID_Z1 + DV + 30, PX, PY, P_TOP))
    return parts


if __name__ == "__main__":
    main()
