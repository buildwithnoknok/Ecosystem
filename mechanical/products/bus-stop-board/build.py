# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Bus Stop Board housing: a small bus stop sign (poc `bus-stop-board-v1`), 150 mm tall.

    python bus-stop-board/build.py        # writes bus-stop-board/out/*.step, *.stl and previews

Needs: pip install cadquery trimesh numpy matplotlib   (Python 3.12, same as the other products)

What it looks like (world frame: X right, Y away from the viewer, Z up; you look at it from -Y):
  base     - 100 x 57 x 26 tray on the ballast block: PicoHub flat inside (turned 180 deg, so its USB-C power J1 and the Qwiic
             ports J5/J6 face the back), 4 standoffs, corner columns for the lid and ballast screws
  top      - ONE printed part: base lid + pole (14 mm square, bore d8.5 for the Qwiic cable) + a 45 deg
             flared capital + a platform that carries the button cap. Prints upright, no support.
  sign     - flag on the left of the pole with the noknok Display (landscape), screwed to the pole
  cover    - back cover of the sign
  cap      - LED Button housing on top of the pole, slides over the platform
  ballast  - ballast block under the base: 3 cells open upward for weight (washers, steel balls), prints flat

Rounded edges, printable: every edge that lies on the bed in the print pose is a 45 degree chamfer blended
into the wall with a radius ("soft edge"): it looks round and never overhangs more than 45 degrees. Edges
that face up in the print pose are plain fillets.

Cabling: PicoHub J5 (bus B) -> 200 mm Qwiic cable up the pole -> lower window into the sign -> Display;
Display (other port) -> 100 mm cable -> upper window -> up the pole -> LED Button.
Module data: nk_cad.MODULES / PICOHUB (= each module's mechanical/housing.json).
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "lib"))
import cadquery as cq
from nk_cad import box, cyl, union, to_mesh, volume, MODULES, PICOHUB, PCB_T, M25_PILOT, M25_CLEAR, M25_HEAD

OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

DISP, BTN = MODULES["display"], MODULES["led_button"]

# ---------------- main dimensions (mm) ----------------
T = 150.0                     # total height (top of the button cap); Christopher: 13-16 cm
WALL = 2.0
# base tray
BW, BD, BR = 100.0, 57.0, 8.0     # width, depth, vertical corner radius
FLOOR = 10.0                  # top of the tray floor: ballast block 8 + tray floor 2
LID_Z, LID_T = 34.0, 3.0      # tray walls end at LID_Z; the lid (part of `top`) sits on them
HUB_Y0 = 4.0                  # front edge of the PicoHub board (2 mm from the front wall)
HUB_Z0 = FLOOR + PICOHUB["cb"]    # underside of the hub PCB
# pole
PX, PY, PS, PR = 25.0, 49.5, 14.0, 3.0   # centre over the gap behind the hub, right above J5/J6
BORE = 8.5                    # a JST-SH plug is ~5 x 4.3 mm (diagonal 6.6): it slides through
# sign (local frame: u right from the W outer edge, v up from the bottom, z = 0 front face, -SD back)
SW, SH, SD = 54.0, 44.0, 15.0
SF = 2.0                      # front plate (2.0 like the wedge: room for the M2.5 x 4 display screws)
SCOV = 1.6                    # back cover
FD = SD - SCOV                # frame depth
S_X0 = PX - PS / 2 - SW       # sign spans X [S_X0, pole -X face]
S_Y0 = PY - PS / 2            # sign front = pole front
S_Z0 = 80.0                   # sign bottom
DU, DV = 8.0, 6.0             # Display PCB origin in sign coords (6 mm left of it for the W plug, 7 above for N)
WIN_V = ((8.0, 16.0), (28.0, 36.0))   # cable windows in the E wall (v ranges): lower = in, upper = out
WIN_W = (7.0, 12.0)           # their depth range (behind the Display PCB and its parts)
SCREW_V, SCREW_W = (5.2, 22.0), 10.6  # sign-to-pole screws (v), depth: head sits behind the PCB parts
# button cap + platform
CI_X, CI_Y = 28.0, 21.0       # cap inner (7 mm left of the LED Button for its plug, 0.5 mm elsewhere)
CAP_PLATE = 1.2               # same plate as the print-tuned configurator (key 16.4 x 16.2, clearance_top 4.5)
CAVITY = 7.0                  # under the LED Button PCB: its parts (3.0) + room for the plug and the cable bend
PCB_TOP = T - CAP_PLATE - BTN["ct"]              # LED Button PCB front
PLAT_T = 4.0
PLAT1 = PCB_TOP - PCB_T - CAVITY                 # platform top
PLAT0 = PLAT1 - PLAT_T                           # platform bottom = bottom of the cap shell
PL_X, PL_Y = CI_X - 0.5, CI_Y - 0.5              # platform (0.25 clearance per side in the cap)
FLARE0 = PLAT0 - (PL_X - PS) / 2                 # 45 degree flare from the pole to the platform
assert FLARE0 > S_Z0 + SH + 0.5, "flare would hit the sign"
B_X0, B_Y0 = PX - CI_X / 2 + 7.0, PY - BTN["h"] / 2   # LED Button PCB origin (payload view = top view)


# ---------------- helpers ----------------
def rrect(x0, x1, y0, y1, z0, z1, r):
    return box(x0, x1, y0, y1, z0, z1).edges("|Z").fillet(r)


def soft_edge(w, face_sel, c=1.2, r=3.0):
    """45 deg chamfer on the edges of `face_sel` (the face that lies on the bed), then round the chamfer into
    the walls. Looks like a fillet, prints without support. Falls back to the plain chamfer if OCC refuses."""
    w = w.faces(face_sel).chamfer(c)
    bb = w.val().BoundingBox()
    z_edge = bb.zmin + c if face_sel == "<Z" else bb.zmax - c
    sel = cq.selectors.BoxSelector((bb.xmin - 1, bb.ymin - 1, z_edge - 0.01), (bb.xmax + 1, bb.ymax + 1, z_edge + 0.01))
    try:
        out = w.edges(sel).fillet(r)
        return out if out.val().isValid() else w
    except Exception:
        return w


def countersink(x, y, z_face, down=True):
    """Clearance hole + countersink cone for an M2.5 head on the face at z_face.
    down=True: the face looks up (screw goes down); down=False: the face looks down (screw goes up)."""
    hole = cyl(x, y, z_face - 20, z_face + 20, M25_CLEAR)
    if down:
        cone = (cq.Workplane("XY").workplane(offset=z_face - 1.62).center(x, y).circle(M25_CLEAR / 2)
                .workplane(offset=1.63).circle(M25_HEAD / 2).loft())
    else:
        cone = (cq.Workplane("XY").workplane(offset=z_face - 0.01).center(x, y).circle(M25_HEAD / 2)
                .workplane(offset=1.63).circle(M25_CLEAR / 2).loft())
    return hole.union(cone)


def hub_xy(hx, hy):
    """PicoHub board coords -> world X, Y (turned 180 deg: its S edge with J1, J5, J6 faces the back)."""
    return (40.0 - hx, HUB_Y0 + 40.0 - hy)


def sign_to_world(w):
    """Sign local (u, v, z) -> world: X = S_X0 + u, Y = S_Y0 - z, Z = S_Z0 + v."""
    return w.rotate((0, 0, 0), (1, 0, 0), 90).translate((S_X0, S_Y0, S_Z0))


# ---------------- parts ----------------
TRAY_SCREWS = [(sx * (BW / 2 - WALL - 3.0), y) for sx in (-1, 1) for y in (WALL + 3.0, BD - WALL - 3.0)]
# Ballast block under the tray (v2, Christopher 3 Dec: the v1 pocket opened DOWNWARD, so its cell ceilings and ribs
# printed in the air). Now a separate part that prints flat with its cells open UPWARD - no bridge at all. Fill it on
# the table, screw it under the tray (4x from below into the tray's corner columns); the tray floor closes the cells.
BAL = dict(t=8.0, floor=2.0, x=38.0, y0=WALL + 2.0, y1=BD - WALL - 2.0, rib=3.0, n=3)
TRAY_FLOOR = FLOOR - BAL["t"]                     # 2.0: the tray floor on top of the ballast block
BAL_REC = 4.0                                     # head recess depth from below (M2.5 x 8 screws, see head_recess)


def tray():
    z0 = BAL["t"]                                  # the tray sits on the ballast block
    t = rrect(-BW / 2, BW / 2, 0, BD, z0, LID_Z, BR)
    t = t.cut(rrect(-BW / 2 + WALL, BW / 2 - WALL, WALL, BD - WALL, FLOOR, LID_Z + 1, BR - WALL))
    for (x, y) in TRAY_SCREWS:                     # corner columns: lid screws from the top, ballast screws from below
        col = cyl(x, y, FLOOR - 0.1, LID_Z, 6.4)
        col = col.cut(cyl(x, y, LID_Z - 8.0, LID_Z + 0.1, M25_PILOT)).cut(cyl(x, y, z0 - 0.1, z0 + 8.0, M25_PILOT))
        t = t.union(col)
    for (hx, hy) in PICOHUB["holes"]:              # PicoHub standoffs, pilot 6 mm deep
        x, y = hub_xy(hx, hy)
        t = t.union(cyl(x, y, FLOOR - 0.1, HUB_Z0, 5.8).cut(cyl(x, y, HUB_Z0 - 6.0, HUB_Z0 + 0.1, M25_PILOT)))
    # back wall: USB-C power slot at J1 (15 x 9 lets a normal overmould pass, see REVIEW-Theo W3)
    jx, _ = hub_xy(*PICOHUB["usb_power"])
    zc = HUB_Z0 + PCB_T + 1.6
    t = t.cut(box(jx - 7.5, jx + 7.5, BD - WALL - 1, BD + 1, zc - 4.5, zc + 4.5))
    # side vents (inlet, low); outlet is the lid grille
    for sx in (-1, 1):
        for y in (16.0, 22.0, 28.0, 34.0, 40.0):
            t = t.cut(box(sx * BW / 2 - 3, sx * BW / 2 + 3, y - 1.0, y + 1.0, FLOOR + 2, FLOOR + 14))
    return t


def ballast():
    b = rrect(-BW / 2, BW / 2, 0, BD, 0, BAL["t"], BR)
    b = soft_edge(b, "<Z", 1.0, 2.5)                # desk edge (on the bed): round, printable
    cw = (2 * BAL["x"] - (BAL["n"] - 1) * BAL["rib"]) / BAL["n"]
    x = -BAL["x"]
    for i in range(BAL["n"]):                      # cells open upward: walls rise from the bed, nothing in the air
        b = b.cut(rrect(x, x + cw, BAL["y0"], BAL["y1"], BAL["floor"], BAL["t"] + 1, 1.5))
        x += cw + BAL["rib"]
    for (x, y) in TRAY_SCREWS:                     # screws from below, pan heads sunk in a recess (fix 4 Dec 2026)
        b = b.cut(head_recess(x, y, 0.0))
    return b


def head_recess(x, y, z_face):
    """Screw from below through the block: clearance hole + a d5.0 recess BAL_REC deep for the M2.5 pan head (4.5 x 1.7),
    closed by a 45 deg cone (no flat ceiling). Fix 4 Dec 2026: the old 1.63 mm countersink left an M2.5 x 6 short of the
    tray columns (8 mm block) and its head under the feet. Now M2.5 x 8: head inside the block, about 4.2 mm bite."""
    hole = cyl(x, y, z_face - 1, z_face + BAL["t"] + 1, M25_CLEAR)
    rec = cyl(x, y, z_face - 1, z_face + BAL_REC, 5.0)
    cone = (cq.Workplane("XY").workplane(offset=z_face + BAL_REC - 0.01).center(x, y).circle(2.5)
            .workplane(offset=(5.0 - M25_CLEAR) / 2).circle(M25_CLEAR / 2).loft())
    return hole.union(rec).union(cone)


def ballast_volume():
    cw = (2 * BAL["x"] - (BAL["n"] - 1) * BAL["rib"]) / BAL["n"]
    return BAL["n"] * cw * (BAL["y1"] - BAL["y0"]) * (BAL["t"] - BAL["floor"])


def top():
    lid = rrect(-BW / 2, BW / 2, 0, BD, LID_Z, LID_Z + LID_T, BR).faces(">Z").edges().fillet(2.5)
    pole = rrect(PX - PS / 2, PX + PS / 2, PY - PS / 2, PY + PS / 2, LID_Z + LID_T - 0.5, FLARE0 + 0.01, PR)
    flare = (cq.Workplane("XY").workplane(offset=FLARE0).center(PX, PY).rect(PS, PS)
             .workplane(offset=PLAT0 - FLARE0).rect(PL_X, PL_Y).loft())
    plat = rrect(PX - PL_X / 2, PX + PL_X / 2, PY - PL_Y / 2, PY + PL_Y / 2, PLAT0, PLAT1, 1.5)
    t = union(lid, pole, flare, plat)
    t = t.cut(cyl(PX, PY, LID_Z - 1, PLAT1 + 1, BORE))                    # cable bore, base to cap
    for (x, y) in TRAY_SCREWS:
        t = t.cut(countersink(x, y, LID_Z + LID_T))
    for x in (-36, -30, -24, -18, -12, -6, 0, 6):                          # outlet grille over the hub
        t = t.cut(box(x - 1.0, x + 1.0, 12, 36, LID_Z - 1, LID_Z + LID_T + 1))
    xf = PX - PS / 2                                                       # pole face against the sign
    for (v0, v1) in WIN_V:                                                 # cable windows
        t = t.cut(box(xf - 1, PX, S_Y0 + WIN_W[0], S_Y0 + WIN_W[1], S_Z0 + v0, S_Z0 + v1))
    for v in SCREW_V:                                                      # sign screws: pilot stops before the bore
        hole = cq.Workplane("YZ").workplane(offset=xf - 1).center(S_Y0 + SCREW_W, S_Z0 + v).circle(M25_PILOT / 2).extrude(5.2)
        t = t.cut(hole)
    for sx in (-1, 1):                                                     # cap screws into the platform ends
        xe = PX + sx * PL_X / 2
        hole = (cq.Workplane("YZ").workplane(offset=min(xe, xe - sx * 6.5)).center(PY, PLAT0 + PLAT_T / 2)
                .circle(M25_PILOT / 2).extrude(6.5 + 0.5))
        t = t.cut(hole.translate((0.25 * sx, 0, 0)))
    return t


def sign_frame():
    s = rrect(0, SW, 0, SH, -FD, 0, 4.0)
    s = soft_edge(s, ">Z", 1.2, 3.0)                     # front edge (on the bed in the print pose)
    s = s.cut(rrect(WALL, SW - WALL, WALL, SH - WALL, -FD - 1, -SF, 2.0))
    adds = []
    for (hx, hy) in DISP["holes"]:                       # Display bosses, M2.5 x 4 from behind, 0.6 skin
        x, y = DU + hx, DV + hy
        adds.append(cyl(x, y, -SF - DISP["ct"], -SF + 0.4, 5.8).cut(cyl(x, y, -SF - DISP["ct"] - 0.1, -0.6, M25_PILOT)))
    for y in (WALL + 2.9, SH - WALL - 2.9):              # cover bosses on the W side (clear of the PCB and plugs)
        x = WALL + 2.9
        adds.append(cyl(x, y, -FD, -SF + 0.1, 5.4).cut(cyl(x, y, -FD - 0.1, -FD + 8.0, M25_PILOT)))
    s = s.union(union(*adds))
    _, fx, fy, fw, fh = DISP["feature"]                  # window frames the whole glass
    s = s.cut(box(DU + fx - fw / 2, DU + fx + fw / 2, DV + fy - fh / 2, DV + fy + fh / 2, -SF - 1, 1))
    for (v0, v1) in WIN_V:                               # cable windows in the E wall
        s = s.cut(box(SW - WALL - 1, SW + 1, v0, v1, -WIN_W[1], -WIN_W[0]))
    for v in SCREW_V:                                    # screws into the pole: clearance through the E wall
        s = s.cut(cq.Workplane("YZ").workplane(offset=SW - WALL - 1).center(v, -SCREW_W).circle(M25_CLEAR / 2).extrude(WALL + 2))
    return s


def sign_cover():
    c = rrect(0, SW, 0, SH, -SD, -FD, 4.0)
    c = soft_edge(c, "<Z", 0.6, 1.5)
    for y in (WALL + 2.9, SH - WALL - 2.9):
        c = c.cut(countersink(WALL + 2.9, y, -SD, down=False))
    # two locating lips along the N and S walls (W half only: the E side has the pole screw heads)
    for (y0, y1) in ((WALL + 0.25, WALL + 1.45), (SH - WALL - 1.45, SH - WALL - 0.25)):
        c = c.union(box(10.0, 36.0, y0, y1, -FD - 0.01, -FD + 3.0))
    return c


def cap():
    x0, x1, y0, y1 = PX - CI_X / 2 - WALL, PX + CI_X / 2 + WALL, PY - CI_Y / 2 - WALL, PY + CI_Y / 2 + WALL
    c = rrect(x0, x1, y0, y1, PLAT0, T, 4.0)
    c = soft_edge(c, ">Z", 1.0, 2.5)                     # top edge (on the bed in the print pose)
    c = c.faces("<Z").edges().fillet(0.8)
    c = c.cut(rrect(x0 + WALL, x1 - WALL, y0 + WALL, y1 - WALL, PLAT0 - 1, T - CAP_PLATE, 2.0))
    adds = []
    for (hx, hy) in BTN["holes"]:                        # bosses down to the PCB front, M2.5 x 6 from below
        x, y = B_X0 + hx, B_Y0 + hy
        adds.append(cyl(x, y, PCB_TOP, T - CAP_PLATE + 0.4, 5.8).cut(cyl(x, y, PCB_TOP - 0.1, T - 0.6, M25_PILOT)))
    c = c.union(union(*adds))
    _, fx, fy, fw, fh = BTN["feature"]
    c = c.cut(box(B_X0 + fx - fw / 2, B_X0 + fx + fw / 2, B_Y0 + fy - fh / 2, B_Y0 + fy + fh / 2, T - CAP_PLATE - 1, T + 1))
    for sx in (-1, 1):                                   # screws into the platform ends
        xw = x1 if sx > 0 else x0
        c = c.cut(cq.Workplane("YZ").workplane(offset=min(xw, xw - sx * WALL) - 0.5).center(PY, PLAT0 + PLAT_T / 2)
                  .circle(M25_CLEAR / 2).extrude(WALL + 1))
    return c


# ---------------- ghosts (board stand-ins) for the collision check ----------------
def ghosts():
    g = {}
    g["hub_pcb"] = box(-40, 40, HUB_Y0, HUB_Y0 + 40, HUB_Z0 + 0.01, HUB_Z0 + PCB_T + 5.0)
    xa, ya = hub_xy(52.37, 30.46)
    xb, yb = hub_xy(1.37, 9.46)
    g["pico"] = box(xa, xb, ya, yb, HUB_Z0 + PCB_T, HUB_Z0 + PCB_T + PICOHUB["ct"])
    d = box(DU, DU + 40, DV, DV + 30, -SF - DISP["ct"] - PCB_T - DISP["cb"], -SF - DISP["ct"] - 0.01)
    g["display"] = sign_to_world(d)
    g["ledbutton"] = box(B_X0, B_X0 + 20, B_Y0, B_Y0 + 20, PCB_TOP - PCB_T - BTN["cb"], PCB_TOP - 0.01)
    g["cable_bore"] = cyl(PX, PY, LID_Z + LID_T + 1, PLAT0 - 1, 6.6)   # a plug must pass the whole bore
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
        "sign": sign_to_world(sign_frame()),
        "sign_cover": sign_to_world(sign_cover()),
        "cap": cap(),
        "ballast": ballast(),
    }
    bad = []
    for gn, gh in ghosts().items():
        for pn, p in parts.items():
            v = volume(p.intersect(gh))
            if v > 1.0:
                bad.append((gn, pn, round(v, 1)))
    print("collisions >1 mm3:", bad if bad else "none")
    names = list(parts)
    for i, a in enumerate(names):                         # printed parts must not overlap each other
        for b in names[i + 1:]:
            v = volume(parts[a].intersect(parts[b]))
            if v > 1.0:
                print("  part overlap %s / %s: %.1f mm3" % (a, b, v))
    for n, p in parts.items():
        bb = p.val().BoundingBox()
        print("%-11s valid=%s solids=%d volume=%.0f mm3 bbox=%.1f x %.1f x %.1f" % (
            n, p.val().isValid(), len(p.solids().vals()), volume(p), bb.xlen, bb.ylen, bb.zlen))
        cq.exporters.export(p, os.path.join(OUT, "bus-stop-board_%s.step" % n))
        to_mesh(p, os.path.join(OUT, "_assembly_%s.stl" % n))
    # STL in PRINT pose: base, top, ballast as they are; sign face down; cover and cap outside face down
    to_mesh(print_pose(parts["base"], False), os.path.join(OUT, "bus-stop-board_base.stl"))
    to_mesh(print_pose(parts["top"], False), os.path.join(OUT, "bus-stop-board_top.stl"))
    to_mesh(print_pose(sign_frame(), True), os.path.join(OUT, "bus-stop-board_sign.stl"))
    to_mesh(print_pose(sign_cover(), False), os.path.join(OUT, "bus-stop-board_sign_cover.stl"))
    to_mesh(print_pose(parts["cap"], True), os.path.join(OUT, "bus-stop-board_cap.stl"))
    to_mesh(print_pose(parts["ballast"], False), os.path.join(OUT, "bus-stop-board_ballast.stl"))
    print("ballast cells %.1f cm3 = about %.0f g of steel" % (ballast_volume() / 1000, ballast_volume() / 1000 * 7.85 * 0.6))
    print("total height %.1f mm; sign Z %.0f-%.0f; flare from %.1f; platform %.1f-%.1f" % (
        T, S_Z0, S_Z0 + SH, FLARE0, PLAT0, PLAT1))
    return parts


if __name__ == "__main__":
    main()
