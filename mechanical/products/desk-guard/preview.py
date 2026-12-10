# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Preview pictures of the Desk Guard housing (run build.py first)."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "lib"))
from preview import load, render, box_mesh
import trimesh
O = os.path.join(HERE, "out")
COL = {"shell": (0.62, 0.62, 0.66), "cover": (0.95, 0.95, 0.95), "plate": (0.55, 0.78, 0.55)}
GREY, DARK, GLASS = (0.35, 0.6, 0.35), (0.2, 0.2, 0.22), (0.15, 0.15, 0.2)
import numpy as np
UP = trimesh.transformations.rotation_matrix(np.pi / 2, (1, 0, 0))   # build frame (Z to the viewer) -> picture frame
                                                                     # (Z up, front towards -Y), so the box stands


def up(ms):
    return [m.copy().apply_transform(UP) for m in ms]


asm = {n: load(os.path.join(O, "_assembly_%s.stl" % n)) for n in COL}
DZ = 37.5


def boards(dz=0.0):
    """Board stand-ins (green PCBs, dark parts) in world numbers from build.py."""
    b = [box_mesh(10, 50, 3, 83, 4.5, 6.1), box_mesh(19.5, 40.5, 30.6, 81.6, 6.1, 9.0),   # PicoHub, Pico 2 W
         box_mesh(70, 95.4, 30, 47.8, 3.0, 4.6),                                           # MSA311
         box_mesh(51, 71, 6, 26, 32.2, 33.8), box_mesh(53.05, 68.95, 8.15, 23.85, 33.8, 45.4)]   # LED Button + MX switch
    c = [box_mesh(56, 96, 50, 80, 36.1, 37.7), box_mesh(6, 44, 38, 60, 32.1, 33.7),       # Display, PIR
         box_mesh(12.3, 37.7, 66, 83.78, 32.4, 34.0), box_mesh(76.5, 101.9, 6, 31.4, 32.4, 34.0),   # VEML7700, TMP102
         box_mesh(6, 26, 6, 26, 32.9, 34.5)]                                               # Buzzer
    dome = trimesh.creation.icosphere(subdivisions=3, radius=11.1)
    dome.vertices[:, 2] *= 12.6 / 11.1
    dome = dome.slice_plane((0, 0, 0), (0, 0, 1), cap=True)
    dome.apply_translation((25, 49, 37.1))
    c.append(dome)
    return b, [m.copy().apply_translation((0, 0, dz)) for m in c]


b, c = boards()
render(up([asm["shell"], asm["cover"]] + b + c), os.path.join(O, "preview_assembly.png"),
       views=((20, -30), (0, 0), (15, 120)), titles=["assembled, from front-left", "front", "from behind (keyhole slots)"],
       colors=[COL["shell"], COL["cover"]] + [GREY] * len(b) + [GREY] * len(c), size=5.5)

# exploded, like the sketch: plate - shell with hub, MSA, LED Button - cover with its 5 boards
E = 45.0
pl = asm["plate"].copy().apply_translation((0, 0, -E))
cv = asm["cover"].copy().apply_translation((0, 0, E))
_, ce = boards(E)
render(up([pl, asm["shell"], cv] + b + ce), os.path.join(O, "preview_exploded.png"), views=((18, -55),),
       titles=["exploded: wall plate, shell (PicoHub, MSA311, LED Button), cover (Display, PIR, VEML7700, TMP102, Buzzer)"],
       colors=[COL["plate"], COL["shell"], COL["cover"]] + [GREY] * len(b) + [GREY] * len(ce), size=8)

# cover from the inside: columns, pins, latch arms, TMP102 shield ring
render(up([asm["cover"]]), os.path.join(O, "preview_cover_inside.png"), views=((15, 160),),
       titles=["cover from the inside"], colors=[COL["cover"]], size=6)
render(up([asm["shell"]] + b), os.path.join(O, "preview_shell_open.png"), views=((15, -25),),
       titles=["shell, cover off: PicoHub upright, MSA311 on the back wall, LED Button on its columns"],
       colors=[COL["shell"]] + [GREY] * len(b), size=6)

for n in COL:
    m = load(os.path.join(O, "desk-guard_%s.stl" % n))
    render([m], os.path.join(O, "preview_%s.png" % n), views=((35, 35),), titles=[n + " (print pose)"], colors=[COL[n]], size=4.5)
