// DEV-371: the 5 mm grid, wall features on 5 mm segments, and the sunk LED Button with its keycap well.
// Builds boxes and probes the solids at known points.   node test/grid5.mjs [stl-out-dir]   SPDX-License-Identifier: MIT
import { writeFileSync } from 'node:fs';
import { loadTool, makeBox } from './harness.mjs';
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : extra); };
const T = await loadTool(), G = T.GRID, B0 = T.BOX, out = process.argv[2];
const jit = ([x, y, z]) => [x + 0.0013, y + 0.0029, z + 0.0007];
const probe = (b) => { const F = T.meshIndex(b.front), Bk = T.meshIndex(b.back);
  return { inF: (x, y, z) => T.insideMesh(F, jit([x, y, z])), inB: (x, y, z) => T.insideMesh(Bk, jit([x, y, z])), F }; };
const validSTL = (b) => [T.toSTL(b.front), T.toSTL(b.back)].every(s => s.byteLength > 20000 && s.byteLength === 84 + 50 * new DataView(s).getUint32(80, true));
const design = (d) => ({ type:'noknok-housing-configurator', version:2, autoBox:false, edgeR:3, logoDismissed:true, ...d });
const rect = (x0, y0, x1, y1) => { const c = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) c.push(`${x},${y}`); return c; };

ok(G === 5, 'grid is 5 mm');

// --- 1. two modules 5 mm apart, their JST cable lanes in Boards + cables (AC2)
{ const b = await makeBox(T, [{ key:'buzzer', x:100, y:100 }, { key:'knob', x:125, y:100 }], { pad:1 });
  ok(validSTL(b), `two modules 5 mm apart: STLs export (${b.width} x ${b.depth} x ${b.H.toFixed(1)} mm)`);
  const models = T.boardModels(b.H); await T.findCollisions(models);
  const lanes = models.filter(m => m.kind === 'plug');
  ok(lanes.filter(m => m.mod === 0).length === 2 && lanes.filter(m => m.mod === 1).length === 2, 'both modules show their two JST cable lanes');
  const into = lanes.filter(l => l.box[1][0] > 120 && l.box[0][0] < 125);
  ok(into.length >= 1, 'a cable lane reaches into the 5 mm gap', lanes.map(l => l.box));
  ok(!models.some(c => c.kind === 'conn' && c.hits.length), 'no socket collides');
  for (const l of lanes) if (l.hits.length) console.log('      lane to judge:', l.name, '->', l.hits.join(', ')); }

// --- 2. wall features on 5 mm segments, centred on grid points the 10 mm grid did not have (AC1)
// buzzer at 100,100 (cells 20-23); box cells x 19-26, y 19-24 (40 x 30 mm inside)
{ const region = rect(19, 19, 26, 24);
  const d = design({ region, placed:[{ id:1, key:'buzzer', x:100, y:100, rot:0 }],
    holes:['21,19,S'],                  // USB-C slot centred at x 110 (a 10 mm grid line: impossible before)
    latches:['19,24,N', '19,20,W', '26,21,E'], dtMale:['24,24,N'], dtFemale:['26,19,E'], openings:['23,19,S'],
    ears:['19,22,W'], feet:['25,19,S'], vents:['22,24,N'] });
  T.loadDesign(d);
  const st = T.state();
  ok(st.holes.size === 1 && st.latches.size === 3 && st.dtMale.size === 1 && st.dtFemale.size === 1 && st.openings.size === 1
     && st.ears.size === 1 && st.feet.size === 1 && st.vents.size === 1, 'every feature kept on its 2 segments');
  const b = await T.buildBox(), { inF, inB } = probe(b), H = b.H, zm = (B0.backT + H - B0.frontT)/2;
  ok(validSTL(b), `features on 5 mm segments: STLs export (H ${H.toFixed(1)})`);
  const wy = 95 - T.BOX.wallT/2 - 2;        // S wall centre line (cells start at y 95, gap 2, wall 1.5)
  ok(!inF(110, wy, B0.backT + 1) && inF(113.5, wy, B0.backT + 1) && inF(110, wy, H - 1), 'USB-C notch centred at x 110, 5 wide, closed above');
  const fm = T.featMid('19,24,N'); ok(fm.x === 100 && fm.y === 125, 'a feature centres on the grid point between its segments', fm);
  const zDet = B0.backT + Math.min(4.0, (H - B0.frontT - B0.backT)*0.42);
  ok(!inF(fm.x, fm.y + 2 + 0.75, zDet) && inF(fm.x + 4.5, fm.y + 2 + 0.75, zDet), 'latch window open at its centre, wall solid beside it');
  const dm = T.featMid('24,24,N'); ok(inF(dm.x, dm.y + 3.5 + 2.5, zm) && !inF(dm.x + 4, dm.y + 3.5 + 2.5, zm), 'male dovetail rail stands out of the N wall');
  const df = T.featMid('26,19,E'); ok(!inF(df.x + 3.5 - 1, df.y, zm) && inF(df.x - 1, df.y + 4.5, zm), 'female dovetail groove cut into its boss');
  const op = T.featMid('23,19,S'); ok(!inF(op.x, wy, B0.backT + 2) && inF(op.x + 4.6, wy, B0.backT + 2), 'cable opening 8 wide');
  const ea = T.featMid('19,22,W'); ok(!inB(ea.x - 3.5 - 5, ea.y, 1) && inB(ea.x - 3.5 - 5, ea.y + 3, 1), 'ear hole');
  const fo = T.featMid('25,19,S'); ok(inF(fo.x, fo.y - 3.5 - 2.2, H - 0.5), 'foot rail');
  const ve = T.featMid('22,24,N'); ok(!inF(ve.x, ve.y + 2.75, zm) && inF(ve.x + 1.4, ve.y + 2.75, zm), 'vent slots');
  if (out) { writeFileSync(out + '/grid5_features.stl', Buffer.from(T.toSTL(b.front, b.back))); }

  // refusals and replacing, through the same function the wall click uses
  T.loadDesign(design({ region:[...region, '22,25'], placed:[{ id:1, key:'buzzer', x:100, y:100, rot:0 }] }));   // a 5 mm bump on the N wall
  ok(/too short/.test(T.placeWallFeature('22,25,N', 0.5, 'latch')), 'a latch on a 5 mm long wall is refused with a plain message', T.placeWallFeature('22,25,N', 0.5, 'latch'));
  ok(T.placeWallFeature('22,25,E', 0.5, 'hole') !== '', 'a USB-C slot on the 5 mm side of the bump is refused');
  ok(T.placeWallFeature('20,19,S', 0.8, 'hole') === '' && T.state().holes.has('20,19,S'), 'click in the right half: the slot takes this and the next segment');
  ok(T.placeWallFeature('22,19,S', 0.2, 'latch') === '' && T.state().latches.has('21,19,S') && !T.state().holes.size, 'a latch over the slot replaces it');
  ok(T.placeWallFeature('22,19,S', 0.6, 'latch') === '' && !T.state().latches.size, 'clicking the latch again removes it');
  T.loadDesign(design({ region:rect(20, 20, 23, 23), placed:[{ id:1, key:'buzzer', x:100, y:100, rot:0 }] }));
  ok(T.placeWallFeature('20,20,W', 0.5, 'femaleDT') !== '', 'a female dovetail is refused where its cells hold a module'); }

// --- 3. cable hook and logo on 2 x 2 cells, top-side USB-C plug opening (PicoHub)
{ const region = rect(9, 9, 26, 19);   // PicoHub tile 80 x 40 at 50,50; 2 free rows on top for the hook and the logo
  T.loadDesign(design({ region, placed:[{ id:1, key:'picohub', x:50, y:50, rot:0 }], hooks:[{ gx:12, gy:18 }], logos:[{ gx:22, gy:18, kind:'sq10', rot:0 }],
    holes:['22,9,S'], latches:['9,19,N', '9,12,W', '26,12,E'] }));   // POWER USB-C at x 118 faces S; slot centred at x 115
  const b = await T.buildBox(), { inF, inB } = probe(b);
  ok(validSTL(b), 'PicoHub + hook + logo: STLs export');
  ok(T.state().hooks.length === 1 && T.state().logos.length === 1, 'hook and logo kept on their 2 x 2 cells');
  ok(inB(65, 95, B0.backT + 5) && !inB(65 + 4.6, 95 + 4.6, B0.backT + 5), 'cable hook stands at the centre of its 2 x 2 cells');
  ok(!inF(118, 45 - 2.75, b.H - B0.frontT - 18 + 1.6), 'top-side USB-C gets the plug opening at the port height'); }

// --- 4. the sunk LED Button (AC3, AC5)
const sunkBox = async (mods, opts) => { const b = await makeBox(T, mods, opts); return { ...b, ...probe(b) }; };
const LB = T.MODULES.ledbutton;
{ const h0 = await makeBox(T, [{ key:'picohub', x:50, y:50 }, { key:'ledbutton', x:135, y:50 }]);   // PicoHub tile = 80 x 40
  const h7 = await makeBox(T, [{ key:'picohub', x:50, y:50 }, { key:'ledbutton', x:135, y:50, sink:7 }]);
  ok(Math.abs(h7.H - h0.H) < 1e-9, `next to a PicoHub the box does not grow (${h0.H.toFixed(1)} mm)`);
  const hm = T.boardModels(h7.H); await T.findCollisions(hm);
  ok(!hm.some(c => c.kind === 'conn' && c.hits.length), 'next to a PicoHub: no socket collides', hm.filter(c => c.kind === 'conn' && c.hits.length).map(c => `${c.name}: ${c.hits} ${JSON.stringify(c.at)}`));
  const b0 = await sunkBox([{ key:'ledbutton', x:100, y:100 }], { pad:1 }), m0 = T.boardModels(b0.H).find(m => m.kind === 'cap'), b7 = await sunkBox([{ key:'ledbutton', x:100, y:100, sink:7 }], { pad:1 });
  ok(Math.abs((b7.H - b0.H) - 7) < 1e-9, `alone: the box grows by exactly the sink (${b0.H.toFixed(1)} -> ${b7.H.toFixed(1)} mm)`);
  const fp = T.footprint({ key:'ledbutton', x:0, y:0, rot:0, sink:7 }); ok(fp.w === 25 && fp.h === 25, 'a sunk LED Button takes a 25 x 25 tile');

  const { inF, inB, H } = b7, cx = 112.5, cy = 112.5, pcbF = H - B0.frontT - (LB.clearance_top + 7), plate = H - B0.frontT/2;
  const zW = pcbF + T.KEYCAP.skirtPressed - T.WELL.below;
  ok(validSTL(b7), `sunk 7 mm: STLs export (H ${H.toFixed(1)})`);
  ok([[-10,0],[10,0],[0,-10],[0,10],[-9.9,-9.9],[9.9,9.9],[0,0]].every(([dx, dy]) => !inF(cx + dx, cy + dy, plate)) && inF(cx + 10.3, cy, plate), 'cover opening 20.2 x 20.2');
  const tube = [zW + 0.3, (zW + H - B0.frontT)/2, H - B0.frontT - 0.3];
  ok(tube.every(z => inF(cx + 10.7, cy, z) && inF(cx, cy - 10.7, z) && !inF(cx + 9.95, cy, z) && !inF(cx + 11.45, cy, z)), 'well tube: 1.2 mm wall around the opening, down from the cover');
  ok(!inF(cx + 11.2, cy, zW - 0.6) && inF(cx + 8.8, cy, pcbF + 0.2) && !inF(cx + 8.0, cy, pcbF + 0.2), 'well steps in to the collar on the PCB border');
  ok(!inF(cx + 8.8, cy, pcbF - 0.2), 'collar stops at the PCB (the board is not cut)');
  ok(T.KEYCAP.skirtRest + pcbF < H, `switch hidden: skirt at rest ${(pcbF + T.KEYCAP.skirtRest - H).toFixed(1)} mm below the cover top`);
  // the real keycap (sampled every 0.25 mm) at rest and at full press (4 mm travel) must not touch the cover
  const cap = T.keycapGeom(), capM = T.meshIndex(cap), vx = [];
  for (let x = -9.5; x <= 9.5; x += 0.25) for (let y = -9.5; y <= 9.5; y += 0.25) for (let z = 0.05; z < 8; z += 0.25) if (T.insideMesh(capM, jit([x, y, z]))) vx.push([x, y, z]);
  for (const [name, dz] of [['at rest', T.KEYCAP.skirtRest], ['at full press', T.KEYCAP.skirtPressed]]) {
    const hit = vx.filter(([x, y, z]) => inF(cx + x, cy + y, pcbF + dz + z));
    ok(vx.length > 1000 && !hit.length, `keycap ${name} touches nothing (${vx.length} points of the cap)`, hit.slice(0, 3)); }
  ok(!inF(cx + 9.0, cy, pcbF + T.KEYCAP.skirtPressed - 0.6) && inF(cx + 9.8, cy, zW - 0.6), 'well floor (the 45 deg step) stays 1 mm under the pressed skirt');
  ok(!inF(cx - 7.75, cy - 7.75, pcbF + 1) && inB(cx - 7.75, cy - 7.75, pcbF - 1.6 - 0.5), 'no front post in the well, the back post + peg hold the board');
  const models = T.boardModels(H); await T.findCollisions(models);
  ok(!models.some(c => c.kind === 'conn' && c.hits.length), 'sunk: no socket collides', models.filter(c => c.kind === 'conn' && c.hits.length).map(c => c.name));
  const capModel = models.find(m => m.kind === 'cap'), z0 = (g) => Math.min(...T.meshIndex(g).mn.slice(2));
  ok(capModel && Math.abs(z0(capModel.geom) - (pcbF + T.KEYCAP.skirtRest)) < 1e-6, 'Boards + cables: the keycap sits at rest height on the sunk button');
  const pcb0 = b0.H - B0.frontT - LB.clearance_top;
  ok(m0 && Math.abs(z0(m0.geom) - (pcb0 + T.KEYCAP.skirtRest)) < 1e-6, 'Boards + cables: the keycap sits at rest height on a normal button');
  if (out) { writeFileSync(out + '/sunk7_front.stl', Buffer.from(T.toSTL(b7.front))); writeFileSync(out + '/sunk7_back.stl', Buffer.from(T.toSTL(b7.back))); }
}
for (const rot of [90, 180, 270]) { const b = await sunkBox([{ key:'ledbutton', x:100, y:100, rot, sink:5 }], { pad:1 });
  ok(validSTL(b) && !b.inF(112.5, 112.5, b.H - 0.6) && b.inF(112.5 + 10.7, 112.5, b.H - B0.frontT - 0.5), `sunk 5 mm, rot ${rot}: opening and well in place`); }

// neighbours stay out of the well
{ T.loadDesign(design({ region:rect(19, 19, 30, 24), placed:[{ id:1, key:'ledbutton', x:100, y:100, rot:0 }, { id:2, key:'buzzer', x:120, y:100, rot:0 }] }));
  const p = T.state().placed[0];
  ok(/no room/.test(T.setSink(p, 7)) && !p.sink, 'sinking is refused when the neighbour sits in the 25 mm tile', T.setSink(p, 7));
  T.state().placed[1].x = 125; ok(T.setSink(p, 7) === '' && p.sink === 7, 'and allowed with the neighbour 5 mm further away');
  ok(T.setSink(p, 1) !== '' && T.setSink(T.state().placed[1], 5) !== '', 'sink below 2 mm and sinking a buzzer are refused');
  ok(/well|cut through/.test(T.innerBlocked(21, 20, 'E')), 'an inner wall through the well is refused', T.innerBlocked(21, 20, 'E'));
  const s = T.serializeDesign(); ok(s.version === 2 && s.placed[0].sink === 7, 'the design file keeps the sink (version 2)');
  T.loadDesign({ ...s, version:1 }); ok(/V8/.test(T.status()), 'a 10 mm grid file (version 1) is refused with a pointer to V8', T.status()); }

console.log(fails ? `\nFAIL: ${fails}` : '\nPASS'); process.exit(fails ? 1 : 0);
