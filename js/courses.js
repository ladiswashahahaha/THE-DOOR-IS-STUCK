// The two courses at the shooting range with people in them. 'live': six defenders are somewhere in the house, and the clock runs until
// the last of them is down. 'hold': you have the loft, and group after group of attackers wants to leave a smoke alarm in it. range.js has
// the course with plywood people and everything else about the place, and calls all of this. No graphics.
import { Fighter } from './match.js';
import { Brain, joinIn } from './bots.js';
import { NAMES, RULES, SKILLS, opsOf } from './ops.js';
import { SITES } from './map.js';
import { putBack } from './skirmish.js';

export const VEST = 0.45, HELMET = 45; // you are alone against all of them, so you wear more than usual: this much of every hit gets through, and this much health goes with one to the head
export const LIVE = { foes: 6, ready: 3, roam: 2, hunt: 25, few: 2 }; // seconds on your marks; how many of them walk about; seconds without anybody going down until the last few are marked
export const HOLD = { prep: 25, rest: 10, sizes: [1, 2, 3, 3, 4, 4, 5], hunt: 45, tougher: 8, plates: 2, heal: 60 }; // seconds before the first group and between two; how big they are, and the last number for ever after; seconds until whoever is left gets marked; how many groups after the sizes stop growing until they are as good as they get; steel and health you get back between groups
const BACK = { shot: 4.2, alarm: 2.6 }, MARK = 6; // seconds until you are back at the start, and between two marks
export const SIDES = { live: 'attack', hold: 'defend' };
const mix = (m, l) => l.map((v) => [m.random(), v]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, ((a.y ?? 0) - (b.y ?? 0)) * 1.4);
export const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`, short = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const people = (n) => (n === 1 ? '1 person' : `${n} people`), groups = (n) => (n === 1 ? '1 group' : `${n} groups`);
/** Under what name the best is kept: one for every kind of bots. */
export const keyOf = (r, id) => `${id}-${r.skillId}`;
/** What it says about the best so far, or nothing. */
export const bestText = (r, id) => { const b = id === 'paper' ? r.best : r.bests[keyOf(r, id)]; return b === undefined || b === null ? '' : `. Best: ${id === 'hold' ? `${b} stopped` : clock(b)}`; };

function recruit(m, n, team) { const pool = mix(m, opsOf(team).map((o) => o.id)), names = mix(m, NAMES.filter((q) => q !== m.player.name)); return Array.from({ length: n }, (_, k) => new Fighter(k + 1, names[k], team, pool[k % pool.length], true)); }

// ---------- Six in the house ----------
/** Places in the house that can't be seen from its front door, no two of them close together. */
export function hideouts(m, n) {
  const door = { x: m.map.start.x + 2.2, y: 1.6, z: m.map.start.z }, list = mix(m, m.map.course.filter((p) => !m.world.clear(door, { x: p.x, y: p.y + 1.4, z: p.z }))), got = [];
  for (const apart of [3.2, 1.2]) for (const p of list) if (got.length < n && !got.includes(p) && got.every((q) => far(p, q) > apart)) got.push(p); return got;
}
export function startLive(m) {
  const spots = hideouts(m, LIVE.foes); recruit(m, LIVE.foes, 'defend').forEach((f, k) => {
    const p = spots[k]; Object.assign(f, { x: p.x, y: p.y, z: p.z, yaw: m.openTo(p), light: false }); f.lie = f.yaw; m.world.settle(f, f.y, f.tall); m.fighters.push(f); f.brain = new Brain(f, m);
    Object.assign(f.brain, { site: 0, post: { x: f.x, y: f.y, z: f.z }, roams: k < LIVE.roam, seal: null, moved: true, liesDown: f.stats.pellets === 1 && m.random() < 0.25 });
  });
  return { id: 'live', live: true, state: 'ready', t: -LIVE.ready, n: LIVE.foes, left: LIVE.foes, quiet: 0, marked: 0 };
}
function stepLive(m, c, dt) {
  if (c.state !== 'run') return; const left = m.team('defend', true); if (left.length < c.left) { c.left = left.length; c.quiet = 0; }
  if (!c.left) { const { bests } = m, key = keyOf(m, c.id), was = bests[key], best = was === undefined || c.t < was; if (best) bests[key] = c.t; m.course = null; m.say(`${clock(c.t)}. ${best ? (was === undefined ? 'Your first time' : `Your best, by ${(was - c.t).toFixed(1)} s`) : `Your best is ${clock(was)}`}`, 9); return m.emit('course', { what: 'done', best, key, value: bests[key] }); }
  if ((c.quiet += dt) > LIVE.hunt && c.left <= LIVE.few) mark(m, c, left);
}

// ---------- Holding the loft ----------
export function startHold(m) {
  m.sites = SITES; m.target = 0; // out of sight until their group is sent
  for (const f of recruit(m, Math.max(...HOLD.sizes), 'attack')) { Object.assign(f, { x: m.map.gates[0].x, y: 0, z: m.map.gates[0].z, alive: false, dead: true, absent: true, hp: 0 }); m.fighters.push(f); f.brain = new Brain(f, m); }
  return { id: 'hold', live: true, state: 'rest', t: -HOLD.prep, group: 1, size: 0, left: 0, stopped: 0, took: 0, quiet: 0, marked: 0 };
}
/** How good a group is: as chosen, and from the moment they stop getting bigger, a bit closer to the best. */
export function skillOf(base, group) {
  const top = SKILLS.hard, k = Math.min(1, Math.max(0, (group - HOLD.sizes.length) / HOLD.tougher)); if (!k || base.react <= top.react) return base;
  return Object.fromEntries(Object.entries(base).map(([key, v]) => [key, typeof v === 'number' ? v + (top[key] - v) * k : v]));
}
function send(m, c) {
  const n = HOLD.sizes[Math.min(c.group, HOLD.sizes.length) - 1], gates = mix(m, m.map.gates), pool = mix(m, m.team('attack')), ropes = mix(m, m.brief.ropes); m.skill = skillOf(SKILLS[m.skillId], c.group); m.known.attack.clear();
  pool.forEach((f, k) => {
    if (k >= n) { Object.assign(f, { absent: true }); return; } const g = gates[k >> 1], s = k % 2 ? 0.6 : -0.6; f.absent = false; f.gate = g; putBack(m, f, { x: g.x + Math.cos(g.yaw) * s, y: 0, z: g.z - Math.sin(g.yaw) * s }, g.yaw); // in twos, each from another side
    const ways = [...m.brief.entries].sort((a, b) => far(a, g) - far(b, g)).slice(0, 3); f.brain.entry = ways[Math.floor(m.random() * ways.length)]; f.brain.hold = m.random() * 3;
    if (k % 2 === 0 && ropes.length && m.random() < 0.4) { const o = ropes.pop(); Object.assign(f.brain, { rope: o, other: f.brain.entry, entry: o, hold: m.random() * 4 }); }
  });
  Object.assign(c, { state: 'run', t: 0, size: n, left: n, quiet: 0, marked: 0 }); m.emit('wave', { n: c.group });
}
function stepHold(m, c, dt) {
  if (c.state === 'lost') return; c.took += c.state === 'run' ? dt : 0;
  if (c.state === 'rest') { if (c.t >= 0) send(m, c); return; }
  const left = m.team('attack', true); if (left.length < c.left) { c.stopped += c.left - left.length; c.left = left.length; c.quiet = 0; }
  if (m.device) { m.chirps(dt); if (m.clock <= 0) return lose(m, 'Nobody can stand the chirping'); }
  if (c.left) { if ((c.quiet += dt) > HOLD.hunt) mark(m, c, left); return; } if (m.device) return; // somebody still has to take the battery out
  const f = m.player; f.plates = Math.min(RULES.plates + 2, f.plates + HOLD.plates); f.hp = Math.min(f.max, f.hp + HOLD.heal); f.gadgets = f.full ?? f.gadgets; m.say(`Group ${c.group} is gone. You get steel, health and gear`, 5); Object.assign(c, { state: 'rest', t: -HOLD.rest, group: c.group + 1 }); m.emit('task', {});
}

// ---------- Both ----------
/** Whoever is left doesn't get to hide for ever. */
function mark(m, c, left) { if (m.time < c.marked) return; c.marked = m.time + MARK; for (const f of left) { m.ping(m.side, f, 5); m.tell(m.side, f); } m.emit('gnomeSaw', { p: { team: m.side } }); }
export function stepCourse(m, c, dt) {
  if (c.state !== 'lost' && !m.player.alive) lose(m, 'You were taken out'); if (c.state === 'lost') { if (m.time >= c.back) m.home(c.text); return; }
  if (c.id === 'live') stepLive(m, c, dt); else stepHold(m, c, dt);
}
function lose(m, why) {
  const c = m.course, { bests } = m, key = keyOf(m, c.id), hold = c.id === 'hold', was = bests[key], best = hold && c.stopped > 0 && (was === undefined || c.stopped > was); if (best) bests[key] = c.stopped;
  c.text = `${why}. ${hold ? `${c.group > 1 ? `You held out against ${groups(c.group - 1)} and stopped` : 'You stopped'} ${c.stopped ? people(c.stopped) : 'nobody'}. ${best ? 'Your best' : was !== undefined ? `Your best is ${was}` : ''}` : `${c.left} to go after ${clock(Math.max(0, c.t))}`}`.trim(); c.state = 'lost'; c.back = m.time + (m.player.alive ? BACK.alarm : BACK.shot);
  m.emit('course', { what: 'lost', best, key, value: bests[key] });
}
/** A bot is back in the course, or somebody new takes its place. */
export function freshBot(m, f) { f.brain = new Brain(f, m); joinIn(m, f); }
export const phaseOf = (c) => (c.state === 'lost' ? 'Over' : c.id === 'live' ? (c.state === 'ready' ? 'Get ready' : `${c.left} to go`) : c.state === 'rest' ? `Group ${c.group} is coming` : `Group ${c.group}, ${c.left ? `${c.left} left` : 'one alarm left'}`);
/** alarm: seconds until nobody can stand it any more, if one is chirping. */
export const timeOf = (c, alarm = null) => (alarm !== null ? short(Math.ceil(Math.max(0, alarm))) : c.state === 'ready' ? String(Math.ceil(-c.t)) : c.state === 'rest' ? short(Math.ceil(Math.max(0, -c.t))) : c.id === 'live' ? clock(Math.max(0, c.t)) : short(c.took));
