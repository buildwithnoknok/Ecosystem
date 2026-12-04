# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Mini mushrooms that push onto the noknok Knob and the noknok LED Button (style of the 16x mushroom lamp shade).

    python build.py      # writes out/*.stl and *.step (needs: pip install cadquery)

All heights in a stem are measured from its own bottom. Both stems end at the same height above the housing
face (about 15.6 mm), so the two mushrooms stand level. One cap design fits both stems: print it twice.
"""
import os, math
import cadquery as cq

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")

# --- cap (same idea as the lamp shade: brim, dome, 38 degree cone tip, diamond holes, sleeve on 4 spokes)
CAP_R, CAP_B, CAP_LIP, CAP_W, SLOPE = 9.0, 7.0, 1.2, 1.0, 38.0   # d18: 2 mm air between two caps at 20 mm pitch
SPIGOT_D, SPIGOT_H, FIT_CLR, CRUSH = 9.6, 4.4, 0.15, 0.15          # fit values of the lamp shade (printed, fits)
SLEEVE_W, SPOKE_W, SPOKE_T = 1.2, 1.8, 1.2

# --- Knob: Alps EC11E D-shaft, values from products/focus-timer/build.py
BUSHING_TOP, FLAT_START, SHAFT_END = 11.5, 14.5, 24.5            # above the PCB top
BUSHING_D, SHAFT_D, FLAT_W, BORE = 7.0, 6.0, 4.5, 6.2            # 6.2 = print-tested bore
FACE_TOP, GAP = 6.0 + 1.2, 0.6                                   # configurator box: clearance_top + plate

# --- LED Button: Cherry MX style stem
MX_SPAN, MX_ARM_X, MX_ARM_Y, MX_DEPTH = 4.15, 1.30, 1.20, 4.0    # cross socket; arm widths NOT print-tested
MX_POST_D, MX_POST_H = 5.6, 4.5   # stays slim for the full 4 mm key travel, so it cannot hit the switch housing


def revolve(pts):
    return cq.Workplane("XZ").polyline(pts).close().revolve(360, (0, 0), (0, 1))


def cyl(z0, z1, d):
    return cq.Workplane("XY").workplane(offset=z0).circle(d / 2).extrude(z1 - z0)


def cap():
    # outer profile: vertical lip, ellipse, then a straight cone so it never gets flatter than SLOPE
    def dome(r, b, lip):
        te = math.atan(b / (r * math.tan(math.radians(SLOPE))))
        pts = [(r * math.cos(te * i / 24), lip + b * math.sin(te * i / 24)) for i in range(25)]
        r1, z1 = pts[-1]
        return [(r, 0)] + pts + [(0, z1 + r1 * math.tan(math.radians(SLOPE)))]
    outer = revolve([(0, 0)] + dome(CAP_R, CAP_B, CAP_LIP))
    inner = revolve([(0, -1), (CAP_R - CAP_W, -1)] + dome(CAP_R - CAP_W, CAP_B - CAP_W, CAP_LIP)[1:])
    shell = outer.cut(inner)
    # diamond through-holes in two rings (pointed top = prints without support)
    for z, w, h, n, off in ((3.6, 2.4, 3.4, 12, 0.0), (6.3, 2.0, 2.8, 9, 0.5)):
        for k in range(n):
            c = (cq.Workplane("YZ").polyline([(0, z - h / 2), (w / 2, z), (0, z + h / 2), (-w / 2, z)]).close()
                 .extrude(CAP_R + 1))
            shell = shell.cut(c.rotate((0, 0, 0), (0, 0, 1), 360.0 * (k + off) / n))
    rsi = SPIGOT_D / 2 + FIT_CLR
    rso = rsi + SLEEVE_W
    sleeve = cyl(0, SPIGOT_H - 0.4, 2 * rso).cut(cyl(-1, SPIGOT_H + 1, 2 * rsi))
    for k in range(4):                                            # spokes sleeve -> rim
        s = cq.Workplane("XY").box(CAP_R - CAP_W - rso + 0.6, SPOKE_W, SPOKE_T, centered=(False, True, False))
        sleeve = sleeve.union(s.translate((rso - 0.3, 0, 0)).rotate((0, 0, 0), (0, 0, 1), 90 * k))
    for k in range(6):                                            # crush ribs
        rib = cq.Workplane("XY").box(0.5, 0.8, SPIGOT_H - 0.4, centered=(False, True, False)).translate((rsi - CRUSH, 0, 0))
        sleeve = sleeve.union(rib.rotate((0, 0, 0), (0, 0, 1), 60 * k + 30))
    return shell.union(sleeve)


def decorate(stem, z0, z1, r):
    """Shallow diamond dimples around the belly, echoing the slit stem of the lamp shade."""
    zm, h = (z0 + z1) / 2, (z1 - z0)
    for k in range(10):
        c = (cq.Workplane("YZ").workplane(offset=r - 0.45)
             .polyline([(0, zm - h / 2), (1.1, zm), (0, zm + h / 2), (-1.1, zm)]).close().extrude(2))
        stem = stem.cut(c.rotate((0, 0, 0), (0, 0, 1), 36 * k))
    return stem


def knob_stem():
    bottom = FACE_TOP + GAP                                       # bottom of the stem above the PCB
    cb = BUSHING_TOP - bottom + 0.5
    round_end = FLAT_START - bottom
    bore_end = SHAFT_END - bottom + 0.5
    brim = bore_end + 2.0 - SPIGOT_H                              # the shaft end reaches up into the spigot
    top = brim + SPIGOT_H
    s = revolve([(0, 0), (5.6, 0), (6.2, 2.5), (6.2, 8.0), (5.4, brim - 1.5), (5.4, brim),
                 (SPIGOT_D / 2, brim), (SPIGOT_D / 2, top - 0.4), (SPIGOT_D / 2 - 0.4, top), (0, top)])
    s = decorate(s, 2.0, 10.0, 6.2)
    s = s.cut(cyl(-0.1, cb, BUSHING_D + 0.6)).cut(cyl(cb - 0.01, round_end, BORE))
    flat = BORE / 2 - (FLAT_W + (BORE - SHAFT_D))
    d = cyl(round_end - 0.01, bore_end, BORE).intersect(
        cq.Workplane("XY").box(2 * BORE, 2 * BORE, 40, centered=(True, False, False)).translate((0, flat, 0)))
    return s.cut(d), bottom + brim


def mx_socket():
    def arm(a, b):
        return cq.Workplane("XY").rect(a, b).extrude(MX_DEPTH + 0.1).translate((0, 0, -0.1))
    cross = arm(MX_SPAN, MX_ARM_Y).union(arm(MX_ARM_X, MX_SPAN))
    lead = cq.Workplane("XY").rect(MX_SPAN + 0.5, MX_ARM_Y + 0.5).workplane(offset=0.35).rect(MX_SPAN, MX_ARM_Y).loft()
    lead2 = cq.Workplane("XY").rect(MX_ARM_X + 0.5, MX_SPAN + 0.5).workplane(offset=0.35).rect(MX_ARM_X, MX_SPAN).loft()
    return cross.union(lead).union(lead2)                         # lead-in also absorbs first-layer squish


def led_stem():
    # same brim height above the face as the knob mushroom: the MX stem base is about 5.9 mm above the face
    brim = 9.7
    top = brim + SPIGOT_H
    r = MX_POST_D / 2
    s = revolve([(0, 0), (r, 0), (r, MX_POST_H), (5.4, MX_POST_H + (5.4 - r)), (5.4, 8.0), (5.4, brim - 0.5), (5.4, brim),
                 (SPIGOT_D / 2, brim), (SPIGOT_D / 2, top - 0.4), (SPIGOT_D / 2 - 0.4, top), (0, top)])
    return s.cut(mx_socket())


def mx_coupon():
    """Three bare sockets, 1 / 2 / 3 dots = tight / nominal / loose."""
    global MX_ARM_X, MX_ARM_Y
    base_x, base_y, parts = MX_ARM_X, MX_ARM_Y, None
    for i, d in enumerate((-0.1, 0.0, 0.1)):
        MX_ARM_X, MX_ARM_Y = base_x + d, base_y + d
        p = cyl(0, MX_POST_H + 1.5, MX_POST_D).cut(mx_socket())
        tab = cq.Workplane("XY").box(6, 7, 1.2, centered=(True, False, False)).translate((0, 2.4, 0))
        p = p.union(tab.cut(mx_socket()))
        for k in range(i + 1):
            p = p.union(cq.Workplane("XY").center((k - i / 2) * 1.8, 7.4).circle(0.6).extrude(2.0))
        p = p.translate(((i - 1) * 9, 0, 0))
        parts = p if parts is None else parts.add(p.vals())
    MX_ARM_X, MX_ARM_Y = base_x, base_y
    return parts


def main():
    os.makedirs(OUT, exist_ok=True)
    ks, knob_brim = knob_stem()
    print("brim above PCB: knob %.1f, face %.1f" % (knob_brim, FACE_TOP))
    for name, part in (("mushroom_cap", cap()), ("mushroom_stem_knob", ks), ("mushroom_stem_ledbutton", led_stem()),
                       ("mx_fit_coupon", mx_coupon())):
        bb = part.val().BoundingBox()
        print(name, "solids", len(part.solids().vals()), "valid", all(v.isValid() for v in part.solids().vals()),
              "size %.1f x %.1f x %.1f" % (bb.xlen, bb.ylen, bb.zlen))
        shape = cq.Compound.makeCompound(part.solids().vals())
        cq.exporters.export(shape, os.path.join(OUT, name + ".stl"), tolerance=0.01, angularTolerance=0.1)
        if name != "mx_fit_coupon":
            cq.exporters.export(shape, os.path.join(OUT, name + ".step"))


if __name__ == "__main__":
    main()
