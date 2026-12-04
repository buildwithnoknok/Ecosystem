# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""check_floors.py - how wide are the flat, downward-facing spots of an engraving? (STL in print pose)

    python lib/check_floors.py part.stl [zmax]

Engraved text printed face down is cut in 0.2 mm steps that narrow by 0.2 mm (45 deg). check_print.py counts every
step as "overhang" because each step is a flat ledge. This tool tells ledges from real floors: per height it rasterises
the downward-facing flat triangles (0.025 mm grid) and reports the widest spot (2 x the largest inscribed radius).
Ledges are about 0.2 mm wide; anything a slicer must really bridge shows up as a larger width.
"""
import sys
import numpy as np
import trimesh
from matplotlib.path import Path
from scipy.ndimage import distance_transform_edt

RES = 0.025


def floors(path, zmax=1.5):
    m = trimesh.load(path)
    n, tri = m.face_normals, m.triangles
    flat = (n[:, 2] < -0.999) & (tri[:, :, 2].min(axis=1) > 0.05) & (tri[:, :, 2].max(axis=1) < zmax)
    out = []
    for z in sorted(set(np.round(tri[flat][:, 0, 2], 2))):
        sel = tri[flat & (np.abs(tri[:, 0, 2] - z) < 0.005)]
        lo, hi = sel[:, :, :2].min(axis=(0, 1)) - 0.2, sel[:, :, :2].max(axis=(0, 1)) + 0.2
        nx, ny = int((hi[0] - lo[0]) / RES) + 1, int((hi[1] - lo[1]) / RES) + 1
        gx, gy = np.meshgrid(lo[0] + (np.arange(nx) + 0.5) * RES, lo[1] + (np.arange(ny) + 0.5) * RES)
        pts = np.column_stack([gx.ravel(), gy.ravel()])
        mask = np.zeros(len(pts), bool)
        for t in sel:
            mask |= Path(t[:, :2]).contains_points(pts, radius=1e-9)
        d = distance_transform_edt(mask.reshape(ny, nx)) * RES
        i = np.unravel_index(np.argmax(d), d.shape)
        out.append((z, mask.sum() * RES * RES, 2 * d.max(), (lo[0] + (i[1] + 0.5) * RES, lo[1] + (i[0] + 0.5) * RES)))
    return out


if __name__ == "__main__":
    zmax = float(sys.argv[2]) if len(sys.argv) > 2 else 1.5
    for z, area, w, at in floors(sys.argv[1], zmax):
        print("z %.2f  flat-down area %6.1f mm2  widest spot %.2f mm at (%.1f, %.1f)" % (z, area, w, at[0], at[1]))
