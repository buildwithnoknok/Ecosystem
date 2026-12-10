// Optional extras (2026-12-10): vents, feet, ears, inner walls, wall-mount screw holes, logo sizes + rotation.
// Builds one box with all of them and probes the solids at known points.   node test/extras.mjs [stl-out-dir]
// SPDX-License-Identifier: MIT
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { loadTool } from './harness.mjs';
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : extra); };
const T = await loadTool(), G = T.GRID, B0 = T.BOX;

// PicoHub (cells x 5-12, y 5-8) and TMP102 (x 14-16, y 5-7); box = x 4-17, y 4-9; empty column 13 between them.
const cells = []; for (let x = 4; x <= 17; x++) for (let y = 4; y <= 9; y++) cells.push(`${x},${y}`);
const design = (extra = {}) => ({ type:'noknok-housing-configurator', version:1, autoBox:false, region:cells, edgeR:3, logoDismissed:true,
  placed:[{ id:1, key:'picohub', x:50, y:50, rot:0 }, { id:2, key:'tmp102', x:140, y:50, rot:0 }],
  holes:['4,4,S'], latches:['4,9,N', '4,5,W', '17,5,E', '11,9,N'], ...extra });

// --- rules that need no geometry
T.loadDesign(design());
ok(T.innerBlocked(12, 5, 'E') !== '', 'inner wall refused on the PicoHub board edge', T.innerBlocked(12, 5, 'E'));
ok(T.innerBlocked(13, 5, 'E') === '', 'inner wall allowed next to the TMP102 (board 2.3 mm in from its tile)', T.innerBlocked(13, 5, 'E'));
ok(T.innerBlocked(6, 6, 'E') !== '', 'inner wall refused through a module');
const hub = T.MODULES.picohub, post = T.loc({ key:'picohub', x:50, y:50, rot:0 }, hub.holes[0][0], hub.holes[0][1]);
ok(T.mountProblem({ x:post.x, y:post.y }) !== '', 'screw hole refused under a PicoHub column', T.mountProblem({ x:post.x, y:post.y }));
ok(T.mountProblem({ x:40, y:70 }) !== '', 'screw hole refused at the box edge');
const cand = []; for (let x = 60; x <= 120; x += 5) for (let y = 55; y <= 85; y += 5) if (!T.mountProblem({ x, y })) cand.push({ x, y });
ok(cand.length > 3, `screw holes possible under the PicoHub (${cand.length} spots)`);
const mount = cand[Math.floor(cand.length/2)];

// --- the full box
const inner = ['13,4,E','13,5,E','13,6,E','13,7,E','13,8,E','13,9,E'];
T.loadDesign(design({ inner, vents:['13,6,E', '8,4,S', '15,9,N'], openings:['13,5,E'], holes:['4,4,S', '13,8,E'],
  feet:['6,4,S', '10,4,S', '14,4,S'], ears:['4,7,W', '17,7,E'], mounts:[mount],
  logos:[{ gx:5, gy:9, kind:'h30', rot:0 }, { gx:14, gy:8, kind:'sq20', rot:0 }, { gx:13, gy:4, kind:'h20', rot:90 }, { gx:17, gy:9, kind:'sq10', rot:180 }] }));
const b = await T.buildBox(), H = b.H, F = T.meshIndex(b.front), Bk = T.meshIndex(b.back);
const inF = (x, y, z) => T.insideMesh(F, [x + 0.0013, y + 0.0029, z + 0.0007]), inB = (x, y, z) => T.insideMesh(Bk, [x + 0.0013, y + 0.0029, z + 0.0007]);
const zm = (B0.backT + H - B0.frontT)/2;
console.log(`box ${(14*G)} x ${(6*G)} x ${H.toFixed(1)} mm`);
// inner wall at x = 140
ok(inF(140, 75, zm) && inF(140.5, 75, zm) && !inF(141, 75, zm), 'inner wall stands on the grid line, 1.2 mm thick');
ok(!inF(140, 75, B0.backT + 0.15), 'inner wall stops above the bottom plate');
ok(inF(140, 38.6, zm) && inF(140, 101.4, zm), 'inner wall runs into the outer wall at both ends');
ok(!inF(140, 65, zm) && inF(140, 66.4, zm), 'inner-wall vent: slot open, web solid');
ok(!inF(140, 85, B0.backT + 1.5) && inF(140, 85, H - B0.frontT - 1), 'inner-wall cable notch open at the bottom');
ok(!inF(140, 55, zm), 'inner-wall cable opening');
ok(!inB(140, 39, B0.backT + 1) && inB(130, 39, B0.backT + 1), 'locating wall gapped where the inner wall meets it');
// outer vents on the S wall of cell (8,4): wall centre y = 40 - 2 - 0.75
ok(!inF(85, 37.25, zm) && inF(86.4, 37.25, zm) && inF(85, 37.25, B0.backT + 1), 'outer vents: slot open, web solid, closed at the seam');
// foot on (6,4,S): outer face y 36.5, rail to y 34
ok(inF(65, 34.4, B0.backT + 0.3) && inF(65, 34.4, H - 0.5) && !inF(65, 33.8, H - 0.5), 'foot rail stands 2.5 mm out');
ok(!inF(65, 34.4, zm) && inF(65, 35.6, zm), 'felt-glider pocket 1 mm deep');
// ear on (4,7,W): outer face x 36.5, hole at x 31.5, y 75
ok(!inB(31.5, 75, 1) && inB(31.5, 77.5, 0.5) && !inB(31.5, 77.5, 3.0), 'ear: hole + countersink from the top');
ok(inB(36, 78, 2.6) && !inB(36.35, 78, 2.6) && inB(35, 72, 3.0), 'ear clears the top cover wall by 0.3 mm');
// wall-mount hole
ok(!inB(mount.x, mount.y, 1) && inB(mount.x + 2.5, mount.y, 0.15) && !inB(mount.x + 2.5, mount.y, 1.9), 'wall-mount hole countersunk from the inside');
// logos: empty points of the deboss inside each field, and the shape's proportions
const deb = (x0, y0, x1, y1) => { const P = []; for (let x = x0 + 0.1; x < x1; x += 0.2) for (let y = y0 + 0.1; y < y1; y += 0.2) if (!inF(x, y, H - 0.3)) P.push([x, y]); return P; };
const ext = (P) => P.length ? [Math.max(...P.map(p => p[0])) - Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[1])) - Math.min(...P.map(p => p[1]))] : [0, 0];
for (const [name, f, want] of [['3x1 wordmark', [50, 90, 80, 100], 'wide'], ['2x2 square', [140, 80, 160, 100], 'square'], ['2x1 wordmark turned 90', [130, 40, 140, 60], 'tall'], ['1x1 square turned 180', [170, 90, 180, 100], 'square']]) {
  const P = deb(...f), [w, h] = ext(P);
  ok(P.length > 50 && (want === 'wide' ? w > 3*h : want === 'tall' ? h > 3*w : Math.abs(w/h - 1.22) < 0.3), `logo ${name}: ${w.toFixed(1)} x ${h.toFixed(1)} mm`, P.length); }
// boards still fit
const models = T.boardModels(H); T.setCovers(b.front, b.back); await T.findCollisions(models);
const red = models.filter(c => c.kind === 'conn' && c.hits.length); ok(!red.length, 'no socket collides', red.map(c => `${c.name}: ${c.hits}`));
if (process.argv[2]) { const pl = T.printLayout(b);
  writeFileSync(process.argv[2] + '/extras_front.stl', Buffer.from(T.toSTL(pl.front))); writeFileSync(process.argv[2] + '/extras_back.stl', Buffer.from(T.toSTL(pl.back))); }

// --- an old design file with the default logo builds exactly as before (logo kind/rot are new fields)
const old = await loadTool('HEAD~0').catch(() => null);
if (old && !old.loadDesign.toString().includes('LOGO_KINDS')) {
  const d = { ...design(), logoDismissed:false, logos:[{ gx:13, gy:9 }] };
  const sha = async (X) => { X.loadDesign(d); const bb = await X.buildBox(); return createHash('sha256').update(Buffer.from(X.toSTL(bb.front, bb.back))).digest('hex'); };
  ok(await sha(old) === await sha(T), 'old design with the 1x1 logo: byte-identical to the previous version');
}
console.log(fails ? `\nFAIL: ${fails}` : '\nPASS'); process.exit(fails ? 1 : 0);
