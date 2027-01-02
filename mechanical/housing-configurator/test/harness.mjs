// Runs the REAL main.js in plain Node: three.js and the DOM are replaced by do-nothing stubs, the geometry
// code (JSCAD) is untouched. loadTool() returns the internals the tests need. SPDX-License-Identifier: MIT
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export const ROOT = fileURLToPath(new URL('..', import.meta.url));

// a stub that can be called, constructed, read, written, iterated and used as a number
const stub = () => { const own = {}; const p = new Proxy(function () {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined
    : k === 'length' ? 0 : k in own ? own[k] : (own[k] = stub()),
  set: (_, k, v) => { own[k] = v; return true; }, apply: () => stub(), construct: () => stub() }); return p; };

const EXPORTS = ['MODULES', 'BOX', 'GRID', 'loadDesign', 'buildBox', 'printLayout', 'toSTL', 'boardModels', 'findCollisions',
  'boundaryWalls', 'applyList', 'loadList', 'meshIndex', 'insideMesh', 'loc', 'innerBlocked', 'mountProblem',
  'placeWallFeature', 'setSink', 'serializeDesign', 'modOf', 'footprint', 'featMid', 'KEYCAP', 'WELL', 'keycapGeom', 'render', 'keycapWell',
  'addModule', 'rotateSelected', 'removeSelected', 'moveSelected', 'recordStep', 'undo', 'redo', 'onKey', 'UNDO_MAX'];
// ref = a git revision of main.js to load instead of the working copy (for before/after comparison)
// fetchStub = what the page's fetch() does; default: no internet, so the built-in list is used
export async function loadTool(ref, fetchStub = async () => { throw new Error('offline'); }) {
  const src = ref ? execFileSync('git', ['show', `${ref}:./main.js`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 })
                  : readFileSync(ROOT + 'main.js', 'utf8');
  const has = EXPORTS.filter(n => src.includes(`function ${n}(`) || new RegExp(`const ${n}\\b`).test(src));
  const tail = `\nglobalThis.__tool = { ${has.join(', ')},
    setCovers: (f, b) => { asmFront = f; asmBack = b; }, status: () => statusEl.textContent,
    select: (id, logo = null) => { selId = id; selLogo = logo; }, selected: () => selLogo || selId, setDrag: (d) => { drag = d; },
    setWorking: (on) => { working = on; }, setEdgeR: (r) => { edgeR = r; },
    state: () => ({ placed, holes, latches, dtMale, dtFemale, openings, vents, feet, ears, inner, hooks, logos, region }) };`;
  const names = [...new Set(['OrbitControls', 'STLLoader', ...[...src.matchAll(/THREE\.(\w+)/g)].map(m => m[1])])];
  const out = await build({ stdin: { contents: src + tail, resolveDir: ROOT, sourcefile: 'main.js' }, bundle: true, write: false,
    format: 'iife', platform: 'browser', logLevel: 'error', nodePaths: [ROOT + 'node_modules'],
    plugins: [{ name: 'no-three', setup(b) {
      b.onResolve({ filter: /^three/ }, a => ({ path: a.path, namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: names.map(n => `export const ${n} = globalThis.__stub();`).join('') })); } }] });
  globalThis.__stub = stub;
  const byId = {}, document = stub(); document.getElementById = (id) => (byId[id] ||= stub());
  new Function('document', 'window', 'requestAnimationFrame', 'ResizeObserver', 'fetch', 'console', out.outputFiles[0].text)(document, stub(), () => 0, stub(), fetchStub, { ...console, warn: () => {} });
  return globalThis.__tool;
}

// modules: [{ key, x, y, rot, sink? }] in mm. Box = bounding rectangle + `pad` cells; a power slot on the first S wall
// (or opts.power) and a latch on the first wall of every other side.
export async function makeBox(T, modules, opts = {}) {
  const G = T.GRID, pad = opts.pad ?? 0, cells = [];
  const size = (p) => { const m = T.MODULES[p.key]; if (!m) throw new Error(`unknown module ${p.key}`);
    if (T.footprint) { const f = T.footprint({ rot:0, ...p }); return [f.w, f.h]; }   // a sunk button's tile is bigger
    return (p.rot || 0) % 180 ? [m.h, m.w] : [m.w, m.h]; };
  const x0 = Math.min(...modules.map(p => p.x / G)) - pad, x1 = Math.max(...modules.map(p => (p.x + size(p)[0]) / G)) + pad;
  const y0 = Math.min(...modules.map(p => p.y / G)) - pad, y1 = Math.max(...modules.map(p => (p.y + size(p)[1]) / G)) + pad;
  for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) cells.push(`${x},${y}`);
  T.loadDesign({ type: 'noknok-housing-configurator', version: T.GRID === 5 ? 2 : 1, autoBox: false, region: cells, edgeR: 3, logoDismissed: true,
    placed: modules.map((p, i) => ({ id: i + 1, rot: 0, ...p })),
    holes: [opts.power ?? `${x0},${y0},S`], latches: [`${x0},${y1 - 1},N`, `${x0},${y0},W`, `${x1 - 1},${y0},E`] });
  const box = await T.buildBox(); T.setCovers(box.front, box.back);
  return { ...box, width: (x1 - x0) * G, depth: (y1 - y0) * G };
}
