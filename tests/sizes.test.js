import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, IDLE } from '../js/match.js';
import { MAPS } from '../js/map.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
const apart = (list) => { for (const a of list) for (const b of list) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y) > 0.49, 'nobody starts inside somebody else'); };

test('every team size from one to five, on both sides', () => {
  for (const side of ['attack', 'defend']) for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) {
    const m = new Match({ map: MAPS[(a + b) % MAPS.length].id, side, size: [a, b], seed: dice(a * 7 + b) }); m.prepare(); m.begin();
    assert.equal(m.team(side).length, a); assert.equal(m.team(m.other(side)).length, b); assert.equal(m.fighters.filter((f) => !f.bot).length, 1); assert.equal(m.player.team, side); apart(m.fighters);
  }
});
test('the sizes stay with the teams when they swap sides', () => {
  const m = new Match({ map: 'house', side: 'attack', size: [1, 4], seed: dice(5) }); m.prepare(); m.begin(); assert.equal(m.team('attack').length, 1); m.prepare(); m.begin(); assert.equal(m.side, 'defend'); assert.equal(m.team('defend').length, 1); assert.equal(m.team('attack').length, 4);
});
test('friends on both teams, each with their own loadout and place, all in one spot if they like', () => {
  for (const { id } of MAPS) {
    const people = [1, 2, 3, 4, 5].map((n) => ({ id: 'a' + n, name: 'A' + n, mine: true })).concat([1, 2, 3, 4, 5].map((n) => ({ id: 'b' + n, name: 'B' + n, mine: false }))), picks = {};
    for (const p of people) picks[p.id] = { kit: p.mine ? 'foghorn' : 'plasters', spot: 0 };
    const m = new Match({ map: id, side: 'attack', people, me: 'a1', seed: dice(9) }); m.prepare(); m.begin('hinges', 0, picks); assert.ok(m.fighters.every((f) => !f.bot)); assert.equal(m.player.name, 'A1'); assert.equal(m.player.gadget, 'charge'); assert.equal(m.fighters.find((f) => f.person === 'b3').gadget, 'firstaid');
    assert.equal(m.drones.length, 5, 'everybody gets a drone'); apart(m.fighters);
  }
});
test('a bot takes over from somebody who leaves', () => {
  for (const side of ['attack', 'defend']) { const m = new Match({ map: 'house', side, size: [1, 1], seed: dice(4) }); m.prepare(); m.begin(); m.skipPrep(); const f = m.player, was = { x: f.x, z: f.z }; m.takeOver(f); m.player = null; let far = 0; for (let t = 0; t < 30 && f.alive; t += 1 / 60) { m.step(1 / 60); m.events.length = 0; far = Math.max(far, Math.hypot(f.x - was.x, f.z - was.z)); } assert.ok(f.bot && far > 1, `${side}: goes somewhere`); }
});
test('small matches of bots come to an end', () => {
  for (const size of [[1, 1], [1, 4], [2, 3]]) { const m = new Match({ map: 'hotel', player: false, size, seed: dice(size[1]) }); m.prepare(); m.begin(); let t = 0; for (; t < 280 && m.phase !== 'done'; t += 1 / 30) { m.step(1 / 30); m.events.length = 0; } assert.equal(m.phase, 'done'); }
  void IDLE;
});
test('every defender can be the one who walks about, also the one with the door wedges', () => {
  for (let n = 0; n < 40; n++) { const m = new Match({ map: 'house', player: false, size: [1, 5], side: 'attack' }); m.prepare(); m.begin(); for (const f of m.team('defend')) f.brain.site = f.brain.roams ? null : f.brain.site; const w = m.team('defend')[n % 5]; w.gadget = 'wedge'; w.gadgets = 3; Object.assign(w.brain, { site: null, roams: true, post: m.brief.roam[0] }); for (let t = 0; t < 1; t += 1 / 30) m.step(1 / 30); }
});
