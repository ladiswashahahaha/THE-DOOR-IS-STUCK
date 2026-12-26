import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, DUCK } from '../js/world.js';
import { Match, IDLE } from '../js/match.js';
import { ABILITIES, GUNS, OPS, PARTS, POINTS, RULES, opsOf } from '../js/ops.js';
import { abilitiesOf, clean, spent, tune } from '../js/loadout.js';
import { RAM, ramming } from '../js/acts.js';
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
    const walk = (to) => { const way = w.path(p.x, p.z, to.x, to.z, null, p.y, to.y); let i = 0; for (let t = 0; t < 90 && i < way.length; t += 1 / 60) { const q = way[i], x = q.x - p.x, z = q.z - p.z, d = Math.hypot(x, z); if (d < 0.12) { i++; continue; } m.step(1 / 60, { ...IDLE, yaw: Math.atan2(-x, -z), z: -Math.min(1, d * 3), crouch: q.kind === DUCK || way[i - 1]?.kind === DUCK, vault: q.via?.type === 'window' && d < 1.2 && Math.floor(t * 4) % 2 === 0 }); } assert.ok(Math.abs(p.y - to.y) < 0.1, `${id}: at height ${p.y.toFixed(2)}, wanted ${to.y}`); };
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
    if (steel) assert.ok(m.world.reinforce(wall, along)); const enemy = m.team('defend')[0]; place(enemy, far.x, far.z); run(m, 2.5, { fire: true, aim: true, yaw }); assert.equal(enemy.hp < enemy.max, !steel, steel ? 'through steel' : 'through plaster');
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
test('a kick on a door: a step back, the boot lands on the door, and it only gives way then', () => {
  const m = begin(); still(m); m.skipPrep(); clearOut(m); const p = m.player, door = m.world.doors.find((d) => d.kicks === 2 && d.opening.axis === 'x' && !d.opening.ext), o = door.opening;
  const go = () => { place(p, o.x, o.at + 0.75, 0, o.y); const seen = []; let back = 0, landed = 0; for (let t = 0; t < 1.7; t += 1 / 60) { m.step(1 / 60, { ...IDLE, yaw: 0, melee: t < 0.05 }); back = Math.max(back, p.z - o.at); for (const e of m.events.splice(0)) { seen.push(e.type); if (e.type === 'boot') { landed = t; assert.equal(e.wall, door); assert.ok(Math.abs(e.at.z - o.at) < 0.2, 'on the door itself'); } } } return { seen, back, landed }; };
  const order = (seen, ...types) => { const n = types.map((t) => seen.indexOf(t)); assert.ok(n.every((x, i) => x >= 0 && (!i || x > n[i - 1])), `${types} in ${seen}`); };
  run(m, 0.2); const one = go(); order(one.seen, 'windup', 'swing', 'boot', 'stuck'); assert.ok(one.landed > 0.4 && one.landed < 0.7, `lands after the run-up: ${one.landed}`); assert.ok(one.back > 0.95, `steps back first: ${one.back}`); assert.equal(door.open, false); assert.equal(p.kick, null);
  order(go().seen, 'windup', 'swing', 'boot', 'door', 'slam'); assert.equal(door.open, true);
});
test('a reload goes step by step, rounds count when they are in, and shells one at a time', () => {
  const m = begin(); still(m); m.skipPrep(); clearOut(m); const p = m.player; run(m, 0.2); const g = p.guns[0]; Object.assign(g, { id: 'rifle', ammo: 0, spare: 60 }); g.s = tune('rifle', g.parts, { aim: 2, hands: 2 });
  const steps = (l) => l.filter((e) => e.type === 'load').map((e) => e.step); let seen = run(m, 0.05, { reload: true }); assert.ok(p.reload > 2.5); seen.push(...run(m, 1)); assert.equal(g.ammo, 0); seen.push(...run(m, 2.6)); assert.deepEqual(steps(seen), ['out', 'drop', 'cloth', 'in', 'bolt']); assert.equal(g.ammo, 30); assert.equal(p.reload, 0);
  Object.assign(g, { id: 'shotgun', ammo: 2, spare: 30 }); g.s = tune('shotgun', g.parts, { aim: 2, hands: 2 }); run(m, 0.05, { reload: true }); run(m, 1.75); assert.equal(g.ammo, 4); run(m, 0.05, { fire: true }); run(m, 0.8); assert.equal(p.reload, 0); assert.equal(g.ammo, 4, 'stops when you want to shoot');
  g.s = tune('rifle', g.parts, { aim: 2, hands: 2 }); Object.assign(g, { id: 'rifle', ammo: 5 }); p.hp = 5; run(m, 0.05, { reload: true }); assert.ok(run(m, 3.0) && p.reload > 0, 'shaking hands take longer'); run(m, 1.3); assert.equal(p.reload, 0);
});
test('changing guns and throwing take their time', () => {
  const m = begin('attack', opsOf('attack').find((o) => ['flash', 'smoke', 'frag'].includes(o.gadget))?.id); still(m); m.skipPrep(); clearOut(m); const p = m.player; run(m, 0.2); run(m, 0.05, { swap: true }); assert.equal(p.gun, 0); run(m, 0.6); assert.equal(p.gun, 1); assert.ok(p.change); run(m, 0.6); assert.equal(p.change, null);
  p.gadget = 'smoke'; p.gadgets = 1; const a = run(m, 0.05, { gadget: true }); assert.ok(a.some((e) => e.type === 'toss')); assert.equal(m.thrown.length, 0); const b = run(m, 1.1).map((e) => e.type); assert.ok(b.includes('pin') && b.includes('gadget')); assert.equal(p.gadgets, 0);
});
test('lying down is low and slow, fits through a kicked hole, and you only get up where there is room', () => {
  const m = begin(); still(m); m.skipPrep(); clearOut(m); const p = m.player, { wall: w, along, near, away, yaw } = thinWall(m.world), x = w.axis === 'x', past = () => (x ? p.z : p.x) - w.at, go = (s, i) => run(m, s, { yaw, ...i });
  place(p, (near.x + away.x) / 2, (near.z + away.z) / 2, yaw); const from = past(); go(1, { prone: true }); assert.equal(p.flat, 1); assert.ok(p.eye.y < 0.45); m.world.smash(w, along, 0.3, 0.36);
  go(0.8, { z: -1, prone: true }); const slow = past() - from; assert.ok(slow > 0.2 && slow < 0.9, `${slow}`); go(1.2, { z: -1, prone: true }); go(1);
  if (Math.abs(past()) < 0.25) assert.ok(p.flat > 0.5, 'still in the hole, so still flat'); go(4, { z: -1, prone: true }); assert.ok(past() > 0.3, 'through'); go(1.5); assert.equal(p.flat, 0);
});
test('boards block a doorway, stop nobody forever, and can be shot to look through', () => {
  for (const level of [0, 1, 2]) {
    const m = begin('defend', 'plasters'); still(m); const { world } = m, o = world.openings.find((q) => { if (q.type === 'window' || q.ext || q.level !== level || !world.canBoard(q)) return false; return [-1, 1].every((s) => world.fits(q.axis === 'x' ? q.x : q.at + s, q.axis === 'x' ? q.at + s : q.z, q.y, 1.76)); }), x = o.axis === 'x', y = o.y + 1.4, from = x ? { x: o.x, y, z: o.at - 1 } : { x: o.at - 1, y, z: o.z }, to = x ? { ...from, z: o.at + 1 } : { ...from, x: o.at + 1 };
    clearOut(m); place(m.player, from.x, from.z, x ? Math.PI : -Math.PI / 2, o.y); assert.equal(m.offer(m.player).kind, 'board'); run(m, 2.9, { use: true, yaw: m.player.yaw }); assert.ok(world.boarded(o)); assert.equal(world.clear(from, to), false); assert.ok(world.path(from.x, from.z, to.x, to.z, null, o.y, o.y), 'bots still know a way');
    const d = m.drones[0]; Object.assign(d, { x: from.x, z: from.z, y: o.y }); for (let k = 0; k < 40; k++) { if (x) d.z += 0.05; else d.x += 0.05; d.settle(); } assert.ok((x ? d.z : d.x) < o.at + 0.4, 'and no drone gets under them');
    const w = o.boards; world.smash(w, (x ? from.x : from.z) - w.from, 1.4, 0.12); assert.equal(world.clear(from, to), true); const dir = x ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 }; for (let k = 0; k < 3; k++) m.batter(w, m.player, dir, { ...to, y: o.y + 1 }); assert.equal(world.boarded(o), false);
  }
});
test('walking slowly is quiet', () => {
  const loud = (i) => { const m = begin(); still(m); m.skipPrep(); clearOut(m); place(m.player, 3, -3, -Math.PI / 2); m.noises.length = 0; let most = 0; for (let k = 0; k < 40; k++) { m.step(1 / 30, { ...IDLE, z: -1, yaw: -Math.PI / 2, ...i }); for (const n of m.noises) if (n.by === m.player) most = Math.max(most, n.r); } return most; };
  assert.ok(loud({ quiet: true }) < loud({}) && loud({}) < loud({ run: true }));
});

test('ready-made loadouts are fair and pass their own check', () => {
  for (const [id, o] of Object.entries(OPS)) { assert.equal(spent(o.stats), POINTS.all, id); const k = clean(id, o.side); for (const p of ['gun', 'sight', 'muzzle', 'grip', 'arm', 'ability']) assert.equal(k[p], o[p], `${id} ${p}`); assert.deepEqual(k.stats, o.stats); }
  for (const side of ['attack', 'defend']) for (const a of abilitiesOf(side)) assert.ok(opsOf(side).some((o) => o.ability === a), `nobody brings the ${a}`);
});
test('nonsense and cheating loadouts are put right', () => {
  for (const bad of [null, 7, 'nobody', {}, { gun: 'pistol', arm: 'rifle', sight: 'constructor', ability: 'wedge', stats: { tough: 99, speed: -4, aim: NaN, hands: 'x' } }, { stats: { tough: 5, speed: 5, aim: 5, hands: 5, quiet: 5, tools: 5 } }]) {
    const k = clean(bad, 'attack'); assert.ok(spent(k.stats) <= POINTS.all); assert.equal(GUNS[k.gun].slot, 'main'); assert.equal(GUNS[k.arm].slot, 'side'); assert.equal(ABILITIES[k.ability].side, 'attack'); assert.ok(PARTS.sight[k.sight]?.name);
  }
});
const custom = (more = {}, stats = {}) => ({ ...OPS.plasters, side: undefined, name: 'Mine', ...more, stats: { tough: 2, speed: 2, aim: 2, hands: 2, quiet: 2, tools: 2, ...stats } });
/** A round where nobody but the player does anything, with everyone out of the way. */
const alone = (side, kit) => { const m = begin(side, kit); still(m); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); m.events.length = 0; return m; };
test('points change the person', () => {
  const tough = begin('attack', custom({ ability: 'ram' }, { tough: 5, speed: 0, quiet: 1 })).player, quick = begin('attack', custom({ ability: 'ram' }, { tough: 0, speed: 5, quiet: 1 })).player;
  assert.equal(tough.max, 118); assert.equal(quick.max, 88); assert.ok(quick.pace0 > tough.pace0); assert.equal(tough.title, 'Mine');
});
test('parts change the gun', () => {
  const s = { tough: 2, speed: 2, aim: 2, hands: 2, quiet: 2, tools: 2 }, bare = tune('rifle', { sight: 'dot', muzzle: 'none', grip: 'none' }, s), full = tune('rifle', { sight: 'scope', muzzle: 'suppressor', grip: 'laser' }, s);
  for (const k of ['damage', 'kick', 'reload', 'raise', 'spread', 'zoom']) assert.equal(bare[k], GUNS.rifle[k], k);
  assert.ok(full.loud < 11 && full.quiet && full.laser && full.zoom === 2.5 && full.spread < bare.spread && full.damage < bare.damage);
});
test('a door wedge adds three kicks, a ram opens it anyway', () => {
  const m = alone('defend', custom({ ability: 'wedge' })), door = m.world.doors.find((d) => d.opening.axis === 'x' && !d.opening.ext), kicks = door.kicks; place(m.player, door.opening.x, door.opening.at - 1, Math.PI, door.opening.y);
  run(m, 0.05, { gadget: true }); run(m, 2.2); assert.equal(door.kicks, kicks + 3); assert.equal(m.player.gadgets, 2); run(m, 0.05, { gadget: true }); assert.equal(m.player.busy, null);
  const n = alone('attack', custom({ ability: 'ram' })), d2 = n.world.doors.find((d) => d.opening.axis === 'x' && !d.opening.ext); place(n.player, d2.opening.x, d2.opening.at - 1, Math.PI, d2.opening.y); run(n, 0.05, { gadget: true }); run(n, 1.2); assert.ok(!d2.open, 'not before it lands'); run(n, 0.3); assert.ok(d2.open);
  const b = alone('attack', custom({ ability: 'ram' })), o = b.world.openings.find((q) => q.type !== 'window' && !q.ext && q.axis === 'x' && b.world.canBoard(q)); b.world.board(o, 1); assert.ok(b.world.boarded(o)); place(b.player, o.x, o.at - 1, Math.PI, o.y); run(b, 0.05, { gadget: true }); run(b, 1.5); assert.equal(b.world.boarded(o), false);
});
test('a ram touches what it hits at the moment it breaks it, from full speed', () => {
  const nose = (t) => { const r = ramming(t); return r.off - 0.26 * RAM.size[2]; }, h = 0.02;
  assert.ok(Math.abs(nose(RAM.hit)) < 0.03); for (let t = RAM.back; t < RAM.hit - 0.03; t += h) assert.ok(nose(t) > 0.02, `clear of it at ${t}`);
  const speed = (t) => (nose(t - h) - nose(t)) / h; assert.ok(speed(RAM.hit) > 4); assert.ok(speed(RAM.hit) > speed(RAM.go + 0.1) * 1.5); assert.ok(ramming(RAM.go - 0.05).back > 0.95);
});
test('nobody sees through smoke until it clears', () => {
  const m = alone('attack', custom({ ability: 'smoke' })), a = { x: 14.8, y: 1.6, z: 7.2 }, b = { x: 23, y: 1.6, z: 7.2 }; assert.ok(m.sees(a, b)); m.cloud({ x: 19, z: 7.2, y: 0, r: 3.2, life: 14, by: m.player }); run(m, 2); assert.ok(!m.sees(a, b)); assert.ok(m.world.clear(a, b)); run(m, 13); assert.ok(m.sees(a, b));
});
test('a tripwire blinds the attacker who walks into it, not the defender', () => {
  const m = alone('defend', custom({ ability: 'tripwire' })); place(m.player, 21, 7.2, Math.PI / 2); run(m, 0.05, { gadget: true }); run(m, 2.1); assert.equal(m.placed.length, 1); const p = m.placed[0]; place(m.player, p.x, p.z, -Math.PI / 2); run(m, 0.2); assert.equal(m.placed.length, 1);
  const foe = m.team('attack')[0]; place(foe, p.x, p.z, 0); assert.ok(run(m, 0.1).some((e) => e.type === 'flash')); assert.ok(foe.stun > 1); assert.equal(m.player.stun, 0);
});
test('a flashbang and a frag do what they say', () => {
  for (const kind of ['flash', 'frag']) { const m = alone('attack', custom({ ability: kind })), foe = m.team('defend')[0]; place(m.player, 23.4, 7.2, Math.PI / 2); m.thrown.push({ kind, x: 16, y: 0.4, z: 7.2, vx: 0, vy: 0, vz: 0, t: 0.1, by: m.player, team: 'attack' }); place(foe, 15, 7.2, -Math.PI / 2); run(m, 0.3); if (kind === 'flash') assert.ok(foe.stun > 1); else assert.ok(foe.hp < foe.max - 60); assert.equal(m.player.hp, m.player.max); }
});
test('gadgets upstairs stay upstairs', () => {
  for (const kind of ['tripwire', 'spikes', 'camera', 'frag', 'flash']) {
    const up = kind === 'frag' || kind === 'flash' ? 'attack' : 'defend', m = alone(up, custom({ ability: kind })), a = m.brief.sites.flatMap((s) => s.anchors).find((q) => q.y > 1 && m.world.fits(q.x, q.z, 0, 1.8, 0.35) && roomAt(q.x, q.z, 0)), foe = m.team(m.other(up))[0]; assert.ok(a);
    if (up === 'attack') { m.thrown.push({ kind, x: a.x, y: a.y + 0.3, z: a.z, vx: 0, vy: 0, vz: 0, t: 0.1, by: m.player, team: up }); } else m.placed.push({ kind, x: a.x, y: a.y, z: a.z, yaw: 0, team: up, by: m.player, id: 1 });
    place(foe, a.x, a.z, 0, 0); run(m, 0.3); assert.equal(foe.stun, 0, kind); assert.equal(foe.hp, foe.max, kind); assert.ok(!(foe.spotted > 0), kind);
    if (up === 'attack') { m.thrown.push({ kind, x: a.x, y: a.y + 0.3, z: a.z, vx: 0, vy: 0, vz: 0, t: 0.1, by: m.player, team: up }); } place(foe, a.x + (kind === 'camera' ? 0 : 0.1), a.z, 0, a.y); run(m, 0.3); assert.ok(foe.stun > 0 || foe.hp < foe.max || foe.spotted > 0, `${kind} on its own floor`);
  }
});
test('a ram opens a thin wall on an upper floor', () => {
  const m = alone('attack', custom({ ability: 'ram' })), w = m.world; let done = false;
  for (const wall of w.walls) { if (done || wall.kind !== 'wall' || wall.ext || !wall.soft || wall.y < 1) continue; for (let k = wall.from + 1; k < wall.to - 1 && !done; k += 0.5) { const x = wall.axis === 'x' ? k : wall.at - 0.8, z = wall.axis === 'x' ? wall.at - 0.8 : k; if (!w.canReinforce(wall, k - wall.from) || !w.fits(x, z, wall.y, 1.8, 0.35) || Math.abs(w.floorAt(x, z, wall.y + 0.1) - wall.y) > 0.05) continue; done = true; const yaw = wall.axis === 'x' ? Math.PI : -Math.PI / 2, d = wall.axis === 'x' ? [0, 1] : [1, 0]; place(m.player, x, z, yaw, wall.y); run(m, 0.05, { gadget: true, yaw }); run(m, 1.5, { yaw }); assert.equal(w.ray(x, wall.y + 1, z, d[0], 0, d[1], 1.2), null, wall.id); } }
  assert.ok(done);
});
test('the player brings their own loadout and a bot steps aside for it', () => { const m = begin('defend', custom({ ability: 'camera' })); assert.equal(m.team('defend').length, 5); assert.equal(m.team('defend').filter((f) => f.gadget === 'camera').length, 1); });
for (const { id } of MAPS) test(`${id}: every window with room on both sides can be climbed, quietly too`, () => {
  const m = new Match({ map: id, side: 'attack', seed: dice(5) }); m.prepare(); m.begin('hinges'); still(m); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, m.map.spawns[0].x, m.map.spawns[0].z); let tried = 0;
  for (const o of m.world.openings.filter((q) => q.type === 'window')) for (const s of [1, -1]) {
    const x = o.axis === 'x', d = o.t / 2 + 0.6, px = x ? o.x : o.at + s * d, pz = x ? o.at + s * d : o.z, y = m.world.floorAt(px, pz, o.y + 0.1), to = Math.abs(y - o.y) < 0.4 && m.world.fits(px, pz, y, 1.76) ? m.world.vaultSpot(px, pz, x ? 0 : -s, x ? -s : 0, y) : null; if (!to || Math.abs(to.y - y) > 1) continue;
    for (const quiet of [false, true]) { const yaw = x ? (s > 0 ? 0 : Math.PI) : s > 0 ? Math.PI / 2 : -Math.PI / 2; Object.assign(m.player, { x: px, z: pz, y, yaw, hp: 100, vx: 0, vz: 0, vault: null, rope: null, was: {}, low: 0, air: false }); m.noises.length = 0; m.clock = 100; run(m, 1.4, { yaw, vault: true, quiet }); assert.ok((x ? m.player.z - o.at : m.player.x - o.at) * s < 0, 'on the other side'); if (quiet) assert.ok(!m.noises.some((n) => n.by === m.player && n.r === 7)); } tried++;
  }
  assert.ok(tried >= 6, `${tried} windows`);
});
for (const { id } of MAPS) test(`${id}: both sites have walls that take steel, and it lands on that floor`, () => {
  const m = new Match({ map: id, side: 'defend', seed: dice(5) }); m.prepare(); m.begin('plasters'); still(m);
  for (const s of m.brief.sites) { assert.ok(s.seals.length >= 3); const q = s.seals[0], w = m.world.walls[q.wall], at = w.from + q.along, t = w.axis === 'x' ? { x: at, z: w.at } : { x: w.at, z: at }, p = q.inside; for (const f of m.fighters) if (f !== m.player) place(f, m.map.spawns[0].x, m.map.spawns[0].z); Object.assign(m.player, { x: p.x, z: p.z, y: p.y, plates: 1, busy: null, was: {} }); const yaw = Math.atan2(-(t.x - p.x), -(t.z - p.z)); run(m, 0.1, { yaw }); assert.equal(m.offer(m.player)?.kind, 'seal'); run(m, 3.6, { yaw, use: true }); assert.equal(m.player.plates, 0); assert.ok(w.cells.includes(2)); }
});
test('leaning looks round a corner, stops at a wall, and bots do it too', () => {
  const m = begin(); still(m); m.skipPrep(); const p = m.player, w = m.world.walls.find((q) => q.kind === 'wall' && q.axis === 'x' && !q.ext && q.y === 0 && m.world.fits((q.from + q.to) / 2, q.at + 0.35, 0, 1.76)), x = (w.from + w.to) / 2; for (const f of m.fighters) if (f !== p) place(f, m.map.spawns[0].x, m.map.spawns[0].z);
  Object.assign(p, { x, z: w.at + 0.35, y: 0 }); run(m, 0.5, { yaw: -Math.PI / 2, lean: -1 }); assert.ok(Math.abs(p.lean) < 0.6, 'the wall is in the way'); 
  let n = 0; for (const s of [3, 5]) { const g = new Match({ player: false, seed: dice(s) }); g.prepare(); g.begin(); while (g.phase !== 'done' && g.phase !== 'over') { g.step(1 / 30); g.events.length = 0; for (const f of g.fighters) if (Math.abs(f.lean) > 0.5) n++; } } assert.ok(n > 30, `${n}`);
});
test('most lamps are out, but one burns on every floor and none over a site', () => {
  for (const { id } of MAPS) { useMap(id); const on = MAP.lamps.filter((l) => l.on); assert.ok(on.length < MAP.lamps.length * 0.3, id); for (const n of new Set(MAP.lamps.map((l) => l.level))) assert.ok(on.some((l) => l.level === n), `${id}, floor ${n}`); }
});
test('the flashlight switches on and off, lights somebody up, and gives its owner away', () => {
  const m = begin('attack'); m.skipPrep(); still(m); const [me, foe] = [m.player, m.team('defend')[0]]; m.lampLight = () => 0; me.light = foe.light = false; me.pace = foe.pace = 0; clearOut(m);
  const s = SPAWNS[0], a = s.yaw + Math.PI / 2; place(me, s.x, s.z, a); const at = (d) => place(foe, s.x - Math.sin(a) * d, s.z - Math.cos(a) * d, a + Math.PI); at(1); m.shine = () => {}; for (const f of m.fighters) f.glow = 0;
  let far = 1; while (far < 9 && (at(far + 1), m.world.clear(me.eye, foe.chest))) far++; at(far); const dark = m.seenFrom(foe, me.eye); assert.ok(dark < 6, 'hard to see in the dark');
  run(m, 0.05, { light: true }); assert.equal(me.light, true); at(far); assert.ok(m.seenFrom(foe, me.eye) > 20, 'my beam shows them'); assert.ok(m.seenFrom(me, foe.eye) > 30, 'and shows them me');
  run(m, 0.05); run(m, 0.05, { light: true }); assert.equal(me.light, false);
});
for (const { id } of MAPS) test(`${id}: a rope goes up to the windows upstairs, in, out again and down`, () => {
  const m = new Match({ map: id, side: 'attack', seed: dice(5) }); m.prepare(); m.begin('hinges'); still(m); m.skipPrep(); const p = m.player; for (const f of m.fighters) if (f !== p) place(f, m.map.spawns[0].x, m.map.spawns[0].z);
  const until = (n, input, done) => { for (let k = 0; k < n && !done(); k++) m.step(1 / 60, { ...IDLE, ...input }); assert.ok(done(), JSON.stringify(input)); };
  assert.ok(m.brief.ropes.length >= 5);
  for (const r of m.brief.ropes) {
    const o = m.world.openings[r.id], x = o.axis === 'x', yaw = x ? (o.out > 0 ? 0 : Math.PI) : (o.out * Math.PI) / 2, back = yaw + Math.PI, side = () => ((x ? p.z : p.x) - o.at) * o.out; m.clock = 100;
    Object.assign(p, { x: x ? o.x : o.at + o.out * 0.6, z: x ? o.at + o.out * 0.6 : o.z, y: 0, yaw, rope: null, vault: null, busy: null, air: false, was: {}, hp: 100 });
    until(120, { yaw, use: true }, () => p.rope); until(300, { yaw, z: -1 }, () => p.y > o.y - 0.1); assert.ok(side() > 0.3, 'outside the wall');
    until(120, { yaw, vault: true }, () => !p.rope && !p.vault); assert.ok(side() < 0 && Math.abs(p.y - o.y) < 0.1, 'inside');
    until(100, { yaw: back, z: -1 }, () => side() > -0.9 && m.outside(p)); run(m, 0.05, { yaw: back }); until(120, { yaw: back, vault: true }, () => p.rope); until(200, { yaw: back, z: 1, run: true }, () => !p.rope); assert.equal(p.hp, 100); assert.ok(p.y < 0.05);
  }
});
test('only attackers get a rope, and only once the round has started', () => {
  for (const side of ['attack', 'defend']) { const m = new Match({ map: 'hotel', side, seed: dice(5) }); m.prepare(); m.begin(); still(m); const o = m.world.openings[m.brief.ropes[0].id], x = o.axis === 'x', put = () => place(m.player, x ? o.x : o.at + o.out * 0.6, x ? o.at + o.out * 0.6 : o.z), yaw = x ? (o.out > 0 ? 0 : Math.PI) : (o.out * Math.PI) / 2; put(); m.player.yaw = yaw; assert.notEqual(m.offer(m.player)?.kind, 'rope'); m.skipPrep(); put(); m.player.yaw = yaw; assert.equal(m.offer(m.player)?.kind === 'rope', side === 'attack'); }
});
test('every sound the game asks for has a recording', async () => {
  const { TAKES } = await import('../js/takes.js'), sound = readFileSync(new URL('../js/sound.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const { SKY_TAKES } = await import('../js/skytakes.js'), have = new Set([...Object.values(TAKES).flatMap(Object.keys), ...Object.keys(SKY_TAKES)]), table = sound.slice(sound.indexOf('const S = {'), sound.indexOf('const ready')), named = [...table.matchAll(/\['([a-z_]+)', [\d.]+/g)].map((m) => m[1]);
  assert.ok(named.length > 50); for (const n of named) assert.ok(have.has(n), `no recording: ${n}`);
  for (const id of ['rifle', 'smg', 'shotgun', 'marksman', 'lmg', 'pistol', 'revolver', 'autopistol']) for (const n of [id, `${id}_far`]) assert.ok(have.has(n), `no recording: ${n}`);
  for (const n of ['cloth', 'pump', 'magazine', 'revolver_open', 'revolver_eject', 'shotgun_in', ...['rifle', 'smg', 'marksman', 'lmg', 'pistol', 'autopistol'].flatMap((id) => ['out', 'in', 'bolt'].map((s) => `${id}_${s}`))]) assert.ok(have.has(n), `no recording: ${n}`);
  const names = new Set([...table.matchAll(/(\w+): \[/g)].map((m) => m[1])); for (const [, n] of main.matchAll(/\bplay\('(\w+)'/g)) assert.ok(names.has(n), `unknown sound: ${n}`);
});
test('no surface asks for more pictures at once than a common graphics card allows', () => {
  const code = readFileSync(new URL('../js/view.js', import.meta.url), 'utf8'), all = [...code.matchAll(/spots: (\d), torches: (\d)/g)]; assert.ok(all.length >= 3);
  // light field 2, mirror 2, moon 1, and at most 4 of its own (colour, bumps, shine, and one of dirt, metal or bones), then one shadow for each lamp and flashlight
  for (const [, spots, torches] of all) assert.ok(2 + 2 + 1 + 4 + +spots + +torches <= 16);
  assert.ok(!/\.map = /.test(readFileSync(new URL('../js/torches.js', import.meta.url), 'utf8')), 'a picture on a light costs a slot in every material');
});

for (const { id, name } of MAPS) test(`${name}: nobody inside can see an attacker where they start, and the bots leave them time to set off`, () => {
  useMap(id); const w = new World(), { spawns } = w.map; assert.ok(spawns.length >= 4);
  for (const s of spawns) for (const o of w.openings.filter((q) => q.ext)) { // from everywhere in every hole in the outside walls, with every door, pane and shutter gone
    const x = o.axis === 'x', e = o.out * (o.t / 2 + 0.03); for (let u = o.a + 0.05; u < o.b; u += 0.2) for (let y = o.y0 + 0.05; y < o.y1; y += 0.25) for (const k of [-0.9, -0.55, 0, 0.55, 0.9]) for (const h of [0.2, 0.9, 1.4, 1.8]) {
      const from = x ? { x: u, y: o.y + y, z: o.at + e } : { x: o.at + e, y: o.y + y, z: u }; assert.equal(w.clear(from, { x: s.x + Math.cos(s.yaw) * k, y: h, z: s.z - Math.sin(s.yaw) * k }), false, `${s.name} is seen from the ${o.type} at ${o.x}, ${o.z}, height ${o.y}`);
    }
  }
  for (let seed = 1; seed <= 6; seed++) { const m = new Match({ map: id, player: false, seed: dice(seed * 31) }); m.prepare(); m.begin(); m.skipPrep(); while (m.roundTime < RULES.prep + 3) { m.step(1 / 30); assert.ok(!m.events.splice(0).some((e) => e.type === 'down' && e.f.team === 'attack'), 'an attacker is dead within three seconds'); } }
});
test('you start where you chose to, and the bots spread out', () => {
  for (const { id } of MAPS) for (const side of ['attack', 'defend']) { const m = new Match({ map: id, side, seed: dice(3) }); m.prepare(); const all = m.places(); assert.equal(all.length, side === 'attack' ? m.map.spawns.length : 3); assert.equal(new Set(m.starts()).size, all.length);
    all.forEach((p, k) => {
      m.begin(undefined, k); assert.ok(Math.hypot(m.player.x - p.x, m.player.z - p.z) < 0.8 && Math.abs(m.player.y - p.y) < 0.2, `${id}: ${p.name}`);
      assert.equal(new Set(m.team('attack').map((f) => f.gate)).size, 3); assert.deepEqual(m.team('defend').map((f) => f.home).sort(), [0, 0, 1, 1, 2]);
      for (const a of m.fighters) for (const b of m.fighters) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y) > 0.5, 'nobody starts inside somebody else');
    }); }
});
// ---------- The newer guns ----------
test('one pull of the burst rifle is three rounds, held or not, and then a pause', () => {
  const m = alone('attack', custom({ gun: 'carbine' })), p = m.player, g = p.guns[0]; run(m, 0.05, { fire: true }); assert.equal(g.ammo, 29); run(m, 0.45); assert.equal(g.ammo, 27); run(m, 0.6, { fire: true }); assert.equal(g.ammo, 24, 'holding it down gives no more'); run(m, 0.05); run(m, 0.05, { fire: true }); run(m, 0.02, { reload: true }); run(m, 0.3); assert.ok(g.ammo >= 22 && p.reload > 0, 'a reload ends it'); g.ammo = 2; p.load = null; p.reload = 0; run(m, 0.4); run(m, 0.05, { fire: true }); run(m, 0.4); assert.equal(g.ammo, 0);
});
test('sharp rounds are worth more behind a wall, and the hunting rifle takes one hit', () => {
  const hit = (gun, wall) => { const m = alone('attack', custom({ gun })), p = m.player, foe = m.team('defend')[0]; foe.max = foe.hp = 1000; const w = m.world.walls.find((o) => o.kind === 'wall' && !o.ext && o.soft && o.axis === 'x' && o.y === 0 && o.to - o.from > 2 && m.world.fits((o.from + o.to) / 2, o.at - 0.8, 0, 1.8, 0.35) && m.world.fits((o.from + o.to) / 2, o.at + 0.8, 0, 1.8, 0.35)), x = (w.from + w.to) / 2; place(p, x, w.at - 0.8, Math.PI); place(foe, x, w.at + 0.8, 0); const b = { y: 1.2 }; m.bullet(p, { x, y: b.y, z: wall ? w.at - 0.5 : w.at + 0.2 }, { x: 0, y: 0, z: 1 }, p.stats); return 1000 - foe.hp; };
  const share = (gun) => hit(gun, true) / hit(gun, false); assert.ok(share('pdw') > 0.88 && share('smg') < 0.72, `${share('pdw')} ${share('smg')}`); assert.ok(hit('bolt', false) >= 100);
});
test('the bolt has to be worked between two shots, and the two barrels are filled again together', () => {
  const m = alone('defend', custom({ gun: 'bolt', arm: 'sawnoff' })), p = m.player; for (let k = 0; k < 6; k++) { run(m, 0.05, { fire: true }); run(m, 0.05); } assert.equal(p.guns[0].ammo, 4); run(m, 1.3); run(m, 0.05, { fire: true }); assert.equal(p.guns[0].ammo, 3);
  run(m, 0.05, { swap: true }); run(m, 1.2); assert.equal(p.gun, 1); for (let k = 0; k < 2; k++) { run(m, 0.05, { fire: true }); run(m, 0.4); } assert.equal(p.guns[1].ammo, 0); run(m, 0.05, { reload: true }); const seen = run(m, 3.2).filter((e) => e.type === 'load').map((e) => e.step); assert.deepEqual(seen, ['open', 'eject', 'cloth', 'in', 'close']); assert.equal(p.guns[1].ammo, 2); assert.equal(p.guns[1].spare, 12);
});
test('the silenced pistol is only heard close by', () => { const m = alone('defend', custom({ arm: 'hush' })); run(m, 0.05, { swap: true }); run(m, 1.2); m.noises.length = 0; run(m, 0.03, { fire: true }); assert.ok(m.noises.length && m.noises.every((n) => n.r < 8)); });
const inDoor = (m) => m.world.doors.find((d) => d.opening.axis === 'x' && !d.opening.ext && d.y === 0 && [-2.5, -1.7, -1, 1, 1.7, 2.5].every((k) => m.world.fits(d.opening.x, d.opening.at + k, 0, 1.8, 0.35)));
test('a cutting torch gets through steel, quietly, and leaves a hole to shoot through but not to climb through', () => {
  const m = alone('attack', custom({ ability: 'cutter' })), { wall, along, near, far, yaw } = thinWall(m.world); assert.ok(m.world.reinforce(wall, along)); const enemy = m.team('defend')[0]; place(enemy, far.x, far.z); place(m.player, near.x, near.z, yaw);
  const e = m.player.sight, d = m.player.look(), shut = () => !!m.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, 1.2); assert.ok(shut()); m.noises.length = 0; let loud = 0; run(m, 0.05, { gadget: true, yaw }); assert.equal(m.player.busy?.kind, 'cutter');
  for (let k = 0; k < 40; k++) { run(m, 0.1, { yaw }); for (const n of m.noises) loud = Math.max(loud, n.r); } assert.ok(loud < 10, `heard from ${loud} m`); run(m, 1, { yaw });
  assert.equal(shut(), false, 'a hole at eye height'); assert.equal(m.player.gadgets, ABILITIES.cutter.count - 1); assert.equal(m.world.fits(wall.axis === 'x' ? near.x : wall.at, wall.axis === 'x' ? wall.at : near.z, 0, 1.0, 0.2), false, 'nobody fits through'); run(m, 2, { fire: true, aim: true, yaw }); assert.ok(enemy.hp < enemy.max, 'shot through the hole');
});
test('a door spreader opens a wedged door and boards without waking the house', () => {
  const m = alone('attack', custom({ ability: 'spreader' })), door = inDoor(m), o = door.opening; door.wedged = true; door.kicks += 3; place(m.player, o.x, o.at - 1, Math.PI, o.y); let loud = 0; run(m, 0.05, { gadget: true }); assert.ok(!door.open);
  for (let k = 0; k < 45; k++) { run(m, 0.1); for (const n of m.noises) loud = Math.max(loud, n.r); } assert.ok(door.open); assert.ok(loud < 10, `heard from ${loud} m`); assert.equal(m.player.gadgets, ABILITIES.spreader.count - 1);
  const b = alone('attack', custom({ ability: 'spreader' })), q = b.world.openings.find((q) => q.type !== 'window' && !q.ext && q.axis === 'x' && b.world.canBoard(q)); b.world.board(q, 1); place(b.player, q.x, q.at - 1, Math.PI, q.y); run(b, 0.05, { gadget: true }); run(b, 4.5); assert.equal(b.world.boarded(q), false);
});
test('a fibre-optic camera under a door marks who is behind it, and can be turned and pulled back', () => {
  const m = alone('attack', custom({ ability: 'snake' })), o = inDoor(m).opening, enemy = m.team('defend')[0]; place(m.player, o.x, o.at - 0.9, Math.PI, o.y); place(enemy, o.x, o.at + 2.5, 0, o.y); m.known.attack.clear(); assert.equal(m.known.attack.has(enemy), false);
  run(m, 0.05, { gadget: true }); assert.equal(m.player.busy?.kind, 'snake'); const lens = m.player.busy.lens; assert.ok(lens.z > o.at, 'it comes out on the other side'); run(m, 2.2, { yaw: Math.PI }); assert.ok(m.known.attack.has(enemy), 'seen'); assert.ok(m.pings.some((p) => p.f === enemy && p.team === 'attack'));
  run(m, 0.3, { yaw: Math.PI + 1 }); assert.ok(m.player.busy.turn > 0.9); assert.ok(Math.abs(Math.sin(m.player.yaw)) < 0.01, 'the body stays where it is'); run(m, 0.05, { yaw: Math.PI, gadget: true }); run(m, 0.8, { yaw: Math.PI }); assert.equal(m.player.busy, null, 'put away early');
});
test('a shield stops bullets from the front, not from behind, and cracks in the end', () => {
  const m = alone('attack', custom({ ability: 'shield' })), p = m.player, foe = m.team('defend')[0]; const { near, away, yaw } = thinWall(m.world); place(p, near.x, near.z, yaw + Math.PI); run(m, 0.05, { gadget: true }); run(m, 2.5); assert.equal(p.gun, 1, 'one hand left, so the sidearm'); assert.equal(p.shield, 1);
  const from = { x: away.x, y: 1.25, z: away.z }, shoot = (o, d) => m.bullet(foe, o, d, { ...foe.guns[0].s, damage: 25 }), l = { x: -Math.sin(p.yaw), y: 0, z: -Math.cos(p.yaw) }; place(foe, away.x, away.z); p.hp = p.max; shoot(from, { x: -l.x, y: 0, z: -l.z }); assert.equal(p.hp, p.max); assert.ok(p.plate < 600);
  shoot({ x: p.x - l.x * 0.6, y: 1.25, z: p.z - l.z * 0.6 }, l); assert.ok(p.hp < p.max, 'nothing on the back'); p.hp = p.max; shoot({ ...from, y: 0.4 }, { x: -l.x, y: 0, z: -l.z }); assert.ok(p.hp < p.max, 'the legs show'); p.hp = p.max;
  run(m, 0.05, { gadget: true }); run(m, 0.8); assert.equal(p.shield, 0); run(m, 0.05, { gadget: true }); run(m, 1.2); assert.equal(p.shield, 1); for (let k = 0; k < 40 && p.gadgets; k++) shoot(from, { x: -l.x, y: 0, z: -l.z }); assert.equal(p.gadgets, 0); run(m, 0.1); assert.equal(p.shield, 0);
});
test('bots use the new ways in', () => {
  const used = new Set(); for (let n = 0; n < 24 && used.size < 4; n++) { const m = new Match({ side: 'attack', map: MAPS[n % MAPS.length].id, seed: dice(n * 31 + 5), size: [5, 5], people: [] }); m.prepare(); m.begin(null); m.skipPrep(); for (let t = 0; t < 100 && m.phase === 'action'; t += 1 / 60) { m.step(1 / 60, null); m.events.length = 0; for (const f of m.team('attack', true)) { if (['cutter', 'spreader', 'snake'].includes(f.busy?.kind)) used.add(f.busy.kind); if (f.shield === 1) used.add('shield'); } } }
  assert.deepEqual([...used].sort(), ['cutter', 'shield', 'snake', 'spreader']);
});
