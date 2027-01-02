// noknok Housing Configurator — V5 app entry.  SPDX-License-Identifier: MIT
// 2D bird's-eye placement + user-drawn box outline -> a single monolithic box: front + back
// covers, per-module M2.5 holding columns (lengths set so every payload reaches the front),
// payload openings, USB-C wall holes, uniform height. Bundled with esbuild -> app.js.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import jscad from '@jscad/modeling';
import stlSerializer from '@jscad/stl-serializer';
const { primitives, booleans, transforms, extrusions, expansions, hulls } = jscad;
const { cuboid, cylinder, cylinderElliptic, rectangle, circle, polygon, sphere, roundedRectangle } = primitives;
const { union, subtract, intersect } = booleans;
const { hull } = hulls;
const { translate, rotate, mirror } = transforms;
const { extrudeLinear, extrudeRotate, extrudeFromSlices, slice } = extrusions;
const { offset, expand } = expansions;
const { path2, geom2, geom3 } = jscad.geometries;
const { vectorText } = jscad.text;   // built-in single-stroke font for engraved labels
import { BUNDLED } from './housing-list-data.js';                             // built-in copy of the housing list
import { LIST_URL, checkList, profileUrl, toModule } from './profile.js';
import { LOGO, LOGO_H } from './logo-data.js';
import keycapLib from '../keycaps/keycap.js';   // the noknok LED Button keycap (JSCAD source, CC BY-SA)
const LOGO_SQ = LOGO;   // logoEngraving() shadows LOGO with the mark it engraves   // noknok square logo (2-line "nok/nok") + one-line wordmark, flattened contours
const TAU = Math.PI * 2;
// "noknok Dome Mount" — a 3-lug BAYONET (twist 30° clockwise to lock) for the screw-on tops over the LED
// modules. Replaced the coarse jar thread on 2026-10-04 after Christopher's print: the female thread prints
// upside down in the top cover, its teeth sag, and the 0.4 mm gap couldn't absorb it, so the lid didn't fit.
// A bayonet is far more forgiving. Everything prints WITHOUT SUPPORT:
//  - TOP COVER (prints plate-down): a plain bore through the plate with a 45° COUNTERSINK at the outer face,
//    a collar ring below the plate, and 3 LUGS sticking inward from the collar. The lugs' upper face is a 45°
//    chamfer (the continuation of the countersink), their lower face is flat (= a top surface in print).
//    With `seat`, the collar continues down to a 45° chamfered SEAT that presses the board's edge band onto
//    the back posts (replaces the flat clamp lip, which was an unprintable hanging ledge).
//  - LID (prints tube-down): a bored tube with 3 vertical ENTRY SLOTS and 3 horizontal GROOVES. The lid's
//    45° cone sits in the countersink (self-centring, and it is the axial stop). Twisting slides each lug
//    along its groove; the groove floor RAMPS up so the lid is drawn down into the countersink, and a small
//    bump on each lug clicks into a dimple at the end of the 30° travel.
//  - The globe tops out in a 45° CONE instead of a flat-topped sphere (the flat top strung on the print).
// boreR = clear light bore of the lid tube (the ø44 keeps ø38 so no LED is shaded; the ø58 is opened to
// ø57.6 so the lid tube clears the 8x board's corners, r 28.3). form = tile size = lid globe OD + 1.
const PLATE_T = 1.2;     // top-cover plate thickness (= BOX.frontT; needed here because MODULES uses it)
const DOMES = {
  d58: { label:'58', boreR:28.8, form:70, seat:false },
  d44: { label:'44', boreR:19.0, form:50, seat:true },
};
// Bayonet tuning (print-test these). Radial numbers in mm, angles in degrees.
const BAYO = { tubeWall:3.0, clr:0.4, cs:1.0, lugR:1.8, lugFlat:0.6, lugW:15, clrA:1.2, twist:30, lugs:3,
  slackMax:0.8, slackMin:0.15, bump:0.55, ridge:0.25, below:1.5, capWall:1.8 };
// The click: the cover lug's bump (0.55) rides over a raised RIDGE in the lid's groove floor (slack 0.25)
// 2–4° before the lock point = 0.30 mm interference, then drops into the dimple. 2026-10-05: the first print
// (no ridge, ~0.15 mm max) "didn't really snap". To tune, change only `ridge` (lower = stiffer click) —
// it lives in the LID, so the printed base can stay.
// All the derived radii/depths of one dome size. d = depth below the cover's OUTER face.
function domeGeo(D) {
  const B = BAYO, tubeOR = D.boreR + B.tubeWall, rH = tubeOR + B.clr, csR = rH + B.cs, lugIn = rH - B.lugR;
  const lugTopD = csR - lugIn, lugBotD = lugTopD + B.lugFlat;          // lug: 45° chamfer down to lugIn, then flat
  const Lt = lugBotD + B.slackMax + B.below;                            // lid tube reaches this depth
  const chamferStart = Lt + 0.3, seatIR = D.boreR + 0.4, seatD = chamferStart + (rH - seatIR);
  const gOR = D.form/2 - 0.5, gIR = gOR - B.capWall;
  const gz = (Lt - (B.cs + B.clr)) + (gOR - tubeOR);                    // lid z of the globe equator (45° skirt)
  return { tubeOR, rH, csR, lugIn, lugTopD, lugBotD, Lt, chamferStart, seatIR, seatD, collarOR: rH + 1.6, gOR, gIR, gz };
}

// ---- Module library (mm). The list of modules is NOT in this file: ../housing-list.json lists them and
// points to each board's profile (housing.json in the module repo, or ../thirdparty-profiles/). The page starts
// with the copy built into the bundle (housing-list-data.js) and then loads the live list, see loadList().
// profile.js turns a profile into an entry: { name, w, h (tile), clearance_top, pcb, clearance_bottom,
//   holes:[[x, y, dia?, frontPost?]], conn:[[dir, x, y, kind?, label?, support?]], top:{type, ...}, board?, round?, ... }
// conn dir (N/S/E/W) = the way the plug inserts / cable exits. clearance_top = PCB front to the INSIDE of the top
// plate. Origin = bottom-left of the tile.
// The dome collars are code (DOMES / BAYO above); a profile's `variants` only says which one a board uses.
// BUILTIN holds the one module without a public profile: the old PicoHub. ----
const BUILTIN = {
  // PicoHub OLD: the earlier passive Pico carrier (V2.0, MOD-0008), kept on Christopher's request
  // (2026-10-29). Geometry from its EasyEDA production files (top-view Y-up, payload = top, NO mirror).
  // Six JST-SH (3 S, 3 N) + USB-C power in on E and host out on W. clearance_top 19.0 = measured 17.0
  // (PCB top -> top of plugged Pico) + 2.0 for a micro-USB plug. Mount holes are ø2.8 on that board.
  picohub_old: { name:'PicoHub OLD', w:60, h:40, clearance_top:19.0, pcb:1.6, clearance_bottom:2.0,
    holes:[[3,3],[37,3],[57,3],[3,37],[37,37],[57,37]],
    conn:[['S',12.637,3.219],['S',29.229,3.219],['S',47.501,3.219],
          ['N',12.637,36.82],['N',29.229,36.82],['N',47.501,36.82],
          ['W',5.001,20,'usb'],['E',55.137,20,'usb']],
    top:{type:'grille', x:30, y:20, w:48, h:16.5, hole:3.0, pitch:4.5, nx:11, ny:4} },   // ventilation over the Pico, ~39% open
};
const MODULES = {};
// Fill MODULES from a list + its profiles, in list order. A profile that fails its check keeps the version we
// already have (or is left out) and is reported. A module that is placed right now keeps its geometry.
function applyList({ list, profiles }) {
  const old = { ...MODULES }, next = {}, skipped = [], inUse = new Set(placed.map(p => p.key));
  for (const e of checkList(list).modules) {
    if (inUse.has(e.key)) { next[e.key] = old[e.key]; continue; }
    if (e.builtin) { const m = BUILTIN[e.key] || old[e.key]; if (m) next[e.key] = m; else skipped.push(e.key); continue; }
    try { const m = toModule(e, profiles[e.key]);
      if (m.top.type === 'dome_mount') m.top.dia = 2*domeGeo(DOMES[m.top.dome]).rH;   // the plate bore
      next[e.key] = m; }
    catch (err) { console.warn(`profile ${e.key}: ${err.message}`); skipped.push(e.key); if (old[e.key]) next[e.key] = old[e.key]; } }
  for (const k of inUse) next[k] ||= old[k];
  for (const k in MODULES) delete MODULES[k];
  Object.assign(MODULES, next);
  return skipped;
}
// The live list, like the app's product catalog: add a board to the list on GitHub and it shows up here without
// a new build. Offline or on any error the built-in copy stays.
async function loadList() {
  const get = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`${url} ${r.status}`); return r.json(); };
  try {
    const list = checkList(await get(LIST_URL)), profiles = {};
    await Promise.all(list.modules.filter(e => !e.builtin).map(async e => {
      try { profiles[e.key] = await get(profileUrl(e)); } catch (err) { console.warn(`profile ${e.key}: ${err.message}`); } }));
    applyList({ list, profiles }); buildPalette(); render();
    return true;
  } catch (err) { console.warn('live list not loaded, using the built-in copy:', err.message); return false; }
}
const USBC_W = 9, USBC_H = 4.5;   // USB-C power slot: width along the wall × height (click a wall)
// Plug opening for a top-side USB-C (PicoHub): a typical plug overmold is ~12 × 6.5 mm, the receptacle's
// centre sits ~1.6 mm above the PCB front (HRO TYPE-C-31-M-12, 3.26 mm tall).
const USBC_PLUG = { w:12.5, h:7.0, zc:1.6 };
// Is there a top-side USB-C (module with connTop) facing wall (gx,gy,s), inside that wall segment?
// Returns its world x/y and the plug-axis z, else null. The connector arrow direction rotates with the
// module exactly like the 2D arrows.
function topUsbFacing(key, H) {
  const [ , , s] = key.split(','), c = featMid(key), ns = s === 'N' || s === 'S';
  for (const p of placed) { const m = modOf(p); if (!m.connTop) continue;
    for (const [dir, cx, cy, kind] of m.conn || []) { if (kind !== 'usb') continue;
      const D = { N:[0,1], S:[0,-1], E:[1,0], W:[-1,0] }[dir]; let dx, dy;
      switch (p.rot) { case 90: dx=-D[1]; dy=D[0]; break; case 180: dx=-D[0]; dy=-D[1]; break;
        case 270: dx=D[1]; dy=-D[0]; break; default: dx=D[0]; dy=D[1]; }
      const wdir = dx>0 ? 'E' : dx<0 ? 'W' : dy>0 ? 'N' : 'S'; if (wdir !== s) continue;
      const w = loc(p, cx, cy);
      // the socket must face the opening (within its 10 mm width) and the wall must be at most 20 mm beyond it
      // (a plug overmold is ~15 mm long, so it still reaches the socket through the opening)
      const across = ns ? Math.abs(w.x - c.x) : Math.abs(w.y - c.y);
      const ahead = s==='N' ? c.y - w.y : s==='S' ? w.y - c.y : s==='E' ? c.x - w.x : w.x - c.x;
      if (across > SPAN*GRID/2 || ahead <= 0 || ahead > 20) continue;
      const pcbFrontZ = (H - BOX.frontT) - m.clearance_top;
      return { x:w.x, y:w.y, z:pcbFrontZ + USBC_PLUG.zc };
    } }
  return null;
}
// 5 mm GRID (DEV-371, Christopher 2026-12-11; the 10 mm version is frozen as V8). Box outline, modules, wall
// features, logos and cable hooks all sit on 5 mm. Module tiles stay whole cm (profile.js), so they are 2, 4, 6...
// cells. Every WALL FEATURE spans SPAN wall segments (10 mm: USB-C slot 9, latch 6.8, dovetail 6, ear 10, vent set
// 8.4, foot 9, cable opening 8) and is centred on the grid point between them. Its KEY is the first segment
// ("gx,gy,side"); the second one is the next segment along the wall (+x on N/S walls, +y on E/W walls).
const GRID = 5;          // mm per cell
const SPAN = 2;          // wall segments per wall feature
const LABEL_CELLS = 2;   // a label strip is 10 mm deep (2 cells), as on the old 10 mm grid
const WALL_GAP = 2;      // clearance between a module and the outer wall (so it's easy to drop in)
const LOGO_SIZE = 9.5;   // mm, the noknok logo's larger axis — nearly fills its 10 x 10 mm (2 x 2 cell) field
const LOGO_DEPTH = 0.6;  // mm, deboss depth into the top cover

const statusEl = document.getElementById('status');
const setStatus = (t) => { statusEl.textContent = t; };

// ---- state ----
let placed = [];          // { id, key, x, y, rot }  x,y = bottom-left in mm (grid-snapped)
let nextId = 1, selId = null;
let region = new Set();   // "gx,gy" cells INSIDE the box
let autoBox = true;       // region auto = bounding box of the modules, until the user edits a cell
let holes = new Set();    // "gx,gy,side" walls carrying a USB-C power slot
let latches = new Set();  // "gx,gy,side" walls carrying an assembly latch (user-placed)
let wallMode = 'hole';    // clicking a wall adds: 'hole' or 'latch'
let labels = [];          // { id, modId, side, text, size } — engraved text on the top cover
let nextLabelId = 1, labelSide = 'N', labelSize = 5;
let hooks = [];           // { gx, gy } — mushroom cable retainers on the bottom cover, in empty in-box tiles
let cellMode = 'box';     // clicking an empty in-box cell: 'box' = reshape outline, 'hook' = place cable hook
// ---- box-joining features (join two separately-printed boxes) — all keyed "gx,gy,side" like holes/latches
let dtMale = new Set();    // male dovetail RAIL on the OUTSIDE of a wall (slides down into another box's groove)
let dtFemale = new Set();  // female dovetail GROOVE — grows a boss inward and reserves that tile for the socket
let openings = new Set();  // cable pass-through — most of the wall removed at the floor line
let logos = [];            // { gx, gy } — noknok logo debossed on the TOP cover, on empty in-box tiles
let edgeR = 3;              // mm, outer edge rounding (0 = square box). See EDGE / roundConvex()
let logoDismissed = false; // true once the user removes the logo, so the default-on placement won't re-add it
// ---- optional extras (Christopher 2026-12-10, ideas from the Room Guard housing) ----
let vents = new Set();     // "gx,gy,side" walls (outer OR inner) with upright vent slots
let feet = new Set();      // "gx,gy,side" outer walls with a foot rail (stand the box on that side; felt-glider pocket)
let ears = new Set();      // "gx,gy,side" outer walls with a screw ear on the bottom cover (mount the box on a wall from outside)
let inner = new Set();     // "gx,gy,E|N" (canonical) interior grid edges carrying an inner wall, hanging from the top cover
let mounts = [];           // { x, y } mm: countersunk wall-mount screw holes in the bottom plate (5 mm snap)
let selLogo = null;        // the selected logo object (the Selected buttons rotate / remove it)
let logoKind = 'sq10';     // which logo a click in logo mode adds (LOGO_KINDS)
// Logo fields. w/h in mm (before rotation), size = the mark's larger axis in mm. sq10 is the original default.
const LOGO_KINDS = {
  sq10: { w:10, h:10, wordmark:false, size:LOGO_SIZE },   // square "nok/nok", 1x1 cm
  sq20: { w:20, h:20, wordmark:false, size:19.5 },        // square "nok/nok", 2x2 cm
  h20:  { w:20, h:10, wordmark:true,  size:19.0 },        // one-line "noknok", 2x1 cm
  h30:  { w:30, h:10, wordmark:true,  size:29.0 },        // one-line "noknok", 3x1 cm
};
const logoKindOf = (lo) => LOGO_KINDS[lo.kind] || LOGO_KINDS.sq10;
function logoDims(lo) { const K = logoKindOf(lo), w = K.w/GRID, h = K.h/GRID; return (lo.rot || 0) % 180 ? [h, w] : [w, h]; }   // cells, rotated
function logoCells(lo) { const [w, h] = logoDims(lo), out = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) out.push([lo.gx + x, lo.gy + y]); return out; }
// normalized logo point -> world mm (rotation CCW in 90 deg steps about the field centre)
function logoXY(lo, p) { const K = logoKindOf(lo), [w, h] = logoDims(lo), cx = (lo.gx + w/2)*GRID, cy = (lo.gy + h/2)*GRID;
  let [x, y] = p;
  switch (lo.rot || 0) { case 90: [x, y] = [-y, x]; break; case 180: [x, y] = [-x, -y]; break; case 270: [x, y] = [y, -x]; break; }
  return [cx + x*K.size, cy + y*K.size]; }
// MOUNT = countersunk wall-mount screw hole in the bottom plate (screw from inside, head flush): hole for a
// 3-3.5 mm wood screw, 90 deg countersink. FOOT = rail on the outside of a wall, pocket for an 8 mm round felt
// glider. EAR = tab on the bottom cover, flush with the back, countersunk from the top for a 3.5 mm screw.
// VENT = upright slots through a wall. INNER = inner wall thickness and its gap to the bottom plate.
const MOUNT = { hole:3.5, head:6.8, snap:5 };
const FOOT  = { w:9.0, depth:2.5, pocket:8.4, pocketD:1.0 };
const EAR   = { len:10.0, w:10.0, t:3.2, hole:3.6, head:7.4, gap:0.3 };
const VENT  = { n:3, w:1.6, pitch:2.8, margin:1.0 };
const INNER = { t:1.2, gapBottom:0.3, clr:0.3 };

// ---- SUNK LED BUTTON (DEV-371, Christopher 2026-12-11) ----
// A module whose payload is an MX switch (top_feature type "button": the LED Button) can sit `sink` mm deeper
// in the box (p.sink, 0 = the normal housing). The keycap then grows out of the box instead of floating above a
// visible switch. A sunk button gets a 25 x 25 tile (board centred), a 20.2 x 20.2 opening in the cover and a
// WELL: a 1.2 mm tube that hangs from the cover around the opening down to WELL.below under the keycap skirt at
// full press, then steps in at 45 deg to the old collar, which still presses the board's border onto the back
// posts. The noknok keycap envelope (Ecosystem mechanical/keycap-envelope.md): skirt at most 18.8 x 18.8 below the
// cover line, 0.7 mm gap per side to the opening. Heights come from the keycap source (../keycaps/keycap.js).
const KEYCAP = (() => { const k = keycapLib.plan(keycapLib.defaults());
  return { skirtRest: k.skirtZ, skirtPressed: k.skirtZ - keycapLib.PCB.travel, travel: keycapLib.PCB.travel }; })();   // mm above the PCB front
const WELL = { open:20.2, envelope:18.8, wall:1.2, below:1.0, tile:25, sinkMin:2, sinkMax:8 };
const canSink = (m) => !!m && m.top && m.top.type === 'button';
const sunkCache = new Map();
// the module entry a placed instance really uses (the sunk variant of its profile when p.sink > 0)
function modOf(p) {
  const m = MODULES[p.key], s = +p.sink || 0;
  if (!(s > 0) || !canSink(m)) return m;
  const ck2 = p.key + '|' + s; if (sunkCache.has(ck2) && sunkCache.get(ck2).base === m) return sunkCache.get(ck2).v;
  const ox = (WELL.tile - m.w)/2, oy = (WELL.tile - m.h)/2;
  const v = { ...m, w:WELL.tile, h:WELL.tile, clearance_top: m.clearance_top + s, sink: s,
    board: m.board ? { ...m.board, x:m.board.x + ox, y:m.board.y + oy } : { x:ox, y:oy, w:m.w, h:m.h },
    holes: m.holes.map(([x, y, ...r]) => [x + ox, y + oy, ...r]),
    conn: (m.conn || []).map(([d, x, y, ...r]) => [d, x + ox, y + oy, ...r]),
    top: { type:'well', x:m.top.x + ox, y:m.top.y + oy, w:WELL.open, h:WELL.open, sw:m.top.w, sh:m.top.h },
    short: `${m.short || m.name} ↓${s}` };
  if (m.keepouts) v.keepouts = m.keepouts.map(k => ({ ...k, x:k.x + ox, y:k.y + oy }));
  sunkCache.set(ck2, { base:m, v }); return v;
}
// footprint accounting for rotation (90/270 swaps w/h)
function footprint(p) { const m = modOf(p); return (p.rot % 180 === 0) ? { w:m.w, h:m.h } : { w:m.h, h:m.w }; }
// a module-local point (mx,my) -> world (bottom-left origin), applying rotation + placement
function loc(p, mx, my) {
  const m = modOf(p); let rx, ry;
  switch (p.rot) { case 90: rx=m.h-my; ry=mx; break; case 180: rx=m.w-mx; ry=m.h-my; break;
    case 270: rx=my; ry=m.w-mx; break; default: rx=mx; ry=my; }
  return { x: p.x + rx, y: p.y + ry };
}

// ---- grid cells + box region ----
const ck = (gx, gy) => gx + ',' + gy;
function moduleCells() {
  const s = new Set();
  for (const p of placed) { const fp = footprint(p);
    for (let cx = p.x/GRID; cx < (p.x+fp.w)/GRID; cx++)
      for (let cy = p.y/GRID; cy < (p.y+fp.h)/GRID; cy++) s.add(ck(cx,cy)); }
  return s;
}
// ---- wall features on the 5 mm grid: a feature covers SPAN segments, its key is the first one (see GRID) ----
const ALONG = { N:[1,0], S:[1,0], E:[0,1], W:[0,1] };
function featSegs(key, n = SPAN) {   // the segment keys a feature covers
  const [gx, gy, s] = key.split(','), [ax, ay] = ALONG[s], out = [];
  for (let i = 0; i < n; i++) out.push(`${+gx + ax*i},${+gy + ay*i},${s}`); return out;
}
function featMid(key) {              // world point the feature is centred on: the grid point between its segments
  const [gx, gy, s] = key.split(','), x = +gx, y = +gy, h = SPAN*GRID/2, [ax, ay] = ALONG[s], m = wallMid(x, y, s);
  return { x: m.x + ax*(h - GRID/2), y: m.y + ay*(h - GRID/2) };
}
// every wall-feature set by its UI mode (one feature per segment)
const featureSets = () => ({ hole:holes, latch:latches, maleDT:dtMale, femaleDT:dtFemale, opening:openings, vent:vents, foot:feet, ear:ears });
function segOwners() {               // segment key -> { mode, key } of the feature that covers it
  const map = new Map(); const sets = featureSets();
  for (const mode in sets) for (const k of sets[mode]) for (const sk of featSegs(k)) map.set(sk, { mode, key:k });
  return map;
}
// tiles reserved by female dovetail sockets (the in-box cells behind both segments of each female wall)
function femaleCells() { const s = new Set();
  for (const k of dtFemale) for (const sk of featSegs(k)) { const [gx,gy] = sk.split(','); s.add(ck(+gx,+gy)); } return s; }
// cells occupied by a label's reserved strip (LABEL_CELLS deep, along a module edge)
function cellBox(p) { const fp = footprint(p);
  return { x0:p.x/GRID, x1:(p.x+fp.w)/GRID-1, y0:p.y/GRID, y1:(p.y+fp.h)/GRID-1 }; }
function labelCells(l) {
  const p = placed.find(q=>q.id===l.modId); if (!p) return [];
  const b = cellBox(p), out = [];
  for (let d = 1; d <= LABEL_CELLS; d++) {
    if (l.side==='N')      for (let gx=b.x0; gx<=b.x1; gx++) out.push([gx, b.y1+d]);
    else if (l.side==='S') for (let gx=b.x0; gx<=b.x1; gx++) out.push([gx, b.y0-d]);
    else if (l.side==='E') for (let gy=b.y0; gy<=b.y1; gy++) out.push([b.x1+d, gy]);
    else                   for (let gy=b.y0; gy<=b.y1; gy++) out.push([b.x0-d, gy]); }
  return out;
}
// cable hooks: { gx, gy } = bottom-left cell of a 2 x 2 cell field (10 x 10 mm), the mushroom stands in its centre
const hookCells = (h) => [[h.gx, h.gy], [h.gx+1, h.gy], [h.gx, h.gy+1], [h.gx+1, h.gy+1]];
const hookCentre = (h) => ({ x:(h.gx+1)*GRID, y:(h.gy+1)*GRID });
function allHookCells() { const s = new Set(); for (const h of hooks) for (const [x,y] of hookCells(h)) s.add(ck(x,y)); return s; }
function allLabelCells() { const s=new Set(); for (const l of labels) for (const [gx,gy] of labelCells(l)) s.add(ck(gx,gy)); return s; }
// (No automatic room in front of top-side JST sockets: the designer adds an empty cell with "box" mode
// where a plug needs it — Christopher, 2026-10-30.)
function requiredCells() { const s = moduleCells(); for (const c of allLabelCells()) s.add(c); for (const c of femaleCells()) s.add(c); return s; }   // must be inside the box
// cells occupied by OTHER modules + OTHER modules' labels (own labels follow the module, so they're excluded)
function occupiedBy(exceptId) {
  const s = new Set();
  for (const q of placed) if (q.id !== exceptId) { const fp = footprint(q);
    for (let cx=q.x/GRID; cx<(q.x+fp.w)/GRID; cx++) for (let cy=q.y/GRID; cy<(q.y+fp.h)/GRID; cy++) s.add(ck(cx,cy)); }
  for (const l of labels) if (l.modId !== exceptId) for (const [gx,gy] of labelCells(l)) s.add(ck(gx,gy));
  for (const c of femaleCells()) s.add(c);   // a female socket fills its tile — no module may sit there
  return s;
}
// does a footprint at grid-cell (gx0,gy0) sized (wc×hc) hit any occupied/blocked cell?
function fits(gx0, gy0, wc, hc, blocked) {
  for (let cx=gx0; cx<gx0+wc; cx++) for (let cy=gy0; cy<gy0+hc; cy++) if (blocked.has(ck(cx,cy))) return false;
  return true;
}
// world-mm rectangle of a label's strip (for 2D text + 3D engraving)
function labelStripWorld(l) {
  const cells = labelCells(l); if (!cells.length) return null;
  const gxs=cells.map(c=>c[0]), gys=cells.map(c=>c[1]);
  return { x0:Math.min(...gxs)*GRID, x1:(Math.max(...gxs)+1)*GRID,
           y0:Math.min(...gys)*GRID, y1:(Math.max(...gys)+1)*GRID, horizontal:(l.side==='N'||l.side==='S') };
}
function recomputeBox() {          // auto box = bounding rectangle of the module + label cells
  const mc = [...requiredCells()].map(c => c.split(',').map(Number));
  region = new Set(); if (!mc.length) return;
  const xs = mc.map(c=>c[0]), ys = mc.map(c=>c[1]);
  const x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
  for (let gx=x0; gx<=x1; gx++) for (let gy=y0; gy<=y1; gy++) region.add(ck(gx,gy));
}
// Default-ON branding (opt-out): if the user hasn't removed the logo and there's an empty in-box tile with
// solid top plate, drop one noknok logo in an unobtrusive corner. Removing it sets logoDismissed so it
// won't come back. Not mandatory — a design with no free tile just goes un-branded (with a gentle nudge).
function ensureDefaultLogo() {
  if (logoDismissed || logos.length || !placed.length) return;
  const hc = allHookCells(), [w, h] = logoDims({ kind:'sq10' });
  const corners = [...region].map(c => c.split(',').map(Number)).sort((a,b) => b[1]-a[1] || b[0]-a[0]);   // top-most then right-most = a quiet corner
  for (const [gx, gy] of corners) { const lo = { gx: gx - w + 1, gy: gy - h + 1, kind:'sq10', rot:0 };   // that cell = the field's top-right
    if (logoFits(lo) && logoCells(lo).every(([x,y]) => !hc.has(ck(x,y)))) { logos.push(lo); return; } }
}
const update = () => { if (autoBox) recomputeBox(); render(); };
// The box has ONE uniform interior height, set by the tallest board's stack. Mixing a very tall module
// (the PicoHub, ~20 mm because a Pico is always plugged into it) with flat ones therefore
// inflates the whole housing. We don't forbid it — a single box is sometimes exactly what the designer
// wants — but we say what it costs and point at the alternative (separate boxes, joined by a dovetail).
const stackOf = (p) => { const m = modOf(p); return m.clearance_top + m.pcb + m.clearance_bottom; };
const MIX_WARN = 8;   // mm of stack difference before it's worth mentioning (knob-over-display is ~6.8 = normal)
// A profile can ask for distance to a warm neighbour (keep_away: the TMP102 next to the PicoHub). A hint, not a ban.
function renderAwayNote() {
  const note = document.getElementById('awayNote'); if (!note) return;
  const rect = (p) => { const f = footprint(p); return [p.x, p.y, p.x + f.w, p.y + f.h]; }, msgs = new Set();
  for (const p of placed) for (const k of MODULES[p.key].keepAway || []) for (const q of placed) { if (q.key !== k.module) continue;
    const a = rect(p), b = rect(q), gap = Math.hypot(Math.max(0, a[0]-b[2], b[0]-a[2]), Math.max(0, a[1]-b[3], b[1]-a[3]));
    if (gap < k.distance) msgs.add(`Keep the ${MODULES[p.key].name} at least ${k.distance} mm from the ${MODULES[q.key].name}: ${k.note}.`); }
  note.hidden = !msgs.size; note.textContent = [...msgs].join(' ');
}
function renderMixNote() {
  const note = document.getElementById('mixNote'); if (!note) return;
  if (placed.length < 2) { note.hidden = true; return; }
  const tall = placed.reduce((a,b) => stackOf(b) > stackOf(a) ? b : a);
  const spread = stackOf(tall) - Math.min(...placed.map(stackOf));
  if (spread < MIX_WARN) { note.hidden = true; return; }
  note.hidden = false;
  note.innerHTML = `<b>Note:</b> the <b>${MODULES[tall.key].name}</b> is ${spread.toFixed(1)} mm taller than the `
    + `flattest module here, and the box is one uniform height — so every module in it gets that height. `
    + `That's fine if you want a single enclosure. If you'd rather keep the others slim, put the `
    + `${MODULES[tall.key].name} in its own box and join the two with a <b>dovetail</b>.`;
}

const NB = { N:[0,1], S:[0,-1], E:[1,0], W:[-1,0] };
function boundaryWalls() {          // edges where an in-region cell meets an out-region cell
  const w = [];
  for (const c of region) { const [gx,gy] = c.split(',').map(Number);
    for (const s in NB) { const [dx,dy]=NB[s]; if (!region.has(ck(gx+dx,gy+dy))) w.push([gx,gy,s]); } }
  return w;
}
// INNER WALLS run along an interior grid line, between two in-box cells. Canonical key: the cell on the
// west / south side plus 'E' / 'N', so each line has exactly one key.
function innerEdges() {
  const out = [];
  for (const c of region) { const [gx,gy] = c.split(',').map(Number);
    if (region.has(ck(gx+1,gy))) out.push([gx,gy,'E']);
    if (region.has(ck(gx,gy+1))) out.push([gx,gy,'N']); }
  return out;
}
// why an inner wall can't stand on this line ('' = it can): it must not run through a module or its board
function innerBlocked(gx, gy, s) {
  const half = INNER.t/2 + INNER.clr, alongY = s === 'E';
  const L = alongY ? { x0:(gx+1)*GRID - half, x1:(gx+1)*GRID + half, y0:gy*GRID, y1:(gy+1)*GRID }
                   : { x0:gx*GRID, x1:(gx+1)*GRID, y0:(gy+1)*GRID - half, y1:(gy+1)*GRID + half };
  const other = alongY ? ck(gx+1,gy) : ck(gx,gy+1);
  for (const p of placed) { const m = modOf(p), fp = footprint(p);
    const inTile = (c) => { const [x,y] = c.split(',').map(Number); return x >= p.x/GRID && x < (p.x+fp.w)/GRID && y >= p.y/GRID && y < (p.y+fp.h)/GRID; };
    if (inTile(ck(gx,gy)) && inTile(other)) return `it would cut through the ${m.name}`;
    if (m.round) { const c = loc(p, m.round.x, m.round.y), r = m.round.d/2;
      const dx = Math.max(L.x0 - c.x, 0, c.x - L.x1), dy = Math.max(L.y0 - c.y, 0, c.y - L.y1);
      if (Math.hypot(dx, dy) < r) return `the ${m.name} board is in the way`; continue; }
    if (m.top.type === 'well') { const c = loc(p, m.top.x, m.top.y), h = WELL.open/2 + WELL.wall;   // the keycap well hangs here
      if (L.x0 < c.x + h && L.x1 > c.x - h && L.y0 < c.y + h && L.y1 > c.y - h) return `the keycap well of the ${m.name} is in the way`; }
    const b = m.board || { x:0, y:0, w:m.w, h:m.h }, a = loc(p, b.x, b.y), c = loc(p, b.x + b.w, b.y + b.h);
    const bx0 = Math.min(a.x,c.x), bx1 = Math.max(a.x,c.x), by0 = Math.min(a.y,c.y), by1 = Math.max(a.y,c.y);
    if (L.x0 < bx1 - 1e-6 && L.x1 > bx0 + 1e-6 && L.y0 < by1 - 1e-6 && L.y1 > by0 + 1e-6) return `the ${m.name} board is in the way`;
  }
  return '';
}
// The inner walls as segments with their two ends: { x, y } = the grid point, dir = outward along the line,
// toWall = the line meets a straight outer wall there (run the wall on into it), joint = another inner wall
// touches that point (overlap by half a wall so the corner is closed). At an inside corner of the box the
// wall stops at the grid point (running on would hit the next cell's module).
function innerWallSegs() {
  const R = (x, y) => region.has(ck(x, y)), I = (k) => inner.has(k), out = [];
  for (const key of inner) { const [gx, gy, s] = key.split(','), x = +gx, y = +gy;
    const ends = s === 'E'
      ? [{ x:(x+1)*GRID, y:y*GRID,     dir:[0,-1], toWall:!R(x,y-1) && !R(x+1,y-1), joint:I(`${x},${y-1},E`) || I(`${x},${y-1},N`) || I(`${x+1},${y-1},N`) },
         { x:(x+1)*GRID, y:(y+1)*GRID, dir:[0,1],  toWall:!R(x,y+1) && !R(x+1,y+1), joint:I(`${x},${y+1},E`) || I(`${x},${y},N`)   || I(`${x+1},${y},N`) }]
      : [{ x:x*GRID,     y:(y+1)*GRID, dir:[-1,0], toWall:!R(x-1,y) && !R(x-1,y+1), joint:I(`${x-1},${y},N`) || I(`${x-1},${y},E`) || I(`${x-1},${y+1},E`) },
         { x:(x+1)*GRID, y:(y+1)*GRID, dir:[1,0],  toWall:!R(x+1,y) && !R(x+1,y+1), joint:I(`${x+1},${y},N`) || I(`${x},${y},E`)   || I(`${x},${y+1},E`) }];
    out.push({ key, gx:x, gy:y, side:s, alongY: s === 'E', ends }); }
  return out;
}
// everything that rises from the bottom plate: posts, socket columns, cable hooks ({ x, y, r, what })
function backColumns() {
  const out = [];
  for (const p of placed) { const m = modOf(p);
    for (const [hx,hy,dia] of m.holes) { const w = loc(p,hx,hy); out.push({ x:w.x, y:w.y, r:holeFit(dia).postR, what:`${m.name} column` }); }
    for (const [ , cx, cy, kind, , support] of m.conn || []) { if (kind === 'usb' || m.connTop || support === false) continue;
      const w = loc(p,cx,cy); out.push({ x:w.x, y:w.y, r:BOX.socketR, what:`${m.name} socket column` }); } }
  for (const h of hooks) out.push({ ...hookCentre(h), r:MUSH.baseR, what:'cable hook' });
  return out;
}
// why a wall-mount screw hole can't go here ('' = it can). It may sit under a module (the head is flush),
// but not under anything that stands on the bottom plate, and it must stay clear of the box edge.
function mountProblem(mt) {
  const r = MOUNT.head/2;
  for (let i = 0; i < 16; i++) { const a = i*TAU/16, x = mt.x + (r + 0.4)*Math.cos(a), y = mt.y + (r + 0.4)*Math.sin(a);
    if (!region.has(ck(Math.floor(x/GRID), Math.floor(y/GRID)))) return 'too close to the box edge'; }
  for (const c of backColumns()) if (Math.hypot(c.x - mt.x, c.y - mt.y) < r + c.r + 0.6) return `it would sit under the ${c.what}`;
  const IN = { E:[-1,0], W:[1,0], N:[0,-1], S:[0,1] };
  for (const key of latches) { const [ , , s] = key.split(','), wm = featMid(key), [ix,iy] = IN[s];
    const mx = wm.x - ix*WALL_GAP, my = wm.y - iy*WALL_GAP, dn = (mt.x - mx)*ix + (mt.y - my)*iy, dt = Math.abs((mt.x - mx)*iy - (mt.y - my)*ix);
    if (Math.hypot(Math.max(0, dt - 3), Math.max(0, dn - 3.95, 0.35 - dn)) < r + 0.6) return 'it would sit under a latch arm'; }
  for (const o of mounts) if (o !== mt && Math.hypot(o.x - mt.x, o.y - mt.y) < 2*r + 1) return 'too close to another screw hole';
  return '';
}
// can logo `lo` stand where it is? Every cell of its field: in the box, no module, no label, no other logo.
function logoFits(lo) {
  const mc = moduleCells(), lc = allLabelCells(), others = new Set();
  for (const o of logos) if (o !== lo) for (const [x,y] of logoCells(o)) others.add(ck(x,y));
  return logoCells(lo).every(([x,y]) => { const k = ck(x,y); return region.has(k) && !mc.has(k) && !lc.has(k) && !others.has(k); });
}
// drop any power slot / latch whose wall is no longer a boundary of the box (e.g. after a tile is
// removed or a module moves) — otherwise it lingers invisibly and reappears in the 3D box.
function pruneWalls() {
  const valid = new Set(boundaryWalls().map(([gx,gy,s]) => `${gx},${gy},${s}`));
  const interior = new Set(innerEdges().map(([gx,gy,s]) => `${gx},${gy},${s}`));
  for (const k of [...inner])    if (!interior.has(k)) inner.delete(k);   // a board in the way is flagged, not dropped
  const outer = (k) => featSegs(k).every(sk => valid.has(sk));            // every segment still a straight outer wall
  const through = (k) => outer(k) || featSegs(k).every(sk => inner.has(sk));   // features an inner wall can carry too
  for (const k of [...holes])    if (!through(k)) holes.delete(k);
  for (const k of [...latches])  if (!outer(k)) latches.delete(k);
  for (const k of [...dtMale])   if (!outer(k)) dtMale.delete(k);
  for (const k of [...dtFemale]) if (!outer(k)) dtFemale.delete(k);
  for (const k of [...openings]) if (!through(k)) openings.delete(k);
  for (const k of [...vents])    if (!through(k)) vents.delete(k);
  for (const k of [...feet])     if (!outer(k)) feet.delete(k);
  for (const k of [...ears])     if (!outer(k)) ears.delete(k);
  // drop cable hooks / logos whose cells are no longer empty in-box cells (module moved onto them, cells removed)
  const mc = moduleCells(), lc = allLabelCells();
  const free = (gx, gy) => region.has(ck(gx,gy)) && !mc.has(ck(gx,gy)) && !lc.has(ck(gx,gy));
  hooks = hooks.filter(o => hookCells(o).every(([x,y]) => free(x, y)));
  logos = logos.filter(o => logoCells(o).every(([x,y]) => free(x, y)));
  if (selLogo && !logos.includes(selLogo)) selLogo = null;
}
function wallXY(gx,gy,s) {          // SVG endpoints of a wall segment (Y flipped)
  const x0=gx*GRID, x1=(gx+1)*GRID, ya=VBH-(gy+1)*GRID, yb=VBH-gy*GRID;
  return s==='N' ? [x0,ya,x1,ya] : s==='S' ? [x0,yb,x1,yb] : s==='E' ? [x1,ya,x1,yb] : [x0,ya,x0,yb];
}

// ---- SVG ----
const svg = document.getElementById('grid');
const VBW = 360, VBH = 240;        // design area in mm (36×24 cells)
svg.setAttribute('viewBox', `0 0 ${VBW} ${VBH}`);
svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
const SVGNS = 'http://www.w3.org/2000/svg';
function el(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e); return e;
}
// SVG dovetail outline at a wall midpoint (mx,my): narrow neck (nw) at the wall widening to tip (tw) over
// depth dp, along the wall's outward normal oS / tangent tS. inward=true points into the box (female).
function svgDovetail(mx, my, oS, tS, nw, tw, dp, inward) {
  const s = inward ? -1 : 1, tx = mx + oS[0]*dp*s, ty = my + oS[1]*dp*s;
  const P = (px,py,w) => `${(px+tS[0]*w).toFixed(2)},${(py+tS[1]*w).toFixed(2)}`;
  return `${P(mx,my,-nw/2)} ${P(tx,ty,-tw/2)} ${P(tx,ty,tw/2)} ${P(mx,my,nw/2)}`;
}

const VENT_COL = '#a3e635', FOOT_COL = '#d6d3d1', EAR_COL = '#fde047', INNER_COL = '#e2e8f0', MOUNT_COL = '#f59e0b';
// 2D marks of the optional wall extras at a wall midpoint (SVG coords; oS = outward normal, tS = tangent)
function drawExtras(g, mx, my, oS, tS, vent, foot, ear, innerWall) {
  const P = (u, n) => [mx + tS[0]*u + oS[0]*n, my + tS[1]*u + oS[1]*n];
  if (vent) for (let i = 0; i < VENT.n; i++) { const u = (i - (VENT.n-1)/2)*VENT.pitch, h = innerWall ? 1.6 : 2.2;
    const [ax, ay] = P(u, -h), [bx, by] = P(u, innerWall ? h : 0.6);
    el('line', { x1:ax, y1:ay, x2:bx, y2:by, stroke:VENT_COL, 'stroke-width':0.9, 'stroke-linecap':'round', 'pointer-events':'none' }, g); }
  if (foot) { const a = P(-FOOT.w/2, 0.4), b = P(FOOT.w/2, 0.4 + FOOT.depth);
    el('rect', { x:Math.min(a[0],b[0]), y:Math.min(a[1],b[1]), width:Math.abs(b[0]-a[0]), height:Math.abs(b[1]-a[1]), rx:0.6,
      fill:FOOT_COL, 'fill-opacity':0.8, 'pointer-events':'none' }, g); }
  if (ear) { const R = EAR.w/2, a = P(-R, 0.4), b = P(R, EAR.len - R), [cx, cy] = P(0, EAR.len - R);
    el('rect', { x:Math.min(a[0],b[0]), y:Math.min(a[1],b[1]), width:Math.abs(b[0]-a[0]), height:Math.abs(b[1]-a[1]), fill:EAR_COL, 'fill-opacity':0.35, 'pointer-events':'none' }, g);
    el('circle', { cx, cy, r:R, fill:EAR_COL, 'fill-opacity':0.35, 'pointer-events':'none' }, g);
    el('circle', { cx, cy, r:EAR.hole/2, fill:'none', stroke:EAR_COL, 'stroke-width':0.6, 'pointer-events':'none' }, g); }
}
let pendingWarn = '';   // a refusal message (e.g. "no room here"); render() shows it instead of the normal status once
const warn = (t) => { pendingWarn = t; };

function render() {
  svg.innerHTML = '';
  pruneWalls();          // keep power slots / latches only on walls that still exist
  ensureDefaultLogo();   // default-on branding: drop a logo in a free tile unless the user removed it
  // grid lines
  const g = el('g', { stroke:'var(--grid)' }, svg);   // 5 mm lines thin, every cm a little stronger
  for (let x=0; x<=VBW; x+=GRID) el('line', {x1:x,y1:0,x2:x,y2:VBH, 'stroke-width': x % 10 ? 0.12 : 0.3}, g);
  for (let y=0; y<=VBH; y+=GRID) el('line', {x1:0,y1:y,x2:VBW,y2:y, 'stroke-width': y % 10 ? 0.12 : 0.3}, g);
  // box region fill
  const rg = el('g', {}, svg);
  for (const c of region) { const [gx,gy]=c.split(',').map(Number);
    el('rect', {x:gx*GRID, y:VBH-(gy+1)*GRID, width:GRID, height:GRID,
      fill:'var(--accent)', 'fill-opacity':0.07, 'pointer-events':'none'}, rg); }
  // modules + markers
  for (const p of placed) {
    const fp = footprint(p), m = modOf(p);
    const sx = p.x, sy = VBH - (p.y + fp.h);
    const grp = el('g', { 'data-id':p.id, style:'cursor:grab' }, svg);
    const sel = p.id === selId;
    el('rect', { x:sx, y:sy, width:fp.w, height:fp.h, rx:1.5, fill:'var(--mod)',
      stroke: sel ? 'var(--sel)' : 'var(--modEdge)', 'stroke-width': sel ? 1.4 : 0.6 }, grp);
    if (m.round) { const c = loc(p, m.round.x, m.round.y);   // round board: show its real outline in the tile
      el('circle', { cx:c.x, cy:VBH-c.y, r:m.round.d/2, fill:'none', stroke:'#5c3d08', 'stroke-width':0.5,
        'stroke-dasharray':'2 1.2', 'pointer-events':'none' }, grp); }
    if (m.board && (m.group || m.sink)) { const a = loc(p, m.board.x, m.board.y), b = loc(p, m.board.x + m.board.w, m.board.y + m.board.h);   // board smaller than its tile
      el('rect', { x:Math.min(a.x,b.x), y:VBH-Math.max(a.y,b.y), width:Math.abs(b.x-a.x), height:Math.abs(b.y-a.y), rx:1.5, fill:'none',
        stroke:'#5c3d08', 'stroke-width':0.4, 'pointer-events':'none' }, grp); }
    for (const k of m.keepouts || []) {   // dotted outline of a part that sits on the board (the PicoHub's Pico)
      const a = loc(p, k.x, k.y), b = loc(p, k.x + k.w, k.y + k.h);
      const kx = Math.min(a.x, b.x), ky = Math.max(a.y, b.y), kw = Math.abs(b.x - a.x), kh = Math.abs(b.y - a.y);
      el('rect', { x:kx, y:VBH-ky, width:kw, height:kh, rx:0.8, fill:'none', stroke:'#5c3d08', 'stroke-width':0.5,
        'stroke-dasharray':'2 1.2', 'pointer-events':'none' }, grp);
      if (k.text) el('text', { x:kx+kw/2, y:VBH-ky+kh-1.5, 'font-size':2.6, fill:'#5c3d08', 'text-anchor':'middle',
        'pointer-events':'none' }, grp).textContent = k.text; }
    if (m.top.type === 'well') { const c = loc(p, m.top.x, m.top.y), o = WELL.open/2, e = WELL.envelope/2;   // sunk: opening + keycap envelope
      el('rect', { x:c.x-o, y:VBH-c.y-o, width:2*o, height:2*o, rx:0.6, fill:'none', stroke:'#5c3d08', 'stroke-width':0.5, 'pointer-events':'none' }, grp);
      el('rect', { x:c.x-e, y:VBH-c.y-e, width:2*e, height:2*e, rx:2.2, fill:'#ffffff', 'fill-opacity':0.25, stroke:'#5c3d08',
        'stroke-width':0.3, 'stroke-dasharray':'1 0.8', 'pointer-events':'none' }, grp); }
    el('text',{ x:sx+fp.w/2, y:sy+fp.h/2, 'font-size':4.2, fill:'#1a1205',
      'text-anchor':'middle', 'dominant-baseline':'central', 'pointer-events':'none' }, grp).textContent = m.short || m.name;
    for (const [hx,hy,hd] of m.holes) { const w = loc(p,hx,hy);
      el('circle', { cx:w.x, cy:VBH-w.y, r:(hd ?? 2.5)/2, fill:'none', stroke:'#5c3d08', 'stroke-width':0.45, 'pointer-events':'none' }, grp); }
    // connector: an ARROW at the socket, pointing the way the plug is inserted / the cable exits. That
    // direction is an explicit compass letter in the connector data (conn[0]) — it varies per board, so
    // it is stored, not derived. The arrow rotates with the module and is length-clamped to stay inside.
    for (const [dir, cx, cy, kind, tag] of m.conn || []) {
      const w = loc(p,cx,cy), sx = w.x, sy = VBH - w.y;
      const D = { N:[0,1], S:[0,-1], E:[1,0], W:[-1,0] }[dir] || [0,-1];    // module-local arrow direction
      const ldx = D[0], ldy = D[1];
      const dist = ldy>0 ? m.h-cy : ldy<0 ? cy : ldx>0 ? m.w-cx : cx;       // room to that edge (clamp length)
      let dx, dy; switch (p.rot) {                                          // rotate with the module
        case 90:  dx=-ldy; dy= ldx; break; case 180: dx=-ldx; dy=-ldy; break;
        case 270: dx= ldy; dy=-ldx; break; default: dx= ldx; dy= ldy; }
      const ux = dx, uy = -dy, px = -uy, py = ux;                           // SVG dir (flip Y) + perpendicular
      const col = kind==='usb' ? '#2b7fd0' : '#3d2a08';
      const len = Math.max(2.4, Math.min(6, dist - 1.3));                   // keep the head inside the square
      const hx = sx + ux*len, hy = sy + uy*len;
      el('line', { x1:sx, y1:sy, x2:hx-ux*2.2, y2:hy-uy*2.2, stroke:col, 'stroke-width':1.2, 'stroke-linecap':'round', 'pointer-events':'none' }, grp);
      el('polygon', { points:`${hx},${hy} ${hx-ux*2.6+px*1.6},${hy-uy*2.6+py*1.6} ${hx-ux*2.6-px*1.6},${hy-uy*2.6-py*1.6}`,
        fill:col, 'pointer-events':'none' }, grp);
      // optional port name (PicoHub: POWER / HOST look identical), set just behind the arrow tail, 2D only
      if (tag) el('text', { x:sx - ux*2.2, y:sy - uy*2.2, 'font-size':2.8, 'font-weight':'bold', fill:col,
        'text-anchor':'middle', 'dominant-baseline':'central', 'pointer-events':'none' }, grp).textContent = tag;
    }
  }
  // labels: reserved strip + the text that will be engraved on the top cover
  for (const l of labels) {
    const s = labelStripWorld(l); if (!s) continue;
    const lg = el('g', { 'pointer-events':'none' }, svg);
    el('rect', { x:s.x0, y:VBH-s.y1, width:s.x1-s.x0, height:s.y1-s.y0, rx:1, fill:'#59d3a4',
      'fill-opacity':0.10, stroke:'#59d3a4', 'stroke-opacity':0.55, 'stroke-width':0.4, 'stroke-dasharray':'2 1.5' }, lg);
    const cx=(s.x0+s.x1)/2, cy=VBH-(s.y0+s.y1)/2;
    const fs = Math.min(l.size, (s.horizontal?s.y1-s.y0:s.x1-s.x0) - 2.5);
    const t = el('text', { x:cx, y:cy, 'font-size':fs, fill:'#d8f5e9', 'text-anchor':'middle',
      'dominant-baseline':'central', 'font-family':'Inter, system-ui, sans-serif' }, lg);
    if (!s.horizontal) t.setAttribute('transform', `rotate(-90 ${cx} ${cy})`);
    t.textContent = l.text;
  }
  // box walls (clickable). Every 5 mm wall segment is a click target; a feature covers SPAN segments (10 mm) and is
  // drawn once, centred on the grid point between them: power slot (blue), latch (orange), male/female dovetail (sky),
  // cable opening (coral), vents, foot, ear.
  const DT_COL = '#38bdf8', OPEN_COL = '#fb7185';
  const COL = { hole:'#2b7fd0', latch:'#e8912f', maleDT:DT_COL, femaleDT:DT_COL, opening:OPEN_COL, vent:VENT_COL, foot:FOOT_COL, ear:EAR_COL };
  const wg = el('g', {}, svg), owners = segOwners();
  for (const [gx,gy,s] of boundaryWalls()) {
    const [x1,y1,x2,y2] = wallXY(gx,gy,s), key = `${gx},${gy},${s}`, own = owners.get(key);
    el('line', { x1,y1,x2,y2, stroke:'transparent', 'stroke-width':3.5, 'data-wall':key, style:'cursor:pointer' }, wg);
    el('line', { x1,y1,x2,y2, stroke: own ? COL[own.mode] : 'var(--accent)', 'stroke-width': own ? 1.9 : 0.9, 'pointer-events':'none' }, wg);
  }
  const outerMark = (key, fn) => { if (inner.has(key)) return; const [ , , s] = key.split(','), c = featMid(key);
    const oS = { N:[0,-1], S:[0,1], E:[1,0], W:[-1,0] }[s]; fn(c.x, VBH - c.y, oS, [-oS[1], oS[0]]); };
  for (const k of vents) outerMark(k, (mx,my,oS,tS) => drawExtras(wg, mx, my, oS, tS, true, false, false));
  for (const k of feet)  outerMark(k, (mx,my,oS,tS) => drawExtras(wg, mx, my, oS, tS, false, true, false));
  for (const k of ears)  outerMark(k, (mx,my,oS,tS) => drawExtras(wg, mx, my, oS, tS, false, false, true));
  for (const k of holes) outerMark(k, (mx,my) =>
    el('rect', { x:mx-USBC_W/2, y:my-2, width:USBC_W, height:4, rx:1.2, fill:'#2b7fd0', 'fill-opacity':0.3, stroke:'#2b7fd0', 'stroke-width':0.5, 'pointer-events':'none' }, wg));
  for (const k of latches) outerMark(k, (mx,my) =>
    el('rect', { x:mx-2, y:my-2, width:4, height:4, rx:0.8, fill:'#e8912f', 'fill-opacity':0.35, stroke:'#e8912f', 'stroke-width':0.5, 'pointer-events':'none' }, wg));
  for (const k of dtMale) outerMark(k, (mx,my,oS,tS) =>
    el('polygon', { points: svgDovetail(mx,my,oS,tS,DT.neck,DT.tip,DT.depth,false), fill:DT_COL, 'fill-opacity':0.85, 'pointer-events':'none' }, wg));
  for (const k of dtFemale) outerMark(k, (mx,my,oS,tS) => {
    for (const sk of featSegs(k)) { const [gx,gy] = sk.split(',').map(Number);
      el('rect', { x:gx*GRID, y:VBH-(gy+1)*GRID, width:GRID, height:GRID, fill:DT_COL, 'fill-opacity':0.12, 'pointer-events':'none' }, wg); }
    el('polygon', { points: svgDovetail(mx,my,oS,tS,DT.neck,DT.tip,DT.depth,true), fill:'none', stroke:DT_COL, 'stroke-width':0.7, 'pointer-events':'none' }, wg); });
  for (const k of openings) outerMark(k, (mx,my,oS) =>
    el('rect', { x:mx-(oS[0]?2:4), y:my-(oS[1]?2:4), width:oS[0]?4:8, height:oS[1]?4:8, rx:1, fill:OPEN_COL, 'fill-opacity':0.25, stroke:OPEN_COL, 'stroke-width':0.6, 'pointer-events':'none' }, wg));
  // inner walls: interior grid lines. Shown (and clickable) in inner-wall mode, or once they carry a wall.
  for (const [gx,gy,s] of innerEdges()) {
    const key = `${gx},${gy},${s}`, has = inner.has(key);
    if (!has && wallMode !== 'inner') continue;
    const [x1,y1,x2,y2] = wallXY(gx,gy,s), bad = has && innerBlocked(gx,gy,s);
    el('line', { x1,y1,x2,y2, stroke:'transparent', 'stroke-width':3.0, 'data-wall':key, 'data-inner':'1', style:'cursor:pointer' }, wg);
    if (!has) { el('line', { x1,y1,x2,y2, stroke:'var(--accent)', 'stroke-opacity':0.45, 'stroke-width':0.5, 'stroke-dasharray':'1.5 1.2', 'pointer-events':'none' }, wg); continue; }
    el('line', { x1,y1,x2,y2, stroke: bad ? '#ff2a2a' : INNER_COL, 'stroke-width':1.6, 'pointer-events':'none' }, wg);
  }
  for (const k of [...holes, ...openings, ...vents]) { if (!inner.has(k)) continue;   // features on inner walls (2 segments)
    const [ , , s] = k.split(','), c = featMid(k), mx = c.x, my = VBH - c.y, oS = s === 'E' ? [1,0] : [0,-1], tS = [-oS[1], oS[0]];
    if (holes.has(k)) el('rect', { x:mx-(oS[0]?1.5:2.5), y:my-(oS[1]?1.5:2.5), width:oS[0]?3:5, height:oS[1]?3:5, rx:1, fill:'#2b7fd0', 'fill-opacity':0.5, 'pointer-events':'none' }, wg);
    if (openings.has(k)) el('rect', { x:mx-(oS[0]?1.5:4), y:my-(oS[1]?1.5:4), width:oS[0]?3:8, height:oS[1]?3:8, rx:1, fill:OPEN_COL, 'fill-opacity':0.45, 'pointer-events':'none' }, wg);
    if (vents.has(k)) drawExtras(wg, mx, my, oS, tS, true, false, false, true);
  }
  // wall-mount screw holes in the bottom plate (red = under a column / too close to the edge)
  for (const mt of mounts) {
    const cx = mt.x, cy = VBH - mt.y, bad = !!mountProblem(mt), col = bad ? '#ff2a2a' : MOUNT_COL, r = MOUNT.head/2;
    const mg = el('g', { 'pointer-events':'none' }, svg);
    el('circle', { cx, cy, r, fill:'#0f1115', 'fill-opacity':0.55, stroke:col, 'stroke-width':0.6 }, mg);
    el('circle', { cx, cy, r:MOUNT.hole/2, fill:'none', stroke:col, 'stroke-width':0.5 }, mg);
    el('path', { d:`M${cx-1.2},${cy}H${cx+1.2}M${cx},${cy-1.2}V${cy+1.2}`, stroke:col, 'stroke-width':0.5 }, mg);
  }
  // cable retainers (on empty in-box tiles): a mushroom, drawn top-down as cap + stem (radially symmetric)
  for (const h of hooks) {
    const cx = hookCentre(h).x, cy = VBH - hookCentre(h).y, col='#c07be0';
    const hg = el('g', { 'pointer-events':'none' }, svg);
    el('circle', { cx, cy, r:MUSH.capR, fill:col, 'fill-opacity':0.30, stroke:col, 'stroke-width':0.6 }, hg);   // cap
    el('circle', { cx, cy, r:MUSH.stemR, fill:col }, hg);                                                       // stem
  }
  // noknok logo tiles (debossed on the top cover). The whole tile is a transparent drag handle (grab it
  // like a module); the mark is drawn on top via a compound path (evenodd = holes), events passing through.
  logos.forEach((lo, i) => {
    const [w, h] = logoDims(lo), data = logoKindOf(lo).wordmark ? LOGO_H : LOGO, sel = lo === selLogo;
    const lg = el('g', { 'data-logo': i, style:'cursor:grab' }, svg);
    el('rect', { x:lo.gx*GRID, y:VBH-(lo.gy+h)*GRID, width:w*GRID, height:h*GRID, rx:sel ? 1 : 0, fill:'transparent',
      stroke: sel ? 'var(--sel)' : 'none', 'stroke-width':0.8 }, lg);
    const dpath = data.contours.map(c => 'M'+c.map(p => { const [x, y] = logoXY(lo, p); return `${x.toFixed(2)},${(VBH-y).toFixed(2)}`; }).join('L')+'Z').join(' ');
    el('path', { d:dpath, fill:'#8B00F3', 'fill-rule':'evenodd', 'fill-opacity':0.9, 'pointer-events':'none' }, lg);
  });
  renderLabelList();
  document.getElementById('addLabel').disabled = !(selId!==null && document.getElementById('labelText').value.trim());
  renderMixNote(); renderAwayNote();
  // status + generate enable
  const mods = placed.length, nh = [...holes].filter(k => !inner.has(k)).length, nl = latches.size;   // a notch in an inner wall is no power inlet
  const uncovered = [...requiredCells()].some(c => !region.has(c));
  const badMount = mounts.map(mountProblem).find(Boolean);
  const badInner = [...inner].map(k => { const [gx,gy,s] = k.split(','); return innerBlocked(+gx,+gy,s); }).find(Boolean);
  setStatus(pendingWarn ? pendingWarn
    : !mods ? 'add a module from the left'
    : uncovered ? `${mods} module${mods>1?'s':''} · ⚠ a module is outside the box — extend it (click cells) or reset`
    : !nh ? `${mods} module${mods>1?'s':''} · ⚠ click a wall to add a USB-C power slot`
    : !nl ? `${mods} module${mods>1?'s':''} · ${nh} power · ⚠ switch to Latch and click walls to add latches`
    : badMount ? `⚠ a wall-mount screw hole (red) can't stay there: ${badMount} — click it in 🔩 mode to remove it`
    : badInner ? `⚠ an inner wall (red) can't stay there: ${badInner} — click it in inner-wall mode to remove it`
    : `${mods} module${mods>1?'s':''} · ${nh} power · ${nl} latch${nl>1?'es':''} · box ${boxSizeText()}`);
  pendingWarn = '';
  document.getElementById('generate').disabled = !(mods && nh && nl && !uncovered && !badMount && !badInner);
  document.getElementById('rotate').disabled = selId===null && !selLogo;
  { const p = placed.find(q => q.id === selId), on = !!p && canSink(MODULES[p.key]);   // sink slider: LED Button selected
    document.getElementById('sinkBox').style.display = on ? 'block' : 'none';
    if (on) { const v = +p.sink || 0; document.getElementById('sink').value = v; document.getElementById('sinkVal').textContent = v ? `${v} mm` : '0 mm (normal)'; } }
  document.getElementById('remove').disabled = selId===null && !selLogo;
}

function boxSizeText() {   // outer size of the box's bounding rectangle (5 mm cells + gap + wall on each side)
  const c = [...region].map(k => k.split(',').map(Number)); if (!c.length) return '';
  const e = 2*(WALL_GAP + BOX.wallT), w = (Math.max(...c.map(q => q[0])) - Math.min(...c.map(q => q[0])) + 1)*GRID + e,
        d = (Math.max(...c.map(q => q[1])) - Math.min(...c.map(q => q[1])) + 1)*GRID + e;
  return `${w} x ${d} mm`;
}
// screen point -> SVG mm coordinates (bottom-left origin)
function toMM(evt) {
  const pt = svg.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  return { x:p.x, y: VBH - p.y };
}
const snap = (v) => Math.round(v / GRID) * GRID;

function addModule(key) {
  const m = MODULES[key], wc = m.w/GRID, hc = m.h/GRID, NX = VBW/GRID, NY = VBH/GRID;
  const blocked = occupiedBy(null);                 // every existing module + label
  let gx0 = 20/GRID, gy0 = Math.floor((NY - hc) * 0.55);  // default landing spot (upper-middle)
  if (!fits(gx0, gy0, wc, hc, blocked)) {           // occupied -> scan for the first free spot
    let found = false;
    for (let gy = NY-hc; gy >= 0 && !found; gy--) for (let gx = 0; gx <= NX-wc; gx++)
      if (fits(gx, gy, wc, hc, blocked)) { gx0=gx; gy0=gy; found=true; break; }
  }
  placed.push({ id: nextId, key, x: gx0*GRID, y: gy0*GRID, rot: 0 });
  selId = nextId; nextId++; update();
}

// Click on a wall segment `seg` at fraction t (0..1 along +x / +y) in wall mode `mode`. A feature covers SPAN
// segments of one straight wall: the clicked one and the neighbour on the side of the click (else the other side).
// Clicking a feature of the same mode removes it; a feature of another mode on those segments is replaced.
// Inner walls (grid lines inside the box) take vents, a cable notch or a cable opening; inner-wall mode adds / removes
// the 5 mm inner wall segment itself. wallPlan() only says what the click would do (the hover preview shows it):
// { add:key, drop:[{ mode, key }] } (drop = the features it replaces), { del:key }, { why } = refused, {} = nothing.
// placeWallFeature() does it and returns '' or the plain refusal message.
const FEAT_NAME = { hole:'a USB-C slot', latch:'a latch', maleDT:'a dovetail', femaleDT:'a dovetail socket', opening:'a cable opening',
  vent:'a vent', foot:'a foot', ear:'a screw ear' };
function wallPlan(seg, t = 0.5, mode = wallMode) {
  const isInner = innerEdges().some(([gx,gy,s]) => `${gx},${gy},${s}` === seg);
  if (mode === 'inner') {
    if (!isInner) return { why:'⚠ inner walls go on the grid lines INSIDE the box (the dashed lines)' };
    if (inner.has(seg)) return { del:seg };                              // features that lose a segment are pruned
    const [gx,gy,s] = seg.split(','), why = innerBlocked(+gx,+gy,s);
    return why ? { why:`⚠ no inner wall here: ${why}` } : { add:seg, drop:[] };
  }
  if (!featureSets()[mode]) return {};
  if (isInner && !inner.has(seg)) return {};
  if (isInner && !['hole','opening','vent'].includes(mode))
    return { why:'⚠ an inner wall takes vents, a cable notch (power slot) or a cable opening — latches, dovetails, feet and ears go on the outside walls' };
  const owners = segOwners(), own = owners.get(seg);
  if (own && own.mode === mode) return { del:own.key };  // click on it again = remove
  const ok = isInner ? (k) => featSegs(k).every(sk => inner.has(sk))
                     : (() => { const v = new Set(boundaryWalls().map(([gx,gy,s]) => `${gx},${gy},${s}`)); return (k) => featSegs(k).every(sk => v.has(sk)); })();
  const [gx, gy, s] = seg.split(','), [ax, ay] = ALONG[s], prev = `${+gx - ax},${+gy - ay},${s}`;
  for (const k of t < 0.5 ? [prev, seg] : [seg, prev]) {
    if (!ok(k)) continue;
    if (mode === 'femaleDT') { const mc = moduleCells(), lc = allLabelCells();
      if (featSegs(k).some(sk => { const [x,y] = sk.split(','); return mc.has(ck(+x,+y)) || lc.has(ck(+x,+y)); }))
        return { why:'⚠ a female dovetail fills the two cells behind it — free them first (move the module, or add empty cells with Reshape box)' }; }
    return { add:k, drop:featSegs(k).map(sk => owners.get(sk)).filter(Boolean) };   // one feature per segment
  }
  return { why:`⚠ ${FEAT_NAME[mode]} needs ${SPAN*GRID} mm of straight wall (${SPAN} segments of ${GRID} mm) — this wall is too short here` };
}
function placeWallFeature(seg, t = 0.5, mode = wallMode) {
  const plan = wallPlan(seg, t, mode), sets = { ...featureSets(), inner };
  if (plan.del) sets[mode].delete(plan.del);
  if (plan.add) { for (const o of plan.drop) sets[o.mode].delete(o.key); sets[mode].add(plan.add); }
  return plan.why || '';
}
// The wall segment under the pointer and where along it (t 0..1), or null
function wallHit(target, mm) {
  const wl = target.closest('[data-wall]'); if (!wl) return null;
  const seg = wl.dataset.wall, [gx,gy,s] = seg.split(',');
  return { seg, t: (s === 'N' || s === 'S') ? mm.x/GRID - gx : mm.y/GRID - gy };
}
// What a click at mm would do in cell mode `mode`, next to walls, modules and logos. Like wallPlan(): { add } or { del }
// (the cell, hook, logo or screw hole), or neither = refused (why = the message, if any). cells / disc = where it is.
function cellPlan(mm, mode = cellMode) {
  if (mode === 'mount') {                           // wall-mount screw hole: anywhere in the box, also under modules
    const hit = mounts.find(o => Math.hypot(o.x - mm.x, o.y - mm.y) < MOUNT.head/2 + 0.5); if (hit) return { del:hit, disc:hit };
    const mt = { x: Math.round(mm.x/MOUNT.snap)*MOUNT.snap, y: Math.round(mm.y/MOUNT.snap)*MOUNT.snap }, why = mountProblem(mt);
    return why ? { why:`⚠ no screw hole here: ${why}`, disc:mt } : { add:mt, disc:mt };
  }
  const gx = Math.floor(mm.x/GRID), gy = Math.floor(mm.y/GRID);
  if (gx<0 || gy<0 || gx>=VBW/GRID || gy>=VBH/GRID) return {};
  if (mode === 'hook') {                                        // mushroom cable retainer (2 x 2 cells)
    const h = hooks.find(q => hookCells(q).some(([x,y]) => x===gx && y===gy));
    if (h) return { del:h, cells:hookCells(h) };                // click again to remove (it's symmetric, no rotation)
    const nh = { gx: Math.round(mm.x/GRID) - 1, gy: Math.round(mm.y/GRID) - 1 }, cells = hookCells(nh);   // centred on the grid point nearest the click
    const mc = moduleCells(), lc = allLabelCells(), hc = allHookCells();
    if (cells.every(([x,y]) => { const k = ck(x,y); return region.has(k) && !mc.has(k) && !lc.has(k) && !hc.has(k); })) return { add:nh, cells };
    return { why:'⚠ a cable hook needs 10 x 10 mm (2 x 2 cells) of empty box around the click', cells };
  }
  if (mode === 'logo') {                                        // a noknok logo of the chosen size (top cover)
    const lo = { gx, gy, kind:logoKind, rot:0 }, cells = logoCells(lo);   // the clicked tile = the field's bottom-left cell
    return logoFits(lo) ? { add:lo, cells }                     // only on empty in-box tiles (solid top plate)
      : { why:'⚠ no room for that logo here — it needs empty in-box tiles up and to the right of the click', cells };
  }
  const k = ck(gx,gy), cells = [[gx,gy]];
  if (requiredCells().has(k)) return { cells };                 // never carve a module or label cell
  return region.has(k) ? { del:k, cells } : { add:k, cells };
}
// Drag-painting in box mode: the cells the pointer crossed between two points (1 mm steps, a fast move skips none) ...
function cellsBetween(a, b) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)) || 1, out = new Set();
  for (let i = 0; i <= n; i++) out.add(ck(Math.floor((a.x + (b.x - a.x)*i/n)/GRID), Math.floor((a.y + (b.y - a.y)*i/n)/GRID)));
  return out;
}
// ... are all added to the box or all removed. Module, label and logo cells are never removed. Returns true if a cell changed.
function paintCells(cells, add) {
  const keep = requiredCells(), before = region.size;
  for (const lo of logos) for (const [x,y] of logoCells(lo)) keep.add(ck(x,y));
  for (const k of cells) { const [gx,gy] = k.split(',').map(Number);
    if (gx<0 || gy<0 || gx>=VBW/GRID || gy>=VBH/GRID) continue;
    if (add) region.add(k); else if (!keep.has(k)) region.delete(k); }
  return region.size !== before;
}
// ---- hover preview: what a click here would change. Green = add, red = remove, grey dashed = not possible here.
// One <g> on top of the drawing, so a mouse move needs no render(); render() wipes it with everything else.
let hint = null;
function clearHint() { if (hint) hint.remove(); hint = null; }
function showHover(target, mm) {
  clearHint();
  const hit = wallHit(target, mm);
  if (!hit && cellMode !== 'mount' && target.closest('g[data-id], [data-logo]')) return;   // a click selects it
  const p = hit ? wallPlan(hit.seg, hit.t) : cellPlan(mm), key = p.add || p.del;
  const ADD = 'var(--accent)', DEL = '#ff5c5c', NO = 'var(--muted)', col = p.add ? ADD : p.del ? DEL : NO, dash = key ? 'none' : '1.2 0.8';
  hint = el('g', { 'pointer-events':'none' }, svg);
  const wall = (segs, c) => { for (const sk of segs) { const [gx,gy,s] = sk.split(','), [x1,y1,x2,y2] = wallXY(+gx,+gy,s);
    el('line', { x1,y1,x2,y2, stroke:c, 'stroke-width':3, 'stroke-opacity':0.85, 'stroke-dasharray':dash }, hint); } };
  const look = { fill:col, 'fill-opacity': key ? 0.3 : 0, stroke:col, 'stroke-width':0.6, 'stroke-dasharray':dash };
  if (hit) {
    const segs = !key || wallMode === 'inner' ? [hit.seg] : featSegs(key), lost = (p.drop || []).flatMap(o => featSegs(o.key));
    wall(lost.filter((sk, i) => !segs.includes(sk) && lost.indexOf(sk) === i), DEL);   // a feature it replaces goes too
    wall(segs, col);
  } else if (p.disc) el('circle', { cx:p.disc.x, cy:VBH-p.disc.y, r:MOUNT.head/2, ...look }, hint);
  else if (p.cells) { const xs = p.cells.map(c => c[0]), ys = p.cells.map(c => c[1]), x0 = Math.min(...xs), y1 = Math.max(...ys) + 1;
    el('rect', { x:x0*GRID, y:VBH-y1*GRID, width:(Math.max(...xs)+1-x0)*GRID, height:(y1-Math.min(...ys))*GRID, ...look }, hint); }
}
// red outline where a dragged module has no room (the module itself stays at its last free place)
function showBlocked(x, y, fp) {
  clearHint(); hint = el('g', { 'pointer-events':'none' }, svg);
  el('rect', { x, y:VBH-(y+fp.h), width:fp.w, height:fp.h, rx:1.5, fill:'#ff2a2a', 'fill-opacity':0.12, stroke:'#ff2a2a', 'stroke-width':1, 'stroke-dasharray':'3 1.5' }, hint);
}
// ---- pointer: wall click -> hole; module click -> select+drag; empty click -> toggle box cell, drag on = paint ----
let drag = null;                   // pid = the pointer that drags (a second finger must not join in)
function endDrag(e) { drag = null; clearHint(); try { svg.releasePointerCapture(e.pointerId); } catch(_){} }
svg.addEventListener('pointerdown', (e) => {
  const wall = wallHit(e.target, toMM(e));
  if (wall) { const why = placeWallFeature(wall.seg, wall.t); if (why) warn(why); render(); return; }
  if (cellMode === 'mount') {
    const plan = cellPlan(toMM(e));
    if (plan.del) mounts = mounts.filter(o => o !== plan.del); else if (plan.add) mounts.push(plan.add); else warn(plan.why);
    selId = null; selLogo = null; render(); return;
  }
  const grp = e.target.closest('g[data-id]');
  if (grp) { const id = +grp.dataset.id; selId = id; selLogo = null; const p = placed.find(q=>q.id===id);
    const mm = toMM(e); drag = { pid: e.pointerId, id, ox: mm.x-p.x, oy: mm.y-p.y }; svg.setPointerCapture(e.pointerId); render(); return; }
  const lg = e.target.closest('[data-logo]');       // the noknok logo drags like a module (any mode); a click selects it
  if (lg) { const lo = logos[+lg.dataset.logo];
    if (lo) { const mm = toMM(e); selId = null; selLogo = lo;
      drag = { pid: e.pointerId, logo: lo, moved: false, dx: Math.floor(mm.x/GRID) - lo.gx, dy: Math.floor(mm.y/GRID) - lo.gy };
      try { svg.setPointerCapture(e.pointerId); } catch(_){} render(); }
    return; }
  const mm = toMM(e), plan = cellPlan(mm), { add, del } = plan; selId = null; selLogo = null;
  if (plan.why) warn(plan.why);
  else if (cellMode === 'hook') { if (del) hooks = hooks.filter(q => q !== del); else if (add) hooks.push(add); }
  else if (cellMode === 'logo') { if (add) { logos.push(add); selLogo = add; logoDismissed = false; } }
  else if (add || del) { autoBox = false; add ? region.add(add) : region.delete(del);
    if (e.button === 0) { drag = { pid: e.pointerId, paint: true, add: !!add, last: mm, x: e.clientX, y: e.clientY }; svg.setPointerCapture(e.pointerId); } }   // the first cell decides: add or remove
  render();
});
svg.addEventListener('pointermove', (e) => {
  if (drag && drag.pid !== e.pointerId) return;
  if (drag && !e.buttons) endDrag(e);               // the release got lost (e.g. a context menu opened)
  if (!drag) { if (e.pointerType !== 'touch') showHover(e.target, toMM(e)); return; }   // a finger has no hover
  if (drag.paint) {
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;   // a click with a shaky hand stays a click
    const mm = toMM(e), cells = cellsBetween(drag.last, mm); drag.on = true; drag.last = mm;
    if (paintCells(cells, drag.add)) render(); return;
  }
  if (drag.logo) {                                  // drag the logo to wherever its whole field is free
    const mm = toMM(e), gx = Math.floor(mm.x/GRID) - drag.dx, gy = Math.floor(mm.y/GRID) - drag.dy, lo = drag.logo;
    if (lo.gx === gx && lo.gy === gy) return;
    const ox = lo.gx, oy = lo.gy; lo.gx = gx; lo.gy = gy;
    if (!logoFits(lo)) { lo.gx = ox; lo.gy = oy; return; }
    drag.moved = true; logoDismissed = false; render();
    return;
  }
  const p = placed.find(q=>q.id===drag.id); const mm = toMM(e);
  const nx = snap(mm.x-drag.ox), ny = snap(mm.y-drag.oy), fp = footprint(p);
  // don't drop onto another module or another module's label (no overlaps)
  if (!fits(nx/GRID, ny/GRID, fp.w/GRID, fp.h/GRID, occupiedBy(p.id))) { showBlocked(nx, ny, fp); return; }
  p.x = nx; p.y = ny; update();
});
for (const ev of ['pointerup', 'pointercancel']) svg.addEventListener(ev, (e) => {
  if (drag && drag.pid === e.pointerId) endDrag(e);   // (a logo click selects it: rotate / remove it with the Selected buttons)
});
svg.addEventListener('pointerleave', clearHint);

// ================= 3D box generation =================
const BOX = { frontT:PLATE_T, backT:2.0, wallT:1.5, postR:2.0, pegR:1.15, pegLen:1.6, socketR:1.8,   // backT 2.0: thicker, more rigid bottom cover
  locWall: { t:1.4, h:2.0, clr:0.25 } };   // bottom-cover locating wall: thickness, height, gap to the top cover's wall
const SOCKET_H = 2.95;   // JST-SH socket body height above the PCB (support columns press here)
// Box-joining dovetail (vertical slide-in). A male RAIL on the outside of one box's wall slides DOWN into
// the female GROOVE on the other box. neck/tip = trapezoid widths (tip wider than neck => can't pull
// straight out), depth = radial protrusion, clr = print clearance on the groove, bossDepth = how far the
// female socket reaches into the box past the wall. All print-test-tunable.
// rib = radius of the two vertical CRUSH RIBS on the groove flanks near the wide end (print 2026-10-30:
// the plain 0.35 clearance slid apart easily). The ribs TAPER (Christopher 2026-10-30): radius ribTip at the
// entry (top, ~0 interference) growing to rib at the bottom (~0.15-0.2 mm), so the squeeze builds up gradually
// as the rail slides down and forgives printer-to-printer size error. They start ribTop below the top. bossDepth halved 6.5 -> 3.25 (the solid behind the groove was too thick).
const DT = { neck:3.5, tip:6.0, depth:3.5, clr:0.35, bossDepth:3.25, rib:0.5, ribTip:0.3, ribTop:2.0 };
// Cable openings between joined boxes stop at a FIXED height above the table (not the box's own height),
// so a tall and a low box get matching holes (print 2026-10-30: the tall box's opening gaped above the
// low one). 11 mm stays below the inner roof of the lowest box (~14.6 mm, a buzzer).
const OPEN_TOP_Z = 11.0;

// Matrix of round holes in the front plate. Defaults = the buzzer's validated acoustic grille
// (5×5 of ø1.7 at 2.5 mm => ~0.8 mm webs); a profile can override nx/ny/pitch/hole for a bigger
// VENT (the PicoHub uses 17×7 of ø3 at 4.5 mm over the whole board). rot90 swaps the matrix with the
// module so a non-square grille still lands over the payload after a rotate.
function grilleCut(f, cx, cy, z, hh, rot90) {
  let nx = f.nx ?? 5, ny = f.ny ?? 5;
  if (rot90) [nx, ny] = [ny, nx];
  const pitch = f.pitch ?? 2.5, r = (f.hole ?? 1.7) / 2, parts = [];
  for (let ix=0; ix<nx; ix++) for (let iy=0; iy<ny; iy++)
    parts.push(cylinder({ radius:r, height:hh, segments:16,
      center:[cx + (ix-(nx-1)/2)*pitch, cy + (iy-(ny-1)/2)*pitch, z] }));
  return union(...parts);
}
function topCut(p, H) {                                  // front-plate opening (rotates with the module)
  const m = modOf(p), f = m.top; if (f.type === 'none') return null;   // closed lid
  const w = loc(p, f.x, f.y);
  const z = H - BOX.frontT/2, hh = BOX.frontT + 1.2;
  if (f.type === 'grille')     return grilleCut(f, w.x, w.y, z, hh, p.rot % 180 !== 0);
  if (f.type === 'dome_mount') return domePlateCut(DOMES[f.dome], w.x, w.y, H);   // bore + 45° countersink; domeSocket() adds the lugs
  if (f.type === 'round_hole') return cylinder({ radius:f.dia/2, height:hh, segments:48, center:[w.x, w.y, z] });
  const sw = (p.rot%180===0)? f.w : f.h, sh = (p.rot%180===0)? f.h : f.w;   // rect: swap if rotated
  return cuboid({ size:[sw, sh, hh], center:[w.x, w.y, z] });
}
function wallMid(gx,gy,s) {                              // world midpoint of a wall segment
  return s==='N' ? {x:(gx+0.5)*GRID, y:(gy+1)*GRID} : s==='S' ? {x:(gx+0.5)*GRID, y:gy*GRID}
       : s==='E' ? {x:(gx+1)*GRID, y:(gy+0.5)*GRID} : {x:gx*GRID, y:(gy+0.5)*GRID};
}
// Does an M2.5 hole (module-local) fall under the payload opening (+ a post-radius margin)? If so a
// front column there would jut into the opening and block the payload — hold that corner differently.
function holeInOpening(m, hx, hy, margin) {
  const f = m.top; if (!f) return false; const g = (margin ?? BOX.postR);
  // circular openings are tested by radius; a grille given w/h (a rectangular vent) falls through to the rect test
  if (f.dia && (f.type === 'grille' || f.type === 'round_hole' || f.type === 'dome_mount')) { const r = f.dia/2 + g; return (hx-f.x)**2 + (hy-f.y)**2 < r*r; }
  return Math.abs(hx-f.x) < f.w/2 + g && Math.abs(hy-f.y) < f.h/2 + g;
}
// A recessed board whose mount holes sit under the opening can't use front posts (they'd block the
// payload). Instead retain it with a COLLAR: a thin well-wall around the opening, from the front plate
// down to the PCB front, whose bottom rim presses the PCB border (clamping it against the back posts).
function recessCollar(p, m, H, pcbFrontZ) {
  const f = m.top; if (!f) return null;
  const collarT = 1.2, z0 = pcbFrontZ, h = (H - BOX.frontT) - z0; if (h <= 0.3) return null;
  let outer, inner;
  if (f.type === 'grille' || f.type === 'round_hole') {
    outer = circle({ radius: f.dia/2 + collarT, segments:48 }); inner = circle({ radius: f.dia/2, segments:48 });
  } else { outer = rectangle({ size:[f.w+2*collarT, f.h+2*collarT] }); inner = rectangle({ size:[f.w, f.h] }); }
  let solid = translate([0,0,z0], extrudeLinear({ height:h }, translate([f.x, f.y], subtract(outer, inner))));
  const rad = p.rot*Math.PI/180;                        // place into world = same map as loc()
  const T = p.rot===90 ? [m.h,0] : p.rot===180 ? [m.w,m.h] : p.rot===270 ? [0,m.w] : [0,0];
  return translate([p.x+T[0], p.y+T[1], 0], rotate([0,0,rad], solid));
}

// KEYCAP WELL of a sunk button (see WELL / modOf). Module-local, then placed like recessCollar. From the plate down:
//  - TUBE: inside WELL.open (20.2 square = the cover opening), wall WELL.wall, down to zW = WELL.below under the
//    keycap skirt at full press, so the skirt never leaves the tube and never reaches its floor;
//  - FUNNEL: 45 deg in from the tube to the old collar (prints fine: the cover prints plate-down, so it is an
//    inward 45 deg step at the far end);
//  - COLLAR: around the switch opening (sw x sh), down onto the PCB border, clamping the board on its back posts
//    (the mount holes sit inside the well, so there are no front posts) - the same collar as an unsunk button.
// Below zW nothing moves: the skirt stops 1.0 mm above it, the switch body (15.9 x 15.7) is inside the collar.
function keycapWell(p, m, H, pcbFrontZ) {
  const f = m.top, t = WELL.wall, plate = H - BOX.frontT, zW = pcbFrontZ + KEYCAP.skirtPressed - WELL.below;
  const sw = f.sw, sh = f.sh, ins = Math.max((f.w - sw)/2, (f.h - sh)/2), zF = zW - ins, zC = pcbFrontZ;
  const slab = (w, h, z) => translate([f.x, f.y, z], extrudeLinear({ height:0.01 }, rectangle({ size:[w, h] })));
  const ring = (w, h, z0, z1) => translate([f.x, f.y, z0], extrudeLinear({ height:z1 - z0 },
    subtract(rectangle({ size:[w + 2*t, h + 2*t] }), rectangle({ size:[w, h] }))));
  const parts = [];
  if (plate > zW) parts.push(ring(f.w, f.h, zW, plate + 0.1));                                          // tube (0.1 into the plate)
  parts.push(subtract(hull(slab(f.w + 2*t, f.h + 2*t, zW), slab(sw + 2*t, sh + 2*t, zF)),                 // funnel
                      hull(slab(f.w, f.h, zW + 0.02), slab(sw, sh, zF - 0.02))));
  if (zF > pcbFrontZ + 0.3) parts.push(ring(sw, sh, zC, zF + 0.01));                                     // collar onto the PCB
  const solid = union(...parts);
  const rad = p.rot*Math.PI/180, T = p.rot===90 ? [m.h,0] : p.rot===180 ? [m.w,m.h] : p.rot===270 ? [0,m.w] : [0,0];   // = loc()
  return translate([p.x+T[0], p.y+T[1], 0], rotate([0,0,rad], solid));
}

// ---- noknok Dome Mount: bayonet socket (top cover) + lid + diffuser ---------------------------------
// See the DOMES/BAYO block at the top for the design rationale. All solids are built as revolved (r,z)
// profiles; extrudeRotate needs counter-clockwise outlines, so every profile goes through ccwPoly.
const DEG = Math.PI / 180;
function ccwPoly(pts) {
  let a = 0; for (let i=0; i<pts.length; i++) { const j=(i+1)%pts.length; a += pts[i][0]*pts[j][1] - pts[j][0]*pts[i][1]; }
  return polygon({ points: a < 0 ? pts.slice().reverse() : pts });
}
const lugAngles = () => Array.from({ length: BAYO.lugs }, (_, k) => 90 + k*360/BAYO.lugs);   // cover lugs = lid entry slots

// Outline of a "cone-topped globe" shell centred on (0,cz): a sphere from the equator up to 45°, then the
// 45° tangent cone to a point (no flat, overhanging top). Inner surface = same shape at radius Ri, which is
// an exact parallel offset. Returns the outer points (equator -> apex) then the inner ones (apex -> equator).
function capOutline(cz, Ro, Ri, n = 24) {
  const out = [], inn = [];
  for (let i=0; i<=n; i++) { const a = (Math.PI/4)*i/n; out.push([Ro*Math.cos(a), cz + Ro*Math.sin(a)]); }
  out.push([0, cz + Ro*Math.SQRT2]);
  inn.push([0, cz + Ri*Math.SQRT2]);
  for (let i=n; i>=0; i--) { const a = (Math.PI/4)*i/n; inn.push([Ri*Math.cos(a), cz + Ri*Math.sin(a)]); }
  return [...out, ...inn];
}

// TOP-COVER plate cut for a dome: the bore + the 45° countersink at the outer face (z = H).
function domePlateCut(D, x, y, H) {
  const g = domeGeo(D);
  const prof = ccwPoly([[0, -PLATE_T-0.5], [g.rH, -PLATE_T-0.5], [g.rH, -BAYO.cs], [g.csR+0.5, 0.5], [0, 0.5]]);
  return translate([x, y, H], extrudeRotate({ segments:96 }, prof));
}
// TOP-COVER socket below the plate (z = 0 is the outer face, the socket hangs into the box): collar ring,
// optional 45° board seat, and the lugs with their detent bumps. Unioned onto the front cover.
function domeSocket(D) {
  const g = domeGeo(D), B = BAYO, top = -PLATE_T + 0.1;              // 0.1 overlap fuses it to the plate
  const collar = D.seat
    ? [[g.rH, top], [g.rH, -g.chamferStart], [g.seatIR, -g.seatD], [g.collarOR, -g.seatD], [g.collarOR, top]]
    : [[g.rH, top], [g.rH, -g.lugBotD], [g.collarOR, -g.lugBotD], [g.collarOR, top]];
  const parts = [extrudeRotate({ segments:96 }, ccwPoly(collar))];
  const lugProf = ccwPoly([[g.rH+0.5, -(B.cs-0.5)], [g.lugIn, -g.lugTopD], [g.lugIn, -g.lugBotD], [g.rH+0.5, -g.lugBotD]]);
  for (const A of lugAngles()) {
    parts.push(extrudeRotate({ segments:96, startAngle:(A - B.lugW/2)*DEG, angle:B.lugW*DEG }, lugProf));
    const bump = rotate([0, Math.PI/2, 0], cylinder({ radius:B.bump, height:g.rH - g.lugIn, segments:12 }));
    parts.push(rotate([0, 0, A*DEG], translate([(g.lugIn + g.rH)/2, 0, -g.lugBotD], bump)));   // half sticks out below the lug
  }
  return union(...parts);
}

// LID. z = 0 is the bottom of the tube (prints tube-down, no support); the cover's outer face is at z = Lt.
function domeLidBody(D) {
  const g = domeGeo(D), B = BAYO;
  const pts = [[D.boreR, 0], [g.tubeOR, 0], [g.tubeOR, g.Lt - (B.cs + B.clr)],     // tube, then the 45° cone
               ...capOutline(g.gz, g.gOR, g.gIR), [D.boreR, g.gz]];                // that meets the countersink
  return extrudeRotate({ segments:96 }, ccwPoly(pts));
}
// The lugs' path in the lid: per lug a vertical ENTRY slot + a horizontal GROOVE whose floor ramps up over
// the 30° twist (staircase of 8 steps, 0.08 mm each — below one print layer) + a DIMPLE where the bump
// clicks in. Groove roof = 45°, parallel to the lug's chamfer, so the lid prints without support.
const slackAt = (th) => { const B = BAYO; if (th <= B.lugW/2) return B.slackMax;
  return Math.max(B.slackMin, B.slackMax - (B.slackMax - B.slackMin)*(th - B.lugW/2)/B.twist); };
function domeLidCuts(D) {
  const g = domeGeo(D), B = BAYO, r0 = g.lugIn - 0.3, r1 = g.tubeOR + 1, hw = B.lugW/2 + B.clrA;
  const zRoof = (r) => r - g.csR + g.Lt + 0.4;
  const floorZ = (s) => g.Lt - (g.lugBotD + s);
  const piece = (zf, a0, a1) => extrudeRotate({ segments:96, startAngle:a0*DEG, angle:(a1-a0)*DEG },
    ccwPoly([[r0, zf], [r1, zf], [r1, zRoof(r1)], [r0, zRoof(r0)]]));
  const one = [piece(-1, -hw, hw)];                                                  // entry slot, open at the tube bottom
  // Floor segments: 8 ramp steps (each cut at the deepest = start value) + the detent RIDGE, a short raised
  // band of floor just before the lock point. The lug's flat face clears it (slack B.ridge > 0); only the
  // bump on the lug centre rides over it (bump − ridge = the click), then drops into the dimple.
  const N = 8, t0 = B.lugW/2, t1 = B.twist + B.lugW/2, rA = B.twist - 4.0, rB = B.twist - 2.2;
  const cuts = [-hw, t0, rA, rB, t1, B.twist + hw];
  for (let i=1; i<N; i++) cuts.push(t0 + (t1-t0)*i/N);
  cuts.sort((a, b) => a - b);
  const segSlack = (a, b) => Math.min(slackAt(a), (a >= rA - 1e-9 && b <= rB + 1e-9) ? B.ridge : Infinity);
  for (let i=0; i<cuts.length-1; i++) { const a = cuts[i], b = cuts[i+1];
    one.push(piece(floorZ(segSlack(a, b)), a - 0.01, b + 0.01)); }
  const k = cuts.findIndex((c, i) => i < cuts.length-1 && c <= B.twist && cuts[i+1] > B.twist);
  const dimple = rotate([0, Math.PI/2, 0], cylinder({ radius:B.bump + 0.25, height:r1 - r0, segments:12 }));
  one.push(rotate([0, 0, B.twist*DEG], translate([(r0 + r1)/2, 0, floorZ(segSlack(cuts[k], cuts[k+1]))], dimple)));
  const cut = union(...one);
  return union(...lugAngles().map(A => rotate([0, 0, A*DEG], cut)));
}
// Plain lid (print translucent).
function referenceDome(D) { return subtract(domeLidBody(D), domeLidCuts(D)); }

// Honeycomb lid: the same lid with hex holes punched along the surface normal through the cap. Sized FROM
// the globe (not fixed mm): hex circumradius ~R/10, rows spaced by arc length so two holes that line up in
// neighbouring rows still keep HONEY_WEB between them. Rows run from the apex
// (a hole cuts the tip off) down the 45° cone, then down the sphere, stopping above the equator.
const HONEY_WEB = 1.2;   // min material between holes (mid-surface; ~0.9 on the inner face)
function referenceDomeHoney(D) {
  const g = domeGeo(D), wall = BAYO.capWall, Rm = g.gOR - wall/2, apex = g.gz + Rm*Math.SQRT2, cutterPolys = [];
  // point + outward normal on the mid-surface at slant distance s from the apex
  const at = (s) => { if (s <= Rm) return { r: s/Math.SQRT2, z: apex - s/Math.SQRT2, nr: Math.SQRT1_2, nz: Math.SQRT1_2 };
    const a = Math.PI/4 - (s - Rm)/Rm; return { r: Rm*Math.cos(a), z: g.gz + Rm*Math.sin(a), nr: Math.cos(a), nz: Math.sin(a) }; };
  // Hexes are POINTY toward the apex (a corner at the top of every hole, Christopher 2026-10-05): the top of
  // a hole is then two ~30°-sloped edges that each build on the layer below, not a flat edge bridged in
  // the air. Along the meridian a hole is 2·holeR long (corner to corner), across it 2·halfF (flat to flat).
  const holeR = Math.min(3.4, Math.max(2.2, Rm*0.1)), halfF = holeR*Math.sqrt(3)/2;
  const rowStep = 2*holeR + HONEY_WEB, pitch = 2*halfF + HONEY_WEB;
  const s1 = holeR*Math.SQRT2 + holeR + HONEY_WEB;           // the apex hole is ~holeR·√2 long on the 45° cone
  const sEnd = Rm*(1 + Math.PI/4) - (holeR + HONEY_WEB);       // stay above the equator (skirt below)
  // The hex cutters are disjoint, so collect their polygons into ONE geom3 and do a single subtract —
  // a 100+-way union() here is ~20 s, this is ~9 s.
  const punch = (h) => { for (const p of geom3.toPolygons(h)) cutterPolys.push(p); };
  const hex = cylinder({ radius:holeR, height:wall*3, segments:6 });   // corners on local ±X = up/down the meridian after the tilt
  let ring = 0;
  for (let s = s1; s <= sEnd + 1e-6; s += rowStep) {
    const p = at(s), n = Math.max(3, Math.floor(2*Math.PI*p.r / pitch)), tilt = Math.atan2(p.nr, p.nz);
    const phi0 = (ring % 2) * (Math.PI / n);                   // stagger alternate rings -> honeycomb look
    for (let k=0; k<n; k++) { const phi = phi0 + k*2*Math.PI/n;
      punch(translate([p.r*Math.cos(phi), p.r*Math.sin(phi), p.z], rotate([0, 0, phi], rotate([0, tilt, 0], hex)))); }
    ring++;
  }
  punch(translate([0, 0, apex], hex));                         // hole at the apex
  return subtract(referenceDome(D), geom3.create(cutterPolys));
}

// DIFFUSER (optional, separate print in thin WHITE filament): a smaller cone-topped globe on a short tube
// with a flat flange. Drop it into the cover's bore before the lid: the flange rests on the 45° seat
// chamfer and the lid's tube end clamps it when you twist the lid on. It sits inside the lid's ø-bore all
// the way up, so the lid passes straight over it. z = 0 = flange bottom (prints flange-down, no support).
// Only for domes with a seat (the ø44); 0.8 mm wall = 2 perimeters of a 0.4 nozzle.
// LUG BAYS (Christopher 2026-11-05, first diffuser print): the flange (ø43.8 on the ø44) is wider than the
// circle the cover's 3 bayonet lugs reach in to (ø41.2), so it could not pass them. One notch per lug, same
// 120° spacing, lug width + DIFF.bayA each side, cut radially in to DIFF.bayClr inside the lug tip: line the
// bays up with the lugs and the diffuser drops straight through (or tilt it under two lugs and push the
// third through its bay). Only the flange is notched; the tube and globe are well inside the lugs.
const DIFF = { wall:0.8, flangeT:0.8, gap:0.8, bayA:1.5, bayClr:0.4 };
function domeDiffuser(D) {
  if (!D.seat) return null;
  const g = domeGeo(D), Ro = D.boreR - DIFF.gap, Ri = Ro - DIFF.wall, FT = DIFF.flangeT;
  const flangeOR = g.rH - (g.Lt + FT - g.chamferStart);       // where the seat chamfer is at the flange bottom
  const zc = g.gz + FT;                                        // same globe centre as the lid
  const pts = [[Ri, 0], [flangeOR, 0], [flangeOR, FT], [Ro, FT], ...capOutline(zc, Ro, Ri)];
  const body = extrudeRotate({ segments:96 }, ccwPoly(pts));
  const r0 = g.lugIn - DIFF.bayClr, hw = BAYO.lugW/2 + DIFF.bayA;
  if (r0 <= Ro + 0.3) return body;                             // bay would bite into the tube: leave it whole
  const bayProf = ccwPoly([[r0, -1], [flangeOR + 1, -1], [flangeOR + 1, FT + 1], [r0, FT + 1]]);
  const bays = lugAngles().map(A => extrudeRotate({ segments:96, startAngle:(A - hw)*DEG, angle:2*hw*DEG }, bayProf));
  return subtract(body, union(...bays));
}

// ---- LAMP SHADES for the ø44 dome mount (16x): alternatives to the plain / honeycomb lid -------------------
// Exploration (Nov 2026). Every shade uses the SAME bayonet base as the reference lid (tube, cone, 3 lug
// slots, ramp, dimple: domeLidCuts), so it fits the same top cover. Height ~11-12 cm above the cover.
// Two styles: MUSHROOM (two prints: stem + cap, two colours) and FLUTES (one print + optional tall diffuser).
// All parts print without support in the pose of the STL (lid-style: bayonet end down).

// shared bayonet foot: tube + 45° cone up to the globe equator height gz (identical to domeLidBody up to there)
function shadeFootPts(D) {
  const g = domeGeo(D);
  return [[D.boreR, 0], [g.tubeOR, 0], [g.tubeOR, g.Lt - (BAYO.cs + BAYO.clr)], [g.gOR, g.gz]];
}
// Diamond (rhombus) cutters laid on a revolved surface. `at(s)` -> {r,z,nr,nz} on the OUTER surface at arc
// length s; rows are s0, s0+q, ...; n holes per ring from the local circumference; alternate rings staggered.
// Hole half-size: along the meridian b, round the circumference a. Rhombus lattice: with ring pitch p and row
// step q the rib width between neighbours is w = (p*b/2 + q*a - 2*a*b)/sqrt(a²+b²)  -> q is solved from w.
function diamondCutters(...args) { return geom3.create(diamondList(...args).flatMap(c => c.polys)); }
function diamondList(at, s0, s1, a, b, p, w, minR, depth, opt) {
  const round = opt && opt.round, q = round ? p*0.866 : (w * Math.hypot(a, b) - p*b/2 + 2*a*b) / a;
  const rh = extrudeLinear({ height: depth }, round ? circle({ radius: a, segments: 10 }) : polygon({ points: [[b,0],[0,a],[-b,0],[0,-a]] }));
  // opt.pk: POCKET mode: the cutter's floor lies pk below the surface and is tilted by opt.tilt(ring,k) about
  // the meridian/circumference axes, so neighbouring tiles read as differently lit facets. Without opt: through-hole.
  const prism = translate([0, 0, opt && opt.pk !== undefined ? -opt.pk : -depth/2], rh);
  const list = []; let ring = 0, prev = [], curN = 0;
  for (let s = s0; s <= s1 + 1e-6; s += q, ring++) {
    const P = at(s); if (P.r < minR) break;
    // same hole count for a run of rings so neighbouring rows interlock exactly; change it only when the
    // radius moved ~15% (the pitch then stays within ±15%); the skip rule below handles the rows where it changes
    const nLoc = Math.max(5, Math.floor(2*Math.PI*P.r / p)); if (!curN || nLoc < curN*0.87 || nLoc > curN*1.15) curN = nLoc;
    const n = curN, tilt = Math.atan2(P.nr, P.nz);
    const phi0 = (ring % 2) * Math.PI / n, phis = [];
    for (let k=0; k<n; k++) { const phi = phi0 + k*2*Math.PI/n;
      // rings have different hole counts, so now and then a hole lands almost straight above one in the ring
      // below and the two rhombi would overlap (overlapping cutters make broken polygons): skip that hole
      if (prev.some(q2 => { const d = Math.abs(((phi - q2 + Math.PI) % TAU + TAU) % TAU - Math.PI); return d*P.r < 0.38*p; })) continue;
      phis.push(phi);
      const t = opt && opt.tilt ? opt.tilt(ring, k) : [0, 0];
      const cutter = translate([P.r*Math.cos(phi), P.r*Math.sin(phi), P.z],
        rotate([0, 0, phi], rotate([0, tilt, 0], rotate([t[0], t[1], 0], prism))));
      list.push({ phi, r: P.r, polys: geom3.toPolygons(cutter) }); }
    prev = phis;
  }
  return list;
}
// Subtract many cutters from a revolved profile FAST: split the body into `nSect` angular sectors, give each
// sector only the cutters that reach into it (a cutter that straddles a boundary goes to both), then union.
// One big subtract is quadratic in cutters x polygons (the facet globe took 22 min that way, now ~1-2 min).
function revolveCut(prof, list, nSect, reach) {
  const parts = [];
  for (let k=0; k<nSect; k++) {
    const a0 = k*TAU/nSect, a1 = (k+1)*TAU/nSect;
    const mine = list.filter(c => { const m = Math.asin(Math.min(1, reach / c.r)); let d = Math.abs(((c.phi - (a0+a1)/2 + Math.PI) % TAU + TAU) % TAU - Math.PI);
      return d <= (a1 - a0)/2 + m; });
    const body = extrudeRotate({ segments: 96, startAngle: a0, angle: a1 - a0 }, prof);
    parts.push(mine.length ? subtract(body, geom3.create(mine.flatMap(c => c.polys))) : body);
  }
  return union(...parts);
}
// arc-length sampler over a polyline of (r,z) going up/inward; outward normal = (dz, -dr)/|t|
function polyAt(pts) {
  const cum = [0]; for (let i=1; i<pts.length; i++) cum.push(cum[i-1] + Math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]));
  return (s) => { let i = 1; while (i < pts.length-1 && cum[i] < s) i++;
    const t = Math.min(1, Math.max(0, (s - cum[i-1]) / (cum[i] - cum[i-1])));
    const dr = pts[i][0]-pts[i-1][0], dz = pts[i][1]-pts[i-1][1], L = Math.hypot(dr, dz);
    return { r: pts[i-1][0] + dr*t, z: pts[i-1][1] + dz*t, nr: dz/L, nz: -dr/L }; };
}
// shift a polyline (r,z) by `d` along its outward normal (d < 0 = inward): the wall's inner surface
function offsetPoly(pts, d) {
  return pts.map((p, i) => { const a = pts[Math.max(0, i-1)], c = pts[Math.min(pts.length-1, i+1)];
    const dr = c[0]-a[0], dz = c[1]-a[1], L = Math.hypot(dr, dz); return [p[0] + d*dz/L, p[1] - d*dr/L]; });
}

const SHADE = { wall:1.6, stemTop:66, neck:22.5, spigot:20, spigotH:8, capR:44, capB:34, capLip:3, capMinSlope:38,
  sleeveWall:2.2, fitClr:0.15, crush:0.15, spokes:4, spokeW:7, spokeT:2.4,
  fluteH:111, fluteSeg:13.9, fluteR:24.5, fluteA:1.4, fluteN:28, fluteTwist:22, fluteWall:1.2 };

// MUSHROOM STEM (print bayonet end down). Bulb-shaped lattice shell of tall slits, solid skirt and neck ring,
// a spigot on top that the cap slips over. Inner 45° chamfers keep the underside support-free.
const arcTo = (pts, z) => { let s = 0; for (let i=1; i<pts.length && pts[i][1] <= z; i++) s += Math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]); return s; };
function mushroomStem(D) {
  const S = SHADE, g = domeGeo(D), z0 = g.gz, zT = S.stemTop - 10, w = S.wall, top = S.stemTop, iS = S.spigot - w;
  const rOut = (z) => { const t = (z - z0) / (zT - z0);
    return g.gOR + (S.neck - g.gOR)*t*t + 3.0*Math.sin(Math.PI * Math.pow(t, 0.75)); };
  const outer = []; for (let i=0; i<=40; i++) { const z = z0 + (zT - z0)*i/40; outer.push([rOut(z), z]); }
  const inner = offsetPoly(outer, -w).filter(p => p[1] >= z0 + 4 && p[1] <= zT);
  const innTop = inner[inner.length-1];
  const prof = [...shadeFootPts(D), ...outer.slice(1), [S.neck, top], [S.spigot, top], [S.spigot, top + S.spigotH],
    [iS, top + S.spigotH], [iS, innTop[1] + (innTop[0] - iS)],                      // spigot bore, then a 45° chamfer out to the shell
    ...inner.slice().reverse(), [D.boreR, z0], [D.boreR, 0]];
  const body = extrudeRotate({ segments:96 }, ccwPoly(prof));
  const cut = diamondCutters(polyAt(outer), arcTo(outer, 18), arcTo(outer, zT - 6), 2.6, 6.5, 8.0, 2.0, 5, 8);
  return subtract(subtract(body, cut), domeLidCuts(D));
}
// MUSHROOM CAP (print brim down: spokes + sleeve + lip lie on the bed, dome grows up, no support). Dome =
// ellipse (a=capR, b=capB) from the vertical lip up to a 38° slope, then a straight 38° cone to the tip, so the
// top never goes flatter than 38° (52° from vertical on the print). A sleeve (inner = spigot + clearance, 6 crush ribs) hangs on 4 spokes.
function mushroomCap(D) {
  const S = SHADE, a = S.capR, b = S.capB, lip = S.capLip, w = S.wall;
  const pts = [[a, 0], [a, lip]];
  for (let i=1; i<=80; i++) { const t = (Math.PI/2)*i/80, r = a*Math.cos(t), z = lip + b*Math.sin(t);
    if (Math.atan2(b*Math.cos(t), a*Math.sin(t)) < S.capMinSlope*DEG) { pts.push([r, z], [0, z + r*Math.tan(S.capMinSlope*DEG)]); break; }
    pts.push([r, z]); }
  const apex = pts[pts.length-1][1], inn = offsetPoly(pts.slice(0, -1), -w);
  const prof = [...pts, [0, apex - w/Math.cos(S.capMinSlope*DEG)], ...inn.slice().reverse()];
  let dome = extrudeRotate({ segments:96 }, ccwPoly(prof));
  const Ltot = arcTo(pts, 1e9);
  dome = subtract(dome, diamondCutters(polyAt(pts), lip + 9, Ltot - 4, 3.25, 5.0, 9.5, 2.2, 9, 6));
  const rsi = S.spigot + S.fitClr, rso = rsi + S.sleeveWall, rim = a - w + 0.3, sh = S.spigotH - 0.5;
  const sleeve = extrudeRotate({ segments:96 }, ccwPoly([[rsi, 0], [rso, 0], [rso, sh], [rsi + 0.4, sh], [rsi, sh - 0.4]]));
  const parts = [dome, sleeve];
  for (let k=0; k<S.spokes; k++)
    parts.push(rotate([0, 0, k*TAU/S.spokes], translate([(rso + rim)/2 - 0.2, 0, S.spokeT/2], cuboid({ size:[rim - rso + 0.6, S.spokeW, S.spokeT] }))));
  for (let k=0; k<6; k++)                                       // crush ribs: tiny interference for a snug friction fit
    parts.push(rotate([0, 0, k*Math.PI/3], translate([rsi - S.crush + 0.5, 0, sh/2], cuboid({ size:[1.0, 1.0, sh] }))));
  return union(...parts);
}

// FLUTE LAMP (one print, bayonet end down): a tall tube with sine flutes whose twist reverses every
// `fluteSeg` mm, so the folds zigzag up the wall. Thin 1.2 mm wall (translucent / white filament glows).
// Built from twisted extrusions of one 2D ring, so the print is seamless and support-free.
function fluteLid(D) {
  const S = SHADE, g = domeGeo(D), N = S.fluteN, R = S.fluteR, A = S.fluteA, n = 360;
  const ring = (rad) => polygon({ points: Array.from({ length: n }, (_, i) => { const f = i/n*TAU;
    const r = rad + A*Math.sin(N*f); return [r*Math.cos(f), r*Math.sin(f)]; }) });
  const sec = subtract(ring(R), ring(R - S.fluteWall));
  const segs = Math.round(S.fluteH / S.fluteSeg), parts = [];
  for (let k=0; k<segs; k++) {
    const sign = k % 2 ? -1 : 1, tw = S.fluteTwist*DEG*sign;
    const seg = extrudeLinear({ height: S.fluteSeg, twistAngle: tw, twistSteps: 14 }, sec);
    // start each segment at the angle where the previous one ended so the folds line up (sum of twists)
    const a0 = (k % 2) ? S.fluteTwist*DEG : 0;                       // twist after an up segment = +T, after down = 0
    parts.push(translate([0, 0, g.gz + k*S.fluteSeg], rotate([0, 0, a0], seg)));
  }
  // bayonet foot (tube + cone) joined to the first section by a thin ring at the cone top
  const foot = extrudeRotate({ segments:96 }, ccwPoly([...shadeFootPts(D), [g.gOR - 0.0, g.gz + 0.2], [R - S.fluteWall, g.gz + 0.2],
    [R - S.fluteWall, g.gz], [D.boreR, g.gz], [D.boreR, 0]]));
  return subtract(union(foot, ...parts), domeLidCuts(D));
}
// FACET GLOBE (third shade, one print): a crystal-ball lamp. Profile = 45° cone out of the bayonet foot, a
// sphere band (R 50) between ±45° latitude, 45° cone in to a small flat top (ø20). Every part of the outside is
// <= 45° from vertical, so it prints bayonet-end down without support. The wall is 3 mm; the outside carries
// rhombic POCKETS whose floors are tilted three ways (+/-10° and 0 in a 3-tile rhythm), so neighbouring tiles
// catch the light differently (inspired by cube-tiling globes, but a different tile shape and tilt rule).
function facetLid(D) {
  const g = domeGeo(D), R = 50, wall = 3.0, r45 = R*Math.SQRT1_2, zc = g.gz + (r45 - g.gOR) + r45;   // sphere centre
  const outer = [[g.gOR, g.gz], [r45, g.gz + (r45 - g.gOR)]];
  for (let i=1; i<=24; i++) { const l = -Math.PI/4 + (Math.PI/4)*i/12, r = R*Math.cos(l), z = zc + R*Math.sin(l); outer.push([r, z]); }   // -45° .. +45°
  const zTop = outer[outer.length-1][1], rTop = 10;
  outer.push([rTop, zTop + (r45 - rTop)]);
  const inner = offsetPoly(outer, -wall), top = outer[outer.length-1];
  const prof = [...shadeFootPts(D).slice(0, 3), ...outer, [0, top[1]], [0, top[1] - wall], ...inner.slice().reverse(), [D.boreR, g.gz]];
  const tilts = [[0, 10*DEG], [0, -10*DEG], [0, 0]];
  const pockets = diamondList(polyAt(outer), 10, arcTo(outer, 1e9) - 8, 5.0, 8.7, 11.0, 1.1, 12, 7,
    { pk: 1.4, tilt: (ring, k) => tilts[(k + ring) % 3] });
  return subtract(revolveCut(ccwPoly(prof), pockets, 12, 12), domeLidCuts(D));
}
// TALL DIFFUSER for the flute lamp (height 100) and the mushroom stem (height 56, ends below the neck): the ø44 diffuser (flange on the 45° seat, 3 lug bays) with a straight tube
// instead of the globe, ending in a 45° cone so it prints without support. Thin white filament.
function fluteDiffuser(D, height) {
  const g = domeGeo(D), Ro = D.boreR - DIFF.gap, Ri = Ro - DIFF.wall, FT = DIFF.flangeT, w = DIFF.wall;
  const flangeOR = g.rH - (g.Lt + FT - g.chamferStart), zT = height - Ro;
  const pts = [[Ri, 0], [flangeOR, 0], [flangeOR, FT], [Ro, FT], [Ro, zT], [0, zT + Ro], [0, zT + Ro - w*Math.SQRT2], [Ri, zT + Ro - Ri - w*Math.SQRT2]];
  const body = extrudeRotate({ segments:96 }, ccwPoly(pts));
  const r0 = g.lugIn - DIFF.bayClr, hw = BAYO.lugW/2 + DIFF.bayA;
  const bayProf = ccwPoly([[r0, -1], [flangeOR + 1, -1], [flangeOR + 1, FT + 1], [r0, FT + 1]]);
  const bays = lugAngles().map(A => extrudeRotate({ segments:96, startAngle:(A - hw)*DEG, angle:2*hw*DEG }, bayProf));
  return subtract(body, union(...bays));
}

// FACET DIFFUSER (optional, thin white): the 16x diffuser flange and lug bays, a short tube through the bore,
// then a 45° flare out into a smaller globe (sphere band R 34 between ±45°, 45° cone to the tip) that sits
// inside the facet lid with clearance. Every outside surface is <= 45° from vertical: prints flange down, no support.
function facetDiffuser(D) {
  const g = domeGeo(D), Ro = D.boreR - DIFF.gap, Ri = Ro - DIFF.wall, FT = DIFF.flangeT, w = DIFF.wall, R = 34, r45 = R*Math.SQRT1_2;
  const flangeOR = g.rH - (g.Lt + FT - g.chamferStart), z1 = 13, zc = z1 + (r45 - Ro) + r45;
  const path = [[Ro, FT], [Ro, z1], [r45, z1 + (r45 - Ro)]];
  for (let i=1; i<=24; i++) { const l = -Math.PI/4 + (Math.PI/4)*i/12; path.push([R*Math.cos(l), zc + R*Math.sin(l)]); }
  const apex = zc + r45 + r45, inner = offsetPoly(path, -w);
  const prof = [[Ri, 0], [flangeOR, 0], [flangeOR, FT], ...path, [0, apex], [0, apex - w*Math.SQRT2], ...inner.slice().reverse()];
  const body = extrudeRotate({ segments:96 }, ccwPoly(prof));
  const r0 = g.lugIn - DIFF.bayClr, hw = BAYO.lugW/2 + DIFF.bayA;
  const bayProf = ccwPoly([[r0, -1], [flangeOR + 1, -1], [flangeOR + 1, FT + 1], [r0, FT + 1]]);
  return subtract(body, union(...lugAngles().map(A => extrudeRotate({ segments:96, startAngle:(A - hw)*DEG, angle:2*hw*DEG }, bayProf))));
}
// ---- MORE LAMP SHADES (same ø44 bayonet foot): rocket, moon & stars, police car, hero lamp, red egg ----------
// Helpers first. A "shell" is a revolved wall: foot (tube + 45° cone) + an outer (r,z) path + the same path offset
// inward by the wall thickness. Everything keeps downward-facing surfaces within 45° of vertical where it can.
function shellProfile(D, outer, wall, closed) {
  const g = domeGeo(D), inner = offsetPoly(outer, -wall), top = outer[outer.length-1];
  return [...shadeFootPts(D).slice(0, 3), ...outer, ...(closed ? [[0, top[1]], [0, top[1] - wall]] : []), ...inner.slice().reverse(), [D.boreR, g.gz]];
}
// place hand-positioned cutters (stars, moons ...) on a revolved surface: items {s, phi, shape(geom3 centred on z), rot}
function placeCutters(at, items) {
  return items.map(it => { const P = at(it.s), tilt = Math.atan2(P.nr, P.nz);
    const c = translate([P.r*Math.cos(it.phi), P.r*Math.sin(it.phi), P.z],
      rotate([0, 0, it.phi], rotate([0, tilt, 0], rotate([0, 0, it.rot || 0], it.shape))));
    return { phi: it.phi, r: Math.max(P.r, 1), polys: geom3.toPolygons(c) }; });
}
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };   // small deterministic random
// Voronoi cells on a revolved surface (the egg): jittered seed rings; every cell = half-plane clip against its
// neighbours, shrunk by web/2, cut straight through the wall along the surface normal. Local frame of a cutter:
// x = DOWN the meridian, y = round the circumference, z = outward.
function voronoiCutters(at, s0, s1, cell, web, depth, seed) {
  const rnd = rng(seed), rows = [];
  for (let s = s0, i = 0; s <= s1; s += cell*0.95, i++) { const P = at(s), n = Math.max(5, Math.round(2*Math.PI*P.r / cell));
    const row = []; for (let k=0; k<n; k++) row.push({ s: s + (rnd()-0.5)*cell*0.45, phi: (k + 0.5*(i%2) + (rnd()-0.5)*0.45) * TAU/n, r: P.r });
    rows.push(row); }
  const list = [];
  rows.forEach((row, i) => row.forEach(c => {
    const nb = []; for (let j=Math.max(0,i-3); j<=Math.min(rows.length-1,i+3); j++) for (const o of rows[j]) { if (o === c) continue;
      let dphi = ((o.phi - c.phi + Math.PI) % TAU + TAU) % TAU - Math.PI; const dx = -(o.s - c.s), dy = dphi * c.r;
      if (Math.hypot(dx, dy) < cell*4.2) nb.push([dx, dy]); }
    let poly = [[-40,-40],[40,-40],[40,40],[-40,40]];                       // clip by n·p <= |n|/2 - web/2 for each neighbour n
    for (const [nx, ny] of nb) { const L = Math.hypot(nx, ny), lim = L/2 - web/2, out = [];
      for (let k=0; k<poly.length; k++) { const A = poly[k], B = poly[(k+1)%poly.length], dA = (A[0]*nx + A[1]*ny)/L - lim, dB = (B[0]*nx + B[1]*ny)/L - lim;
        if (dA <= 0) out.push(A); if ((dA < 0 && dB > 0) || (dA > 0 && dB < 0)) { const t = dA/(dA - dB); out.push([A[0]+(B[0]-A[0])*t, A[1]+(B[1]-A[1])*t]); } }
      poly = out; if (poly.length < 3) break; }
    if (poly.length < 3) return;
    let area = 0; for (let k=0; k<poly.length; k++) { const A = poly[k], B = poly[(k+1)%poly.length]; area += A[0]*B[1] - B[0]*A[1]; }
    if (Math.abs(area)/2 < 6) return;
    const shape = translate([0, 0, -depth/2], extrudeLinear({ height: depth }, polygon({ points: area < 0 ? poly.slice().reverse() : poly })));
    list.push(...placeCutters(at, [{ s: c.s, phi: c.phi, shape }])); }));
  return list;
}

// ---- 1. KIDS ROCKET: perforated body with 3 fins (print bayonet end down) + a separate nose cone (print tip up).
// The body ends in an 8 mm spigot ring with 6 crush ribs; the nose has an 8 mm skirt that slides over it down to the
// body shoulder, so the ring is hidden (2026-12-06: without the skirt the nose sat ON the ring, 8 mm of white showed).
// The fins have a 45° underside.
const ROCKET = { Hb:88, wall:2.0, spig:8, noseA:29.8, noseB:24 };
function rocketBody(D) {
  const R = ROCKET, g = domeGeo(D), outer = [];
  const rOf = (z) => z < 34.8 ? 24.5 + 7.5*Math.sin(Math.PI/2*(z - 6.8)/28) : z < 60 ? 32 : 32 - 2.2*(z - 60)/(R.Hb - 60);
  for (let z = 6.8; z <= R.Hb + 1e-6; z += 3.05) outer.push([rOf(z), z]);
  outer[outer.length-1] = [rOf(R.Hb), R.Hb];
  const inner = offsetPoly(outer, -R.wall).filter(p => p[1] <= R.Hb - 2), rt = outer[outer.length-1][0], ri = rt - R.wall, sp = [ri - 2.0, ri - 0.2];
  const prof = [...shadeFootPts(D).slice(0, 3), ...outer, [sp[1], R.Hb], [sp[1], R.Hb + R.spig], [sp[0], R.Hb + R.spig], [sp[0], R.Hb], [ri, R.Hb - 2],
    ...inner.slice().reverse(), [D.boreR, g.gz]];
  const holes = diamondList(polyAt(outer), 26, arcTo(outer, 1e9) - 12, 2.0, 2.0, 6.2, 0, 5, 8, { round: true });
  const body = revolveCut(ccwPoly(prof), holes, 12, 4);
  // fins: radial plates, 45° underside, root cut back out of the hollow so they never block the light
  const fin = rotate([Math.PI/2, 0, 0], translate([0, 0, -1.5], extrudeLinear({ height: 3 }, polygon({ points: [[24,6.8],[48,30.8],[48,46],[32,70],[24,70]] }))));
  const cavity = extrudeRotate({ segments:96 }, ccwPoly([[0, g.gz], ...inner, [0, R.Hb - 2]]));
  const fins = subtract(union(...[0,1,2].map(k => rotate([0, 0, Math.PI/2 + k*TAU/3, ], fin))), cavity);
  const ribs = [0,1,2,3,4,5].map(k => rotate([0, 0, k*Math.PI/3], translate([sp[1] + 0.1, 0, R.Hb + R.spig/2], cuboid({ size:[0.7, 1.0, R.spig - 1] }))));
  return subtract(union(body, fins, ...ribs), domeLidCuts(D));
}
function rocketNose() {
  const R = ROCKET, a = R.noseA, b = R.noseB, t = Math.atan(b/a), rc = a*Math.cos(t), zc = b*Math.sin(t), outer = [[a, 0]];
  for (let i=1; i<=16; i++) { const u = t*i/16; outer.push([a*Math.cos(u), b*Math.sin(u)]); }
  outer.push([3, zc + (rc - 3)]);
  // INNER skin (2026-12-04, Bambu Studio: "floating regions"): the plain offset ended in a ceiling that hung DOWN to
  // the axis (a small inverted cone), so printed opening-down its lowest point was an island with nothing below.
  // Now the inner 45 deg cone stops where it meets a FLAT ceiling R.wall under the tip: a short bridge, attached to
  // the wall. The base ring is forced flat at z 0 (the offset left it 0.05 mm below the bed).
  const ztop = outer[outer.length-1][1], zceil = ztop - R.wall;
  const inner = offsetPoly(outer, -R.wall);
  inner[0][1] = 0;
  const [p1, p0] = [inner[inner.length-1], inner[inner.length-2]];          // inner cone line, continued up to the ceiling
  const rCeil = p0[0] + (p1[0] - p0[0]) * (zceil - p0[1]) / (p1[1] - p0[1]);
  inner[inner.length-1] = [rCeil, zceil];
  const dome = extrudeRotate({ segments:96 }, ccwPoly([...outer, [0, ztop], [0, zceil], ...inner.reverse()]));
  // SKIRT over the body's spigot ring: same outside as the body top (r = noseA), inside just touching the 6 crush ribs
  // (rib tips at r 28.05, like the mushroom cap that fits), 0.6 mm 45° lead-in at the opening (on the bed when printed).
  const ri = 28.05, lead = 0.6, H = R.spig;
  const skirt = extrudeRotate({ segments:96 }, ccwPoly([[ri + lead, 0], [a, 0], [a, H + 0.01], [ri - 0.26, H + 0.01], [ri, H - 0.25], [ri, lead]]));   // 45° step in to the dome's inner wall (27.8)
  return union(skirt, translate([0, 0, H], dome));
}

// ---- 2. MOON AND STARS lantern: wide tube (ø76) after a 45° flare out of the bayonet, OPEN at the top, 1.6 mm wall,
// with ~150 cut-out stars, six crescent moons and one shooting star (star with a three-line tail).
function starsLid(D) {
  const g = domeGeo(D), R = 38, H = 110, outer = [[g.gOR, g.gz], [R, g.gz + (R - g.gOR)], [R, H]];
  const at = polyAt(outer), L = arcTo(outer, 1e9), rnd = rng(7);
  const star2 = (r) => polygon({ points: Array.from({ length: 10 }, (_, k) => { const an = Math.PI + k*Math.PI/5, rr = k % 2 ? 0.42*r : r; return [rr*Math.cos(an), rr*Math.sin(an)]; }) });
  const moon2 = (r) => subtract(circle({ radius:r, segments:32 }), translate([r*0.38, r*0.12], circle({ radius:r*0.82, segments:32 })));
  const ext = (g2) => translate([0, 0, -4], extrudeLinear({ height: 8 }, g2));
  const shoot = union(star2(6), ccwPoly([[-4,2.4],[-4,-2.4],[-36,0]]), ccwPoly([[-3,7.6],[-3,4.4],[-22,6]]), ccwPoly([[-3,-4.4],[-3,-7.6],[-17,-6]]));
  const items = [{ s: 70, phi: 1.3, shape: ext(shoot), rot: 0.65, keep: 20 }];
  [[34, 0.2, 10], [52, 2.7, 12], [64, 4.9, 9], [82, 0.5, 11], [94, 3.4, 9], [100, 5.8, 10]]
    .forEach(([s, phi, r]) => items.push({ s, phi, shape: ext(moon2(r)), rot: 0.5 + rnd(), keep: r + 2 }));
  for (let s = 14, row = 0; s < L - 8; s += 11, row++) { const P = at(s), n = Math.max(4, Math.floor(2*Math.PI*P.r / 14));
    for (let k=0; k<n; k++) { const phi = (k + 0.5*(row%2) + (rnd()-0.5)*0.45)*TAU/n, s2 = s + (rnd()-0.5)*4, sz = 2.8 + rnd()*2.4;
      if (items.some(m => m.keep && Math.hypot(m.s - s2, (((m.phi - phi + Math.PI) % TAU + TAU) % TAU - Math.PI)*P.r) < m.keep + sz + 3)) continue;
      if (rnd() < 0.15) continue; items.push({ s: s2, phi, shape: ext(star2(sz)), rot: (rnd()-0.5)*0.8 }); } }
  return subtract(revolveCut(ccwPoly(shellProfile(D, outer, 1.6, false)), placeCutters(at, items), 12, 14), domeLidCuts(D));
}

// ---- 3. POLICE CAR (generic toy car, not a licensed model), 88 x 52 x 64 mm, rounded. The car stands on the cover face:
// wheels and the body edge sit on the base level (z = Lt), the underside is open, a thin 45° cone inside joins the
// bayonet tube to the body walls. It prints UPSIDE DOWN (roof on the bed, light bar as the two feet, bayonet tube
// pointing up, nothing hangs in the air); the STL is already in that pose.
function policeCar(D) {
  const g = domeGeo(D), W = 1.6, z0 = g.Lt;
  const slab = (lx, wy, z, rr) => translate([0, 0, z], extrudeLinear({ height: 0.2 }, roundedRectangle({ size:[lx, wy], roundRadius: Math.max(1, rr), segments: 24 })));
  const body = (d) => union(
    hull(slab(88 - 2*d, 50 - 2*d, d ? z0 - 3 : z0, 14 - d), slab(88 - 2*d, 50 - 2*d, 28 - d, 14 - d), slab(86 - 2*d, 48 - 2*d, 33 - d, 13 - d), slab(76 - 2*d, 44 - 2*d, 38 - d, 12 - d)),
    hull(slab(62 - 2*d, 44 - 2*d, 36 - d, 11 - d), slab(54 - 2*d, 38 - 2*d, 47 - d, 10 - d), slab(32 - 2*d, 16 - 2*d, 58 - d, 6 - d)));
  const outerSolid = body(0), shell = subtract(outerSolid, body(W));
  const foot = extrudeRotate({ segments:96 }, ccwPoly([[D.boreR, 0], [g.tubeOR, 0], [g.tubeOR, g.Lt - (BAYO.cs + BAYO.clr)], [g.gOR, g.gz + 0.1], [D.boreR, g.gz + 0.1]]));
  const cone = intersect(extrudeRotate({ segments:96 }, ccwPoly([[22.24, g.gz], [g.gOR, g.gz], [52, g.gz + 27.5], [49.74, g.gz + 27.5]])), outerSolid);
  const wheel = (x, y) => translate([x, y, z0 + 11], rotate([Math.PI/2, 0, 0], rotate([0, 0, Math.PI/8], cylinder({ radius:11.9, height:5, segments:8 }))));
  const lamp = (y) => translate([43.5, y, 20], sphere({ radius:3.6, segments:14 }));
  const parts = [shell, cone, foot, wheel(28, 27.5), wheel(-28, 27.5), wheel(28, -27.5), wheel(-28, -27.5), lamp(14), lamp(-14),
    translate([8, 0, 61], cuboid({ size:[14, 16, 6] })), translate([-8, 0, 61], cuboid({ size:[14, 16, 6] }))];   // light bar over the whole roof (paint red / blue); it is the car's foot on the bed
  const car = subtract(union(...parts), domeLidCuts(D));
  return translate([0, 0, 64], rotate([Math.PI, 0, 0], car));
}

// ---- 4. HERO LAMP (three prints): the HEAD hood on the bayonet (the 16x is the face), a FACE PLATE (diffuser,
// print flat, thin white) and the BODY with a neck cradle. The cradle is sized for the generated 16x box:
// HERO.boxW is an ASSUMPTION (box width) - measure the real box and change it.
const HERO = { boxW:54, clr:0.3 };
function heroHead(D) {
  const g = domeGeo(D), outer = [[g.gOR, g.gz], [36, 18.3], [36, 34]], low = offsetPoly([[g.gOR, g.gz], [36, 18.3], [36, 31]], -3.6);
  const prof = [...shadeFootPts(D).slice(0, 3), ...outer, [34.4, 34], [34.4, 31], [32.4, 31], ...low.slice().reverse(), [D.boreR, g.gz]];
  return subtract(extrudeRotate({ segments:96 }, ccwPoly(prof)), domeLidCuts(D));
}
function heroFace() {
  const bumps = [0,1,2,3,4,5].map(k => rotate([0, 0, k*Math.PI/3], translate([34.15, 0, 0.6], cuboid({ size:[0.5, 3, 1.2] }))));
  return union(translate([0, 0, 0.6], cylinder({ radius:34.15, height:1.2, segments:96 })), ...bumps);
}
function heroBody() {
  const slab = (lx, wy, z) => translate([0, 0, z], cuboid({ size:[lx, wy, 0.1] }));
  const parts = [];
  for (const sx of [-1, 1]) {
    parts.push(translate([sx*15, -3, 6], cuboid({ size:[26, 36, 12] })));                      // boots
    parts.push(translate([sx*12, 0, 27], cuboid({ size:[18, 20, 30] })));                      // legs
  }
  parts.push(hull(slab(44, 30, 42), slab(62, 30, 84)));                                        // torso (V shape)
  parts.push(translate([0, 0, 50.5], cuboid({ size:[51, 33, 5] })));                           // belt
  const arm = rotate([Math.PI/2, 0, 0], translate([0, 0, -7], extrudeLinear({ height: 14 }, ccwPoly([[27,84],[41,80],[41,58],[36,50],[25.5,60.5]]))));
  parts.push(arm, mirror({ normal:[1,0,0] }, arm));
  const bolt = ccwPoly([[4,10],[-6,-1],[0,-1],[-4,-10],[6,2],[0,2]].map(p => [p[0]*1.3, p[1]*1.3]));
  parts.push(translate([0, -14.5, 66], rotate([Math.PI/2, 0, 0], extrudeLinear({ height: 2 }, bolt))));   // lightning bolt on the chest
  const bw = HERO.boxW + 2*HERO.clr;
  const cradle = subtract(translate([0, 0, 100], cuboid({ size:[bw + 7.4, 32, 28] })), translate([0, -3, 105], cuboid({ size:[bw, 28, 26] })));   // pocket floor z 92, open to the front and the top
  parts.push(hull(slab(62, 30, 84), slab(bw + 7.4, 30, 86)), cradle);
  return union(...parts);
}

// ASSEMBLED hero (preview only, not for printing): the housing box (54 x 54 x 25, assumed) stands in the cradle with
// its bayonet face to the front (-y); the head hood twists onto that face; the face plate drops into the hood.
function heroAssembled(D) {
  const g = domeGeo(D), frontY = -16, boxC = 92 + HERO.boxW/2;
  const toBox = (solid) => translate([0, frontY + g.Lt, boxC], rotate([Math.PI/2, 0, 0], solid));   // hood z axis -> -y, face at y = frontY
  return [toBox(heroHead(D)), toBox(translate([0, 0, 31], heroFace())), heroBody()];
}

// Drop every piece that is not connected to the biggest one (loose slivers left by boolean cuts): union-find over
// the polygons' shared vertices; keeps the component with the most polygons.
function keepLargestPart(g) {
  const polys = geom3.toPolygons(g), par = polys.map((_, i) => i), find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  const vk = (v) => Math.round(v[0]*1000) + ',' + Math.round(v[1]*1000) + ',' + Math.round(v[2]*1000), seen = new Map();
  polys.forEach((p, i) => { const V = p.vertices.map(vk);               // join polygons that share an EDGE (touching at a corner only is not connected)
    for (let j=0; j<V.length; j++) { const a = V[j], b = V[(j+1) % V.length], k = a < b ? a + '|' + b : b + '|' + a;
      if (seen.has(k)) par[find(i)] = find(seen.get(k)); else seen.set(k, i); } });
  const cnt = new Map(); polys.forEach((_, i) => { const r = find(i); cnt.set(r, (cnt.get(r) || 0) + 1); });
  let best = -1, bc = 0; for (const [r, c] of cnt) if (c > bc) { best = r; bc = c; }
  return geom3.create(polys.filter((_, i) => find(i) === best));
}

// ---- 5. RED EGG: egg-shaped shell with an organic Voronoi lattice (cells shrunk by a 2.6 mm web).
function eggLid(D, noCut) {
  const g = domeGeo(D), zc = 52, Rm = 36, hu = 48, hd = 70, outer = [];
  for (let z = g.gz; z <= zc + hu - 0.5; z += 1) {
    const E = Rm*Math.sqrt(Math.max(0, 1 - ((z - zc)/(z < zc ? hd : hu))**2)), r = Math.min(g.gOR + (z - g.gz), E), prev = outer[outer.length-1];
    outer.push([r, z]); if (prev && z > zc && (prev[0] - r) > 1.0) break; }          // above the widest point: stop where the wall reaches 45°
  const t = outer[outer.length-1]; outer.push([6, t[1] + (t[0] - 6)]);                 // then a 45° cone to a small flat top
  const at = polyAt(outer), cut = noCut ? [] : voronoiCutters(at, 14, arcTo(outer, 1e9) - 19, 12, 2.6, 8, 11);
  return keepLargestPart(subtract(revolveCut(ccwPoly(shellProfile(D, outer, 2.2, true)), cut, 12, 14), domeLidCuts(D)));
}

// A shallow engraved-text solid for one label, positioned over its reserved strip on the top cover.
// Uses the built-in single-stroke vector font; each stroke is expanded to a groove of width strokeW.
function labelEngraving(l, H, flipX) {
  if (!l.text || !l.text.trim()) return null;
  const s = labelStripWorld(l); if (!s) return null;
  const wcx=(s.x0+s.x1)/2, wcy=(s.y0+s.y1)/2;
  const availLen = (s.horizontal ? s.x1-s.x0 : s.y1-s.y0) - 3;      // along the edge
  const availDep = (s.horizontal ? s.y1-s.y0 : s.x1-s.x0) - 2.5;    // across the strip
  const fh = Math.max(2, Math.min(l.size, availDep));
  let segs; try { segs = vectorText({ height:fh, xOffset:0, yOffset:0 }, l.text); } catch(_) { return null; }
  if (!segs || !segs.length) return null;
  let minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9;
  for (const seg of segs) for (const pt of seg) { minx=Math.min(minx,pt[0]);maxx=Math.max(maxx,pt[0]);miny=Math.min(miny,pt[1]);maxy=Math.max(maxy,pt[1]); }
  const tw=maxx-minx, cx=(minx+maxx)/2, cy=(miny+maxy)/2, sc = (tw>availLen && tw>0) ? availLen/tw : 1;
  // groove width MUST scale with the text: a fixed width on shrunk-to-fit text bloats the strokes until
  // they overlap into a non-manifold blob ("geometry is not closed"). Keep it proportional to sc.
  const depth = 0.8, sw = 1.3*sc, strokes = [];                    // depth 0.8 + wide stroke = bolder, more readable
  if (sw < 0.15) return null;                                       // too small to engrave meaningfully
  for (const seg of segs) {
    let pts = seg.map(pt => { let lx=(pt[0]-cx)*sc, ly=(pt[1]-cy)*sc;
      if (!s.horizontal) { const t=lx; lx=-ly; ly=t; }              // rotate 90° for E/W edges
      // flipX mirrors the text in world X for the PRINT layout: the top cover prints face-down, so the
      // engraving is on the bed side and would otherwise read right-to-left once the part is flipped up.
      return [flipX ? wcx-lx : wcx+lx, wcy+ly]; });
    pts = pts.filter((p,i)=> i===0 || Math.hypot(p[0]-pts[i-1][0], p[1]-pts[i-1][1]) > 1e-3);   // drop coincident points
    if (pts.length < 2) { if (pts.length===1) pts = [pts[0], [pts[0][0]+0.02, pts[0][1]]]; else continue; }
    strokes.push(expand({ delta:sw/2, corners:'round', segments:8 }, path2.fromPoints({closed:false}, pts)));
  }
  // Extrude each stroke to its own prism and union in 3D. A 2D union of many overlapping rounded stroke
  // outlines is fragile (it can produce an un-closed outline -> "geometry is not closed"); 3D union of
  // simple prisms is robust. Guard each stroke so one bad glyph stroke can't take out the whole label.
  const solids = [];
  for (const st of strokes) { try { solids.push(extrudeLinear({ height: depth+0.5 }, st)); } catch(_) {} }
  if (!solids.length) return null;
  const text3d = solids.length>1 ? union(...solids) : solids[0];
  return translate([0,0, H-depth], text3d);
}

// The noknok logo debossed into the top cover on tile (gx,gy). Built from the flattened LOGO contours
// (union of the letter outlines, minus the two 'o' counters). Returns a solid to SUBTRACT from `front`.
// flipX mirrors it in world X for the PRINT build (top cover prints face-down), same as the labels.
// lo = { gx, gy, kind, rot }: kind picks the field size and the mark (square or one-line wordmark, LOGO_KINDS).
function logoEngraving(lo, H, flipX) {
  const LOGO = logoKindOf(lo).wordmark ? LOGO_H : LOGO_SQ, [w] = logoDims(lo), mx = (lo.gx + w/2)*GRID;
  const map = (p) => { const q = logoXY(lo, p); return flipX ? [2*mx - q[0], q[1]] : q; };   // normalized (±0.5) -> world
  // build a clean, counter-clockwise polygon from a contour: map -> world, drop coincident + closing dup,
  // then force CCW (the y-flip in the baked data and the print-mirror both flip winding, so normalise here).
  const poly = (c) => {
    let pts = c.map(map).filter((p,i,a) => i===0 || Math.hypot(p[0]-a[i-1][0], p[1]-a[i-1][1]) > 1e-3);
    if (pts.length>2 && Math.hypot(pts[0][0]-pts[pts.length-1][0], pts[0][1]-pts[pts.length-1][1]) < 1e-3) pts = pts.slice(0,-1);
    let ar=0; for (let i=0;i<pts.length;i++){ const j=(i+1)%pts.length; ar += pts[i][0]*pts[j][1]-pts[j][0]*pts[i][1]; }
    if (ar < 0) pts.reverse();
    return polygon({ points: pts });
  };
  const outers = [];
  LOGO.contours.forEach((c, i) => { if (LOGO.holes.includes(i)) return;
    try { outers.push(extrudeLinear({ height: LOGO_DEPTH+0.6 }, poly(c))); } catch(_) {} });
  if (!outers.length) return null;
  let ink = outers.length>1 ? union(...outers) : outers[0];
  for (const i of LOGO.holes) {                                    // carve the 'o' counters back out
    try { ink = subtract(ink, extrudeLinear({ height: LOGO_DEPTH+1.2 }, poly(LOGO.contours[i]))); } catch(_) {}
  }
  return translate([0,0, H-LOGO_DEPTH], ink);
}

// A cable retainer that rises from the bottom cover in an empty tile — a MUSHROOM (solid of revolution):
// a wide base (strong root + bed adhesion), a strong stem, and a thick cap whose lip catches a cable
// wrapped/tucked around the stem. Radially symmetric, so no orientation is needed. It prints WITHOUT
// support: every angle is gradual — the base narrows going up (self-supporting), the stem is vertical, and
// the only overhang is the cap's underside, a ~45° cone. It's an ASSEMBLY AID (hold cable slack while you
// close the box); the cable can be looser afterwards. Profile points are [radius, height] (mm above plate).
const MUSH = { baseR:4.0, stemR:1.9, capR:3.6, baseH:1.3, stemTop:5.0, capUnder:6.7, capRim:7.9, domeR:2.2, domeZ:8.6, apex:8.8 };
function cableHook(h, z0) {
  const { x:cx, y:cy } = hookCentre(h), m=MUSH;
  // right-half silhouette (r>=0), revolved 360°. Order: base bottom -> up the outside -> over the cap -> axis.
  const prof = polygon({ points: [
    [0,0], [m.baseR,0], [m.stemR,m.baseH], [m.stemR,m.stemTop],   // wide base narrowing to the stem, then straight stem
    [m.capR,m.capUnder], [m.capR,m.capRim],                        // cap: ~45° underside flare, then a thick vertical rim
    [m.domeR,m.domeZ], [0,m.apex] ] });                            // rounded top back to the axis
  const mush = extrudeRotate({ segments:40 }, prof);               // full revolution -> solid mushroom on the Z axis
  return translate([cx, cy, z0-0.4], mush);                        // sink the base 0.4 mm into the plate to fuse it
}

// --- box-joining features: geometry helpers (all fuse to the FRONT cover, which carries the walls) ---
// world frame of a wall segment: outward normal, tangent, wall midpoint, outer wall face point.
function wallFrame(key) {             // key = a wall feature (its SPAN segments), centred on featMid()
  const side = key.split(',')[2], on = { N:[0,1], S:[0,-1], E:[1,0], W:[-1,0] }[side], tan = [-on[1], on[0]];
  const wm = featMid(key);
  const outFace = { x: wm.x + on[0]*(WALL_GAP+BOX.wallT), y: wm.y + on[1]*(WALL_GAP+BOX.wallT) };
  return { on, tan, wm, outFace, alongY:(side==='E'||side==='W') };
}
// dovetail trapezoid (geom2) at a wall face: narrow neck (nw) at the wall widening to tip (tw) over depth
// dp. Points OUTWARD from the wall for the male rail; INWARD (into the box) for the female groove cutter.
function dovetailPoly(f, nw, tw, dp, inward) {
  const s = inward ? -1 : 1, { on, tan, outFace } = f;
  const base = [ outFace.x - on[0]*0.6*s, outFace.y - on[1]*0.6*s ];   // 0.6 mm overlap into material for a clean weld/cut
  const tipC = [ outFace.x + on[0]*dp*s,  outFace.y + on[1]*dp*s ];
  const P = (c,w) => [ c[0]+tan[0]*w, c[1]+tan[1]*w ];
  let pts = [ P(base,-nw/2), P(tipC,-tw/2), P(tipC,tw/2), P(base,nw/2) ];
  // Keep the outline counter-clockwise. Mirroring for the inward (female) case flips the winding, which
  // makes the extruded cutter malformed so the subtract eats the WHOLE top cover (not just the groove).
  let a = 0; for (let i=0; i<pts.length; i++) { const j=(i+1)%pts.length; a += pts[i][0]*pts[j][1] - pts[j][0]*pts[i][1]; }
  if (a < 0) pts.reverse();
  return polygon({ points: pts });
}

// Locating peg with 3 vertical CRUSH RIBS (Christopher 2026-10-30: boards should stay put on the bottom
// cover's posts while the next module is wired in). The ribs reach r 1.35 in the r 1.25 (dia 2.5) hole =
// ~0.10 mm interference: press the board on, friction holds it, it still pulls off by hand (2026-11-05:
// eased from 0.15 mm, boards were too hard to push on; at 1.10 -> 1.05; PRINT-CONFIRMED 2026-11-17: fits well). They stop
// PEG_RIB.lead below the peg top so the hole starts over the plain peg. Not a mushroom head: a dia 2.5 hole
// leaves no room for a split snap peg that survives in PLA, and a head above the PCB would hit the front post.
const PEG_RIB = { r:0.3, at:1.05, lead:0.4 };
// Post and peg for a hole: noknok's 2.5 mm hole uses the print-confirmed BOX / PEG_RIB values; a third-party board
// with bigger holes (3.2 / 3.3 mm) gets the same fit scaled to its hole, and a post that still has a shoulder.
function holeFit(dia) {
  if (!dia || dia === 2.5) return { postR:BOX.postR, pegR:BOX.pegR, ribAt:PEG_RIB.at };
  return { postR:Math.max(BOX.postR, dia/2 + 1.1), pegR:dia/2 - 0.10, ribAt:dia/2 - 0.20 };
}
function gripPeg(x, y, zc, dia) {
  const { pegLen } = BOX, { pegR, ribAt } = holeFit(dia), ribH = pegLen - PEG_RIB.lead, z0 = zc - pegLen/2;
  const parts = [cylinder({ radius:pegR, height:pegLen, segments:16, center:[x, y, zc] })];
  for (let k = 0; k < 3; k++) { const a = k * TAU / 3;
    parts.push(cylinder({ radius:PEG_RIB.r, height:ribH, segments:10,
      center:[x + ribAt*Math.cos(a), y + ribAt*Math.sin(a), z0 + ribH/2] })); }
  return union(...parts);
}
// KEEP THE PAGE RESPONSIVE (Christopher 2026-11-17: big boxes made Chrome say "page not responding").
// The build is one long chain of CSG steps on the main thread; a browser flags the page as hung when it
// cannot answer input for several seconds, and a web page cannot extend that timeout. So the build is
// async and calls breathe() between steps: every ~40 ms it hands control back to the browser for a moment.
let _lastBreath = 0;
async function breathe() {
  const t = performance.now();
  if (t - _lastBreath > 40) { await new Promise(r => setTimeout(r, 0)); _lastBreath = performance.now(); }
}
// BOARD KEEP-OUT for the latch arms (Christopher 2026-11-17: a low PicoHub could not be pressed onto its
// posts, its edge landed on the latch arm's flared foot). The volume a PCB sweeps through on its way down
// onto its posts: its outline (round, `board`, or the tile) + clr, from just under the PCB up to the lid.
// The latch arm is clipped by it, so only the foot's flare is trimmed (the thin arm reaches 1.55 mm in,
// a board edge sits WALL_GAP = 2 mm from the wall). Boards that sit above the arm are not touched at all.
function boardKeepout(p, H, clr) {
  const m = modOf(p), pcbBackZ = (H - BOX.frontT) - m.clearance_top - m.pcb, z0 = pcbBackZ - clr;
  let fp2d;
  if (m.round) { const c = loc(p, m.round.x, m.round.y); fp2d = circle({ radius: m.round.d/2 + clr, segments:48, center:[c.x, c.y] }); }
  else { const b = m.board || { x:0, y:0, w:m.w, h:m.h }, a = loc(p, b.x, b.y), c = loc(p, b.x + b.w, b.y + b.h);
    fp2d = rectangle({ size:[Math.abs(c.x - a.x) + 2*clr, Math.abs(c.y - a.y) + 2*clr], center:[(a.x + c.x)/2, (a.y + c.y)/2] }); }
  return translate([0, 0, z0], extrudeLinear({ height: H - z0 + 1 }, fp2d));
}
// EDGE ROUNDING (Christopher 2026-12-04: the square box looked too much like a box). One user value
// edgeR (0..EDGE.max) rounds the box's UPRIGHT outer corners with that radius; the inner cavity corners
// get edgeR - wallT, so the wall stays 1.5 mm thick all the way round. The FRONT face's top edge and the
// BACK face's bottom edge get a smaller round, faceEdgeOf(edgeR) <= EDGE.faceMax, because the plates are
// only 1.2 / 2.0 mm thick. Limits: a latch window starts 5.1 mm from an outer corner (corner tile), so
// EDGE.max 5 keeps every latch, USB-C notch and dovetail rail on the straight part of the wall.
// Only CONVEX corners are rounded; inside corners of an L-shaped box stay sharp (no wall-thickness risk).
// Face edges print as the FIRST layers (both covers print face-down), so the profile is a quarter round
// that turns into a short 45 deg chamfer where it meets the face: no layer overhangs more than 45 deg.
const EDGE = { max:5, faceMax:1.5, steps:8 };
function roundConvex(g, r) {                       // round every convex corner of a 2D outline with radius r
  return r > 0.05 ? offset({ delta:r, corners:'round', segments:64 }, offset({ delta:-r, corners:'edge' }, g)) : g;
}
const faceEdgeOf = (r) => Math.min(EDGE.faceMax, 0.8*r);
function edgeInset(t, e) {                         // inset of the outline at distance t (0..e) toward the face
  const t0 = e/Math.SQRT2;                         // here the round reaches 45 deg; from here on a straight 45 deg chamfer
  return t <= t0 ? e - Math.sqrt(Math.max(0, e*e - t*t)) : (e - t0) + (t - t0);
}
function insetRing(pts, d) {                       // move each vertex of a CCW ring inward by d (mitred)
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i-1+n)%n], b = pts[(i+1)%n];
    const e1 = [p[0]-a[0], p[1]-a[1]], e2 = [b[0]-p[0], b[1]-p[1]];
    const l1 = Math.hypot(e1[0], e1[1]) || 1, l2 = Math.hypot(e2[0], e2[1]) || 1;
    const n1 = [-e1[1]/l1, e1[0]/l1], n2 = [-e2[1]/l2, e2[0]/l2];
    const k = 1 + n1[0]*n2[0] + n1[1]*n2[1];
    const m = k > 0.2 ? [(n1[0]+n2[0])/k, (n1[1]+n2[1])/k] : [n1[0]+n2[0], n1[1]+n2[1]];
    return [p[0] + d*m[0], p[1] + d*m[1]];
  });
}
// A solid slab of outline foot2d from z0 to z1 whose face edge (top if `top`, else bottom) is rounded by e.
// Built as ONE loft of inset copies of the outline (no CSG union, so no seam). A box outline with a hole
// in it (a ring of cells) falls back to a plain square edge.
function roundedSlab(foot2d, z0, z1, e, top) {
  const outs = geom2.toOutlines(foot2d);
  if (!(e > 0.05) || outs.length !== 1) return translate([0,0,z0], extrudeLinear({ height:z1-z0 }, foot2d));
  let ring = outs[0];
  { let a = 0; for (let i=0; i<ring.length; i++) { const j=(i+1)%ring.length; a += ring[i][0]*ring[j][1]-ring[j][0]*ring[i][1]; }
    if (a < 0) ring = ring.slice().reverse(); }
  const N = EDGE.steps, t = (k) => k/N*e, layers = [];
  if (top) { layers.push([z0, 0]); for (let k=0; k<=N; k++) layers.push([z1-e+t(k), edgeInset(t(k), e)]); }
  else     { for (let k=N; k>=0; k--) layers.push([z0+e-t(k), edgeInset(t(k), e)]); layers.push([z1, 0]); }
  const rings = layers.map(([z, d]) => insetRing(ring, d).map(p => [p[0], p[1], z]));
  return extrudeFromSlices({ numberOfSlices: rings.length, capStart:true, capEnd:true, close:false,
    callback: (prog, i) => slice.fromPoints(rings[i]) }, slice.fromPoints(rings[0]));
}
// Build the box from the current layout (ASSEMBLED orientation). Returns { front, back, H, xMax };
// printLayout() turns that into the print layout, so generate() builds the geometry only once.
async function buildBox() {
  const { frontT, backT, wallT, socketR } = BOX;
  const stacks = placed.map(p => { const m=modOf(p); return m.clearance_top + m.pcb + m.clearance_bottom; });
  // SEAT lifts even the TALLEST board off the floor, so its JST-socket support columns stay a
  // printable height (otherwise a socket whose body nearly fills clearance_bottom rests ~on the floor
  // and the column would be ~0). +5 keeps cable space for shorter boards.
  // Boards with all connectors on TOP (connTop, the PicoHub) have no sockets or cables underneath, so they
  // need neither: their back posts are just clearance_bottom (print 2026-10-30: the columns were too tall).
  const SEAT = 1.2;
  const under = placed.filter(p => !modOf(p).connTop).map(stackOf);
  const interior = Math.max(...placed.map(p => stackOf(p) + (modOf(p).connTop ? 0 : SEAT)),
                            under.length ? Math.min(...under) + 5 : 0);
  const H = frontT + backT + interior;

  const cells = [...region].map(c => c.split(',').map(Number));
  // cavity = the module cells inflated by WALL_GAP so a module isn't jammed against the outer wall.
  // The wall is added OUTSIDE the cavity; wall-relative features (cable slot, latch) shift out to meet it.
  const inner2d = union(...cells.map(([gx,gy]) => rectangle({ size:[GRID,GRID], center:[(gx+0.5)*GRID,(gy+0.5)*GRID] })));
  const cavSq = offset({ delta: WALL_GAP, corners:'edge' }, inner2d);
  const er = Math.max(0, Math.min(EDGE.max, +edgeR || 0)), fe = faceEdgeOf(er);   // edge rounding, see EDGE
  const foot2d = roundConvex(offset({ delta: wallT, corners:'edge' }, cavSq), er);
  const cavity2d = roundConvex(cavSq, Math.max(0, er - wallT));                   // concentric: wall stays wallT

  // FRONT cover = perimeter walls (backT..H) + front plate (H-frontT..H)
  let front = subtract(
    roundedSlab(foot2d, backT, H, fe, true),
    translate([0,0,backT], extrudeLinear({ height: (H-frontT)-backT }, cavity2d)));
  for (const p of placed) { const c = topCut(p, H); if (c) front = subtract(front, c); await breathe(); }   // payload openings
  for (const key of holes) {                                                // USB-C cable slots
    if (inner.has(key)) continue;                                           // a notch in an INNER wall: see innerWalls below
    await breathe();
    const [ , , s] = key.split(','); const alongY = (s==='E'||s==='W');
    const on = { N:[0,1], S:[0,-1], E:[1,0], W:[-1,0] }[s];                  // outward normal
    const wm = featMid(key), mid = { x: wm.x + on[0]*WALL_GAP, y: wm.y + on[1]*WALL_GAP };  // out to the wall
    // A TOP-side USB-C (PicoHub) sits ~14 mm up, far above the low cable notch below. There the slot is a
    // PLUG opening instead: centred on the socket, open from the seam up to the plug's top edge, so the
    // cable plugs in from outside. (Prints fine: the cover prints face-down, so the notch's end is a floor.)
    const tp = topUsbFacing(key, H);
    if (tp) {
      const ox = alongY ? mid.x : tp.x, oy = alongY ? tp.y : mid.y, z0 = backT - 1.4, z1 = tp.z + USBC_PLUG.h/2;
      front = subtract(front, cuboid({ size: alongY ? [wallT+6, USBC_PLUG.w, z1-z0] : [USBC_PLUG.w, wallT+6, z1-z0],
        center:[ox, oy, (z0+z1)/2] }));
      continue;
    }
    // Open U-notch cut DOWN from the wall's free (parting-line) rim: the plug is fitted to the module
    // before assembly, so only the bare cable needs room. Lay the cable into the slot from the top,
    // then close the covers — no threading a whole plug through a hole.
    const slotW = 5;                                                        // cable width, not plug
    const slotTop = backT + Math.min(6, (H-frontT-backT) - 1);              // rounded closed top of the U
    const capZ = slotTop - slotW/2, openBottom = backT - 1.4;               // openBottom < backT => fully open at the rim
    const rh = capZ - openBottom;
    const rect = alongY ? cuboid({ size:[wallT+6, slotW, rh] }) : cuboid({ size:[slotW, wallT+6, rh] });
    front = subtract(front, translate([mid.x, mid.y, (openBottom+capZ)/2], rect));
    const cap = alongY ? rotate([0,Math.PI/2,0], cylinder({ radius:slotW/2, height:wallT+6, segments:24 }))
                       : rotate([Math.PI/2,0,0], cylinder({ radius:slotW/2, height:wallT+6, segments:24 }));
    front = subtract(front, translate([mid.x, mid.y, capZ], cap));          // round the closed top
  }
  // BACK cover = back plate (0..backT)
  let back = roundedSlab(foot2d, 0, backT, fe, false);

  // per-module M2.5 columns — these ONLY clamp the PCB (front post presses the front, back post
  // presses the back, a peg locates the board through the hole). They do NOT join the covers, so
  // nothing internal is trapped. pcbFrontZ is set so the payload reaches the front plate.
  for (const p of placed) { const m = modOf(p); await breathe();
    const pcbFrontZ = (H-frontT) - m.clearance_top, pcbBackZ = pcbFrontZ - m.pcb;
    const frontLen = (H-frontT) - pcbFrontZ, backLen = Math.max(0.4, pcbBackZ - backT);
    for (const [hx,hy,dia,frontPost] of m.holes) { const w = loc(p,hx,hy), { postR } = holeFit(dia); await breathe();
      // short locating peg — only as long as the PCB is thick (pegLen), centred in the board so it
      // fills the M2.5 hole and locates the board without protruding into the opposite post. A short
      // peg pulls straight back out on disassembly instead of snapping off.
      const pegZ = pcbFrontZ - m.pcb/2;   // PCB mid-plane
      const blocked = frontPost === false || holeInOpening(m, hx, hy, postR);   // a part next to the hole, or a front post here would jut into the payload opening
      if (frontLen > 0.3 && !blocked) {
        // front post presses the PCB front, back post presses the back. The locating peg goes on the BACK
        // post — the PCB rests on the back cover, so the pin should locate it there (the front post just
        // clamps down onto it). Previously the peg was on the front, leaving the back columns pin-less.
        front = union(front,
          cylinder({ radius:postR, height:frontLen, segments:24, center:[w.x,w.y, pcbFrontZ + frontLen/2] }));
        back = union(back,
          cylinder({ radius:postR, height:backLen, segments:24, center:[w.x,w.y, backT + backLen/2] }),
          gripPeg(w.x, w.y, pegZ, dia));
      } else {
        // flush payload, OR the hole sits under the opening -> no front post; hold from the back only
        // (peg rides on the back post). Recessed boards are also clamped by the collar added below.
        back = union(back,
          cylinder({ radius:postR, height:backLen, segments:24, center:[w.x,w.y, backT + backLen/2] }),
          gripPeg(w.x, w.y, pegZ, dia));
      }
    }
    // recessed board with mount holes under the opening: retain it with a collar (well-wall) around
    // the payload opening instead of posts that would block it. (Skip for dome_mount — the board is
    // smaller than the big opening, so a collar can't reach it; it rests on the back posts.)
    if (m.top.type === 'well') front = union(front, keycapWell(p, m, H, pcbFrontZ));   // sunk LED Button
    else if (frontLen > 1.0 && m.top.type !== 'dome_mount' && m.holes.some(([hx,hy]) => holeInOpening(m, hx, hy))) {
      const collar = recessCollar(p, m, H, pcbFrontZ);
      if (collar) front = union(front, collar);
    }
    // extra support columns under the JST-SH sockets (the corners with no M2.5 hole). They rise from
    // the back cover to just under the socket body (2.95 mm above the PCB back), so the plastic socket
    // takes the load and the board is braced at all four corners.
    // SHIELD: a ring from the front plate down to just above the PCB around an air grille (TMP102), so the sensor
    // sees room air and not the warm air inside the box. It never touches the board.
    if (m.top.shield) { const f = m.top, c = loc(p, f.x, f.y), z0 = pcbFrontZ + f.shield.gap;
      front = union(front, translate([c.x, c.y, z0], extrudeLinear({ height: (H-frontT) - z0 },
        subtract(circle({ radius:f.dia/2 + f.shield.wall, segments:48 }), circle({ radius:f.dia/2, segments:48 }))))); }
    for (const [ , cx, cy, kind, , support] of m.conn || []) {
      if (kind === 'usb' || m.connTop || support === false) continue;          // USB-C, or sockets on the top side: no support column
      const w = loc(p, cx, cy), topZ = pcbBackZ - SOCKET_H, h = topZ - backT;
      if (h > 0.5) back = union(back, cylinder({ radius:socketR, height:h, segments:20, center:[w.x, w.y, backT + h/2] }));
    }
  }

  // user-placed cable hooks rise from the bottom cover in empty tiles
  for (const h of hooks) { back = union(back, cableHook(h, backT)); await breathe(); }

  // LOCATING WALL (Christopher, 2026-10-03): a low 1.4 mm wall around the bottom cover's edge that drops
  // INSIDE the top cover's walls (0.25 mm clearance). It self-centres the halves, stiffens the flat
  // bottom plate, closes the light/cable gap at the seam. Interrupted wherever a wall feature needs the
  // seam: the latch arms, the USB-C cable notches, the cable openings and the female dovetail bosses.
  { const LW = BOX.locWall;
    // Inset the SQUARE cavity and round each ring on its own (concentric with the wall). Insetting the rounded
    // cavity2d by more than its corner radius turns the corner inside out: at edgeR 3 (cavity radius 1.5 < 1.65)
    // that broken rim made the union drop half the bottom plate (2026-12-04, Smart Lamp Mini print view).
    const ri = Math.max(0, er - wallT);
    let rim = subtract(roundConvex(offset({ delta: -LW.clr, corners:'edge' }, cavSq), Math.max(0, ri - LW.clr)),
                       roundConvex(offset({ delta: -(LW.clr + LW.t), corners:'edge' }, cavSq), Math.max(0, ri - LW.clr - LW.t)));
    rim = translate([0,0,backT], extrudeLinear({ height: LW.h }, rim));
    const gap = (key, w) => { const f = wallFrame(key);
      const c = { x: f.wm.x + f.on[0]*(WALL_GAP - 2), y: f.wm.y + f.on[1]*(WALL_GAP - 2) };   // straddles the rim, inside the wall
      rim = subtract(rim, cuboid({ size: f.alongY ? [6, w, 3*LW.h] : [w, 6, 3*LW.h], center:[c.x, c.y, backT + LW.h/2] })); };
    for (const k of latches)  gap(k, 6 + 3);          // arm width + room to flex
    for (const k of holes)    if (!inner.has(k)) gap(k, 5 + 2);    // cable notch (slotW 5)
    for (const k of openings) if (!inner.has(k)) gap(k, SPAN*GRID);   // the whole feature length is open there
    for (const k of dtFemale) gap(k, SPAN*GRID);      // the boss fills those cells down to the floor
    for (const s of innerWallSegs()) for (const e of s.ends) if (e.toWall) {   // an inner wall runs out to the outer wall over the rim
      const w = INNER.t + 2*0.3, L = WALL_GAP + 1.5, cx = e.x + e.dir[0]*L/2, cy = e.y + e.dir[1]*L/2;
      rim = subtract(rim, cuboid({ size: s.alongY ? [w, L + 1, 3*LW.h] : [L + 1, w, 3*LW.h], center:[cx, cy, backT + LW.h/2] })); }
    back = union(back, rim); await breathe(); }

  // cover-to-cover JOIN — flexing latches on the walls the USER picked: a spring arm on the back
  // cover clicks a detent into a window in the front-cover wall. Press the detent through the
  // window from OUTSIDE to release, so the box opens (nothing internal is trapped).
  { const IN = { E:[-1,0], W:[1,0], N:[0,-1], S:[0,1] };
    const zDet = backT + Math.min(4.0, (H-frontT-backT)*0.42);   // detent lower -> shorter, stiffer arm
    const keep = latches.size ? union(...placed.map(p => boardKeepout(p, H, 0.3))) : null;   // see boardKeepout()
    for (const key of latches) {
      if (H <= zDet + 2) continue;
      await breathe();
      const [gx,gy,side] = key.split(','), [ix,iy] = IN[side], alongY = (side==='E'||side==='W');
      const wm = featMid(key), mid = { x: wm.x - ix*WALL_GAP, y: wm.y - iy*WALL_GAP };   // out to the wall (−IN = outward)
      const armT=1.2, armW=6, flare=2.4, off = 0.35 + armT/2, ax = mid.x + ix*off, ay = mid.y + iy*off;
      const armH = Math.min((zDet-backT)+1.6, (H-backT)-1);       // tip just above the detent
      // TAPERED "pyramid" base: hull a thin tip block to a wider base block that flares toward the
      // interior (+ix/+iy). The wall-facing face stays vertical (detent geometry unchanged), while the
      // root gets a fillet-like buttress so it stops snapping off. Only the base flares; the upper
      // ~2/3 of the arm stays thin (armT) so it can still flex to snap over the detent.
      const capT = 1.0, capB = 1.4;
      const tip  = cuboid({ size: alongY?[armT,armW,capT]:[armW,armT,capT], center:[ax, ay, backT+armH-capT/2] });
      const base = cuboid({ size: alongY?[armT+flare,armW,capB]:[armW,armT+flare,capB],
        center:[ax + ix*flare/2, ay + iy*flare/2, backT+capB/2] });
      back = union(back, subtract(hull(tip, base), keep));       // foot flare trimmed where a board comes down
      const det = alongY ? rotate([Math.PI/2,0,0], cylinder({radius:0.9,height:armW-1,segments:14}))
                         : rotate([0,Math.PI/2,0], cylinder({radius:0.9,height:armW-1,segments:14}));
      back = union(back, translate([ax - ix*(armT/2+0.5), ay - iy*(armT/2+0.5), zDet], det));   // detent toward the wall
      front = subtract(front, cuboid({ size: alongY?[wallT+2,armW+0.8,2.8]:[armW+0.8,wallT+2,2.8], center:[mid.x - ix*wallT/2, mid.y - iy*wallT/2, zDet] }));
    }
  }

  // ---- box-joining features (all on the FRONT cover, which carries the walls) ----
  // MALE dovetail rails: a trapezoid fused to the OUTSIDE of the chosen wall, full wall height. Prints as
  // a clean vertical rail (undercut is horizontal => no supports); slides down into another box's groove.
  for (const key of dtMale) { const f = wallFrame(key); await breathe();
    front = union(front, translate([0,0,backT], extrudeLinear({ height: H-backT }, dovetailPoly(f, DT.neck, DT.tip, DT.depth, false)))); }
  // FEMALE dovetail sockets: a solid boss grown inward from the wall (fills the reserved tile), with the
  // matching groove carved into it and cut up THROUGH the top plate, so the other box's rail drops in from
  // above. Slot bottoms out on the back plate; both boxes rest on the same surface -> aligned.
  for (const key of dtFemale) { const f = wallFrame(key); await breathe();
    const Ld = BOX.wallT + WALL_GAP + DT.bossDepth, bw = DT.tip + 2*DT.clr + 3.0;   // boss reach & tangential width (fits inside its 2 reserved cells, 10 mm)
    const bcx = f.outFace.x - f.on[0]*Ld/2, bcy = f.outFace.y - f.on[1]*Ld/2;
    front = union(front, intersect(cuboid({ size: f.alongY?[Ld,bw,H-backT]:[bw,Ld,H-backT], center:[bcx, bcy, backT+(H-backT)/2] }),
      translate([0,0,backT-1], extrudeLinear({ height: H-backT+2 }, foot2d))));   // a corner tile's boss must not poke out of a rounded corner
    const groove = dovetailPoly(f, DT.neck+2*DT.clr, DT.tip+2*DT.clr, DT.depth+DT.clr, true);
    front = subtract(front, translate([0,0,backT], extrudeLinear({ height: (H-backT)+2 }, groove)));   // +2 => also cuts the entry slot through the top plate
    // crush ribs: centred ON each flank, 30% of the way from the wide end toward the neck
    const nw = DT.neck+2*DT.clr, tw = DT.tip+2*DT.clr, dp = DT.depth+DT.clr, ribH = (H-backT) - DT.ribTop;
    for (const sd of [-1, 1]) {
      const T = [f.outFace.x - f.on[0]*dp + f.tan[0]*sd*tw/2, f.outFace.y - f.on[1]*dp + f.tan[1]*sd*tw/2];
      const B = [f.outFace.x + f.tan[0]*sd*nw/2,              f.outFace.y + f.tan[1]*sd*nw/2];
      const c = [T[0] + (B[0]-T[0])*0.3, T[1] + (B[1]-T[1])*0.3];
      front = union(front, cylinderElliptic({ height:ribH, startRadius:[DT.rib, DT.rib], endRadius:[DT.ribTip, DT.ribTip],
        segments:16, center:[c[0], c[1], backT + ribH/2] }));   // start = bottom (full), end = top (entry, thin)
    } }
  // CABLE openings: remove most of a wall segment, open at the floor line (front plate left as a lintel),
  // so a cable passes between two joined boxes. Lay the cable in, then close the covers.
  for (const key of openings) { if (inner.has(key)) continue; const f = wallFrame(key); await breathe();
    const wc = { x: f.wm.x + f.on[0]*(WALL_GAP+BOX.wallT/2), y: f.wm.y + f.on[1]*(WALL_GAP+BOX.wallT/2) };
    const owW = SPAN*GRID - 2.0, thick = BOX.wallT + 4, owB = backT - 0.5, owT = Math.min(H - frontT, OPEN_TOP_Z);
    front = subtract(front, cuboid({ size: f.alongY?[thick,owW,owT-owB]:[owW,thick,owT-owB], center:[wc.x, wc.y, (owB+owT)/2] })); }

  // ---- optional extras (2026-12-10). Each loop is empty unless the user placed the feature, so a design
  // without them builds byte-identical to before. ----
  // INNER WALLS hang from the front plate along a grid line, down to INNER.gapBottom above the bottom plate,
  // to split the box into air chambers (e.g. a temperature sensor away from the PicoHub). Where a line ends at
  // the box edge the wall runs on into the outer wall; where it meets another inner wall the two overlap.
  { const z0 = backT + INNER.gapBottom, z1 = H - frontT + 0.2, walls = [];
    for (const s of innerWallSegs()) { await breathe();
      const [a, b] = s.ends, ext = (e) => e.toWall ? WALL_GAP + wallT/2 : e.joint ? INNER.t/2 : 0;
      const p0 = [a.x + a.dir[0]*ext(a), a.y + a.dir[1]*ext(a)], p1 = [b.x + b.dir[0]*ext(b), b.y + b.dir[1]*ext(b)];
      const cx = (p0[0] + p1[0])/2, cy = (p0[1] + p1[1])/2, len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      walls.push(cuboid({ size: s.alongY ? [INNER.t, len, z1 - z0] : [len, INNER.t, z1 - z0], center:[cx, cy, (z0 + z1)/2] })); }
    if (walls.length) {
      let wall = union(...walls); const th = INNER.t + 2;
      // features on an inner wall span SPAN segments too, centred on the grid point between them
      for (const key of holes) { if (!inner.has(key)) continue; const m = featMid(key), alongY = key.endsWith('E');   // cable notch, open at the bottom
        const top = Math.min(z0 + 6, z1 - 2), r = 2.5;
        wall = subtract(wall, cuboid({ size: alongY ? [th, 2*r, top - r - z0 + 1] : [2*r, th, top - r - z0 + 1], center:[m.x, m.y, (z0 - 1 + top - r)/2] }),
          translate([m.x, m.y, top - r], alongY ? rotate([0,Math.PI/2,0], cylinder({ radius:r, height:th, segments:24 }))
                                                : rotate([Math.PI/2,0,0], cylinder({ radius:r, height:th, segments:24 })))); }
      for (const key of openings) { if (!inner.has(key)) continue; const m = featMid(key), alongY = key.endsWith('E');   // cable opening, from the bottom up
        const top = z1 - 2.2, w = SPAN*GRID - 2.0;
        if (top > z0 + 1) wall = subtract(wall, cuboid({ size: alongY ? [th, w, top - z0 + 1] : [w, th, top - z0 + 1], center:[m.x, m.y, (z0 - 1 + top)/2] })); }
      front = union(front, wall); } }
  // VENTS: VENT.n upright slots with round ends through a wall (outer or inner). Upright, so the printed
  // (face-down) cover only bridges the 1.6 mm slot ends. They start above the bottom cover's locating wall.
  for (const key of vents) { await breathe();
    const inn = inner.has(key), f = wallFrame(key);
    const c = inn ? f.wm : { x: f.wm.x + f.on[0]*(WALL_GAP + wallT/2), y: f.wm.y + f.on[1]*(WALL_GAP + wallT/2) };
    const r = VENT.w/2, z0 = backT + (inn ? INNER.gapBottom + 1.5 : BOX.locWall.h + 0.8) + r, z1 = H - frontT - VENT.margin - r;
    if (z1 - z0 < 1) continue;                      // box too low for slots
    const th = (inn ? INNER.t : wallT) + 2;
    const rod = (x, y, z) => translate([x, y, z], f.alongY ? rotate([0,Math.PI/2,0], cylinder({ radius:r, height:th, segments:16 }))
                                                           : rotate([Math.PI/2,0,0], cylinder({ radius:r, height:th, segments:16 })));
    for (let i = 0; i < VENT.n; i++) { const u = (i - (VENT.n-1)/2)*VENT.pitch, x = c.x + f.tan[0]*u, y = c.y + f.tan[1]*u;
      front = subtract(front, hull(rod(x, y, z0), rod(x, y, z1))); } }
  // FEET: a square rail on the outside of a wall, full height (prints like the dovetail rail), with a round
  // pocket for a self-adhesive 8 mm felt glider. Put feet on one wall side to stand the box on that side.
  for (const key of feet) { await breathe();
    const f = wallFrame(key), d = FOOT.depth + 0.6;
    const c = { x: f.outFace.x + f.on[0]*(FOOT.depth - d/2), y: f.outFace.y + f.on[1]*(FOOT.depth - d/2) };
    front = union(front, cuboid({ size: f.alongY ? [d, FOOT.w, H - backT] : [FOOT.w, d, H - backT], center:[c.x, c.y, (backT + H)/2] }));
    const pd = Math.min(FOOT.pocket, (H - backT) - 1.6);
    if (pd >= 4) { const pc = { x: f.outFace.x + f.on[0]*(FOOT.depth - FOOT.pocketD/2 + 0.5), y: f.outFace.y + f.on[1]*(FOOT.depth - FOOT.pocketD/2 + 0.5) };
      const cyl = cylinder({ radius:pd/2, height:FOOT.pocketD + 1, segments:32 });
      front = subtract(front, translate([pc.x, pc.y, (backT + H)/2], f.alongY ? rotate([0,Math.PI/2,0], cyl) : rotate([Math.PI/2,0,0], cyl))); } }
  // EARS: a tab on the BOTTOM cover, flush with the back face, sticking out past the wall, with a hole
  // countersunk from the top. Screw the bottom cover to the wall, then click the top cover on. The part of
  // the tab above the bottom plate keeps EAR.gap off the top cover's wall.
  for (const key of ears) { await breathe();
    const f = wallFrame(key), R = EAR.w/2;
    const hc = { x: f.outFace.x + f.on[0]*(EAR.len - R), y: f.outFace.y + f.on[1]*(EAR.len - R) };
    const tab = (from, z0, z1) => { const L = EAR.len - R - from, mc = { x: f.outFace.x + f.on[0]*(from + L/2), y: f.outFace.y + f.on[1]*(from + L/2) };
      return translate([0, 0, z0], extrudeLinear({ height: z1 - z0 }, union(
        rectangle({ size: f.alongY ? [L, EAR.w] : [EAR.w, L], center:[mc.x, mc.y] }), circle({ radius:R, segments:40, center:[hc.x, hc.y] })))); };
    let ear = union(tab(-0.6, 0, backT), tab(EAR.gap, backT - 0.01, EAR.t));
    const sink = (EAR.head - EAR.hole)/2;
    ear = subtract(ear, cylinder({ radius:EAR.hole/2, height:EAR.t + 2, segments:24, center:[hc.x, hc.y, EAR.t/2] }),
      cylinderElliptic({ height:sink + 0.01, startRadius:[EAR.hole/2, EAR.hole/2], endRadius:[EAR.head/2 + 0.01, EAR.head/2 + 0.01], segments:32,
        center:[hc.x, hc.y, EAR.t - sink/2 + 0.005] }));
    back = union(back, ear); }
  // WALL-MOUNT HOLES through the bottom plate, countersunk from the INSIDE so the screw head sits flush under
  // the boards. Screw the empty bottom cover to the wall, press the boards on, click the top cover on.
  for (const mt of mounts) { await breathe();
    const sink = Math.min((MOUNT.head - MOUNT.hole)/2, backT - 0.3);
    back = subtract(back, cylinder({ radius:MOUNT.hole/2, height:backT + 2, segments:24, center:[mt.x, mt.y, backT/2] }),
      cylinderElliptic({ height:sink + 0.01, startRadius:[MOUNT.hole/2, MOUNT.hole/2], endRadius:[MOUNT.hole/2 + sink + 0.01, MOUNT.hole/2 + sink + 0.01],
        segments:32, center:[mt.x, mt.y, backT - sink/2 + 0.005] })); }

  // dome-mount variant: the bayonet socket (collar + lugs + seat) hangs from the plate into the box, so the
  // outer face stays flat and the cover prints plate-down without supports.
  for (const p of placed) { const f = modOf(p).top;
    if (f && f.type === 'dome_mount') { const w = loc(p, f.x, f.y), D = DOMES[f.dome];
      front = union(front, translate([w.x, w.y, H], domeSocket(D))); await breathe(); } }

  // engrave the module labels into the top cover (subtract shallow grooves). Guard each one so a single
  // troublesome label can never crash the whole box. Text is engraved NORMALLY (no pre-mirror) — the print
  // layout flips the cover with a rotation, which keeps the text correct once it's flipped back to assemble.
  for (const l of labels) { await breathe(); try { const eng = labelEngraving(l, H, false); if (eng) front = subtract(front, eng); }
    catch(e) { console.warn('label skipped:', l.text, e.message); } }
  // deboss the noknok logo(s) into the top cover
  for (const lo of logos) { await breathe(); try { const eng = logoEngraving(lo, H, false); if (eng) front = subtract(front, eng); }
    catch(e) { console.warn('logo skipped:', e.message); } }

  return { front, back, H, xMax: jscad.measurements.measureBoundingBox(foot2d)[1][0] };
}
// PRINT layout: flip the FRONT show-face-down with a ROTATION (180° about Y), NOT a mirror — a mirror
  // reflects the part, so the printed+assembled cover came out left-right mirrored from the design. The
  // back is already plate-down (print-ready), so it stays as-is. The front sits to the right for a book-
  // fold: fold it left over the spine onto the back and every column lines up, matching the 2D design.
function printLayout({ front, back, H, xMax }) {
  return { front: translate([2*xMax + 8, 0, H], rotate([0, Math.PI, 0], front)), back, H };
}

function toSTL(...solids) {
  const raw = stlSerializer.serialize({ binary:true }, ...solids);
  const parts = raw.map(p => p instanceof ArrayBuffer ? new Uint8Array(p)
    : ArrayBuffer.isView(p) ? new Uint8Array(p.buffer,p.byteOffset,p.byteLength) : new Uint8Array(p));
  const total = parts.reduce((s,a)=>s+a.length,0), merged = new Uint8Array(total);
  let off=0; for (const a of parts) { merged.set(a,off); off+=a.length; } return merged.buffer;
}

// ================= 3D preview =================
const viewEl = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ antialias:true });
renderer.setSize(viewEl.clientWidth, viewEl.clientHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.domElement.style.cssText = 'display:none;position:absolute;inset:0;';
viewEl.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0f1115);
const camera = new THREE.PerspectiveCamera(45, viewEl.clientWidth/viewEl.clientHeight, 0.1, 3000); camera.up.set(0,0,1);
const controls = new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.AmbientLight(0xffffff, 0.65));
const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(60,-90,140); scene.add(dl);
const stlLoader = new STLLoader();
const mat = new THREE.MeshStandardMaterial({ color:0x59d3a4, metalness:0.1, roughness:0.7 });
let mesh3d = null, currentSTL = null;          // currentSTL is ALWAYS the print layout (for download)
let printBuf = null, asmBuf = null, previewMode = 'assembled', boxH = 0;
let printFront = null, printBack = null;       // the two covers on their own (print-oriented), for separate export
(function animate(){ requestAnimationFrame(animate); controls.update(); renderer.render(scene, camera); })();

function show3D(on) {
  document.getElementById('grid').style.display = on ? 'none' : 'block';
  renderer.domElement.style.display = on ? 'block' : 'none';
  document.getElementById('backTo2d').style.display = on ? 'inline-block' : 'none';
  document.getElementById('viewToggle').style.display = on ? 'flex' : 'none';
  document.getElementById('boardsBtn').style.display = on ? 'inline-block' : 'none';
  if (on) { renderer.setSize(viewEl.clientWidth, viewEl.clientHeight);
    camera.aspect = viewEl.clientWidth/viewEl.clientHeight; camera.updateProjectionMatrix(); }
}
function renderPreview() {
  const buf = previewMode === 'print' ? printBuf : asmBuf;
  if (!buf) return;
  if (mesh3d) { scene.remove(mesh3d); mesh3d.geometry.dispose(); }
  const geo = stlLoader.parse(buf); geo.computeVertexNormals();
  mesh3d = new THREE.Mesh(geo, mat); scene.add(mesh3d);
  geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(new THREE.Vector3()), s = geo.boundingBox.getSize(new THREE.Vector3());
  const r = Math.max(s.x,s.y,s.z);
  camera.position.set(c.x + r, c.y - r*1.4, c.z + r*1.1); controls.target.copy(c); controls.update();
  document.querySelectorAll('#viewToggle button').forEach(b => { const on = b.dataset.mode === previewMode;
    b.style.background = on ? 'var(--accent)' : 'var(--panel)'; b.style.color = on ? '#04150f' : 'var(--muted)'; b.style.fontWeight = on ? '600' : '400'; });
  renderBoards();
}

// ================= BOARDS in the 3D view (Christopher 2026-11-17) =================
// Simple stand-ins, toggled with the "Boards" button: each PCB, every connector body at its real height, and
// the space a MATED plug + the first bit of cable needs. Purpose: see whether connectors / plugs collide with
// each other or with the covers, posts and latches, AND whether each cable has room.
//  - SOCKET bodies are a hard fact: one that touches a cover, post, latch or another module is drawn RED.
//  - In front of every socket a CABLE LANE (translucent orange) shows the room the plug + cable need. Plug
//    and cable lengths vary (USB-C overmolds especially), so a lane is NOT an error check: the user judges.
//    A lane that runs into something turns AMBER and is listed as "check" (Christopher 2026-11-17).
// Sizes are datasheet nominals (tune the lane lengths here):
//  - JST-SH SM04B-SRSS-TB (side entry): 6.0 wide × 4.25 deep × 2.95 high. Lane: SHR-04V-S plug 5.0 wide ×
//    2.9 high, 6 mm out of the mouth (Christopher 2026-11-17: 12 was too long; plug ~2.5 + wires).
//  - USB-C GCT USB4105 (the noknok part): 8.94 × 7.35 × 3.2 high. Lane = plug overmold USBC_PLUG (12.5 × 7.0),
//    25 mm out of the mouth (typical overmold 15-20 + strain relief).
// Conventions (same as MODULES.conn): (x,y) = socket BODY centre, the mouth faces `dir`; sockets sit on the PCB
// back (MCU side) unless the module is connTop. Board outline = `round`, else `board`, else the tile.
// Boards sit at their ASSEMBLED position. In the print layout the bottom cover is not moved, so they appear
// standing in it there too.
const CONN3D = { jst:{ w:6.0, d:4.25, h:2.95, plugW:5.0, plugH:2.9, plugLen:6.0 },
                 usb:{ w:8.94, d:7.35, h:3.2, plugW:USBC_PLUG.w, plugH:USBC_PLUG.h, plugLen:25.0 } };
let boardsOn = false, boardModelsCache = null, boardGroup = null, asmFront = null, asmBack = null;
// a connector arrow direction -> world direction, after the module's rotation (same as topUsbFacing)
function rotDir(p, dir) { const D = { N:[0,1], S:[0,-1], E:[1,0], W:[-1,0] }[dir];
  switch (p.rot) { case 90: return [-D[1], D[0]]; case 180: return [-D[0], -D[1]]; case 270: return [D[1], -D[0]]; default: return [D[0], D[1]]; } }
// axis-aligned box from min/max corners -> { geom, box }
const aabb = (x0,y0,z0,x1,y1,z1) => ({ box:[[x0,y0,z0],[x1,y1,z1]], geom: cuboid({ size:[x1-x0,y1-y0,z1-z0], center:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2] }) });
function boardModels(H) {
  const out = [];   // { geom, box?, kind:'pcb'|'zone'|'conn'|'plug', mod, cid?, name }
  placed.forEach((p, i) => { const m = modOf(p);
    const pcbFrontZ = (H - BOX.frontT) - m.clearance_top, pcbBackZ = pcbFrontZ - m.pcb;
    let pcb2d;
    if (m.round) { const c = loc(p, m.round.x, m.round.y); pcb2d = circle({ radius:m.round.d/2, segments:64, center:[c.x, c.y] }); }
    else { const b = m.board || { x:0, y:0, w:m.w, h:m.h }, a = loc(p, b.x, b.y), c = loc(p, b.x + b.w, b.y + b.h);
      pcb2d = rectangle({ size:[Math.abs(c.x - a.x), Math.abs(c.y - a.y)], center:[(a.x + c.x)/2, (a.y + c.y)/2] }); }
    out.push({ geom: translate([0, 0, pcbBackZ], extrudeLinear({ height:m.pcb }, pcb2d)), kind:'pcb', mod:i, name:`${m.name} board` });
    for (const k of m.keepouts || []) {          // e.g. the plugged-in Pico: drawn, not collision-checked
      const a = loc(p, k.x, k.y), c = loc(p, k.x + k.w, k.y + k.h);
      out.push({ ...aabb(Math.min(a.x,c.x), Math.min(a.y,c.y), pcbFrontZ, Math.max(a.x,c.x), Math.max(a.y,c.y), pcbFrontZ + m.clearance_top - 1),
        kind:'zone', mod:i, name:k.text || 'keepout' }); }
    (m.conn || []).forEach(([dir, cx, cy, kind, label], j) => {
      const S = kind === 'usb' ? CONN3D.usb : CONN3D.jst, [dx, dy] = rotDir(p, dir), w = loc(p, cx, cy);
      const z0 = m.connTop ? pcbFrontZ : pcbBackZ - S.h, zc = z0 + S.h/2, alongX = dx !== 0;
      const hw = (alongX ? S.w : S.d)/2, hd = (alongX ? S.d : S.w)/2;      // half sizes in x / y
      const nm = `${m.name} ${label || (kind === 'usb' ? 'USB-C' : 'JST')} (${'NESW'[[[0,1],[1,0],[0,-1],[-1,0]].findIndex(v => v[0]===dx && v[1]===dy)]})`;
      out.push({ ...aabb(w.x - (alongX ? S.d : S.w)/2, w.y - (alongX ? S.w : S.d)/2, z0, w.x + (alongX ? S.d : S.w)/2, w.y + (alongX ? S.w : S.d)/2, z0 + S.h),
        kind:'conn', mod:i, cid:`${i}.${j}`, name:`${nm} socket` });
      // plug: from the mouth outward, centred on the socket's height and width
      const mx = w.x + dx*S.d/2, my = w.y + dy*S.d/2, ex = mx + dx*S.plugLen, ey = my + dy*S.plugLen;
      const pw = S.plugW/2, ph = S.plugH/2;
      out.push({ ...aabb(alongX ? Math.min(mx,ex) : mx - pw, alongX ? my - pw : Math.min(my,ey), zc - ph,
                         alongX ? Math.max(mx,ex) : mx + pw, alongX ? my + pw : Math.max(my,ey), zc + ph),
        kind:'plug', mod:i, cid:`${i}.${j}`, name:`${nm} cable lane` });
    });
    // the default noknok keycap (flat) on every MX-switch button, at rest, normal and sunk (DEV-371). It is also an
    // obstacle for other modules' cable lanes.
    if (m.top.type === 'button' || m.top.type === 'well') { const c = loc(p, m.top.x, m.top.y);
      out.push({ geom: translate([c.x, c.y, pcbFrontZ + KEYCAP.skirtRest], rotate([0, 0, p.rot*Math.PI/180], keycapGeom())),
        kind:'cap', mod:i, name:`${m.name} keycap` }); }
  });
  return out;
}
let _keycap = null;   // the flat keycap, upright, z = 0 at the skirt bottom (../keycaps/keycap.js)
function keycapGeom() { return _keycap ||= keycapLib.main(keycapLib.defaults()); }
// Point-in-solid test by ray casting (+z) against a triangle soup, with an xy grid index. Used instead of
// CSG intersect(), which rebuilds a BSP of the whole cover for every test (seconds each).
function meshIndex(g) {
  const T = [], cell = 2, grid = new Map(), mn = [1e9,1e9,1e9], mx = [-1e9,-1e9,-1e9];
  for (const poly of geom3.toPolygons(g)) { const v = poly.vertices;
    for (let i = 1; i < v.length - 1; i++) T.push([v[0], v[i], v[i+1]]);
    for (const q of v) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], q[k]); mx[k] = Math.max(mx[k], q[k]); } }
  T.forEach((t, ti) => {
    const x0 = Math.floor(Math.min(t[0][0],t[1][0],t[2][0])/cell), x1 = Math.floor(Math.max(t[0][0],t[1][0],t[2][0])/cell);
    const y0 = Math.floor(Math.min(t[0][1],t[1][1],t[2][1])/cell), y1 = Math.floor(Math.max(t[0][1],t[1][1],t[2][1])/cell);
    for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) { const k = gx + ',' + gy; (grid.get(k) || grid.set(k, []).get(k)).push(ti); } });
  return { T, grid, cell, mn, mx };
}
function insideMesh(M, p) {
  for (let k = 0; k < 3; k++) if (p[k] < M.mn[k] || p[k] > M.mx[k]) return false;
  const list = M.grid.get(Math.floor(p[0]/M.cell) + ',' + Math.floor(p[1]/M.cell)); if (!list) return false;
  let n = 0;
  for (const ti of list) { const [a, b, c] = M.T[ti];
    const d = (b[1]-c[1])*(a[0]-c[0]) + (c[0]-b[0])*(a[1]-c[1]); if (Math.abs(d) < 1e-12) continue;   // vertical face
    const l1 = ((b[1]-c[1])*(p[0]-c[0]) + (c[0]-b[0])*(p[1]-c[1]))/d, l2 = ((c[1]-a[1])*(p[0]-c[0]) + (a[0]-c[0])*(p[1]-c[1]))/d, l3 = 1 - l1 - l2;
    if (l1 < 0 || l2 < 0 || l3 < 0) continue;
    if (l1*a[2] + l2*b[2] + l3*c[2] > p[2]) n++; }
  return n % 2 === 1;
}
// sample points inside a box (0.05 mm in from its faces, ≤ 0.5 mm apart, jittered off the round numbers)
function boxSamples([[x0,y0,z0],[x1,y1,z1]]) {
  const ax = (a, b) => { const L = b - a - 0.1, n = Math.max(1, Math.ceil(L/0.5)); return Array.from({ length:n }, (_, k) => a + 0.05 + (k + 0.5)*L/n); };
  const P = []; for (const x of ax(x0,x1)) for (const y of ax(y0,y1)) for (const z of ax(z0,z1)) P.push([x + 0.00137, y + 0.00291, z + 0.00053]);
  return P;
}
async function findCollisions(models) {
  const obstacles = [{ name:'top cover', M: meshIndex(asmFront) }, { name:'bottom cover', M: meshIndex(asmBack) }];
  await breathe();
  for (const o of models) if (o.kind !== 'zone') o.M = meshIndex(o.geom);
  for (const c of models) { if (c.kind !== 'conn' && c.kind !== 'plug') continue;
    c.hits = []; const P = boxSamples(c.box);
    // a SOCKET is only red for solid parts (covers, boards, other sockets); a cable lane over a socket is the
    // LANE's problem (amber), judged by the user
    const others = [...obstacles, ...models.filter(o => o.kind !== 'zone' && o.cid !== c.cid && !(o.kind === 'pcb' && o.mod === c.mod)
                                                    && !(c.kind === 'conn' && o.kind === 'plug'))];
    for (const o of others) { const q = P.find(p => insideMesh(o.M, p)); if (q) { c.hits.push(o.name); (c.at ||= []).push(q.map(v => +v.toFixed(2))); } }
    await breathe(); }
}
function geomToThree(g) {
  const pos = [];
  for (const poly of geom3.toPolygons(g)) { const v = poly.vertices; for (let i = 1; i < v.length - 1; i++) pos.push(...v[0], ...v[i], ...v[i+1]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  return geo;
}
const BOARD_MAT = {
  pcb:  new THREE.MeshStandardMaterial({ color:0x1d6b35, roughness:0.8 }),
  conn: new THREE.MeshStandardMaterial({ color:0xe6e6e6, roughness:0.5 }),
  plug: new THREE.MeshStandardMaterial({ color:0xffa040, transparent:true, opacity:0.45, depthWrite:false }),
  lane: new THREE.MeshStandardMaterial({ color:0xffd000, transparent:true, opacity:0.6, depthWrite:false }),   // lane that runs into something: judge it
  zone: new THREE.MeshStandardMaterial({ color:0x6f8cff, transparent:true, opacity:0.25, depthWrite:false }),
  hit:  new THREE.MeshStandardMaterial({ color:0xff2a2a, roughness:0.6 }),
  cap:  new THREE.MeshStandardMaterial({ color:0xf4f1ea, roughness:0.45 }),   // the noknok keycap (print white / translucent)
};
function renderBoards() {
  if (boardGroup) { scene.remove(boardGroup); boardGroup.traverse(o => o.geometry && o.geometry.dispose()); boardGroup = null; }
  mat.transparent = boardsOn; mat.opacity = boardsOn ? 0.28 : 1; mat.depthWrite = !boardsOn; mat.needsUpdate = true;
  const btn = document.getElementById('boardsBtn');
  if (btn) { btn.style.background = boardsOn ? 'var(--accent)' : 'var(--panel)'; btn.style.color = boardsOn ? '#04150f' : 'var(--muted)'; }
  if (!boardsOn || !boardModelsCache) return;
  boardGroup = new THREE.Group();
  for (const b of boardModelsCache)
    boardGroup.add(new THREE.Mesh(geomToThree(b.geom), !(b.hits && b.hits.length) ? BOARD_MAT[b.kind] : b.kind === 'plug' ? BOARD_MAT.lane : BOARD_MAT.hit));
  scene.add(boardGroup);
}
async function toggleBoards() {
  boardsOn = !boardsOn;
  if (boardsOn && !boardModelsCache && asmFront) {
    const models = boardModels(boxH); await findCollisions(models); boardModelsCache = models;
    const hits = models.filter(b => b.kind === 'conn' && b.hits && b.hits.length), lanes = models.filter(b => b.kind === 'plug' && b.hits && b.hits.length);
    setStatus((hits.length ? `⚠ ${hits.length} socket collision${hits.length>1?'s':''} (red): ` + hits.map(b => `${b.name} ↔ ${b.hits.join(', ')}`).join(' · ')
                           : '✓ no socket collides')
      + (lanes.length ? ` · check ${lanes.length} cable lane${lanes.length>1?'s':''} (amber): ` + lanes.map(b => `${b.name} → ${b.hits.join(', ')}`).join(' · ')
                      : ' · all cable lanes clear'));
  }
  renderBoards();
}

async function generate() {
  try {
    setStatus('generating box…');
    const asm = await buildBox(); await breathe();
    asmFront = asm.front; asmBack = asm.back; boardModelsCache = null; boardsOn = false;
    asmBuf = toSTL(asm.front, asm.back); boxH = asm.H; await breathe();
    const pr = printLayout(asm); printBuf = toSTL(pr.front, pr.back); currentSTL = printBuf;
    printFront = pr.front; printBack = pr.back; await breathe();
    show3D(true); renderPreview();
    document.getElementById('download').disabled = false;
    document.getElementById('dlTop').disabled = false;
    document.getElementById('dlBottom').disabled = false;
    const hasDome = placed.some(p => MODULES[p.key].top && MODULES[p.key].top.type==='dome_mount');
    for (const id of ['dlDome','dlDomeHoney']) {
      document.getElementById(id).style.display = hasDome ? 'block' : 'none';
      document.getElementById(id).disabled = !hasDome;
    }
    const hasSeat = domesInDesign().some(k => DOMES[k].seat);   // the diffuser rests on the seat (ø44 only)
    document.getElementById('dlDiffuser').style.display = hasSeat ? 'block' : 'none';
    document.getElementById('dlDiffuser').disabled = !hasSeat;
    for (const id of ['dlMushStem','dlMushCap','dlMushDiff','dlFlute','dlFluteDiff','dlFacet','dlFacetDiff','dlRocketBody','dlRocketNose','dlStars','dlCar','dlHeroHead','dlHeroFace','dlHeroBody','dlHeroAsm','dlEgg']) {   // lamp shades exist for the ø44 (16x) bayonet only
      document.getElementById(id).style.display = hasSeat ? 'block' : 'none'; document.getElementById(id).disabled = !hasSeat; }
    setStatus(`box ${boxH.toFixed(1)} mm tall · ${placed.length} modules · STL ready (${(currentSTL.byteLength/1024).toFixed(0)} KB)`);
  } catch(e) { console.error(e); setStatus('generate error: ' + e.message); }
}
window.addEventListener('resize', () => { if (renderer.domElement.style.display!=='none') {
  renderer.setSize(viewEl.clientWidth, viewEl.clientHeight); camera.aspect=viewEl.clientWidth/viewEl.clientHeight; camera.updateProjectionMatrix(); } });

// ---- controls ----
function buildPalette() {
  const pal = document.getElementById('palette'); pal.textContent = '';   // also called again when the live list arrives
  let group;
  for (const key in MODULES) {
    const m = MODULES[key];
    if (m.group !== group) { group = m.group; const t = document.createElement('div'); t.className = 'group';
      t.textContent = group === 'third-party' ? 'Third-party boards' : group || 'noknok modules'; pal.appendChild(t); }
    const b = document.createElement('button'), size = document.createElement('span');
    size.textContent = `${m.w}×${m.h}`; b.append(m.name, size);
    b.addEventListener('click', () => addModule(key));
    pal.appendChild(b);
  }
}
document.getElementById('rotate').addEventListener('click', () => {
  if (selLogo) {                                    // turn the selected logo 90° (its field turns with it)
    const lo = selLogo, old = lo.rot || 0; lo.rot = (old + 90) % 360;
    if (!logoFits(lo)) { lo.rot = old; warn('⚠ no room to turn the logo here — move it first'); }
    render(); return;
  }
  const p = placed.find(q=>q.id===selId); if (!p) return;
  const old = p.rot; p.rot = (p.rot + 90) % 360; p.x = snap(p.x); p.y = snap(p.y);
  const fp = footprint(p);
  if (!fits(p.x/GRID, p.y/GRID, fp.w/GRID, fp.h/GRID, occupiedBy(p.id))) {   // rotation would overlap
    p.rot = old; setStatus('⚠ no room to rotate here — move the module first'); return;
  }
  update();
});
// Sink a button module by s mm (0 = normal, else WELL.sinkMin..sinkMax). The tile grows from 20 to 25 mm toward
// +x / +y, so it needs room there. Returns '' or a plain refusal.
function setSink(p, s) {
  s = Math.round((+s || 0)*2)/2;
  if (!canSink(MODULES[p.key])) return '⚠ only the LED Button (an MX switch) can be sunk';
  if (s && (s < WELL.sinkMin || s > WELL.sinkMax)) return `⚠ sink the button 0 or ${WELL.sinkMin} to ${WELL.sinkMax} mm`;
  const old = p.sink; p.sink = s; const fp = footprint(p);
  if (!fits(p.x/GRID, p.y/GRID, fp.w/GRID, fp.h/GRID, occupiedBy(p.id))) { p.sink = old; return `⚠ no room to sink it here: it needs ${WELL.tile} x ${WELL.tile} mm — move it or its neighbour first`; }
  if (!s) delete p.sink;
  return '';
}
document.getElementById('sink').addEventListener('change', (e) => {
  const p = placed.find(q => q.id === selId); if (!p) return;
  let v = +e.target.value; if (v > 0 && v < WELL.sinkMin) v = WELL.sinkMin;
  const why = setSink(p, v); if (why) warn(why); update();
});
document.getElementById('sink').addEventListener('input', (e) => {
  document.getElementById('sinkVal').textContent = +e.target.value ? `${e.target.value} mm` : '0 mm (normal)'; });
document.getElementById('remove').addEventListener('click', () => {
  if (selLogo) { logos = logos.filter(l => l !== selLogo); selLogo = null; logoDismissed = true; render(); return; }   // removing = opt out of the default logo
  labels = labels.filter(l=>l.modId!==selId);   // drop that module's labels too
  placed = placed.filter(q=>q.id!==selId); selId = null; update();
});

// ---- labels ----
function renderLabelList() {
  const list = document.getElementById('labelList'); if (!list) return;
  list.innerHTML = '';
  const nm = { N:'top', S:'bottom', E:'right', W:'left' };
  for (const l of labels) {
    const p = placed.find(q=>q.id===l.modId), mod = p ? MODULES[p.key].name : '?';
    const chip = document.createElement('div'); chip.className = 'labelChip';
    const span = document.createElement('span'); span.textContent = `“${l.text}” · ${mod} ${nm[l.side]}`;
    const x = document.createElement('button'); x.textContent = '✕'; x.title = 'remove label';
    x.addEventListener('click', () => { labels = labels.filter(q=>q.id!==l.id); update(); });
    chip.appendChild(span); chip.appendChild(x); list.appendChild(chip);
  }
}
function addOrUpdateLabel() {
  const p = placed.find(q=>q.id===selId); const text = document.getElementById('labelText').value.trim();
  if (!p || !text) return;
  const cand = { id:nextLabelId, modId:p.id, side:labelSide, text, size:labelSize };
  const cells = labelCells(cand);
  const occ = moduleCells();
  const otherLabels = new Set(); for (const l of labels) if (!(l.modId===p.id && l.side===labelSide)) for (const [gx,gy] of labelCells(l)) otherLabels.add(ck(gx,gy));
  const N = VBW/GRID, M = VBH/GRID;
  const bad = !cells.length || cells.some(([gx,gy]) => gx<0||gy<0||gx>=N||gy>=M || occ.has(ck(gx,gy)) || otherLabels.has(ck(gx,gy)));
  if (bad) { setStatus('⚠ no room for that label — free the tiles next to that edge, or pick another edge'); return; }
  labels = labels.filter(l => !(l.modId===p.id && l.side===labelSide));   // one label per module edge
  labels.push(cand); nextLabelId++;
  if (!autoBox) for (const [gx,gy] of cells) region.add(ck(gx,gy));        // keep the text covered
  document.getElementById('labelText').value = '';
  update();
}
document.getElementById('labelText').addEventListener('input', () => {
  document.getElementById('addLabel').disabled = !(selId!==null && document.getElementById('labelText').value.trim());
});
document.querySelectorAll('#labelSide button').forEach(b => b.addEventListener('click', () => {
  labelSide = b.dataset.side;
  document.querySelectorAll('#labelSide button').forEach(x => x.classList.toggle('on', x === b));
}));
function syncEdgeUI() { document.getElementById('edgeR').value = edgeR;
  document.getElementById('edgeRVal').textContent = edgeR ? edgeR.toFixed(1) + ' mm' : 'off (square)'; }
document.getElementById('edgeR').addEventListener('input', (e) => { edgeR = +e.target.value; syncEdgeUI(); });
syncEdgeUI();
document.getElementById('labelSize').addEventListener('input', (e) => {
  labelSize = +e.target.value; document.getElementById('labelSizeVal').textContent = labelSize.toFixed(1);
});
document.getElementById('addLabel').addEventListener('click', addOrUpdateLabel);
document.getElementById('resetBox').addEventListener('click', () => {
  autoBox = true; holes = new Set(); latches = new Set(); dtMale = new Set(); dtFemale = new Set(); openings = new Set();
  vents = new Set(); feet = new Set(); ears = new Set(); inner = new Set(); update();
});
const WALL_MODE_BTNS = '#wallMode button, #joinMode button, #extraMode button';
document.querySelectorAll(WALL_MODE_BTNS).forEach(b => b.addEventListener('click', () => {
  wallMode = b.dataset.mode;
  document.querySelectorAll(WALL_MODE_BTNS).forEach(x => x.classList.toggle('on', x === b));
  render();   // inner-wall mode shows the interior grid lines
}));
document.querySelectorAll('#logoKind button').forEach(b => b.addEventListener('click', () => {
  logoKind = b.dataset.kind;
  document.querySelectorAll('#logoKind button').forEach(x => x.classList.toggle('on', x === b));
}));
document.querySelectorAll('#cellMode button').forEach(b => b.addEventListener('click', () => {
  cellMode = b.dataset.mode;
  document.querySelectorAll('#cellMode button').forEach(x => x.classList.toggle('on', x === b));
  document.getElementById('logoKind').style.display = cellMode === 'logo' ? 'flex' : 'none';
  document.getElementById('cellModeNote').innerHTML = cellMode === 'hook'
    ? '<b>Cable hook:</b> click in an empty part of the box to add a mushroom (it takes 2×2 cells around the nearest grid point); click it again to remove it. It prints on the bottom cover as a support-free mushroom (wide base, strong stem, thick cap) — an assembly aid: wrap or tuck cable slack under the cap while you close the box.'
    : cellMode === 'logo'
    ? '<b>noknok logo:</b> debossed on the top cover, one 1×1 added by default in a spare tile. Pick a size above (square mark 1×1 or 2×2 cm, one-line wordmark 2×1 or 3×1 cm), then click an empty cell: the field grows up and to the right from it. <b>Drag</b> a logo to move it (any mode); <b>click</b> it to select it, then use <b>rotate</b> / <b>remove</b> under “Selected”. Show you’re part of the noknok ecosystem 💜'
    : cellMode === 'mount'
    ? '<b>Wall screw:</b> click anywhere in the box, also under a module, to add a countersunk screw hole in the bottom cover (5 mm steps); click it again to remove it. Not possible under a column or next to the box edge (it turns red). Screw the empty bottom cover to the wall, press the boards on, then click the top cover on. For 3–3.5 mm countersunk wood screws.'
    : '<b>Reshape box:</b> click empty cells, or drag over them, to hug, notch, or bridge modules into one box.';
}));
// show the overlay with a message, yield a frame so it paints, then run the (blocking) work, then hide it.
// The overlay covers the WHOLE page (position:fixed) so the layout can't be edited while an async build
// is still reading it; `working` drops a second click on Generate.
let working = false;
function busyThen(msg, fn) {
  if (working) return;
  working = true;
  const busy = document.getElementById('busy');
  document.getElementById('busyMsg').textContent = msg;
  busy.style.display = 'flex';
  setTimeout(async () => { try { await fn(); } finally { busy.style.display = 'none'; working = false; } }, 40);
}
document.getElementById('generate').addEventListener('click', () => busyThen('Generating 3D box… please wait', generate));
document.getElementById('boardsBtn').addEventListener('click', () => busyThen('Placing boards + checking clearances…', toggleBoards));
document.getElementById('backTo2d').addEventListener('click', () => { show3D(false); render(); });
document.querySelectorAll('#viewToggle button').forEach(b => b.addEventListener('click', () => { previewMode = b.dataset.mode; renderPreview(); }));
function downloadBlob(buf, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type:'model/stl' }));
  a.download = name; a.click();
}
document.getElementById('download').addEventListener('click', () => {
  if (currentSTL) downloadBlob(currentSTL, `noknok_housing_${placed.length}mod.stl`);
});
document.getElementById('dlTop').addEventListener('click', () => {
  if (printFront) downloadBlob(toSTL(printFront), `noknok_top_cover_${placed.length}mod.stl`);
});
document.getElementById('dlBottom').addEventListener('click', () => {
  if (printBack) downloadBlob(toSTL(printBack), `noknok_bottom_cover_${placed.length}mod.stl`);
});
// one lid per dome SIZE in the design (usually one; a box mixing the 8× and 16x domes gets both files)
const domesInDesign = () => [...new Set(placed.map(p => MODULES[p.key].top).filter(f => f && f.type==='dome_mount').map(f => f.dome))];
document.getElementById('dlDome').addEventListener('click', () => busyThen('Building dome lid…',
  () => { for (const k of domesInDesign()) downloadBlob(toSTL(referenceDome(DOMES[k])), `noknok_dome_mount_${DOMES[k].label}_lid.stl`); }));   // matching bayonet lid (print translucent)
document.getElementById('dlDomeHoney').addEventListener('click', () => busyThen('Building honeycomb dome… (a few seconds)',
  () => { for (const k of domesInDesign()) downloadBlob(toSTL(referenceDomeHoney(DOMES[k])), `noknok_dome_mount_${DOMES[k].label}_lid_honeycomb.stl`); }));   // hex-perforated (any filament)
document.getElementById('dlDiffuser').addEventListener('click', () => busyThen('Building diffuser…',
  () => { for (const k of domesInDesign()) { const d = domeDiffuser(DOMES[k]); if (d) downloadBlob(toSTL(d), `noknok_dome_mount_${DOMES[k].label}_diffuser.stl`); } }));   // optional inner diffuser (thin white)

// lamp shades (ø44 / 16x bayonet): mushroom = stem + cap (two colours), flutes = lid + optional tall diffuser, facet globe
const shadeBtn = (id, msg, file, build) => document.getElementById(id).addEventListener('click',
  () => busyThen(msg, () => downloadBlob(toSTL(build(DOMES.d44)), file)));
shadeBtn('dlMushStem', 'Building mushroom stem… (a few seconds)', 'noknok_shade_mushroom_stem_44.stl', mushroomStem);
shadeBtn('dlMushCap', 'Building mushroom cap… (a few seconds)', 'noknok_shade_mushroom_cap_44.stl', mushroomCap);
shadeBtn('dlMushDiff', 'Building mushroom diffuser…', 'noknok_shade_mushroom_diffuser_44.stl', (D) => fluteDiffuser(D, 56));   // tube inside the stem, ends below the neck
shadeBtn('dlFlute', 'Building flute lamp…', 'noknok_shade_flutes_44_lid.stl', fluteLid);
shadeBtn('dlFluteDiff', 'Building tall diffuser…', 'noknok_shade_flutes_44_diffuser.stl', (D) => fluteDiffuser(D, 100));
shadeBtn('dlFacetDiff', 'Building facet diffuser…', 'noknok_shade_facet_diffuser_44.stl', facetDiffuser);
shadeBtn('dlRocketBody', 'Building rocket body… (a minute)', 'noknok_shade_rocket_body_44.stl', rocketBody);
shadeBtn('dlRocketNose', 'Building rocket nose…', 'noknok_shade_rocket_nose_44.stl', rocketNose);
shadeBtn('dlStars', 'Building moon & stars lantern…', 'noknok_shade_stars_44.stl', starsLid);
shadeBtn('dlCar', 'Building police car…', 'noknok_shade_police_car_44.stl', policeCar);
shadeBtn('dlHeroHead', 'Building hero head…', 'noknok_shade_hero_head_44.stl', heroHead);
shadeBtn('dlHeroFace', 'Building hero face plate…', 'noknok_shade_hero_face_44.stl', heroFace);
shadeBtn('dlHeroBody', 'Building hero body…', 'noknok_shade_hero_body_44.stl', heroBody);
document.getElementById('dlHeroAsm').addEventListener('click', () => busyThen('Building assembled hero (preview)…', () => downloadBlob(toSTL(...heroAssembled(DOMES.d44)), 'noknok_shade_hero_ASSEMBLED_preview_44.stl')));
shadeBtn('dlEgg', 'Building red egg… (a minute)', 'noknok_shade_egg_44.stl', eggLid);
shadeBtn('dlFacet', 'Building facet globe… (a few seconds)', 'noknok_shade_facet_44.stl', facetLid);

// ---- save / load the 2D design (JSON) ----
// Serialise everything that defines the layout (Sets -> arrays). UI-only state (selection, active modes,
// label-editor fields) is intentionally left out.
function serializeDesign() {
  return {
    type: 'noknok-housing-configurator', version: 2,   // 2 = 5 mm grid (DEV-371); version 1 files belong to V8
    placed, edgeR, autoBox, labels, hooks, logos, logoDismissed,
    region: [...region],
    holes: [...holes], latches: [...latches],
    dtMale: [...dtMale], dtFemale: [...dtFemale], openings: [...openings],
    vents: [...vents], feet: [...feet], ears: [...ears], inner: [...inner], mounts,
  };
}
function saveDesign() {
  const json = JSON.stringify(serializeDesign(), null, 2);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type:'application/json' }));
  a.download = `noknok_housing_${placed.length}mod.json`; a.click();
  setStatus(`saved design · ${placed.length} module${placed.length!==1?'s':''} (.json)`);
}
// Restore a design. Tolerant: rejects non-noknok files, and skips any module key this build doesn't know
// (so a newer file can't crash an older tool) rather than throwing.
function loadDesign(data) {
  if (!data || data.type !== 'noknok-housing-configurator' || !Array.isArray(data.placed)) {
    setStatus('⚠ not a noknok design file'); return;
  }
  if (data.version !== 2) { setStatus('⚠ this design file is from the 10 mm grid version: open it in V8 (housing-configurator/V8/)'); return; }
  const unknown = [...new Set(data.placed.filter(p => !MODULES[p.key]).map(p => p.key))];
  placed  = data.placed.filter(p => MODULES[p.key]).map(p => ({ id:+p.id, key:p.key, x:+p.x, y:+p.y, rot:+p.rot||0,
    ...(+p.sink > 0 && canSink(MODULES[p.key]) ? { sink: Math.min(WELL.sinkMax, Math.max(WELL.sinkMin, +p.sink)) } : {}) }));
  const keptIds = new Set(placed.map(p => p.id));
  labels  = (data.labels || []).filter(l => keptIds.has(l.modId)).map(l => ({ id:+l.id, modId:+l.modId, side:l.side, text:String(l.text), size:+l.size }));
  hooks   = (data.hooks || []).map(h => ({ gx:+h.gx, gy:+h.gy }));
  logos   = (data.logos || []).map(l => ({ gx:+l.gx, gy:+l.gy, kind: LOGO_KINDS[l.kind] ? l.kind : 'sq10', rot: [90,180,270].includes(+l.rot) ? +l.rot : 0 }));
  selLogo = null;
  vents   = new Set(data.vents || []);   feet = new Set(data.feet || []);   ears = new Set(data.ears || []);   inner = new Set(data.inner || []);
  mounts  = (data.mounts || []).map(m => ({ x:+m.x, y:+m.y })).filter(m => Number.isFinite(m.x) && Number.isFinite(m.y));
  logoDismissed = !!data.logoDismissed;
  region  = new Set(data.region || []);
  holes   = new Set(data.holes || []);   latches  = new Set(data.latches || []);
  dtMale  = new Set(data.dtMale || []);  dtFemale = new Set(data.dtFemale || []);  openings = new Set(data.openings || []);
  autoBox = data.autoBox !== false;
  edgeR   = Math.max(0, Math.min(EDGE.max, +data.edgeR || 0));   // files from before rounding load square, as printed
  syncEdgeUI();
  selId   = null;
  nextId      = placed.reduce((m,p) => Math.max(m, p.id), 0) + 1;
  nextLabelId = labels.reduce((m,l) => Math.max(m, l.id), 0) + 1;
  update();
  setStatus(unknown.length
    ? `⚠ loaded, but skipped unknown module(s): ${unknown.join(', ')}`
    : `loaded design · ${placed.length} module${placed.length!==1?'s':''}`);
}
document.getElementById('saveDesign').addEventListener('click', saveDesign);
document.getElementById('loadDesign').addEventListener('click', () => document.getElementById('designFile').click());
document.getElementById('designFile').addEventListener('change', (e) => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { try { loadDesign(JSON.parse(r.result)); } catch(err) { setStatus('⚠ could not read that file: ' + err.message); } };
  r.readAsText(f);
  e.target.value = '';   // let the same file be chosen again
});

applyList(BUNDLED);
buildPalette();
update();
setStatus('add a module from the left');
loadList();
