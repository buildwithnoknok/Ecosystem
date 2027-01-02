// The design is kept in the browser (localStorage) and restored after a reload. Each loadTool() is one page visit.
// node test/keep.mjs   SPDX-License-Identifier: MIT
import { loadTool } from './harness.mjs';
import { BUNDLED } from '../housing-list-data.js';
import { LIST_URL, profileUrl } from '../profile.js';
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : extra); };
const db = new Map(), log = []; let broken = '';   // broken: 'all' = every access throws, 'full' = only writing does
const setStorage = (get) => Object.defineProperty(globalThis, 'localStorage', { configurable: true, get });
const area = { getItem: k => db.has(k) ? db.get(k) : null, removeItem: k => { log.push('remove'); db.delete(k); },
  setItem: (k, v) => { log.push('set'); if (broken === 'full') throw new Error('QuotaExceededError'); db.set(k, v); } };
setStorage(() => { if (broken === 'all') throw new Error('SecurityError'); return area; });
const tick = () => new Promise(r => setTimeout(r, 20));
const visit = async (fetchStub) => { const T = await loadTool(undefined, fetchStub); await tick(); return T; };
// a live list: the built-in one plus extra entries; `change` edits the copy
const live = (change) => { const d = structuredClone(BUNDLED); change(d);
  return async (url) => { const e = d.list.modules.find(m => !m.builtin && profileUrl(m) === url);
    const body = url === LIST_URL ? d.list : e && d.profiles[e.key]; return { ok: !!body, status: body ? 200 : 404, json: async () => structuredClone(body) }; }; };
const withNew = (d) => { d.list.modules.push({ key:'new_board', name:'New board', profile:'thirdparty-profiles/new_board.json' });
  d.profiles.new_board = structuredClone(d.profiles.buzzer); };
const design = (d) => ({ type:'noknok-housing-configurator', version:2, autoBox:true, edgeR:2, logoDismissed:true, ...d });
const buzzer = { id:1, key:'buzzer', x:100, y:100, rot:90 }, fresh = { id:2, key:'new_board', x:140, y:100, rot:0 };
const text = (T) => JSON.stringify(T.serializeDesign());

// --- plain reload
let T = await visit(); const KEY = T.KEEP_KEY; ok(/v2$/.test(KEY), 'the key carries a version', KEY);
T.keepNow(); ok(!log.length, 'an untouched empty page writes nothing');
T.loadDesign(design({ placed:[buzzer], holes:['20,20,S'], latches:['20,23,N'] })); T.keepNow(); const saved = text(T);
ok(db.get(KEY) === saved, 'a change is stored'); log.length = 0; T.keepNow(); ok(!log.length, 'no change, no write');
T = await visit(); ok(text(T) === saved, 'after a reload the design is the same (offline)', text(T)); T.keepNow(); ok(!log.length, 'restoring writes nothing');
T = await visit(live(() => {})); ok(text(T) === saved, 'after a reload the design is the same (live list)');
T.state().placed[0].x = 120; T.render(); await new Promise(r => setTimeout(r, 600)); ok(JSON.parse(db.get(KEY)).placed[0].x === 120, 'render() stores by itself after a moment');

// --- the live list against the restored design
db.set(KEY, saved);
T = await visit(live(d => { d.profiles.buzzer.clearance_top += 3; }));
{ const B = await visit(); ok(T.MODULES.buzzer.clearance_top === B.MODULES.buzzer.clearance_top + 3, 'a restored module gets the live geometry'); }
T = await visit(live(d => { d.list.modules = d.list.modules.filter(e => e.key !== 'buzzer'); })); ok(text(T) === saved, 'a module that left the live list stays in the design');

const both = JSON.stringify(design({ placed:[buzzer, fresh], holes:['28,20,S'] })); db.set(KEY, both); log.length = 0;
T = await visit(live(withNew)); ok(T.state().placed.length === 2 && T.state().holes.has('28,20,S'), 'a module only the live list has is restored, with its wall features');
T.keepNow(); ok(db.get(KEY) === both, 'and the stored design is untouched');
T.state().placed[0].x = 90; T.keepNow(); ok(JSON.parse(db.get(KEY)).placed.length === 2, 'a later change stores both modules');

db.set(KEY, both); log.length = 0;
T = await visit(); ok(T.state().placed.length === 1, 'offline: restored without the unknown module');
T.state().placed[0].x = 90; T.keepNow(); ok(!log.length && db.get(KEY) === both, 'offline: a change does not overwrite the stored design');
T = await visit(live(withNew)); ok(T.state().placed.length === 2, 'back online: the whole design is there');
T = await visit(); T.keepThis(); ok(JSON.parse(db.get(KEY)).placed.length === 1, '"continue without them" stores what is on screen');

// an edit made before the list arrives is never thrown away
db.set(KEY, both); { let go; const gate = new Promise(r => { go = r; }), f = live(withNew);
  T = await visit(async (u) => { await gate; return f(u); }); T.state().placed[0].x = 90; T.render(); T.keepNow(); go(); await tick();
  ok(T.MODULES.new_board && T.state().placed[0].x === 90 && db.get(KEY) === both, 'edited while the list loads: the edit stays, the stored design too'); }
db.set(KEY, saved); { let go; const gate = new Promise(r => { go = r; }), f = live(withNew);
  T = await visit(async (u) => { await gate; return f(u); }); T.state().placed[0].x = 90; T.render(); T.keepNow(); go(); await tick();
  ok(T.state().placed[0].x === 90 && JSON.parse(db.get(KEY)).placed[0].x === 90, 'edited and stored while the list loads: the edit stays'); }

// --- start new, emptied design
T.startNew(); ok(!T.state().placed.length && !db.has(KEY) && T.serializeDesign().edgeR === 3, '"start new" empties the page and the store');
T = await visit(); ok(!T.state().placed.length, 'and it stays empty after a reload');

// --- entries that can't be used
for (const [name, v] of [['not JSON', '{oops'], ['null', 'null'], ['foreign', '{"a":1}'], ['version 1', JSON.stringify({ ...design({ placed:[buzzer] }), version:1 })],
  ['broken module', JSON.stringify(design({ placed:[null] }))], ['broken field', JSON.stringify(design({ placed:[buzzer], region:5 }))], ['broken labels', JSON.stringify(design({ placed:[buzzer], labels:{} }))]]) {
  db.set(KEY, v); T = await visit(); ok(!T.state().placed.length && /add a module/.test(T.status()), `${name}: starts empty`, T.status());
  T.loadDesign(design({ placed:[buzzer] })); T.keepNow(); ok(JSON.parse(db.get(KEY)).placed.length === 1, `${name}: the next design is stored`); }

// --- storage that fails
for (const b of ['all', 'full']) { db.clear(); broken = b; T = await visit(); T.loadDesign(design({ placed:[buzzer] })); T.keepNow();
  ok(T.state().placed.length === 1, `storage ${b === 'all' ? 'blocked' : 'full'}: the tool works`); T.startNew(); ok(!T.state().placed.length, '   and so does "start new"');
  T.loadDesign(design({ placed:[buzzer] })); T.keepNow(); broken = ''; T.keepNow(); ok(db.has(KEY), '   stored again once it works'); }

console.log(fails ? `\nFAIL: ${fails}` : '\nPASS'); process.exit(fails ? 1 : 0);
