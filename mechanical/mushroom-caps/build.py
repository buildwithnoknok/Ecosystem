# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Mini mushrooms that push onto the noknok Knob and the noknok LED Button (style of the 16x mushroom lamp shade).

    python build.py      # writes out/*.stl and *.step (needs: pip install cadquery)

All heights in a stem are measured from its own bottom. Caps: d18 (Knob) and d24 (LED Button), both snap onto the
same spigot. Fits are flexures (snap fingers, spring tongue), see README.
"""
import os, math
import cadquery as cq

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")

# --- cap (same idea as the lamp shade: brim, dome, 38 degree cone tip, diamond holes, sleeve on 4 spokes)
SLOPE = 38.0                                                      # cone tip: never flatter than this (as the lamp shade)
# SNAP FIT (7 Dec 2026). Press fits with crush ribs flipped between "very hard" and "no friction" for a 0.05-0.1 mm
# change (Christopher's prints), so they would differ on every printer. Now the cap sleeve is split into 6 thin fingers
# with a hook that clicks into a groove on the stem's spigot: a finger BENDS, so +/-0.1 mm only changes the click a bit.
SPIGOT_D, SPIGOT_H = 9.6, 5.6                                     # spigot r 4.8; groove r 4.4 from 3.8 to 4.6 above its base
# Print 2 (7 Dec): clicked well, but after 10 on/offs it came off with no resistance, and the knob cap turned on the stem.
# Now: pull-off face 60 deg from the axis (push-on stays 45 deg) = about twice the pull-off force at the same bend,
# fingers 0.8 (was 0.7) and longer (spokes 1.0, was 1.2).
# Print 3 (8 Dec): key notches cut the base ring open (weak). Now the ring is closed and carries two inward RIBS that
# slide in two GROOVES down the spigot (Christopher's "diagonal wall", only its two ends): the cap turns the stem.
SNAP_BORE_R, FINGER_T, FINGERS, SLOT_W = 4.92, 0.8, 6, 0.7        # sleeve bore 0.12 clear of the spigot
HOOK_R = 4.6                                                      # hook tip: 0.2 under the spigot surface = the click
RET = math.tan(math.radians(30))                                  # pull-off face: rise per mm of radius (60 deg from the axis)
# Print 4 (8 Dec): ribs 0.6 x 0.45 deep, between spokes: with a little force the ring spread and the cap turned.
# Now the ribs sit on two spokes (the ring cannot spread there), twice as wide and reach 0.75 into the spigot.
KEY_ANGLES = (0.0, 180.0)                                         # on the spokes, under two finger slits
RIB_W, RIB_R, GROOVE_W, GROOVE_R = 1.2, 4.05, 1.4, 3.9            # rib 0.1 clear per side, 0.15 at the groove floor
SPOKE_W, SPOKE_T = 1.8, 1.0

# --- Knob: Alps EC11E D-shaft, values from products/focus-timer/build.py
BUSHING_TOP, FLAT_START, SHAFT_END = 11.5, 14.5, 24.5            # above the PCB top
BUSHING_D, SHAFT_D, FLAT_W, BORE = 7.0, 6.0, 4.5, 6.25           # print 3: 6.4 + tongue 0.32 too loose; the tongue below holds the shaft
# (prints: a rigid 6.2 bore was very tight, 6.3 had no friction). The flat of the shaft (1.5 from the centre) rests on two
# rigid lands 0.1 clear (they carry the turning), and a tongue between them is pressed TONGUE_PRESS into it at its tip.
FLAT_Y, TONGUE_W, TONGUE_PRESS = -1.6, 3.0, 0.32               # print 2: 0.25 a tiny bit loose (with bore 6.4)
FACE_TOP, GAP = 6.0 + 1.2, 0.6                                   # configurator box: clearance_top + plate

# --- LED Button: Cherry MX switch (KiCad footprint SW_Cherry_MX_1.00u). Heights above the PCB: housing top 11.6
# (housing.json), stem top 15.2 (Cherry: 18.5 total minus 3.3 pins) -> 9.5 above the housing face (PCB 4.5 + plate 1.2).
# Socket, post and bowl heights are copied from Christopher's printed and proven "cheese keycap V2" (measured from its STL,
# 4 Dec 2026): cross 4.15 span x 1.35 arms, round post d6.0, post bottom flush with the skirt, cavity ceiling 5.0 above it.
MX_SPAN, MX_ARM_X, MX_ARM_Y = 4.15, 1.35, 1.35
MX_DEPTH, MX_POST_D, MX_CEIL = 5.4, 6.0, 5.0                     # keycap socket 7.0 deep; 5.4 is still deeper than the MX cross
MX_TRAVEL = 4.0
STEM_TOP_ABOVE_FACE = 15.2 - 5.7                                 # Cherry datasheet, used only for the press-check picture
SKIRT = 3.6                                                      # ASSUMED cross length: post bottom this far below the stem top
BOWL_IN, BOWL_IN_R, BOWL_OUT, BOWL_OUT_R = 16.4, 1.0, 18.8, 2.6   # inner clears the 15.9 x 15.7 switch body
FUNNEL_TOP_R = 4.0                                               # funnel inside at the neck (outside 5.4)
FUNNEL_RINGS = ((2.3, 2.0, 3.0, 12, 0.0), (5.3, 1.6, 2.4, 12, 0.5))   # z above the bowl top, width, height, count, offset


def revolve(pts):
    return cq.Workplane("XZ").polyline(pts).close().revolve(360, (0, 0), (0, 1))


def cyl(z0, z1, d):
    return cq.Workplane("XY").workplane(offset=z0).circle(d / 2).extrude(z1 - z0)


KNOB_CAP = dict(R=9.0, B=7.0, lip=1.2, w=1.0, rings=((3.6, 2.4, 3.4, 12, 0.0), (6.3, 2.0, 2.8, 9, 0.5)))
LED_CAP = dict(R=12.0, B=9.3, lip=1.4, w=1.1, rings=((4.8, 3.0, 4.3, 16, 0.0), (8.4, 2.6, 3.6, 12, 0.5)))


def cap(R, B, lip, w, rings):
    # outer profile: vertical lip, ellipse, then a straight cone so it never gets flatter than SLOPE
    def dome(r, b, lip):
        te = math.atan(b / (r * math.tan(math.radians(SLOPE))))
        pts = [(r * math.cos(te * i / 24), lip + b * math.sin(te * i / 24)) for i in range(25)]
        r1, z1 = pts[-1]
        return [(r, 0)] + pts + [(0, z1 + r1 * math.tan(math.radians(SLOPE)))]
    outer = revolve([(0, 0)] + dome(R, B, lip))
    inner = revolve([(0, -1), (R - w, -1)] + dome(R - w, B - w, lip)[1:])
    shell = outer.cut(inner)
    # diamond through-holes in two rings (pointed top = prints without support)
    for z, dw, h, n, off in rings:
        for k in range(n):
            c = (cq.Workplane("YZ").polyline([(0, z - h / 2), (dw / 2, z), (0, z + h / 2), (-dw / 2, z)]).close()
                 .extrude(R + 1))
            shell = shell.cut(c.rotate((0, 0, 0), (0, 0, 1), 360.0 * (k + off) / n))
    return shell.union(snap_sleeve(R - w))


def snap_sleeve(rim):
    """The cap's fastener: a sleeve on 4 spokes, slit into FINGERS fingers above the spokes, each with a hook near its
    tip. Printed brim down: the hook's lower face (lead-in) is 45 degrees, its upper face (retention) also 45 degrees,
    so the cap clicks on and pulls off with about the same force (repairable)."""
    ri, ro, top = SNAP_BORE_R, SNAP_BORE_R + FINGER_T, 5.05
    sleeve = revolve([(ri + 0.4, 0), (ro, 0), (ro, top), (ri, top), (ri, 4.65 + (ri - HOOK_R) * RET), (HOOK_R, 4.65),
                      (HOOK_R, 4.37), (ri, 4.05), (ri, 0.4)])
    for k in range(4):                                            # spokes sleeve -> rim
        sp = cq.Workplane("XY").box(rim - ro + 0.6, SPOKE_W, SPOKE_T, centered=(False, True, False))
        sleeve = sleeve.union(sp.translate((ro - 0.3, 0, 0)).rotate((0, 0, 0), (0, 0, 1), 90 * k))
    for k in range(FINGERS):                                      # slits from the spoke top to the finger tips
        a = 360.0 * k / FINGERS                                   # slits at 0, 60 .. deg: two over spokes
        slot = (cq.Workplane("XY").box(3.0, SLOT_W, 12, centered=(False, True, False)).translate((ri - 1.0, 0, SPOKE_T)))
        sleeve = sleeve.cut(slot.rotate((0, 0, 0), (0, 0, 1), a))
    for ka in KEY_ANGLES:                                         # ribs on the closed base ring (printed on the bed),
        rib = (cq.Workplane("XZ").polyline([(RIB_R + 0.3, 0), (ri + 0.05, 0), (ri + 0.05, SPOKE_T), (RIB_R, SPOKE_T),
                                            (RIB_R, 0.3)]).close()  # 45 degree lead-in at the bottom
               .extrude(RIB_W / 2, both=True).rotate((0, 0, 0), (0, 0, 1), ka))
        sleeve = sleeve.union(rib)
    return sleeve


def spigot_grooves(S):
    """Cutter: two vertical grooves from the spigot tip down to just below its seat S, for the cap's ribs."""
    g = None
    for ka in KEY_ANGLES:
        k = (cq.Workplane("XY").box(3.0, GROOVE_W, SPIGOT_H + 1.0, centered=(False, True, False))
             .translate((GROOVE_R, 0, S - 0.3)).rotate((0, 0, 0), (0, 0, 1), ka))
        g = k if g is None else g.union(k)
    return g


def spigot_pts(S):
    """Spigot above its seat S (where the cap sleeve sits): r 4.8, 45 degree groove down to r 4.4, head, tip chamfer."""
    return [(4.8, S + 3.4), (4.4, S + 3.8), (4.4, S + 4.6), (4.8, S + 4.6 + 0.4 * RET), (4.8, S + 5.2), (4.4, S + 5.6),
            (0, S + 5.6)]


def snap_numbers():
    """Finger strain at the click: cantilever from the spoke top to the middle of the hook, eps = 1.5 t d / L^2."""
    L = (4.37 + 4.65) / 2 - SPOKE_T
    for d in (0.1, 0.2, 0.3):                                     # click depth: weak printer / nominal / tight printer
        print("  snap finger: click %.1f mm -> strain %.1f %%" % (d, 100 * 1.5 * FINGER_T * d / L ** 2))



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
    s = revolve([(0, 0), (5.6, 0), (6.2, 2.5), (6.2, 8.0), (5.4, brim - 1.5), (5.4, brim), (4.8, brim)] + spigot_pts(brim))
    s = s.cut(spigot_grooves(brim))
    s = decorate(s, 2.0, 10.0, 6.2)
    s = s.cut(cyl(-0.1, cb, BUSHING_D + 0.6)).cut(cyl(cb - 0.01, round_end, BORE))
    d = cyl(round_end - 0.01, bore_end, BORE).intersect(
        cq.Workplane("XY").box(2 * BORE, 2 * BORE, 40, centered=(True, False, False)).translate((0, FLAT_Y, 0)))
    s = s.cut(d)
    # spring tongue: pocket behind the middle of the flat, tongue rooted on the pocket floor, free at the top. Its face
    # ramps from flush (root) to TONGUE_PRESS into the shaft flat (tip), so the shaft slides in and is held without play.
    p0, t_top = round_end + 0.5, bore_end - 0.6
    s = s.cut(cq.Workplane("XY").box(TONGUE_W + 0.8, 3.4 + FLAT_Y + 0.01, bore_end - p0, centered=(True, False, False))
              .translate((0, -3.4, p0)))
    face_tip = -1.5 + TONGUE_PRESS                               # shaft flat at -1.5
    tongue = (cq.Workplane("YZ").polyline([(-2.9, p0 - 0.01), (FLAT_Y, p0 - 0.01), (face_tip, t_top), (-2.9, t_top)]).close()
              .extrude(TONGUE_W).translate((-TONGUE_W / 2, 0, 0)))
    return s.union(tongue), bottom + brim


def mx_socket():
    def arm(a, b):
        return cq.Workplane("XY").rect(a, b).extrude(MX_DEPTH + 0.1).translate((0, 0, -0.1))
    cross = arm(MX_SPAN, MX_ARM_Y).union(arm(MX_ARM_X, MX_SPAN))
    lead = cq.Workplane("XY").rect(MX_SPAN + 0.5, MX_ARM_Y + 0.5).workplane(offset=0.35).rect(MX_SPAN, MX_ARM_Y).loft()
    lead2 = cq.Workplane("XY").rect(MX_ARM_X + 0.5, MX_SPAN + 0.5).workplane(offset=0.35).rect(MX_ARM_X, MX_SPAN).loft()
    return cross.union(lead).union(lead2)                         # lead-in also absorbs first-layer squish


def rr_pts(size, r, n=192):
    """Rounded square as a polygon, one point per angle step (so it can be lofted onto a circle with n points)."""
    h, pts = size / 2, []
    def inside(x, y):
        dx, dy = max(abs(x) - (h - r), 0), max(abs(y) - (h - r), 0)
        return abs(x) <= h and abs(y) <= h and math.hypot(dx, dy) <= r
    for i in range(n):
        a = 2 * math.pi * i / n
        lo, hi = 0.0, size
        for _ in range(40):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if inside(m * math.cos(a), m * math.sin(a)) else (lo, m)
        pts.append((lo * math.cos(a), lo * math.sin(a)))
    return pts


def led_stem():
    """Keycap-style stem, built in USE pose (z = 0 at the skirt bottom, opening down). A square bowl swallows the top
    of the switch, diamond windows in the bowl let the backlight out. Above the bowl a hollow funnel (wall about 1 mm,
    within 45 degrees) narrows to the neck; two rings of diamond holes in it throw light up under the cap. The cross post
    is a d6 column that hangs from the solid neck through the funnel. In print pose (flipped) every cavity opens up."""
    ceil = MX_CEIL                                                # like the keycap: post bottom = skirt bottom = z 0
    taper = 7.4
    neck = ceil + taper
    brim = neck + 1.0
    tip = brim + SPIGOT_H
    bowl = cq.Workplane("XY").polyline(rr_pts(BOWL_OUT, BOWL_OUT_R)).close().extrude(ceil)
    n = 192
    circ = [(5.4 * math.cos(2 * math.pi * i / n), 5.4 * math.sin(2 * math.pi * i / n)) for i in range(n)]
    loft = (cq.Workplane("XY").workplane(offset=ceil).polyline(rr_pts(BOWL_OUT, BOWL_OUT_R)).close()
            .workplane(offset=taper).polyline(circ).close().loft(ruled=True))
    # 45 degree shoulder (no ledge in the upside-down print); the sleeve's 45 degree mouth sits on it: seat S = brim - 0.52
    S = brim - 0.52
    head = revolve([(0, neck - 0.01), (5.4, neck - 0.01), (5.4, S - 0.08), (4.8, S + 0.52)] + spigot_pts(S)).cut(spigot_grooves(S))
    brim, tip = S, S + SPIGOT_H
    s = bowl.union(loft).union(head)
    s = s.cut(cq.Workplane("XY").workplane(offset=-0.1).polyline(rr_pts(BOWL_IN, BOWL_IN_R)).close().extrude(ceil + 0.1))
    circ_in = [(FUNNEL_TOP_R * math.cos(2 * math.pi * i / n), FUNNEL_TOP_R * math.sin(2 * math.pi * i / n)) for i in range(n)]
    s = s.cut(cq.Workplane("XY").workplane(offset=ceil - 0.01).polyline(rr_pts(BOWL_IN, BOWL_IN_R)).close()
              .workplane(offset=taper + 0.01).polyline(circ_in).close().loft(ruled=True))
    post_bot = 0.0
    s = s.union(cyl(post_bot, neck + 0.01, MX_POST_D)).cut(mx_socket().translate((0, 0, post_bot)))
    for z, dw, h, n_h, off in FUNNEL_RINGS:                       # funnel holes, radial, start outside the d6 column
        for k in range(n_h):
            d = (cq.Workplane("YZ").workplane(offset=MX_POST_D / 2 + 0.6)
                 .polyline([(0, ceil + z - h / 2), (dw / 2, ceil + z), (0, ceil + z + h / 2), (-dw / 2, ceil + z)]).close()
                 .extrude(8))
            s = s.cut(d.rotate((0, 0, 0), (0, 0, 1), 360.0 * (k + off) / n_h))
    for k in range(4):                                            # 3 backlight windows per side, pointed top and bottom
        for x in (-4.6, 0.0, 4.6):
            d = (cq.Workplane("YZ").workplane(offset=BOWL_IN / 2 - 0.5)
                 .polyline([(x, 0.9), (x + 1.1, 2.6), (x, 4.3), (x - 1.1, 2.6)]).close().extrude(3))
            s = s.cut(d.rotate((0, 0, 0), (0, 0, 1), 90 * k))
    return s, dict(ceil=ceil, brim=brim, post_bot=post_bot)


def mx_coupon():
    """Three bare sockets, opening UP like in the printed stem: 1 / 2 / 3 dots = arms 1.30 / 1.35 (keycap) / 1.40."""
    global MX_ARM_X, MX_ARM_Y
    base_x, base_y, parts = MX_ARM_X, MX_ARM_Y, None
    H = MX_DEPTH + 1.5
    for i, d in enumerate((-0.05, 0.0, 0.05)):
        MX_ARM_X, MX_ARM_Y = base_x + d, base_y + d
        sock = mx_socket().mirror("XY").translate((0, 0, H))
        p = cyl(0, H, MX_POST_D).union(cq.Workplane("XY").box(6, 7, 1.2, centered=(True, False, False)).translate((0, 2.4, 0)))
        p = p.cut(sock)
        for k in range(i + 1):
            p = p.union(cq.Workplane("XY").center((k - i / 2) * 1.8, 7.4).circle(0.6).extrude(2.0))
        p = p.translate(((i - 1) * 9, 0, 0))
        parts = p if parts is None else parts.add(p.vals())
    MX_ARM_X, MX_ARM_Y = base_x, base_y
    return parts


def snap_test():
    """Quick print (about 15 min): a short post with the real spigot (print upright) and a ring with the real snap
    sleeve (print flat). Click them together and pull apart before printing the mushrooms."""
    post = revolve([(0, 0), (7.0, 0), (7.0, 1.6), (5.4, 1.6), (5.4, 3.0), (4.8, 3.0)] + spigot_pts(3.0)).cut(spigot_grooves(3.0))
    ring = snap_sleeve(8.2).union(cq.Workplane("XY").circle(9.0).circle(7.6).extrude(SPOKE_T))
    return post.union(ring.translate((20, 0, 0)))


def press_check(stem, info):
    """Ghost the switch (face plate + switch body as a box, without the middle 8 x 8 where the stem slides) at rest and
    at full press; report collisions and the skirt-to-face gap."""
    face = -(STEM_TOP_ABOVE_FACE - SKIRT)                         # face height in stem coordinates, key at rest
    housing_top = SKIRT - (15.2 - 11.6)
    for press in (0.0, MX_TRAVEL):
        z0 = face + press
        body = (cq.Workplane("XY").box(15.9, 15.7, housing_top - face, centered=(True, True, False)).translate((0, 0, z0))
                .cut(cq.Workplane("XY").box(8, 8, 40, centered=(True, True, False)).translate((0, 0, z0 - 1))))
        plate = cq.Workplane("XY").box(30, 30, 1.2, centered=(True, True, False)).translate((0, 0, z0 - 1.2))
        hit = sum(v.Volume() for v in stem.intersect(body.union(plate)).solids().vals())
        print("  press %.1f mm: skirt %.2f mm above the face, collision %.2f mm3" % (press, -z0, hit))


def main():
    os.makedirs(OUT, exist_ok=True)
    ks, knob_brim = knob_stem()
    ls, info = led_stem()
    print("knob: brim %.1f above PCB = %.1f above the face" % (knob_brim, knob_brim - FACE_TOP))
    print("led button: brim %.1f above the face at rest" % (STEM_TOP_ABOVE_FACE - SKIRT + info["brim"]))
    press_check(ls, info)
    snap_numbers()
    flip = lambda p: p.rotate((0, 0, 0), (1, 0, 0), 180).translate((0, 0, info["brim"] + SPIGOT_H))
    for name, part in (("mushroom_cap_knob", cap(**KNOB_CAP)), ("mushroom_cap_ledbutton", cap(**LED_CAP)),
                       ("mushroom_stem_knob", ks), ("mushroom_stem_ledbutton", flip(ls)), ("mx_fit_coupon", mx_coupon()),
                       ("snap_test", snap_test())):
        bb = part.val().BoundingBox()
        print(name, "solids", len(part.solids().vals()), "valid", all(v.isValid() for v in part.solids().vals()),
              "size %.1f x %.1f x %.1f, z %.2f" % (bb.xlen, bb.ylen, bb.zlen, bb.zmin))
        shape = cq.Compound.makeCompound(part.solids().vals())
        cq.exporters.export(shape, os.path.join(OUT, name + ".stl"), tolerance=0.01, angularTolerance=0.1)
        if name not in ("mx_fit_coupon", "snap_test"):
            cq.exporters.export(shape, os.path.join(OUT, name + ".step"))


if __name__ == "__main__":
    main()
