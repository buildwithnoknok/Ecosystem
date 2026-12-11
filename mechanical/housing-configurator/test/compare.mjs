// Do the existing modules still generate as before? Builds each module of the OLD main.js alone at all four
// rotations, plus one mixed box, with the old and the working-copy code, and compares the result.
//   node test/compare.mjs [git-ref, default HEAD]                       SPDX-License-Identifier: MIT
// "same"  = byte-identical STL.
// "equal" = not the same bytes but the same solid: volume (to 0.001 mm3) and bounding box (to 0.001 mm) of each cover
//           match. Needed across the 10 mm -> 5 mm grid change (DEV-371): the box outline is now a union of 5 mm
//           squares, so the triangles are split differently while the shape is identical.
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { loadTool, makeBox } from './harness.mjs';
const { measureVolume, measureBoundingBox } = createRequire(import.meta.url)('@jscad/modeling').measurements;
const ref = process.argv[2] || 'HEAD';
const before = await loadTool(ref), after = await loadTool();
const run = async (T, mods) => { const b = await makeBox(T, mods);
  return { sha: createHash('sha256').update(Buffer.from(T.toSTL(b.front, b.back))).digest('hex').slice(0, 16),
    geo: [b.front, b.back].map(g => [measureVolume(g), ...measureBoundingBox(g).flat()]) }; };
const cases = Object.keys(before.MODULES).flatMap(key => [0, 90, 180, 270].map(rot => [`${key} rot ${rot}`, [{ key, x: 100, y: 100, rot }]]));
cases.push(['mixed box', [{ key: 'picohub', x: 50, y: 50 }, { key: 'buzzer', x: 50, y: 100 }, { key: 'ledbutton', x: 80, y: 100 }, { key: 'display', x: 100, y: 100 }]]);
let bad = 0;
for (const [name, mods] of cases) { const a = await run(before, mods), b = await run(after, mods);
  const same = a.sha === b.sha, equal = a.geo.every((g, i) => g.every((v, k) => Math.abs(v - b.geo[i][k]) < 1e-3));
  if (!same && !equal) bad++;
  console.log(same ? 'same   ' : equal ? 'equal  ' : 'CHANGED', name, same || equal ? '' : JSON.stringify([a.geo, b.geo])); }
console.log(bad ? `FAIL: ${bad} of ${cases.length} changed` : `PASS: ${cases.length} boxes the same solid as ${ref}`);
process.exit(bad ? 1 : 0);
