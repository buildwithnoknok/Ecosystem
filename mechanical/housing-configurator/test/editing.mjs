// Editing the 2D layout: the hover preview says what a click will really do, and dragging paints cells.
// node test/editing.mjs   SPDX-License-Identifier: MIT
import { loadTool } from './harness.mjs';
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : extra); };
const T = await loadTool(), G = T.GRID;
const rect = (x0, y0, x1, y1) => { const c = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) c.push(`${x},${y}`); return c; };
const mid = (k) => { const [x, y] = k.split(',').map(Number); return { x:(x + 0.5)*G, y:(y + 0.5)*G }; };
// buzzer on cells 20-23, with a label on the two rows above it, in a box of cells 18-28 x 18-27
const load = (d = {}) => T.loadDesign({ type:'noknok-housing-configurator', version:2, autoBox:false, edgeR:3, logoDismissed:true,
  placed:[{ id:1, key:'buzzer', x:100, y:100, rot:0 }], labels:[{ id:1, modId:1, side:'N', text:'hi', size:5 }], region:rect(18, 18, 28, 27), ...d });
const snapshot = () => JSON.stringify(T.serializeDesign());
const sets = () => { const s = T.state(); return { hole:s.holes, latch:s.latches, maleDT:s.dtMale, femaleDT:s.dtFemale, opening:s.openings, vent:s.vents, foot:s.feet, ear:s.ears, inner:s.inner }; };

// --- 1. walls: wallPlan() changes nothing, and placeWallFeature() then does exactly what it said
{ let n = 0, touched = 0, wrong = [];
  for (const mode of ['hole', 'latch', 'maleDT', 'femaleDT', 'opening', 'vent', 'foot', 'ear', 'inner']) for (const t of [0.2, 0.8]) {
    const start = () => load({ holes:['20,18,S'], latches:['24,18,S'], vents:['18,20,W'], inner:['25,18,E', '25,19,E', '25,20,E'] });
    start(); const segs = [...T.boundaryWalls().map(w => w.join(',')), '25,18,E', '25,19,E', '26,22,E', '21,21,E'];
    for (const seg of segs) { start(); const before = snapshot(), plan = T.wallPlan(seg, t, mode); n++;
      if (snapshot() !== before) touched++;
      const want = Object.fromEntries(Object.entries(sets()).map(([m, s]) => [m, new Set(s)]));
      for (const o of plan.drop || []) want[o.mode].delete(o.key);
      if (plan.del) want[mode].delete(plan.del); if (plan.add) want[mode].add(plan.add);
      const why = T.placeWallFeature(seg, t, mode), got = sets();
      if (why !== (plan.why || '') || Object.keys(want).some(m => [...want[m]].sort().join() !== [...got[m]].sort().join())) wrong.push(`${mode} ${seg} ${t}`); } }
  ok(n > 500 && !touched, `wallPlan() leaves the design alone (${n} clicks)`, touched);
  ok(!wrong.length, 'every wall click does what the preview showed', wrong.slice(0, 5)); }
{ load({ holes:['20,18,S'] });
  ok(T.wallPlan('21,18,S', 0.5, 'hole').del === '20,18,S', 'a click on a slot removes that slot');
  ok(T.wallPlan('24,18,S', 0.2, 'latch').add === '23,18,S' && T.wallPlan('24,18,S', 0.8, 'latch').add === '24,18,S', 'the side of the click picks the pair');
  const p = T.wallPlan('21,18,S', 0.8, 'latch');
  ok(p.add === '21,18,S' && p.drop.some(o => o.mode === 'hole' && o.key === '20,18,S'), 'a latch on a slot replaces it', JSON.stringify(p));
  load({ region:[...rect(18, 18, 28, 27), '22,28'] });
  ok(/too short/.test(T.wallPlan('22,28,N', 0.5, 'hole').why), 'a 5 mm wall is refused'); }

// --- 2. cells, hooks, logos and wall screws
{ load({ hooks:[{ gx:26, gy:19 }], mounts:[{ x:130, y:125 }] });
  const before = snapshot(), at = (k, mode) => T.cellPlan(mid(k), mode);
  ok(at('18,18', 'box').del === '18,18' && at('30,20', 'box').add === '30,20', 'box: a cell in the box goes, one outside is added');
  ok([at('21,21', 'box'), at('21,24', 'box')].every(p => !p.add && !p.del && p.cells), 'box: module and label cells are refused');
  ok(!T.cellPlan({ x:-1, y:50 }, 'box').cells, 'nothing outside the design area');
  const h = T.cellPlan({ x:126, y:111 }, 'hook');
  ok(h.add && h.cells.map(c => c.join()).join(' ') === '24,21 25,21 24,22 25,22', 'hook: the 2 x 2 cells around the nearest grid point', JSON.stringify(h));
  ok(at('27,20', 'hook').del === T.state().hooks[0] && /cable hook needs/.test(at('21,21', 'hook').why), 'hook: click again removes it, a module is refused');
  ok(at('26,24', 'logo').add && at('26,24', 'logo').cells.length === 4 && /no room/.test(at('28,24', 'logo').why), 'logo: 2 x 2 cells, refused at the edge');
  ok(T.cellPlan({ x:131, y:126 }, 'mount').del === T.serializeDesign().mounts[0] && /no screw hole/.test(T.cellPlan({ x:91, y:91 }, 'mount').why), 'wall screw: click again removes it, refused at the edge');
  ok(snapshot() === before, 'cellPlan() leaves the design alone'); }

// --- 3. drag to paint cells
{ const line = (a, b) => [...T.cellsBetween(a, b)];
  ok(line({ x:91, y:91 }, { x:138, y:91 }).join(' ') === rect(18, 18, 27, 18).join(' '), 'one fast move crosses every cell of a row');
  ok(line({ x:91, y:91 }, { x:91, y:91 }).join() === '18,18', 'no move = one cell');
  const d = line({ x:91, y:93 }, { x:140, y:128 }).map(k => k.split(',').map(Number));
  ok(d.every(([x, y], i) => !i || Math.abs(x - d[i-1][0]) + Math.abs(y - d[i-1][1]) <= 2), 'a slanted move leaves no gap', JSON.stringify(d));
  load({ logos:[{ gx:25, gy:20, kind:'sq10', rot:0 }] }); const R = () => T.state().region, n = R().size;
  ok(T.paintCells(rect(18, 21, 28, 21), false) && R().size === n - 5 && R().has('21,21') && R().has('25,21') && !R().has('19,21'), 'removing skips the module and the logo', R().size - n);
  ok(!T.paintCells(rect(20, 24, 23, 25), false), 'removing skips the label');
  ok(!T.paintCells(['-1,5', '72,5', '5,48'], true), 'nothing outside the design area');
  ok(T.paintCells(rect(18, 21, 28, 21), true) && R().size === n && !T.paintCells(rect(18, 21, 28, 21), true), 'adding fills the row again, a second pass changes nothing'); }

console.log(fails ? `\nFAIL: ${fails}` : '\nPASS'); process.exit(fails ? 1 : 0);
