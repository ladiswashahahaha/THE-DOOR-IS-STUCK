// Rounds that aren't about the smoke alarm: the hostage, and holding a room.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDLE, Match } from '../js/match.js';
import { Mirror } from '../js/mirror.js';
import { Relay } from '../js/relay.js';
import { MAPS, roomAt, siteAt } from '../js/map.js';
import { GOAL, MODES, goalBar, goalMarks, goalText, hostageOf } from '../js/modes.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
const start = (mode, { map = 'house', side = 'attack', seed = 5, player = true, size = [5, 5] } = {}) => { const m = new Match({ map, mode, side, player, size, seed: dice(seed) }); m.prepare(); m.begin(); return m; };
const still = (m) => { for (const f of m.fighters) if (f.brain) f.brain.step = () => ({ ...IDLE, yaw: f.yaw }); };
const out = (f) => Object.assign(f, { alive: false, dead: true, hp: 0 });
const run = (m, s, press = null) => { const seen = []; for (let t = 0; t < s && m.phase !== 'done' && m.phase !== 'over'; t += 1 / 60) { m.step(1 / 60, m.player ? { ...IDLE, yaw: m.player.yaw, pitch: m.player.pitch, ...press?.() } : null); seen.push(...m.events.splice(0)); } return seen; };
/** The player next to the hostage, looking at them, with nobody else about to do anything. */
function beside(m) {
  still(m); m.skipPrep(); const p = m.player, h = hostageOf(m); for (let k = 0; k < 32; k++) { const a = (k / 32) * 6.283, x = h.x + Math.sin(a), z = h.z + Math.cos(a); if (m.world.fits(x, z, h.y, 1.75, 0.3) && m.world.clear({ x, y: h.y + 1.6, z }, h.chest)) { Object.assign(p, { x, z, y: h.y, yaw: a, vx: 0, vz: 0 }); break; } }
  for (const o of m.fighters) if (o !== p && o !== h) { if (o.team === 'attack') out(o); else if (o !== m.team('defend')[0]) out(o); else Object.assign(o, { x: m.map.spawns[1].x, z: m.map.spawns[1].z + 0.5, y: 0 }); } return { p, h };
}

test('the usual mode is still the smoke alarm, and has no goal of its own', () => { const m = new Match(); m.prepare(); assert.equal(m.mode, 'alarm'); assert.equal(m.goal, null); assert.equal(new Match({ mode: 'nonsense' }).mode, 'alarm'); });

for (const { id, name } of MAPS) test(`${name}: there is a hostage in a room of the site, and everybody else is where they belong`, () => {
  for (const seed of [1, 2, 3]) { const m = start('hostage', { map: id, seed }), h = hostageOf(m); assert.equal(m.fighters.filter((f) => f.team === 'civil').length, 1); assert.equal(siteAt(h.x, h.z, h.y), m.sites[m.goal.site]); assert.equal(m.team('attack').length, 5); assert.equal(m.team('defend').length, 5); assert.ok(m.fighters.every((f) => f === h || Math.hypot(f.x - h.x, f.z - h.z) > 0.4 || Math.abs(f.y - h.y) > 1)); }
});

test('cutting the hostage loose, telling them to wait, and taking them along again', () => {
  const m = start('hostage'), { p, h } = beside(m); assert.equal(m.offer(p)?.kind, 'free'); run(m, GOAL.free - 0.6, () => ({ use: true })); assert.equal(m.goal.state, 'held'); run(m, 0.3); assert.equal(p.busy, null, 'letting go stops it');
  const heard = run(m, GOAL.free + 1.5, () => ({ use: true })); assert.ok(heard.some((e) => e.type === 'freed')); assert.equal(m.goal.state, 'follows'); assert.equal(m.goal.by, p.id); run(m, 0.2);
  assert.equal(m.offer(p)?.kind, 'stay'); run(m, 1, () => ({ use: true })); assert.equal(m.goal.state, 'waits'); run(m, 0.2); assert.equal(m.offer(p)?.kind, 'lead'); run(m, 1.2, () => ({ use: true })); assert.equal(m.goal.state, 'follows'); assert.ok(h.alive);
});
test('a hostage whose escort goes down stays behind', () => { const m = start('hostage'), { p } = beside(m); Object.assign(m.goal, { state: 'follows', by: p.id }); run(m, 0.2); out(p); m.team('attack')[1].alive = true; run(m, 0.2); assert.equal(m.goal.state, 'waits'); assert.equal(m.goal.by, null); });
test('defenders can do nothing with the hostage', () => { const m = start('hostage', { side: 'defend' }), p = m.player, h = hostageOf(m); still(m); m.skipPrep(); Object.assign(p, { x: h.x, z: h.z + 0.9, y: h.y, yaw: 0 }); assert.ok(!['free', 'lead', 'stay'].includes(m.offer(p)?.kind)); });
test('whoever kills the hostage loses the round', () => {
  for (const [side, winner] of [['attack', 'defend'], ['defend', 'attack']]) { const m = start('hostage', { side }), h = hostageOf(m); still(m); m.skipPrep(); m.events.length = 0; for (let k = 0; k < 6 && h.alive; k++) m.hurt(h, 60, m.player, { how: 'Test' }); assert.equal(h.alive, false); assert.equal(m.over?.team, winner); assert.equal(m.player.kills, 0); assert.equal(m.tally.you?.kills ?? 0, 0); assert.equal(m.score[0], 0); }
});
test('bullets do reach the hostage, and no gadget goes looking for them', () => {
  const m = start('hostage'), { p, h } = beside(m), e = p.sight, c = h.chest, l = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z), before = h.hp; m.bullet(p, e, { x: (c.x - e.x) / l, y: (c.y - e.y) / l, z: (c.z - e.z) / l }, p.stats); assert.ok(h.hp < before);
  m.pings = []; m.placed.push({ kind: 'camera', x: h.x, y: h.y, z: h.z + 0.3, yaw: 0, team: 'attack', by: p, id: 1 }, { kind: 'camera', x: h.x, y: h.y, z: h.z + 0.3, yaw: 0, team: 'defend', by: m.team('defend')[0], id: 2 }); run(m, 0.5); assert.ok(!m.pings.some((q) => q.f === h));
});

/** Everybody but one attackers' team and one sleeping defender is gone. */
function empty(mode, map, seed) {
  const m = start(mode, { map, seed, player: false }), [d, ...rest] = m.team('defend'); rest.forEach(out); const spot = m.brief.roam.at(-1); Object.assign(d, { x: spot.x, z: spot.z, y: spot.y }); d.brain.step = () => ({ ...IDLE, yaw: 0 }); for (const f of m.team('attack')) f.brain.sense = f.brain.listen = f.brain.beams = () => {}; return m;
}
for (const { id, name } of MAPS) test(`${name}: bots find the hostage and bring them out`, () => { for (const seed of [91, 182]) { const m = empty('hostage', id, seed); run(m, 215); assert.equal(m.over?.why, 'The hostage is safe', `seed ${seed}`); const h = hostageOf(m); assert.ok(h.alive && !roomAt(h.x, h.z, h.y)); } });
for (const { id, name } of MAPS) test(`${name}: bots go to the room and hold it`, () => { const m = empty('secure', id, 91); run(m, 215); assert.equal(m.over?.why, 'They held the room'); });

test('holding the room: a defender inside stops the clock, an empty room lets it run back', () => {
  const m = start('secure'); still(m); m.skipPrep(); const s = m.sites[m.goal.site], a = m.player, [d, ...rest] = m.team('defend'), away = m.map.spawns[0], put = (f, p) => Object.assign(f, { x: p.x, z: p.z, y: p.y ?? 0, vx: 0, vz: 0 }), [one, two] = m.brief.sites[m.goal.site].anchors; for (const f of rest) put(f, m.brief.roam[0]); put(d, away); assert.notEqual(siteAt(m.brief.roam[0].x, m.brief.roam[0].z, m.brief.roam[0].y), s);
  put(a, one); run(m, 3); const got = m.goal.hold; assert.ok(Math.abs(got - 3 / GOAL.hold) < 0.03); put(d, two); run(m, 2); assert.ok(m.goal.contested); assert.ok(Math.abs(m.goal.hold - got) < 0.01); put(d, away); put(a, m.map.spawns[1]); run(m, 1); assert.ok(m.goal.hold < got);
  put(a, one); run(m, GOAL.hold + 0.5); assert.equal(m.over?.why, 'They held the room');
});
test('the clock alone does not end it while somebody is in the room', () => { const m = start('secure'); still(m); m.skipPrep(); const s = m.brief.sites[m.goal.site].anchors; Object.assign(m.player, { x: s[0].x, z: s[0].z, y: s[0].y }); for (const f of m.team('defend').slice(1)) out(f); const d = m.team('defend')[0]; Object.assign(d, { x: m.map.spawns[1].x, z: m.map.spawns[1].z, y: 0 }); m.clock = 0.1; run(m, 2); assert.equal(m.over, null); Object.assign(m.player, { x: m.map.spawns[1].x, z: m.map.spawns[1].z, y: 0 }); run(m, 0.2); assert.equal(m.over?.why, 'Out of time'); });

for (const mode of ['hostage', 'secure']) test(`${mode}: somebody on another computer sees the same`, () => {
  const people = [{ id: 'h', name: 'Host', mine: true }, { id: 'a', name: 'Ann', mine: false }], host = new Match({ map: 'house', mode, side: 'attack', size: [5, 5], people, me: 'h', seed: dice(9) }); let now = 0; const post = [], ann = new Mirror({ map: 'house', mode, size: [5, 5], people, me: 'a', mine: false, side: 'attack', round: 0, score: [0, 0], send: () => {}, now: () => now });
  host.prepare(); ann.prepare({ side: host.side, round: 1, score: host.score, goal: JSON.parse(JSON.stringify(host.goal)) }); assert.ok(goalText(ann, 30, 2).length > 40); host.begin('hinges'); const relay = new Relay(host, ['a'], (to, message) => post.push(typeof message === 'string' ? message : JSON.stringify(message))); let worst = 0, late = 0;
  for (let t = 0; t < 120 && host.phase !== 'done' && host.phase !== 'over'; t += 1 / 60) { now += 1 / 60; host.step(1 / 60, { ...IDLE, yaw: host.player.yaw }); relay.after(1 / 60); host.events.length = 0; for (const s of post.splice(0)) { const q = JSON.parse(s); if (q.k === 'begin') ann.begin(q); else ann.hear(q); } ann.step(1 / 60, { ...IDLE }); ann.events.length = 0; late = ann.goal.state === host.goal.state && ann.goal.found === host.goal.found ? 0 : late + 1; assert.ok(late < 5, 'news travels in a few steps'); assert.ok(Math.abs(ann.goal.hold - host.goal.hold) < 0.05); goalBar(ann); assert.ok(goalMarks(ann).length); const a = hostageOf(host), b = hostageOf(ann); if (a) { assert.equal(a.alive, b.alive); worst = Math.max(worst, Math.hypot(a.x - b.x, a.z - b.z)); } }
  assert.ok(worst < 1.2); assert.deepEqual(ann.over?.team, host.over?.team);
});
test('every mode has a name and a line about it', () => { for (const s of Object.values(MODES)) assert.ok(s.name && s.about.length > 20); });
