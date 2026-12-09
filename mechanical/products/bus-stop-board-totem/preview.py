# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Preview pictures of the Bus Stop Board v3 "totem" housing (run build.py first)."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "lib"))
from preview import load, render, box_mesh
O = os.path.join(HERE, "out")
NAMES = ("base", "lid", "totem", "cover", "pedestal", "keycap")
COL = {"base": (0.55, 0.78, 0.55), "lid": (0.62, 0.45, 0.9), "totem": (0.95, 0.75, 0.3),
       "cover": (0.85, 0.6, 0.25), "pedestal": (0.4, 0.7, 0.95), "keycap": (0.85, 0.9, 0.95)}
asm = {n: load(os.path.join(O, "_assembly_%s.stl" % n)) for n in NAMES}
render([asm[n] for n in NAMES], os.path.join(O, "preview_assembly.png"), views=((20, -35), (0, 0), (20, 145)),
       titles=["assembled, from front-left", "front", "from behind (cover, chimney slots)"], colors=[COL[n] for n in NAMES])

# Open back: cover left off; grey = the Display (behind its window) and the Qwiic cable's way down to the lid notch.
# World numbers from build.py: totem X -28..28, front Y 31, Display PCB X -19.8..20.2, Z 96..126.
GREY, DARK = (0.55, 0.55, 0.58), (0.25, 0.25, 0.28)
extra = [box_mesh(-19.8, 20.2, 34.0, 38.6, 96.0, 126.0)]                 # Display PCB + parts
cable = [box_mesh(-24.5, -22.5, 38.0, 40.0, 50.0, 112.0),                # W plug, down the left column (beside the PCB)
         box_mesh(-24.5, 15.0, 38.0, 40.0, 48.0, 50.0),                  # across, above the corner block
         box_mesh(13.0, 15.0, 34.0, 40.0, 26.5, 50.0),                   # down through the lid notch
         box_mesh(13.0, 15.0, 3.0, 34.0, 26.5, 28.0)]                    # forward in the lid channel to the front gap (J4)
names = ("base", "lid", "totem", "pedestal", "keycap")
render([asm[n] for n in names] + extra + cable, os.path.join(O, "preview_open_back.png"), views=((25, 150), (0, 180)),
       titles=["cover off, from behind: Display (grey), cable (dark)", "cover off, straight from behind"],
       colors=[COL[n] for n in names] + [GREY] + [DARK] * len(cable), size=6)

for n in ("base", "lid", "totem", "cover", "pedestal", "keycap"):
    m = load(os.path.join(O, "bus-stop-board-totem_%s.stl" % n))
    render([m], os.path.join(O, "preview_%s.png" % n), views=((35, 35), (-35, 35)), titles=[n + " (print pose)", n + " from below"],
           colors=[COL[n]])

# Two-colour print as Christopher plans it: the first layer (0.2 mm of the face) in one colour, the rest in another.
# Everything of the totem within 0.2 mm of its front face (world Y 31.0) is drawn dark, deeper surfaces light:
# the engraved "noknok / Bus Stop" then shows in the body colour on a dark face.
t = asm["totem"]
first = t.triangles_center[:, 1] < 31.0 + 0.2
FIRST, BODY = (0.2, 0.22, 0.28), (0.95, 0.8, 0.35)
render([t.submesh([first.nonzero()[0]], append=True), t.submesh([(~first).nonzero()[0]], append=True)],
       os.path.join(O, "preview_two_colour.png"), views=((0, 0),),
       titles=["front, first layer dark + body light (the engraving shows in the body colour)"], colors=[FIRST, BODY], size=6)

# Screwless mounts, cut in half (X = 0 for the button, X = -23.7 through the left totem peg): grey = boards (LED Button
# PCB + MX switch, PicoHub, Display), so you can see the grip pins, the clamp columns and the press fits.
import numpy as np
def half(m, origin, normal, ztop=56.0):
    return m.slice_plane(origin, normal, cap=True).slice_plane((0, 0, ztop), (0, 0, -1), cap=True)
boards = [box_mesh(-10, 10, 6.4, 26.4, 30.0, 31.6),                  # LED Button PCB (world numbers from build.py)
          box_mesh(-7.95, 7.95, 8.55, 24.25, 31.6, 43.2),            # MX switch housing
          box_mesh(-40, 40, 9.5, 49.5, 5.5, 7.1)]                    # PicoHub PCB
cut_btn = [half(asm[n], (0, 0, 0), (-1, 0, 0)) for n in ("base", "lid", "pedestal", "keycap", "totem")]
cut_btn += [half(b, (0, 0, 0), (-1, 0, 0)) for b in boards]
render(cut_btn, os.path.join(O, "preview_section_button.png"), views=((10, -100),),
       titles=["cut at X 0: cup pressed into the lid, LED Button on grip pins, keycap over the rim"],
       colors=[COL[n] for n in ("base", "lid", "pedestal", "keycap", "totem")] + [GREY] * 3, size=7)
cut_peg = [half(asm[n], (-23.75, 0, 0), (-1, 0, 0), 40.0) for n in ("base", "lid", "totem", "cover")]
cut_peg += [half(box_mesh(-40, 40, 9.5, 49.5, 5.5, 7.1), (-23.75, 0, 0), (-1, 0, 0), 40.0)]
render(cut_peg, os.path.join(O, "preview_section_peg.png"), views=((12, -100),),
       titles=["cut at X -23.75: totem peg in the lid, lid columns on the PicoHub pins"],
       colors=[COL[n] for n in ("base", "lid", "totem", "cover")] + [GREY], size=7)
# Lid latch (r5, no screws): cut through the right front latch at Y 18, right part of the base only.
def latch_cut(m):
    return (m.slice_plane((0, 18.0, 0), (0, 1, 0), cap=True).slice_plane((24.0, 0, 0), (1, 0, 0), cap=True)
            .slice_plane((0, 0, 32.0), (0, 0, -1), cap=True))
render([latch_cut(asm["base"]), latch_cut(asm["lid"])], os.path.join(O, "preview_section_latch.png"), views=((5, 0),),
       titles=["cut at Y 18: lid latch clicked into the window in the side wall (push it in there to open)"],
       colors=[COL["base"], COL["lid"]], size=6)
# r9 lit "STOP": the cap from above with the letters drawn where the top is only 0.4 mm thick (they glow with the LED).
k = asm["keycap"]
glow = load(os.path.join(O, "_preview_stop.stl"))
render([k, glow], os.path.join(O, "preview_keycap_lit.png"), views=((90, 0), (-60, 20)),
       titles=["keycap from above: STOP glows (0.4 mm skin)", "from below: the letters cut into the inside"],
       colors=[(0.8, 0.85, 0.9), (1.0, 0.85, 0.2)], size=5)
