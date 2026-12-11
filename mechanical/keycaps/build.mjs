// SPDX-License-Identifier: MIT
// Exports keycap.js to out/ (flat + dome version) and prints the height plan.
// The STLs are written in PRINT orientation: flipped, flat top face on the bed (z = 0), skirt up.
// Needs @jscad/modeling + @jscad/stl-serializer; the Housing Configurator (../housing-configurator) already has them.
// From this folder (Ecosystem/mechanical/keycaps):
//   $env:NODE_PATH = "..\housing-configurator\node_modules"; node build.mjs
import { createRequire } from 'module'
import { mkdirSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const require = createRequire(import.meta.url)
const here = dirname(fileURLToPath(import.meta.url))
const { main, plan, defaults, PCB } = require('./keycap.js')
const { serialize } = require('@jscad/stl-serializer')
const { measureBoundingBox, measureVolume } = require('@jscad/modeling').measurements
const { rotateX, translate } = require('@jscad/modeling').transforms

const f = (v) => v.toFixed(2)
const variants = [
  { file: 'ledbutton_keycap.stl', params: {} },                 // flat top + skirt
  { file: 'ledbutton_keycap_dome.stl', params: { domeR: 7 } }   // rounded dome, max 45 deg overhang
]

const k = plan(defaults())
console.log(`skirt bottom ${f(k.skirtZ)} above PCB at rest, ${f(k.skirtZ - PCB.travel)} pressed (cover top ${PCB.coverTop})`)
console.log(`post bottom ${f(k.skirtZ + k.postBot)} above PCB (switch housing top 11.6), roof ${f(k.skirtZ + k.roof)}, top face ${f(k.skirtZ + k.H)}`)

mkdirSync(join(here, 'out'), { recursive: true })
for (const v of variants) {
  const upright = main(Object.assign(defaults(), v.params))
  const H = measureBoundingBox(upright)[1][2]
  const geom = translate([0, 0, H], rotateX(Math.PI, upright))   // flip: top face down on the bed
  const bb = measureBoundingBox(geom)
  writeFileSync(join(here, 'out', v.file), Buffer.concat(serialize({ binary: true }, geom).map(b => Buffer.from(b))))
  console.log(`${v.file}: ${f(bb[1][0] - bb[0][0])} x ${f(bb[1][1] - bb[0][1])} x ${f(bb[1][2] - bb[0][2])} mm (z from ${f(bb[0][2])}), ` +
    `${f(measureVolume(geom) * 1.24 / 1000)} g PLA`)
}
