// Modules stay on the design area (issue #30: one could be dragged off it and disappear)   node test/area.mjs
// SPDX-License-Identifier: MIT
import { loadTool } from './harness.mjs';
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : extra); };
const T = await loadTool(), W = 360, H = 240;
const load = (placed, extra = {}) => { T.loadDesign({ type:'noknok-housing-configurator', version:2, autoBox:true, edgeR:3, logoDismissed:true,
  placed: placed.map((p, i) => ({ id:i + 1, rot:0, ...p })), ...extra }); return T.state().placed[0]; };
const at = (p) => `${p.x},${p.y}`;
const goes = (p, x, y, want, name) => { T.dragModule(p, x, y); ok(at(p) === want, name, at(p)); };

let p = load([{ key:'buzzer', x:100, y:100 }]);              // 20 x 20 mm
goes(p, -50, 101, '0,100', 'stops at the left edge');
goes(p, 999, 100, `${W - 20},100`, 'right edge');
goes(p, 100, -50, '100,0', 'bottom edge');
goes(p, 100, 999, `100,${H - 20}`, 'top edge');
goes(p, -50, 63, '0,65', 'slides along the edge');
goes(p, -50, -50, '0,0', 'corner');
goes(p, 42, 57, '40,55', 'inside: snaps to 5 mm as before');

p = load([{ key:'display', x:100, y:100, rot:90 }]);         // 40 x 30 mm, turned
goes(p, 999, 999, `${W - 30},${H - 40}`, 'a turned module stops with its turned size');

p = load([{ key:'buzzer', x:100, y:100 }, { key:'knob', x:0, y:100 }]);
ok(!T.dragModule(p, -50, 100) && at(p) === '100,100', 'another module at the edge still blocks');

const label = (side) => ({ labels:[{ id:1, modId:1, side, text:'hi', size:4 }] });
for (const [side, x, y, want] of [['W', -50, 100, '10,100'], ['E', 999, 100, `${W - 30},100`], ['S', 100, -50, '100,10'], ['N', 100, 999, `100,${H - 30}`]]) {
  p = load([{ key:'buzzer', x:100, y:100 }], label(side)); goes(p, x, y, want, `its label on side ${side} stays on the area too`); }

p = load([{ key:'display', x:100, y:H - 30 }]);
ok(!T.rotateModule(p) && p.rot === 0, 'rotating is refused if it would stick out');
p = load([{ key:'display', x:100, y:100 }]); ok(T.rotateModule(p) && p.rot === 90, 'rotating inside works');

const led = Object.keys(T.MODULES).find(k => { p = load([{ key:k, x:100, y:100 }]); return !T.setSink(p, 5); });
p = load([{ key:led, x:W - 20, y:100 }]); ok(T.setSink(p, 5) !== '' && !p.sink, 'sinking at the right edge is refused (the tile grows)');
p = load([{ key:led, x:W - 25, y:100 }]); ok(T.setSink(p, 5) === '' && p.sink === 5, 'with 5 mm of room it works');

p = load([{ key:'buzzer', x:-50, y:110 }]);
ok(T.state().selId === 1 && /outside the design area/.test(T.status()), 'a file with a module out of sight: it is selected, with a message', T.status());
p = load([{ key:'buzzer', x:-10, y:110 }]); ok(T.state().selId === null, 'partly visible: loads as before');
goes(p, -10, 110, '0,110', 'and a drag brings it back');
console.log(fails ? `\n${fails} FAILED` : '\nall ok'); process.exit(fails ? 1 : 0);
