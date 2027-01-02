// The cover downloads are only available while the generated box matches the layout.
// node test/stale.mjs   SPDX-License-Identifier: MIT
import { loadTool } from './harness.mjs';
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : extra); };
const T = await loadTool(), copy = (d) => JSON.parse(JSON.stringify(d));
const region = []; for (let x = 20; x < 30; x++) for (let y = 20; y < 24; y++) region.push(`${x},${y}`);
const base = { type:'noknok-housing-configurator', version:2, autoBox:false, edgeR:3, logoDismissed:true, region,
  placed:[{ id:1, key:'buzzer', x:100, y:100, rot:0 }], holes:['20,20,S'], latches:['20,23,N', '20,20,W'] };
const on = () => ['download', 'dlTop', 'dlBottom'].map(id => T.el(id).disabled === false);
const ready = () => on().every(Boolean) && T.el('staleNote').hidden === true;
const stale = () => !on().some(Boolean) && T.el('staleNote').hidden === false;
const load = (change = () => {}) => { const d = copy(base); change(d); T.loadDesign(d); };

// --- before the first box
load(); ok(!on().some(Boolean) && T.el('staleNote').hidden === true, 'no box yet: downloads off, no out-of-date note');
await T.generate(); ok(ready(), 'after Generate: downloads on, no note');
T.render(); ok(ready(), 'drawing the same layout again (selection, mode, back to 2D) keeps them on');

// --- every kind of change switches them off, and going back switches them on
const changes = {
  'a moved module': d => { d.placed[0].x = 105; }, 'a rotated module': d => { d.placed[0].rot = 90; },
  'a second module': d => { d.placed.push({ id:2, key:'knob', x:125, y:100, rot:0 }); },
  'the edge rounding': d => { d.edgeR = 1; }, 'the box outline': d => { d.region.pop(); },
  'a power slot': d => { d.holes.push('26,20,S'); }, 'a latch': d => { d.latches.push('26,23,N'); },
  'a vent': d => { d.vents = ['26,23,N']; }, 'a label': d => { d.labels = [{ id:1, modId:1, side:'E', text:'Hi', size:5 }]; },
  'a cable hook': d => { d.hooks = [{ gx:27, gy:21 }]; }, 'a wall screw': d => { d.mounts = [{ x:140, y:110 }]; },
  'a logo': d => { d.logos = [{ gx:27, gy:21, kind:'sq10', rot:0 }]; },
};
for (const [name, change] of Object.entries(changes)) {
  load(change); const off = stale(); load();
  ok(off && ready(), `${name}: off after the change, on again when it is undone`, `off ${off}, back ${ready()}`); }
load(d => { d.region.reverse(); d.latches.reverse(); });
ok(ready(), 'the same layout in another order is still the same box');

// --- the steps of the issue, then a new box
T.addModule('knob'); ok(stale(), 'adding a module switches them off');
load(d => changes['a second module'](d)); await T.generate(); ok(ready(), 'generating again switches them on');
load(); ok(stale(), 'the layout of the box before that is out of date now');

// --- a board that changes in the live list, a change during the build, a failed build
load(); await T.generate();
T.MODULES.buzzer.clearance_top += 1; T.render(); const off = stale(); T.MODULES.buzzer.clearance_top -= 1; T.render();
ok(off && ready(), 'new board data from the live list counts as a change');
{ const building = T.generate(); load(changes['the edge rounding']); await building; ok(stale(), 'a change during the build counts'); }
load(); await T.generate(); const top = T.MODULES.buzzer.top; T.MODULES.buzzer.top = null;
console.log('(the TypeError below is on purpose)'); await T.generate(); T.MODULES.buzzer.top = top;
ok(!on().some(Boolean) && T.status().startsWith('generate error'), 'a failed build leaves no old box to download', T.status());

// --- dome lids and lamp shades follow the domes in the design, not the layout
const shown = (id) => T.el(id).disabled === false && T.el(id).style.display === 'block';
const dome = Object.keys(T.MODULES).find(k => T.MODULES[k].top?.dome === 'd44');
load(); await T.generate(); ok(!shown('dlDome') && !shown('dlEgg'), 'no dome: no lid or shade buttons');
load(d => { d.placed = [{ id:1, key:dome, x:100, y:100, rot:0 }]; }); ok(stale() && shown('dlDome') && shown('dlEgg'), 'dome in the design: lid and shades available, covers are not');
load(); ok(!shown('dlDome') && !shown('dlEgg'), 'dome removed: lid and shade buttons gone');

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
