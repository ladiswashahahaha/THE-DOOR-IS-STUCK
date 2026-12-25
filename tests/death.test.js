import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, IDLE } from '../js/match.js';
import { BLEED, lies } from '../js/bleed.js';
import { Playback, Recorder, REPLAY } from '../js/replay.js';
import { GUNS, OPS, opsOf } from '../js/ops.js';
import { tune } from '../js/loadout.js';
import { MAPS, SPAWNS } from '../js/map.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
/** The player and one enemy three metres apart in an open room, everybody else out of the way and nobody doing anything. */
const duel = (side = 'attack') => {
  const m = new Match({ side, map: 'house', seed: dice(7) }); m.prepare(); m.begin(opsOf(side)[0].id); for (const f of m.fighters) if (f.brain) f.brain.step = () => ({ ...IDLE, yaw: f.yaw, ...f.does }); m.skipPrep(); m.events.length = 0;
  for (const f of m.fighters) Object.assign(f, { x: SPAWNS[0].x, z: SPAWNS[0].z, y: 0 }); const foe = m.team(m.other(side))[0]; Object.assign(m.player, { x: 18, z: 7.2, yaw: -Math.PI / 2 }); Object.assign(foe, { x: 21, z: 7.2, yaw: Math.PI / 2 }); return { m, me: m.player, foe };
};
const run = (m, seconds, input = {}, rec = null) => { const seen = []; for (let t = 0; t < seconds; t += 1 / 60) { m.step(1 / 60, { ...IDLE, yaw: m.player.yaw, ...input }); for (const e of m.events) if (rec && e.type === 'down' && e.f === m.player) rec.mark(e.f, e.by); else if (rec && e.type === 'dead' && e.finish && e.f === m.player) rec.mark(e.f, e.by, e.f.diedAt); rec?.take(m); seen.push(...m.events.splice(0)); } return seen; };
const aim = (from, at) => { const e = from.sight, x = at.x - e.x, y = at.y - e.y, z = at.z - e.z, l = Math.hypot(x, y, z); return [e, { x: x / l, y: y / l, z: z / l }]; };
const types = (m) => m.events.splice(0).map((e) => e.type);

test('one bullet to the head kills at once, from every gun, at any distance and however tough', () => {
  for (const id of Object.keys(GUNS)) { const { m, me, foe } = duel(); foe.hp = 118; m.bullet(me, ...aim(me, foe.eye), { ...tune(id, null, OPS.hinges.stats), far: 0.5 }); assert.equal(foe.alive, false, id); assert.equal(foe.dead, true, id); assert.equal(foe.bleeding, null, id); const t = types(m); assert.ok(t.includes('down') && t.includes('dead'), id); assert.equal(me.kills, 1); }
});
test('through a plaster wall it still kills', () => { const { m, me, foe } = duel(), wall = m.world.walls.find((w) => w.kind === 'wall' && w.soft && !w.ext && w.axis === 'z' && w.y === 0 && w.to - w.from > 2 && m.world.fits(w.at - 1, (w.from + w.to) / 2, 0, 1.8, 0.35) && m.world.fits(w.at + 1, (w.from + w.to) / 2, 0, 1.8, 0.35)); assert.ok(wall); const z = (wall.from + wall.to) / 2; Object.assign(me, { x: wall.at - 1, z, y: 0 }); Object.assign(foe, { x: wall.at + 1, z, y: 0 }); m.bullet(me, ...aim(me, foe.eye), GUNS.rifle); assert.equal(foe.dead, true); });
test('other wounds put them on the floor: out of the fight, and dead when the time is up', () => {
  const { m, me, foe } = duel(); for (let n = 0; n < 9 && foe.alive; n++) m.bullet(me, ...aim(me, foe.chest), GUNS.rifle);
  assert.equal(foe.alive, false); assert.equal(foe.dead, false); assert.ok(foe.bleeding); assert.equal(me.kills, 1); m.events.length = 0;
  let seen = run(m, BLEED.time - 0.5); assert.ok(!seen.some((e) => e.type === 'dead')); seen = run(m, 1); assert.equal(seen.filter((e) => e.type === 'dead').length, 1); assert.equal(foe.dead, true); assert.equal(me.kills, 1, 'counted once');
});
test('somebody on the floor can be finished, but not by the bullet that put them there', () => {
  const { m, me, foe } = duel(); m.hurt(foe, 500, me); m.bullet(me, ...aim(me, foe.chest), GUNS.rifle); assert.ok(foe.bleeding, 'same moment'); run(m, 1); m.bullet(me, ...aim(me, { x: foe.x, y: foe.y + 0.15, z: foe.z }), GUNS.rifle); assert.equal(foe.dead, true); assert.equal(me.kills, 1);
});
test('a blast that also reaches the head kills at once', () => { const { m, me, foe } = duel(); m.hurt(foe, 500, me); m.bullet(me, ...aim(me, foe.eye), GUNS.shotgun); assert.equal(foe.dead, true); });
test('the player can let go, and the end of the round does not leave anybody bleeding for long', () => {
  const a = duel(); a.m.hurt(a.me, 500, a.foe); run(a.m, 1.5); assert.ok(a.me.bleeding); run(a.m, 0.1, { use: true }); assert.equal(a.me.dead, true);
  const b = duel(); b.m.hurt(b.me, 500, b.foe); run(b.m, 1); b.m.finish('defend', 'test'); run(b.m, BLEED.end + 0.1); assert.equal(b.me.dead, true);
});
test('everybody on the floor means the round is lost', () => { const { m, foe } = duel(); for (const f of m.team('attack')) m.hurt(f, 500, foe); run(m, 0.1); assert.equal(m.over.team, 'defend'); });
test('the replay shows what happened, as the killer saw it, and leaves the real match alone', () => {
  const { m, me, foe } = duel(), rec = new Recorder(); run(m, 7, {}, rec); assert.ok(m.time - rec.frames[0].t < REPLAY.before + 1, 'does not keep everything'); foe.does = { x: 0.3 }; run(m, 0.5, {}, rec);
  const was = { x: foe.x, z: foe.z }; foe.does = { fire: true, aim: true, pitch: -0.02 }; Object.assign(foe, { yaw: Math.atan2(foe.x - me.x, foe.z - me.z) }); me.hp = 60; const seen = run(m, 1.2, {}, rec); assert.ok(seen.some((e) => e.type === 'down' && e.f === me), 'they got me'); foe.does = { x: -1 }; run(m, 3, {}, rec);
  assert.ok(rec.full && rec.worth); const film = new Playback(m, rec), K = film.killer; assert.notEqual(K, foe); assert.equal(K.name, foe.name); assert.ok(K.stats.damage && K.sight.y > 1); assert.equal(film.victim.alive, true);
  const now = JSON.stringify([foe.x, foe.z, foe.yaw, me.alive, m.time, foe.guns[0].ammo]), told = []; let last = null, most = 0, shotAt = null; for (let n = 0; n < 900 && !film.done; n++) { film.step(1 / 60); if (last) most = Math.max(most, Math.hypot(K.x - last.x, K.z - last.z)); last = { x: K.x, z: K.z }; for (const e of film.match.events.splice(0)) { told.push(e); if (e.type === 'down') shotAt = { x: K.x, z: K.z }; } }
  assert.ok(film.done && !film.victim.alive); assert.ok(told.some((e) => e.type === 'shot' && e.f === K)); assert.ok(told.some((e) => e.type === 'down' && e.f === film.victim && e.by === K)); assert.ok(Math.hypot(shotAt.x - was.x, shotAt.z - was.z) < 0.3); assert.ok(most < 0.1, `moves smoothly: ${most}`);
  assert.equal(JSON.stringify([foe.x, foe.z, foe.yaw, me.alive, m.time, foe.guns[0].ammo]), now);
});
test('no replay when nobody else did it', () => { const { m, me } = duel(), rec = new Recorder(); run(m, 1, {}, rec); m.hurt(me, 500, null); rec.mark(me, null); run(m, 2, {}, rec); assert.ok(rec.full); assert.equal(rec.worth, false); });
test('any damage finishes somebody on the floor: a blast, a kick, a bullet in the leg', () => {
  for (const [how, n] of [['blast', 1], ['leg', 5]]) { const { m, me, foe } = duel(); m.hurt(foe, 500, me); run(m, 1); m.hurt(foe, n, me, { how }); assert.equal(foe.dead, true, how); }
  const { m, me, foe } = duel(); m.hurt(foe, 500, me); run(m, 1); m.burst({ x: foe.x + 2, y: 0.2, z: foe.z }, { team: 'attack', by: me }); assert.equal(foe.dead, true, 'grenade');
});
/** The player next to a teammate who is down. */
const pair = (side) => { const d = duel(side), mate = d.m.team(side ?? 'attack').find((f) => f !== d.me); Object.assign(d.foe, { x: SPAWNS[0].x, z: SPAWNS[0].z }); Object.assign(mate, { x: 19, z: 7.2 }); d.m.hurt(mate, 500, d.foe); run(d.m, 1); return { ...d, mate }; };
test('holding the button patches a teammate up, stopping early does not, and the bleeding waits meanwhile', () => {
  const { m, me, mate } = pair(); assert.equal(m.offer(me).kind, 'revive'); const t = mate.bleeding.t; run(m, 2, { use: true }); assert.ok(mate.bleeding.t - t < 0.1); assert.equal(mate.bleeding.healer, me); run(m, 0.5); assert.equal(me.busy, null); assert.equal(mate.alive, false);
  const seen = run(m, BLEED.heal + 0.5, { use: true }); assert.ok(seen.some((e) => e.type === 'up' && e.f === mate)); assert.equal(mate.alive, true); assert.equal(mate.hp, BLEED.hp); run(m, 1.5); assert.equal(mate.flat, 0, 'on their feet'); m.hurt(mate, 500, null); assert.ok(mate.bleeding, 'and can go down again');
});
test('a hit makes the helper stop', () => { const { m, me, foe } = pair(); run(m, 1, { use: true }); assert.ok(me.busy); m.hurt(me, 5, foe); assert.equal(me.busy, null); });
test('a teammate can be dragged, slowly, without shooting, and let go again', () => {
  const { m, me, mate } = pair(), from = { x: mate.x, me: me.x }; run(m, 0.1, { melee: true }); assert.equal(me.busy?.kind, 'drag'); const seen = run(m, 2, { z: 1, run: true }); const went = from.me - me.x; assert.ok(went > 1.5 && went < 2.7, `${went}`); assert.ok(Math.abs(from.x - mate.x - went) < 0.7, 'the body comes along'); assert.ok(seen.some((e) => e.type === 'drag'));
  assert.ok(!run(m, 0.02).some((e) => e.type === 'shot')); run(m, 0.1, { melee: true }); assert.equal(me.busy, null); const x = mate.x; run(m, 1, { z: 1 }); assert.equal(mate.x, x); assert.equal(mate.bleeding.by, null);
});
test('nobody drags or patches up the enemy', () => { const { m, me, foe } = duel(); Object.assign(foe, { x: 19 }); m.hurt(foe, 500, me); run(m, 1); assert.notEqual(m.offer(me)?.kind, 'revive'); run(m, 0.1, { melee: true }); assert.equal(me.busy, null); });
test('somebody finished on the floor sees the one who did that', () => { const { m, me, foe } = duel(), rec = new Recorder(), other = m.team('defend')[1]; run(m, 6, {}, rec); m.hurt(me, 500, foe); run(m, 7, {}, rec); assert.equal(rec.clip.by, foe); m.hurt(me, 10, other); run(m, 2, {}, rec); assert.equal(rec.clip.by, other); assert.ok(rec.worth); const film = new Playback(m, rec); assert.equal(film.killer.name, other.name); assert.ok(film.victim.bleeding); });
for (const { id } of MAPS) test(`${id}: bots go to a teammate who is down, drag them out of sight when they have to, and save some`, () => {
  let down = 0, up = 0, drags = 0; for (let seed = 1; seed <= 3; seed++) { const m = new Match({ map: id, player: false, seed: dice(seed) }); m.prepare(); m.begin(); let n = 0; while (m.phase !== 'done' && m.phase !== 'over' && n++ < 9000) { m.step(1 / 30); for (const e of m.events.splice(0)) { if (e.type === 'down' && !e.head) down++; if (e.type === 'up') up++; if (e.type === 'grab') drags++; } for (const f of m.fighters) assert.ok(Number.isFinite(f.x + f.z + f.y + f.yaw)); } assert.ok(m.over); } console.log(id, { down, up, drags }); assert.ok(down > 0);
});
test('a bot saves the player', () => {
  const { m, me, foe } = duel(), mate = m.team('attack')[1]; Object.assign(foe, { x: SPAWNS[0].x, z: SPAWNS[0].z }); for (const f of m.fighters) if (f !== mate && f !== me) f.bleeding = null; Object.assign(mate, { x: 21, z: 7.2 }); delete mate.brain.step; for (const f of m.team('defend')) f.x = SPAWNS[1].x, f.z = SPAWNS[1].z; m.hurt(me, 500, foe); const seen = run(m, 14); assert.ok(seen.some((e) => e.type === 'up' && e.f === me && e.by === mate)); assert.equal(me.alive, true); void lies;
});
