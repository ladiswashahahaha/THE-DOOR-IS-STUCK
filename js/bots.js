// The bots. They get the same body, guns and gadgets as you, only see what is in front of them, need time to react and
// have to turn before they can shoot. What they'd press comes out as the same input the player gives. No graphics here.
import { TRAPS, satchelOf, screenSpot } from './traps.js';
import { weak } from './acts.js';
import { roomAt, siteAt } from './map.js';
import { DOOR, DUCK, VAULT } from './world.js';
import { rescue } from './bleed.js';
import { obey } from './orders.js';
import { attackGoal, defendGoal, foes, inLine, insideGoal } from './modes.js';

const gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, ((a.y ?? 0) - (b.y ?? 0)) * 1.4); // as match.js counts it
const toYaw = (dx, dz) => Math.atan2(-dx, -dz);
const still = { x: 0, z: 0, run: false, crouch: false, prone: false, quiet: false, lean: 0, fire: false, aim: false, reload: false, use: false, melee: false, gadget: false, swap: false, vault: false };

/** Hands out the jobs at the start of a round. */
export function planRound(m) {
  const { brief, random } = m, shuffle = (l) => [...l].sort(() => random() - 0.5);
  // two at each site and one who walks about. Whoever starts at a site keeps it.
  const defenders = m.team('defend'), used = [new Set([m.seat]), new Set([m.seat])];
  defenders.forEach((f, k) => {
    if (!f.bot) return; const own = f.home === 2 ? -1 : f.home, roams = own < 0, s = brief.sites[roams ? 0 : own], spots = roams ? brief.roam : s.anchors, taken = used[Math.max(0, own)];
    const post = roams ? spots[Math.floor(random() * Math.min(5, spots.length))] : shuffle(spots).find((p) => !taken.has(p)) ?? spots[0]; taken.add(post);
    const seals = shuffle(s.seals).filter((w) => !taken.has(w.wall)), seal = roams ? null : seals[0] ?? null; if (seal) taken.add(seal.wall);
    Object.assign(f.brain, { site: roams ? null : own, post, roams, seal });
  });
  // boards over the doorways and windows nearest to what they guard; each closes the ones closest to their own post
  const guards = defenders.filter((f) => f.bot && !f.brain.roams), taken = new Set();
  for (let round = 0; round < 2; round++) for (const f of guards) { const near = brief.sites[f.brain.site].boards.map((id) => m.world.openings[id]).filter((o) => !taken.has(o) && m.world.canBoard(o)).sort((a, b) => far(a, f.brain.post) - far(b, f.brain.post))[0]; if (near && random() < 0.7) { taken.add(near); f.brain.boards.push(near); } }
  guards.forEach((f) => { f.brain.liesDown = f.stats.pellets === 1 && random() < 0.35; });
  // the attackers settle on one of the two, and go in by different ways, some by the balconies
  const goal = (m.target = m.goal?.mode === 'secure' || m.goal?.found ? m.goal.site : Math.floor(random() * 2)), site = m.sites[goal], plan = brief.sites[goal], attackers = m.team('attack').filter((f) => f.bot);
  // whoever starts together goes in together, by a way in near them that nobody else has
  const ways = new Map(), charges = shuffle(plan.charges);
  for (const f of attackers) if (!ways.has(f.gate)) ways.set(f.gate, brief.entries.filter((o) => ![...ways.values()].includes(o)).map((o) => ({ o, far: far(o, f.gate) * 0.55 + 0.6 * far(o, site) + random() * 11 })).sort((a, b) => a.far - b.far)[0].o);
  attackers.forEach((f, k) => { Object.assign(f.brain, { site: goal, entry: ways.get(f.gate), hold: 4 + random() * 7 + (k >> 1) * 9, patience: 0.8 + random() * 1.4, breach: f.gadget === 'charge' ? charges.pop() ?? null : null, spot: plan.anchors[k % plan.anchors.length] }); });
  // one or two of them take a rope to a window upstairs
  const ropes = [...brief.ropes], climbers = shuffle(attackers.filter((f) => !f.brain.breach)).slice(0, Math.min(ropes.length, Math.floor(random() * 3)));
  climbers.forEach((f) => { const o = ropes.map((o) => ({ o, far: far(o, f.gate) * 0.3 + far(o, site) + random() * 12 })).sort((a, b) => a.far - b.far)[0].o; ropes.splice(ropes.indexOf(o), 1); Object.assign(f.brain, { rope: o, other: f.brain.entry, entry: o, hold: 2 + random() * 9 }); });
}

/** The same for one of them, when a bot takes somebody's place halfway. */
export function joinIn(m, f) {
  const { brief, random } = m, near = (list) => [...list].sort((a, b) => far(a, f) - far(b, f))[0], any = (list) => list[Math.floor(random() * list.length)];
  if (f.team === 'attack') { const site = m.target ?? 0; Object.assign(f.brain, { site, entry: near(brief.entries), hold: 0, patience: 0.8 + random() * 1.4, breach: null, spot: any(brief.sites[site].anchors), phase: roomAt(f.x, f.z, f.y) ? 'inside' : 'enter' }); return; }
  const site = m.sites.indexOf(near(m.sites)); Object.assign(f.brain, { site, roams: false, seal: null, post: any(brief.sites[site].anchors) });
}

export class Brain {
  constructor(f, m) {
    Object.assign(this, { f, m, yaw: f.yaw, pitch: 0, foe: null, seen: 0, lost: 9, last: null, look: null, lookWait: 0, think: m.random() * 0.12, way: null, wayTo: null, wayWait: 0, err: [0, 0], errTo: [0, 0], errWait: 0, burst: 0, rest: 0, stuck: 0, at: { x: f.x, y: f.y, z: f.z }, side: 1, sideWait: 0, watch: [], phase: 'enter', pause: 0, done: new Set(), boards: [], press: {} });
  }
  get skill() { return this.m.skill; }
  /** The nearest person on the other team, if this bot always knows where people are. Not other bots: a team without people against it has to look and listen. */
  get prey() { const { f, m } = this; if (!this.skill.knows) return null; let best = null; for (const o of m.fighters) if (!o.bot && o.alive && foes(o, f) && !m.arriving(o) && (!best || far(o, f) < far(best, f))) best = o; return best; }
  /** Somebody shot it: that tells it roughly where from. */
  hit(by) { if (!this.foe) { this.last = { x: by.x, y: by.y, z: by.z, at: this.m.time }; this.alarm = 2.5; } }

  step(dt) {
    const { f, m } = this, k = { ...still };
    this.think -= dt; this.wayWait -= dt; this.pause -= dt; this.alarm = Math.max(0, (this.alarm ?? 0) - dt);
    if (this.think <= 0) { this.think = 0.1 + m.random() * 0.05; if (m.phase !== 'prep') { this.sense(); this.listen(); this.track(); } }
    if (this.foe && this.sees) { this.seen += dt * (this.clearly ?? 1); this.lost = 0; this.last = { x: this.foe.x, y: this.foe.y, z: this.foe.z, at: m.time }; } else { this.seen = Math.max(0, this.seen - dt * 0.7); this.lost += dt; if (this.lost > this.skill.keep) this.foe = null; }
    let goal = null; this.want = null; this.moving = false; // go() says whether it is walking. want: where to look
    let task; if (m.phase === 'prep') goal = f.team === 'defend' ? this.swat(k, dt) ? null : (task = obey(this, k)) !== undefined ? task : this.settleIn(k) : null;
    else { const help = rescue(this, k); goal = help !== undefined ? help : (task = obey(this, k)) !== undefined ? task : f.team === 'attack' ? this.attack(k) : this.defend(k); }
    if (this.foe && (this.sees || this.lost < 0.6)) this.fight(k, dt, goal); else { this.burst = 0; if (goal) this.go(goal, k, dt); this.idle(k); }
    if (f.rope && this.foe && this.sees) k.x = k.z = 0; // hold still to shoot
    if (!this.moving && !f.rope && !f.busy && !f.flat && !k.prone && !k.use) k.lean = this.peek();
    this.gear(k); k.torch = this.torch(k, dt);
    if (k.vault || k.melee || k.use || k.run || (this.way?.[0]?.via && this.moving) || (f.team === 'attack' && this.moving)) k.prone = false;
    this.steer(dt, k);
    this.unstick(dt, k);
    return { ...k, yaw: this.yaw, pitch: this.pitch };
  }

  // ---------- Senses ----------
  sense() {
    const { f, m } = this, e = f.eye, d = f.look(); let best = null, near = Infinity;
    if (f.stun <= 0.4) for (const o of m.fighters) {
      if (!o.alive || !foes(o, f)) continue;
      const dx = o.x - e.x, dz = o.z - e.z, dist = Math.hypot(dx, dz), front = (dx * d.x + dz * d.z) / (dist || 1);
      if (front < (dist < 2.2 ? -0.2 : 0.35) && o !== this.foe) continue;
      if (dist > 34 || (dist > 5 && m.arriving(o))) continue;
      if (!m.sees(e, o.chest) && !m.sees(e, o.eye)) continue;
      const reach = this.skill.knows && !o.bot ? 40 : m.seenFrom(o, e) * (o === this.foe ? 1.4 : 1); if (dist > reach) continue; o.dim = Math.max(0.5, Math.min(1, 1.35 - dist / reach)); // people in the dark are hard to make out
      const score = dist * (o === this.foe ? 0.7 : 1); if (score < near) { near = score; best = o; }
    }
    this.sees = !!best; this.clearly = best?.dim ?? 1;
    if (!best && !this.foe && f.stun <= 0.4) this.beams(e, d);
    if (best) { if (best !== this.foe) { this.foe = best; this.seen = this.lost < 2 ? this.seen * 0.5 : 0; this.aimHead = m.random() < this.skill.head; } m.tell(f.team, best); }
  }
  /** Yeezy: no need to see or hear people. The gun is already on the spot where their head will appear. */
  track() {
    const { f, m, prey: p } = this; if (!p || this.foe) return;
    this.last = { x: p.x, y: p.eye.y - 1.35, z: p.z, at: Math.max(this.last?.at ?? 0, m.time - 2.6) }; // an old sighting, so that nobody throws grenades at a wall
    if (far(p, f) < 11) this.alarm = Math.max(this.alarm, 0.3);
  }
  /** A patch of light moving over a wall gives away whoever holds the flashlight. */
  beams(e, d) {
    const { f, m } = this; if (this.last && m.time - this.last.at < 0.8) return;
    for (const o of m.fighters) {
      const p = o.spot; if (!p || !o.alive || !foes(o, f)) continue; const x = p.x - e.x, z = p.z - e.z, l = Math.hypot(x, z); if (l > 9 || Math.abs(p.y - e.y) > 2.5 || (l > 1 && (x * d.x + z * d.z) / l < 0.3) || !m.world.clear(e, p)) continue;
      const off = 0.15 * Math.hypot(o.x - f.x, o.z - f.z); this.last = { x: o.x + (m.random() - 0.5) * off, y: o.y, z: o.z + (m.random() - 0.5) * off, at: m.time - 0.5, heard: true }; this.alarm = Math.max(this.alarm, 1.6); return;
    }
  }
  /** On to search and to fight, off to lie in wait: the beam shows them the room, and shows the room where they are. */
  torch(k, dt) {
    const { f, m } = this; this.torchWait = (this.torchWait ?? 0) - dt; if (this.torchWait > 0) return f.light; let on = false;
    if (f.stun > 0.6) on = f.light;
    else if (this.foe && this.lost < 1.5) on = true;
    else if (f.glow > 0.55) on = false;
    else if (m.phase === 'prep') on = f.team === 'defend' && (this.moving || !!f.busy);
    else if (f.busy) on = true;
    else if (m.quick) on = this.moving && (this.alarm > 0.5 || f.id % 4 < 2); // both teams alike
    else if (f.team === 'attack') on = this.phase === 'inside' && !m.device && !(k.quiet && f.id % 2);
    else on = this.alarm > 0.5 || (this.moving && this.roams);
    if (on !== f.light) this.torchWait = 0.7 + m.random() * 0.8; return on;
  }
  listen() {
    const { f, m } = this;
    for (const n of m.noises) {
      if (n.team === f.team || n.heard?.has(this) || m.time - n.at > 0.4) continue;
      const d = Math.hypot(n.x - f.x, n.z - f.z, (n.y - f.y) * 2.2); if (d > n.r * this.skill.hears || f.stun > 0) continue;
      (n.heard ??= new Set()).add(this);
      if (!this.foe && (!this.last || m.time - this.last.at > 0.8)) { const off = d * 0.12; this.last = { x: n.x + (m.random() - 0.5) * off, y: n.y, z: n.z + (m.random() - 0.5) * off, at: m.time - 0.5, heard: true }; if (d < 9) this.alarm = Math.max(this.alarm, 1.8); }
    }
    if (!this.foe) for (const [o, s] of m.known[f.team]) if (o.alive && m.time - s.at < 1.5 && far(s, f) < 11 && (!this.last || s.at > this.last.at + 0.3)) this.last = { ...s };
  }

  /** A drone on the floor during the setup gets shot, once somebody notices it. */
  swat(k, dt) {
    const { f, m } = this, d = m.drones.find((o) => o.alive && Math.hypot(o.x - f.x, o.z - f.z) < 5.5 && m.world.clear(f.eye, { x: o.x, y: o.y + 0.1, z: o.z })); if (!d || f.busy) { this.noticed = Math.max(0, (this.noticed ?? 0) - dt); return false; }
    if ((this.noticed = (this.noticed ?? 0) + dt) < 1.8 + this.skill.react * 4) return false;
    const off = 0.35 * Math.max(0, 1 - (d.pace < 0.5 ? 0.6 : 0)), at = { x: d.x + (this.err[0] * 6) * off * 3, z: d.z + (this.err[1] * 6) * off * 3, y: d.y + 0.08 }; this.want = { ...at, keen: true }; k.aim = true; if (Math.abs(gap(this.yaw, toYaw(at.x - f.x, at.z - f.z))) < 0.05 && Math.floor(m.time * 2) !== Math.floor((m.time - dt) * 2)) k.fire = m.random() < 0.6; return true;
  }

  // ---------- Jobs ----------
  settleIn(k) {
    const { f, m, seal } = this;
    if (f.gadget === 'wedge' && f.gadgets > 0 && (this.wedgeTry = (this.wedgeTry ?? 0) + 1) < 700) { // shut doors near the site first
      const site = m.sites[this.site] ?? [...m.sites].sort((a, b) => far(a, f) - far(b, f))[0], o = m.world.doors.filter((d) => !d.open && !d.wedged && !this.done.has(d.id)).map((d) => d.opening).sort((a, b) => far(a, site) - far(b, site))[0];
      if (o && far(o, site) < 10) {
        const x = o.axis === 'x', s = Math.sign(x ? site.z - o.at : site.x - o.at) || 1, p = this.free(x ? o.x : o.at + s * 0.85, x ? o.at + s * 0.85 : o.z, o.y);
        if (far(p, f) > 0.5) return p;
        this.want = { x: o.x, z: o.z, y: o.y + 1.2, keen: true }; if (!f.busy && !f.was.gadget && Math.abs(gap(this.yaw, toYaw(o.x - f.x, o.z - f.z))) < 0.2) k.gadget = true; return null;
      }
    }
    if (seal && f.plates > 0) {
      const w = m.world.walls[seal.wall], x = w.axis === 'x', at = w.from + seal.along, p = seal.inside;
      if (!m.world.canReinforce(w, seal.along) || (this.sealTry = (this.sealTry ?? 0) + (f.busy ? 0 : 1)) > 600) { this.seal = null; return this.post; }
      const wall = x ? { x: at, z: w.at } : { x: w.at, z: at };
      if (Math.hypot(p.x - f.x, p.z - f.z) < 0.5 && Math.abs(f.y - p.y) < 1) { this.want = { ...wall, y: f.y + 1.4, keen: true }; if (f.busy || Math.abs(gap(this.yaw, toYaw(wall.x - f.x, wall.z - f.z))) < 0.15) k.use = true; return null; }
      return p;
    }
    const o = this.boards[0]; if (o) { // from the side they are guarding
      if (!m.world.canBoard(o) || (this.boardTry = (this.boardTry ?? 0) + 1) > 420) { this.boards.shift(); this.boardTry = 0; return this.post; }
      const x = o.axis === 'x', s = Math.sign((x ? this.post.z : this.post.x) - o.at) || 1, off = o.t / 2 + 0.75, p = this.free(x ? o.x : o.at + s * off, x ? o.at + s * off : o.z, o.y); if (o.ext && !roomAt(p.x, p.z, p.y)) { this.boards.shift(); return this.post; }
      if (Math.hypot(p.x - f.x, p.z - f.z) > 0.35 || Math.abs(p.y - f.y) > 1) return p; this.want = { x: o.x, z: o.z, y: o.y + 1.35, keen: true }; if (f.busy || Math.abs(gap(this.yaw, toYaw(o.x - f.x, o.z - f.z))) < 0.12) k.use = f.busy?.kind === 'board' || m.offer(f)?.kind === 'board'; return null;
    }
    return this.post;
  }
  free(x, z, y) { const w = this.m.world, s = w.stand(x, z, y); return s < 0 ? { x, z, y } : w.spot(s); }
  defend(k) {
    const { f, m, post } = this, v = m.device;
    if (v) { // it is chirping: the nearest one takes the battery out, the rest look after them
      const mates = m.team('defend', true), busy = mates.find((o) => o.busy?.kind === 'defuse'), first = busy ?? mates.filter((o) => o.bot).sort((a, b) => far(a, v) - far(b, v))[0], d = far(v, f);
      if (first === f) { if (d > 0.95) { this.want = d < 4 ? { x: v.x, z: v.z, y: v.y + 0.8 } : null; return v; } this.want = { x: v.x, z: v.z, y: v.y + 0.1 }; k.use = true; k.crouch = true; return null; }
      if (d > 5) return v;
      this.cover ??= this.free(...(() => { const a = m.brief.sites[m.sites.indexOf(v.site)].anchors, p = a[f.id % a.length]; return [p.x, p.z, p.y]; })()); return far(this.cover, f) > 0.7 ? this.cover : null;
    }
    if (m.goal) { const to = defendGoal(this, k); if (to !== undefined) return to; }
    if (this.last && m.time - this.last.at < 5 && f.hp > 45 && (this.roams || (siteAt(this.last.x, this.last.z, this.last.y) === m.sites[this.site] && this.lost > 3 && f.id % 2))) return far(this.last, f) > (this.prey ? 1.2 : 4) && roomAt(this.last.x, this.last.z, this.last.y) ? this.last : null;
    // two or more of them near the other site? One comes over to help.
    if (!m.goal && !this.roams && !this.moved && !this.foe && f.id % 2 && m.roundTime > 40) { const other = m.sites[1 - this.site], here = m.sites[this.site], seen = [...m.known.defend].filter(([o, s]) => o.alive && m.time - s.at < 6).map(([, s]) => s); if (seen.filter((s) => far(s, other) < 11).length >= 2 && !seen.some((s) => far(s, here) < 11)) { this.moved = true; this.site = 1 - this.site; const a = m.brief.sites[this.site].anchors; this.post = a[Math.floor(m.random() * a.length)]; this.watch = []; } }
    if (this.roams && (this.moveOn ??= m.time + 14 + m.random() * 14) < m.time) { this.moveOn = m.time + 16 + m.random() * 14; const r = m.random() < 0.6 ? m.brief.roam : m.brief.sites[Math.floor(m.random() * m.brief.sites.length)].anchors; this.post = r[Math.floor(m.random() * r.length)]; this.watch = []; }
    if (far(f, post) > 0.6) return this.post;
    if (this.liesDown && this.clearFlat()) k.prone = true; else if (this.crouchy ??= m.random() < 0.55) k.crouch = !this.roams;
    return null;
  }
  /** Can they still see something from the floor? A sofa in front of your nose makes lying down pointless. */
  clearFlat() { const { f, m } = this, at = Math.floor(m.time); if (this.flatAt === at) return this.flatOk; this.flatAt = at; const y = f.y + 0.36, d = f.look(), hit = m.world.ray(f.x, y, f.z, d.x, 0, d.z, 2.2); return (this.flatOk = f.flat > 0.5 ? !hit || hit.t > 0.9 : !hit); }
  attack(k) {
    const { f, m, spot } = this, v = m.device, left = m.clock, room = roomAt(f.x, f.z, f.y);
    if (this.phase === 'enter' && room) { this.phase = 'inside'; this.pause = 0.5 + m.random(); }
    if (m.follow) { const to = m.follow(this, k); if (to !== undefined) return to; } // a mission somebody else leads
    if (m.goal) { const to = attackGoal(this, k); if (to !== undefined) return to; }
    if (f.rope && !this.rope) { k.z = 1; return null; } // no way in up here: down again
    if (v && !f.rope) { // it is chirping: stay near it, out of sight, and look at it now and then
      this.phase = 'inside'; if (this.guard !== v) { this.guard = v; const a = m.brief.sites[m.sites.indexOf(v.site)].anchors.filter((p) => far(p, v) > 1.4); this.cover = a[f.id % a.length] ?? spot; this.watch = []; }
      const thief = m.team('defend', true).find((o) => o.busy?.kind === 'defuse'); if (thief && far(f, v) < 14) { this.last = { x: v.x, y: v.y, z: v.z, at: m.time }; if (!this.sees) { k.run = true; return v; } } // that sound means somebody is at it
      return far(this.cover, f) > 0.7 ? this.cover : null;
    }
    if (room && room !== this.room) { this.room = room; if (left > 60) this.pause = Math.max(this.pause, this.patience * (0.6 + m.random())); } // stop and listen in every room
    if (this.last && this.lost > 1.2 && m.time - this.last.at < 2.5 && left > 60 && this.pause <= 0 && far(this.last, f) < 9 && !this.done.has(this.last.at)) { this.pause = 0.9 + m.random() * 1.2; this.done.add(this.last.at); }
    if (this.phase === 'enter') {
      const o = this.entry, p = o.stage;
      if (f.rope) return this.climb(k);
      if (!this.staged) { const d = far(p, f); if (d < 0.8) this.staged = m.time; k.run = d > 6; return p; }
      if (m.time - this.staged < this.hold && left > 120) { this.want = { x: o.x, z: o.z, y: o.y + 1.3 }; k.crouch = o.type !== 'window'; return null; }
      if (this.rope) return this.climb(k);
      return spot;
    }
    if (this.breach && f.gadgets > 0 && left > 45) { // the wall next to the room, and then stand back
      const b = this.breach, w = m.world.walls[b.wall], p = b.outside, at = w.from + b.along;
      if (far(p, f) > 0.5) return p;
      this.want = { x: w.axis === 'x' ? at : w.at, z: w.axis === 'x' ? w.at : at, y: p.y + 1.25, keen: true };
      if (Math.abs(gap(this.yaw, toYaw(this.want.x - f.x, this.want.z - f.z))) < 0.15) { if (m.chargeSpot(f)) { if (!f.busy && !f.was.gadget) k.gadget = true; } else this.breach = null; }
      if ((this.breachTry = (this.breachTry ?? 0) + 1) > 400) this.breach = null;
      this.backed = m.time + 3.2;
      return null;
    }
    const near = m.charges.find((c) => Math.hypot(c.x - f.x, c.z - f.z) < 3.4 && Math.abs(c.wall.y - f.y) < 1.5);
    if (near) { const l = Math.hypot(f.x - near.x, f.z - near.z) || 1; this.want = { x: near.x, z: near.z, y: near.y }; return this.free(near.x + ((f.x - near.x) / l) * 4, near.z + ((f.z - near.z) / l) * 4, f.y); }
    if (this.backed > m.time) return null;
    if (this.pause > 0 && !f.busy) return null;
    if (m.goal) return insideGoal(this, k);
    const site = m.sites[this.site], here = siteAt(f.x, f.z, f.y) === site;
    if (here) { // whoever is nearest to their own corner puts it down, the others cover
      const inside = m.team('attack', true).filter((o) => siteAt(o.x, o.z, o.y) === site), busy = inside.find((o) => o.busy?.kind === 'plant'), first = busy ?? inside.filter((o) => o.bot).sort((a, b) => far(a, a.brain.spot) - far(b, b.brain.spot))[0];
      if (first === f && (far(f, spot) < 0.6 || left < 14)) { if (!f.busy && this.foe) return null; k.use = true; k.crouch = true; this.want = { x: site.x, z: site.z, y: f.y + 1.1 }; return null; }
    }
    return far(spot, f) > 0.6 ? spot : null;
  }

  /** Onto the wall, up to the window, a look, and in. */
  climb(k) {
    const { f, m, rope: o } = this, r = f.rope, w = m.world.openings[o.id], x = w.axis === 'x'; this.moving = false; this.want = { x: o.x, z: o.z, y: o.y + 1.35, keen: true };
    if ((this.climbed ??= m.time + 24) < m.time) { this.rope = null; this.entry = this.other; this.staged = 0; return null; }
    if (!r) { const u = x ? f.x : f.z, p = { x: x ? u : w.at, z: x ? w.at : u }; if (f.busy?.kind !== 'rope' && far(o.stage, f) > 0.5) return o.stage; this.want = { ...p, y: f.y + 1.5, keen: true }; k.use = f.busy?.kind === 'rope' || (Math.abs(gap(this.yaw, toYaw(p.x - f.x, p.z - f.z))) < 0.3 && !f.was.use); return null; }
    const off = (x ? o.x : o.z) - r.u, up = Math.min(o.y, r.hi) - f.y, turn = x ? Math.cos(this.yaw) : -Math.sin(this.yaw);
    if (Math.abs(up) > 0.06) { k.z = -Math.sign(up); k.quiet = Math.abs(up) < 1.2; } if (Math.abs(off) > 0.12 && f.y > r.lo + 0.3) k.x = Math.sign(off) * Math.sign(turn || 1);
    if (k.x || k.z) return null;
    if (m.world.boarded(w)) { k.melee = f.melee <= 0 && !f.was.melee; return null; }
    if ((this.hung ??= m.time + 0.5 + m.random() * 2.5) < m.time) k.vault = !f.was.vault;
    return null;
  }

  // ---------- Fighting ----------
  fight(k, dt, goal) {
    const { f, m, foe, skill } = this, dist = Math.hypot(foe.x - f.x, foe.y - f.y, foe.z - f.z), aimAt = this.sees ? (m.behind(foe, f) ? { x: foe.x, y: foe.y + (foe.low > 0.5 ? 0.75 : 0.42), z: foe.z } : this.aimHead ? foe.eye : { ...foe.chest, y: foe.chest.y - skill.low * (1 - 0.5 * foe.low) * (1 - foe.flat) }) : { ...this.last, y: this.last.y + 1.25 };
    this.want = { ...aimAt, keen: true, foe: true };
    k.aim = dist > 3 && f.stats.pellets === 1;
    this.sideWait -= dt; if (this.sideWait <= 0) { this.sideWait = 0.5 + m.random() * 1.1; this.side = m.random() < 0.35 ? 0 : m.random() < 0.5 ? -1 : 1; this.ducks = m.random() < 0.25; }
    k.x = this.side * 0.8; k.crouch = this.ducks; if (f.flat > 0.3 && this.sees && this.liesDown) { k.prone = true; k.x = 0; }
    if (f.stats.pellets > 1 && dist > 7) k.z = -1; // a shotgun wants to be close
    if (['plant', 'defuse', 'free'].includes(f.busy?.kind) && (!this.sees || f.busy.t > f.busy.time * 0.7)) { k.use = true; k.x = 0; k.crouch = true; return; }
    this.rest -= dt;
    const on = Math.hypot(gap(this.yaw, this.aimYaw ?? 0), this.pitch - (this.aimPitch ?? 0));
    const calm = (m.quick ? 0.9 : (f.team === 'defend') !== !!m.device ? 0.85 : 0.95) * (f.pace > 1 ? 1.3 : 0.8) * (foe.pace > 0.6 ? 0.85 : 1.35); // whoever waits sees whoever walks first
    const ready = this.seen > skill.react * calm * (1 + dist / 30) && this.rest <= 0 && f.stun <= 0.4;
    if (ready && on < 0.03 + 0.28 / Math.max(1, dist) && (this.sees || (this.lost < 0.6 && m.random() < skill.walls)) && !inLine(m, f, foe)) {
      const g = f.stats; k.fire = g.auto || !f.was.fire;
      if (k.fire && f.wait <= 0) { this.burst++; if (g.auto ? this.burst > (dist < 6 ? 9 : 4) + m.random() * 3 : m.random() < 0.3) { this.burst = 0; this.rest = (0.18 + m.random() * 0.35) * skill.rest; } }
    }
    void goal;
  }
  idle(k) {
    const { f, m } = this, g = f.guns[f.gun];
    if (g.ammo < f.stats.clip * 0.45 && g.spare && f.reload <= 0) k.reload = !f.was.reload;
    if (f.gun === 1 && !f.guard && f.guns[0].spare + f.guns[0].ammo > 0 && !f.was.swap) k.swap = true;
    if (this.want) return;
    // heard or saw something? Look there. Otherwise keep an eye on the ways in.
    if (this.last && m.time - this.last.at < 4 && (this.alarm > 0 || !this.moving)) { this.want = { ...this.last, y: this.last.y + 1.35 }; k.aim = !this.moving && f.stats.pellets === 1; return; }
    if (this.moving) return;
    if (this.glance?.until > m.time) { this.want = this.glance; return; } // somebody marked it
    if (!this.watch.length || far(this.watchedFrom, f) > 1) this.findWatch();
    this.lookWait -= 1 / 60;
    if (this.lookWait <= 0 || !this.look) { this.lookWait = 1.4 + m.random() * 3; this.look = this.watch[Math.floor(m.random() ** 1.6 * this.watch.length)] ?? null; }
    if (this.look) this.want = this.look;
  }
  /** Round a corner with as little of themselves as possible: -1, 1, or 0 when it wouldn't help. */
  peek() {
    const { f, m } = this, at = this.foe && this.sees ? this.foe.eye : this.want && !this.want.keen ? this.want : null; if (!at) return this.foe ? this.leans ?? 0 : 0;
    if (m.time < (this.leanAt ?? 0)) return this.leans ?? 0; this.leanAt = m.time + 0.35 + m.random() * 0.3; this.leans = 0;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), y = f.y + 1.62 - 0.62 * f.low, put = (k, h) => ({ x: f.x + c * k, y: h, z: f.z - s * k }), far = Math.hypot(at.x - f.x, at.z - f.z), k2 = 1 - Math.min(0.3, 0.3 / (far || 1)); if (far < 1.2) return 0;
    const to = (p) => ({ x: p.x + (at.x - p.x) * k2, y: p.y + (at.y - p.y) * k2, z: p.z + (at.z - p.z) * k2 }), clear = (p) => m.world.clear(p, to(p)), body = f.y + 1.2 - 0.45 * f.low;
    for (const side of m.random() < 0.5 ? [1, -1] : [-1, 1]) { const head = put(side * 0.36, y - 0.07); if (m.world.clear(put(0, y), head) && clear(head) && !clear(put(-side * 0.16, body))) return (this.leans = side); }
    return 0;
  }
  /** Doorways, windows and holes it can see from here, the nearest first. */
  findWatch() {
    const { f, m } = this, e = f.eye; this.watchedFrom = { x: f.x, y: f.y, z: f.z };
    const spots = [...m.world.openings.filter((o) => o.type !== 'slot').map((o) => ({ x: o.x, y: o.y + 1.35, z: o.z })), ...m.world.stairs.flatMap((s) => { const e = s.up === 'e' || s.up === 'w', head = s.up === 'e' ? s.x1 : s.up === 'w' ? s.x0 : s.up === 's' ? s.z1 : s.z0, foot = s.up === 'e' ? s.x0 : s.up === 'w' ? s.x1 : s.up === 's' ? s.z0 : s.z1; return [[head, s.y + 4], [foot, s.y + 1.3]].map(([u, y]) => (e ? { x: u, y, z: (s.z0 + s.z1) / 2 } : { x: (s.x0 + s.x1) / 2, y, z: u })); })];
    this.watch = spots.map((o) => ({ ...o, far: Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z) })).filter((p) => { const k = 1 - 0.25 / p.far; return p.far > 0.8 && p.far < 14 && m.world.clear(e, { x: e.x + (p.x - e.x) * k, y: e.y + (p.y - e.y) * k, z: e.z + (p.z - e.z) * k }); }).sort((a, b) => a.far - b.far);
    if (!this.watch.length) { const d = f.look(); this.watch = [{ x: f.x - d.x * 5, y: f.y + 1.4, z: f.z - d.z * 5, far: 5 }]; }
  }
  /** Their remote charge, lying somewhere or still in the air. */
  waiting() { const { f, m } = this; return satchelOf(m, f) ?? m.thrown.find((g) => g.kind === 'satchel' && g.by === f); }
  /** Is somebody they know about close enough to it, and no friend? */
  worthIt() {
    const { f, m } = this, p = satchelOf(m, f), R = TRAPS.satchel.near; if (!p || m.phase !== 'action' || Math.hypot(p.x - f.x, p.z - f.z) < R + 1.2) return false; const by = (q, r) => Math.abs(q.y - p.y) < 1.5 && Math.hypot(q.x - p.x, q.z - p.z) < r;
    return !m.team(f.team, true).some((o) => o !== f && by(o, R + 1)) && [...m.known[f.team]].some(([o, q]) => o.alive && m.time - q.at < 1.5 && by(q, R));
  }
  gear(k) {
    const { f, m } = this;
    const g = f.guns[f.gun];
    if (g.ammo <= 0 && f.reload <= 0) { if (this.foe && f.gun === 0 && f.guns[1].ammo > 0 && !f.was.swap) k.swap = true; else if (g.spare) k.reload = !f.was.reload; else if (!f.was.swap) k.swap = true; }
    if (f.gadget === 'satchel' && this.waiting()) { if (!f.was.gadget && !f.busy && !f.toss && this.worthIt()) k.gadget = true; return; }
    if (f.gadgets <= 0 || f.was.gadget || f.busy) return;
    this.gearWait = (this.gearWait ?? 0) - 1 / 60; if (this.gearWait > 0) return;
    if (f.gadget === 'shield') { // up when they go in or see somebody, away when there is nothing left to shoot with
      const near = m.phase === 'action' && !f.rope && (this.phase === 'inside' || (this.entry && Math.hypot(this.entry.x - f.x, this.entry.z - f.z) < 5)) && f.guns[1].ammo + f.guns[1].spare > 0; if (near !== f.guard) { k.gadget = true; this.gearWait = 1.5; } return;
    }
    const use = () => { k.gadget = true; this.gearWait = 5; };
    if (f.gadget === 'firstaid' && !this.sees && this.lost > 1.5 && m.team(f.team, true).some((o) => o.hp < o.max * 0.55 && far(o, f) < 2.8)) use();
    if (['spikes', 'camera', 'tripwire', 'wire', 'floodlight', 'satchel'].includes(f.gadget) && !this.foe && !k.use) { // next to a way in
      const o = m.world.openings.find((o) => o.type !== 'garage' && o.type !== 'slot' && !this.done.has(o.id) && Math.abs(o.y - f.y) < 1 && Math.hypot(o.x - f.x, o.z - f.z) < (f.gadget === 'satchel' ? 5 : f.gadget === 'floodlight' ? 3.5 : 2.1) && Math.hypot(o.x - f.x, o.z - f.z) > 0.7);
      if (o || (m.phase === 'prep' && m.clock < 3 && f.gadget !== 'satchel')) { if (o) { this.done.add(o.id); if (['tripwire', 'floodlight', 'satchel'].includes(f.gadget) && Math.abs(gap(this.yaw, toYaw(o.x - f.x, o.z - f.z))) > 0.5) { this.done.delete(o.id); this.want = { x: o.x, z: o.z, y: o.y + 0.6, keen: true }; return; } } this.want = o ? { x: o.x, z: o.z, y: o.y + 0.6 } : this.want; use(); }
    }
    if (f.gadget === 'mantlet' && !this.foe && !k.use && !this.moving && roomAt(f.x, f.z, f.y)) { // between them and a way in they are watching
      const o = this.watch.find((p) => p.far > 2.2 && p.far < 9); if (o) { if (Math.abs(gap(this.yaw, toYaw(o.x - f.x, o.z - f.z))) > 0.4) this.want = { x: o.x, z: o.z, y: o.y, keen: true }; else if (screenSpot(m, f)) use(); else this.gearWait = 3; }
    }
    if (f.gadget === 'cutter' && m.phase === 'action' && this.phase === 'inside' && !this.foe && !this.sees && this.last && m.time - this.last.at < 8 && far(this.last, f) < 9) { // somebody is behind this wall: a hole to shoot them through
      const s = m.cutSpot(f), d = f.look(); if (s && (this.last.x - f.x) * d.x + (this.last.z - f.z) * d.z > 1.5) { use(); this.gearWait = 16; }
    }
    if (f.gadget === 'mic' && m.phase === 'action' && this.phase === 'inside' && !this.foe && m.team('defend', true).some((o) => far(o, f) < 9)) { use(); this.gearWait = 14; }
    const facingIt = (p) => Math.abs(gap(this.yaw, toYaw(p.x - f.x, p.z - f.z))) < 0.3;
    if ((f.gadget === 'flash' || f.gadget === 'frag') && m.phase === 'action' && this.phase === 'inside' && this.last && m.time - this.last.at < 1.5 && !this.sees && Math.abs(this.last.y - f.y) < 1.5) { const d = Math.hypot(this.last.x - f.x, this.last.z - f.z); if (d > (f.gadget === 'frag' ? 4.5 : 3) && d < 11 && facingIt(this.last)) { use(); this.gearWait = 9; } }
    if (f.gadget === 'smoke' && m.phase === 'action' && this.phase === 'inside') { const s = m.device ?? m.sites[this.site], d = far(s, f); if ((d > 3 && d < 8 && facingIt(s)) || (this.foe && this.sees && f.hp < f.max * 0.6 && d > 4)) { use(); this.gearWait = 12; } }
    if (f.gadget === 'extinguisher' && m.phase === 'action' && this.last && m.time - this.last.at < 2 && !this.sees && f.hp < f.max * 0.7) { use(); this.gearWait = 10; }
  }

  // ---------- Getting about ----------
  go(goal, k, dt) {
    const { f, m } = this; this.moving = false;
    if (f.vault || (f.busy && f.busy.kind !== 'drag')) return;
    if (!this.way && this.noWay > m.time) return; // there was none a moment ago
    if (!this.way || this.wayWait <= 0 || !this.wayTo || far(goal, this.wayTo) > 0.6) {
      if (this.act && this.way && this.way[0]?.via && this.wayWait > -4) { /* halfway through a door or window: finish that first */ }
      else {
        const e = this.phase === 'enter' && this.staged ? this.entry : null; // its own way in is cheap, the others cost extra
        const what = m.job?.who === this ? m.job.what : [f.x, f.z, goal.x, goal.z, e && f.team === 'attack' ? (x, z, y, i) => (this.edge(x, z, y, i) && Math.hypot(x - e.x, z - e.z, y - e.y) > 1.6 ? 14 : 0) : m.phase === 'prep' ? (x, z, y) => (roomAt(x, z, y) ? 0 : 60) : null, f.y, goal.y ?? 0], way = m.route(this, what);
        if (way === undefined) { if (!this.way) return; } // still being worked out, or somebody else's is: carry on for now
        else {
        this.wayWait = 1.6 + m.random() * 1.2; this.wayTo = { x: what[2], y: what[6], z: what[3] }; this.way = way; if (!way) this.noWay = m.time + 0.7;
        if (this.way?.length > 1 && Math.hypot(this.way[0].x - f.x, this.way[0].z - f.z) < 0.3) this.way.shift();
        this.act = false;
        }
      }
    }
    const p = this.way?.[0]; if (!p) return;
    const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz);
    this.moving = true;
    if (p.via) {
      const o = p.via, x = o.axis === 'x', face = { x: x ? f.x : o.x + (p.x - o.x), z: x ? o.z + (p.z - o.z) : f.z }; this.act = true;
      const past = x ? (f.z - o.at) * (p.z - o.at) > 0 && Math.abs(f.z - o.at) > o.t / 2 + 0.3 : (f.x - o.at) * (p.x - o.at) > 0 && Math.abs(f.x - o.at) > o.t / 2 + 0.3;
      if (past) { this.way.shift(); this.act = false; return; }
      this.want = { x: face.x, z: face.z, y: f.y + 1.3, keen: true };
      const straight = Math.abs(gap(this.yaw, toYaw(face.x - f.x, face.z - f.z))) < 0.2;
      if (m.world.boarded(o)) { if (straight && f.gadget === 'spreader' && f.gadgets > 0 && !this.foe && !f.was.gadget && m.phase === 'action' && m.prySpot(f)) k.gadget = true; else if (straight && f.melee <= 0 && !f.was.melee) k.melee = true; }
      else if (p.kind === VAULT) { if (straight && !f.was.vault) k.vault = true; if (straight && f.was.vault) k.z = -0.4; }
      else if (p.kind === DOOR && o.door && !o.door.open && straight && f.gadget === 'snake' && f.gadgets > 0 && m.phase === 'action' && this.peeked !== o.door && !this.foe) { if (!f.was.gadget && m.snakeSpot(f)) { k.gadget = true; this.peeked = o.door; } else if ((this.peekWait = (this.peekWait ?? 0) + dt) > 2) { this.peeked = o.door; this.peekWait = 0; } } // first a look under it
      else if (p.kind === DOOR && o.door && !o.door.open) { if (straight && ((f.gadget === 'spreader' && !this.foe && m.prySpot(f)) || (f.gadget === 'ram' && m.ramSpot(f))) && f.gadgets > 0 && !f.was.gadget && m.phase === 'action') k.gadget = true; else if (straight && f.melee <= 0 && !f.was.melee) k.melee = true; }
      else this.push(k, dx, dz, d);
      return;
    }
    if (d < (this.way.length > 1 ? 0.3 : 0.25)) { this.way.shift(); if (!this.way.length) this.moving = false; return; }
    if (p.kind === DUCK || !m.world.fits(f.x + (dx / d) * 0.4, f.z + (dz / d) * 0.4, m.world.floorAt(f.x + (dx / d) * 0.4, f.z + (dz / d) * 0.4, f.y), 1.76, 0.2)) k.crouch = true;
    this.push(k, dx, dz, d);
    if (!this.want) { const n = this.way[1] && d < 1.2 ? this.way[1] : p, l = Math.hypot(n.x - f.x, n.z - f.z); this.want = l > 0.4 ? { x: f.x + (n.x - f.x) * (3 / l), z: f.z + (n.z - f.z) * (3 / l), y: f.y + 1.5 + Math.max(-1.6, Math.min(1.6, ((n.y ?? f.y) - f.y) * (3 / l))) } : null; }
    if ((m.phase === 'prep' && (d > 1.2 || this.way.length > 1)) || (f.team === 'defend' && !m.quick && !this.task && (m.device || (!this.roams && d > 2)))) k.run = true;
    if (f.team === 'attack' && !m.quick && !this.task && this.phase === 'inside' && !m.device && m.clock > 45 && !this.foe) k.quiet = this.patience > 1.6; // the patient ones take their time
    if (k.run && Math.abs(gap(this.yaw, toYaw(dx, dz))) > 0.6) k.run = false;
  }
  /** Is this a doorstep: just outside, with a room right next to it? */
  edge(x, z, y, i) { const known = this.m.world.steps; if (!known[i]) known[i] = !roomAt(x, z, y) && !!(roomAt(x + 0.4, z, y) ?? roomAt(x - 0.4, z, y) ?? roomAt(x, z + 0.4, y) ?? roomAt(x, z - 0.4, y)) ? 2 : 1; return known[i] === 2; }
  /** Turns a direction in the world into which keys to hold. */
  push(k, dx, dz, d) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = dx / d, z = dz / d; k.x = x * c - z * s; k.z = x * s + z * c; }
  steer(dt, k) {
    const { f, m, skill, want } = this, e = f.eye; if (!want) return;
    this.errWait -= dt;
    // shots at the body go wide rather than up into the face
    if (this.errWait <= 0) { this.errWait = 0.2 + m.random() * 0.3; const n = want.foe ? skill.miss * (1 + 0.5 * weak(f)) * (1 / (1 + this.seen * skill.settle)) * (1 + (this.foe ? Math.hypot(this.foe.vx, this.foe.vz) * 0.16 : 0)) * (f.stun > 0 ? 6 : 1) * (this.foe?.light && !f.light ? 1.3 : 1) : 0.03; this.errTo = [(m.random() + m.random() - 1) * n * 2, (m.random() + m.random() - 1) * n * (want.foe && !this.aimHead && skill.low ? 0.6 : 1.3)]; }
    for (const i of [0, 1]) this.err[i] += (this.errTo[i] - this.err[i]) * (1 - Math.exp(-8 * dt));
    const dx = want.x - e.x, dz = want.z - e.z, flat = Math.hypot(dx, dz); if (flat < 0.05) return;
    this.aimYaw = toYaw(dx, dz) + this.err[0]; this.aimPitch = Math.atan2(want.y - e.y, flat) + this.err[1];
    const speed = (want.foe ? skill.turn : want.keen ? 6 : 3.6) * dt, turn = gap(this.yaw, this.aimYaw), old = this.yaw;
    const ease = (v) => Math.sign(v) * Math.min(Math.abs(v), speed * Math.min(1, 0.25 + Math.abs(v) * 2.2));
    this.yaw += ease(turn); this.pitch += ease(this.aimPitch - this.pitch);
    if (k.x || k.z) { const a = this.yaw - old, c = Math.cos(a), s = Math.sin(a), x = k.x, z = k.z; if (this.moving && !want.foe) { k.x = x * c - z * s; k.z = x * s + z * c; } }
  }
  unstick(dt, k) {
    const { f, m } = this;
    if (!this.moving || f.busy || this.act || !(k.x || k.z)) { this.stuck = 0; this.at = { x: f.x, z: f.z }; if (this.act) { this.actTime = (this.actTime ?? 0) + dt; if (this.actTime > 8) { this.act = false; this.way = null; this.actTime = 0; } } return; }
    this.actTime = 0;
    if (Math.hypot(f.x - this.at.x, f.z - this.at.z) > 0.35) { this.stuck = 0; this.at = { x: f.x, z: f.z }; return; }
    this.stuck += dt;
    if (this.stuck > 0.8) { k.x = Math.sin(m.time * 5 + f.id); k.z = Math.cos(m.time * 3 + f.id); if (this.stuck > 1.5) { this.way = null; this.stuck = 0; } }
  }
}
