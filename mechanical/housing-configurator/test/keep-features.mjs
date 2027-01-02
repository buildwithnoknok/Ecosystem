// Wall features when a module moves or the box is reset: kept where possible, otherwise named in the status line.
// node test/keep-features.mjs   SPDX-License-Identifier: MIT
import { loadTool } from './harness.mjs';
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : extra); };
const T = await loadTool();
const rect = (x0, y0, x1, y1) => { const c = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) c.push(`${x},${y}`); return c; };
const load = (d) => T.loadDesign({ type:'noknok-housing-configurator', version:2, autoBox:true, edgeR:3, logoDismissed:true, region:[], ...d });
const SETS = ['holes', 'latches', 'dtMale', 'dtFemale', 'openings', 'vents', 'feet', 'ears', 'inner', 'region'];
// the whole design as text, every position shifted by dx, dy cells
const snap = (dx = 0, dy = 0) => { const d = T.serializeDesign(), cell = (q) => ({ ...q, gx:q.gx + dx, gy:q.gy + dy });
  for (const s of SETS) d[s] = d[s].map(k => { const [x, y, side] = k.split(','); return [+x + dx, +y + dy, side].join(); }).sort();
  d.hooks = d.hooks.map(cell); d.logos = d.logos.map(cell);
  d.mounts = d.mounts.map(m => ({ x:m.x + dx*5, y:m.y + dy*5 })); d.placed = d.placed.map(p => ({ ...p, x:p.x + dx*5, y:p.y + dy*5 }));
  return JSON.stringify(d); };
const drag = (id, ...to) => { const p = T.state().placed.find(q => q.id === id), s = T.dragStart(p); for (const [x, y] of to) T.dragModule(p, x, y, s); };
const buzzer = (id, x, y) => ({ id, key:'buzzer', x, y, rot:0 });

// --- 1. the issue: one buzzer, slot + 2 latches + vent; the box moves as a whole
const one = { placed:[buzzer(1, 100, 100)], holes:['20,20,S'], latches:['20,23,N', '20,20,W'], vents:['23,20,E'] };
load(one); let want = snap(6, 6); drag(1, [105, 100], [115, 120], [130, 130]);
ok(snap() === want, 'the only module moves: the box takes every feature along', snap());
ok(!T.status().includes('removed'), 'and nothing is reported', T.status());

// --- 2. the same with everything that can sit on a box: labels on two edges leave a free 2 x 2 corner
load({ ...one, labels:[{ id:1, modId:1, side:'N', text:'A', size:5 }, { id:2, modId:1, side:'E', text:'B', size:5 }],
  latches:['20,20,W'], vents:['22,20,S'], dtFemale:['25,24,E'], mounts:[{ x:110, y:110 }], inner:['23,24,E'] });
ok(T.state().dtFemale.size === 1 && T.state().inner.size === 1, 'dovetail socket and inner wall placed');
want = snap(-3, 2); drag(1, [95, 105], [85, 110]);
ok(snap() === want, 'dovetail socket, inner wall, screw hole and labels move along', snap());
load({ ...one, labels:[{ id:1, modId:1, side:'N', text:'A', size:5 }, { id:2, modId:1, side:'E', text:'B', size:5 }], hooks:[{ gx:24, gy:24 }] });
want = snap(1, 0); drag(1, [105, 100]); ok(snap() === want, 'a cable hook moves along');
load({ ...one, labels:[{ id:1, modId:1, side:'N', text:'A', size:5 }, { id:2, modId:1, side:'E', text:'B', size:5 }], logos:[{ gx:24, gy:24, kind:'sq10', rot:90 }] });
want = snap(0, -4); drag(1, [100, 80]); ok(snap() === want, 'a logo moves along');

// --- 3. two modules: a shape on the way costs nothing, a real loss is named once
const two = { placed:[buzzer(1, 100, 100), buzzer(2, 120, 100)], holes:['20,20,S'], latches:['20,20,W', '27,20,E', '26,23,N'], vents:['24,20,S'] };
load(two); want = snap(); drag(2, [130, 110], [150, 130]);
ok(/removed.*: 2 latches$/.test(T.status()), 'two latches lost: named in the status line', T.status());
drag(2, [150, 130]); ok(!T.status().includes('removed'), 'the next action shows the normal status again', T.status());
load(two); drag(2, [130, 110], [150, 130], [120, 100]);
ok(snap() === want, 'drag away and back: nothing lost', snap()); ok(!T.status().includes('removed'), 'and nothing reported', T.status());
load(two); drag(2, [150, 100], [105, 100]);
ok(T.state().placed[1].x === 150 && /2 latches|1 latch/.test(T.status()), 'a step onto another module is refused, the loss stays named', T.status());

// --- 4. a fixed (hand-drawn) box stays where it is
const wide = { autoBox:false, region:rect(18, 18, 31, 27), placed:[buzzer(1, 100, 100)], holes:['20,18,S'], latches:['18,20,W'], hooks:[{ gx:26, gy:21 }], mounts:[{ x:145, y:130 }] };
load(wide); want = T.serializeDesign(); drag(1, [125, 100], [100, 100]);
ok(T.state().hooks.length === 1, 'a module passing over a cable hook does not remove it');
drag(1, [125, 100]); ok(T.state().hooks.length === 0 && /1 cable hook$/.test(T.status()), 'a module left on a cable hook removes it and says so', T.status());
ok(T.state().holes.has('20,18,S') && T.serializeDesign().mounts[0].x === 145, 'the fixed box keeps its slot and screw hole');

// --- 5. reset to rectangle
load({ ...one, autoBox:false, region:[...rect(20, 20, 23, 23), '24,20', '24,21'], vents:['24,20,E'] });
T.resetBox();
ok(T.state().region.size === 16 && T.state().holes.size === 1 && T.state().latches.size === 2, 'reset keeps the features that still fit');
ok(T.state().vents.size === 0 && /: 1 vent$/.test(T.status()), 'and names the one that does not', T.status());
load({ ...one, autoBox:false, region:rect(20, 20, 27, 23), vents:[], dtFemale:['27,20,E'] });
T.resetBox();
ok(T.state().region.size === 16 && /: 1 dovetail socket$/.test(T.status()), 'a dovetail socket does not hold the old shape open', T.status());

// --- 6. the default logo jumping to another free tile is not a loss; loading names what a skipped module costs
load({ ...wide, hooks:[], logoDismissed:false }); const lo = T.state().logos[0];
T.state().placed[0].x = lo.gx*5 - 10; T.state().placed[0].y = lo.gy*5 - 10; T.render();
ok(T.state().logos.length === 1 && T.state().logos[0] !== lo && !/logo/.test(T.status()), 'the default logo moves to a free tile without a message', T.status());
load({ ...two, placed:[buzzer(1, 100, 100), { id:2, key:'no-such-board', x:120, y:100, rot:0 }] });
ok(/skipped unknown.*removed.*2 latches, 1 vent/.test(T.status()), 'load: skipped module and lost features are both named', T.status());

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
