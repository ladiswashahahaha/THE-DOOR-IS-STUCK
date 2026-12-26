// Solo missions: that every one can be started, won and lost, that the training can be followed, and what gets kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDLE, Match } from '../js/match.js';
import { EXTRAS, MISSIONS, isOpen, keep, nextOf, play, tidyStars } from '../js/missions.js';
import { winsOf } from '../js/modes.js';
import { roomAt } from '../js/map.js';
import { Career, XP } from '../js/career.js';

const dice = (n) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const start = (id, seed = 7) => { const m = play(id, { seed: dice(seed) }); if (!m.range) m.prepare(); m.begin('hinges', 0); return m; };
const still = (m) => { for (const f of m.fighters) if (f.brain) f.brain.step = () => ({ ...IDLE, yaw: f.yaw }); };
const run = (m, s, press = {}) => { const all = []; for (let t = 0; t < s && !['done', 'over'].includes(m.phase); t += 1 / 60) { m.step(1 / 60, { ...IDLE, yaw: m.player.yaw, pitch: m.player.pitch, ...(typeof press === 'function' ? press() : press) }); all.push(...m.events.splice(0)); } return all; };
const ready = (id, seed) => { const m = start(id, seed); still(m); run(m, 31); assert.equal(m.phase, 'action'); return m; };
/** In the middle of the next step, where such things happen. */
const soon = (m, what) => { const was = m.gadgets; m.gadgets = function (dt) { delete m.gadgets; what(); was.call(m, dt); }; };
const out = (m, ...list) => soon(m, () => { for (const f of list) if (f.alive) m.hurt(f, 500, m.player, { head: true, how: 'test' }); });
/** Next to something on the floor, looking down at it. */
const beside = (m, a) => { for (let k = 0; k < 32; k++) { const t = (k / 32) * 6.283, x = a.x + Math.sin(t), z = a.z + Math.cos(t); if (m.world.fits(x, z, a.y, 1.7, 0.25) && Math.abs(m.world.floorAt(x, z, a.y) - a.y) < 0.05) { Object.assign(m.player, { x, z, y: a.y, yaw: t, vx: 0, vz: 0 }); return; } } assert.fail('no room beside it'); };

test('every mission is whole, and starts with the people it promises', () => {
  assert.equal(new Set(MISSIONS.map((d) => d.id)).size, MISSIONS.length);
  for (const d of MISSIONS) { assert.ok(d.brief && d.name && d.extras.length <= 2); for (const [id, n] of d.extras) assert.ok(EXTRAS[id].say(n), id); const m = start(d.id); assert.equal(winsOf(m), 1); assert.ok(m.player); assert.equal(m.sky.id, d.sky); if (d.size) { assert.equal(m.team(d.side).length, d.size[0]); assert.equal(m.team(m.other(d.side)).length, d.size[1]); } assert.equal(typeof m.todo, 'string'); assert.equal(m.extras().length, d.extras.length); }
});
test('ordinary matches know nothing about any of this', () => { const m = new Match({ map: 'house', seed: dice(3) }); assert.equal(m.follow, undefined); assert.equal(m.phaseText, undefined); assert.equal(winsOf(m), 3); assert.equal(m.limit, 180); });
test('alarms always lie on a floor that can be reached, each in a room of its own', () => {
  for (const d of MISSIONS.filter((q) => q.kind === 'take')) for (let s = 1; s < 9; s++) { const m = start(d.id, s * 311); assert.equal(m.alarms.length, d.count, d.id); assert.equal(new Set(m.alarms.map((a) => a.room)).size, d.count); for (const a of m.alarms) { assert.equal(roomAt(a.x, a.z, a.y)?.id, a.room); assert.ok(Math.abs(m.world.floorAt(a.x, a.z, a.y) - a.y) < 0.05); beside(m, a); } }
  for (const d of MISSIONS.filter((q) => q.kind === 'take')) for (const id of d.rooms) assert.ok(start(d.id).map.rooms.some((r) => r.id === id), id);
});
test('taking batteries out: hold the button at each, and then get out when that is asked', () => {
  const m = ready('overdue'); for (const f of m.team('defend')) Object.assign(f, { alive: false, dead: true, hp: 0 }); run(m, 0.2); assert.equal(m.phase, 'action', 'an empty building is not the end of it');
  for (const a of [...m.alarms]) { beside(m, a); assert.equal(m.offer(m.player)?.item, a); run(m, 0.1); const e = run(m, 6, { use: true }); assert.ok(a.off && e.some((q) => q.type === 'battery')); }
  assert.equal(m.phase, 'action'); assert.match(m.todo, /outside/); const s = m.map.spawns[1]; Object.assign(m.player, { x: s.x, z: s.z, y: 0 }); run(m, 0.1); assert.ok(m.over.mine); assert.deepEqual(m.result, [true, true, true]); run(m, 7); assert.equal(m.phase, 'over');
});
test('a shot without a silencer and somebody taken out cost their stars', () => { const m = ready('overdue'); m.player.gun = 0; m.player.guns[0].s.quiet = false; run(m, 0.1, { fire: true }); out(m, m.team('defend')[0]); run(m, 0.1); assert.deepEqual(m.extras().map((x) => x.state), ['lost', 'lost']); });
test('nobody can leave an alarm where that is not the job', () => { const m = ready('housecall'), s = m.sites[0]; Object.assign(m.player, m.brief.sites[0].anchors[0]); assert.notEqual(m.offer(m.player)?.kind, 'plant'); void s; });
test('clearing a building ends with the last of them', () => { const m = ready('housecall'); for (const f of m.team('defend')) { assert.equal(m.phase, 'action'); out(m, f); run(m, 0.05); } assert.ok(m.over.mine); assert.equal(m.stats.heads, 4); assert.deepEqual(m.result, [true, true, true]); });
test('being taken out ends it, with teammates left or not', () => { const m = ready('batteries'); soon(m, () => m.hurt(m.player, 500, m.team('defend')[0], { head: true, how: 'x' })); run(m, 0.1); assert.equal(m.over.why, 'You were taken out'); assert.deepEqual(m.result, [false, false, false]); });
test('on the floor with a teammate alive is not the end yet', () => { const m = ready('batteries'); soon(m, () => m.hurt(m.player, 500, m.team('defend')[0], { how: 'x' })); run(m, 1); assert.equal(m.phase, 'action'); assert.equal(m.stats.downs, 1); for (const f of m.team('attack')) if (f !== m.player) Object.assign(f, { alive: false, dead: true }); run(m, 0.1); assert.ok(m.over && !m.over.mine); });
test('groups come one after the other, and only the last one ends it', () => {
  const m = ready('nightshift'), n = m.mission.waves; for (let w = 1; w <= n; w++) {
    assert.equal(m.wave, w); const mate = m.team('defend').find((f) => f.bot); Object.assign(mate, { alive: false, dead: true, hp: 0 }); out(m, ...m.team('attack')); run(m, 0.1);
    if (w < n) { assert.equal(m.phase, 'action'); assert.ok(mate.alive, 'relieved'); assert.match(m.todo, /is here in/); const e = run(m, 13); still(m); assert.ok(e.some((q) => q.type === 'wave')); assert.equal(m.team('attack', true).length, 3); for (const f of m.team('attack')) assert.ok(!roomAt(f.x, f.z, f.y)); }
  }
  assert.ok(m.over.mine);
});
test('their battery taken out: they have to try again, on the old clock', () => { const m = ready('nightshift'); run(m, 5); const f = m.team('attack')[0], a = m.brief.sites[0].anchors[0], was = m.clock; Object.assign(f, a); m.plant(f, m.sites[0]); run(m, 1); assert.ok(m.clock < 46); m.finish('defend', 'The battery is out'); assert.equal(m.device, null); assert.equal(m.phase, 'action'); assert.ok(Math.abs(m.clock - was) < 0.1); });
test('the hostage still has to come out when nobody is left to hold them', () => { const m = ready('checkout'); out(m, ...m.team('defend')); run(m, 0.5); assert.equal(m.phase, 'action'); const h = m.fighters.find((f) => f.team === 'civil'), s = m.map.spawns[0]; Object.assign(m.goal, { state: 'follows', by: m.player.id }); m.trail = []; Object.assign(m.player, { x: s.x, z: s.z, y: 0 }); Object.assign(h, { x: s.x + 0.8, z: s.z, y: 0 }); run(m, 0.1); assert.ok(m.over?.mine); });
test('your team comes along when the job is yours', () => { const m = start('batteries'); run(m, 31); const a = m.brief.entries.find((e) => e.type !== 'pit').stage; Object.assign(m.player, { x: a.x, z: a.z, y: a.y, hp: 1e6, max: 1e6 }); for (const f of m.team('defend')) f.brain.step = () => ({ ...IDLE, yaw: f.yaw }); run(m, 25); for (const f of m.team('attack', true)) assert.ok(Math.hypot(f.x - m.player.x, f.z - m.player.z) < 7, `${f.name} is ${Math.hypot(f.x - m.player.x, f.z - m.player.z)} away`); });
test('range day can be followed from the first line to the last', () => {
  const m = start('basics'), p = m.player, at = (x, z, yaw = p.yaw, y = 0) => { Object.assign(p, { x, z, y, yaw, vx: 0, vz: 0 }); m.world.settle(p, y, p.tall); }, line = (n) => assert.equal(m.line, n, `stuck at: ${m.todo}`), look = (t, v) => () => { const e = p.sight, x = t.x - e.x, z = t.z - e.z; return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(v - e.y, Math.hypot(x, z)), aim: true }; };
  assert.ok(roomAt(p.x, p.z, p.y).id === 'lobby'); run(m, 0.2); line(0); at(3.4, 5); run(m, 0.1); line(1); const t = m.targets[2]; run(m, 1, look(t, 1.1)); line(2);
  for (let k = 0; k < 3; k++) { run(m, 0.05, () => ({ ...look(t, 1.1)(), fire: true })); run(m, 0.3, look(t, 1.1)); } line(3); run(m, 0.1, { reload: true }); run(m, 5); line(4); run(m, 1, look(t, 1.62)); for (let k = 0; k < 6 && m.line === 4; k++) { run(m, 0.05, () => ({ ...look(t, 1.62)(), fire: true })); run(m, 0.6, look(t, 1.62)); } line(5);
  run(m, 0.6, { crouch: true }); line(6); run(m, 2, { prone: true }); line(7); run(m, 2); run(m, 1, { lean: 1 }); line(8);
  at(7.1, 16, -Math.PI / 2); for (let k = 0; k < 4; k++) { run(m, 0.1, { melee: true }); run(m, 1.6); } line(9); at(27, 16); run(m, 0.1); line(10); run(m, 0.1, { gadget: true }); run(m, 5); line(11);
  at(36, 13.5, -Math.PI / 2); for (let k = 0; k < 6 && m.line === 11; k++) { p.yaw = [-Math.PI / 2, Math.PI, 0][k % 3]; at(36, 12 + k * 0.7, p.yaw); run(m, 0.1, { melee: true }); run(m, 1.6); } line(12);
  at(32.6, 23.3, Math.PI); run(m, 0.1, { vault: true }); run(m, 3); line(13); at(25.9, 24.7, 0); assert.equal(m.offer(p)?.kind, 'rope', 'a rope goes on where the mark is'); run(m, 3, { use: true }); line(14);
  for (let k = 0; k < 600 && m.line === 14; k++) { const o = p.rope && m.climbIn(p); run(m, 1 / 60, o ? { vault: k % 2 === 0 } : { z: -1, x: p.rope ? Math.sign(25 - p.x) * (Math.abs(p.x - 25) > 0.2) : 0, yaw: 0 }); } line(15); run(m, 0.1, { light: true }); assert.ok(m.over?.mine); assert.deepEqual(m.result, [true, true]); run(m, 7); assert.equal(m.phase, 'over');
});
test('what is kept: only finished missions, never fewer stars than before, and two open at a time', () => {
  const done = {}; assert.equal(nextOf(done).id, 'basics'); assert.equal(keep(done, 'batteries', [false, false, false]), 0); assert.deepEqual(done, {}); assert.ok(isOpen(done, 'defend') && isOpen(done, 'batteries') && isOpen(done, 'nightshift') && !isOpen(done, 'overdue'));
  assert.equal(keep(done, 'batteries', [true, false, true]), 2); assert.equal(keep(done, 'batteries', [true, true, false]), 1); assert.deepEqual(done.batteries, [true, true, true]); assert.equal(keep(done, 'batteries', [true, true, true]), 0); assert.ok(isOpen(done, 'overdue') && !isOpen(done, 'checkout'));
  assert.deepEqual(tidyStars({ batteries: [true, 'x'], nope: [true], overdue: [false, true], basics: 3 }), { batteries: [true, false, false] }); assert.deepEqual(tidyStars(null), {}); for (const d of MISSIONS) done[d.id] = [true]; assert.equal(nextOf(done), null);
});
test('stars give experience, and touch no other number', () => { let kept = null; const c = new Career({ read: () => kept, write: (t) => { kept = t; } }); c.grant(3); assert.equal(c.record.xp, 3 * XP.missions[0]); assert.equal(c.game.after - c.game.before, 3 * XP.missions[0]); assert.equal(c.record.matches, 0); c.grant(0); assert.equal(c.game.after, c.game.before); });
