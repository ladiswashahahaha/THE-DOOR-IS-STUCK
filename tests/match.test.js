import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/world.js';
import { Match, IDLE } from '../js/match.js';
import { ABILITIES, GUNS, OPS, PARTS, POINTS, RULES, opsOf } from '../js/ops.js';
import { abilitiesOf, clean, spent, tune } from '../js/loadout.js';
import { SITES, SPAWNS, roomAt } from '../js/map.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
const begin = (side = 'attack', op) => { const m = new Match({ side, seed: dice(7) }); m.prepare(); m.begin(op ?? opsOf(side)[0].id); return m; };
const still = (m) => { for (const f of m.fighters) if (f.brain) f.brain.step = () => ({ ...IDLE, yaw: f.yaw }); };
const run = (m, seconds, input = {}) => { const seen = []; for (let t = 0; t < seconds; t += 1 / 60) { m.step(1 / 60, { ...IDLE, yaw: m.player.yaw, ...input }); seen.push(...m.events.splice(0)); } return seen; };
const place = (f, x, z, yaw = 0) => Object.assign(f, { x, z, yaw });

test('five against five, one of them the player', () => {
  const m = begin(); assert.equal(m.team('attack').length, 5); assert.equal(m.team('defend').length, 5); assert.equal(m.fighters.filter((f) => !f.bot).length, 1); assert.equal(m.player.team, 'attack');
});
test('from every start there is a way to every thermostat', () => {
  const w = new World(); for (const s of SPAWNS) for (const t of SITES) assert.ok(w.path(s.x, s.z, t.anchors[0][0], t.anchors[0][1])?.length, `${s.name} to ${t.name}`);
});
test('attackers spend the setup on a drone, not on their feet', () => {
  const m = begin(); still(m); const d = m.drones.find((o) => o.f === m.player), x = m.player.x, z = m.player.z; run(m, 3, { z: -1, run: true, yaw: d.yaw }); assert.ok(roomAt(d.x, d.z), 'the drone went in under a shut door'); assert.equal(m.player.x, x); assert.equal(m.player.z, z); assert.equal(m.phase, 'prep'); assert.equal(roomAt(m.player.x, m.player.z), null);
});
test('a stuck door opens after enough kicks', () => {
  const m = begin(); still(m); m.skipPrep(); const door = m.world.doors.find((d) => d.kicks === 2); for (let i = 0; i < 2; i++) { assert.equal(door.open, false); m.kick(door, m.player, { x: 1, y: 0, z: 0 }); } assert.equal(door.open, true);
});
test('a charge makes a hole you can walk through', () => {
  const m = begin('attack', 'hinges'); still(m); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); place(m.player, 12, 5.3, Math.PI);
  const seen = run(m, 2.5, { gadget: true, yaw: Math.PI }); assert.ok(seen.some((e) => e.type === 'planted')); place(m.player, 9, 1.5, Math.PI); assert.ok(run(m, 4).some((e) => e.type === 'boom'));
  let through = 0; for (let y = 0.3; y < 1.8; y += 0.2) if (!m.world.ray(12, y, 5.3, 0, 0, 1, 1.4)) through++; assert.ok(through >= 6, `${through} of 8 heights clear`);
});
test('steel stops bullets, plain walls do not', () => {
  for (const steel of [false, true]) {
    const m = begin(); still(m); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); place(m.player, 9.5, 4.8, Math.PI); const w = m.world.ray(9.5, 1.4, 4.8, 0, 0, 1, 3).wall;
    if (steel) assert.ok(m.world.reinforce(w, 9.5 - w.x0)); const enemy = m.team('defend')[0]; place(enemy, 9.5, 7.2); run(m, 2.5, { fire: true, aim: true, yaw: Math.PI }); assert.equal(enemy.hp < 100, !steel, steel ? 'through steel' : 'through plaster');
  }
});
test('turning the thermostat down wins it for the attackers', () => {
  const m = begin(); still(m); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); const s = m.site, inward = s.anchors[0]; void inward;
  let done = false; for (let k = 0; k < 8 && !done; k++) { const a = (k * Math.PI) / 4, x = s.x + Math.sin(a) * 0.75, z = s.z + Math.cos(a) * 0.75; if (!roomAt(x, z)) continue; place(m.player, x, z, a); done = run(m, RULES.dial + 1, { use: true, yaw: a }).some((e) => e.type === 'finish'); }
  assert.ok(done); assert.equal(m.over.team, 'attack'); assert.equal(m.over.mine, true); assert.deepEqual(m.score, [1, 0]);
});
test('time running out wins it for the defenders, and the sides swap', () => {
  const m = begin(); still(m); m.skipPrep(); for (const f of m.team('defend')) place(f, -8, 20); m.clock = 0.2; run(m, 1); assert.equal(m.over.team, 'defend'); run(m, RULES.end + 0.5); assert.equal(m.phase, 'done'); m.prepare(); assert.equal(m.side, 'defend');
});
test('every operator belongs to a side and can start a round', () => { for (const [id, o] of Object.entries(OPS)) assert.equal(begin(o.side, id).player.op, id); });
test('bots finish whole rounds by themselves', () => {
  for (let seed = 1; seed <= 4; seed++) { const m = new Match({ player: false, seed: dice(seed) }); m.prepare(); m.begin(); let n = 0; while (m.phase !== 'done' && m.phase !== 'over' && n++ < 30 * 200) { m.step(1 / 30); m.events.length = 0; for (const f of m.fighters) assert.ok(Number.isFinite(f.x + f.z + f.yaw + f.pitch)); } assert.ok(m.over, `seed ${seed}`); }
});
test('a drone marks a defender it can see, and dies to one bullet', () => {
  const m = begin(); still(m); const d = m.drones.find((o) => o.f === m.player), foe = m.team('defend')[0]; for (const f of m.team('defend')) place(f, -8, 20); Object.assign(d, { x: 9.5, z: 4.9, y: 0, yaw: 0 }); place(foe, 9.5, 3.2, Math.PI);
  const seen = run(m, 0.5, { fire: true, yaw: 0, pitch: 0.4 }); assert.ok(seen.some((e) => e.type === 'mark' && e.f === foe)); assert.ok(m.pings.some((p) => p.f === foe && p.team === 'attack'));
  d.hit(foe); assert.equal(d.alive, false); assert.ok(run(m, 4).some((e) => e.type === 'droneUp'));
});
test('the setup lasts its whole time and nothing cuts it short', () => {
  const m = begin(); still(m); run(m, RULES.prep - 1, { use: true, fire: true, ready: true, vault: true }); assert.equal(m.phase, 'prep'); run(m, 1.5); assert.equal(m.phase, 'action');
});
test('lying down is low and slow, fits through a kicked hole, and you only get up where there is room', () => {
  const m = begin(); still(m); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); const p = m.player; place(p, 9.5, 4.2, Math.PI); run(m, 1, { prone: true, yaw: Math.PI });
  assert.equal(p.flat, 1); assert.ok(p.eye.y < 0.45); const w = m.world.ray(9.5, 0.4, 4.2, 0, 0, 1, 3).wall; m.world.smash(w, 9.5 - w.from, 0.3, 0.36);
  run(m, 0.8, { z: -1, prone: true, yaw: Math.PI }); const slow = p.z - 4.2; assert.ok(slow > 0.2 && slow < 0.9, `${slow}`); run(m, 1.2, { z: -1, prone: true, yaw: Math.PI }); run(m, 1, { yaw: Math.PI }); 
  if (Math.abs(p.z - w.at) < 0.25) assert.ok(p.flat > 0.5, 'still in the hole, so still flat'); run(m, 4, { z: -1, prone: true, yaw: Math.PI }); assert.ok(p.z > w.at + 0.3, 'through'); run(m, 1.5, { yaw: Math.PI }); assert.equal(p.flat, 0);
});
test('boards block a doorway, stop nobody forever, and can be shot to look through', () => {
  const m = begin('defend', 'plasters'); still(m); const o = m.world.openings.find((q) => q.type !== 'window' && !q.ext && m.world.canBoard(q)), x = o.axis === 'x', from = x ? { x: o.x, y: 1.4, z: o.at - 1 } : { x: o.at - 1, y: 1.4, z: o.z }, to = x ? { ...from, z: o.at + 1 } : { ...from, x: o.at + 1 };
  for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); place(m.player, from.x, from.z, x ? Math.PI : -Math.PI / 2); assert.equal(m.offer(m.player).kind, 'board'); run(m, 2, { use: true, yaw: m.player.yaw }); assert.ok(m.world.boarded(o)); assert.equal(m.world.clear(from, to), false); assert.ok(m.world.path(from.x, from.z, to.x, to.z), 'bots still know a way');
  const w = o.boards; m.world.smash(w, (x ? from.x : from.z) - w.from, 1.4, 0.07); assert.equal(m.world.clear(from, to), true); const dir = x ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 }; for (let k = 0; k < 3; k++) m.batter(w, m.player, dir, { ...to, y: 1 }); assert.equal(m.world.boarded(o), false);
});
test('walking slowly is quiet', () => {
  const loud = (i) => { const m = begin(); still(m); m.skipPrep(); for (const f of m.fighters) if (f !== m.player) place(f, -8, 20); place(m.player, 3, -3, -Math.PI / 2); m.noises.length = 0; let most = 0; for (let k = 0; k < 40; k++) { m.step(1 / 30, { ...IDLE, z: -1, yaw: -Math.PI / 2, ...i }); for (const n of m.noises) if (n.by === m.player) most = Math.max(most, n.r); } return most; };
  assert.ok(loud({ quiet: true }) < loud({}) && loud({}) < loud({ run: true }));
});

test('ready-made loadouts are fair and pass their own check', () => {
  for (const [id, o] of Object.entries(OPS)) { assert.equal(spent(o.stats), POINTS.all, id); const k = clean(id, o.side); for (const p of ['gun', 'sight', 'muzzle', 'grip', 'arm', 'ability']) assert.equal(k[p], o[p], `${id} ${p}`); assert.deepEqual(k.stats, o.stats); }
  for (const side of ['attack', 'defend']) assert.deepEqual(new Set(abilitiesOf(side)).size, 6);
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
  const m = alone('defend', custom({ ability: 'wedge' })), door = m.world.doors.find((d) => d.opening.axis === 'x' && !d.opening.ext), kicks = door.kicks; place(m.player, door.opening.x, door.opening.at - 1, Math.PI);
  run(m, 0.05, { gadget: true }); run(m, 1.4); assert.equal(door.kicks, kicks + 3); assert.equal(m.player.gadgets, 2); run(m, 0.05, { gadget: true }); assert.equal(m.player.busy, null);
  const n = alone('attack', custom({ ability: 'ram' })), d2 = n.world.doors.find((d) => d.opening.axis === 'x' && !d.opening.ext); place(n.player, d2.opening.x, d2.opening.at - 1, Math.PI); run(n, 0.05, { gadget: true }); run(n, 0.8); assert.ok(d2.open);
  const b = alone('attack', custom({ ability: 'ram' })), o = b.world.openings.find((q) => q.type !== 'window' && !q.ext && q.axis === 'x' && b.world.canBoard(q)); b.world.board(o, 1); assert.ok(b.world.boarded(o)); place(b.player, o.x, o.at - 1, Math.PI); run(b, 0.05, { gadget: true }); run(b, 0.8); assert.equal(b.world.boarded(o), false);
});
test('nobody sees through smoke until it clears', () => {
  const m = alone('attack', custom({ ability: 'smoke' })), a = { x: 14.8, y: 1.6, z: 7.2 }, b = { x: 23, y: 1.6, z: 7.2 }; assert.ok(m.sees(a, b)); m.cloud({ x: 19, z: 7.2, y: 0, r: 3.2, life: 14, by: m.player }); run(m, 2); assert.ok(!m.sees(a, b)); assert.ok(m.world.clear(a, b)); run(m, 13); assert.ok(m.sees(a, b));
});
test('a tripwire blinds the attacker who walks into it, not the defender', () => {
  const m = alone('defend', custom({ ability: 'tripwire' })); place(m.player, 21, 7.2, Math.PI / 2); run(m, 0.05, { gadget: true }); assert.equal(m.placed.length, 1); const p = m.placed[0]; place(m.player, p.x, p.z, -Math.PI / 2); run(m, 0.2); assert.equal(m.placed.length, 1);
  const foe = m.team('attack')[0]; place(foe, p.x, p.z, 0); assert.ok(run(m, 0.1).some((e) => e.type === 'flash')); assert.ok(foe.stun > 1); assert.equal(m.player.stun, 0);
});
test('a flashbang and a frag do what they say', () => {
  for (const kind of ['flash', 'frag']) { const m = alone('attack', custom({ ability: kind })), foe = m.team('defend')[0]; place(m.player, 23.4, 7.2, Math.PI / 2); m.thrown.push({ kind, x: 16, y: 0.4, z: 7.2, vx: 0, vy: 0, vz: 0, t: 0.1, by: m.player, team: 'attack' }); place(foe, 15, 7.2, -Math.PI / 2); run(m, 0.3); if (kind === 'flash') assert.ok(foe.stun > 1); else assert.ok(foe.hp < foe.max - 60); assert.equal(m.player.hp, m.player.max); }
});
test('the player brings their own loadout and a bot steps aside for it', () => { const m = begin('defend', custom({ ability: 'camera' })); assert.equal(m.team('defend').length, 5); assert.equal(m.team('defend').filter((f) => f.gadget === 'camera').length, 1); });
