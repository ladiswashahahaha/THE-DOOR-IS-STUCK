// What a round is about. 'alarm' is the smoke alarm at A or B, which match.js does itself. The others are in here: rescuing a
// hostage, and holding a room. match.goal is how far along it is, as plain data, because the host of an online match sends it
// to everybody (relay.js). What bots do about it is at the bottom. No graphics.
import { siteAt, roomAt } from './map.js';
import { RULES } from './ops.js';
import { SKIRMISH, judgeSkirmish, newSkirmish, roamSkirmish, stepSkirmish } from './skirmish.js';

export const GOAL = { free: 3.5, lead: 0.7, stay: 0.4, exit: 5, hold: 12, extra: 25, news: 4 }; // seconds to cut somebody loose, to take them along, to have them wait; metres from where the attackers began; seconds in the room; seconds after the clock ran out; seconds between two sightings
export const MODES = {
  alarm: { name: 'Smoke alarm', about: 'Attackers leave a chirping smoke alarm at A or B and guard it.' },
  hostage: { name: 'Hostage', about: 'Defenders hold somebody at A or B. Attackers have to find them and bring them outside alive.' },
  secure: { name: 'Hold the room', about: `Everything is about one room. Attackers have to clear it and stay in it for ${GOAL.hold} seconds.` },
  skirmish: { name: 'Skirmish', about: `Nothing to guard. Whoever goes down is back in ${SKIRMISH.back} seconds.`, wins: 1, prep: SKIRMISH.prep, time: SKIRMISH.time, how: 'One round decides it.' },
};
/** How many rounds win the match. */
export const winsOf = (m) => m.wins ?? MODES[m.mode]?.wins ?? RULES.wins;
/** The two numbers next to the clock and in the results: rounds, or takedowns. Yours first. */
export const numbers = (m) => (m.goal?.points ? [m.goal.points[m.side], m.goal.points[m.other(m.side)]] : m.score);
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, ((a.y ?? 0) - (b.y ?? 0)) * 1.4), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), toYaw = (dx, dz) => Math.atan2(-dx, -dz), turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** Are these two out to get each other? A hostage is nobody's enemy. */
export const foes = (a, b) => a.team !== b.team && a.team !== 'civil' && b.team !== 'civil';
const place = (f) => ({ x: f.x, y: f.y, z: f.z });

// ---------- What it says on the screens ----------
/** The two sentences before a round. */
export function goalText(m, prep, plates) {
  const s = m.goal && m.sites[m.goal.site], a = m.side === 'attack', [A, B] = m.sites, setup = `You have ${prep} seconds and steel for ${plates} walls first. Shoot their drones.`;
  if (m.goal?.mode === 'skirmish') return `Both teams are out for each other, all over the building. The first to ${m.goal.to} takedowns wins. Whoever goes down is back ${SKIRMISH.back} seconds later, somewhere else.`;
  if (m.goal?.mode === 'hostage') return a ? `They hold a hostage at A (${A.name}) or B (${B.name}). Find out where with a drone, cut the hostage loose, and bring them out alive to where any of you started. Mind your fire: a dead hostage loses you the round.` : `The hostage is at ${s.id} (${s.name}). Keep them there until the time runs out, and don't hit them yourself. ${setup}`;
  if (m.goal?.mode === 'secure') return a ? `Scout with a drone first. Then clear ${s.id} (${s.name}) and stay in it for ${GOAL.hold} seconds without a defender inside.` : `They want ${s.id} (${s.name}). As long as one of you is in there, they can't have it. ${setup}`;
  return null;
}
/** The bar at the top: { text, k } or nothing. */
export function goalBar(m) {
  const g = m.goal; if (!g || m.phase === 'prep') return null; const mine = m.side === 'attack', by = m.fighters[g.by];
  if (g.points) { const out = m.phase === 'action' && g.out.find(([id]) => id === m.player?.id); return out ? { text: `Back in ${Math.max(1, Math.ceil(out[1] - m.time))}`, k: Math.min(1, Math.max(0, 1 - (out[1] - m.time) / SKIRMISH.back)) } : null; }
  if (g.mode === 'secure') return g.hold > 0 || g.contested ? { text: g.contested ? 'Both teams are in the room' : mine ? 'Holding the room' : 'They are holding the room', k: g.hold } : null;
  if (g.state === 'follows') return { text: by === m.player ? 'The hostage follows you. Get outside' : mine ? `The hostage follows ${by?.name}` : 'The hostage is on the move', k: null };
  return g.state === 'waits' ? { text: mine ? 'The hostage is waiting for one of you' : 'The hostage is loose', k: null } : null;
}
/** Marks in the world, for whoever looks: [{ key, letter, note, x, y, z }]. up: how high above the floor. */
export function goalMarks(m) {
  if (m.goal.points) return [];
  const g = m.goal, s = m.sites[g.site], mark = (key, letter, p, up = 1.95) => ({ key, letter, x: p.x, y: p.y + up, z: p.z, floor: p.y }), h = hostageOf(m), attack = m.side === 'attack';
  if (g.mode === 'secure') return [mark('goal', s.id, s)];
  if (g.state === 'held') return !attack ? [mark('goal', 'H', h ?? s)] : g.found ? [mark('goal', 'H', g.at)] : m.sites.map((q) => mark('site' + q.id, q.id, q));
  if (!attack) return [mark('goal', 'H', g.at)]; const out = m.map.spawns.map((q, n) => mark('out' + n, '↑', { x: q.x, y: 0, z: q.z }, 1.6)); return g.by === m.player?.id ? out : [mark('goal', 'H', h ?? g.at), ...(g.state === 'follows' ? out : [])];
}

// ---------- The rules ----------
export const hostageOf = (m) => m.fighters.find((f) => f.team === 'civil') ?? null;
/** What the next round is about. */
export function newGoal(m) { return m.mode === 'alarm' ? null : m.mode === 'skirmish' ? newSkirmish(m) : { mode: m.mode, site: Math.floor(m.random() * m.sites.length), found: false, state: 'held', by: null, at: null, hold: 0, contested: false }; }
/** Where the bots among the defenders start: at the site (0), the other one (1), or somewhere in between (2). */
export const GUARDS = { hostage: [0, 0, 2, 0, 2], secure: [0, 2, 0, 2, 0], skirmish: [0, 1, 2, 0, 1] };
/** Whoever is being held, in a corner of the room. Fighter: the class, to keep this file out of match.js. */
export function takeHostage(m, Fighter, seat) {
  const f = new Fighter(m.fighters.length, 'Hostage', 'civil', undefined, true); Object.assign(f, { x: seat.x, y: seat.y, z: seat.z, yaw: m.openTo(seat), low: 1, light: false, gadgets: 0, plates: 0 }); f.lie = f.yaw; f.brain = new Captive(f, m); m.fighters.push(f); m.goal.at = place(f);
}
/** What the use button does about it. */
export function goalOffer(m, f) {
  const g = m.goal, h = g.mode === 'hostage' && hostageOf(m); if (!h?.alive || f.team !== 'attack' || m.phase !== 'action' || f.air) return null;
  const d = f.look(), far = apart(h, f), l = Math.hypot(h.x - f.x, h.z - f.z) || 1; if (far > 1.4 || (l > 0.5 && ((h.x - f.x) * d.x + (h.z - f.z) * d.z) / l < 0.6 * Math.hypot(d.x, d.z)) || !m.world.clear(f.eye, h.chest)) return null;
  if (g.state === 'held') return { kind: 'free', mate: null, time: GOAL.free, text: 'Cut the hostage loose' };
  if (g.state === 'waits') return { kind: 'lead', time: GOAL.lead, text: 'Take the hostage with you' };
  return g.by === f.id ? { kind: 'stay', time: GOAL.stay, text: 'Tell the hostage to wait here' } : null;
}
/** Hands and feet for it. */
export function goalPlace(m, f, kind) { const h = hostageOf(m); if (!h || kind !== 'free') return {}; const l = Math.hypot(f.x - h.x, f.z - h.z) || 1, x = (f.x - h.x) / l, z = (f.z - h.z) / l; return { at: { x: h.x + x * 0.16, y: h.y + 0.62, z: h.z + z * 0.16 }, stand: { x: h.x + x * 0.68, z: h.z + z * 0.68 }, kneel: true }; }
export function goalDone(m, f, kind) {
  const g = m.goal; if (kind === 'stay') { if (g.by === f.id) drop(m); return; } if (g.state === 'follows' || !hostageOf(m)?.alive) return;
  if (g.state === 'held') { m.noise(f, 12); m.emit('freed', { f }); } else m.emit('led', { f }); Object.assign(g, { state: 'follows', by: f.id, found: true, at: place(f) }); m.trail = []; m.news = GOAL.news;
}
function drop(m) { const h = hostageOf(m); Object.assign(m.goal, { state: 'waits', by: null, at: place(h) }); m.trail = []; }
/** The hostage was hit. Whoever kills them loses the round. */
export function hurtHostage(m, f, n, by, more) {
  if (!f.alive || m.phase !== 'action' || n <= 0) return; f.hp -= more.head ? 80 : Math.min(60, n * 0.6); f.hurtAt = m.time; m.emit('hurt', { f, by, n, ...more }); if (f.hp > 0) return;
  Object.assign(f, { hp: 0, alive: false, dead: true, fellAt: m.time, diedAt: m.time, diedBy: by, how: more.how ?? '', head: !!more.head, vault: null, running: false, y: m.world.floorAt(f.x, f.z, f.y) }); m.emit('down', { f, by, ...more });
  const side = by?.team === 'defend' ? 'defend' : 'attack'; m.finish(m.other(side), side === 'attack' ? 'The attackers got the hostage killed' : 'The defenders got the hostage killed');
}
/** Every step: who sees the hostage, who follows whom, who is in the room. */
export function stepGoal(m, dt) {
  const g = m.goal; if (g.points) return stepSkirmish(m); if (g.mode === 'secure') return; const h = hostageOf(m); if (!h?.alive) return;
  if (!g.found && (m.lookFor = (m.lookFor ?? 0) - dt) <= 0) {
    m.lookFor = 0.25; const c = h.chest, sees = (e, d, far) => { const x = c.x - e.x, z = c.z - e.z, l = Math.hypot(x, z); return l < far && (x * d.x + z * d.z) / (l || 1) > 0.6 && m.sees(e, c); };
    const who = m.team('attack', true).find((f) => sees(f.sight, f.look(), 16)) ?? (m.phase === 'prep' ? m.drones.find((d) => d.alive && sees(d.eye, d.look(), 9)) : null); if (who) { Object.assign(g, { found: true, at: place(h) }); m.emit('hostageSeen', { f: who.f ?? who, at: g.at }); }
  }
  if (g.state === 'follows') { const o = m.fighters[g.by]; if (!o?.alive) { drop(m); m.emit('leftBehind', { f: h }); } else trace(m, o, h); }
  if (g.state !== 'held' && (m.news -= dt) <= 0) { m.news = GOAL.news; g.at = place(h); } // both teams get to know roughly where they are
}
/** The way the hostage follows is the way the one in front went, corners, stairs, windows and all. */
function trace(m, o, h) {
  const t = (m.trail ??= []), end = t[t.length - 1]; if (o.vault) { if (end?.over !== o.vault) t.push({ x: o.vault.x, y: o.vault.y, z: o.vault.z, over: o.vault }); return; }
  if (!o.rope && !o.air && (!end || Math.hypot(o.x - end.x, o.z - end.z) > 0.35 || Math.abs(o.y - end.y) > 0.6)) t.push(place(o));
  if (o.rope && apart(o, h) > 4) { drop(m); m.emit('nope', { f: o, text: "The hostage can't follow you on a rope" }); }
}
/** Out of the building, where the attackers began. */
export const outside = (m, p) => !roomAt(p.x, p.z, p.y) && m.map.spawns.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < GOAL.exit && Math.abs(p.y) < 1);
/** Who wins, when it isn't about the smoke alarm. */
export function judgeGoal(m, dt) {
  if (m.goal.points) return judgeSkirmish(m);
  const g = m.goal, A = m.team('attack', true), D = m.team('defend', true), late = m.clock <= 0;
  if (!D.length) return m.finish('attack', A.length ? 'No defenders left' : 'Nobody left'); if (!A.length) return m.finish('defend', 'No attackers left');
  if (g.mode === 'secure') {
    const s = m.sites[g.site], inside = (l) => l.some((f) => siteAt(f.x, f.z, f.y) === s), a = inside(A), d = inside(D); g.contested = a && d;
    g.hold = clamp(g.hold + (a && !d ? dt / GOAL.hold : a ? 0 : -dt / GOAL.hold / 1.5), 0, 1); const tick = Math.floor(g.hold * GOAL.hold); if (tick > (m.ticked ?? 0)) m.emit('holding', { left: 1 - g.hold }); m.ticked = tick;
    if (g.hold >= 1) return m.finish('attack', 'They held the room'); if (late && (!a || m.clock < -GOAL.extra)) m.finish('defend', 'Out of time'); return; // nobody is thrown out of the room by the clock
  }
  const h = hostageOf(m); if (g.state === 'follows' && h?.alive && outside(m, h)) return m.finish('attack', 'The hostage is safe');
  if (late && (g.state !== 'follows' || m.clock < -GOAL.extra)) m.finish('defend', 'Out of time');
}
/** The goal as it is sent to the others: no more often than anyone can see. */
export const tellGoal = (g) => g && (g.points ? g : { ...g, hold: Math.round(g.hold * 50) / 50, at: g.at && { x: Math.round(g.at.x * 100) / 100, y: Math.round(g.at.y * 100) / 100, z: Math.round(g.at.z * 100) / 100 } });

// ---------- The hostage ----------
const still = { x: 0, z: 0, pitch: 0, run: false, crouch: false, prone: false, quiet: false, lean: 0, fire: false, aim: false, reload: false, use: false, melee: false, gadget: false, swap: false, vault: false, light: false, torch: false };
export class Captive {
  constructor(f, m) { Object.assign(this, { f, m, yaw: f.yaw, stuck: 0, at: place(f) }); }
  hit() {}
  step(dt) {
    const { f, m } = this, g = m.goal, i = { ...still, yaw: this.yaw, crouch: true }; if (g?.state !== 'follows' || m.phase !== 'action') return i;
    const o = m.fighters[g.by], t = m.trail, close = apart(o, f), turn = (to, k) => { this.yaw += clamp(turnTo(this.yaw, to), -k * dt, k * dt); };
    if (f.vault) return { ...i, yaw: this.yaw };
    while (t.length > 1 && !t[0].over && Math.hypot(t[0].x - f.x, t[0].z - f.z) < 0.3) t.shift();
    const near = close < 1.5 && !t.some((p) => p.over), p = t[0]; if (near) t.splice(0, Math.max(0, t.length - 1)); i.crouch = o.low > 0.5 || !m.world.fits(f.x, f.z, f.y, 1.76, 0.2);
    if (near || !p) { this.stuck = 0; if (o.pace < 0.3) i.crouch = true; turn(toYaw(o.x - f.x, o.z - f.z), 3); return { ...i, yaw: this.yaw }; }
    const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz);
    if (p.over && d < 0.35) { t.shift(); const v = p.over; f.vault = { x: f.x, y: f.y, z: f.z, to: { x: v.to.x, y: v.to.y, z: v.to.z }, t: 0, soft: true, time: 1.6 }; m.emit('vault', { f }); this.stuck = 0; return i; }
    if (d > 0.01) turn(toYaw(dx, dz), 9); const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = dx / (d || 1), z = dz / (d || 1); i.x = x * c - z * s; i.z = x * s + z * c; i.run = close > 2.6 && !i.crouch; i.yaw = this.yaw;
    if (Math.hypot(f.x - this.at.x, f.z - this.at.z) > 0.25) { this.at = place(f); this.stuck = 0; } else if ((this.stuck += dt) > 1.4) { this.stuck = 0; const way = m.world.path(f.x, f.z, o.x, o.z, null, f.y, o.y); m.trail = (way ?? []).filter((q) => !q.via).map((q) => ({ x: q.x, y: q.y, z: q.z })); } // pushed off the way: another one
    return i;
  }
}

// ---------- What bots do about it ----------
/** Would a shot at this enemy go through the hostage? */
export function inLine(m, f, foe) {
  const h = m.goal?.mode === 'hostage' && hostageOf(m); if (!h?.alive) return false; const e = f.eye, c = foe.chest, x = c.x - e.x, y = c.y - e.y, z = c.z - e.z, l = Math.hypot(x, y, z) || 1, t = ((h.x - e.x) * x + (h.chest.y - e.y) * y + (h.z - e.z) * z) / l;
  return t > 0 && t < l + 4 && Math.hypot(e.x + (x / l) * t - h.x, (e.y + (y / l) * t - h.chest.y) * 0.6, e.z + (z / l) * t - h.z) < 0.5 + t * 0.02;
}
/** An attacker, whatever else is going on. Returns where to go, null to stay put, or undefined for: carry on. */
export function attackGoal(b, k) {
  if (b.m.goal.points) return roamSkirmish(b, k);
  const { f, m } = b, g = m.goal, h = hostageOf(m); if (g.mode !== 'hostage' || f.rope || g.state === 'held' || !h?.alive) return undefined;
  b.phase = 'inside'; b.breach = null; b.patience = 1; const lead = m.fighters[g.by];
  if (lead === f) { const out = (b.out ??= [...m.map.spawns].sort((p, q) => apart(p, f) - apart(q, f))[0]); if (apart(h, f) > 3.4) { b.want = null; return null; } k.run = apart(h, f) < 2; return { x: out.x, y: 0, z: out.z }; } b.out = null;
  if (!lead) { const mates = m.team('attack', true).filter((o) => o.bot && o.brain), first = mates.sort((p, q) => apart(p, h) - apart(q, h))[0]; if (first === f) return reach(b, k, h); }
  const to = lead ?? h; if (!b.escort || apart(b.escort, to) > 2.6) b.escort = place(to); return apart(b.escort, f) > 2.2 + (f.id % 3) * 0.8 ? b.escort : null;
}
/** Up to the hostage, and hands on. */
function reach(b, k, h) {
  const { f, m } = b; if (f.busy && ['free', 'lead'].includes(f.busy.kind)) { k.use = true; k.crouch = true; b.want = { x: h.x, y: h.y + 0.7, z: h.z, keen: true }; return null; }
  if (apart(h, f) > 1.05) return place(h); b.want = { x: h.x, y: h.y + 0.7, z: h.z, keen: true }; if (!b.foe && ['free', 'lead'].includes(m.offer(f)?.kind)) k.use = !f.was.use; return null;
}
/** An attacker who made it inside. */
export function insideGoal(b, k) {
  const { f, m } = b, g = m.goal, go = (s) => { if (b.site === s) return; b.site = s; const a = m.brief.sites[s].anchors; b.spot = a[f.id % a.length]; b.breach = null; b.way = null; }, here = siteAt(f.x, f.z, f.y) === m.sites[b.site];
  if (g.mode === 'hostage') {
    if (g.found) go(g.site); else if (here && (b.searched = (b.searched ?? 0) + 1) > 90) { b.searched = 0; go(1 - b.site); } // about a second and a half of looking round
    const h = hostageOf(m); if (g.found && h?.alive && (here || apart(h, f) < 6)) { const mates = m.team('attack', true), busy = mates.find((o) => o.busy?.kind === 'free'), first = busy ?? mates.filter((o) => o.bot && o.brain?.phase === 'inside').sort((p, q) => apart(p, h) - apart(q, h))[0]; if (first === f) return reach(b, k, h); }
  } else if (here && apart(b.spot, f) < 0.7) k.crouch = b.crouchy ??= m.random() < 0.6;
  return apart(b.spot, f) > 0.6 ? b.spot : null;
}
/** A defender. undefined: carry on guarding. */
export function defendGoal(b, k) {
  const { f, m } = b, g = m.goal; if (g.points) return roamSkirmish(b, k);
  if (g.mode === 'hostage') { if (g.state === 'held' || !g.at) return undefined; const d = apart(g.at, f); k.run = d > 6; return d > 2.5 ? g.at : null; }
  if (b.roams && (g.hold > 0.04 || g.contested)) { const a = m.brief.sites[g.site].anchors; Object.assign(b, { roams: false, site: g.site, post: a[f.id % a.length], watch: [] }); }
  if (!b.roams && (g.hold > 0 || g.contested) && siteAt(f.x, f.z, f.y) !== m.sites[g.site]) { k.run = true; return b.post; } return undefined;
}
