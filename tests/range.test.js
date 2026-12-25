// The shooting range: targets that can be hit, a course that can be finished, and nothing that spills into real matches.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, MAP, PLANS, useMap, roomAt } from '../js/map.js';
import { IDLE, Match } from '../js/match.js';
import { Range } from '../js/range.js';
import { OPS, opsOf } from '../js/ops.js';

const dice = (n) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const range = (kit = 'locksmith', side = 'attack', best = null) => { const r = new Range({ kit: opsOf(side).some((o) => o.id === kit) ? kit : opsOf(side)[0].id, side, best, seed: dice(5) }); r.begin(); return r; };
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
  const r = range('locksmith', 'attack', 200), f = r.player, s = r.map.start; Object.assign(f, { x: s.x, z: s.z }); assert.equal(r.offer(f)?.kind, 'course'); const e = run(r, 1.2, { use: true }); assert.ok(e.some((q) => q.type === 'rebuilt')); assert.equal(r.course.state, 'ready');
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
