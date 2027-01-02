// A click near a wall: the wall or the cell? (issue #19: a removed 5 mm cell did not come back)   node test/cellclick.mjs
// SPDX-License-Identifier: MIT
import { loadTool } from './harness.mjs';
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : extra); };
const T = await loadTool(), G = T.GRID;
// box x 100-160, y 100-140 mm, a 20 x 20 mm buzzer in the lower left corner; `gone` = removed cells
const load = (gone = [], extra = {}) => { const region = [];
  for (let x = 20; x < 32; x++) for (let y = 20; y < 28; y++) if (!gone.includes(`${x},${y}`)) region.push(`${x},${y}`);
  T.loadDesign({ type:'noknok-housing-configurator', version:2, autoBox:false, edgeR:3, logoDismissed:true,
    placed:[{ id:1, key:'buzzer', x:100, y:100, rot:0 }], region, holes:[], latches:[], ...extra }); };
const spots = (cx, cy, n = 9) => { const P = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) P.push({ x:(cx + (i + 0.5)/n)*G, y:(cy + (j + 0.5)/n)*G }); return P; };
const share = (cx, cy) => spots(cx, cy).filter(p => !T.wallAt(p)).length;
const inBox = (k) => T.state().region.has(k);

for (const [name, x, y] of [['inside', 28, 24], ['edge', 28, 27], ['corner', 31, 27]]) {
  load([`${x},${y}`]); const n = share(x, y); ok(n === 81, `one removed cell, ${name}: every spot means the cell`, n); }
load(['28,24', '29,24']); ok(share(28, 24) >= 40, 'removed 10 x 5 mm: about half of each cell', share(28, 24));
ok(T.wallAt({ x:142, y:120.5 }) === '28,23,N', 'its 10 mm wall still takes a click from the hole side');
ok(T.wallAt({ x:142, y:119.3 }) === '28,23,N', 'and from the box side');
load(); ok(T.wallAt({ x:142, y:138.4 }) === '28,27,N' && T.wallAt({ x:142, y:141.6 }) === '28,27,N', 'plain wall: 1.6 mm off still hits, both sides');
ok(T.wallAt({ x:142, y:138.1 }) === '' && T.wallAt({ x:142, y:141.9 }) === '', 'plain wall: 1.9 mm off is the cell');
ok(T.wallAt({ x:158.5, y:139.2 }) === '31,27,N' && T.wallAt({ x:159.2, y:138.5 }) === '31,27,E', 'box corner: the nearer wall wins');
ok(T.wallAt({ x:101.6, y:101.6 }) !== '', 'a module cell can not be removed: its walls keep the full reach');
load([], { latches:['30,27,N'] }); ok(T.wallAt({ x:157, y:138.4 }) === '31,27,N', 'a wall with a feature keeps the full reach');

for (const mode of ['hole', 'latch']) { load(); const seg = T.wallAt({ x:142, y:139.5 }), key = mode === 'hole' ? 'holes' : 'latches';
  T.placeWallFeature(seg, 0.4, mode); const n = T.state()[key].size; T.placeWallFeature(T.wallAt({ x:142, y:138.4 }), 0.4, mode);
  ok(n === 1 && T.state()[key].size === 0, `${mode}: click adds, second click removes`); }

load(['29,24']); const all = spots(28, 24).every(p => { T.toggleCell('28,24', p); const gone = !inBox('28,24'), again = T.sameCellAgain(p); T.toggleCell(again || 'x', p); T.sameCellAgain(p); return gone && inBox('28,24'); });
ok(all, 'second click at the same spot restores the cell, wherever it was');
load(); T.toggleCell('28,24', { x:142, y:122 }); ok(T.sameCellAgain({ x:143, y:122 }) === '', 'a click 1 mm away is a new click');
ok(T.sameCellAgain({ x:142, y:122 }) === '', 'another click in between forgets the cell');
load(); T.toggleCell('28,24', { x:142, y:122 }); load();
ok(T.sameCellAgain({ x:142, y:122 }) === '', 'a changed box (loaded design) forgets the cell');
console.log(fails ? `\n${fails} FAILED` : '\nall ok'); process.exit(fails ? 1 : 0);
