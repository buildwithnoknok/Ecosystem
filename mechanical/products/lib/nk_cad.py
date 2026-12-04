# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""nk_cad.py - small CadQuery helpers for noknok product housings (exploration, Nov 2026).

Module data (board size, mounting holes, clearances, window) comes from each module repo's
`mechanical/housing.json` (spec: Ecosystem mechanical/housing-profile.md). Values are copied here
with the date they were read; a module change means re-reading its housing.json.

Coordinates of a module are "payload view": origin = bottom-left corner of the PCB looking at the
side the user touches, x right, y up. A face plate is built in a LOCAL frame (x right, y up the
slope, z OUT of the face); `to_desk` rotates it onto the slanted face of a wedge.
"""
import math
import cadquery as cq

PCB_T = 1.6
M25_PILOT = 2.4       # pilot for an M2.5 self-tapping steel screw in PLA: fit coupon 20 Nov 2026 (2.0-2.3 would not take the screw, 2.4 holds)
M25_CLEAR = 2.7       # clearance hole for an M2.5 screw
M25_HEAD = 4.8        # countersink diameter for an M2.5 pan/cheese head

# --- modules (payload view, mm) - source: module repos mechanical/housing.json, read 20 Nov 2026 ---
MODULES = {
    "knob": dict(w=20, h=20, ct=6.0, cb=3.0,
                 holes=[(2.25, 2.25), (17.75, 17.75)],
                 feature=("round", 10.0, 10.25, 7.5)),            # shaft/bushing hole d7.5 at (10, 10.25)
    "led_button": dict(w=20, h=20, ct=4.5, cb=3.0,
                       holes=[(2.25, 2.25), (17.75, 17.75)],
                       feature=("rect", 10.0, 10.0, 16.4, 16.2)),  # switch body 15.9 x 15.7 + clearance
    "buzzer": dict(w=20, h=20, ct=3.0, cb=3.0,
                   holes=[(2.25, 2.25), (17.75, 17.75)],
                   feature=("grille", 10.0, 10.0, 8.5)),           # MLT-8530 sound port d8.5
    "display": dict(w=40, h=30, ct=1.0, cb=3.0,
                    holes=[(2.25, 2.25), (2.25, 27.75), (37.75, 2.25), (37.75, 27.75)],
                    feature=("rect", 19.8, 15.0, 37.5, 18.4)),     # window frames the whole glass
}
PICOHUB = dict(w=80, h=40, ct=18.0, cb=3.5,
               holes=[(2.25, 2.25), (77.75, 2.25), (2.25, 37.75), (77.75, 37.75)],
               usb_power=(68.0, 2.84))                              # J1 USB-C, opens on the S edge


def box(x0, x1, y0, y1, z0, z1):
    return cq.Workplane("XY").box(x1 - x0, y1 - y0, z1 - z0, centered=False).translate((x0, y0, z0))


def cyl(x, y, z0, z1, d):
    return cq.Workplane("XY").workplane(offset=z0).center(x, y).circle(d / 2.0).extrude(z1 - z0)


def union(*ws):
    out = ws[0]
    for w in ws[1:]:
        out = out.union(w)
    return out


def hex_grille(cx, cy, z0, z1, hole_d, pitch, radius):
    """Hex pattern of round holes inside a circle of `radius` (for the buzzer's sound port)."""
    pts = []
    rows = int(radius / (pitch * 0.866)) + 1
    for j in range(-rows, rows + 1):
        for i in range(-rows - 1, rows + 2):
            x = cx + (i + 0.5 * (j % 2)) * pitch
            y = cy + j * pitch * 0.866
            if math.hypot(x - cx, y - cy) <= radius - hole_d / 2:
                pts.append((x, y))
    out = None
    for (x, y) in pts:
        c = cyl(x, y, z0, z1, hole_d)
        out = c if out is None else out.union(c)
    return out


def to_desk(w, theta_deg, front_height):
    """Local face frame -> desk frame: tilt about X by theta, front edge at (y=0, z=front_height)."""
    return w.rotate((0, 0, 0), (1, 0, 0), theta_deg).translate((0, 0, front_height))


def to_mesh(shape, path_stl, tol=0.02, ang=0.1):
    cq.exporters.export(shape, path_stl, tolerance=tol, angularTolerance=ang)


def volume(w):
    return sum(s.Volume() for s in w.solids().vals())


def _offset(w, d):
    """2D offset of a closed planar wire: d > 0 grows the enclosed area, d < 0 shrinks it (checked by area, because the
    sign OCC uses depends on the wire's winding). OCC fails on some glyph outlines (Lilita One "u", "S"); then offset a
    polygon copy of the outline (a point every 0.05 mm, far below what a 0.4 mm nozzle can show)."""
    a0 = cq.Face.makeFromWires(w).Area()

    def right(out):
        if not out or any(x.wrapped.IsNull() for x in out):
            return False
        a = sum(cq.Face.makeFromWires(x).Area() for x in out)
        if not (a > a0 if d > 0 else a < a0):
            return False
        # OCC's arc offset of some glyphs (Lilita One "s") is a fine-looking wire whose solid is invalid
        return all(cq.Solid.extrudeLinear(_up(x), cq.Vector(0, 0, 0.2)).isValid() for x in out)

    n = max(40, int(w.Length() / 0.05))
    poly = cq.Wire.makePolygon([w.positionAt(i / n) for i in range(n)], close=True)
    for src, kind in ((w, "arc"), (poly, "intersection")):
        for sd in (d, -d):
            try:
                out = src.offset2D(sd, kind)
                if right(out):
                    return out
            except Exception:
                pass
    raise ValueError("offset failed")


def _up(w):
    """Planar face from a closed wire, normal +Z. A polygon wire wound the other way gives a face pointing down, and the
    solid extruded from it is inside-out for the booleans (it left a loose island in the "u")."""
    f = cq.Face.makeFromWires(w)
    return f if f.normalAt().z > 0 else cq.Face(f.wrapped.Reversed())


FONT_LILITA = __import__("os").path.join(__import__("os").path.dirname(__file__), "fonts", "LilitaOne-Regular.ttf")


def engrave(txt, size, x, y, depth=1.2, step=0.2, font=FONT_LILITA):
    """Solid to CUT for text engraved into a face that lies on the print bed (face at z = 0, material below, z < 0).

    The letters narrow by `step` per `step` of depth (a 45 deg V, built as one step per 0.2 mm layer), so no layer has to
    bridge across a letter stroke: printed face down, every step is a 45 deg overhang, like any other wall. Strokes wider
    than 2 x depth keep a small flat floor (width = stroke - 2 x depth). Printing the first layer in another colour makes
    the letters show the second colour. Holes in letters (o, B) grow by the same step, so the counters stay standing.
    Lilita One = the noknok wordmark font (SIL OFL 1.1, lib/fonts/OFL.txt)."""
    t = cq.Workplane("XY").text(txt, size, 1.0, fontPath=font, halign="center", valign="center")
    letters = []
    n = int(round(depth / step))
    for f in t.faces("<Z").vals():
        out = None                                     # one letter (glyph face) at a time, checked on its own
        for k in range(n):
            d = k * step
            try:
                outs = [f.outerWire()] if d == 0 else _offset(f.outerWire(), -d)
            except Exception:
                break
            outs = [w for w in outs if cq.Face.makeFromWires(w).Area() > 0.3]    # smaller: below a 0.4 mm nozzle
            if not outs:
                break
            z0, z1 = -(k + 1) * step, (0.01 if k == 0 else -k * step + 0.01)
            # fix(): moving a solid to its step height can trip OCC's tolerance check (same as the totem rotation)
            steps = [cq.Solid.extrudeLinear(_up(w), cq.Vector(0, 0, z1 - z0)).translate((0, 0, z0)).fix() for w in outs]
            if not all(st.isValid() for st in steps):
                break                                  # a self-touching sliver: the V ends one step earlier
            layer = None
            for st in steps:
                layer = cq.Workplane("XY").add(st) if layer is None else layer.union(cq.Workplane("XY").add(st))
            for iw in f.innerWires():
                hole = iw if d == 0 else _offset(iw, d)[0]
                layer = layer.cut(cq.Workplane("XY").add(cq.Solid.extrudeLinear(_up(hole), cq.Vector(0, 0, 2.0)).translate((0, 0, z0 - 0.5)).fix()))
            if not layer.solids().vals() or not all(st.isValid() for st in layer.solids().vals()):
                break                                  # the grown hole ate the stroke: the V ends here
            nxt = layer if out is None else out.union(layer)
            if not all(st.isValid() for st in nxt.solids().vals()):
                break
            out = nxt
        if out is not None:
            letters += out.solids().vals()
    out = cq.Workplane("XY").add(letters)
    bb = out.val().BoundingBox() if len(out.vals()) == 1 else cq.Compound.makeCompound(out.vals()).BoundingBox()
    return out.translate((x - (bb.xmin + bb.xmax) / 2, y - (bb.ymin + bb.ymax) / 2, 0))


# --- column + grip pin, as the housing configurator (main.js gripPeg / PEG_RIB, PRINT-CONFIRMED 17 Nov 2026) ---
POST_D = 4.0          # column that presses on the PCB around the M2.5 hole (configurator BOX.postR 2.0)
PIN_D, PIN_LEN = 2.3, 1.6   # pin in the d2.5 hole, as long as the PCB is thick (configurator pegR 1.15, pegLen 1.6)
PIN_RIB = dict(r=0.3, at=1.05, lead=0.4)   # 3 vertical crush ribs reach r 1.35 = 0.10 mm interference; they stop
                                            # `lead` before the pin tip so the hole starts over the plain pin


def grip_pin(x, y, z_root, up=True, length=PIN_LEN):
    """Pin with 3 crush ribs standing on a column top at z_root, pointing up (+Z) or down (-Z). The board is pushed
    onto it and stays by friction; it still pulls off by hand. Ribs start at the root, so they print from the column.
    length: PCB thickness for a board; longer to hold a part in a d2.5 hole (e.g. a cover)."""
    s = 1 if up else -1
    z_tip = z_root + s * length
    rib_end = z_root + s * (length - PIN_RIB["lead"])
    p = cyl(x, y, min(z_root, z_tip) - (0.01 if up else 0), max(z_root, z_tip) + (0 if up else 0.01), PIN_D)
    for k in range(3):
        a = 2 * math.pi * k / 3
        rx, ry = x + PIN_RIB["at"] * math.cos(a), y + PIN_RIB["at"] * math.sin(a)
        p = p.union(cyl(rx, ry, min(z_root, rib_end) - (0.01 if up else 0), max(z_root, rib_end) + (0 if up else 0.01), 2 * PIN_RIB["r"]))
    return p

