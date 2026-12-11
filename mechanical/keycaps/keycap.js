// SPDX-License-Identifier: CC-BY-SA-4.0
// noknok LED Button - simple keycap (flat top + skirt) for the Cherry MX-style switch (SW1).
//
// Parametric JSCAD design. Open it in https://jscad.app (drag the file in) to tweak the
// parameters, or run build.mjs to export the STL. All dimensions in mm.
// Z = 0 is the bottom edge of the skirt. Print it TOP DOWN (flat face on the bed), no supports.
//
// MX socket = the print-proven one used by the bus stop board totem keycap (rev 8, 10 Dec 2026),
// see Ecosystem/mechanical/products/bus-stop-board-totem/build.py and ../mushroom-caps/build.py:
//  - cross 4.15 span x 1.35 arms (measured from the printed "cheese keycap V2"; FDM fit already in it)
//  - socket only 3.0 deep in a d5.5 post: the cross top bottoms out, so the cap always seats at one
//    height. (Rev 7 had 5.4 deep + d6.0: pushed hard the cap slid down and wedged = key stuck down.)
//  - 0.35 mm lead-in at the socket mouth (also absorbs first-layer squish)
//  - cavity ceiling 5.0 above the post bottom: the switch housing top never reaches the roof at 4 mm travel
//
// Heights above the PCB (Cherry MX, housing.json): switch housing top 11.6, stem (cross) top 15.2,
// housing cover top 5.7 (clearance_top 4.5 + plate 1.2), travel 4.0.
//   post bottom  = 15.2 - 3.0           = 12.2  (0.6 above the switch housing)
//   cavity roof  = 12.2 + 5.0           = 17.2
//   top face     = 17.2 + topT
//   skirt bottom = 5.7 + 4.0 + skirtGap         -> at full press the skirt is skirtGap above the cover
// Skirt inside 16.4: clears the 15.9 x 15.7 switch body (same as the bus stop cap's bowl).

const { cuboid, cylinder, roundedRectangle } = require('@jscad/modeling').primitives
const { extrudeLinear } = require('@jscad/modeling').extrusions
const { hull } = require('@jscad/modeling').hulls
const { subtract, union } = require('@jscad/modeling').booleans
const { translate } = require('@jscad/modeling').transforms

// Fixed by the switch and the housing (do not change without re-checking the bus stop notes)
const PCB = { stemTop: 15.2, coverTop: 5.7, travel: 4.0 }

const getParameterDefinitions = () => [
  { name: 'inner', type: 'float', initial: 16.4, caption: 'Skirt inside width (mm, >= 16.4)' },
  { name: 'wallBottom', type: 'float', initial: 1.2, caption: 'Wall at the skirt edge (mm)' },
  { name: 'wallTop', type: 'float', initial: 0.9, caption: 'Wall at the top (mm, >= 0.9)' },
  { name: 'topT', type: 'float', initial: 1.2, caption: 'Top thickness (mm)' },
  { name: 'cornerR', type: 'float', initial: 1.0, caption: 'Corner radius (mm)' },
  { name: 'chamfer', type: 'float', initial: 0.4, caption: 'Top edge chamfer (mm, flat version)' },
  { name: 'domeR', type: 'float', initial: 0, caption: 'Dome: top edge radius (mm, 0 = flat version, 7 = dome)' },
  { name: 'domeCornerR', type: 'float', initial: 2.2, caption: 'Dome: outside corner radius at the skirt (mm)' },
  { name: 'maxOverhang', type: 'float', initial: 45, caption: 'Dome: steepest surface, deg from vertical (45 = no supports)' },
  { name: 'skirtGap', type: 'float', initial: 0.9, caption: 'Skirt-to-cover gap at full press (mm)' },
  { name: 'socketDepth', type: 'float', initial: 3.0, caption: 'MX socket depth (mm, proven 3.0)' },
  { name: 'postD', type: 'float', initial: 5.5, caption: 'MX post diameter (mm, proven 5.5)' },
  { name: 'ceil', type: 'float', initial: 5.0, caption: 'Roof above the post bottom (mm, proven 5.0)' },
  { name: 'crossSpan', type: 'float', initial: 4.15, caption: 'MX cross span (mm, proven 4.15)' },
  { name: 'crossArm', type: 'float', initial: 1.35, caption: 'MX cross arm width (mm, proven 1.35)' },
  { name: 'leadIn', type: 'float', initial: 0.35, caption: 'Socket lead-in height (mm)' }
]

const defaults = () => Object.fromEntries(getParameterDefinitions().map(d => [d.name, d.initial]))

// Height plan, all relative to the skirt bottom (z = 0)
const plan = (p) => {
  const skirtZ = PCB.coverTop + PCB.travel + p.skirtGap      // skirt bottom above the PCB at rest
  const postBot = PCB.stemTop - p.socketDepth - skirtZ       // post bottom
  const roof = postBot + p.ceil
  const H = roof + p.topT
  return { skirtZ, postBot, roof, H }
}

// Thin rounded-rectangle slab at height z, used as a hull "station"
const slab = (w, r, z) => translate([0, 0, z],
  extrudeLinear({ height: 0.01 }, roundedRectangle({ size: [w, w], roundRadius: Math.min(r, w / 2 - 0.01), segments: 32 })))

const main = (params) => {
  const p = Object.assign(defaults(), params)
  const { postBot, roof, H } = plan(p)
  const outB = p.inner + 2 * p.wallBottom                     // outside width at the skirt edge
  const outT = p.inner + 2 * p.wallTop                        // outside width at the top
  const outAt = (z) => outB + (outT - outB) * (z / H)

  let outer, cavity
  if (!(p.domeR > 0)) {
    // FLAT version: outer shell lightly tapered, flat top with a small chamfer
    outer = hull(
      slab(outB, p.cornerR + p.wallBottom, 0),
      slab(outAt(H - p.chamfer), p.cornerR + p.wallTop, H - p.chamfer - 0.01),
      slab(outT - 2 * p.chamfer, p.cornerR, H - 0.01)
    )
    // Cavity: straight walls (16.4 square) so the switch body clears it at every height
    cavity = hull(slab(p.inner, p.cornerR, -0.5), slab(p.inner, p.cornerR, roof - 0.01))
  } else {
    // DOME version, printable top down WITHOUT supports. Same footprint, socket and heights.
    // Side view of the edge: a circular arc of radius domeR that turns from the wall only as far as
    // maxOverhang (45 deg), then a straight 45 deg line up to the flat top. Anything flatter than
    // 45 deg would hang in the air when the cap prints on its top face.
    // Plan view: the corners are a TRUE inward offset (the corner radius shrinks as the dome closes in).
    // Corners that grow rounder look softer but make the diagonal steeper than the sides (~60 deg) -> supports.
    // The inside is the same profile offset by topT (same arc centre, radius domeR - topT), so the
    // shell keeps topT everywhere; lower down the cavity stays the straight 16.4 square (switch body).
    const R = Math.min(p.domeR, H - 0.5)
    const a = (90 - p.maxOverhang) * Math.PI / 180            // arc ends where the surface is maxOverhang from vertical
    const cz = H - R                                          // arc centre height
    const baseHalf = outAt(cz) / 2
    const cx = baseHalf - R                                   // arc centre, distance from the cap axis
    const slope = 1 / Math.tan(a)                             // horizontal inset per mm of height on the straight part
    const prof = (z, r) => {                                  // half-width of the profile with arc radius r
      const za = cz + r * Math.sin(a)
      if (z <= cz) return cx + r
      if (z <= za) return cx + Math.sqrt(Math.max(0, r * r - (z - cz) ** 2))
      return cx + r * Math.cos(a) - (z - za) * slope
    }
    // Outside inset, integrated step by step: follow the arc/45 deg profile, but once the plan corner has
    // shrunk to its minimum radius it can no longer tighten, so the diagonal moves sqrt(2) x faster than
    // the sides. From there the inset slows to 1/sqrt(2) per mm (35 deg sides) so the diagonal stays at 45.
    const rcMin = 0.4, insetLock = p.domeCornerR - rcMin
    const steps = 400, dz = R / steps, insetTab = [0]
    for (let i = 1; i <= steps; i++) {
      const target = (baseHalf - prof(cz + i * dz, R)) - (baseHalf - prof(cz + (i - 1) * dz, R))
      const prev = insetTab[i - 1]
      const cap = (prev >= insetLock ? Math.SQRT1_2 : 1) * dz * slope
      insetTab.push(prev + Math.min(target, cap))
    }
    const insetAt = (z) => {
      if (z <= cz) return 0
      const f = Math.min(steps, (z - cz) / dz), i = Math.floor(f)
      return i >= steps ? insetTab[steps] : insetTab[i] + (insetTab[i + 1] - insetTab[i]) * (f - i)
    }
    const halfOut = (z) => z <= cz ? outAt(z) / 2 : baseHalf - insetAt(z)
    // inside: the full arc/45 profile offset by topT. Where the outside was slowed down, the shell is just thicker.
    const halfIn = (z) => Math.min(p.inner / 2, prof(z, R - p.topT))
    const rcOut = (z) => Math.max(rcMin, p.domeCornerR - insetAt(z))
    const rcIn = (z) => Math.max(0.3, p.cornerR - (p.inner / 2 - halfIn(z)))   // tight inside corners: clear the square switch body
    const N = 32
    const outSlabs = [slab(outB, p.domeCornerR, 0), slab(2 * baseHalf, p.domeCornerR, cz)]
    const inSlabs = [slab(p.inner, rcIn(0), -0.5)]
    for (let i = 0; i <= N; i++) {
      const z = Math.min(cz + (R * i) / N, H - 0.01)
      outSlabs.push(slab(2 * halfOut(z), rcOut(z), z))
      const zi = cz + ((roof - 0.01 - cz) * i) / N
      inSlabs.push(slab(2 * halfIn(zi), rcIn(zi), zi))
    }
    outer = hull(...outSlabs)
    cavity = hull(...inSlabs)
  }

  // MX post from the roof down to postBot, with a 3.0 deep "+" socket and a lead-in at the mouth
  const postH = roof - postBot + 0.1
  const post = cylinder({ radius: p.postD / 2, height: postH, center: [0, 0, postBot + postH / 2], segments: 64 })
  const s = p.crossSpan, a = p.crossArm, d = p.socketDepth
  const bar = (x, y) => cuboid({ size: [x, y, d + 0.1], center: [0, 0, postBot + (d + 0.1) / 2 - 0.1] })
  const funnel = (x, y) => hull(slab2(x + 0.5, y + 0.5, postBot - 0.01), slab2(x, y, postBot + p.leadIn))
  const socket = union(bar(s, a), bar(a, s), funnel(s, a), funnel(a, s))

  return union(subtract(outer, cavity), subtract(post, socket))
}

// Thin plain rectangle slab (for the lead-in funnel)
const slab2 = (x, y, z) => cuboid({ size: [x, y, 0.01], center: [0, 0, z + 0.005] })

module.exports = { main, getParameterDefinitions, plan, defaults, PCB }
