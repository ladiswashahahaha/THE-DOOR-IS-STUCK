// The keys players choose: no key does two things, and what is stored always makes sense.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACTIONS, Keys, NONE, refused } from '../js/keys.js';
import { ORDERS } from '../js/orders.js';
import { PAD } from '../js/pad.js';

test('the usual keys: all allowed, none used twice', () => {
  const k = new Keys(), all = Object.values(ACTIONS).flatMap((d) => d.keys); assert.equal(new Set(all).size, all.length); assert.equal(Object.keys(k.map).length, all.length);
  for (const [a, d] of Object.entries(ACTIONS)) for (const c of d.keys) { assert.equal(refused(c, a), '', c); assert.equal(k.map[c], a); }
  for (const a of [...Object.keys(ORDERS), ...Object.values(PAD)]) assert.ok(ACTIONS[a], a);
  assert.equal(k.names().move, 'W A S D'); assert.equal(k.names().fire, 'Click'); assert.equal(k.all('gadget'), 'G or Middle mouse'); assert.equal(k.all('run'), 'Shift');
});
test('a key moves from one action to the other', () => {
  const k = new Keys(); assert.equal(k.set('point', 0, 'KeyF'), 'use'); assert.equal(k.map.KeyF, 'point'); assert.equal(k.map.KeyB, undefined); assert.equal(k.names().use, NONE); assert.equal(k.names().point, 'F');
  assert.equal(k.set('point', 1, 'KeyF'), null, 'from its first place to its second'); assert.deepEqual(k.of.point, [null, 'KeyF']); assert.equal(k.names().point, 'F');
  const again = new Keys(JSON.parse(JSON.stringify(k.mine))); assert.deepEqual(again.map, k.map); assert.deepEqual(Object.keys(k.mine).sort(), ['point', 'use'], 'only what changed is kept');
  k.set('point', 1, null); assert.equal(k.map.KeyF, undefined); k.reset(); assert.deepEqual(k.map, new Keys().map);
});
test('nonsense in the browser does no harm, and a chosen key goes before a usual one', () => {
  for (const raw of [null, 5, 'x', [], { fire: 3, nothing: ['KeyA'], use: [7, {}] }]) assert.ok(new Keys(raw).map.KeyW, JSON.stringify(raw));
  const k = new Keys({ prone: ['KeyG', 'KeyG'], aim: ['WheelUp', 'ControlLeft'] }); assert.deepEqual(k.of.prone, ['KeyG', null]); assert.deepEqual(k.of.gadget, [null, 'Mouse1']); assert.deepEqual(k.of.aim, [null, null]);
});
test('keys that can not be used', () => { for (const c of ['', 'ControlLeft', 'MetaLeft', 'Escape', 'F5']) assert.ok(refused(c, 'use'), c); assert.ok(refused('WheelUp', 'fire')); assert.equal(refused('WheelUp', 'point'), ''); });
test('the letters of the keyboard in front of you', () => { const k = new Keys(); k.learn([['KeyW', 'z'], ['Semicolon', 'ö'], ['Space', ' ']]); k.set('light', 0, 'Semicolon'); assert.equal(k.names().light, 'Ö'); assert.equal(k.names().move, 'Z A S D'); assert.equal(k.label('Space'), 'Space'); });
test('every key a text asks for exists', () => {
  const n = new Keys().names(), page = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), src = readFileSync(new URL('../js/missions.js', import.meta.url), 'utf8');
  for (const [, a] of page.matchAll(/data-key="(\w+)"/g)) assert.ok(n[a], a); for (const [, l] of page.matchAll(/data-keys="([\w ]+)"/g)) for (const a of l.split(' ')) assert.ok(ACTIONS[a], a);
  const asked = [...src.matchAll(/\b(?:press|hold|with|use|by) \{(\w+)\}/gi)].map((q) => q[1]); assert.ok(asked.length > 20); for (const a of asked) assert.ok(n[a], a);
});
