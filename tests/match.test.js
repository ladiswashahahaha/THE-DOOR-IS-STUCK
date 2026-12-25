import test from 'node:test';
import assert from 'node:assert/strict';
import { World, DUCK } from '../js/world.js';
import { Match, IDLE } from '../js/match.js';
import { OPS, RULES, opsOf } from '../js/ops.js';
import { MAPS, MAP, SITES, SPAWNS, ROOMS, STOREY, roomAt, useMap } from '../js/map.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
const begin = (side = 'attack', op, map = 'house') => { const m = new Match({ side, map, seed: dice(7) }); m.prepare(); m.begin(op ?? opsOf(side)[0].id); return m; };
const still = (m) => { for (const f of m.fighters) if (f.brain) f.brain.step = () => ({ ...IDLE, yaw: f.yaw }); };
const run = (m, seconds, input = {}) => { const seen = []; for (let t = 0; t < seconds; t += 1 / 60) { m.step(1 / 60, { ...IDLE, yaw: m.player.yaw, ...input }); seen.push(...m.events.splice(0)); } return seen; };
const place = (f, x, z, yaw = 0, y = 0) => Object.assign(f, { x, z, yaw, y });
/** Everybody but the player stands out of the way in the garden. */
const clearOut = (m) => { for (const f of m.fighters) if (f !== m.player) place(f, SPAWNS[0].x, SPAWNS[0].z); };
/** A thin wall on the ground floor with room on both sides: the middle of the spot, and which way is across. */
const thinWall = (w) => {
  for (const wall of w.walls) {
    if (wall.kind !== 'wall' || wall.ext || !wall.soft || wall.y !== 0) continue;
    for (let a = wall.from + 1.5; a < wall.to - 1.5; a += 0.5) { const at = (off) => (wall.axis === 'x' ? { x: a, z: wall.at + off } : { x: wall.at + off, z: a }); if (w.canReinforce(wall, a - wall.from) && [-2.4, -1.6, -0.8, 0.8, 1.6, 2.4].every((o) => { const p = at(o); return w.fits(p.x, p.z, 0, 1.8, 0.35) && roomAt(p.x, p.z); })) return { wall, along: a - wall.from, near: at(-0.8), away: at(-2.4), far: at(1.6), yaw: wall.axis === 'x' ? Math.PI : -Math.PI / 2 }; }
  }
  throw new Error('no thin wall with room around it');
};

test('five against five, one of them the player', () => {
  const m = begin(); assert.equal(m.team('attack').length, 5); assert.equal(m.team('defend').length, 5); assert.equal(m.fighters.filter((f) => !f.bot).length, 1); assert.equal(m.player.team, 'attack');
});
for (const { id, name, floors } of MAPS) test(`${name}: two or three floors, two sites apart, and every room can be reached`, () => {
  useMap(id); const w = new World(); assert.ok(floors >= 2 && floors <= 3); assert.deepEqual(SITES.map((s) => s.id), ['A', 'B']); assert.ok(MAP.house.x1 - MAP.house.x0 > 24, 'bigger than the first house');
  const middle = (r) => { let best = null, d = 1e9; for (let x = r.x0 + 0.5; x < r.x1; x += 0.25) for (let z = r.z0 + 0.5; z < r.z1; z += 0.25) { const y = r.level * STOREY + MAP.base, k = Math.hypot(x - (r.x0 + r.x1) / 2, z - (r.z0 + r.z1) / 2); if (k < d && roomAt(x, z, y) === r && Math.abs(w.floorAt(x, z, y + 0.1) - y) < 0.05 && w.fits(x, z, y, 1.8, 0.35)) { d = k; best = { x, y, z }; } } return best; };
  for (const r of ROOMS) { const p = middle(r); assert.ok(p, `somewhere to stand in ${r.name}`); assert.ok(w.path(SPAWNS[0].x, SPAWNS[0].z, p.x, p.z, null, 0, p.y)?.length, `a way to ${r.name}`); }
  for (const s of SPAWNS) for (const t of SITES) { const r = t.zone[0], p = middle(r); assert.ok(w.path(s.x, s.z, p.x, p.z, null, 0, p.y)?.length, `${s.name} to ${t.id}`); }
  // the drones: slots in the outside walls, and from each of them a way to every room without a door being opened
  const slots = w.openings.filter((o) => o.type === 'slot' && o.ext && o.y === 0); assert.ok(slots.length >= 4, 'enough slots to start from');
  for (const o of slots) { const d = o.out * (o.t / 2 + 0.6), [x, z] = o.axis === 'x' ? [o.x, o.at + d] : [o.at + d, o.z]; for (const r of ROOMS) { const p = middle(r); assert.ok(w.path(x, z, p.x, p.z, null, 0, p.y, true)?.length, `a drone gets from the slot at ${x},${z} to ${r.name}`); } }
});
test('stairs take you up to another floor, and back down', () => {
  for (const { id } of MAPS) {
    const m = begin('attack', undefined, id); still(m); m.skipPrep(); clearOut(m); const p = m.player, w = m.world, start = SPAWNS[0], there = m.brief.sites.map((s) => s.anchors[0]).find((a) => Math.abs(a.y) > 1); assert.ok(there, `${id} has a site on another floor`);
    for (const d of w.doors) d.open = true; for (const g of w.panes) g.broken = true;
    const walk = (to) => { const way = w.path(p.x, p.z, to.x, to.z, null, p.y, to.y); let i = 0; for (let t = 0; t < 90 && i < way.length; t += 1 / 60) { const q = way[i], x = q.x - p.x, z = q.z - p.z, d = Math.hypot(x, z); if (d < 0.12) { i++; continue; } m.step(1 / 60, { ...IDLE, yaw: Math.atan2(-x, -z), z: -Math.min(1, d * 3), crouch: q.kind === DUCK || way[i - 1]?.kind === DUCK, vault: q.via?.type === 'window' && d < 1 && Math.floor(t * 4) % 2 === 0 }); } assert.ok(Math.abs(p.y - to.y) < 0.1, `${id}: at height ${p.y.toFixed(2)}, wanted ${to.y}`); };
    place(p, start.x, start.z); walk(there); walk({ x: start.x, z: start.z, y: 0 });
  }
});
test('attackers spend the setup on a drone, not on their feet', () => {
  const m = begin(); still(m); const d = m.drones.find((o) => o.f === m.player), x = m.player.x, z = m.player.z; run(m, 3, { z: -1, run: true, yaw: d.yaw }); assert.ok(roomAt(d.x, d.z, d.y), 'the drone went in through its slot'); assert.equal(m.player.x, x); assert.equal(m.player.z, z); assert.equal(m.phase, 'prep'); assert.equal(roomAt(m.player.x, m.player.z), null);
});
test('a stuck door opens after enough kicks', () => {
  const m = begin(); still(m); m.skipPrep(); const door = m.world.doors.find((d) => d.kicks === 2); for (let i = 0; i < 2; i++) { assert.equal(door.open, false); m.kick(door, m.player, { x: 1, y: 0, z: 0 }); } assert.equal(door.open, true);
});
test('a charge makes a hole you can walk through', () => {
  const m = begin('attack', 'hinges'); still(m); m.skipPrep(); clearOut(m); const { near, away, yaw, wall } = thinWall(m.world); place(m.player, near.x, near.z, yaw);
  const seen = run(m, 2.5, { gadget: true, yaw }); assert.ok(seen.some((e) => e.type === 'planted')); place(m.player, away.x, away.z, yaw); assert.ok(run(m, 4).some((e) => e.type === 'boom'));
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw); let through = 0; for (let y = 0.3; y < 1.8; y += 0.2) if (!m.world.ray(near.x, y, near.z, dx, 0, dz, 1.4)) through++; assert.ok(through >= 6, `${through} of 8 heights clear in ${wall.id}`);
});
test('steel stops bullets, plain walls do not', () => {
  for (const steel of [false, true]) {
    const m = begin(); still(m); m.skipPrep(); clearOut(m); const { wall, along, near, far, yaw } = thinWall(m.world); place(m.player, near.x, near.z, yaw);
    if (steel) assert.ok(m.world.reinforce(wall, along)); const enemy = m.team('defend')[0]; place(enemy, far.x, far.z); run(m, 2.5, { fire: true, aim: true, yaw }); assert.equal(enemy.hp < 100, !steel, steel ? 'through steel' : 'through plaster');
  }
});
const plantAt = (m, n) => { const a = m.brief.sites[n].anchors[0]; place(m.player, a.x, a.z, 0, a.y); return run(m, RULES.plant + 1, { use: true }); };
test('a planted alarm that is left alone wins it for the attackers, at both sites of every map', () => {
  for (const { id } of MAPS) for (const n of [0, 1]) {
    const m = begin('attack', undefined, id); still(m); m.skipPrep(); clearOut(m); const seen = plantAt(m, n); assert.ok(seen.some((e) => e.type === 'alarmSet'), `${id} ${n}`); assert.equal(m.device.site, m.sites[n]); assert.ok(Math.abs(m.device.y - m.player.y) < 0.2, 'on the same floor');
    const later = run(m, RULES.fuse + 1); assert.ok(later.some((e) => e.type === 'chirp')); assert.equal(m.over.team, 'attack'); assert.equal(m.over.mine, true); assert.deepEqual(m.score, [1, 0]);
  }
});
test('taking the battery out wins it for the defenders, but not from the floor above', () => {
  const m = begin('defend'); still(m); m.skipPrep(); clearOut(m); const a = m.brief.sites[0].anchors[0], f = m.team('attack')[0]; place(f, a.x, a.z, 0, a.y); m.plant(f, m.sites[0]); const v = m.device; assert.ok(v);
  place(m.player, v.x, v.z, 0, v.y - STOREY); assert.notEqual(m.offer(m.player)?.kind, 'defuse'); place(m.player, v.x + 0.1, v.z, 0, v.y); assert.equal(m.offer(m.player)?.kind, 'defuse');
  run(m, RULES.defuse + 0.5, { use: true }); assert.equal(m.over?.team, 'defend');
});
test('nothing can be planted outside a site', () => {
  const m = begin(); still(m); m.skipPrep(); clearOut(m); const r = ROOMS.find((o) => !SITES.some((s) => s.zone.includes(o)) && o.level * STOREY + MAP.base === 0); place(m.player, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); assert.notEqual(m.offer(m.player)?.kind, 'plant');
});
test('time running out wins it for the defenders, and the sides swap', () => {
  const m = begin(); still(m); m.skipPrep(); clearOut(m); m.clock = 0.2; run(m, 1); assert.equal(m.over.team, 'defend'); run(m, RULES.end + 0.5); assert.equal(m.phase, 'done'); m.prepare(); assert.equal(m.side, 'defend');
});
test('every operator belongs to a side and can start a round', () => { for (const [id, o] of Object.entries(OPS)) assert.equal(begin(o.side, id).player.op, id); });
for (const { id, name } of MAPS) test(`bots finish whole rounds by themselves in ${name}`, () => {
  for (let seed = 1; seed <= 2; seed++) { const m = new Match({ map: id, player: false, seed: dice(seed) }); m.prepare(); m.begin(); let n = 0; while (m.phase !== 'done' && m.phase !== 'over' && n++ < 30 * 300) { m.step(1 / 30); m.events.length = 0; for (const f of m.fighters) assert.ok(Number.isFinite(f.x + f.y + f.z + f.yaw + f.pitch)); } assert.ok(m.over, `seed ${seed}`); }
});
test('a drone marks a defender it can see, and dies to one bullet', () => {
  const m = begin(); still(m); const d = m.drones.find((o) => o.f === m.player), foe = m.team('defend')[0]; clearOut(m); const r = thinWall(m.world), n = { x: r.near.x, z: r.near.z }, yaw = Math.atan2(-(r.away.x - n.x), -(r.away.z - n.z)); Object.assign(d, { ...n, y: 0, yaw }); place(foe, r.away.x, r.away.z);
  const seen = run(m, 0.5, { fire: true, yaw, pitch: 0.5 }); assert.ok(seen.some((e) => e.type === 'mark' && e.f === foe)); assert.ok(m.pings.some((p) => p.f === foe && p.team === 'attack'));
  d.hit(foe); assert.equal(d.alive, false); assert.ok(run(m, 4).some((e) => e.type === 'droneUp'));
});
test('the setup lasts its whole time and nothing cuts it short', () => {
  const m = begin(); still(m); run(m, RULES.prep - 1, { use: true, fire: true, ready: true, vault: true }); assert.equal(m.phase, 'prep'); run(m, 1.5); assert.equal(m.phase, 'action');
});
test('a slot lets a drone through and nobody else, and a shut door stops them both', () => {
  const m = begin(); still(m); const w = m.world, d = m.drones[0], across = (o, size) => { const from = 0.8, x = o.axis === 'x', p = x ? { x: o.x, z: o.at + from } : { x: o.at + from, z: o.z }; for (let k = 0; k < 40; k++) { if (x) p.z -= 0.05; else p.x -= 0.05; if (size < 0.2) { Object.assign(d, { ...p, y: o.y }); d.settle(); p.x = d.x; p.z = d.z; } else w.settle(p, o.y, size); } return (x ? p.z : p.x) < o.at - 0.4; };
  assert.ok(d); for (const o of w.openings.filter((q) => q.type === 'slot')) { assert.equal(across(o, 0.16), true, `drone through ${o.id}`); assert.equal(across(o, 0.56), false, `lying down through ${o.id}`); }
  const door = w.openings.find((o) => o.door); assert.equal(across(door, 0.16), false, 'drone, door'); assert.equal(across(door, 1.76), false, 'person, door');
});
