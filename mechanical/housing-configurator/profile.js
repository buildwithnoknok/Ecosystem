// housing.json profile -> an entry of the MODULES table. Used by the page (main.js) and by housing-list.gen.mjs.
// Spec: ../housing-profile.md. Throws on anything it does not understand, so a bad or newer profile is skipped
// instead of producing a wrong box.  SPDX-License-Identifier: MIT
export const LIST_URL = 'https://raw.githubusercontent.com/buildwithnoknok/Ecosystem/main/mechanical/housing-list.json';
const ALLOWED = 'https://raw.githubusercontent.com/buildwithnoknok/';   // profiles come from noknok's own repos only
const CELL = 10;
const DOME_MOUNTS = ['d58', 'd44'];   // the collars main.js can build (DOMES)
const SHAPES = { none:[], round_hole:['dia'], window:['w','h'], button:['w','h'], light_window:['w','h'], grille:[] };
const num = (v, what, min = 0, max = 400) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error(`${what}: ${v} is not a number from ${min} to ${max}`);
  return v; };

export function checkList(c) {
  if (!c || c.format !== 2 || !Array.isArray(c.modules)) throw new Error('unknown list format');
  const seen = new Set();
  for (const e of c.modules) {
    if (!/^[a-z0-9_]+$/.test(e.key || '') || seen.has(e.key)) throw new Error(`bad or double key "${e.key}"`);
    seen.add(e.key);
    if (!e.builtin && !(e.name && e.profile)) throw new Error(`${e.key}: needs name and profile`); }
  return c;
}
export function profileUrl(entry, base = LIST_URL) {
  const u = new URL(entry.profile, base).href;
  if (!u.startsWith(ALLOWED)) throw new Error(`${entry.key}: profile is outside the noknok repos`);
  return u;
}
export function toModule(entry, p) {
  if (!p || p.schema !== 'noknok-housing/1') throw new Error(`unknown schema ${p && p.schema}`);
  const bw = num(p.footprint?.w, 'footprint.w', 5), bh = num(p.footprint?.h, 'footprint.h', 5);
  // A list entry can pick a variant of the board (the dome version): own tile, height and dome mount.
  const v = entry.variant ? (p.variants || []).find(q => q.id === entry.variant) : null;
  if (entry.variant && !v) throw new Error(`no variant "${entry.variant}" in the profile`);
  if (v && !DOME_MOUNTS.includes(v.dome_mount)) throw new Error(`unknown dome mount ${v.dome_mount}`);
  // A board that is not a whole number of cm sits centred in the next full-cm tile.
  const full = (s) => Math.ceil(s / CELL - 1e-9) * CELL;
  const w = full(v ? num(v.tile?.w, 'tile.w', bw) : bw), h = full(v ? num(v.tile?.h, 'tile.h', bh) : bh), ox = (w - bw) / 2, oy = (h - bh) / 2;
  const X = (v, what) => num(v, what, 0, bw) + ox, Y = (v, what) => num(v, what, 0, bh) + oy;
  const m = { name: String(entry.name), w, h, clearance_top: num((v || p).clearance_top, 'clearance_top', 0, 60),
    pcb: num(p.pcb_thickness, 'pcb_thickness', 0.4, 5), clearance_bottom: num(p.clearance_bottom, 'clearance_bottom', 0, 60) };
  if (entry.short) m.short = String(entry.short);   // text on the small 2D tile
  if (entry.group) m.group = String(entry.group);
  if (ox || oy) m.board = { x:ox, y:oy, w:bw, h:bh };
  if (p.outline) { if (p.outline.shape !== 'circle') throw new Error(`unknown outline ${p.outline.shape}`);
    m.round = { x:X(p.outline.x, 'outline.x'), y:Y(p.outline.y, 'outline.y'), d:num(p.outline.dia, 'outline.dia', 5) }; }

  // holes: [x, y, dia, frontPost]
  m.holes = p.mounting.holes.map((q, i) => [X(q.x, `hole ${i} x`), Y(q.y, `hole ${i} y`), num(q.dia, `hole ${i} dia`, 2, 6), q.front_post !== false]);
  if (!m.holes.length) throw new Error('no mounting holes');

  const sides = new Set();
  m.conn = p.connectors.filter(c => c.edge !== '-').map(   // '-' = a part inside the board area, no cable through a wall
    (c, i) => { const dir = c.exit || c.edge, side = c.side || entry.sockets || 'bottom';   // list entry "sockets" fills in for a profile without "side" (PicoHub)
    if (!'NESW'.includes(dir) || dir.length !== 1) throw new Error(`connector ${i}: edge ${dir}`);
    if (!['JST-SH-I2C', 'USB-C'].includes(c.type)) throw new Error(`connector ${i}: type ${c.type}`);
    if (!['top', 'bottom'].includes(side)) throw new Error(`connector ${i}: side ${side}`);
    sides.add(side);
    return [dir, X(c.x, `connector ${i} x`), Y(c.y, `connector ${i} y`), c.type === 'USB-C' ? 'usb' : undefined, c.label, c.support !== false]; });
  if (sides.size > 1) throw new Error('connectors on both sides are not supported');
  if (sides.has('top')) m.connTop = true;

  const keep = (p.keepouts || []).filter(k => k.side === 'top');          // parts that stand on the payload side
  if (keep.length) m.keepouts = keep.map(k => ({ x:X(k.x, 'keepout x'), y:Y(k.y, 'keepout y'), w:num(k.w, 'keepout w'), h:num(k.h, 'keepout h'), text:String(k.id) }));
  if (p.keep_away) m.keepAway = p.keep_away.map(k => ({ module:String(k.module), distance:num(k.distance, 'keep_away distance'), note:String(k.note) }));

  if (v) { m.top = { type:'dome_mount', dome:v.dome_mount, x:w/2, y:h/2 }; return m; }   // main.js adds the bore

  const f = p.top_feature || { type:'none' };
  if (!Object.hasOwn(SHAPES, f.type)) throw new Error(`unknown top_feature ${f.type}`);
  m.top = { type:f.type };
  if (f.type !== 'none') { m.top.x = X(f.x, 'top_feature.x'); m.top.y = Y(f.y, 'top_feature.y'); }
  for (const k of SHAPES[f.type]) m.top[k] = num(f[k], `top_feature.${k}`, 1);
  if (f.type === 'grille') {
    if (f.dia) m.top.dia = num(f.dia, 'top_feature.dia', 1); else { m.top.w = num(f.w, 'top_feature.w', 1); m.top.h = num(f.h, 'top_feature.h', 1); }
    for (const [k, lo, hi] of [['nx',1,40], ['ny',1,40], ['pitch',1,20], ['hole',0.5,20]]) if (f[k] !== undefined) m.top[k] = num(f[k], `top_feature.${k}`, lo, hi);
    if (f.shield) { if (!f.dia) throw new Error('shield needs a round grille (dia)');
      m.top.shield = { wall:num(f.shield.wall, 'shield.wall', 0.8, 5), gap:num(f.shield.gap, 'shield.gap', 0, 5) }; }
  }
  return m;
}
