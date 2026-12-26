// Skirmish: people come back, takedowns are counted, one round decides it, and it is the same on every computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDLE, Match } from '../js/match.js';
import { Mirror } from '../js/mirror.js';
import { Relay } from '../js/relay.js';
import { MAPS } from '../js/map.js';
import { MODES, goalBar, goalMarks, goalText, numbers, winsOf } from '../js/modes.js';
import { SKIRMISH, safePlace } from '../js/skirmish.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
const start = ({ map = 'house', side = 'attack', seed = 5, player = true, size = [5, 5] } = {}) => { const m = new Match({ map, mode: 'skirmish', side, player, size, seed: dice(seed) }); m.prepare(); m.begin(); return m; };
const calm = (m) => { for (const f of m.fighters) if (f.bot) { f.bot = false; f.brain = null; } }; // nobody does anything
const run = (m, s) => { const seen = []; for (let t = 0; t < s && !['done', 'over'].includes(m.phase); t += 1 / 60) { m.step(1 / 60, m.player ? { ...IDLE, yaw: m.player.yaw } : null); seen.push(...m.events.splice(0)); } return seen; };

test('it starts within seconds, without drones, and says what it is about', () => { const m = start(); assert.equal(m.drones.length, 0); assert.match(goalText(m, 30, 2), /35 takedowns/); assert.deepEqual(goalMarks(m), []); assert.equal(winsOf(m), 1); run(m, SKIRMISH.prep + 0.1); assert.equal(m.phase, 'action'); assert.ok(m.clock > 290); assert.equal(new Match().quick, false); });
test('whoever goes down is dead at once, counts for the others, and is back whole after five seconds', () => {
  const m = start(); calm(m); run(m, 4.1); const f = m.player, foe = m.team('defend')[0]; f.guns[0].ammo = 1; f.gadgets = 0; const at = { x: f.x, z: f.z }; m.hurt(f, 500, foe, { how: 'Test' }); assert.ok(f.dead && !f.bleeding); run(m, 0.1); assert.deepEqual(numbers(m), [0, 1]); assert.match(goalBar(m).text, /Back in 5/);
  const seen = run(m, 5); assert.ok(seen.some((e) => e.type === 'back' && e.f === f)); assert.ok(f.alive && !f.dead && f.hp === f.max && f.gadgets > 0 && f.guns[0].ammo === f.guns[0].s.clip); assert.ok(Math.hypot(f.x - at.x, f.z - at.z) > 1); assert.equal(goalBar(m), null); assert.deepEqual(numbers(m), [0, 1]); assert.equal(m.phase, 'action');
});
for (const { id, name } of MAPS) test(`${name}: nobody comes back in sight of the other team, or in a wall`, () => {
  const m = start({ map: id }); calm(m); run(m, 4.1); for (const f of m.fighters) for (let k = 0; k < 6; k++) { const p = safePlace(m, f); assert.ok(m.world.fits(p.x, p.z, p.y, 1.7, 0.24), `${p.x} ${p.z} ${p.y}`); for (const o of m.team(m.other(f.team), true)) assert.ok(!m.world.clear(o.eye, { x: p.x, y: p.y + 1.4, z: p.z }) || Math.hypot(o.x - p.x, o.z - p.z) > 9); }
});
for (const { id, name } of MAPS) test(`${name}: bots keep at it until one team has enough`, () => { const m = start({ map: id, player: false, seed: 77 }); const seen = run(m, 330), top = Math.max(m.goal.points.attack, m.goal.points.defend); assert.equal(m.phase, 'over'); assert.ok(top >= m.goal.to || m.goal.points.attack !== m.goal.points.defend); assert.ok(seen.filter((e) => e.type === 'back').length > 15); assert.equal(m.score[0] + m.score[1], 1); });
test('even when the time is up: the next takedown decides it', () => { const m = start(); calm(m); run(m, 4.1); m.clock = 0.05; run(m, 2); assert.equal(m.phase, 'action'); m.hurt(m.team('defend')[0], 500, m.player, { how: 'Test' }); run(m, 0.1); assert.equal(m.over?.team, 'attack'); });
test('somebody on another computer sees the same score, and gets back up too', () => {
  const people = [{ id: 'h', name: 'Host', mine: true }, { id: 'a', name: 'Ann', mine: false }], host = new Match({ map: 'house', mode: 'skirmish', side: 'attack', size: [5, 5], people, me: 'h', seed: dice(9) }); let now = 0, off = 0, back = 0, apart = 0, wasOut = 0; const post = [], ann = new Mirror({ map: 'house', mode: 'skirmish', size: [5, 5], people, me: 'a', mine: false, side: 'attack', round: 0, score: [0, 0], send: (m) => sent.push(m), now: () => now }), sent = [];
  host.prepare(); ann.prepare({ side: host.side, round: 1, score: host.score, goal: JSON.parse(JSON.stringify(host.goal)) }); host.begin('hinges'); const relay = new Relay(host, ['a'], (to, q) => post.push(typeof q === 'string' ? q : JSON.stringify(q)));
  for (let t = 0; t < 90 && host.phase === 'prep' || host.phase === 'action' && t < 90; t += 1 / 60) {
    now += 1 / 60; for (const q of sent.splice(0)) relay.hear('a', JSON.parse(JSON.stringify(q))); if (!wasOut && t > 30) { const h = host.fighters.find((f) => f.person === 'a'); host.hurt(h, 500, host.player, {}); } host.step(1 / 60, { ...IDLE, yaw: host.player.yaw }); relay.after(1 / 60); host.events.length = 0; for (const s of post.splice(0)) { const q = JSON.parse(s); if (q.k === 'begin') ann.begin(q); else ann.hear(q); } ann.step(1 / 60, { ...IDLE, yaw: ann.player?.yaw ?? 0 });
    for (const e of ann.events.splice(0)) if (e.type === 'back' && e.f === ann.player) back++; const h = host.fighters.find((f) => f.person === 'a'), a = ann.player; if (!a.alive) wasOut++;
    off = numbers(ann)[0] === numbers(host)[1] && a.alive === h.alive ? 0 : off + 1 / 60; assert.ok(off < 0.15, `told soon enough at ${t.toFixed(1)}`); apart = a.alive && h.alive && Math.hypot(a.x - h.x, a.z - h.z) > 0.6 ? apart + 1 / 60 : 0; assert.ok(apart < 0.3, `in the same place at ${t.toFixed(1)}`);
  }
  assert.ok(back > 0 && wasOut > 0, 'Ann went down and came back'); assert.deepEqual(ann.goal.points, host.goal.points);
});
