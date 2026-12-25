import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/world.js';
import { Match, IDLE } from '../js/match.js';
import { OPS, RULES, opsOf } from '../js/ops.js';
import { SITES, SPAWNS, roomAt } from '../js/map.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
const begin = (side = 'attack', op) => { const m = new Match({ side, seed: dice(7) }); m.prepare(); m.begin(op ?? opsOf(side)[0].id); return m; };
const still = (m) => { for (const f of m.fighters) if (f.brain) f.brain.step = () => ({ ...IDLE, yaw: f.yaw }); };
const run = (m, seconds, input = {}) => { const seen = []; for (let t = 0; t < seconds; t += 1 / 60) { m.step(1 / 60, { ...IDLE, yaw: m.player.yaw, ...input }); seen.push(...m.events.splice(0)); } return seen; };
const place = (f, x, z, yaw = 0) => Object.assign(f, { x, z, yaw });

test('five against five, one of them the player', () => {
  const m = begin(); assert.equal(m.team('attack').length, 5); assert.equal(m.team('defend').length, 5); assert.equal(m.fighters.filter((f) => !f.bot).length, 1); assert.equal(m.player.team, 'attack');
});
test('from every start there is a way to every thermostat', () => {
  const w = new World(); for (const s of SPAWNS) for (const t of SITES) assert.ok(w.path(s.x, s.z, t.anchors[0][0], t.anchors[0][1])?.length, `${s.name} to ${t.name}`);
});
test('attackers spend the setup on a drone, not on their feet', () => {
  const m = begin(); still(m); const d = m.drones.find((o) => o.f === m.player), x = m.player.x, z = m.player.z; run(m, 3, { z: -1, run: true, yaw: d.yaw }); assert.ok(roomAt(d.x, d.z), 'the drone went in under a shut door'); assert.equal(m.player.x, x); assert.equal(m.player.z, z); assert.equal(m.phase, 'prep'); assert.equal(roomAt(m.player.x, m.player.z), null);
});
test('a stuck door opens after enough kicks', () => {
  const m = begin(); still(m); m.skipPrep(); const door = m.world.doors.find((d) => d.kicks === 2); for (let i = 0; i < 2; i++) { assert.equal(door.open, false); m.kick(door, m.player, { x: 1, y: 0, z: 0 }); } assert.equal(door.open, true);
});
test('a charge makes a hole you can walk through', () => {
  const m = begin('attack', 'hinges'); still(m); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); place(m.player, 12, 5.3, Math.PI);
  const seen = run(m, 2.5, { gadget: true, yaw: Math.PI }); assert.ok(seen.some((e) => e.type === 'planted')); place(m.player, 9, 1.5, Math.PI); assert.ok(run(m, 4).some((e) => e.type === 'boom'));
  let through = 0; for (let y = 0.3; y < 1.8; y += 0.2) if (!m.world.ray(12, y, 5.3, 0, 0, 1, 1.4)) through++; assert.ok(through >= 6, `${through} of 8 heights clear`);
});
test('steel stops bullets, plain walls do not', () => {
  for (const steel of [false, true]) {
    const m = begin(); still(m); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); place(m.player, 9.5, 4.8, Math.PI); const w = m.world.ray(9.5, 1.4, 4.8, 0, 0, 1, 3).wall;
    if (steel) assert.ok(m.world.reinforce(w, 9.5 - w.x0)); const enemy = m.team('defend')[0]; place(enemy, 9.5, 7.2); run(m, 2.5, { fire: true, aim: true, yaw: Math.PI }); assert.equal(enemy.hp < 100, !steel, steel ? 'through steel' : 'through plaster');
  }
});
test('turning the thermostat down wins it for the attackers', () => {
  const m = begin(); still(m); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); const s = m.site, inward = s.anchors[0]; void inward;
  let done = false; for (let k = 0; k < 8 && !done; k++) { const a = (k * Math.PI) / 4, x = s.x + Math.sin(a) * 0.75, z = s.z + Math.cos(a) * 0.75; if (!roomAt(x, z)) continue; place(m.player, x, z, a); done = run(m, RULES.dial + 1, { use: true, yaw: a }).some((e) => e.type === 'finish'); }
  assert.ok(done); assert.equal(m.over.team, 'attack'); assert.equal(m.over.mine, true); assert.deepEqual(m.score, [1, 0]);
});
test('time running out wins it for the defenders, and the sides swap', () => {
  const m = begin(); still(m); m.skipPrep(); for (const f of m.team('defend')) place(f, -8, 20); m.clock = 0.2; run(m, 1); assert.equal(m.over.team, 'defend'); run(m, RULES.end + 0.5); assert.equal(m.phase, 'done'); m.prepare(); assert.equal(m.side, 'defend');
});
test('every operator belongs to a side and can start a round', () => { for (const [id, o] of Object.entries(OPS)) assert.equal(begin(o.side, id).player.op, id); });
test('bots finish whole rounds by themselves', () => {
  for (let seed = 1; seed <= 4; seed++) { const m = new Match({ player: false, seed: dice(seed) }); m.prepare(); m.begin(); let n = 0; while (m.phase !== 'done' && m.phase !== 'over' && n++ < 30 * 200) { m.step(1 / 30); m.events.length = 0; for (const f of m.fighters) assert.ok(Number.isFinite(f.x + f.z + f.yaw + f.pitch)); } assert.ok(m.over, `seed ${seed}`); }
});
test('a drone marks a defender it can see, and dies to one bullet', () => {
  const m = begin(); still(m); const d = m.drones.find((o) => o.f === m.player), foe = m.team('defend')[0]; for (const f of m.team('defend')) place(f, -8, 20); Object.assign(d, { x: 9.5, z: 4.9, y: 0, yaw: 0 }); place(foe, 9.5, 3.2, Math.PI);
  const seen = run(m, 0.5, { fire: true, yaw: 0, pitch: 0.4 }); assert.ok(seen.some((e) => e.type === 'mark' && e.f === foe)); assert.ok(m.pings.some((p) => p.f === foe && p.team === 'attack'));
  d.hit(foe); assert.equal(d.alive, false); assert.ok(run(m, 4).some((e) => e.type === 'droneUp'));
});
test('the setup lasts its whole time and nothing cuts it short', () => {
  const m = begin(); still(m); run(m, RULES.prep - 1, { use: true, fire: true, ready: true, vault: true }); assert.equal(m.phase, 'prep'); run(m, 1.5); assert.equal(m.phase, 'action');
});
