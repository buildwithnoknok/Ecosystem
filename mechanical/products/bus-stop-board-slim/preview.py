# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Preview pictures of the Bus Stop Board v2 "slim" housing (run build.py first)."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "lib"))
from preview import load, render, cut
O = os.path.join(HERE, "out")
NAMES = ("base", "top", "sign", "sign_cover", "pod")
COL = {"base": (0.55, 0.78, 0.55), "top": (0.62, 0.45, 0.9), "sign": (0.95, 0.75, 0.3),
       "sign_cover": (0.85, 0.6, 0.25), "pod": (0.4, 0.7, 0.95)}
asm = [load(os.path.join(O, "_assembly_%s.stl" % n)) for n in NAMES]
cols = [COL[n] for n in NAMES]
render(asm, os.path.join(O, "preview_assembly.png"), views=((20, -35), (0, 0), (0, 90)),
       titles=["assembled, from front-left", "front", "side"], colors=cols)
# section through the pole (x = 0): bore, V-groove under the lid
secs = [cut(m, (0.5, 0, 0), (1, 0, 0)) for m in asm]
render(secs, os.path.join(O, "preview_section.png"), views=((0, -90),), titles=["section x = 0.5 (pole), seen from the left"],
       colors=cols, size=9)
# section through the button pod (y = 26.6)
secs = [cut(m, (0, 26.6, 0), (0, 1, 0)) for m in asm]
render(secs, os.path.join(O, "preview_section_pod.png"), views=((0, 180),), titles=["section y = 26.6 (button pod), seen from behind"],
       colors=cols, size=9)
for n in ("base", "top", "sign", "pod"):
    m = load(os.path.join(O, "bus-stop-board-slim_%s.stl" % n))
    render([m], os.path.join(O, "preview_%s.png" % n), views=((35, 35), (-35, 35)), titles=[n + " (print pose)", n + " from below"],
           colors=[COL[n]])
