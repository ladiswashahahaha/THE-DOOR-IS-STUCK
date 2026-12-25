// An online match without a network: a host and two others, with messages that arrive late, and some that never do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDLE, Match } from '../js/match.js';
import { Mirror } from '../js/mirror.js';
import { Relay } from '../js/relay.js';
import { MAPS } from '../js/map.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
/** late: seconds a message takes one way. lost: how many of the quick ones go missing. */
export function party({ map = 'house', side = 'attack', size = [3, 3], late = 0.05, lost = 0.05, seed = 3, picks = {}, kit = 'hinges' } = {}) {
  const chance = dice(seed + 50), post = []; let now = 0; const people = [{ id: 'h', name: 'Host', mine: true }, { id: 'a', name: 'Ann', mine: true }, { id: 'b', name: 'Bob', mine: false }], host = new Match({ map, side, size, people, me: 'h', seed: dice(seed) }), others = {}, bytes = { quick: 0, sure: 0 };
  const mail = (to, message, quick) => { const text = typeof message === 'string' ? message : JSON.stringify(message); bytes[quick ? 'quick' : 'sure'] += text.length; if (quick && chance() < lost) return; post.push({ at: now + late * (quick ? 0.8 + chance() * 0.5 : 1.3), to, text }); };
  for (const p of people.slice(1)) others[p.id] = new Mirror({ map, size, people, me: p.id, mine: p.mine, side, round: 0, score: [0, 0], send: (m, quick) => mail('host:' + p.id, m, quick), now: () => now });
  host.prepare(); for (const m of Object.values(others)) m.prepare({ side: host.side, round: 1, score: host.score }); host.begin(kit, 0, picks); const relay = new Relay(host, ['a', 'b'], mail), log = { h: [], a: [], b: [] };
  const deliver = () => { for (let k = 0; k < post.length;) { if (post[k].at > now) { k++; continue; } const [{ to, text }] = post.splice(k, 1), m = JSON.parse(text); if (to.startsWith('host:')) relay.hear(to.slice(5), m); else if (m.k === 'begin') others[to].begin(m); else others[to].hear(m); } };
  /** press: what each of them does, by id: a function of the seconds gone by. */
  const run = (seconds, press = {}, each = null) => { for (let t = 0; t < seconds; t += 1 / 60) { now += 1 / 60; deliver(); host.step(1 / 60, { ...IDLE, yaw: host.player.yaw, ...press.h?.(t) }); relay.after(1 / 60); log.h.push(...host.events.splice(0)); for (const [id, m] of Object.entries(others)) if (m.world) { m.step(1 / 60, m.player ? { ...IDLE, yaw: m.player.yaw, ...press[id]?.(t) } : null); log[id].push(...m.events.splice(0)); } each?.(t); } };
  return { host, others, relay, run, log, bytes, get now() { return now; }, still: () => { for (const f of host.fighters) if (f.brain) f.brain.step = () => ({ ...IDLE, yaw: f.yaw }); } };
}
const same = (a, b) => { // the building, square by square
  assert.equal(a.walls.length, b.walls.length); a.walls.forEach((w, k) => { assert.equal(!!w.open, !!b.walls[k].open, `wall ${k} open`); assert.deepEqual(w.cells, b.walls[k].cells, `wall ${k}`); assert.equal(w.kicks, b.walls[k].kicks); }); a.panes.forEach((p, k) => assert.equal(p.broken, b.panes[k].broken));
};
const calm = (p) => { p.host.clock = 1e4; p.host.judge = () => {}; };

for (const { id, name } of MAPS) test(`${name}: a whole round looks the same to everybody`, () => {
  const p = party({ map: id, size: [5, 5], seed: 11 }); let worst = 0, n = 0, sum = 0;
  p.run(150, {}, () => { if (p.host.phase === 'done') return; const m = p.others.a; if (!m.world) return; n++; const d = Math.max(...m.fighters.map((f, k) => (f.alive && p.host.fighters[k].alive ? Math.hypot(f.x - p.host.fighters[k].x, f.z - p.host.fighters[k].z) : 0))); worst = Math.max(worst, d); sum += d; });
  for (const m of Object.values(p.others)) {
    same(p.host.world, m.world); assert.equal(m.phase, p.host.phase); m.fighters.forEach((f, k) => { const h = p.host.fighters[k]; assert.equal(f.alive, h.alive, f.name); assert.equal(f.dead, h.dead); assert.ok(Math.abs(f.hp - h.hp) < 0.01); assert.equal(f.kills, h.kills); assert.equal(f.gun, h.gun); });
  }
  const [us, them] = p.host.score; assert.deepEqual(p.others.a.score, [us, them]); assert.deepEqual(p.others.b.score, [them, us]); assert.ok(sum / n < 1.2 && worst < 4, `off by ${sum / n}, at worst ${worst}`);
  const count = (l, t) => l.filter((e) => e.type === t).length; for (const t of ['shot', 'down', 'dead', 'wall', 'door', 'boom', 'chirp', 'finish', 'boarded']) assert.equal(count(p.log.a, t), count(p.log.h, t), t);
  if (process.env.SAY) console.log(name, 'off by', (sum / n).toFixed(2), 'worst', worst.toFixed(2), 'kB/s each', (p.bytes.quick / p.now / 2048).toFixed(1), (p.bytes.sure / p.now / 2048).toFixed(1), p.host.over);
});
test('somebody far away walks where they press, without being pulled back', () => {
  const p = party({ side: 'defend', late: 0.08, lost: 0.1 }); p.still(); calm(p); p.host.skipPrep = null; let wrong = 0, jump = 0, was = null, gone = 0; const a = () => p.others.a.player; p.run(1);
  p.run(12, { a: (t) => ({ z: -1, yaw: t * 0.7, run: t % 4 > 2, crouch: t % 5 > 4, lean: Math.sign(Math.sin(t)) }) }, () => { wrong = Math.max(wrong, p.others.a.wrong ?? 0); if (was) { const d = Math.hypot(a().x - was.x, a().z - was.z); jump = Math.max(jump, d); gone += d; } was = { x: a().x, z: a().z }; });
  assert.ok(gone > 8, `walked ${gone}`); assert.ok(jump < 0.12, `jumped ${jump}`); p.run(1); const h = p.host.fighters[p.others.a.player.id]; assert.ok(Math.hypot(h.x - a().x, h.z - a().z) < 0.03, 'ends up in the same place'); assert.ok(wrong < 0.4, `off by ${wrong}`);
});
test('a drone far away flies, comes back, and marks people', () => {
  const p = party(); p.still(); p.run(0.5); const m = p.others.a, d = m.flown(m.player), start = { x: d.x, z: d.z }; p.run(3, { a: () => ({ z: -1, yaw: d.yaw }) }); const h = p.host.drones[d.n]; assert.ok(Math.hypot(d.x - start.x, d.z - start.z) > 2); p.run(0.5, { a: () => ({ yaw: d.yaw }) }); assert.ok(Math.hypot(d.x - h.x, d.z - h.z) < 0.05);
  const foe = p.host.team('defend')[0]; Object.assign(h, { x: foe.x + 1.5, z: foe.z, y: foe.y }); p.run(0.5, { a: () => ({ yaw: Math.PI / 2, pitch: 0.6 }) }); p.run(0.5, { a: (t) => ({ yaw: Math.PI / 2, pitch: 0.6, fire: t > 0.2 }) }); if (h.marks) assert.ok(m.pings.length); h.hit(foe); p.run(0.3); assert.equal(d.alive, false); p.run(3); assert.equal(d.alive, true); assert.ok(Math.hypot(d.x - h.x, d.z - h.z) < 0.05); assert.ok(p.log.a.some((e) => e.type === 'droneUp' && e.d === d));
});
/** Two of them in the open, face to face. */
const duel = (opts) => { const p = party({ size: [2, 1], picks: { a: { kit: 'hinges', spot: 0 }, b: { kit: 'curtains', spot: 0 } }, ...opts }); p.still(); p.run(0.4); p.host.clock = 0; p.run(0.4); calm(p); const A = p.host.fighters.find((f) => f.person === 'a'), B = p.host.fighters.find((f) => f.person === 'b'), g = p.host.map.spawns[1]; Object.assign(p.host.player, { x: g.x + 1.5, z: g.z - 3 }); return { ...p, p, A, B, g }; };
test('shots from far away hit what the shooter saw, even somebody running', () => {
  const { p, A, B, g } = duel({ map: 'gnomes', late: 0.09, lost: 0 }); const at = { x: g.x, z: g.z }, side = Math.cos(g.yaw), up = Math.sin(g.yaw);
  Object.assign(A, { x: at.x, z: at.z }); Object.assign(B, { x: at.x + 2 * up - 2 * side, z: at.z + 2 * side + 2 * up, y: 0, hp: 1e6, max: 1e6 }); p.run(0.6); const m = p.others.a, foe = m.fighters[B.id]; let moved = 0;
  p.run(2.2, { b: () => ({ z: -1, yaw: g.yaw - Math.PI / 2 }), a: (t) => { const f = m.player, c = foe.chest, e = f.sight; return { yaw: Math.atan2(-(c.x - e.x), -(c.z - e.z)), pitch: Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z)), aim: true, fire: t > 0.8 }; } }, () => { moved = Math.max(moved, B.pace ?? 0); });
  p.run(0.5); const shots = p.log.a.filter((e) => e.type === 'shot' && e.f === m.player).length, hits = p.log.h.filter((e) => e.type === 'hurt' && e.f === B).length; assert.ok(moved > 2, `was running ${moved}`); assert.ok(shots > 8 && hits > shots * 0.7, `${hits} of ${shots} hit`); assert.equal(m.player.guns[0].ammo, A.guns[0].ammo, 'same rounds left'); assert.equal(p.log.h.filter((e) => e.type === 'shot' && e.f === A).length, shots, 'as many shots here as there');
});
test('reloading, changing guns, throwing, lying down and kicking all happen once on both sides', () => {
  const { p, A } = duel({ map: 'house', picks: { a: { kit: 'foghorn', spot: 0 }, b: { kit: 'curtains', spot: 0 } } }), m = p.others.a, f = m.player; A.guns[0].ammo = 5; p.run(0.5);
  p.run(4, { a: (t) => ({ reload: t < 0.1 }) }); assert.equal(A.guns[0].ammo, A.guns[0].s.clip); assert.equal(f.guns[0].ammo, A.guns[0].ammo); p.run(2, { a: (t) => ({ swap: t < 0.1 }) }); assert.equal(A.gun, 1); assert.equal(f.gun, 1); p.run(3, { a: (t) => ({ gadget: t < 0.1, pitch: 0.6 }) }); assert.equal(A.gadgets, 2); assert.equal(f.gadgets, 2); p.run(2, { a: () => ({ prone: true }) }); assert.ok(A.flat > 0.9 && f.flat > 0.9); p.run(2); p.run(1.5, { a: (t) => ({ melee: t < 0.1 }) });
  const count = (l, who, t) => l.filter((e) => e.f === who && e.type === t).length; for (const t of ['reload', 'swap', 'toss', 'pin', 'gadget', 'lie', 'windup', 'swing']) { assert.equal(count(p.log.a, f, t), 1, `${t} for them`); assert.equal(count(p.log.h, A, t), 1, `${t} for the host`); assert.equal(count(p.log.b, p.others.b.fighters[A.id], t), 1, `${t} for the third`); } assert.equal(p.log.a.filter((e) => e.type === 'flash').length, 1);
});
test('going down, being patched up, and dying', () => {
  const { p, A, B } = duel(), m = p.others.a, H = p.host.player, place = p.host.map.spawns[0]; Object.assign(H, { x: A.x + 0.9, z: A.z }); p.run(0.3); p.host.hurt(A, 500, B, { how: 'Test' }); p.run(0.5); assert.ok(m.player.bleeding && !m.player.alive); assert.equal(m.player.diedBy, m.fighters[B.id]); void place;
  p.run(4.8, { h: () => ({ use: true, yaw: Math.atan2(-(A.x - H.x), -(A.z - H.z)) }) }); assert.ok(A.alive, 'patched up'); p.run(0.5); assert.ok(m.player.alive); assert.equal(m.player.bleeding, null); p.run(2, { a: () => ({ z: -1 }) }); assert.ok(Math.hypot(A.x - m.player.x, A.z - m.player.z) < 0.6);
  p.host.hurt(A, 500, B, { head: true, how: 'Test' }); p.run(0.4); assert.ok(m.player.dead); assert.equal(m.tally.you.deaths, 2); assert.equal(p.others.b.tally.you.kills, 2);
});
test('whoever leaves is replaced by a bot, and silence is not a crash', () => {
  const p = party({ size: [2, 2] }); p.run(1); const A = p.host.fighters.find((f) => f.person === 'a'); p.relay.leave('a'); assert.ok(A.bot && A.brain && !A.remote); p.run(3); assert.equal(p.others.b.fighters[A.id].bot, true); p.relay.hear('b', { k: 'do', n: 'x', c: 7 }); p.relay.hear('b', { k: 'do', n: 5e5, v: NaN, c: [[9, 'x', null, Infinity, 1e9], 3] }); p.run(1); assert.ok(Number.isFinite(p.host.fighters.find((f) => f.person === 'b').x));
});
test('whoever dies in the middle of something has exactly what the host says they have', () => {
  const { p, A, B } = duel({ map: 'house', late: 0.15, lost: 0.1, picks: { a: { kit: 'foghorn', spot: 0 }, b: { kit: 'curtains', spot: 0 } } }), m = p.others.a, f = m.player;
  p.run(0.5, { a: () => ({ fire: true, pitch: 0.6 }) }); p.host.hurt(A, 500, B, { head: true, how: 'Test' }); p.run(1, { a: () => ({ fire: true, melee: true, gadget: true, swap: true, pitch: 0.6 }) });
  assert.equal(f.alive, false); for (const k of ['gun', 'gadgets', 'plates']) assert.equal(f[k], A[k], k); assert.deepEqual(f.guns.map((g) => [g.ammo, g.spare]), A.guns.map((g) => [g.ammo, g.spare])); for (const k of ['busy', 'kick', 'toss', 'load', 'change']) assert.equal(f[k] ?? null, null, k);
});
test('finished off after a long time on the floor: everybody knows when, for the replay', () => {
  const { p, A, B } = duel({ map: 'house' }), m = p.others.a; p.host.hurt(A, 500, B, { how: 'Test' }); p.run(8); p.host.hurt(A, 5, B, { how: 'Test' }); p.run(0.4); assert.ok(m.player.dead); assert.ok(A.diedAt - A.fellAt > 7); assert.ok(Math.abs(m.player.diedAt - A.diedAt) < 0.01);
});
test('somebody who is dragged stays where they were dragged, also when the host looks at another tab', () => {
  const { p, A, B } = duel({ map: 'house' }), H = p.host.player; p.host.hurt(A, 500, B, { how: 'Test' }); p.run(0.6); A.bleeding.body = [0, 1].map((k) => ({ x: A.x + k * 0.3, y: A.y + 0.1, z: A.z, r: 0.2 })); Object.assign(H, { x: A.x + 0.8, z: A.z, yaw: Math.PI / 2 }); const from = { x: A.x, z: A.z };
  p.run(0.3, { h: (t) => ({ yaw: Math.PI / 2, melee: t < 0.1 }) }); assert.equal(H.busy?.kind, 'drag'); p.run(2, { h: () => ({ yaw: Math.PI / 2, z: 1 }) }); p.run(0.5, { h: (t) => ({ yaw: Math.PI / 2, melee: t < 0.1 }) }); assert.equal(A.bleeding.by, null); const b = A.bleeding.body[0], q = p.others.b.fighters[A.id]; assert.ok(Math.hypot(A.x - from.x, A.z - from.z) > 1, 'dragged'); assert.ok(Math.hypot(b.x - A.x, b.z - A.z) < 0.1); assert.ok(Math.hypot(q.x - A.x, q.z - A.z) < 0.1);
});
