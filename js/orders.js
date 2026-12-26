// Talking to your team without words: marking what you look at, and telling the bots on your team what to do. The buttons come in like
// all others (match.js calls direct() for every person), the host decides what they mean, and everybody gets the marks (match.pings) and
// who has which order (fighter.order, plain data). What a bot does about an order is at the bottom. No graphics.
import { roomAt } from './map.js';
import { foes } from './modes.js';
import { ABILITIES } from './ops.js';

export const ORDERS = { follow: 'Follow me', hold: 'Hold there', breach: 'Breach that', carry: 'Carry on' };
export const CALL = { far: 40, foe: 5, spot: 8, order: 4, again: 0.25, crew: 2, near: 1.7, gap: 0.75, stack: 5, inside: 5, give: 45, lost: 5 }; // metres; seconds a mark stays: on an enemy, on a spot, with an order; seconds between two; how many go through a door; metres behind you, and between two who follow; seconds they wait for each other, stay behind the door, try, and look for a way
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, ((a.y ?? 0) - (b.y ?? 0)) * 1.4), gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), toYaw = (dx, dz) => Math.atan2(-dx, -dz);
const JOBS = new Set(['plant', 'defuse', 'free', 'lead', 'revive', 'drag']); // nobody drops these for an order

// ---------- What a person presses ----------
/** One moment of somebody's buttons, also while they drive a drone. */
export function direct(m, f, input) {
  const was = f.asked ?? {}, pressed = (k) => input[k] && !was[k]; f.asked = input; if (m.mirror || !f.alive || m.phase === 'end') return; // the host decides
  if (!f.busy?.lens && !m.flown(f) && ['mark', ...Object.keys(ORDERS)].some(pressed)) { f.yaw = input.yaw; f.pitch = clamp(input.pitch, -1.5, 1.5); } // where they look at this very moment
  if (pressed('mark') && m.time - (f.markedAt ?? -9) > CALL.again) { f.markedAt = m.time; m.asSeen(f, () => mark(m, f)); }
  for (const kind of Object.keys(ORDERS)) if (pressed(kind)) { m.asSeen(f, () => give(m, f, kind)); return; }
}
/** Where they look from, which way, and what is there. */
function aim(m, f) {
  const d = m.flown(f), from = d?.alive ? d.eye : f.sight, dir = (d?.alive ? d : f).look(), hit = m.world.ray(from.x, from.y, from.z, dir.x, dir.y, dir.z, CALL.far, true), t = hit?.t ?? CALL.far;
  return { from, dir, hit, drone: !!d, at: { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t } };
}
/** How far off the middle of the picture something is, as an angle. */
function off({ from: e, dir: d }, p) { const x = p.x - e.x, y = p.y - e.y, z = p.z - e.z; return Math.acos(clamp((x * d.x + y * d.y + z * d.z) / (Math.hypot(x, y, z) || 1), -1, 1)); }
/** The one closest to the middle of the picture, if anybody is: head, chest or legs, as long as some of them can be seen. */
function lookedAt(m, a, list, wide = 0.035) {
  let best = null, least = Infinity; for (const o of list) {
    const c = o.chest, far = Math.hypot(c.x - a.from.x, c.y - a.from.y, c.z - a.from.z), room = wide + 0.3 / Math.max(0.5, far), legs = { x: o.x, y: o.y + 0.4, z: o.z }, n = Math.min(...[c, o.eye, legs].map((p) => off(a, p)));
    if (n < least && n < room && (m.sees(a.from, c) || m.sees(a.from, o.eye))) { least = n; best = o; }
  } return best;
}
/** what: a word for it. icon: 'door', or nothing for the ordinary one (hud.js draws them; an enemy has a mark of their own, see Match.ping). */
function put(m, f, p, what, stays, icon = '') { m.pings = m.pings.filter((q) => q.by !== f.id); m.pings.push({ team: f.team, f: null, by: f.id, what, icon, x: p.x, y: p.y, z: p.z, at: m.time, stays }); }

/** An enemy you can make out, or else the spot itself, with a word for what it is. */
function mark(m, f) {
  const a = aim(m, f), foe = lookedAt(m, a, m.fighters.filter((o) => o.alive && foes(o, f) && apart(o, a.from) < (a.drone ? 24 : m.seenFrom(o, a.from) * 1.4))); // nobody finds people in the dark by pressing a button
  if (foe) { m.ping(f.team, foe, CALL.foe); m.tell(f.team, foe); m.emit('marked', { f, foe }); return; }
  const t = a.hit?.t ?? CALL.far, thing = m.placed.find((p) => foes(f, p) && ABILITIES[p.kind] && m.near(p, a.from, a.dir, t + 0.3, 0.2, 0.35)), o = opening(m, a), p = thing ? { x: thing.x, y: (thing.y ?? 0) + 0.3, z: thing.z } : a.at;
  put(m, f, p, thing ? ABILITIES[thing.kind].name : o ? nameOf(o) : '', CALL.spot, thing ? '' : doorIcon(o)); m.emit('marked', { f, foe: null });
  for (const q of m.team(f.team, true)) if (q.brain && apart(q, p) < 10) q.brain.glance = { ...p, until: m.time + 3.5 }; // those close by have a look
}
const doorIcon = (o) => (o && o.type !== 'window' ? 'door' : '');
const nameOf = (o) => (o.type === 'window' ? 'Window' : o.door && !o.door.open ? 'Door' : o.boards && !o.boards.open ? 'Boards' : 'Doorway');
/** The doorway or window they look at: a shut one, or the wall just next to it. through: or else the first open one they look through. */
function opening(m, { from: e, dir: d, hit }, through = false) {
  const ways = m.world.openings.filter((o) => o.type !== 'garage' && o.type !== 'slot'), end = hit?.t ?? CALL.far; let best = null, open = null;
  for (const o of ways) {
    const x = o.axis === 'x', dn = x ? d.z : d.x, t = (o.at - (x ? e.z : e.x)) / dn, y = e.y + d.y * t - (o.y ?? 0), u = (x ? e.x : e.z) + (x ? d.x : d.z) * t; if (!(t > 0) || t > end + 0.4 || u < o.a - 0.25 || u > o.b + 0.25 || y < -0.1 || y > o.y1 + 0.25) continue;
    if (hit && Math.abs(t - end) < 0.4) best = o; else if (t < end && u > o.a && u < o.b && y < o.y1 && (!open || t < open.t)) open = { o, t };
  }
  return best ?? (through ? open?.o ?? null : null);
}

// ---------- Orders ----------
const listed = (l) => (l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
function give(m, f, kind) {
  const say = (text, ok = true) => m.emit('ordered', { f, kind, text, ok }), bots = m.team(f.team, true).filter((o) => o.bot && o.brain && o !== f); if (!bots.length) return say('No bots on your team to tell', false);
  const a = aim(m, f), one = kind === 'breach' ? null : lookedAt(m, a, bots), who = one ? [one] : bots, all = who.length === bots.length && bots.length > 1, names = all ? 'Everyone' : listed(who.map((o) => o.name)), s = who.length === 1 ? 's' : '';
  if (kind === 'carry') { for (const o of who) drop(o); return say(`${names} carr${all || s ? 'ies' : 'y'} on`); }
  if (kind === 'follow') { who.forEach((o) => set(o, f, kind, {})); return say(`${names} follow${all || s ? 's' : ''} you`); }
  if (kind === 'hold') {
    const n = a.hit, p = one ? { x: one.x, y: one.y, z: one.z } : n && standAt(m, { x: a.at.x + (n.nx ?? 0) * 0.5, y: a.at.y, z: a.at.z + (n.nz ?? 0) * 0.5 }); if (!p) return say('Look at a place to hold', false);
    const spots = spread(m, p, who.length); [...who].sort((x, y) => apart(x, p) - apart(y, p)).forEach((o, k) => set(o, f, kind, { spot: spots[k % spots.length] })); if (!one) put(m, f, { ...p, y: p.y + 0.9 }, 'Hold', CALL.order); return say(`${names} hold${all || s ? 's' : ''} ${one ? 'here' : 'there'}`);
  }
  const plan = breach(m, a, bots); if (!plan) return say('Look at a door, a window or a thin wall', false); if (plan.no) return say(plan.no, false);
  for (const o of plan.crew) set(o, f, kind, { plan }); put(m, f, plan.mid, 'Breach', CALL.order, doorIcon(plan.o)); say(`${listed(plan.crew.map((o) => o.name))} go${plan.crew.length === 1 ? 'es' : ''} in there`);
}
function set(o, by, kind, more) { drop(o); o.order = { kind, by: by.id }; o.brain.task = { kind, at: o.brain.m.time, ...more }; }
/** Back to what they were doing. */
export function drop(o) { o.order = null; if (o.brain) Object.assign(o.brain, { task: null, way: null, wayTo: null, noWay: 0, watch: [] }); }
/** Who gave an order can't be out, and once the alarm chirps the defenders have something better to do. */
export function stepOrders(m) { for (const o of m.fighters) if (o.order) { const by = m.fighters[o.order.by]; if (!o.alive || !o.bot || !by?.alive || by.bot) drop(o); } }
export const forget = (m, team) => { for (const o of m.team(team)) if (o.order) drop(o); };

/** The floor closest to what they look at, not above it. */
function standAt(m, p) { const w = m.world, i = w.stand(p.x, p.z, w.floorAt(p.x, p.z, p.y)); return i < 0 ? null : w.spot(i); }
/** Room for a few people around a spot, all within sight of it. */
function spread(m, p, n) {
  const list = [p], w = m.world; for (const r of [1.2, 2, 2.8]) for (let k = 0; k < 8 && list.length < n; k++) { const a = (k / 8) * 2 * Math.PI + r, i = w.stand(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, p.y); if (i < 0) continue; const q = w.spot(i); if (Math.abs(q.y - p.y) < 0.4 && list.every((o) => apart(o, q) > 1) && w.clear({ ...p, y: p.y + 1 }, { ...q, y: q.y + 1 })) list.push(q); } return list;
}
/** Who opens it and from which side, or { no: why not }. */
function breach(m, a, bots) {
  const w = m.world, o = opening(m, a, true), wall = !o && a.hit?.kind === 'wall' && a.hit.wall.kind === 'wall' && a.hit.wall.soft ? a.hit.wall : null; if (!o && !wall) return null;
  const x = (o ?? wall).axis === 'x', at = (o ?? wall).at, t = (o ?? wall).t ?? 0.12, u = o ? (o.a + o.b) / 2 : x ? a.at.x : a.at.z, y = (o ?? wall).y ?? 0, side = Math.sign((x ? a.from.z : a.from.x) - at) || 1, wide = o ? (o.b - o.a) / 2 : 0.5;
  const place = (along, out) => { const q = x ? { x: u + along, z: at + out } : { x: at + out, z: u + along }, i = w.stand(q.x, q.z, y); if (i < 0) return null; const s = w.spot(i); return ((x ? s.z : s.x) - at) * out > 0 && Math.hypot(s.x - q.x, s.z - q.z) < 1 ? s : null; }, front = place(0, side * (t / 2 + 0.8)); if (!front) return { no: 'Nobody can get to that side of it' };
  const has = (f, ...l) => l.includes(f.gadget) && f.gadgets > 0, near = [...bots].sort((p, q) => apart(p, front) - apart(q, front)); let crew = near.slice(0, CALL.crew);
  if (wall) { const lead = near.find((f) => has(f, 'charge')) ?? (a.hit.cell === 1 ? near.find((f) => has(f, 'ram')) : null); if (!lead) return { no: 'Nobody has a charge or a ram for that wall' }; crew = [lead, ...near.filter((f) => f !== lead)].slice(0, CALL.crew); }
  else if (o.type !== 'window') { const lead = near.find((f) => has(f, 'ram', 'spreader') && apart(f, front) < 9); if (lead) crew = [lead, ...near.filter((f) => f !== lead)].slice(0, CALL.crew); }
  const back = (k) => place(k * (wide + 0.65), side * (t / 2 + 0.55)), beside = back(1) ?? back(-1) ?? place(0, side * (t / 2 + 1.9)) ?? front, far = [[-0.7, 2], [0.9, 1.5], [0, 1.1], [0, 0.8]].map(([along, out]) => place(along, -side * (t / 2 + out))).filter(Boolean); if (!far.length) return { no: 'There is no room behind it' };
  return { o, wall, along: wall ? u - wall.from : 0, side, crew, front, beside, inside: [far[0], far[1] ?? far[0]], mid: { x: x ? u : at, y: y + (o?.type === 'window' ? 1.5 : 1.3), z: x ? at : u }, step: 'stack', at: m.time, since: m.time };
}

// ---------- What a bot does about it ----------
/** Returns where to go, null to stay put, or undefined without an order. */
export function obey(b, k) {
  const { f, m, task } = b; if (!task || f.rope || JOBS.has(f.busy?.kind)) return undefined; if (f.team === 'attack' && b.phase === 'enter' && roomAt(f.x, f.z, f.y)) b.phase = 'inside';
  const c = m.charges.find((q) => q.team === f.team && Math.hypot(q.x - f.x, q.z - f.z) < 3.6 && Math.abs(q.wall.y - f.y) < 1.5); if (c) { const l = Math.hypot(f.x - c.x, f.z - c.z) || 1; b.want = { x: c.x, y: c.y, z: c.z }; return b.free(c.x + ((f.x - c.x) / l) * 4.4, c.z + ((f.z - c.z) / l) * 4.4, f.y); }
  const to = task.kind === 'follow' ? follow(b, k) : task.kind === 'hold' ? hold(b, k) : through(b, k);
  if (to && b.noWay > m.time) { if ((task.lost ??= m.time) < m.time - CALL.lost) { const by = m.fighters[f.order.by]; m.emit('ordered', { f: by, kind: task.kind, text: `${f.name} can't get there`, ok: false }); drop(f); return null; } } else if (!to || b.way) task.lost = undefined;
  return to;
}
function follow(b, k) {
  const { f, m, task } = b, by = m.fighters[f.order.by], d = apart(by, f), row = m.team(f.team, true).filter((o) => o.order?.kind === 'follow' && o.order.by === by.id).indexOf(f);
  if (by.rope || by.vault || by.air) return d > 6 && !by.rope ? task.to ?? null : null; // wait until they are on their feet again
  k.crouch = by.low > 0.5 && d < 6; k.quiet = by.input.quiet && d < 7; if (d < 0.95 && by.pace > 0.4) { const l = Math.hypot(f.x - by.x, f.z - by.z) || 1; return b.free(f.x + ((f.x - by.x) / l) * 1.3, f.z + ((f.z - by.z) / l) * 1.3, f.y); } // out of their way
  if (!task.to || apart(task.to, by) > 0.9) task.to = { x: by.x, y: by.y, z: by.z }; k.run = !k.crouch && !k.quiet && (d > 6 || (by.running && d > 3)); const near = CALL.near + Math.max(0, row) * CALL.gap;
  return d > near + (b.moving || task.going ? 0 : 0.7) || !m.world.clear(f.eye, by.chest) ? ((task.going = true), task.to) : ((task.going = false), null);
}
function hold(b, k) { const { f, m, task } = b; if (task.until < m.time) { drop(f); return null; } const d = apart(task.spot, f); if (d > 0.6) { k.run = d > 7; return task.spot; } k.crouch = b.crouchy ??= m.random() < 0.55; return null; }
/** Two of them line up, one opens it, both go in and stay there for a moment. */
function through(b, k) {
  const { f, m, task } = b, p = task.plan, { o, wall } = p, crew = p.crew.filter((q) => q.alive && q.brain?.task?.plan === p), first = crew[0] === f, my = first ? p.front : p.beside; if (m.time - p.at > CALL.give) { drop(f); return null; }
  const go = (step) => { p.step = step; p.since = m.time; }, keen = { ...p.mid, keen: true }, facing = Math.abs(gap(b.yaw, toYaw(p.mid.x - f.x, p.mid.z - f.z))) < 0.15, shut = o ? (o.door && !o.door.open) || m.world.boarded(o) : !p.blown;
  if (p.step === 'stack') {
    if (first && apart(my, f) < 0.6) { p.ready ??= m.time; const mate = crew[1]; if (m.phase === 'action' || f.team === 'defend') if (!mate || apart(p.beside, mate) < 0.9 || m.time - p.ready > CALL.stack) go('open'); }
    if (apart(my, f) > 0.5) { k.run = apart(my, f) > 7; return my; } b.want = keen; k.crouch = !first; return null;
  }
  if (p.step === 'open') {
    if (!shut) { go('in'); return p.inside[p.crew.indexOf(f) ? 1 : 0]; } if (m.time - p.since > 25) { drop(f); return null; } if (!first) { if (apart(my, f) > 0.7) return my; b.want = keen; k.crouch = true; return null; }
    if (wall && p.placed && !f.busy) { if (!m.charges.some((c) => c.by === f)) p.blown = true; return null; }
    if (f.busy || f.kick) { b.want = keen; if (wall && f.busy?.kind === 'charge') p.placed = f.busy.t > f.busy.time - 0.1; if (wall && f.busy?.kind === 'ram') p.blown = f.busy.t > f.busy.time - 0.1; return null; }
    if (apart(my, f) > 0.45) return my; b.want = keen; if (!facing) return null;
    const tool = f.gadgets > 0 && !f.was.gadget && (wall ? (f.gadget === 'charge' ? m.chargeSpot(f) : m.ramSpot(f)) : (f.gadget === 'ram' && m.ramSpot(f)) || (f.gadget === 'spreader' && m.prySpot(f))); if (tool) k.gadget = true; else if (!wall && f.melee <= 0 && !f.was.melee) k.melee = true; return null;
  }
  const to = p.inside[p.crew.indexOf(f) ? 1 : 0]; if (apart(to, f) > 0.7) return to; b.task = { kind: 'hold', at: m.time, spot: to, until: m.time + CALL.inside }; f.order = { ...f.order, kind: 'hold' }; return null;
}
