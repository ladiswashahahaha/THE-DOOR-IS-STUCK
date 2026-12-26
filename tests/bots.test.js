// How hard the bots are, from the player's side of the gun.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, IDLE } from '../js/match.js';
import { SKILLS } from '../js/ops.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
/** The player and one enemy bot in a round that is under way, everybody else gone. */
const pair = (skill, seed, side = 'attack') => {
  const m = new Match({ map: 'house', skill, side, seed: dice(seed * 7919) }); m.prepare(); m.begin(); Object.assign(m, { phase: 'action', clock: 170, time: 20, drones: [], judge() {}, arriving: () => false });
  const p = m.player, foe = m.team(m.other(side))[seed % 5]; for (const f of m.fighters) if (f !== p && f !== foe) { f.brain.step = () => ({ ...IDLE, yaw: f.yaw }); f.alive = false; f.dead = true; } return { m, p, foe };
};
/** Stands in the open in front of a bot until it is over. Returns how long that took and whether it was the head. */
const duel = (skill, seed) => {
  const { m, p, foe } = pair(skill, seed, seed % 2 ? 'attack' : 'defend'), x = 22.5, z = 7.2, far = [5, 9, 14][seed % 3]; Object.assign(foe, { x, z, y: 0, yaw: Math.PI / 2 }); foe.brain.yaw = foe.yaw; foe.brain.post = { x, z, y: 0 }; Object.assign(p, { x: x - far, z, y: 0 });
  let t = 0; for (; t < 12 && p.alive; t += 1 / 30) { m.step(1 / 30, { ...IDLE, yaw: -Math.PI / 2, x: Math.floor(t) % 2 ? 0.5 : -0.5 }); m.events.length = 0; } return { t, head: !p.alive && p.head };
};
test('every step up is deadlier, the easy ones leave your head alone, and Yeezy does not', () => {
  const N = 135, res = Object.keys(SKILLS).map((skill) => { const l = Array.from({ length: N }, (_, k) => duel(skill, k + 1)); return { skill, time: l.map((o) => o.t).sort((a, b) => a - b)[N >> 1], heads: l.filter((o) => o.head).length / N }; }), say = JSON.stringify(res), [easy, normal, hard, yeezy] = res;
  assert.ok(easy.time > normal.time && normal.time > hard.time && hard.time > yeezy.time, say); assert.ok(easy.time > 2 && normal.time > 1.2 && yeezy.time < 0.6, say); assert.ok(easy.heads < 0.15 && normal.heads < 0.2 && yeezy.heads > 0.85, say);
});
test('only Yeezy knows where you are without seeing or hearing you', () => {
  for (const skill of Object.keys(SKILLS)) {
    const { m, p, foe } = pair(skill, 3), a = m.brief.sites[0].anchors[0], b = m.brief.sites[1].anchors[0]; Object.assign(p, { x: a.x, y: a.y, z: a.z }); Object.assign(foe, { x: b.x, y: b.y, z: b.z }); foe.brain.post = b; assert.ok(!m.world.clear(foe.eye, p.eye));
    for (let t = 0; t < 1; t += 1 / 30) { m.noises.length = 0; m.step(1 / 30, { ...IDLE, yaw: p.yaw }); } const at = foe.brain.last; if (skill === 'yeezy') assert.ok(Math.hypot(at.x - p.x, at.z - p.z) < 0.1); else assert.equal(at, null, skill);
  }
});
test('your own team never gets to cheat', () => { for (const side of ['attack', 'defend']) { const m = new Match({ map: 'house', skill: 'yeezy', side, seed: dice(5) }); m.prepare(); m.begin(); m.arriving = () => false; for (const f of m.fighters) if (f.bot) assert.equal(!!f.brain.prey, f.team !== side); } });
test('with people on both teams, Yeezy bots go for the nearest person against them', () => {
  const m = new Match({ map: 'house', skill: 'yeezy', side: 'attack', seed: dice(5) }); m.prepare(); m.begin(); m.arriving = () => false; const [a, b] = m.team('defend'), [c, bot] = m.team('attack'); a.bot = b.bot = false; Object.assign(a, { x: bot.x + 9, z: bot.z, y: bot.y }); Object.assign(b, { x: bot.x + 3, z: bot.z, y: bot.y });
  assert.equal(bot.brain.prey, b); b.alive = false; assert.equal(bot.brain.prey, a); assert.equal(m.team('defend')[2].brain.prey, c); a.alive = false; assert.equal(bot.brain.prey, null);
});
test('bots finish Yeezy rounds too, with nobody at the controls', () => {
  for (const [seed, map] of ['house', 'hotel', 'gnomes', 'library', 'baths'].entries()) { const m = new Match({ map, skill: 'yeezy', side: seed % 2 ? 'attack' : 'defend', seed: dice(seed + 1) }); m.prepare(); m.begin(); let n = 0; while (!['done', 'over'].includes(m.phase) && n++ < 30 * 300) { m.step(1 / 30, { ...IDLE, yaw: m.player.yaw }); m.events.length = 0; } assert.ok(m.over, map); }
});
