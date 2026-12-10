# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Desk Guard housing (poc `desk-guard-v1`): wall or desk box, NO screws in the housing.

    python desk-guard/build.py      # writes desk-guard/out/*.stl (+ *.step, git-ignored)

Three parts, like Christopher's sketch (10 Dec 2026):
  shell  - main housing, open at the front. Printed BACK DOWN. Inside: the PicoHub (upright, on 8 grip pins), the MSA311
           (on the back wall: bumps on the desk reach it through rigid plastic), the LED Button on two long columns (a
           key press pushes the board ONTO its columns; on the cover it would push the board off its pins).
  cover  - front plate, printed FACE DOWN. Carries Display, PIR, VEML7700, TMP102 and Buzzer on columns + grip pins
           (the housing configurator's print-confirmed pins). A lip locates it in the shell; 4 flexing latches click
           it in (open: push the 4 detents in through the windows with a pen tip and lift).
  plate  - optional wall plate: 2 countersunk wall screws; the shell hangs on two studs (keyhole slots in its back,
           slide down 7 mm) and a flexing tongue clicks into a window. Lift firmly to take it off. On a desk the shell
           stands on its two rails without the plate.

World frame: X right, Y up, Z towards the viewer. Inside of the shell: X 0..W_IN, Y 0..H_IN, back wall inner face
Z 0, rim (= cover inner face) Z DZ. Module numbers: housing.json of each module repo / Ecosystem thirdparty-profiles,
read 10 Dec 2026 (payload view, origin = board bottom-left looking at the side the user sees).
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "lib"))
import cadquery as cq
from nk_cad import box, cyl, union, to_mesh, volume, engrave, grip_pin, PCB_T, POST_D

OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

# ---------------- box (mm) ----------------
W_IN, H_IN = 104.0, 86.0      # inside; outside 108 x 90
WALL = 2.0                    # side walls and back
R_IN = 2.0                    # inside corner radius; outside = R_IN + WALL so the wall stays 2.0 on the corners
                              # (bus stop totem r6: outside 7.0 / inside 2.5 printed open corners)
DZ = 37.5                     # back wall inner face -> rim. Set by: Pico top (24.1) + 3.3 mm cable gap + VEML7700 (10.1)
PLATE = 2.0                   # cover plate
LIP_C, LIP_T, LIP_H = 0.2, 1.2, 3.0   # cover lip: clearance to the walls, thickness, depth
CHAMF = 0.8                   # 45 deg chamfer on the edges that lie on the bed (no elephant foot, no overhang)
TEXT = ("noknok", 7.0, 38.5, 20.0)   # engraved in the free space between Buzzer and LED Button (None = no text)
TEXT_D = 1.0

# ---------------- PicoHub MOD-0011 (module-I2C-picohub-MOD-0011 mechanical/housing.json) ----------------
# Upright at the back left, Pico facing the cover. Payload (x, y) -> world: X = HX0 + y, Y = HY1 - x (a 90 deg turn,
# no mirror). The S edge (USB-C POWER J1, JST J5/J6) faces the LEFT wall; J1 ends up low (Y 15): the power cable
# leaves the left side, which works on a desk and on a wall.
HX0, HY1 = 10.0, 83.0         # S edge 10 mm from the left wall (room for the J5/J6 plugs), top edge 3 mm under the top
HUB_Z0 = 4.5                  # PCB back on 4.5 mm columns (THT pin tails 3.5 + 1)
HUB_Z1 = HUB_Z0 + PCB_T
HUB_CT = 18.0                 # Pico 2 W incl. its upright debug connector (profile clearance_top)
HUB_HOLES = [(2.25, 2.25), (37.75, 2.25), (42.25, 2.25), (77.75, 2.25),
             (2.25, 37.75), (37.75, 37.75), (42.25, 37.75), (77.75, 37.75)]
PICO = (1.37, 9.46, 51.0, 21.0)   # keep-out x, y, w, h
J1 = (68.0, 2.84)             # USB-C power, opens S; mouth 0.81 past the edge (HRO TYPE-C-31-M-12, top mount)
USB_SHELL_H = 3.26
USB_HOLE_W, USB_HOLE_H = 12.8, 6.8   # overmold 12.4 x 6.4 + 0.2 per side (bus stop totem); stadium
USB_BLOCK_X = 7.0             # a block on the back wall carries the hole on as a 9 mm tunnel: guides the plug blind
HUB_JST = [(10.0, 3.2, "S"), (20.6, 3.2, "S"), (10.0, 36.8, "N"), (20.6, 36.8, "N")]


def hub_xy(x, y):
    return (HX0 + y, HY1 - x)


# ---------------- LED Button (shell-mounted) ----------------
BTN_O = (51.0, 6.0)           # board origin; right of the PicoHub so its columns stand free on the back wall
BTN_HOLES = [(2.25, 2.25), (17.75, 17.75)]
BTN_FRONT = DZ + PLATE - 5.7  # PCB front 5.7 under the outer face = configurator (1.2 plate + clearance_top 4.5):
                              # the switch stands out exactly as on the print-tuned configurator box
BTN_OPEN = (16.8, 16.6)       # switch body 15.9 x 15.7; configurator 16.4 x 16.2 + 0.2 per side because here the
                              # board is on the shell and the opening on the cover (lip clearance 0.2)
BTN_COL_D, BTN_FLARE = 5.0, 8.0   # 32 mm column, wider foot

# ---------------- MSA311 (back wall, Adafruit 5309) ----------------
MSA_O = (70.0, 30.0)
MSA_Z0 = 3.0                  # back of the board is bare: short columns
MSA_HOLES = [(2.54, 2.54), (22.86, 2.54), (2.54, 15.24), (22.86, 15.24)]   # posts from BEHIND: the LED is on the front
MSA_JST = [(2.54, 8.89, "W"), (22.86, 8.89, "E")]

# ---------------- modules on the cover ----------------
# front = Z of the PCB front face. ct parts on the front, cb on the back. holes (x, y, dia). plugs (edge, x, y, side).
COVER_MODS = [
    dict(n="display", o=(56.0, 50.0), w=40.0, h=30.0, front=DZ + 0.8 - 1.0, cb=3.0,
         holes=[(2.25, 2.25, 2.5), (2.25, 27.75, 2.5), (37.75, 2.25, 2.5), (37.75, 27.75, 2.5)],
         plugs=[("W", 3.1, 15.0, "back"), ("N", 20.0, 26.9, "back")]),
    dict(n="pir", o=(6.0, 38.0), w=38.0, h=22.0, front=DZ - 3.8, cb=4.0,
         holes=[(3, 3, 3.2), (35, 3, 3.2), (3, 19, 3.2), (35, 19, 3.2)],
         plugs=[("W", 3.16, 11.0, "back"), ("E", 34.84, 11.0, "back")]),
    dict(n="veml7700", o=(12.3, 66.0), w=25.4, h=17.78, front=DZ - 3.5, cb=5.0,
         holes=[(2.54, 2.54, 2.5), (22.86, 2.54, 2.5), (22.86, 15.24, 2.5)],    # no post at (2.54, 15.24): power LED
         plugs=[("W", 2.667, 8.89, "front"), ("E", 22.733, 8.89, "front")]),
    dict(n="tmp102", o=(76.5, 6.0), w=25.4, h=25.4, front=DZ - 3.5, cb=5.0,
         holes=[(2.54, 2.54, 3.3), (22.86, 2.54, 3.3), (2.54, 22.86, 3.3), (22.86, 22.86, 3.3)],
         plugs=[("W", 2.73, 12.7, "front")]),        # E socket is against the wall: the TMP102 ends a chain
    dict(n="buzzer", o=(6.0, 6.0), w=20.0, h=20.0, front=DZ - 3.0, cb=3.0,
         holes=[(2.25, 2.25, 2.5), (17.75, 17.75, 2.5)],
         plugs=[("W", 3.1, 15.5, "back"), ("E", 16.9, 4.5, "back")]),
]
MOD = {m["n"]: m for m in COVER_MODS}
DISP_POCKET = 0.8             # the plate is 1.2 over the Display (pocket from inside): glass 0.12 under the outer face,
                              # as on the print-tuned configurator box
DISP_WIN = (19.8, 15.0, 37.5, 18.4)
PIR_HOLE = (19.0, 11.0, 23.0)
VEML_HOLE = (12.7, 13.716, 8.0)
TMP_GRILLE = (12.7, 12.7, 3, 2.8, 2.0)   # centre, n x n, pitch, hole
TMP_SHIELD = (10.4, 1.0, 0.3)            # ring inner dia, wall, gap above the board
BUZ_GRILLE = (10.0, 10.0, 5, 2.5, 1.7)   # configurator buzzer grille (validated)

# ---------------- latches (bus stop totem / configurator idea) ----------------
LATCH_X = (38.0, 88.0)        # on the top and the bottom wall
LATCH_W, LATCH_T = 8.0, 1.2
LATCH_DROP = 10.5             # arm length below the plate (the lip is cut free beside it)
LATCH_BUMP_DZ = 9.0           # detent centre below the plate
LATCH_BUMP_W = 5.0
LATCH_BITE = 0.6              # detent reaches 0.6 past the wall's inside face (arm bends 0.6: strain ~1 %)

# ---------------- vents (slots, long side along Z = upright in the print) ----------------
VENT_X = (13.0, 17.0, 21.0, 25.0, 29.0)  # top and bottom wall, over/under the PicoHub
VENT_Y = (33.0, 37.0, 41.0, 45.0, 49.0)  # left wall, above the USB-C hole
VENT_Z = (8.0, 26.0)

# ---------------- wall plate ----------------
PL_X, PL_Y, PL_T = (54.0, 104.0), (6.0, 86.0), 3.0
STUDS = ((62.0, 78.0), (98.0, 78.0))     # final stud positions; keyhole big hole 7 mm lower
SLIDE = 7.0
NECK_D, HEAD_D, SLOT_W, BIG_D = 3.6, 7.0, 4.0, 8.0
TONGUE = (80.0, 6.0, 6.0, 24.0)          # x centre, y bottom (free end), width, length
TONGUE_T = 1.6
TONGUE_BUMP = (10.0, 0.8)                # y of the detent (and of the window in the back wall), height
WALL_SCREWS = ((66.0, 46.0), (94.0, 46.0))   # countersunk, for 3.5-4 mm wood screws
FEET_X = (5.0, 99.0)                     # two rails under the bottom wall (desk), 4 wide, 1.5 high


# ---------------- helpers ----------------
def rrect(x0, x1, y0, y1, z0, z1, r):
    return box(x0, x1, y0, y1, z0, z1).edges("|Z").fillet(r)


def xz_prism(pts, y0, y1):
    """Polygon in (X, Z), extruded from Y y0 to y1."""
    return cq.Workplane("XZ").workplane(offset=-y0).polyline(pts).close().extrude(-(y1 - y0))


def yz_prism(pts, x0, x1):
    """Polygon in (Y, Z), extruded from X x0 to x1."""
    return cq.Workplane("YZ").workplane(offset=x0).polyline(pts).close().extrude(x1 - x0)


def hole_fit(dia):
    """Post and pin for a hole: the configurator's holeFit (main.js). d2.5 = print-confirmed values; bigger holes
    (PIR 3.2, TMP102 3.3): pin 0.10 under the hole, ribs reach 0.10 into it."""
    if dia == 2.5:
        return POST_D, None
    return 2 * max(2.0, dia / 2 + 1.1), (dia / 2 - 0.10, dia / 2 - 0.20)


def pin(x, y, z_root, up, dia):
    if dia == 2.5:
        return grip_pin(x, y, z_root, up=up)
    peg_r, rib_at = hole_fit(dia)[1]
    s = 1 if up else -1
    z_tip, rib_end = z_root + s * PCB_T, z_root + s * (PCB_T - 0.4)
    p = cyl(x, y, min(z_root, z_tip) - 0.01, max(z_root, z_tip) + 0.01, 2 * peg_r)
    for k in range(3):
        a = 2 * math.pi * k / 3
        p = p.union(cyl(x + rib_at * math.cos(a), y + rib_at * math.sin(a), min(z_root, rib_end) - 0.01,
                        max(z_root, rib_end) + 0.01, 0.6))
    return p


def grid(cx, cy, n, pitch, d, z0, z1):
    out = []
    for i in range(n):
        for j in range(n):
            out.append(cyl(cx + (i - (n - 1) / 2) * pitch, cy + (j - (n - 1) / 2) * pitch, z0, z1, d))
    return union(*out)


def slot_z(x0, x1, y0, y1, z0, z1):
    """Vent slot through a wall, gable top (+Z) so the upright print needs no bridge."""
    if x1 - x0 <= y1 - y0:                    # thin in X: slot in the top / bottom wall
        w = x1 - x0
        pts = [(x0, z0), (x1, z0), (x1, z1 - w / 2), ((x0 + x1) / 2, z1), (x0, z1 - w / 2)]
        return xz_prism(pts, y0, y1)
    w = y1 - y0
    pts = [(y0, z0), (y1, z0), (y1, z1 - w / 2), ((y0 + y1) / 2, z1), (y0, z1 - w / 2)]
    return yz_prism(pts, x0, x1)


# ---------------- shell ----------------
def latch_window_cut(x, top):
    zb = DZ - LATCH_BUMP_DZ
    h = LATCH_BUMP_W / 2 + 0.3
    lo, hi = zb - LATCH_BITE - LIP_C - 0.3, zb + LATCH_BITE + LIP_C + 0.3
    pts = [(x - h, lo), (x + h, lo), (x + h, hi), (x, hi + h), (x - h, hi)]     # gable top: no bridge (print Z up)
    y0, y1 = (H_IN - 0.5, H_IN + WALL + 1) if top else (-WALL - 1, 0.5)
    return xz_prism(pts, y0, y1)


def shell():
    s = rrect(-WALL, W_IN + WALL, -WALL, H_IN + WALL, -WALL, DZ, R_IN + WALL)
    s = s.faces("<Z").edges().chamfer(CHAMF)                     # back edges (on the bed)
    s = s.cut(rrect(0, W_IN, 0, H_IN, 0, DZ + 1, R_IN))
    adds = []
    for (fx, _) in [(x, 0) for x in FEET_X]:                     # desk rails, along Z (upright in the print)
        adds.append(box(fx, fx + 4.0, -WALL - 1.5, -WALL + 0.01, -WALL + CHAMF, DZ - CHAMF).edges("|Z").edges("<Y").chamfer(0.6))
    for (hx, hy) in HUB_HOLES:                                   # PicoHub: columns + grip pins
        x, y = hub_xy(hx, hy)
        adds += [cyl(x, y, -0.01, HUB_Z0, POST_D), grip_pin(x, y, HUB_Z0, up=True)]
    for (mx, my) in MSA_HOLES:                                   # MSA311: short columns + pins on the back wall
        x, y = MSA_O[0] + mx, MSA_O[1] + my
        adds += [cyl(x, y, -0.01, MSA_Z0, POST_D), grip_pin(x, y, MSA_Z0, up=True)]
    btn_back = BTN_FRONT - PCB_T
    for (bx, by) in BTN_HOLES:                                   # LED Button: long columns, flared foot
        x, y = BTN_O[0] + bx, BTN_O[1] + by
        foot = cq.Workplane("XY").center(x, y).circle(BTN_FLARE / 2).workplane(offset=3.0).circle(BTN_COL_D / 2).loft()
        adds += [foot.translate((0, 0, -0.01)), cyl(x, y, 2.9, btn_back, BTN_COL_D), grip_pin(x, y, btn_back, up=True)]
    ux, uy, uz = usb()
    adds.append(box(-0.01, USB_BLOCK_X, uy - 8.5, uy + 8.5, -0.01, uz + USB_HOLE_H / 2 + 1.6))   # USB-C guide block
    s = s.union(union(*adds))
    # USB-C hole: stadium sized for the overmold, through the wall and the guide block (arched top: no bridge)
    s = s.cut(cq.Workplane("YZ").workplane(offset=-WALL - 1).center(uy, uz).slot2D(USB_HOLE_W, USB_HOLE_H)
              .extrude(WALL + USB_BLOCK_X + 2))
    for x in LATCH_X:
        s = s.cut(latch_window_cut(x, True)).cut(latch_window_cut(x, False))
    for x in VENT_X:
        s = s.cut(slot_z(x - 1.0, x + 1.0, H_IN - 0.5, H_IN + WALL + 1, *VENT_Z))
        s = s.cut(slot_z(x - 1.0, x + 1.0, -WALL - 2, 0.5, *VENT_Z))
    for y in VENT_Y:
        s = s.cut(slot_z(-WALL - 1, 0.5, y - 1.0, y + 1.0, *VENT_Z))
    for (sx, sy) in STUDS:                                       # keyhole slots for the wall plate
        k = union(cyl(sx, sy - SLIDE, -WALL - 1, 0.5, BIG_D), cyl(sx, sy, -WALL - 1, 0.5, SLOT_W),
                  box(sx - SLOT_W / 2, sx + SLOT_W / 2, sy - SLIDE, sy, -WALL - 1, 0.5))
        s = s.cut(k)
    tx, _, _, _ = TONGUE                                         # window for the plate's detent
    by, bh = TONGUE_BUMP
    s = s.cut(box(tx - 3.3, tx + 3.3, by - bh - 0.5, by + bh + 0.5, -WALL - 1, 0.5))
    return s


def usb():
    """World X of J1's mouth, Y and Z of its centre."""
    x, y = hub_xy(*J1)
    return HX0 - 0.81, y, HUB_Z1 + USB_SHELL_H / 2


# ---------------- cover ----------------
def latch_arm(x, top):
    yw = H_IN if top else 0.0                                    # wall inner face
    s = 1 if top else -1
    ye = yw - s * LIP_C                                          # arm outer face
    yi = ye - s * LATCH_T
    z0 = DZ - LATCH_DROP
    arm = box(x - LATCH_W / 2, x + LATCH_W / 2, min(ye, yi), max(ye, yi), z0, DZ + 0.01)
    arm = arm.edges("|X").edges("<Z").chamfer(0.5)
    zb = DZ - LATCH_BUMP_DZ
    out = LIP_C + LATCH_BITE
    pts = [(ye - s * 0.01, zb - out), (ye + s * out, zb), (ye - s * 0.01, zb + out)]
    bump = yz_prism(pts, x - LATCH_BUMP_W / 2, x + LATCH_BUMP_W / 2)
    return arm.union(bump)


def mxy(m, x, y):
    return m["o"][0] + x, m["o"][1] + y


def cover():
    c = rrect(-WALL, W_IN + WALL, -WALL, H_IN + WALL, DZ, DZ + PLATE, R_IN + WALL)
    c = c.faces(">Z").edges().chamfer(CHAMF)                     # face edges (on the bed)
    lo = LIP_C
    lip = rrect(lo, W_IN - lo, lo, H_IN - lo, DZ - LIP_H, DZ + 0.01, R_IN - lo)
    lip = lip.cut(rrect(lo + LIP_T, W_IN - lo - LIP_T, lo + LIP_T, H_IN - lo - LIP_T, DZ - LIP_H - 1, DZ + 1, 0.8))
    for x in LATCH_X:                                            # free the lip beside each latch arm
        for y0, y1 in ((H_IN - 3, H_IN), (0, 3)):
            lip = lip.cut(box(x - LATCH_W / 2 - 1.0, x + LATCH_W / 2 + 1.0, y0, y1, DZ - LIP_H - 1, DZ - 0.01))
    c = c.union(lip)
    # Display pocket (plate 1.2 over the Display), then the openings
    d = MOD["display"]
    c = c.cut(box(d["o"][0] - 0.4, d["o"][0] + d["w"] + 0.4, d["o"][1] - 0.4, d["o"][1] + d["h"] + 0.4, DZ - 1, DZ + DISP_POCKET))
    wx, wy = mxy(d, DISP_WIN[0], DISP_WIN[1])
    c = c.cut(box(wx - DISP_WIN[2] / 2, wx + DISP_WIN[2] / 2, wy - DISP_WIN[3] / 2, wy + DISP_WIN[3] / 2, DZ - 1, DZ + PLATE + 1))
    px, py = mxy(MOD["pir"], PIR_HOLE[0], PIR_HOLE[1])
    c = c.cut(cyl(px, py, DZ - 1, DZ + PLATE + 1, PIR_HOLE[2]))
    vx, vy = mxy(MOD["veml7700"], VEML_HOLE[0], VEML_HOLE[1])
    c = c.cut(cyl(vx, vy, DZ - 1, DZ + PLATE + 1, VEML_HOLE[2]))
    bx, by = BTN_O[0] + 10.0, BTN_O[1] + 10.0
    c = c.cut(box(bx - BTN_OPEN[0] / 2, bx + BTN_OPEN[0] / 2, by - BTN_OPEN[1] / 2, by + BTN_OPEN[1] / 2, DZ - 1, DZ + PLATE + 1))
    gx, gy = mxy(MOD["buzzer"], BUZ_GRILLE[0], BUZ_GRILLE[1])
    c = c.cut(grid(gx, gy, BUZ_GRILLE[2], BUZ_GRILLE[3], BUZ_GRILLE[4], DZ - 1, DZ + PLATE + 1))
    tx, ty = mxy(MOD["tmp102"], TMP_GRILLE[0], TMP_GRILLE[1])
    c = c.cut(grid(tx, ty, TMP_GRILLE[2], TMP_GRILLE[3], TMP_GRILLE[4], DZ - 1, DZ + PLATE + 1))
    adds = []
    for m in COVER_MODS:                                         # columns + grip pins (pointing to the back)
        root = DZ + (DISP_POCKET if m["n"] == "display" else 0.0)
        for (hx, hy, dia) in m["holes"]:
            x, y = mxy(m, hx, hy)
            adds += [cyl(x, y, m["front"], root + 0.01, hole_fit(dia)[0]), pin(x, y, m["front"], False, dia)]
    t = MOD["tmp102"]                                            # TMP102 shield ring: the sensor sees room air
    ri, rw, rg = TMP_SHIELD
    adds.append(cyl(tx, ty, t["front"] + rg, DZ + 0.01, ri + 2 * rw).cut(cyl(tx, ty, t["front"], DZ + 1, ri)))
    for x in LATCH_X:
        adds += [latch_arm(x, True), latch_arm(x, False)]
    c = c.union(union(*adds))
    if TEXT:
        txt, size, ex, ey = TEXT
        c = c.cut(engrave(txt, size, ex, ey, depth=TEXT_D).translate((0, 0, DZ + PLATE)))
    return c


# ---------------- wall plate ----------------
def plate():
    z0, z1 = -WALL - PL_T, -WALL
    p = rrect(PL_X[0], PL_X[1], PL_Y[0], PL_Y[1], z0, z1, 3.0).faces("<Z").edges().chamfer(0.6)
    for (sx, sy) in STUDS:                                       # stud: neck, 45 deg cone (bears on the slot edges), head
        neck = cyl(sx, sy, z1 - 0.01, -0.2, NECK_D)
        cone = cq.Workplane("XY").workplane(offset=-0.2).center(sx, sy).circle(NECK_D / 2).workplane(offset=(HEAD_D - NECK_D) / 2).circle(HEAD_D / 2).loft()
        head = cyl(sx, sy, -0.2 + (HEAD_D - NECK_D) / 2 - 0.01, 2.2, HEAD_D)
        p = p.union(neck).union(cone).union(head)
    tx, ty0, tw, tl = TONGUE                                     # flexing tongue: 1 mm slots each side, thinned on the box side
    p = p.cut(box(tx - tw / 2 - 1.0, tx - tw / 2, ty0 - 1, ty0 + tl, z0 - 1, z1 + 1))
    p = p.cut(box(tx + tw / 2, tx + tw / 2 + 1.0, ty0 - 1, ty0 + tl, z0 - 1, z1 + 1))
    p = p.cut(box(tx - tw / 2 - 0.01, tx + tw / 2 + 0.01, ty0 - 1, ty0 + tl, z0 + TONGUE_T, z1 + 1))
    by, bh = TONGUE_BUMP
    rise = z1 - (z0 + TONGUE_T) + bh                             # from the thinned tongue up into the back-wall window
    pts = [(by - rise, z0 + TONGUE_T - 0.01), (by, z0 + TONGUE_T + rise), (by + rise, z0 + TONGUE_T - 0.01)]
    p = p.union(yz_prism(pts, tx - 2.5, tx + 2.5))
    for (wx, wy) in WALL_SCREWS:                                 # countersunk wall screws (head flush on the box side)
        p = p.cut(cyl(wx, wy, z0 - 1, z1 + 1, 4.2))
        p = p.cut(cq.Workplane("XY").workplane(offset=z1 - 2.1).center(wx, wy).circle(2.1).workplane(offset=2.11).circle(4.2).loft())
    return p


# ---------------- ghosts (what must stay free) ----------------
def keep(w, pts, d):
    if not pts:
        return w
    return w.cut(union(*[cyl(x, y, -50, 100, d) for (x, y) in pts]))


def plug_box(edge, x, y, z0, z1):
    if edge == "W":
        return box(x - 4.6, x + 0.5, y - 3.1, y + 3.1, z0, z1)
    if edge == "E":
        return box(x - 0.5, x + 4.6, y - 3.1, y + 3.1, z0, z1)
    if edge == "N":
        return box(x - 3.1, x + 3.1, y - 0.5, y + 4.6, z0, z1)
    return box(x - 3.1, x + 3.1, y - 4.6, y + 0.5, z0, z1)


def ghosts():
    g = {}
    hub_h = [hub_xy(*h) for h in HUB_HOLES]
    g["hub_pcb"] = keep(box(HX0, HX0 + 40, HY1 - 80, HY1, HUB_Z0, HUB_Z1 + 5.0), hub_h, POST_D + 0.4)
    g["hub_tails"] = keep(box(HX0, HX0 + 40, HY1 - 80, HY1, HUB_Z0 - 3.5, HUB_Z0), hub_h, POST_D + 0.4)
    (xa, ya), (xb, yb) = hub_xy(PICO[0], PICO[1]), hub_xy(PICO[0] + PICO[2], PICO[1] + PICO[3])
    g["pico"] = box(min(xa, xb), max(xa, xb), min(ya, yb), max(ya, yb), HUB_Z1, HUB_Z1 + HUB_CT)
    for i, (jx, jy, e) in enumerate(HUB_JST):
        x, y = hub_xy(jx, 0.0 if e == "S" else 40.0)
        _, y = hub_xy(jx, jy)
        g["hub_plug%d" % i] = plug_box("W" if e == "S" else "E", x, y, HUB_Z1, HUB_Z1 + 3.0)
    ux, uy, uz = usb()
    g["usb_overmold"] = (cq.Workplane("YZ").workplane(offset=-25).center(uy, uz)
                         .slot2D(USB_HOLE_W - 0.4, USB_HOLE_H - 0.4).extrude(ux - 0.5 + 25))
    msa_h = [(MSA_O[0] + x, MSA_O[1] + y) for (x, y) in MSA_HOLES]
    g["msa_pcb"] = keep(box(MSA_O[0], MSA_O[0] + 25.4, MSA_O[1], MSA_O[1] + 17.78, MSA_Z0, MSA_Z0 + PCB_T), msa_h, 2.8)
    for i, (x, y, e) in enumerate(MSA_JST):
        z = MSA_Z0 + PCB_T
        g["msa_socket%d" % i] = box(MSA_O[0] + x - 2.2, MSA_O[0] + x + 2.2, MSA_O[1] + y - 3, MSA_O[1] + y + 3, z, z + 2.95)
        g["msa_plug%d" % i] = plug_box(e, MSA_O[0] + (0 if e == "W" else 25.4), MSA_O[1] + y, z, z + 2.95)
    bh = [(BTN_O[0] + x, BTN_O[1] + y) for (x, y) in BTN_HOLES]
    bf = BTN_FRONT
    g["btn_pcb"] = keep(box(BTN_O[0], BTN_O[0] + 20, BTN_O[1], BTN_O[1] + 20, bf - PCB_T, bf), bh, 2.8)
    g["btn_back"] = keep(box(BTN_O[0], BTN_O[0] + 20, BTN_O[1], BTN_O[1] + 20, bf - PCB_T - 3.0, bf - PCB_T), bh, BTN_COL_D + 0.4)
    cx, cy = BTN_O[0] + 10, BTN_O[1] + 10
    g["mx_switch"] = box(cx - 7.95, cx + 7.95, cy - 7.85, cy + 7.85, bf + 0.01, bf + 11.6)
    for i, (e, x, y) in enumerate((("W", 0.0, 15.5), ("E", 20.0, 4.5))):
        g["btn_plug%d" % i] = plug_box(e, BTN_O[0] + x, BTN_O[1] + y, bf - PCB_T - 2.95, bf - PCB_T)
    for m in COVER_MODS:
        n, (ox, oy), f = m["n"], m["o"], m["front"]
        hs = [mxy(m, x, y) for (x, y, _) in m["holes"]]
        g[n + "_pcb"] = keep(box(ox, ox + m["w"], oy, oy + m["h"], f - PCB_T, f), hs, max(d for (_, _, d) in m["holes"]) + 0.3)
        g[n + "_back"] = box(ox, ox + m["w"], oy, oy + m["h"], f - PCB_T - m["cb"], f - PCB_T)
        for i, (e, x, y, side) in enumerate(m["plugs"]):
            ex = ox + (0 if e == "W" else m["w"] if e == "E" else x)
            ey = oy + (m["h"] if e == "N" else y)
            z0, z1 = (f - PCB_T - 2.95, f - PCB_T) if side == "back" else (f, f + 2.95)
            g["%s_plug%d" % (n, i)] = plug_box(e, ex, ey, z0, z1)
            if side == "front":
                g["%s_socket%d" % (n, i)] = box(ox + x - 2.2, ox + x + 2.2, oy + y - 3, oy + y + 3, f, f + 2.95)
    d = MOD["display"]
    wx, wy = mxy(d, DISP_WIN[0], DISP_WIN[1])
    g["display_glass"] = box(wx - 18.26, wx + 18.26, wy - 9.04, wy + 9.04, d["front"], d["front"] + 2.08)
    p = MOD["pir"]
    px, py = mxy(p, PIR_HOLE[0], PIR_HOLE[1])
    g["pir_lens_base"] = box(p["o"][0] + 7.4, p["o"][0] + 30.6, p["o"][1], p["o"][1] + 22.0, p["front"], p["front"] + 3.4)
    g["pir_dome"] = cyl(px, py, p["front"] + 3.4, p["front"] + 16.0, 22.2)
    b = MOD["buzzer"]
    gx, gy = mxy(b, 10, 10)
    g["buzzer_body"] = box(gx - 4.25, gx + 4.25, gy - 4.35, gy + 4.35, b["front"], b["front"] + 3.0)
    t = MOD["tmp102"]
    tx, ty = mxy(t, TMP_GRILLE[0], TMP_GRILLE[1])
    g["tmp102_sensor"] = cyl(tx, ty, t["front"], t["front"] + 1.0, TMP_SHIELD[0] - 0.4)   # parts inside the ring
    return g


def check(parts):
    bad = []
    for gn, gh in ghosts().items():
        for pn, p in parts.items():
            v = volume(p.intersect(gh))
            if v > 0.5:
                bad.append((gn, pn, round(v, 2)))
    print("collisions with boards / plugs:", bad if bad else "none")
    names = list(parts)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            v = volume(parts[a].intersect(parts[b]))
            if v > 0.05:
                print("  part overlap %s / %s: %.2f mm3" % (a, b, v))
    # TMP102 keep-away from the PicoHub (profile: 20 mm, the hub runs warm)
    t = MOD["tmp102"]
    print("TMP102 board edge to PicoHub board edge: %.1f mm (profile asks >= 20)" % (t["o"][0] - (HX0 + 40)))
    print("gap Pico top (Z %.1f) -> deepest cover board back (Z %.1f)" % (
        HUB_Z1 + HUB_CT, min(m["front"] - PCB_T - m["cb"] for m in COVER_MODS)))


def print_pose(w, flip):
    if flip:
        w = w.rotate((0, 0, 0), (1, 0, 0), 180)
    bb = w.val().BoundingBox()
    return w.translate((-(bb.xmin + bb.xmax) / 2, -(bb.ymin + bb.ymax) / 2, -bb.zmin))


def main():
    parts = {"shell": shell(), "cover": cover(), "plate": plate()}
    check(parts)
    for n, p in parts.items():
        bb = p.val().BoundingBox()
        print("%-6s valid=%s solids=%d volume=%.0f mm3 (%.0f g PLA at 100%%) bbox=%.1f x %.1f x %.1f" % (
            n, p.val().isValid(), len(p.solids().vals()), volume(p), volume(p) * 1.24e-3, bb.xlen, bb.ylen, bb.zlen))
        cq.exporters.export(p, os.path.join(OUT, "desk-guard_%s.step" % n))
        to_mesh(p, os.path.join(OUT, "_assembly_%s.stl" % n))
    to_mesh(print_pose(parts["shell"], False), os.path.join(OUT, "desk-guard_shell.stl"))
    to_mesh(print_pose(parts["cover"], True), os.path.join(OUT, "desk-guard_cover.stl"))
    to_mesh(print_pose(parts["plate"], False), os.path.join(OUT, "desk-guard_plate.stl"))
    return parts


if __name__ == "__main__":
    main()
