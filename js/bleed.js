// How people die, and how they are saved. A bullet to the head: dead at once. Anything else that takes the last of their
// health: they go down and bleed out. Down, they are out of the fight (alive is false) and any damage at all finishes them,
// but a teammate can drag them somewhere safe and patch them up. No graphics here.
import { FLAT } from './world.js';

export const BLEED = { time: 25, end: 2.5, heal: 4, kit: 2.2, hp: 35, reach: 1.45, drag: 1.25 }; // seconds on the floor; at most, once the round is over; to patch somebody up; with a first aid kit; health afterwards; metres; metres a second
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, ((a.y ?? 0) - (b.y ?? 0)) * 1.4), ahead = (f) => ({ x: -Math.sin(f.yaw), z: -Math.cos(f.yaw) });

/** Where somebody on the floor really lies: the body as it is drawn, if it is. */
export const lies = (f) => { const c = f.bleeding?.by ? null : f.bleeding?.body?.[0]; return c && apart({ ...c, y: f.y }, f) < 2.5 ? { x: c.x, y: f.y, z: c.z } : { x: f.x, y: f.y, z: f.z }; };

/** They go down. more.head: a shot to the head. */
export function goDown(m, f, by, more = {}) {
  Object.assign(f, { hp: 0, alive: false, busy: null, rope: null, kick: null, vault: null, toss: null, change: null, load: null, reload: 0, ads: 0, running: false, fellAt: m.time, diedBy: by, how: more.how ?? '', head: !!more.head, shotFrom: by ? { x: by.x, y: by.y + 1.5, z: by.z } : null, y: m.world.floorAt(f.x, f.z, f.y) });
  if (!more.head && !m.quick) f.bleeding = { t: 0, time: BLEED.time, body: null, by: null, healer: null, gone: 0 }; // body: where the drawn body lies, filled in by people.js. by: who drags them
  m.emit('down', { f, by, ...more });
  if (more.head || m.quick) die(m, f, more);
}
/** That was it. more.finish: somebody did it to them while they lay there. */
export function die(m, f, more = {}) { if (f.dead) return; f.dead = true; f.bleeding = null; f.diedAt = m.time; m.emit('dead', { f, head: !!more.head, by: more.by ?? f.diedBy, finish: !!more.finish }); }
/** Any damage to somebody on the floor. The rest of the blast that put them there doesn't count, unless it reaches the head. */
export function finish(m, f, by, more = {}) {
  if (f.fellAt === m.time && !more.head) return; if (f.fellAt === m.time) { f.head = true; return die(m, f, { ...more, by }); }
  Object.assign(f, { diedBy: by, how: more.how ?? '', head: !!more.head }); die(m, f, { ...more, by, finish: true });
}
/** Everybody on the floor loses a bit more, unless somebody is seeing to them. */
export function bleedOut(m, dt) {
  for (const f of m.fighters) {
    const b = f.bleeding; if (!b) continue; if (m.phase === 'end') b.time = Math.min(b.time, b.t + BLEED.end);
    b.healer = m.fighters.find((o) => o.alive && o.busy?.kind === 'revive' && o.busy.mate === f) ?? null; if (b.by) haul(m, f, b, dt);
    if (!b.healer) b.t += dt; if (b.t >= b.time || (!f.bot && f.input.use && !f.was.use && b.t > 1.2)) die(m, f); f.was = { ...f.input };
  }
}

// ---------- Teammates ----------
/** Somebody of theirs on the floor right in front of them. */
export function fallenNear(m, f) {
  if (m.phase !== 'action' || !f.alive || f.vault || f.rope || f.air) return null; const d = ahead(f);
  return m.fighters.filter((o) => o.bleeding && o !== f && o.team === f.team && !(o.bleeding.by && o.bleeding.by !== f)).map((o) => { const p = lies(o); return { o, p, far: apart(p, f) }; })
    .filter(({ p, far }) => far < BLEED.reach && (far < 0.55 || ((p.x - f.x) * d.x + (p.z - f.z) * d.z) / far > 0.35) && m.world.clear(f.eye, { x: p.x, y: p.y + 0.25, z: p.z })).sort((a, b) => a.far - b.far)[0]?.o ?? null;
}
/** What holding the use button would do for them. */
export function care(m, f) { const mate = f.busy ? null : fallenNear(m, f); return mate && { kind: 'revive', mate, time: f.gadget === 'firstaid' ? BLEED.kit : BLEED.heal, text: `Patch ${mate.name} up` }; }
/** Takes hold of somebody, or lets go. Returns whether it did either. */
export function grab(m, f) {
  if (f.busy?.kind === 'drag') { f.busy = null; m.emit('letgo', { f }); return true; }
  const mate = f.busy || f.kick || f.change || f.toss || f.flat > 0.3 || m.foeAhead(f) ? null : fallenNear(m, f); if (!mate) return false;
  const p = lies(mate); Object.assign(mate, { x: p.x, z: p.z }); mate.bleeding.by = f; f.reload = 0; f.busy = { kind: 'drag', mate, t: 0, time: Infinity, kneel: true, at: { x: p.x, y: mate.y + 0.3, z: p.z } }; m.emit('grab', { f, mate }); return true;
}
/** Dragged along: in front of whoever holds them, a moment behind, and round corners like a sack. */
function haul(m, f, b, dt) {
  const o = b.by, job = o.busy; if (!o.alive || job?.kind !== 'drag' || job.mate !== f) { b.by = null; return; }
  const d = ahead(o), dx = o.x + d.x * 0.62 - f.x, dz = o.z + d.z * 0.62 - f.z, l = Math.hypot(dx, dz), go = Math.min(l, 2.1 * dt, l * (1 - Math.exp(-9 * dt)) + 1e-4), was = { x: f.x, z: f.z };
  if (l > 0.02) { f.x += (dx / l) * go; f.z += (dz / l) * go; } m.world.settle(f, f.y, FLAT, 0.2); f.y = m.world.floorAt(f.x, f.z, f.y); Object.assign(job.at, { x: f.x, y: f.y + 0.3, z: f.z });
  for (const p of b.body ?? []) { p.x += f.x - was.x; p.z += f.z - was.z; } // where nobody is drawing them: online, while the host looks at another tab
  b.gone += Math.hypot(f.x - was.x, f.z - was.z); if (b.gone > 0.55) { b.gone = 0; m.noise(o, 5); m.emit('drag', { f: o, mate: f }); }
  if (apart(o, f) > 1.7) { o.busy = null; b.by = null; m.emit('letgo', { f: o }); }
}
/** Back on their feet, just about. */
export function getUp(m, f, by) {
  if (!f.bleeding) return; const p = lies(f), body = f.bleeding.body; Object.assign(f, { x: p.x, z: p.z, y: m.world.floorAt(p.x, p.z, f.y), alive: true, bleeding: null, hp: BLEED.hp, head: false, low: 1, flat: 1, vx: 0, vz: 0, vy: 0, air: false, lie: f.yaw, light: !f.bot, was: { ...f.input } }); f.top = f.y;
  if (body) { const c = body[0], h = body[1]; f.lie = Math.atan2(h.x - c.x, h.z - c.z); } m.world.settle(f, f.y, FLAT); if (f.brain) Object.assign(f.brain, { foe: null, way: null, sees: false }); m.emit('up', { f, by });
}

/** Does a bullet meet somebody lying there? The ray is o + d * t. Returns { t, f, head, legs } or null. */
export function rayFallen(m, o, d, max, by) {
  let best = null;
  for (const f of m.fighters) {
    if (!f.bleeding || f.bleeding.t < 0.5 || f.team === by.team) continue;
    const body = f.bleeding.body ?? [{ x: f.x, y: f.y + 0.15, z: f.z, r: 0.28 }];
    for (const p of body) { const x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t > 0 && t < max && x * x + y * y + z * z - t * t < p.r * p.r && (!best || t < best.t)) best = { t, f, head: !!p.head, legs: false }; }
  }
  return best;
}

// ---------- What a bot does about it ----------
const toYaw = (dx, dz) => Math.atan2(-dx, -dz), off = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
/** A spot close by that whoever shot them can't see. No doors or windows on the way. */
function shelter(m, brain, mate) {
  const from = mate.shotFrom, at = lies(mate); if (!from || !mate.diedBy?.alive || !m.world.clear(from, { x: at.x, y: at.y + 0.5, z: at.z })) return null; const list = [];
  for (let k = 0; k < 12; k++) for (const r of [2, 3.2, 4.6]) { const a = (k / 12) * 6.283, p = brain.free(at.x + Math.cos(a) * r, at.z + Math.sin(a) * r, at.y); if (Math.abs(p.y - at.y) < 0.4 && !m.world.clear(from, { x: p.x, y: p.y + 0.6, z: p.z })) list.push({ p, far: apart(p, at) }); }
  for (const { p } of list.sort((a, b) => a.far - b.far).slice(0, 3)) { const way = m.world.path(brain.f.x, brain.f.z, p.x, p.z, null, at.y, p.y, false, 60); if (way?.length && way.length < 40 && !way.some((q) => q.via)) return p; }
  return null;
}
/** Helps a teammate on the floor. Returns undefined when there is nobody to help, otherwise where to go (null: stay put). */
export function rescue(brain, k) {
  const { f, m } = brain, job = f.busy, danger = (brain.foe && brain.sees) || brain.lost < 1.2;
  if (job?.kind === 'drag') { // to the shelter, looking at who they drag
    if (danger || !brain.haven || m.time > brain.havenBy || apart(brain.haven, f) < 0.5) { k.melee = !f.was.melee; brain.haven = null; return danger ? undefined : null; }
    brain.want = { x: job.mate.x, y: job.mate.y + 0.3, z: job.mate.z, keen: true }; return brain.haven;
  }
  if (danger || f.rope || f.vault || (job && job.kind !== 'revive') || (f.team === 'defend' && m.device) || (f.team === 'attack' && !m.device && m.clock < 30)) { brain.mate = null; return undefined; }
  if (job) { k.use = true; k.crouch = true; brain.want = { ...lies(job.mate), keen: true }; return null; }
  let o = brain.mate; const left = (q) => q.bleeding.time - q.bleeding.t;
  if (!o?.bleeding || (o.bleeding.by && o.bleeding.by !== f) || o.bleeding.healer) {
    o = brain.mate = null; if ((brain.lookOut ?? 0) > m.time) return undefined; brain.lookOut = m.time + 0.4 + m.random() * 0.4; const taken = new Set(m.team(f.team, true).filter((q) => q !== f && q.brain?.mate).map((q) => q.brain.mate));
    o = m.fighters.filter((q) => q.bleeding && q.team === f.team && !taken.has(q) && !q.bleeding.healer && !q.bleeding.by && apart(q, f) < 15 && left(q) > apart(q, f) / 2.4 + 3).sort((a, b) => apart(a, f) - apart(b, f))[0]; if (!o) return undefined;
    brain.mate = o; brain.mateBy = m.time + 14; brain.checked = false;
  }
  if (m.time > brain.mateBy) { brain.mate = null; brain.lookOut = m.time + 8; return undefined; } // can't get to them
  const p = lies(o); if (apart(p, f) > 1.05) { k.run = apart(p, f) > 5; return p; }
  brain.want = { ...p, y: p.y + 0.15, keen: true }; k.crouch = true; if (off(brain.yaw, toYaw(p.x - f.x, p.z - f.z)) > 0.45 && apart(p, f) > 0.4) return null;
  if (!brain.checked) { brain.checked = true; brain.haven = shelter(m, brain, o); brain.havenBy = m.time + 7; if (brain.haven) { k.melee = !f.was.melee; k.crouch = false; return null; } }
  k.use = m.offer(f)?.kind === 'revive' && !f.was.use; return null;
}
