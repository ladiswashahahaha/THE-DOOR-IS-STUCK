// What defenders leave behind: barbed wire, remote charges, folding screens and motion floodlights, and the ballistic shield online.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, IDLE } from '../js/match.js';
import { Mirror } from '../js/mirror.js';
import { Relay } from '../js/relay.js';
import { OPS } from '../js/ops.js';
import { MAPS, SPAWNS, useMap } from '../js/map.js';
import { World } from '../js/world.js';
import { satchelOf, screenSpot } from '../js/traps.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
const kit = (ability) => ({ ...OPS.plasters, side: undefined, name: 'Mine', ability, stats: { tough: 2, speed: 2, aim: 2, hands: 2, quiet: 2, tools: 2 } });
const run = (m, seconds, input = {}) => { const seen = []; for (let t = 0; t < seconds; t += 1 / 60) { m.step(1 / 60, { ...IDLE, yaw: m.player.yaw, ...input }); seen.push(...m.events.splice(0)); } return seen; };
const place = (f, x, z, yaw = 0, y = 0) => Object.assign(f, { x, z, yaw, y });
/** A round where nobody but the player does anything, with everyone else in the garden. walks: what one of the others presses. */
const alone = (ability, side = 'defend') => { const m = new Match({ side, map: 'house', seed: dice(7) }); m.prepare(); m.begin(kit(ability), 0); for (const f of m.fighters) if (f.brain) f.brain.step = () => ({ ...IDLE, yaw: f.yaw, ...f.walks }); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); m.judge = () => {}; m.events.length = 0; return m; };
const lay = (m, seconds) => { run(m, 0.05, { gadget: true }); return run(m, seconds); };
const E = -Math.PI / 2, W = Math.PI / 2;

test('barbed wire slows attackers down and rattles, holds friends up a little, and two blows flatten it', () => {
  const m = alone('wire'), foe = m.team('attack')[0], mate = m.team('defend').find((f) => f !== m.player); place(m.player, 17.5, 5.6, E); lay(m, 3.2); assert.equal(m.placed.length, 1); assert.equal(m.player.gadgets, 2); const p = m.placed[0]; place(m.player, 23, 5.6, W);
  const cross = (f) => { place(f, p.x - 0.7, p.z, E); f.vx = f.vz = 0; f.walks = { z: -1 }; let t = 0; while (f.x < p.x + 0.7 && t < 9) { run(m, 1 / 60); t += 1 / 60; } f.walks = {}; place(f, -8, 20); return t; };
  m.placed = []; const free = cross(foe); m.placed = [p]; const slow = cross(foe), own = cross(mate); assert.ok(slow > free * 1.9, `${slow} against ${free}`); assert.ok(own > free * 1.1 && own < slow * 0.75, `${own}`);
  place(foe, p.x - 0.7, p.z, E); foe.walks = { z: -1 }; const e = run(m, 0.5); assert.ok(e.some((q) => q.type === 'rattle' && q.f === foe)); assert.ok(m.known.defend.has(foe) || m.noises.length); foe.walks = {};
  place(foe, p.x - 1.1, p.z, E); for (const left of [1, 0]) { foe.walks = { melee: true }; run(m, 0.05); foe.walks = {}; run(m, 1.4); assert.equal(m.placed.length, left); }
});
test('a remote charge is thrown, waits, goes off when the handle is squeezed, and can be shot', () => {
  const m = alone('satchel'), foe = m.team('attack')[0]; place(m.player, 21, 5.6, W); run(m, 0.05, { gadget: true }); run(m, 4); const p = satchelOf(m, m.player); assert.ok(p, 'it lies there'); assert.equal(m.player.gadgets, 1); assert.ok(Math.hypot(p.x - m.player.x, p.z - m.player.z) > 2.5);
  place(foe, p.x + 0.5, p.z, 0); run(m, 1); assert.ok(foe.alive, 'nothing happens by itself'); const e = lay(m, 1.2); assert.ok(e.some((q) => q.type === 'burst')); assert.ok(!foe.alive || foe.hp < foe.max - 60); assert.equal(satchelOf(m, m.player), undefined); assert.equal(e.find((q) => q.type === 'hurt').how, 'Remote Charge');
  place(foe, -8, 20); place(m.player, 21, 5.6, W); lay(m, 4); const q = satchelOf(m, m.player); assert.ok(q && m.player.gadgets === 0); const a = m.team('attack')[1]; place(a, q.x + 1.5, q.z); const eye = { x: a.x, y: 1.6, z: a.z }, l = Math.hypot(1.5, 1.6 - q.y - 0.03); m.bullet(a, eye, { x: -1.5 / l, y: (q.y + 0.03 - 1.6) / l, z: 0 }, a.stats); assert.equal(satchelOf(m, m.player), undefined, 'one bullet and it is useless'); assert.ok(!lay(m, 1.3).some((w) => w.type === 'burst'));
});
test('a folding screen stops bullets low down, not over the top, can be climbed, and an explosion knocks it flat', () => {
  const m = alone('mantlet'), foe = m.team('attack')[0]; place(m.player, 18, 5.6, E); lay(m, 3); const p = m.placed[0]; assert.equal(p?.kind, 'mantlet'); const b = m.world.screens[p.screen]; assert.ok(b.z1 - b.z0 > 1.1 && b.x1 - b.x0 < 0.2, 'square to the room'); assert.ok(m.player.x < b.x0);
  const from = (y) => m.world.ray(22, y, p.z, -1, 0, 0, 3.9); assert.ok(from(0.6)?.box === b); assert.equal(from(1.4), null);
  place(foe, 22, p.z, W); const hp = m.player.hp; m.bullet(foe, { x: 22, y: 0.7, z: p.z }, { x: -1, y: 0, z: 0 }, foe.stats); assert.equal(m.player.hp, hp); m.bullet(foe, { x: 22, y: 1.35, z: p.z }, { x: -1, y: 0, z: 0 }, foe.stats); assert.ok(m.player.hp < hp);
  place(foe, -8, 20); m.player.hp = m.player.max; run(m, 1.5, { z: -1 }); assert.ok(m.player.x < b.x0, 'nobody walks through it'); run(m, 0.05, { vault: true, z: -1 }); run(m, 1.5); assert.ok(m.player.x > b.x1, 'but over it');
  place(m.player, 23.4, 5.6); m.burst({ x: p.x + 1, y: 0.15, z: p.z }, { team: 'attack', by: foe }); assert.equal(m.placed.length, 0); assert.equal(from(0.6), null); assert.ok(m.events.some((e) => e.type === 'felled')); assert.ok(m.world.fits(p.x, p.z, 0, 1.8));
});
test('a folding screen never cuts a room off', () => {
  for (const { id } of MAPS) {
    const sites = new Match({ map: id, seed: dice(3) }); sites.prepare(); sites.begin('hinges', 0); useMap(id); const spots = sites.brief.sites, w = new World(), m = { world: w }, d = dice(5); let put = 0, no = 0; w.refresh();
    for (let k = 0; k < 400 && put < 25; k++) { const s = spots[k % 2].anchors, a = s[Math.floor(d() * s.length)], f = { x: a.x + (d() - 0.5) * 6, z: a.z + (d() - 0.5) * 6, y: a.y, yaw: d() * 6.28 }; if (!w.fits(f.x, f.z, f.y, 1.76) || Math.abs(w.floorAt(f.x, f.z, f.y) - f.y) > 0.05) continue; const p = screenSpot(m, f); if (!p) { no++; continue; } w.screen(p.x, p.z, p.y, p.axis); w.refresh(); put++; }
    assert.ok(put > 4, `${id}: ${put} up`); if (process.env.SAY) console.log(id, put, no); assert.ok(no > 0); for (const s of spots) for (const a of s.anchors) { const i = w.stand(a.x, a.z, a.y), q = w.spot(i); assert.ok(w.path(SPAWNS[0].x, SPAWNS[0].z, q.x, q.z, null, 0, q.y)?.length, `${id}: still a way to ${s.id}`); }
  }
});
test('a motion floodlight comes on for whoever moves in front of it, and for nobody else', () => {
  const m = alone('floodlight'), foe = m.team('attack')[0], mate = m.team('defend').find((f) => f !== m.player); place(m.player, 16, 5.6, E); lay(m, 2.7); const p = m.placed[0]; assert.equal(p?.kind, 'floodlight'); place(m.player, 15, 5.6); m.player.light = false;
  place(mate, 20, 5.6, W); mate.walks = { z: -1 }; assert.ok(!run(m, 0.5).some((e) => e.type === 'flood')); mate.walks = {}; place(mate, -8, 20); place(foe, 21, 5.6, W); assert.ok(!run(m, 1).some((e) => e.type === 'flood'), 'standing still');
  const dark = m.lit(foe, m.player.eye); foe.walks = { z: -1 }; assert.ok(run(m, 0.4).some((e) => e.type === 'flood' && e.f === foe && e.first)); foe.walks = {}; assert.ok(m.pings.some((q) => q.f === foe && q.team === 'defend')); assert.ok(m.lit(foe, m.player.eye) > dark + 10); run(m, 5); assert.ok(!(p.on > m.time)); assert.ok(m.lit(foe, m.player.eye) < dark + 5);
  place(foe, p.x - 1.5, 5.6, W); foe.walks = { z: 1 }; assert.ok(!run(m, 0.3).some((e) => e.type === 'flood'), 'not behind it'); foe.walks = {}; place(foe, 20, 5.6); const y = 0.5 - 1.5, l = Math.hypot(20 - p.x, y); m.bullet(foe, { x: 20, y: 1.5, z: p.z }, { x: (p.x - 20) / l, y: y / l, z: 0 }, foe.stats); assert.equal(m.placed.length, 0);
});
test('bots put all four of them to use', () => {
  for (const [op, sign] of [['hedge', 'wire'], ['neighbour', 'floodlight'], ['postman', 'satchel'], ['carpenter', 'mantlet']]) {
    let laid = 0, boom = 0; for (let k = 1; k < 7 && !(laid && (sign !== 'satchel' || boom)); k++) { const m = new Match({ side: 'attack', map: MAPS[k % MAPS.length].id, people: [{ id: 'y', name: 'You', mine: true }], me: 'y', seed: dice(k * 31) }); m.prepare(); m.begin('hinges', 0); const b = m.team('defend')[0]; b.gadget = sign; b.gadgets = 2; for (let t = 0; t < 120 && m.phase !== 'end'; t += 1 / 60) { m.step(1 / 60, { ...IDLE }); for (const e of m.events.splice(0)) { if (e.type === 'gadget' && e.kind === sign && e.f === b) laid++; if (e.type === 'busy' && e.kind === 'satchel') boom++; } } }
    assert.ok(laid, `${op} never used it`); if (sign === 'satchel') assert.ok(boom, 'and set one off');
  }
});

/** A host and one other, without a network but with a delay. */
function pair(ability, side, mine) {
  const late = 0.05, post = [], people = [{ id: 'h', name: 'Host', mine: true }, { id: 'a', name: 'Ann', mine }]; let now = 0; const host = new Match({ map: 'house', side, size: [2, 2], people, me: 'h', seed: dice(3) }), mail = (to, m, q) => post.push({ at: now + late, to, text: typeof m === 'string' ? m : JSON.stringify(m), q });
  const ann = new Mirror({ map: 'house', size: [2, 2], people, me: 'a', mine, side, round: 0, score: [0, 0], send: (m) => mail('host', m), now: () => now }); host.prepare(); ann.prepare({ side: host.side, round: 1, score: host.score }); host.begin('hinges', 0, { a: { kit: kit(ability), spot: 0 } }); const relay = new Relay(host, ['a'], mail), log = { h: [], a: [] };
  for (const f of host.fighters) if (f.brain) f.brain.step = () => ({ ...IDLE, yaw: f.yaw, ...f.walks }); host.judge = () => {};
  const go = (s, press = null) => { for (let t = 0; t < s; t += 1 / 60) { now += 1 / 60; while (post[0]?.at <= now) { const { to, text } = post.shift(), m = JSON.parse(text); if (to === 'host') relay.hear('a', m); else if (m.k === 'begin') ann.begin(m); else ann.hear(m); } host.step(1 / 60, { ...IDLE, yaw: host.player.yaw }); relay.after(1 / 60); log.h.push(...host.events.splice(0)); if (ann.world) { ann.step(1 / 60, { ...IDLE, yaw: ann.player?.yaw ?? 0, ...press }); log.a.push(...ann.events.splice(0)); } } };
  go(0.5); host.skipPrep(); host.clock = 1e4; const me = host.fighters[ann.player.id]; for (const f of host.fighters) if (f !== me) place(f, -8, 20); return { host, ann, me, go, log };
}
const count = (l, t) => l.filter((e) => e.type === t).length;
test('online: wire, screens, floodlights and remote charges are the same for everybody', () => {
  for (const kind of ['wire', 'mantlet', 'floodlight', 'satchel']) {
    const { host, ann, me, go, log } = pair(kind, 'attack', false); assert.equal(me.team, 'defend'); place(me, 17.5, 5.6, E); go(0.5, { yaw: E }); go(0.05, { yaw: E, gadget: true }); go(4, { yaw: E });
    assert.equal(host.placed.length, 1, kind); assert.equal(ann.placed.length, 1, kind); const p = host.placed[0], q = ann.placed[0]; assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 0.01 && q.kind === kind && q.by === ann.player); assert.equal(ann.player.gadgets, me.gadgets); assert.equal(count(log.a, 'gadget'), 1, `${kind} heard once`);
    const foe = host.team('attack').find((f) => f.brain);
    if (kind === 'wire') { let wrong = 0; for (let k = 0; k < 30; k++) { go(0.1, { yaw: E, z: -1 }); wrong = Math.max(wrong, ann.wrong ?? 0); } assert.ok(wrong < 0.15, `pulled back ${wrong}`); }
    if (kind === 'mantlet') { const b = ann.world.screens[q.screen]; assert.ok(b && !b.open); go(1.5, { yaw: E, z: -1 }); assert.ok(ann.player.x < b.x0 && Math.hypot(ann.player.x - me.x, ann.player.z - me.z) < 0.05); place(me, 23.4, 5.6); host.burst({ x: p.x + 1, y: 0.1, z: p.z }, { team: 'attack', by: foe }); go(0.4); assert.ok(b.open); assert.equal(ann.placed.length, 0); assert.equal(count(log.a, 'felled'), 1); }
    if (kind === 'floodlight') { place(foe, 21.5, 5.6, W); foe.walks = { z: -1 }; go(0.6, { yaw: E }); assert.ok(count(log.a, 'flood')); assert.ok(q.on > ann.time); foe.walks = {}; }
    if (kind === 'satchel') { place(foe, p.x + 0.4, p.z, 0); go(0.3, { yaw: E }); go(0.05, { yaw: E, gadget: true }); go(1.6, { yaw: E }); assert.equal(count(log.a, 'burst'), 1); assert.equal(count(log.h, 'burst'), 1); assert.equal(ann.placed.length, 0); assert.ok(foe.hp < foe.max - 60); }
  }
});
test('online: a shield goes up for everybody, stops a bullet, and cracks for everybody', () => {
  const { host, ann, me, go, log } = pair('shield', 'attack', true); place(me, 17.5, 5.6, E); go(0.5, { yaw: E }); go(0.05, { yaw: E, gadget: true }); go(1.8, { yaw: E }); assert.ok(me.shield > 0.95 && ann.player.shield > 0.95 && ann.player.guard && ann.player.gun === 1); assert.equal(count(log.a, 'raise'), 1);
  const foe = host.team('defend').find((f) => f.brain); place(foe, 22, 5.6, W); const at = me.chest, hit = () => host.bullet(foe, { x: 22, y: at.y, z: at.z }, { x: -1, y: 0, z: 0 }, foe.stats); hit(); go(0.3, { yaw: E }); assert.equal(me.hp, me.max); assert.ok(ann.player.plate < 600 && Math.abs(ann.player.plate - me.plate) < 0.01);
  for (let k = 0; k < 60 && me.gadgets; k++) hit(); go(0.5, { yaw: E }); assert.equal(count(log.a, 'cracked'), 1); assert.equal(ann.player.guard, false); assert.ok(ann.player.shield < 0.1 && ann.player.gadgets === 0);
});
