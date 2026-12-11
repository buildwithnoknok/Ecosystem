// Housing configurator tests: third-party boards, Desk Guard layouts, live list.   node test/run.mjs   (about 1-2 min)
// "Do the existing modules still generate as before?" is test/compare.mjs.     SPDX-License-Identifier: MIT
import { readFileSync } from 'node:fs';
import { ROOT, loadTool, makeBox } from './harness.mjs';
import { BUNDLED } from '../housing-list-data.js';
import { LIST_URL, toModule } from '../profile.js';
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : extra); };
const T = await loadTool();

// --- 1. dimensions: the makers' published board files, typed in here independently of the profiles (board corner = 0,0)
const DRAWING = {
  soldered_pir: { tile:[40,30], board:[38,22],      holes:[[3,3],[35,3],[3,19],[35,19]], dia:3.2 },
  msa311:       { tile:[30,20], board:[25.4,17.78], holes:[[2.54,2.54],[22.86,2.54],[2.54,15.24],[22.86,15.24]], dia:2.5 },
  veml7700:     { tile:[30,20], board:[25.4,17.78], holes:[[2.54,2.54],[22.86,2.54],[2.54,15.24],[22.86,15.24]], dia:2.5 },
  tmp102:       { tile:[30,30], board:[25.4,25.4],  holes:[[2.54,2.54],[22.86,2.54],[2.54,22.86],[22.86,22.86]], dia:3.3 } };
const near = (a, b) => Math.abs(a - b) < 1e-6;
for (const [k, d] of Object.entries(DRAWING)) { const m = T.MODULES[k]; ok(m, `${k} is in the module list`); if (!m) continue;
  ok(m.w === d.tile[0] && m.h === d.tile[1] && near(m.board.w, d.board[0]) && near(m.board.h, d.board[1])
    && near(m.board.x * 2 + m.board.w, m.w) && near(m.board.y * 2 + m.board.h, m.h), `${k} size, centred in its tile`);
  ok(m.holes.length === 4 && d.holes.every(([x, y]) => m.holes.some(q => near(q[0] - m.board.x, x) && near(q[1] - m.board.y, y) && q[2] === d.dia)), `${k} hole positions`); }

// PIR lens = measured on a real board: base 23.2 x 22.6 x 3.4, dome dia 22.2.
// --- 2. solid checks. Parts that stand next to a post / ring, as boxes [x0,y0,x1,y1,height] on the board (pads included).
const PARTS = {
  soldered_pir: { top:[[7.4,-0.3,30.6,22.3,3.4]], bottom:[[21.4,4.1,29.8,9.6,3.9], [21.5,10.4,27.5,19.1,1.8], [0.67,7.5,5.65,14.5,3.14], [32.34,7.5,37.33,14.5,3.14]].map(([a,b,c,d,h]) => [a,22-d,c,22-b,h]) },
  msa311:   { top:[[2.9,11.6,3.9,13.6,0.8], [11.7,7.9,13.7,9.9,1.1]], bottom:[] },
  veml7700: { top:[[3.1,11.6,4.0,13.6,0.8], [9.3,12.2,16.1,15.2,3.0]], bottom:[] },
  tmp102:   { top:[[11.5,15.3,13.9,17.7,0.6], [11.5,7.7,13.9,10.1,0.9], [11.8,11.8,13.6,13.6,0.6], [4.5,10.7,5.9,14.7,1.5], [19.5,10.7,20.9,14.7,1.5]], bottom:[] } };
async function inspect(name, mods, opts) {
  const b = await makeBox(T, mods, opts), F = T.meshIndex(b.front), B = T.meshIndex(b.back), solid = (p) => T.insideMesh(F, p) || T.insideMesh(B, p);
  const stl = [T.toSTL(b.front), T.toSTL(b.back), T.toSTL(...Object.values(T.printLayout(b)).slice(0, 2))];
  ok(stl.every(s => s.byteLength > 20000 && s.byteLength === 84 + 50 * new DataView(s).getUint32(80, true)), `${name}: STLs export (${b.width} x ${b.depth} x ${b.H.toFixed(1)} mm)`);
  const bb = [F, B].map(M => M.mx[0] - M.mn[0]); ok(Math.abs(bb[0] - bb[1]) < 0.1, `${name}: both covers complete`, bb);
  const models = T.boardModels(b.H); await T.findCollisions(models);
  const red = models.filter(c => c.kind === 'conn' && c.hits.length); ok(!red.length, `${name}: no socket collides`, red.map(c => `${c.name}: ${c.hits}`));
  const amber = models.filter(c => c.kind === 'plug' && c.hits.length); if (amber.length) console.log('      lanes to judge:', amber.map(c => `${c.name} -> ${c.hits}`).join('; '));
  for (const p of mods) { const m = T.MODULES[p.key]; if (!PARTS[p.key]) continue;
    const q = { rot:0, ...p }, at = (x, y, z) => { const w = T.loc(q, x + m.board.x, y + m.board.y); return [w.x + 0.0013, w.y + 0.0029, z]; };
    const front = b.H - T.BOX.frontT - m.clearance_top, back = front - m.pcb, plate = b.H - T.BOX.frontT / 2, tag = `${name}: ${p.key}`;
    const hit = []; const scan = (list, z) => { for (const [x0, y0, x1, y1, h] of list) for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) for (const f of [0.02, 0.5, 0.98])
      { const P = at(x0 + (x1-x0)*i/12, y0 + (y1-y0)*j/12, z(h*f)); if (solid(P)) hit.push(P.map(v => +v.toFixed(2))); } };
    scan(PARTS[p.key].top, h => front + h); scan(PARTS[p.key].bottom, h => back - h);
    ok(!hit.length, `${tag} parts touch nothing`, hit.slice(0, 3));
    const [bw, bh] = DRAWING[p.key].board; let inPcb = 0;      // only pegs may pass through the board
    for (let x = 0.2; x < bw; x += 0.6) for (let y = 0.2; y < bh; y += 0.6) if (!DRAWING[p.key].holes.some(([a, c]) => Math.hypot(a-x, c-y) < DRAWING[p.key].dia/2 + 0.12) && solid(at(x, y, (front+back)/2))) inPcb++;
    ok(!inPcb, `${tag} board space is free`, inPcb);
    const R = DRAWING[p.key].dia / 2;
    for (const [x, y, d, fp] of m.holes) { const hx = x - m.board.x, hy = y - m.board.y, ring = (r, z) => Array.from({ length:16 }, (_, i) => solid(at(hx + r*Math.cos(i*Math.PI/8 + 0.1), hy + r*Math.sin(i*Math.PI/8 + 0.1), z)));
      ok(ring(R - 0.15, back + 0.5).every(Boolean) && ring(R + 0.12, back + 0.5).every(v => !v), `${tag} peg fits hole ${hx.toFixed(1)},${hy.toFixed(1)}`);
      ok(ring(R + 0.3, back - 0.1).every(Boolean) && (fp ? ring(R + 0.3, front + 0.1).every(Boolean) : !solid(at(hx, hy, front + 0.1))), `${tag} posts at hole ${hx.toFixed(1)},${hy.toFixed(1)}`); }
    const open = (x, y) => !solid(at(x, y, plate)), disc = (cx, cy, r) => { for (let a = 0; a < 24; a++) for (const k of [0, 0.5, 1]) if (!open(cx + r*k*Math.cos(a*0.2618), cy + r*k*Math.sin(a*0.2618))) return false; return true; };
    if (p.key === 'soldered_pir') ok(disc(19, 11, 11.1 + 0.3) && !open(19 + 11.7, 11), `${tag} lens opening`);
    if (p.key === 'veml7700') ok(disc(12.7, 13.716, 3.9) && !open(12.7 + 4.2, 13.716), `${tag} light opening`);
    if (p.key === 'msa311') { let n = 0; for (let x = 0; x <= bw; x += 0.7) for (let y = 0; y <= bh; y += 0.7) if (open(x, y)) n++; ok(!n, `${tag} lid is closed`, n); }
    if (p.key === 'tmp102') { ok([-2.8, 0, 2.8].every(dx => [-2.8, 0, 2.8].every(dy => disc(12.7 + dx, 12.7 + dy, 0.9))), `${tag} 9 air holes`);
      const ring = (z) => Array.from({ length:36 }, (_, i) => solid(at(12.7 + 5.7*Math.cos(i*0.1745), 12.7 + 5.7*Math.sin(i*0.1745), z)));
      ok(ring(front + 0.5).every(Boolean) && ring(b.H - 1.5).every(Boolean) && ring(front + 0.15).every(v => !v), `${tag} shield ring closed, not touching the board`); }
  }
}
const o = 50, M = (key, x, y, rot = 0) => ({ key, x:x + o, y:y + o, rot });
const base = [M('picohub', 0, 0), M('ledbutton', 10, 60), M('buzzer', 40, 60)];
const S = { soldered_pir:M('soldered_pir', 10, 90), msa311:M('msa311', 70, 60), veml7700:M('veml7700', 60, 90), tmp102:M('tmp102', 100, 90) };
const G = T.GRID, power = `${(60 + o)/G},${(o - 10)/G},S`, opt = { pad:10/G, power };   // 1 cm of box around the modules
await inspect('Desk Guard, 4 sensors', [...base, ...Object.values(S)], opt);
await inspect('Desk Guard, 4 sensors + Display', [...base, ...Object.values(S), M('display', 100, 30)], opt);
await inspect('Desk Guard, no sensor', base, opt);
for (const k of Object.keys(S)) await inspect(`Desk Guard, only ${k}`, [...base, S[k]], opt);
await inspect('Desk Guard, PIR + light', [...base, S.soldered_pir, S.veml7700], opt);
for (const k of Object.keys(S)) for (const rot of [0, 90, 180, 270]) await inspect(`alone, rot ${rot}`, [{ key:k, x:100, y:100, rot }]);

// --- 3. the live list
const copy = () => structuredClone(BUNDLED);
const serve = (data, broken = []) => async (url) => {
  if (url === LIST_URL) return { ok:true, json: async () => data.list };
  const e = data.list.modules.find(q => q.profile && new URL(q.profile, LIST_URL).href === url);
  return !e || broken.includes(e.key) ? { ok:false, status:404 } : { ok:true, json: async () => data.profiles[e.key] }; };
ok(JSON.stringify(Object.keys(T.MODULES)) === JSON.stringify(BUNDLED.list.modules.map(e => e.key)), 'offline: the built-in list is complete');
{ const d = copy(); d.list.modules.push({ key:'new_board', name:'New board', group:'third-party', profile:'thirdparty-profiles/new_board.json' }); d.profiles.new_board = d.profiles.msa311;
  const L = await loadTool(undefined, serve(d)); ok(await L.loadList() && L.MODULES.new_board?.name === 'New board', 'a board added to the list shows up without a new build');
  const G = await makeBox(L, [{ key:'new_board', x:100, y:100 }]); ok(G.H > 5, 'and generates a box'); }
{ const d = copy(); d.profiles.tmp102.schema = 'noknok-housing/2'; d.profiles.msa311.footprint.w = 'x';
  const L = await loadTool(undefined, serve(d, ['buzzer'])); await L.loadList();
  ok(['tmp102', 'msa311', 'buzzer'].every(k => JSON.stringify(L.MODULES[k]) === JSON.stringify(T.MODULES[k])), 'broken, newer or missing profile: the built-in version stays'); }
{ const d = copy(), L = await loadTool(undefined, serve(d)); await L.loadList(); await makeBox(L, [{ key:'buzzer', x:100, y:100 }]);
  d.list.modules = d.list.modules.filter(e => e.key !== 'buzzer'); await L.loadList(); ok(L.MODULES.buzzer, 'a module in use is never removed'); }
{ const d = copy(); d.list.format = 99; const L = await loadTool(undefined, serve(d)); ok(!(await L.loadList()) && L.MODULES.tmp102, 'unknown list format: the built-in list stays'); }
{ let msg = ''; const d = copy(); try { toModule({ name:'x' }, { ...d.profiles.msa311, top_feature:{ type:'laser' } }); } catch (e) { msg = e.message; } ok(/laser/.test(msg), 'unknown opening type is refused'); }

for (const [k, dome, tile] of [['usbleddome', 'd58', 70], ['usbled16dome', 'd44', 50]]) { const m = T.MODULES[k]; ok(m?.top.type === 'dome_mount' && m.top.dome === dome && m.top.dia > 40 && m.w === tile, `${k} comes from its profile's dome variant`); }
{ const d = copy(); d.profiles.usbleddome.variants[0].dome_mount = 'd99'; delete d.profiles.usbled16dome.variants; const L = await loadTool(undefined, serve(d)); await L.loadList();
  ok(['usbleddome', 'usbled16dome'].every(k => JSON.stringify(L.MODULES[k]) === JSON.stringify(T.MODULES[k])), 'unknown dome mount or missing variant: the built-in version stays'); }

// --- 4. the third-party keys are the type names of the board registry (read only)
const reg = JSON.parse(readFileSync(ROOT + '../../software/thirdparty-boards.json', 'utf8')).boards;
ok(BUNDLED.list.modules.filter(e => e.group === 'third-party').every(e => reg[e.key]), 'third-party keys match thirdparty-boards.json');
console.log(fails ? `\nFAIL: ${fails}` : '\nPASS'); process.exit(fails ? 1 : 0);
