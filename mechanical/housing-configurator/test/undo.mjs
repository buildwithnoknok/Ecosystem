// Undo / redo and the keyboard shortcuts.   node test/undo.mjs      SPDX-License-Identifier: MIT
import { loadTool } from './harness.mjs';
let fails = 0; const ok = (c, name, extra = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : extra); };
const T = await loadTool(), G = T.GRID;
const snap = () => JSON.stringify(T.serializeDesign()), mod = (id) => T.state().placed.find(p => p.id === id);
const el = (kind) => ({ matches: (sel) => kind === 'text' ? sel.startsWith('input:not') : kind === 'range' ? sel === 'input[type=range]' : false });
const key = (k, o = {}) => { let stopped = false; T.onKey({ key:k, target:el(), preventDefault() { stopped = true; }, ...o }); return stopped; };
const cells = []; for (let x = 20; x < 32; x++) for (let y = 20; y < 30; y++) cells.push(`${x},${y}`);
const design = (extra = {}) => ({ type:'noknok-housing-configurator', version:2, autoBox:false, region:cells, edgeR:3, logoDismissed:true,
  placed:[{ id:1, key:'buzzer', x:100, y:100, rot:0 }, { id:2, key:'knob', x:130, y:100, rot:0 }],
  labels:[{ id:1, modId:1, side:'N', text:'Hi', size:5 }], logos:[{ gx:28, gy:27, kind:'sq10', rot:0 }], hooks:[{ gx:20, gy:27 }],
  holes:['21,20,S'], latches:['20,22,W'], vents:['31,22,E'], mounts:[{ x:125, y:140 }], ...extra });
const undoAll = () => { let n = 0; for (let s = snap(); T.undo(), snap() !== s; s = snap()) n++; return n; };

// --- steps
const empty = snap();
T.undo(); T.redo(); ok(snap() === empty, 'nothing to undo or redo at the start');
T.loadDesign(design()); const loaded = snap();
ok(JSON.parse(loaded).labels.length === 1 && JSON.parse(loaded).logos.length === 1, 'the test design loads complete', loaded);
T.undo(); ok(snap() === empty, 'undo takes back loading a file'); T.redo(); ok(snap() === loaded, 'redo loads it again, everything in it');
T.select(1); T.removeSelected(); const removed = snap();
ok(!mod(1) && !T.serializeDesign().labels.length, 'remove drops the module and its label');
T.undo(); ok(snap() === loaded, 'undo brings both back'); T.redo(); ok(snap() === removed, 'redo removes them again'); T.undo();
T.render(); T.select(2); T.render(); T.undo(); ok(snap() === empty, 'selecting is no step');
T.redo(); T.select(2); T.loadDesign({ type:'other' }); T.undo(); ok(snap() === empty, 'a refused file is no step'); T.redo();

T.setDrag({ id:1 }); const x0 = mod(1).x;
for (let i = 1; i <= 3; i++) { mod(1).y -= G; T.render(); }
T.undo(); key('Delete'); ok(mod(1).y === 100 - 3*G, 'undo and keys do nothing during a drag');
T.setDrag(null); T.recordStep(); T.undo(); ok(snap() === loaded && mod(1).x === x0, 'one drag = one step');
T.redo(); ok(mod(1).y === 100 - 3*G, 'redo of the drag'); T.undo();
T.setEdgeR(3.5); T.setEdgeR(4.5); T.recordStep(); T.undo(); ok(T.serializeDesign().edgeR === 3, 'one slider move = one step');
T.select(2); T.moveSelected(1, 0); T.redo(); ok(T.serializeDesign().edgeR === 3, 'a new change clears redo'); T.undo();
ok(snap() === loaded, 'back to the loaded design');
T.select(1); ok(T.setSink(mod(1), 5) !== '', 'refused sink'); T.render(); T.undo(); ok(snap() === empty, 'a refused action is no step'); T.redo();
T.setWorking(true); T.undo(); ok(snap() === loaded, 'no undo while the tool is busy'); T.setWorking(false);

// --- shortcuts
T.select(2);
ok(key('ArrowRight') && mod(2).x === 135, 'arrow right = 5 mm'); ok(key('ArrowUp') && mod(2).y === 105, 'arrow up = 5 mm');
ok(key('z', { ctrlKey:true }) && mod(2).y === 100 && T.selected() === 2, 'Ctrl+Z, the module stays selected');
key('Z', { ctrlKey:true, shiftKey:true }); ok(mod(2).y === 105, 'Ctrl+Shift+Z');
key('z', { metaKey:true }); key('y', { ctrlKey:true }); ok(mod(2).y === 105, 'Cmd+Z, Ctrl+Y');
key('я', { ctrlKey:true, code:'KeyZ' }); ok(mod(2).y === 100, 'Ctrl+Z on a non-Latin keyboard');
for (const k of ['z', 'r', 'Delete', 'ArrowLeft', 'Escape']) ok(!key(k, { target:el('text'), ctrlKey: k === 'z' }), `${k} in the label field is left alone`);
ok(!key('ArrowLeft', { target:el('range') }) && mod(2).x === 135, 'a slider keeps its arrow keys');
ok(key('z', { target:el('range'), ctrlKey:true }) && mod(2).x === 130, 'Ctrl+Z works after using a slider');
ok(!key('r', { ctrlKey:true }) && !key('r', { metaKey:true }) && !key('ArrowLeft', { altKey:true }) && mod(2).rot === 0, 'Ctrl+R, Cmd+R and Alt+Left stay with the browser');
ok(key('r') && mod(2).rot === 90, 'R rotates'); ok(!key('r', { repeat:true }) && mod(2).rot === 90, 'holding R turns once');
key('Backspace'); ok(!mod(2), 'Backspace removes'); ok(!key('Delete'), 'Delete without a selection does nothing');
T.undo(); T.select(2); ok(key('Escape') && T.selected() === null && mod(2), 'Esc deselects'); ok(!key('ArrowLeft'), 'arrows without a selection are left alone');
T.select(null, T.state().logos[0]); key('ArrowLeft'); ok(T.state().logos[0].gx === 27, 'arrows move a logo');
key('z', { ctrlKey:true }); ok(T.state().logos[0].gx === 28 && T.selected() === T.state().logos[0], 'undo keeps the logo selected');
key('Delete'); ok(!T.state().logos.length && T.serializeDesign().logoDismissed, 'Delete removes a logo'); T.undo();
ok(T.state().logos.length === 1, 'undo brings the logo back');

// --- arrows: collisions and the design area
T.loadDesign(design({ placed:[{ id:1, key:'buzzer', x:0, y:0, rot:0 }, { id:2, key:'knob', x:20, y:0, rot:0 }, { id:3, key:'knob', x:340, y:220, rot:0 }], labels:[], autoBox:true }));
const corner = snap(); T.select(1); for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowRight']) key(k);
ok(snap() === corner && /no room/.test(T.status()), 'refused at the edge and at a neighbour, with a message', T.status());
T.select(3); key('ArrowRight'); key('ArrowUp'); ok(snap() === corner, 'refused at the far edge');

// --- the default logo that render() adds belongs to the step that made it appear; the history is capped
T.loadDesign(design({ placed:[], labels:[], logos:[], holes:[], latches:[], vents:[], hooks:[], mounts:[], logoDismissed:false })); const before = snap();
T.addModule('buzzer'); T.select(null); T.render(); T.undo(); ok(snap() === before, 'adding a module (and what the tool adds with it) = one step');
T.redo(); ok(T.state().placed.length === 1 && T.selected() === null, 'redo adds it again');
T.select(1); for (let i = 0; i < T.UNDO_MAX + 20; i++) T.moveSelected(i % 2 ? -1 : 1, 0);
ok(undoAll() === T.UNDO_MAX, `at most ${T.UNDO_MAX} steps are kept`);
console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
