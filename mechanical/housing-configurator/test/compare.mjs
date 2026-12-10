// Do the existing modules still generate exactly as before? Builds each module of the OLD main.js alone at all four
// rotations, plus one mixed box, with the old and the working-copy code, and compares the STL bytes.
//   node test/compare.mjs [git-ref, default HEAD]                       SPDX-License-Identifier: MIT
import { createHash } from 'node:crypto';
import { loadTool, makeBox } from './harness.mjs';
const ref = process.argv[2] || 'HEAD';
const before = await loadTool(ref), after = await loadTool();
const sha = async (T, mods) => { const b = await makeBox(T, mods);
  return createHash('sha256').update(Buffer.from(T.toSTL(b.front, b.back))).digest('hex').slice(0, 16); };
const cases = Object.keys(before.MODULES).flatMap(key => [0, 90, 180, 270].map(rot => [`${key} rot ${rot}`, [{ key, x: 100, y: 100, rot }]]));
cases.push(['mixed box', [{ key: 'picohub', x: 50, y: 50 }, { key: 'buzzer', x: 50, y: 100 }, { key: 'ledbutton', x: 80, y: 100 }, { key: 'display', x: 100, y: 100 }]]);
let bad = 0;
for (const [name, mods] of cases) { const a = await sha(before, mods), b = await sha(after, mods);
  if (a !== b) bad++; console.log(a === b ? 'same   ' : 'CHANGED', name, a, a === b ? '' : b); }
console.log(bad ? `FAIL: ${bad} of ${cases.length} changed` : `PASS: ${cases.length} boxes byte-identical to ${ref}`);
process.exit(bad ? 1 : 0);
