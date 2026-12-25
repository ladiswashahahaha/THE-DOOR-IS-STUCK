// Ranks, statistics and finishes: what counts, what is kept, and that rubbish does no harm.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Career, RANKS, TOP, WORTH, XP, levelOf, rankOf, stepUp, tidy, towards } from '../js/career.js';
import { clean } from '../js/loadout.js';
import { IDLE, Match } from '../js/match.js';
import { GUNS } from '../js/ops.js';
import { SKINS, skinOf } from '../js/skins.js';

const shelf = (text = null) => ({ text, read() { return this.text; }, write(t) { this.text = t; } });
const game = (more = {}) => { const m = new Match({ map: 'house', side: 'defend', skill: 'normal', ...more }); m.prepare(); m.begin(clean('landlord', 'defend')); m.phase = 'action'; m.events.length = 0; return m; };
const foes = (m) => m.fighters.filter((f) => f.team !== m.player.team);

test('levels: each takes longer, they end at the top, and every one has a name', () => {
  assert.equal(levelOf(0).name, 'Recruit I'); assert.equal(levelOf(stepUp(1) - 1).level, 1); assert.equal(levelOf(stepUp(1)).level, 2); assert.equal(levelOf(1e9).level, TOP); assert.equal(levelOf(1e9).need, 0); assert.equal(rankOf(TOP).name, `${RANKS.at(-1)} III`); assert.equal(rankOf('x').name, 'Recruit I'); assert.equal(rankOf(999).rank, RANKS.length - 1);
});
test('every finish can be earned, and everybody has the first one', () => {
  const none = tidy(null), all = tidy({ xp: 1e9, ...Object.fromEntries(Object.values(SKINS).filter((s) => s.need.of).map((s) => [s.need.of, s.need.n])) });
  for (const id of Object.keys(SKINS)) { assert.equal(towards(id, none).done, id === 'factory', id); assert.ok(towards(id, all).done, id); assert.ok(towards(id, none).say); }
});
test('a finish is part of a loadout, and never changes a number', () => {
  const plain = clean('hinges', 'attack'), k = clean({ ...plain, skin: 'gold', armskin: 'door' }, 'attack'); assert.equal(k.skin, 'gold'); assert.equal(k.armskin, 'door'); for (const bad of ['__proto__', 'nope', 5, null, {}]) assert.equal(skinOf(bad), 'factory');
  const a = new Match({ map: 'house' }), b = new Match({ map: 'house' }); for (const [m, kit] of [[a, plain], [b, k]]) { m.prepare(); m.begin(kit); } assert.deepEqual(a.player.guns.map((g) => g.s), b.player.guns.map((g) => g.s)); assert.equal(b.player.guns[0].skin, 'gold'); assert.equal(b.player.guns[1].skin, 'door');
});
test('a round counts when it is over, and only then', () => {
  const store = shelf(), c = new Career(store), m = game(), [a, b, d] = foes(m), me = m.player; c.start(m, 'normal'); const s = GUNS.shotgun;
  m.emit('shot', { f: me, gun: { ...s, id: 'shotgun' } }); for (let k = 0; k < 3; k++) m.hurt(a, 10, me, { how: s.name }); c.hear(m); m.events.length = 0;
  m.hurt(a, 500, me, { how: s.name }); m.hurt(b, 500, me, { how: GUNS.revolver.name, head: true }); m.hurt(d, 500, me, { how: 'Frag Grenade' }); m.emit('up', { f: m.fighters.find((f) => f.team === me.team && f !== me), by: me }); c.hear(m); m.events.length = 0;
  assert.equal(c.record.kills, 0); assert.equal(store.text, null); m.roundTime = 61.4; m.finish('defend', 'Out of time'); c.hear(m); c.hear(m);
  const r = tidy(JSON.parse(store.text)); assert.equal(r.kills, 3); assert.equal(r.heads, 1); assert.equal(r.shots, 1); assert.equal(r.guns.shotgun.kills, 1); assert.equal(r.guns.revolver.heads, 1); assert.equal(r.revives, 1); assert.equal(r.held, 1); assert.equal(r.rounds, 1); assert.equal(r.matches, 0); assert.equal(r.bestRound, 3); assert.equal(r.seconds, 61); assert.equal(r.maps.house.won, 1);
  assert.equal(r.xp, 3 * XP.kills[0] + XP.heads[0] + XP.revives[0] + XP.rounds[0] + XP.roundWins[0]); assert.equal(c.game.after - c.game.before, r.xp);
});
test('a pump of shot that lands five times is one hit', () => { const c = new Career(shelf()), m = game(), [a] = foes(m); c.start(m); for (let k = 0; k < 5; k++) m.hurt(a, 2, m.player, { how: GUNS.shotgun.name }); c.hear(m); assert.equal(c.now.sums.hits, 1); });
test('teammates, other people and a round you leave count for nothing', () => {
  const c = new Career(shelf()), m = game(), mate = m.fighters.find((f) => f.team === m.player.team && f !== m.player), [a, b] = foes(m); c.start(m); m.hurt(mate, 500, m.player, { how: 'Frag Grenade' }); m.hurt(a, 500, mate, { how: 'x' }); c.hear(m); assert.equal(c.now.sums.kills, undefined); m.events.length = 0;
  m.hurt(b, 500, m.player, { how: 'x' }); c.hear(m); c.stop(); m.finish('defend', ''); c.hear(m); assert.equal(c.record.rounds, 0); assert.equal(c.record.xp, 0);
  const watched = new Match({ map: 'house', player: false }); watched.prepare(); watched.begin(); c.start(watched); watched.phase = 'action'; watched.finish('attack', ''); c.hear(watched); assert.equal(c.record.rounds, 0);
});
test('winning the match: worth more against better bots, and Yeezy bots are remembered', () => {
  const run = (skill) => { const c = new Career(shelf()), m = game({ skill }); m.score = [2, 0]; c.start(m, skill); m.finish('defend', ''); c.hear(m); return c; }, base = XP.rounds[0] + XP.roundWins[0] + XP.wins[0];
  for (const k of ['easy', 'normal', 'hard', 'yeezy']) assert.equal(run(k).record.xp, Math.round(XP.rounds[0] * WORTH[k]) + Math.round(XP.roundWins[0] * WORTH[k]) + Math.round(XP.wins[0] * WORTH[k]), k); assert.ok(base);
  const y = run('yeezy'); assert.ok(y.has('blackout')); assert.deepEqual(y.game.earned, ['olive', 'blackout']); assert.equal(y.record.bestStreak, 1); assert.deepEqual(y.fresh, ['olive', 'blackout']); y.see('blackout'); assert.deepEqual(y.fresh, ['olive']); assert.equal(run('hard').has('blackout'), false);
});
test('the points of a match add up over its rounds, and start again with the next match', () => {
  const c = new Career(shelf()), m = game(); c.start(m); m.finish('defend', ''); c.hear(m); m.events.length = 0; const one = c.game.after; m.phase = 'done'; m.prepare(); m.begin(clean('hinges', 'attack')); m.phase = 'action'; c.start(m); m.finish('attack', ''); c.hear(m); assert.equal(c.game.before, 0); assert.ok(c.game.after > one); assert.equal(c.game.sums.rounds.n, 2);
  const n = game(); c.start(n); assert.equal(c.game.before, c.record.xp); assert.deepEqual(c.game.sums, {});
});
test('two tabs, a full disk and rubbish in the store', () => {
  const store = shelf(), a = new Career(store), b = new Career(store); for (const c of [a, b]) { const m = game(); c.start(m); m.finish('defend', ''); c.hear(m); } assert.equal(b.record.rounds, 2);
  for (const bad of ['{', '5', '[]', '{"xp":"a","kills":-4,"guns":{"__proto__":{"kills":1},"rifle":5,"smg":{"kills":2}},"seen":["gold","x","gold"]}']) { const c = new Career(shelf(bad)); assert.equal(c.level, 1); assert.equal(c.record.kills, 0); } assert.equal(new Career(shelf('{"guns":{"smg":{"kills":2}}}')).record.guns.smg.kills, 2);
  const full = new Career({ read: () => { throw new Error('no'); }, write: () => { throw new Error('full'); } }), m = game(); full.start(m); m.finish('defend', ''); full.hear(m); assert.equal(full.record.rounds, 1);
});
test('a whole match of standing still is counted without a hitch', () => {
  const c = new Career(shelf()), m = new Match({ map: 'house', side: 'attack' }); m.prepare(); m.begin(clean('hinges', 'attack')); c.start(m); for (let t = 0; t < 260 && c.match; t += 1 / 20) { m.step(1 / 20, IDLE); c.hear(m); m.events.length = 0; } assert.equal(c.record.rounds, 1);
});
