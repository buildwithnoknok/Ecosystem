# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Bus Stop Board, version 2 "slim": pole in the middle of the base, LED Button on the base, 140 mm tall.

    python bus-stop-board-slim/build.py   # writes bus-stop-board-slim/out/*.step, *.stl and previews

Version 1 (`../bus-stop-board/`) stays as it is; this file reuses its helpers and its sign cover.
Needs: pip install cadquery trimesh numpy matplotlib   (Python 3.12)

World frame: X right, Y away from the viewer, Z up (you look from -Y). Parts:
  base   - 86 x 52 x 30 tray, as tight around the PicoHub as it goes. Hub turned 180 deg (USB-C power J1 at the back,
           Qwiic J3/J4 = bus A at the front, 7.5 mm plug gap in front). Ledges carry the lid, 4 side screws hold it.
  top    - lid (sits INSIDE the tray walls) + pole in the middle, one part, prints upright. The pole stands over the
           Pico, so the Display cable runs to it in a 45 deg V-groove under the lid (no bridge).
  sign   - like v1 but mirrored in use: the flag hangs RIGHT of the pole, cable window and screws in its W wall
  sign_cover - v1's cover, unchanged
  pod    - LED Button pod, snaps into the lid on the left (over the hub's free right half, away from the Pico),
           LED turned 90 deg so its plug points to the front gap. Tool-free: a 0.35 mm snap bump under the lid.

Every bed edge is a 45 deg chamfer blended with a radius; every cavity opens upward in its print pose
(lesson from v1's weight pocket): no ceiling prints in the air, only screw-hole tops, short slots and windows.
"""
import os, sys, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "lib"))
import cadquery as cq
from nk_cad import box, cyl, union, to_mesh, volume, MODULES, PICOHUB, PCB_T, M25_PILOT, M25_CLEAR, M25_HEAD

_spec = importlib.util.spec_from_file_location("bsb_v1", os.path.join(HERE, "..", "bus-stop-board", "build.py"))
v1 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(v1)
rrect, soft_edge, countersink, sign_cover = v1.rrect, v1.soft_edge, v1.countersink, v1.sign_cover
SW, SH, SD, SF, FD, DU, DV, WIN_W, SCREW_W = v1.SW, v1.SH, v1.SD, v1.SF, v1.FD, v1.DU, v1.DV, v1.WIN_W, v1.SCREW_W

OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
DISP, BTN = MODULES["display"], MODULES["led_button"]

# ---------------- dimensions (mm) ----------------
T = 140.0                     # top of the pole
WALL = 1.6
BW, BD, BR = 86.0, 52.0, 7.0  # base outside; BR small enough that the 15 mm USB slot stays in the straight back wall
FLOOR = 2.0
HUB_Y0 = WALL + 7.5           # front edge of the hub: 7.5 mm gap for the J3/J4 plugs and the cables
HUB_Z0 = FLOOR + PICOHUB["cb"]
LID_Z0 = HUB_Z0 + PCB_T + PICOHUB["ct"] + 0.9   # lid underside (0.9 above the Pico envelope, as v1)
LID_T = 4.0
LID_Z1 = LID_Z0 + LID_T       # = top of the tray walls (lid sits inside, flush)
LID_C = 0.25                  # lid-to-wall clearance
PX, PY, PS, PR = 0.0, BD / 2, 14.0, 4.0
BORE = 8.5
S_Z0 = T - 4.0 - SH           # sign bottom; the pole ends 4 mm above the sign
S_X0 = PX + PS / 2            # sign W face against the pole's +X face (flag to the right)
S_Y0 = PY - PS / 2
WIN2 = (17.0, 25.0)           # cable window in the sign's W wall (v), next to the Display's W socket (v 21)
SCREW2_V = (11.0, 33.0)       # sign-to-pole screws (v), clear of the cover bosses (v 4.9, 39.1) and the window
GROOVE_X = 19.4               # Display cable: J4 (hub x 20.6) -> along +Y under the lid -> -X to the bore
LID_SCREW_Y = (8.0, 44.0)     # side screws into the lid edge (clear of the pod opening)
# LED Button pod
POD_CX, POD_CY = -26.9, 26.6  # centre of the free hub area left of the Pico (X -41.4..-12.4)
POD_IN, POD_W, POD_FL, POD_T = 20.6, 1.6, 26.6, 1.2   # inner, wall, flange square, top plate (configurator 1.2)
POD_TOP = LID_Z1 + POD_T      # the flange lies on the lid
LED_TOP = POD_TOP - POD_T - BTN["ct"]                 # LED PCB front
POD_BOT = LED_TOP - PCB_T - 0.5                       # body bottom (just below the PCB back)


def hub_xy(hx, hy):
    return (40.0 - hx, HUB_Y0 + 40.0 - hy)


def led_xy(lx, ly):
    """LED Button payload coords -> world, turned 90 deg so its W socket exits to the front (-Y)."""
    return (POD_CX - (ly - 10.0), POD_CY + (lx - 10.0))


def sign_to_world(w):
    return w.rotate((0, 0, 0), (1, 0, 0), 90).translate((S_X0, S_Y0, S_Z0))


def yz_prism(pts, x0, x1):
    return cq.Workplane("YZ").workplane(offset=x0).polyline(pts).close().extrude(x1 - x0)


def xz_prism(pts, y0, y1):
    # XZ workplane normal is -Y: build at y0 and extrude towards +Y
    return cq.Workplane("XZ").workplane(offset=-y0).polyline(pts).close().extrude(-(y1 - y0))


IN_X, IN_Y0, IN_Y1 = BW / 2 - WALL, WALL, BD - WALL      # tray inside
IN_R = 2.5                    # inside corner radius: the hub corners sit 1.3 mm from the back wall (5.4 would clip them)


# ---------------- parts ----------------
def tray():
    t = rrect(-BW / 2, BW / 2, 0, BD, 0, LID_Z1, BR)
    t = soft_edge(t, "<Z", 1.0, 2.5)
    t = t.faces(">Z").edges().fillet(1.2)                       # outer top rim (faces up: plain fillet)
    t = t.cut(rrect(-IN_X, IN_X, IN_Y0, IN_Y1, FLOOR, LID_Z1 + 1, IN_R))
    for (hx, hy) in PICOHUB["holes"]:                          # nk_cad lists the 4 corner holes
        x, y = hub_xy(hx, hy)
        t = t.union(cyl(x, y, FLOOR - 0.1, HUB_Z0, 5.8).cut(cyl(x, y, HUB_Z0 - 6.0, HUB_Z0 + 0.1, M25_PILOT)))
    # lid ledges along the front and back walls: 45 deg underside, so they print from the wall without support
    for (yw, s) in ((IN_Y0, 1), (IN_Y1, -1)):
        pts = [(yw - s * 0.2, LID_Z0 - 1.6), (yw - s * 0.2, LID_Z0), (yw + s * 1.4, LID_Z0)]
        t = t.union(yz_prism(pts, -IN_X + 6, IN_X - 6))
    # side screws into the lid edge (countersunk from outside)
    zc = (LID_Z0 + LID_Z1) / 2
    for sx in (-1, 1):
        for y in LID_SCREW_Y:
            hole = cq.Workplane("YZ").workplane(offset=min(sx * BW / 2, sx * IN_X) - 1).center(y, zc).circle(M25_CLEAR / 2).extrude(WALL + 2)
            cone = (cq.Workplane("YZ").workplane(offset=sx * BW / 2 - sx * 1.62 if sx > 0 else -BW / 2 - 0.01)
                    .center(y, zc).circle(M25_CLEAR / 2 if sx > 0 else M25_HEAD / 2)
                    .workplane(offset=1.63).circle(M25_HEAD / 2 if sx > 0 else M25_CLEAR / 2).loft())
            t = t.cut(hole).cut(cone)
    # back wall: USB-C power slot at J1
    jx, _ = hub_xy(*PICOHUB["usb_power"])
    zj = HUB_Z0 + PCB_T + 1.6
    t = t.cut(box(jx - 7.5, jx + 7.5, BD - WALL - 1, BD + 1, zj - 4.5, zj + 4.5))
    # side inlet vents (low); outlet = lid grille
    for sx in (-1, 1):
        for y in (19.0, 24.0, 29.0, 34.0):
            t = t.cut(box(sx * BW / 2 - 3, sx * BW / 2 + 3, y - 1.0, y + 1.0, FLOOR + 2, FLOOR + 12))
    return t


def top():
    lid = rrect(-IN_X + LID_C, IN_X - LID_C, IN_Y0 + LID_C, IN_Y1 - LID_C, LID_Z0, LID_Z1, IN_R - LID_C)
    lid = lid.faces(">Z").edges().fillet(0.8)
    pole = rrect(PX - PS / 2, PX + PS / 2, PY - PS / 2, PY + PS / 2, LID_Z1 - 0.5, T, PR)
    pole = pole.faces(">Z").edges().fillet(3.0)                 # rounded pole top (faces up)
    t = lid.union(pole)
    # cable bore from under the lid up to the sign window; 45 deg cone on top (no flat ceiling)
    ztop = S_Z0 + WIN2[1]
    t = t.cut(cyl(PX, PY, LID_Z0 - 1, ztop, BORE))
    t = t.cut(cq.Workplane("XY").add(cq.Solid.makeCone(BORE / 2, 0.01, BORE / 2, cq.Vector(PX, PY, ztop - 0.01))))
    # V-groove for the Display cable under the lid (apex up, 45 deg flanks: prints without a bridge)
    g = 2.5
    tri_x = [(GROOVE_X - g, LID_Z0 - 0.1), (GROOVE_X + g, LID_Z0 - 0.1), (GROOVE_X, LID_Z0 + g)]
    t = t.cut(xz_prism(tri_x, IN_Y0, PY + g))
    tri_y = [(PY - g, LID_Z0 - 0.1), (PY + g, LID_Z0 - 0.1), (PY, LID_Z0 + g)]
    t = t.cut(yz_prism(tri_y, PX, GROOVE_X + g))
    # window into the sign and pilots for the two sign screws (stop before the bore)
    xf = PX + PS / 2
    t = t.cut(box(PX, xf + 1, S_Y0 + WIN_W[0], S_Y0 + WIN_W[1], S_Z0 + WIN2[0], S_Z0 + WIN2[1]))
    for v in SCREW2_V:
        t = t.cut(cq.Workplane("YZ").workplane(offset=xf - 4.2).center(S_Y0 + SCREW_W, S_Z0 + v).circle(M25_PILOT / 2).extrude(5.2))
    # LED pod opening
    o = POD_IN / 2 + POD_W + 0.15
    t = t.cut(box(POD_CX - o, POD_CX + o, POD_CY - o, POD_CY + o, LID_Z0 - 1, LID_Z1 + 1))
    # lid side-screw pilots
    zc = (LID_Z0 + LID_Z1) / 2
    for sx in (-1, 1):
        xe = sx * (IN_X - LID_C)
        for y in LID_SCREW_Y:
            t = t.cut(cq.Workplane("YZ").workplane(offset=min(xe, xe - sx * 5.0)).center(y, zc).circle(M25_PILOT / 2).extrude(5.0))
    # outlet grille over the hub's right half (Pico, buck), clear of the groove and the pole
    for x in (26.0, 30.0, 34.0):
        t = t.cut(box(x - 1.0, x + 1.0, 16.0, 40.0, LID_Z0 - 1, LID_Z1 + 1))
    return t


def sign_frame2():
    """v1's sign frame with the pole on its W side: cable window and pole screws in the W wall."""
    s = rrect(0, SW, 0, SH, -FD, 0, 4.0)
    s = soft_edge(s, ">Z", 1.2, 3.0)
    s = s.cut(rrect(WALL + 0.4, SW - WALL - 0.4, WALL + 0.4, SH - WALL - 0.4, -FD - 1, -SF, 2.0))   # 2.0 walls as v1
    adds = []
    for (hx, hy) in DISP["holes"]:
        x, y = DU + hx, DV + hy
        adds.append(cyl(x, y, -SF - DISP["ct"], -SF + 0.4, 5.8).cut(cyl(x, y, -SF - DISP["ct"] - 0.1, -0.6, M25_PILOT)))
    for y in (2.0 + 2.9, SH - 2.0 - 2.9):
        x = 2.0 + 2.9
        adds.append(cyl(x, y, -FD, -SF + 0.1, 5.4).cut(cyl(x, y, -FD - 0.1, -FD + 8.0, M25_PILOT)))
    s = s.union(union(*adds))
    _, fx, fy, fw, fh = DISP["feature"]
    s = s.cut(box(DU + fx - fw / 2, DU + fx + fw / 2, DV + fy - fh / 2, DV + fy + fh / 2, -SF - 1, 1))
    s = s.cut(box(-1, 2.0 + 1, WIN2[0], WIN2[1], -WIN_W[1], -WIN_W[0]))
    for v in SCREW2_V:
        s = s.cut(cq.Workplane("YZ").workplane(offset=-1).center(v, -SCREW_W).circle(M25_CLEAR / 2).extrude(2.0 + 2))
    return s


def pod():
    o_in, o_w, o_f = POD_IN / 2, POD_IN / 2 + POD_W, POD_FL / 2
    p = rrect(POD_CX - o_f, POD_CX + o_f, POD_CY - o_f, POD_CY + o_f, LID_Z1, POD_TOP, 3.0)
    p = soft_edge(p, ">Z", 0.5, 1.2)                             # top edge (on the bed in the print pose)
    body = rrect(POD_CX - o_w, POD_CX + o_w, POD_CY - o_w, POD_CY + o_w, POD_BOT, LID_Z1 + 0.01, 1.0)
    p = p.union(body)
    p = p.cut(rrect(POD_CX - o_in, POD_CX + o_in, POD_CY - o_in, POD_CY + o_in, POD_BOT - 1, POD_TOP - POD_T, 0.8))
    adds = []
    for (lx, ly) in BTN["holes"]:
        x, y = led_xy(lx, ly)
        adds.append(cyl(x, y, LED_TOP, POD_TOP - POD_T + 0.4, 5.8).cut(cyl(x, y, LED_TOP - 0.1, POD_TOP - 0.6, M25_PILOT)))
    p = p.union(union(*adds))
    _, fx, fy, fw, fh = BTN["feature"]
    kx, ky = led_xy(fx, fy)
    p = p.cut(box(kx - fh / 2, kx + fh / 2, ky - fw / 2, ky + fw / 2, POD_TOP - POD_T - 1, POD_TOP + 1))   # turned 90 deg
    # plug slot in the front wall at the W socket, open at the bottom of the body
    sx_, _ = led_xy(3.1, 15.5)
    p = p.cut(box(sx_ - 4.0, sx_ + 4.0, POD_CY - o_w - 1, POD_CY - o_in + 0.01, POD_BOT - 1, LED_TOP - PCB_T + 0.3))
    # snap bumps just under the lid on the left and right walls: flat top catches the lid, 45 deg below
    for s in (-1, 1):
        xw = POD_CX + s * o_w
        pts = [(LID_Z0 - 0.05, 0.0), (LID_Z0 - 0.05, 0.35), (LID_Z0 - 0.4, 0.0)]      # (z, out)
        bump = (cq.Workplane("XZ").polyline([(xw + s * d, z) for (z, d) in pts]).close()
                .extrude(-6.0).translate((0, POD_CY - 3.0, 0)))
        p = p.union(bump)
    return p


def ghosts():
    g = {}
    g["hub_pcb"] = box(-40, 40, HUB_Y0, HUB_Y0 + 40, HUB_Z0 + 0.01, HUB_Z0 + PCB_T + 5.0)
    xa, ya = hub_xy(52.37, 30.46)
    xb, yb = hub_xy(1.37, 9.46)
    g["pico"] = box(xa, xb, ya, yb, HUB_Z0 + PCB_T, HUB_Z0 + PCB_T + PICOHUB["ct"])
    d = box(DU, DU + 40, DV, DV + 30, -SF - DISP["ct"] - PCB_T - DISP["cb"], -SF - DISP["ct"] - 0.01)
    g["display"] = sign_to_world(d)
    g["ledbutton"] = box(POD_CX - 10, POD_CX + 10, POD_CY - 10, POD_CY + 10, LED_TOP - PCB_T - BTN["cb"], LED_TOP - 0.01)
    g["cable_bore"] = cyl(PX, PY, LID_Z1 + 1, S_Z0 + WIN2[0], 6.6)
    sx_, sy_ = led_xy(3.1, 15.5)                                 # LED plug + its way down to the front gap
    g["led_plug"] = box(sx_ - 3.0, sx_ + 3.0, HUB_Y0 - 3.0, sy_ - 2.0, LED_TOP - PCB_T - 3.0, LED_TOP - PCB_T - 0.01)
    return g


def print_pose(w, flip):
    if flip:
        w = w.rotate((0, 0, 0), (1, 0, 0), 180)
    bb = w.val().BoundingBox()
    return w.translate((-(bb.xmin + bb.xmax) / 2, -(bb.ymin + bb.ymax) / 2, -bb.zmin))


def main():
    parts = {
        "base": tray(),
        "top": top(),
        "sign": sign_to_world(sign_frame2()),
        "sign_cover": sign_to_world(sign_cover()),
        "pod": pod(),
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
        print("%-11s valid=%s solids=%d volume=%.0f mm3 bbox=%.1f x %.1f x %.1f" % (
            n, p.val().isValid(), len(p.solids().vals()), volume(p), bb.xlen, bb.ylen, bb.zlen))
        cq.exporters.export(p, os.path.join(OUT, "bus-stop-board-slim_%s.step" % n))
        to_mesh(p, os.path.join(OUT, "_assembly_%s.stl" % n))
    to_mesh(print_pose(parts["base"], False), os.path.join(OUT, "bus-stop-board-slim_base.stl"))
    to_mesh(print_pose(parts["top"], False), os.path.join(OUT, "bus-stop-board-slim_top.stl"))
    to_mesh(print_pose(sign_frame2(), True), os.path.join(OUT, "bus-stop-board-slim_sign.stl"))
    to_mesh(print_pose(sign_cover(), False), os.path.join(OUT, "bus-stop-board-slim_sign_cover.stl"))
    to_mesh(print_pose(parts["pod"], True), os.path.join(OUT, "bus-stop-board-slim_pod.stl"))
    print("height %.1f; base %.0f x %.0f x %.1f; lid %.1f-%.1f; sign Z %.0f-%.0f; LED PCB top %.1f" % (
        T, BW, BD, LID_Z1, LID_Z0, LID_Z1, S_Z0, S_Z0 + SH, LED_TOP))
    return parts


if __name__ == "__main__":
    main()
