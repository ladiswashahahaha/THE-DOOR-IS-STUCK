// The shooting range: targets that can be hit, a course that can be finished, and nothing that spills into real matches.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, MAP, PLANS, useMap, roomAt } from '../js/map.js';
import { IDLE, Match } from '../js/match.js';
import { Range } from '../js/range.js';
import { OPS, opsOf } from '../js/ops.js';

const dice = (n) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const range = (kit = 'hinges', side = 'attack', best = null) => { const r = new Range({ kit: opsOf(side).some((o) => o.id === kit) ? kit : opsOf(side)[0].id, side, best, seed: dice(5) }); r.begin(); return r; };
const run = (r, s, input = {}) => { const all = []; for (let t = 0; t < s; t += 1 / 60) { r.step(1 / 60, { ...IDLE, yaw: r.player.yaw, pitch: r.player.pitch, ...input }); all.push(...r.events); r.events.length = 0; } return all; };
/** Looks at a spot, and fires once down the sight. */
const shoot = (r, t, v) => { const f = r.player, at = () => { const e = f.sight, x = t.x - e.x, z = t.z - e.z; return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(t.y + v - e.y, Math.hypot(x, z)) }; }; for (let k = 0; k < 40; k++) { r.step(1 / 60, { ...IDLE, ...at(), aim: true }); r.events.length = 0; } r.step(1 / 60, { ...IDLE, ...at(), aim: true, fire: true }); const e = r.events.slice(); r.events.length = 0; run(r, 0.3); return e; };

test('the range is not one of the buildings a match can be in, unless it is asked for', () => {
  assert.ok(!MAPS.some((m) => m.id === 'range')); assert.ok(PLANS.some((p) => p.id === 'range')); for (let k = 1; k < 40; k++) assert.notEqual(new Match({ seed: dice(k * 977) }).map.id, 'range'); useMap('range'); assert.ok(MAP.lamps.every((l) => l.on));
});
test('every target stands on a floor with room round it, and can be reached', () => {
  const r = range(), w = r.world; r.ready(); assert.equal(r.targets.filter((t) => t.course).length, 15);
  for (const p of [...r.map.course, ...r.map.lanes.map((l) => ({ ...l, y: 0 }))]) { assert.ok(roomAt(p.x, p.z, p.y), `${p.x} ${p.z}`); assert.ok(Math.abs(w.floorAt(p.x, p.z, p.y) - p.y) < 0.01, `floor ${p.x} ${p.z} ${p.y}`); assert.ok(w.fits(p.x, p.z, p.y, 1.7, 0.2), `room ${p.x} ${p.z} ${p.y}`); }
});
test('a target takes a hit, says what it was, falls to the head at once and comes back whole', () => {
  const r = range(), f = r.player, t = r.targets[2]; f.z = t.z; f.x = 4;
  const e = shoot(r, t, 1.1); assert.ok(e.some((q) => q.type === 'target' && q.what === 'paper')); assert.match(r.said, /^Body, \d+ at 1\d(\.\d)? m/); assert.equal(t.hits.length, 1); assert.ok(t.up && t.taken > 0 && t.taken < 100);
  shoot(r, t, 1.62); assert.match(r.said, /^Head/); assert.ok(!t.up); run(r, 3); assert.ok(t.up && t.lift === 1 && !t.hits.length && !t.taken);
});
test('steel stops a bullet, paper lets it through', () => {
  const r = range(), f = r.player; f.x = 4; f.z = 3.1; const e = shoot(r, r.targets[1], 1.1), s = e.find((q) => q.type === 'shot'); assert.ok(s.ends[0].x < 16.05); f.z = 1.2; const p = shoot(r, r.targets[0], 1.1).find((q) => q.type === 'shot'); assert.ok(p.ends[0].x > 30);
});
test('bullets, gear and health come back, and nothing here kills you', () => {
  const r = range('burglar'), f = r.player; run(r, 0.1); const n = f.gadgets; f.guns[0].spare = 0; f.gadgets = 0; r.hurt(f, 500, null, {}); assert.ok(f.alive && f.hp >= 1); run(r, 12); assert.equal(f.gadgets, n); assert.ok(f.guns[0].spare > 0); assert.equal(f.hp, f.max);
});
test('you can do what both sides can: a rope outside and boards on a doorway', () => {
  const r = range(), f = r.player; Object.assign(f, { x: 11.5, z: 25, y: 0 }); f.yaw = 0; assert.equal(r.offer(f)?.kind, 'rope'); assert.equal(f.team, 'attack'); Object.assign(f, { x: 4, z: 17.2 }); f.yaw = Math.PI; assert.equal(r.offer(f)?.kind, 'board'); assert.equal(f.team, 'attack');
});
test('the course: hold the button, a count, targets that come up when you see them, and a time that counts the bystanders', () => {
  const r = range('hinges', 'attack', 200), f = r.player, s = r.map.start; Object.assign(f, { x: 6.8, z: 13 }); assert.equal(r.offer(f)?.id, 'paper'); const e = run(r, 1.2, { use: true }); assert.ok(e.some((q) => q.type === 'rebuilt')); assert.equal(r.course.state, 'ready');
  run(r, 1, { z: -1 }); assert.ok(Math.hypot(f.x - s.x, f.z - s.z) < 0.1, 'nobody sets off early'); const go = run(r, 2.5); assert.ok(go.some((q) => q.type === 'course' && q.what === 'go'));
  const friend = r.targets.find((t) => t.friend); let done = null;
  for (const t of [friend, ...r.targets.filter((q) => q.course && !q.friend)]) { const n = { x: Math.sin(t.yaw), z: Math.cos(t.yaw) }; Object.assign(f, { x: t.x + n.x * 1.0, z: t.z + n.z * 1.0, y: t.y, vx: 0, vz: 0 }); run(r, 0.6); assert.ok(t.up, `comes up at ${t.x} ${t.z} ${t.y}`); r.mark(t, 100, true, 1.5, { u: 0, v: 1.62 }); done ??= r.events.find((q) => q.what === 'done'); done = run(r, 0.1).find((q) => q.what === 'done') ?? done; }
  assert.ok(done, 'finished'); assert.ok(done.best && done.time > 5 && done.time < 200); assert.equal(r.course, null); assert.equal(r.best, done.time); assert.match(done.text, /with 5 s extra\. Your best, by/);
});
test('the course can be walked from the start to every target', () => {
  const r = range(), w = r.world; for (const q of w.walls) if (q.kind === 'door') w.openDoor(q); w.refresh(); const s = r.map.start, seen = new Set(), todo = [[s.x, s.z, 0]], key = (x, z, y) => `${Math.round(x * 4)} ${Math.round(z * 4)} ${Math.round(y)}`; seen.add(key(...todo[0]));
  while (todo.length) { const [x, z, y] = todo.pop(); for (const [dx, dz] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) { const nx = x + dx, nz = z + dz; if (nx < 0 || nx > 44 || nz < 0 || nz > 24) continue; const ny = w.floorAt(nx, nz, y + 0.1), k = key(nx, nz, ny); if (seen.has(k) || Math.abs(ny - y) > 0.45 || !w.fits(nx, nz, ny, 1.7, 0.24)) continue; seen.add(k); todo.push([nx, nz, ny]); } }
  for (const p of r.map.course) assert.ok([...seen].some((k) => { const [a, b, c] = k.split(' ').map(Number); return Math.hypot(a / 4 - p.x, b / 4 - p.z) < 1.2 && Math.abs(c - p.y) < 1; }), `${p.x} ${p.z} ${p.y}`);
});
test('another loadout from the other side, without leaving', () => { const r = range(), kit = opsOf('defend')[0].id; run(r, 0.5); r.equip(kit, 'defend'); const f = r.player; assert.equal(f.team, 'defend'); assert.equal(f.gadget, OPS[kit].ability); run(r, 2); assert.ok(f.gadgets > 0 && r.targets.length === 6); });

// ---------- With people in it ----------
const course = (id, more = {}) => { const r = new Range({ kit: 'hinges', side: 'attack', bests: {}, seed: dice(9), ...more }); r.begin(); r.ready(id); return r; };
test('each sign in the lobby starts its own course', () => {
  for (const s of new Range({ kit: 'hinges' }).map.signs) { const r = range(), f = r.player; Object.assign(f, { x: s.x - 0.3, z: s.z }); assert.equal(r.offer(f)?.id, s.id); run(r, 1.2, { use: true }); assert.equal(r.course?.id, s.id); }
});
test('enemies: they stand out of sight of the door, shoot back, and the last one stops the clock', () => {
  for (let n = 1; n < 6; n++) { const r = course('live', { seed: dice(n * 71) }), them = r.team('defend', true), door = { x: 8.9, y: 1.6, z: 16 }; assert.equal(them.length, 6); for (const f of them) { assert.ok(!r.world.clear(door, f.eye), 'not seen from the door'); assert.ok(f.x > 8 && f.x < 30 && f.z > 10); } }
  const r = course('live'), them = r.team('defend'); run(r, 3.2); assert.equal(r.course.state, 'run'); const foe = them[0]; Object.assign(r.player, { x: foe.x, y: foe.y, z: foe.z + 1.6 }); foe.brain.post = { x: foe.x, y: foe.y, z: foe.z }; const e = run(r, 4); assert.ok(e.some((q) => q.type === 'shot' && q.f.bot), 'somebody shot'); assert.ok(e.some((q) => q.type === 'hurt' && q.f === r.player));
  const w = course('live', { bests: { 'live-normal': 500 } }); run(w, 4); for (const f of w.team('defend')) w.hurt(f, 500, w.player, {}); const done = run(w, 0.1).find((q) => q.type === 'course'); assert.equal(done.what, 'done'); assert.ok(done.best && done.key === 'live-normal' && done.value < 5); assert.equal(w.course, null); assert.match(w.bar.text, /Your best, by/);
});
test('taken out in a course: back in the lobby in one piece, with nobody left', () => {
  const r = course('live'), f = r.player; run(r, 4); r.hurt(f, 5000, r.team('defend')[0], {}); assert.ok(f.dead); const e = run(r, 5); assert.ok(e.some((q) => q.what === 'lost')); assert.equal(r.player, f); assert.ok(f.alive && f.hp === f.max && f.x < 8); assert.deepEqual(r.fighters, [f]); assert.equal(r.course, null); assert.match(r.bar.text, /^You were taken out\. 6 to go/); r.hurt(f, 500, null, {}); assert.ok(f.alive);
});
test('defense: with your loadout for that side, a group at a time, bigger ones, and something back in between', () => {
  const r = course('hold', { kitFor: (side) => (side === 'defend' ? 'plasters' : 'hinges') }), f = r.player; assert.equal(f.team, 'defend'); assert.equal(f.op, 'plasters'); assert.equal(roomAt(f.x, f.z, f.y).id, 'loft'); assert.equal(r.team('attack', true).length, 0); f.yaw = 0;
  const hurt = r.hurt; r.hurt = (o, ...a) => o !== f && hurt.call(r, o, ...a); let before = 0; for (let g = 1; g <= 8; g++) { const e = run(r, 26); assert.ok(e.some((q) => q.type === 'wave' && q.n === g)); f.hp = f.max; const them = r.team('attack', true); assert.ok(r.course.size >= before && them.length); before = r.course.size; f.plates = 0; for (const o of them) { assert.ok(!o.absent); r.hurt(o, 5000, f, {}); } if (r.device) r.device = null; f.hp = f.max; run(r, 0.1); assert.equal(r.course?.group, g + 1); assert.equal(f.plates, 2); }
  assert.equal(before, 5); assert.ok(r.skill.react < 0.65 && r.course.stopped > 20);
});
test('defense: the alarm ends it when it has chirped long enough, and taking the battery out does not', () => {
  const quiet = () => { const r = course('hold'); run(r, 26); for (const f of r.team('attack', true)) { f.bot = false; Object.assign(f, { x: -4, z: 27, y: 0 }); f.input = { ...IDLE }; } return r; }, plant = (r) => { const p = r.map.hold; r.plant(Object.assign(r.team('attack', true)[0], {}), r.sites[0]); Object.assign(r.device, p); };
  const a = quiet(); plant(a); a.player.y = 0; a.player.x = 4; const e = run(a, 50); assert.ok(e.some((q) => q.type === 'chirp')); assert.ok(e.some((q) => q.what === 'lost')); assert.match(a.bar.text, /chirping/); assert.ok(a.player.alive && !a.course && !a.device);
  const b = quiet(); plant(b); Object.assign(b.player, { x: b.device.x, z: b.device.z + 0.4, y: 3 }); assert.equal(b.offer(b.player)?.kind, 'defuse'); run(b, 9, { use: true }); assert.equal(b.device, null); assert.equal(b.course?.state, 'run'); assert.equal(b.phase, 'action');
});
test('groups of attackers find their way in, whoever they are', () => {
  let got = 0; for (let n = 1; n < 7; n++) { const r = course('hold', { seed: dice(n * 313) }); r.course.group = 5; r.course.t = 0; r.player.hurtAt = 0; const hurt = r.hurt; r.hurt = (f, ...a) => f !== r.player && hurt.call(r, f, ...a); for (let s = 0; s < 80 && !r.device; s++) { Object.assign(r.player, { x: 3, z: 5, y: 0 }); run(r, 1, { yaw: 0 }); } if (r.device) got++; } assert.ok(got >= 5, `${got} of 6`);
});
test('other bots mean another best, and end a course with the old ones', () => { const r = course('live'); r.setSkill('hard'); assert.equal(r.course, null); r.ready('live'); assert.equal(r.skill.react, 0.25); run(r, 4); for (const f of r.team('defend')) r.hurt(f, 500, r.player, {}); run(r, 0.1); assert.deepEqual(Object.keys(r.bests), ['live-hard']); });
test('a door shot full of holes can still be kicked in', () => {
  const r = range(), f = r.player, o = r.world.openings.find((q) => q.door && q.axis === 'z' && Math.abs(q.at - 8) < 0.1); r.world.smash(o.door, (o.door.to - o.door.from) / 2, 1.3, 0.3); r.world.refresh(); Object.assign(f, { x: 7.1, z: 16, yaw: -Math.PI / 2, pitch: -0.2 }); for (let k = 0; k < 5; k++) { run(r, 0.05, { melee: true }); run(r, 1.6); } assert.ok(o.door.open);
});
