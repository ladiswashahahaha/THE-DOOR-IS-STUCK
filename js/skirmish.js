// Skirmish: nothing to guard and nobody out for long. Whoever goes down is back five seconds later somewhere the other team isn't
// looking, and the first team to so many takedowns wins. One round is the whole match. match.goal holds the score and who is out,
// as plain data, like the goals of the other modes (modes.js, which calls all of this). No graphics.
import { roomAt } from './map.js';
import { ABILITIES } from './ops.js';

export const SKIRMISH = { back: 5, each: 7, least: 10, time: 300, prep: 4, extra: 60 }; // seconds until somebody is back; takedowns to win for every person in the bigger team, but never fewer than `least`; seconds a round lasts, before it starts, and at most after it when it is even
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, ((a.y ?? 0) - (b.y ?? 0)) * 1.4), pick = (m, l) => l[Math.floor(m.random() * l.length)];
/** points: takedowns by each side. to: how many win. out: who is out, as [id, when they are back]. */
export const newSkirmish = (m) => ({ mode: 'skirmish', site: 0, points: { attack: 0, defend: 0 }, to: Math.max(SKIRMISH.least, SKIRMISH.each * Math.max(...m.size)), out: [] });
/** Every place worth being: where people start, and the spots bots know in every part of the building. */
const places = (m) => (m.brief.spread ??= [...m.map.spawns.map((s) => ({ x: s.x, y: 0, z: s.z })), ...m.brief.sites.flatMap((s) => s.anchors), ...m.brief.roam]);

/** Counts who went down, and brings back who has waited long enough. */
export function stepSkirmish(m) {
  const g = m.goal; if (m.phase !== 'action') return;
  for (const f of m.fighters) if (!f.alive && !g.out.some(([id]) => id === f.id)) { g.points[m.other(f.team)]++; g.out = [...g.out, [f.id, Math.round((m.time + SKIRMISH.back) * 100) / 100]]; }
  for (const [id, at] of g.out) if (m.time >= at) { g.out = g.out.filter(([k]) => k !== id); comeBack(m, m.fighters[id]); }
}
/** Far from the others, and out of their sight. */
export function safePlace(m, f) {
  const foes = m.team(m.other(f.team), true), mates = m.team(f.team, true).filter((o) => o !== f), list = places(m).filter((p) => !mates.some((o) => apart(o, p) < 1.2) && m.world.fits(p.x, p.z, p.y, 1.76, 0.26)).map((p) => { const near = Math.min(40, ...foes.map((o) => apart(o, p))), seen = foes.some((o) => apart(o, p) < 40 && m.world.clear(o.eye, { x: p.x, y: p.y + 1.4, z: p.z })); return { p, good: near - (seen ? 60 : 0) - (near < 9 ? 20 : 0) }; }).sort((a, b) => b.good - a.good);
  return pick(m, list.filter((q, k) => k < 8 && q.good > Math.min(9, list[0].good - 4)))?.p ?? list[0]?.p ?? places(m)[0];
}
function comeBack(m, f) { const p = safePlace(m, f); putBack(m, f, p, m.openTo(p)); }
/** Somebody who was out stands here again, as good as new. */
export function putBack(m, f, p, yaw) {
  m.placed = m.placed.filter((q) => q.by !== f || q.kind === 'wedge'); // what they left behind goes with them, or the building fills up
  Object.assign(f, { x: p.x, y: p.y, z: p.z, yaw, lie: yaw, pitch: 0, vx: 0, vz: 0, vy: 0, low: 0, flat: 0, lean: 0, top: p.y, air: false, alive: true, dead: false, head: false, bleeding: null, diedBy: null, how: '', hp: f.max, stun: 0, slow: 0, melee: 0, gun: 0, bloom: 0, wait: 0.4, left: 0, reload: 0, busy: null, kick: null, vault: null, rope: null, toss: null, change: null, load: null, hurtFrom: null, light: true, gadgets: ABILITIES[f.gadget].count, was: { ...f.input } });
  for (const g of f.guns) { g.ammo = g.s.clip; g.spare = g.s.spare; } m.world.settle(f, f.y, f.tall); m.fresh(f); m.emit('back', { f, yaw });
}
export function judgeSkirmish(m) {
  const { points: { attack: a, defend: d }, to } = m.goal, ahead = a > d ? 'attack' : 'defend';
  if (a !== d && (Math.max(a, d) >= to || m.clock <= 0)) return m.finish(ahead, Math.max(a, d) >= to ? `${to} takedowns` : 'Ahead when the time ran out');
  if (m.clock < -SKIRMISH.extra) m.finish(m.random() < 0.5 ? 'attack' : 'defend', 'Even to the end. A coin decided');
}

/** What a bot does: go where it last saw or heard somebody, or else to where they may well be. */
export function roamSkirmish(b, k) {
  const { f, m } = b; if (f.rope) return undefined; b.phase = roomAt(f.x, f.z, f.y) ? 'inside' : b.phase; b.pause = 0;
  if (b.last && m.time - b.last.at < 7 && f.hp > 35 && b.lost > 0.8 && apart(b.last, f) > 1.6) { k.run = apart(b.last, f) > 9; return b.last; }
  if (!b.hunt || apart(b.hunt, f) < 1.3 || m.time > b.huntBy) {
    if (b.hunt && apart(b.hunt, f) < 1.3 && !b.rested) { b.rested = m.time + 0.6 + m.random() * 2.4; } if (b.rested > m.time) { k.crouch = f.id % 2 === 0; return null; } b.rested = 0;
    const foe = pick(m, m.team(m.other(f.team), true)), all = places(m), near = foe && m.random() < 0.6 ? [...all].sort((p, q) => apart(p, foe) - apart(q, foe)).slice(0, 5) : all; b.hunt = pick(m, near); b.huntBy = m.time + 22; b.watch = []; b.way = null; // a hunch, not a sighting
  }
  k.run = !b.foe && apart(b.hunt, f) > 5 && (f.id + Math.floor(m.time / 9)) % 3 > 0; return b.hunt;
}
