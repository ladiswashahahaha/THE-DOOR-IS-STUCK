// Marks and orders: what the buttons do, what the bots make of it, and that it is the same on every computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDLE, Match } from '../js/match.js';
import { MAPS } from '../js/map.js';
import { Range } from '../js/range.js';
import { CALLS, PAD } from '../js/pad.js';
import { ORDERS } from '../js/orders.js';
import { BUTTONS, bits, pressed } from '../js/online.js';
import { party } from './party.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
/** A round in which only the player's team is there, and nobody wins. */
const start = ({ map = 'house', side = 'attack', mode = 'alarm', seed = 4, size = [5, 1] } = {}) => {
  const m = new Match({ map, mode, side, size, seed: dice(seed) }); m.prepare(); m.begin(undefined, 0); m.judge = () => {}; m.skipPrep(); m.clock = 1e4; m.events.length = 0;
  for (const f of m.team(m.other(side))) { f.brain.step = () => ({ ...IDLE, yaw: f.yaw }); Object.assign(f, { x: m.map.spawns[3].x, z: m.map.spawns[3].z, y: 0 }); m.world.settle(f, 0, 1.8); } return m;
};
const run = (m, s, press = {}, each = null) => { const seen = []; for (let t = 0; t < s; t += 1 / 60) { m.step(1 / 60, { ...IDLE, yaw: m.player.yaw, pitch: m.player.pitch, ...(typeof press === 'function' ? press(t) : press) }); seen.push(...m.events.splice(0)); if (each?.()) break; } return seen; };
const tap = (m, what) => { const seen = run(m, 0.04, { [what]: true }); return [...seen, ...run(m, 0.04)]; };
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, (a.y - b.y) * 1.4);
const look = (f, p) => { const e = f.sight; f.yaw = Math.atan2(-(p.x - e.x), -(p.z - e.z)); f.pitch = Math.atan2(p.y - e.y, Math.hypot(p.x - e.x, p.z - e.z)); };
const mates = (m) => m.team(m.side, true).filter((f) => f !== m.player);
/** The player a few steps in front of a doorway of this kind, looking at it, with everybody else close behind. */
const before = (m, fits) => {
  for (const o of m.world.openings.filter(fits)) for (const s of [1, -1]) {
    const x = o.axis === 'x', at = (n) => { const i = m.world.stand(x ? o.x : o.at + s * n, x ? o.at + s * n : o.z, o.y); return i < 0 ? null : m.world.spot(i); }, p = at(2.6), q = at(-1.6); if (!p || !q || Math.abs(p.y - o.y) > 0.3 || ((x ? q.z : q.x) - o.at) * s > -0.8) continue;
    Object.assign(m.player, p); look(m.player, { x: o.x, y: o.y + 1.2, z: o.z }); const a = m.player.sight, d = m.player.look(), h = m.world.ray(a.x, a.y, a.z, d.x, d.y, d.z, 9); if (h && h.t < 2.3) continue;
    mates(m).forEach((f) => { Object.assign(f, p); m.world.settle(f, p.y, 1.8); }); return { o, s, x };
  }
  throw new Error('no such opening');
};

test('there is a button for everything, for keys, controllers and other computers', () => {
  assert.equal(PAD[13], 'point'); assert.deepEqual(Object.values(CALLS), Object.keys(ORDERS)); for (const k of ['mark', ...Object.keys(ORDERS)]) { assert.ok(BUTTONS.includes(k)); assert.equal(pressed(bits({ [k]: true }))[k], true); assert.equal(IDLE[k], false); }
});
test('a mark goes where you look, one for each person, and is gone after a while', () => {
  const m = start(); before(m, (o) => o.door && !o.door.open); const seen = tap(m, 'mark'); assert.equal(m.pings.length, 1); assert.equal(m.pings[0].what, 'Door'); assert.equal(m.pings[0].icon, 'door'); assert.equal(m.pings[0].by, m.player.id); assert.ok(seen.some((e) => e.type === 'marked')); assert.ok(far(m.pings[0], m.player) < 4);
  run(m, 0.4); m.player.pitch = -1.2; tap(m, 'mark'); assert.equal(m.pings.length, 1); assert.equal(m.pings[0].what, ''); assert.equal(m.pings[0].icon, ''); run(m, 8.2); assert.equal(m.pings.length, 0);
});
test('looking at nothing at all, such as the sky, still pings', () => { const m = start(); Object.assign(m.player, { x: m.map.spawns[0].x, z: m.map.spawns[0].z, y: 0, pitch: 1.3 }); tap(m, 'mark'); assert.equal(m.pings.length, 1); assert.equal(m.pings[0].icon, ''); });
test('an enemy you can see is marked for the team; one in the dark, or behind a wall, is not', () => {
  const m = start(), f = m.player, foe = m.team('defend')[0], g = m.map.spawns[0]; mates(m).forEach((o) => { o.brain.step = () => ({ ...IDLE }); }); Object.assign(f, { x: g.x, z: g.z, y: 0 }); let put = null; for (let k = 0; k < 16 && !put; k++) { const p = { x: g.x + Math.sin(k) * 5, z: g.z + Math.cos(k) * 5 }; if (m.world.fits(p.x, p.z, 0, 1.8) && m.world.clear(f.eye, { ...p, y: 1.3 })) put = p; } assert.ok(put);
  Object.assign(foe, put, { y: 0 }); m.seenFrom = () => 30; for (const p of [foe.eye, { ...foe.chest, y: 0.4 }, foe.chest]) { m.pings = []; look(f, p); tap(m, 'mark'); run(m, 0.4); assert.equal(m.pings[0]?.f, foe, 'head, legs or chest'); } assert.ok(m.known.attack.get(foe));
  m.pings = []; m.seenFrom = () => 1; run(m, 0.4); tap(m, 'mark'); assert.ok(m.pings.every((p) => p.f !== foe)); m.pings = []; m.seenFrom = () => 30; m.sees = () => false; run(m, 0.4); tap(m, 'mark'); assert.ok(m.pings.every((p) => p.f !== foe));
});
for (const { id, name } of MAPS) test(`${name}: they follow you in, up the stairs, and then hold where you say`, () => {
  const m = start({ map: id }), f = m.player, room = m.brief.sites.flatMap((s) => s.anchors).sort((a, b) => b.y - a.y)[0]; const said = tap(m, 'follow').find((e) => e.type === 'ordered'); assert.equal(said.text, 'Everyone follows you'); assert.ok(mates(m).every((o) => o.order.kind === 'follow'));
  Object.assign(f, room); m.world.settle(f, room.y, 1.8); run(m, 70, {}, () => mates(m).every((o) => far(o, f) < 6)); for (const o of mates(m)) assert.ok(far(o, f) < 6, `${o.name} is ${far(o, f).toFixed(1)} m away`);
  f.pitch = -0.9; assert.equal(tap(m, 'hold').find((e) => e.type === 'ordered').text, 'Everyone holds there'); const spots = mates(m).map((o) => o.brain.task.spot); run(m, 9); Object.assign(f, m.map.spawns[0], { y: 0 }); run(m, 3); mates(m).forEach((o, k) => assert.ok(far(o, spots[k]) < 1.2, `${o.name} stays`)); assert.equal(new Set(spots.map((s) => `${s.x},${s.z}`)).size, spots.length);
  tap(m, 'carry'); assert.ok(mates(m).every((o) => !o.order && !o.brain.task));
});
for (const { id, name } of MAPS) for (const side of ['attack', 'defend']) test(`${name}: ${side}ers open the door you point at and go through it`, () => {
  const m = start({ map: id, side }), { o, s, x } = before(m, (q) => q.door && !q.door.open && !q.ext), said = tap(m, 'breach').find((e) => e.type === 'ordered'); assert.ok(said.ok, said.text); const crew = mates(m).filter((f) => f.order?.kind === 'breach'); assert.equal(crew.length, 2);
  run(m, 40, {}, () => crew.every((f) => f.order?.kind === 'hold')); assert.ok(o.door.open, 'open'); for (const f of crew) assert.ok(((x ? f.z : f.x) - o.at) * s < 0, `${f.name} is through`); run(m, 7); assert.ok(crew.every((f) => !f.order), 'and then they carry on');
});
test('a window, boards, and a wall that only a charge gets through', () => {
  let m = start(), at = before(m, (q) => q.type === 'window' && q.ext && q.y < 0.5 && !m.world.boarded(q)); tap(m, 'breach'); let crew = mates(m).filter((f) => f.order); run(m, 40, {}, () => crew.every((f) => f.order?.kind === 'hold')); assert.ok(crew.length === 2 && crew.every((f) => ((at.x ? f.z : f.x) - at.o.at) * at.s < 0));
  m = start({ side: 'defend' }); at = before(m, (q) => m.world.canBoard(q) && q.type !== 'window' && !q.ext); m.world.board(at.o, at.s); look(m.player, { x: at.o.x, y: at.o.y + 1.2, z: at.o.z }); tap(m, 'breach'); crew = mates(m).filter((f) => f.order); assert.equal(crew.length, 2); run(m, 40, {}, () => crew.every((f) => f.order?.kind === 'hold')); assert.ok(!m.world.boarded(at.o));
  m = start(); const c = m.brief.sites[0].charges[0], w = m.world.walls[c.wall], u = w.from + c.along; Object.assign(m.player, c.outside); m.world.settle(m.player, c.outside.y, 1.8); look(m.player, { x: w.axis === 'x' ? u : w.at, y: w.y + 1.25, z: w.axis === 'x' ? w.at : u }); mates(m).forEach((f) => { f.gadget = 'smoke'; });
  assert.equal(tap(m, 'breach').find((e) => e.type === 'ordered').ok, false); const lead = mates(m)[2]; Object.assign(lead, { gadget: 'charge', gadgets: 2 }); assert.equal(tap(m, 'breach').find((e) => e.type === 'ordered').ok, true); assert.equal(lead.order.kind, 'breach'); mates(m).forEach((f) => Object.assign(f, c.outside)); const seen = run(m, 40, {}, () => !lead.order || lead.order.kind === 'hold'); assert.ok(seen.some((e) => e.type === 'boom'), 'it goes off'); assert.ok(mates(m).filter((f) => f.order).every((f) => f.hp === f.max), 'and whoever was sent stands back');
});
test('orders end when whoever gave them goes down, and for defenders when the alarm starts', () => {
  const m = start(); tap(m, 'follow'); m.hurt(m.player, 500, m.team('defend')[0], { how: 'Test' }); run(m, 0.1); assert.ok(mates(m).every((o) => !o.order));
  const d = start({ side: 'defend' }); tap(d, 'follow'); assert.ok(d.team('defend').some((o) => o.order)); const a = d.team('attack')[0]; Object.assign(a, d.brief.sites[0].anchors[0]); d.plant(a, d.sites[0]); assert.ok(d.team('defend').every((o) => !o.order));
});
test('one of them alone, when you look straight at them', () => {
  const m = start(), g = m.map.spawns[0], one = mates(m)[1]; mates(m).forEach((o) => { o.brain.step = () => ({ ...IDLE }); Object.assign(o, { x: g.x, z: g.z, y: 0 }); }); Object.assign(m.player, { x: g.x, z: g.z, y: 0 }); m.sees = () => true; Object.assign(one, { x: g.x - Math.sin(1) * 3, z: g.z - Math.cos(1) * 3 }); look(m.player, one.chest); assert.match(tap(m, 'hold').find((e) => e.type === 'ordered').text, new RegExp(`^${one.name} holds here$`)); assert.deepEqual(mates(m).filter((o) => o.order), [one]);
});
test('nobody to tell: alone, and at the shooting range', () => {
  const m = start({ size: [1, 1] }); assert.equal(tap(m, 'follow').find((e) => e.type === 'ordered').ok, false); const r = new Range({ seed: dice(2) }); r.begin(); for (const k of ['mark', ...Object.keys(ORDERS)]) { r.step(1 / 60, { ...IDLE, yaw: r.player.yaw, pitch: -0.5, [k]: true }); r.step(1 / 60, { ...IDLE, yaw: r.player.yaw }); } assert.ok(r.events.some((e) => e.type === 'ordered' && !e.ok)); assert.ok(r.pings.length);
});
for (const mode of ['alarm', 'hostage', 'secure', 'skirmish']) test(`${mode}: whole rounds with orders all the time go on as they should`, () => {
  for (const side of ['attack', 'defend']) { const m = new Match({ map: 'hotel', mode, side, seed: dice(31) }); m.prepare(); m.begin(undefined, 0); const all = Object.keys(ORDERS); for (let t = 0; t < 110 && m.phase !== 'done' && m.phase !== 'over'; t += 1 / 60) { const n = Math.floor(t * 60), what = n % 240 === 0 ? all[Math.floor(n / 240) % 4] : n % 90 === 0 ? 'mark' : null; m.step(1 / 60, { ...IDLE, yaw: t * 0.4, pitch: Math.sin(t) * 0.4, z: -1, ...(what && { [what]: true }) }); m.events.length = 0; for (const f of m.fighters) { assert.ok(Number.isFinite(f.x + f.y + f.z)); assert.ok(!f.order || (f.bot && f.team === side)); } } }
});
test('orders and marks from another computer: the host acts on them once, and everybody sees them', () => {
  const p = party({ size: [4, 2], side: 'attack', lost: 0.1 }); p.run(1); p.host.clock = 0; p.run(0.5); p.host.clock = 1e4; p.host.judge = () => {}; const a = p.others.a, A = p.host.fighters.find((f) => f.person === 'a');
  p.run(1, { a: (t) => ({ pitch: -0.5, follow: t < 0.1 }) }); const bots = p.host.team('attack').filter((f) => f.bot); assert.equal(bots.length, 2); for (const m of [p.host, ...Object.values(p.others)]) for (const f of bots) assert.deepEqual({ ...m.fighters[f.id].order }, { kind: 'follow', by: A.id }); for (const [id, l] of Object.entries(p.log)) assert.equal(l.filter((e) => e.type === 'ordered').length, 1, id);
  p.run(1, { a: (t) => ({ pitch: -0.5, mark: t < 0.1 }) }); for (const m of [p.host, a]) { assert.equal(m.pings.filter((q) => q.by === A.id).length, 1); } assert.ok(Math.abs(a.pings[0].x - p.host.pings[0].x) < 0.01); p.relay.leave('a'); p.run(0.5); assert.ok(bots.every((f) => !f.order), 'gone with whoever gave them');
});
