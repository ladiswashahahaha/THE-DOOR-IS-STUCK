// Rooms: who gets in, on which team, and what happens when people come and go. With a pretend connection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Friends, TALK, tidyName } from '../js/friends.js';
import { IDLE } from '../js/match.js';

/** A room with a host and as many others as you like, all on this computer. */
function house(set) {
  const links = new Map(); let hub = null, next = 1; const notes = [];
  const maker = (own) => (on) => { const r = { on, host: () => { hub = r; on.open('ABCDE'); }, join: () => { let id = 1; while (links.has(id)) id++; next = id; links.set(id, r); r.id = id; on.join(0); }, send: (to, m) => { const c = JSON.parse(typeof m === 'string' ? m : JSON.stringify(m)); if (r === hub) links.get(to)?.on.message(0, c); else if (links.get(r.id) === r) hub.on.message(r.id, c); }, close: () => { if (r === hub) for (const g of [...links.values()]) { links.delete(g.id); g.on.leave(0); } else if (links.delete(r.id)) hub.on.leave(r.id); } }; void own; return r; };
  const person = (name) => { const seen = { name, begins: 0, picks: 0, stops: 0, closed: null }, f = new Friends({ change: () => {}, note: (t) => notes.push(`${name}: ${t}`), pick: () => seen.picks++, begin: () => seen.begins++, stop: () => seen.stops++, closed: (why) => { seen.closed = why; } }, maker(name)); f.seen = seen; return f; };
  const host = person('Host'); host.host('Host', set); const join = (name) => { const f = person(name); f.join(name, 'ABCDE'); return f; };
  const step = (seconds, all) => { for (let t = 0; t < seconds; t += 1 / 60) { if (host.playing) { host.match.step(1 / 60, IDLE); host.after(1 / 60); host.match.events.length = 0; } for (const f of all) if (f !== host && f.playing) { f.match.step(1 / 60, IDLE); f.match.events.length = 0; } } };
  return { host, join, notes, step };
}
const ready = (...all) => { for (const f of all) f.bring(undefined, 0, true); }, teams = (f) => [0, 1].map((t) => f.crew(t).map((p) => p.name).join());

test('names are tidied and never the same twice', () => {
  assert.equal(tidyName('  a \u0000 b\n'), 'a b'); const { host, join } = house(); join('Ann'); join('ann'); join(''); assert.deepEqual(host.people.map((p) => p.name), ['Host', 'Ann', 'ann 2', 'Friend']);
});
test('the teams have the size the host sets, and never less than the people in them', () => {
  const { host, join } = house({ size: [1, 2] }), a = join('Ann'), b = join('Bob'), c = join('Cas'); assert.deepEqual(teams(b), ['Host', 'Ann,Bob']); assert.match(c.seen.closed, /full/);
  host.change('size', [1, 1]); assert.deepEqual(host.set.size, [1, 2]); a.move(a.me, 0); assert.deepEqual(teams(host), ['Host', 'Ann,Bob']); host.change('size', [0, 5]); a.move(a.me, 0); assert.deepEqual(teams(b), ['Host,Ann', 'Bob']); assert.deepEqual(b.set.size, [5, 2]);
  b.change('size', [1, 5]); assert.deepEqual(host.set.size, [5, 2], 'only the host changes that'); assert.ok(join('Dee').active);
});
test('another version of the game is kept out', () => { const { host } = house(); let said = null; host.room.send = (id, m) => { said = m; }; host.asked(7, { k: 'hello', v: TALK + 1, name: 'Old' }); assert.equal(said.k, 'no'); assert.equal(host.people.length, 1); });
test('a match: uneven teams, somebody leaves, somebody comes in later, and back to the room', () => {
  const { host, join, step } = house({ size: [2, 4], map: 'house', first: 1 }), a = join('Ann'), b = join('Bob'); assert.deepEqual(teams(host), ['Host,Bob', 'Ann']); host.start(); assert.equal(host.phase, 'pick'); ready(a, b); assert.equal(host.phase, 'pick', 'still waiting for the host'); ready(host);
  for (const f of [host, a, b]) { assert.equal(f.seen.begins, 1); assert.equal(f.match.fighters.length, 6); assert.equal(f.match.player.name, f.seen.name); } assert.equal(host.match.side, 'defend'); assert.equal(a.match.side, 'attack'); assert.equal(b.match.side, 'defend'); assert.equal(host.match.fighters.filter((f) => f.bot).length, 3);
  step(1, [a, b]); a.leave(); assert.equal(host.match.fighters.filter((f) => f.bot).length, 4); step(1, [b]); assert.equal(b.match.fighters.filter((f) => f.bot).length, 4); const c = join('Cas'); assert.equal(c.playing, false); assert.equal(c.phase, 'play'); step(0.5, [b, c]);
  host.match.phase = 'done'; host.next(); assert.equal(c.phase, 'pick'); ready(host, b, c); assert.equal(c.match.player.name, 'Cas'); assert.equal(c.match.side, 'defend'); assert.equal(b.match.side, 'attack'); step(1, [b, c]);
  host.finish(true); for (const f of [b, c]) { assert.equal(f.seen.stops, 1); assert.equal(f.phase, 'room'); } host.start(); assert.equal(b.phase, 'pick'); host.leave(); assert.match(b.seen.closed, /host left/); assert.equal(b.active, false);
});
test('nobody can hold everybody up: the round starts by itself', () => { const { host, join } = house({ size: [1, 1] }), a = join('Ann'); host.start(); ready(host); for (let k = 0; k < 47; k++) host.tick(1); assert.equal(host.phase, 'play'); assert.equal(a.match.player.name, 'Ann'); });
test('somebody who leaves while everybody else is ready lets the round start', () => { const { host, join } = house(), a = join('Ann'); host.start(); ready(host); a.leave(); assert.equal(host.phase, 'play'); assert.equal(host.match.fighters.filter((f) => !f.bot).length, 1); });
test('rubbish from a stranger does no harm', () => {
  const { host, join, step } = house(), a = join('Ann'); host.start(); for (const m of [{ k: 'ready', kit: 'x', spot: 99, set: true }, { k: 'ready', kit: { gun: '__proto__', stats: 5 }, spot: 0.5, set: true }, { k: 'team', team: 'x' }, { k: 'do', r: 1, n: 'x', c: 5 }, { k: 'do', r: 1, n: 1, c: [[], [null], 'x'] }, { k: 7 }]) host.asked(a.me, m); ready(host); assert.equal(host.phase, 'play'); for (const m of [{ k: 'do', r: 1, n: 1, c: [[9, 'a', null, 1e99, NaN, {}, -5]] }, { k: 'do' }]) host.asked(a.me, m); step(0.5, [a]); assert.ok(host.match.fighters.every((f) => Number.isFinite(f.x + f.z + f.yaw)));
});
test('everybody in the room is out in the same weather', () => {
  for (const sky of ['fog', 'any']) { const { host, join } = house({ size: [1, 1], sky }), a = join('Ann'); assert.equal(a.set.sky, sky); host.start(); ready(host, a); assert.equal(a.match.sky, host.match.sky); if (sky !== 'any') assert.equal(a.match.sky.id, sky); }
  const { host, join } = house(), a = join('Ann'); a.change('sky', 'snow'); assert.equal(host.set.sky, 'any', 'only the host changes that'); host.change('sky', 'snow'); assert.equal(a.set.sky, 'snow'); host.change('sky', 'frogs'); assert.equal(host.set.sky, 'snow');
});
test('everybody sees each other\'s finishes and ranks', () => {
  const { host, join } = house({ size: [2, 2], map: 'house' }), a = join('Ann'), b = join('Bob'); a.level = () => 9; a.risen(); assert.equal(host.people.find((p) => p.name === 'Ann').level, 9); assert.equal(b.people.find((p) => p.name === 'Ann').level, 9); host.asked(b.me, { k: 'level', level: 'x' }); assert.equal(b.you.level, 1); host.start();
  a.bring({ gun: 'smg', arm: 'pistol', skin: 'gold', armskin: 'nope' }, 0, true); ready(host, b); for (const f of [host, a, b]) { const g = f.match.fighters.find((q) => q.name === 'Ann').guns; assert.equal(g[0].skin, 'gold'); assert.equal(g[1].skin, 'factory'); }
});
