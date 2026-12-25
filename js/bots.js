// The bots. They get the same body, guns and gadgets as you, only see what is in front of them, need time to react and
// have to turn before they can shoot. What they'd press comes out as the same input the player gives. No graphics here.
import { SITES, roomAt } from './map.js';
import { DOOR, DUCK, VAULT } from './world.js';

const gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const toYaw = (dx, dz) => Math.atan2(-dx, -dz);
const still = { x: 0, z: 0, run: false, crouch: false, prone: false, quiet: false, lean: 0, fire: false, aim: false, reload: false, use: false, melee: false, gadget: false, swap: false, vault: false };

/** Hands out the jobs at the start of a round. */
export function planRound(m) {
  const { site, random } = m, shuffle = (l) => [...l].sort(() => random() - 0.5);
  const defenders = m.team('defend').filter((f) => f.bot), anchors = shuffle(site.anchors), roam = shuffle(site.roam), seals = shuffle(site.seal);
  defenders.forEach((f, k) => { const post = k < 3 ? anchors[k] : roam[k - 3]; Object.assign(f.brain, { post: { x: post[0], z: post[1] }, roams: k >= 3, seal: seals[k] ?? null }); });
  // boards over the doorways and windows nearest to what they guard; each closes the ones closest to their own post
  const free = m.world.openings.filter((o) => m.world.canBoard(o)).map((o) => ({ o, far: Math.min(...site.anchors.map((a) => Math.hypot(a[0] - o.x, a[1] - o.z))) })).filter((q) => q.far < 5).sort((a, b) => a.far - b.far).slice(0, 7).map((q) => q.o), taken = new Set();
  for (let round = 0; round < 2; round++) for (const f of defenders) { const p = f.brain.post, o = free.filter((q) => !taken.has(q)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (o && random() < 0.7) { taken.add(o); f.brain.boards.push(o); } }
  defenders.forEach((f) => { f.brain.liesDown = !f.brain.roams && f.stats.pellets === 1 && random() < 0.35; });
  const attackers = m.team('attack').filter((f) => f.bot);
  // a different way in for everyone who can get one
  const ways = m.world.openings.filter((o) => o.ext).map((o) => ({ o, far: Math.hypot(o.x - m.gate.x, o.z - m.gate.z) + 0.6 * Math.hypot(o.x - site.x, o.z - site.z) + random() * 7 })).sort((a, b) => a.far - b.far).slice(0, 4);
  attackers.forEach((f, k) => { f.brain.entry = ways[(k >> 1) % ways.length].o; f.brain.hold = 5 + random() * 8 + (k >> 1) * 11; f.brain.patience = 1 + random() * 1.6; f.brain.breach = f.gadget === 'charge' ? shuffle(site.charge)[0] : null; });
}

export class Brain {
  constructor(f, m) {
    Object.assign(this, { f, m, yaw: f.yaw, pitch: 0, foe: null, seen: 0, lost: 9, last: null, look: null, lookWait: 0, think: m.random() * 0.12, way: null, wayTo: null, wayWait: 0, err: [0, 0], errTo: [0, 0], errWait: 0, burst: 0, rest: 0, stuck: 0, at: { x: f.x, z: f.z }, side: 1, sideWait: 0, watch: [], phase: 'enter', pause: 0, done: new Set(), boards: [], press: {} });
  }
  get skill() { return this.m.skill; }
  /** Somebody shot it: that tells it roughly where from. */
  hit(by) { if (!this.foe) { this.last = { x: by.x, z: by.z, at: this.m.time }; this.alarm = 2.5; } }

  step(dt) {
    const { f, m } = this, k = { ...still };
    this.think -= dt; this.wayWait -= dt; this.pause -= dt; this.alarm = Math.max(0, (this.alarm ?? 0) - dt);
    if (this.think <= 0) { this.think = 0.1 + m.random() * 0.05; if (m.phase !== 'prep') { this.sense(); this.listen(); } }
    if (this.foe && this.sees) { this.seen += dt; this.lost = 0; this.last = { x: this.foe.x, z: this.foe.z, at: m.time }; } else { this.seen = Math.max(0, this.seen - dt * 0.7); this.lost += dt; if (this.lost > 1.2) this.foe = null; }
    let goal = null; this.want = null; // want: where to look
    if (m.phase === 'prep') goal = f.team === 'defend' ? this.swat(k, dt) ? null : this.settleIn(k) : null;
    else goal = f.team === 'attack' ? this.attack(k) : this.defend(k);
    if (this.foe && (this.sees || this.lost < 0.6)) this.fight(k, dt, goal); else { this.burst = 0; if (goal) this.go(goal, k, dt); this.idle(k); }
    this.gear(k);
    if (k.vault || k.melee || k.use || k.run || (this.way?.[0]?.via && this.moving) || (f.team === 'attack' && this.moving)) k.prone = false;
    this.steer(dt, k);
    this.unstick(dt, k);
    return { ...k, yaw: this.yaw, pitch: this.pitch };
  }

  // ---------- Senses ----------
  sense() {
    const { f, m } = this, e = f.eye, d = f.look(); let best = null, near = Infinity;
    if (f.stun <= 0.4) for (const o of m.fighters) {
      if (!o.alive || o.team === f.team) continue;
      const dx = o.x - e.x, dz = o.z - e.z, dist = Math.hypot(dx, dz), front = (dx * d.x + dz * d.z) / (dist || 1);
      if (front < (dist < 2.2 ? -0.2 : 0.35) && o !== this.foe) continue;
      if (dist > 34) continue;
      if (!m.sees(e, o.chest) && !m.sees(e, o.eye)) continue;
      const score = dist * (o === this.foe ? 0.7 : 1); if (score < near) { near = score; best = o; }
    }
    this.sees = !!best;
    if (best) { if (best !== this.foe) { this.foe = best; this.seen = this.lost < 2 ? this.seen * 0.5 : 0; this.aimHead = m.random() < this.skill.head * 2; } m.tell(f.team, best); }
  }
  listen() {
    const { f, m } = this;
    for (const n of m.noises) {
      if (n.team === f.team || n.heard?.has(this) || m.time - n.at > 0.4) continue;
      const d = Math.hypot(n.x - f.x, n.z - f.z); if (d > n.r || f.stun > 0) continue;
      (n.heard ??= new Set()).add(this);
      if (!this.foe && (!this.last || m.time - this.last.at > 0.8)) { const off = d * 0.12; this.last = { x: n.x + (m.random() - 0.5) * off, z: n.z + (m.random() - 0.5) * off, at: m.time - 0.5, heard: true }; if (d < 9) this.alarm = Math.max(this.alarm, 1.8); }
    }
    if (!this.foe) for (const [o, s] of m.known[f.team]) if (o.alive && m.time - s.at < 1.5 && Math.hypot(s.x - f.x, s.z - f.z) < 11 && (!this.last || s.at > this.last.at + 0.3)) this.last = { ...s };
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
      const o = m.world.doors.filter((d) => !d.open && !d.wedged && !this.done.has(d.id)).map((d) => d.opening).sort((a, b) => Math.hypot(a.x - m.site.x, a.z - m.site.z) - Math.hypot(b.x - m.site.x, b.z - m.site.z))[0];
      if (o && Math.hypot(o.x - m.site.x, o.z - m.site.z) < 10) {
        const x = o.axis === 'x', s = Math.sign(x ? m.site.stand[1] - o.at : m.site.stand[0] - o.at) || 1, p = this.free(x ? o.x : o.at + s * 0.85, x ? o.at + s * 0.85 : o.z);
        if (Math.hypot(p.x - f.x, p.z - f.z) > 0.5) return p;
        this.want = { x: o.x, z: o.z, y: 1.2, keen: true }; if (!f.busy && !f.was.gadget && Math.abs(gap(this.yaw, toYaw(o.x - f.x, o.z - f.z))) < 0.2) k.gadget = true; return null;
      }
    }
    if (seal && f.plates > 0) {
      const [axis, at, along] = seal, w = m.world.walls.find((w) => w.kind === 'wall' && w.soft && w.axis === axis && w.at === at && along + 1 > w.from && along + 1 <= w.to);
      if (!w || !m.world.canReinforce(w, along + 1 - w.from)) { this.seal = null; return this.post; }
      const s = m.site, inside = axis === 'x' ? Math.sign(s.stand[1] - at) : Math.sign(s.stand[0] - at), p = this.free(axis === 'x' ? along + 1 : at + inside * 0.8, axis === 'x' ? at + inside * 0.8 : along + 1);
      const wall = axis === 'x' ? { x: p.x, z: at } : { x: at, z: p.z };
      if (Math.hypot(p.x - f.x, p.z - f.z) < 0.5) { this.want = { ...wall, y: 1.4, keen: true }; if (Math.abs(gap(this.yaw, toYaw(wall.x - f.x, wall.z - f.z))) < 0.15) k.use = true; if (f.busy) k.use = true; if ((this.sealTry = (this.sealTry ?? 0) + 1) > 600) this.seal = null; return null; }
      return p;
    }
    const o = this.boards[0]; if (o) { // from the side they are guarding
      if (!m.world.canBoard(o) || (this.boardTry = (this.boardTry ?? 0) + 1) > 420) { this.boards.shift(); this.boardTry = 0; return this.post; }
      const x = o.axis === 'x', s = Math.sign((x ? this.post.z : this.post.x) - o.at) || 1, off = o.t / 2 + 0.75, p = this.free(x ? o.x : o.at + s * off, x ? o.at + s * off : o.z); if (o.ext && !roomAt(p.x, p.z)) { this.boards.shift(); return this.post; }
      if (Math.hypot(p.x - f.x, p.z - f.z) > 0.35) return p; this.want = { x: o.x, z: o.z, y: 1.35, keen: true }; if (f.busy || Math.abs(gap(this.yaw, toYaw(o.x - f.x, o.z - f.z))) < 0.12) k.use = f.busy?.kind === 'board' || m.offer(f)?.kind === 'board'; return null;
    }
    return this.post;
  }
  free(x, z) { const s = this.m.world.stand(x, z); return s < 0 ? { x, z } : this.m.world.spot(s); }
  defend(k) {
    const { f, m, post } = this, s = m.site, stand = { x: s.stand[0], z: s.stand[1] };
    if (m.dial > 0 && m.dialBy) { this.want = { x: m.dialBy.x, z: m.dialBy.z, y: 1.2 }; return Math.hypot(f.x - stand.x, f.z - stand.z) > 1.5 ? stand : null; } // somebody is touching the thermostat
    if (this.roams && this.last && m.time - this.last.at < 5 && f.hp > 45) return Math.hypot(this.last.x - f.x, this.last.z - f.z) > 4 && roomAt(this.last.x, this.last.z) ? this.last : null;
    if (this.roams && (this.moveOn ??= m.time + 14 + m.random() * 14) < m.time) { this.moveOn = m.time + 16 + m.random() * 14; const r = m.random() < 0.5 ? s.roam : s.anchors, p = r[Math.floor(m.random() * r.length)]; this.post = { x: p[0], z: p[1] }; this.watch = []; }
    if (Math.hypot(f.x - post.x, f.z - post.z) > 0.6) return post;
    if (this.liesDown && this.clearFlat()) k.prone = true; else if (this.crouchy ??= m.random() < 0.55) k.crouch = !this.roams;
    return null;
  }
  /** Can they still see something from the floor? A sofa in front of your nose makes lying down pointless. */
  clearFlat() { const { f, m } = this, at = Math.floor(m.time); if (this.flatAt === at) return this.flatOk; this.flatAt = at; const y = f.y + 0.36, d = f.look(), hit = m.world.ray(f.x, y, f.z, d.x, 0, d.z, 2.2); return (this.flatOk = f.flat > 0.5 ? !hit || hit.t > 0.9 : !hit); }
  attack(k) {
    const { f, m } = this, s = m.site, stand = { x: s.stand[0], z: s.stand[1] }, left = m.clock, room = roomAt(f.x, f.z);
    if (this.phase === 'enter' && room) { this.phase = 'inside'; this.pause = 0.5 + m.random(); }
    if (room && room !== this.room) { this.room = room; if (left > 35) this.pause = Math.max(this.pause, this.patience * (0.6 + m.random())); } // stop and listen in every room
    if (this.last && this.lost > 1.2 && m.time - this.last.at < 2.5 && left > 45 && this.pause <= 0 && Math.hypot(this.last.x - f.x, this.last.z - f.z) < 9 && !this.done.has(this.last.at)) { this.pause = 0.9 + m.random() * 1.2; this.done.add(this.last.at); }
    if (this.phase === 'enter') {
      const o = this.entry, out = o.t / 2 + 1.6, cx = o.axis === 'x' ? o.x : o.x + (o.x < 1 ? -out : out), cz = o.axis === 'x' ? o.z + (o.z < 1 ? -out : out) : o.z, d = Math.hypot(cx - f.x, cz - f.z);
      if (!this.staged) { if (d < 0.8) this.staged = m.time; k.run = d > 6; return { x: cx, z: cz }; }
      if (m.time - this.staged < this.hold && left > 90) { this.want = { x: o.x, z: o.z, y: 1.3 }; k.crouch = o.type !== 'window'; return null; }
      return stand;
    }
    if (this.breach && f.gadgets > 0 && left > 25) { // the wall next to the room, and then stand back
      const [axis, at, along, side] = this.breach, p = axis === 'x' ? { x: along, z: at + side * 0.85 } : { x: at + side * 0.85, z: along }, d = Math.hypot(p.x - f.x, p.z - f.z);
      if (m.site.charge.length && roomAt(p.x, p.z)) {
        if (d > 0.5) return p;
        this.want = { x: axis === 'x' ? along : at, z: axis === 'x' ? at : along, y: 1.25, keen: true };
        if (Math.abs(gap(this.yaw, toYaw(this.want.x - f.x, this.want.z - f.z))) < 0.15) { if (m.chargeSpot(f)) { if (!f.busy && !f.was.gadget) k.gadget = true; } else this.breach = null; }
        if ((this.breachTry = (this.breachTry ?? 0) + 1) > 400) this.breach = null;
        this.backed = m.time + 3.2;
        return null;
      }
      this.breach = null;
    }
    if (m.charges.some((c) => Math.hypot(c.x - f.x, c.z - f.z) < 3.4)) { const c = m.charges.find((c) => Math.hypot(c.x - f.x, c.z - f.z) < 3.4), l = Math.hypot(f.x - c.x, f.z - c.z) || 1; this.want = { x: c.x, z: c.z, y: 1.2 }; return this.free(c.x + ((f.x - c.x) / l) * 4, c.z + ((f.z - c.z) / l) * 4); }
    if (this.backed > m.time) return null;
    if (this.pause > 0 && !f.busy) return null;
    const here = roomAt(f.x, f.z)?.id === s.id, mates = m.team('attack', true);
    const toucher = mates.filter((o) => roomAt(o.x, o.z)?.id === s.id).sort((a, b) => Math.hypot(a.x - stand.x, a.z - stand.z) - Math.hypot(b.x - stand.x, b.z - stand.z))[0];
    if (here && toucher === f && (!m.dialBy || m.dialBy === f)) {
      if (Math.hypot(f.x - stand.x, f.z - stand.z) > 0.55) return stand;
      k.use = true; k.crouch = true; this.want = { x: s.x, z: s.z, y: s.y }; return null;
    }
    if (here && (toucher !== f || m.dialBy)) { this.cover ??= this.free(...s.anchors[f.id % s.anchors.length]); return Math.hypot(this.cover.x - f.x, this.cover.z - f.z) > 0.7 ? this.cover : null; }
    return stand;
  }

  // ---------- Fighting ----------
  fight(k, dt, goal) {
    const { f, m, foe, skill } = this, dist = Math.hypot(foe.x - f.x, foe.z - f.z), aimAt = this.sees ? (this.aimHead ? foe.eye : foe.chest) : { ...this.last, y: 1.25 };
    this.want = { ...aimAt, keen: true, foe: true };
    k.aim = dist > 3 && f.stats.pellets === 1;
    this.sideWait -= dt; if (this.sideWait <= 0) { this.sideWait = 0.5 + m.random() * 1.1; this.side = m.random() < 0.35 ? 0 : m.random() < 0.5 ? -1 : 1; this.ducks = m.random() < 0.25; }
    k.x = this.side * 0.8; k.crouch = this.ducks; if (f.flat > 0.3 && this.sees && this.liesDown) { k.prone = true; k.x = 0; }
    if (f.stats.pellets > 1 && dist > 7) k.z = -1; // a shotgun wants to be close
    if (f.team === 'attack' && f.busy?.kind === 'dial' && !this.sees) { k.use = true; k.x = 0; }
    this.rest -= dt;
    const on = Math.hypot(gap(this.yaw, this.aimYaw ?? 0), this.pitch - (this.aimPitch ?? 0));
    const calm = (f.team === 'defend' ? 0.85 : 0.95) * (f.pace > 1 ? 1.3 : 0.8) * (foe.pace > 0.6 ? 0.85 : 1.35); // whoever waits sees whoever walks first
    const ready = this.seen > skill.react * calm * (1 + dist / 30) && this.rest <= 0 && f.stun <= 0.4;
    if (ready && on < 0.03 + 0.28 / Math.max(1, dist) && (this.sees || (this.lost < 0.6 && m.random() < skill.walls))) {
      const g = f.stats; k.fire = g.auto || !f.was.fire;
      if (k.fire && f.wait <= 0) { this.burst++; if (g.auto ? this.burst > (dist < 6 ? 9 : 4) + m.random() * 3 : m.random() < 0.3) { this.burst = 0; this.rest = 0.18 + m.random() * 0.35; } }
    }
    void goal;
  }
  idle(k) {
    const { f, m } = this, g = f.guns[f.gun];
    if (g.ammo < f.stats.clip * 0.45 && g.spare && f.reload <= 0) k.reload = !f.was.reload;
    if (f.gun === 1 && f.guns[0].spare + f.guns[0].ammo > 0 && !f.was.swap) k.swap = true;
    if (this.want) return;
    // heard or saw something? Look there. Otherwise keep an eye on the ways in.
    if (this.last && m.time - this.last.at < 4 && (this.alarm > 0 || !this.moving)) { this.want = { ...this.last, y: 1.35 }; k.aim = !this.moving && f.stats.pellets === 1; return; }
    if (this.moving) return;
    if (!this.watch.length || Math.hypot(this.watchedFrom.x - f.x, this.watchedFrom.z - f.z) > 1) this.findWatch();
    this.lookWait -= 1 / 60;
    if (this.lookWait <= 0 || !this.look) { this.lookWait = 1.4 + m.random() * 3; this.look = this.watch[Math.floor(m.random() ** 1.6 * this.watch.length)] ?? null; }
    if (this.look) this.want = this.look;
  }
  /** Doorways, windows and holes it can see from here, the nearest first. */
  findWatch() {
    const { f, m } = this, e = f.eye; this.watchedFrom = { x: f.x, z: f.z };
    this.watch = m.world.openings.map((o) => ({ x: o.x, y: 1.35, z: o.z, far: Math.hypot(o.x - e.x, o.z - e.z) })).filter((p) => p.far > 0.8 && p.far < 14 && (() => { const k = 1 - 0.25 / p.far; return m.world.clear(e, { x: e.x + (p.x - e.x) * k, y: 1.35, z: e.z + (p.z - e.z) * k }); })()).sort((a, b) => a.far - b.far);
    if (!this.watch.length) this.watch = [{ x: m.site.x, y: 1.4, z: m.site.z, far: 5 }];
  }
  gear(k) {
    const { f, m } = this;
    const g = f.guns[f.gun];
    if (g.ammo <= 0 && f.reload <= 0) { if (this.foe && f.gun === 0 && f.guns[1].ammo > 0 && !f.was.swap) k.swap = true; else if (g.spare) k.reload = !f.was.reload; else if (!f.was.swap) k.swap = true; }
    if (f.gadgets <= 0 || f.was.gadget || f.busy) return;
    this.gearWait = (this.gearWait ?? 0) - 1 / 60; if (this.gearWait > 0) return;
    const use = () => { k.gadget = true; this.gearWait = 5; };
    if (f.gadget === 'firstaid' && !this.sees && this.lost > 1.5 && m.team(f.team, true).some((o) => o.hp < o.max * 0.55 && Math.hypot(o.x - f.x, o.z - f.z) < 2.8)) use();
    if (['spikes', 'camera', 'tripwire'].includes(f.gadget) && !this.foe && !k.use) { // next to a way in
      const o = m.world.openings.find((o) => o.type !== 'garage' && !this.done.has(o.id) && Math.hypot(o.x - f.x, o.z - f.z) < 2.1 && Math.hypot(o.x - f.x, o.z - f.z) > 0.7);
      if (o || (m.phase === 'prep' && m.clock < 3)) { if (o) { this.done.add(o.id); if (f.gadget === 'tripwire' && Math.abs(gap(this.yaw, toYaw(o.x - f.x, o.z - f.z))) > 0.5) { this.done.delete(o.id); this.want = { x: o.x, z: o.z, y: 0.6, keen: true }; return; } } this.want = o ? { x: o.x, z: o.z, y: 0.6 } : this.want; use(); }
    }
    if (f.gadget === 'mic' && m.phase === 'action' && this.phase === 'inside' && !this.foe && m.team('defend', true).some((o) => Math.hypot(o.x - f.x, o.z - f.z) < 9)) { use(); this.gearWait = 14; }
    const facingIt = (p) => Math.abs(gap(this.yaw, toYaw(p.x - f.x, p.z - f.z))) < 0.3;
    if ((f.gadget === 'flash' || f.gadget === 'frag') && m.phase === 'action' && this.phase === 'inside' && this.last && m.time - this.last.at < 1.5 && !this.sees) { const d = Math.hypot(this.last.x - f.x, this.last.z - f.z); if (d > (f.gadget === 'frag' ? 4.5 : 3) && d < 11 && facingIt(this.last)) { use(); this.gearWait = 9; } }
    if (f.gadget === 'smoke' && m.phase === 'action' && this.phase === 'inside') { const s = { x: m.site.stand[0], z: m.site.stand[1] }, d = Math.hypot(s.x - f.x, s.z - f.z); if ((d > 3 && d < 8 && facingIt(s)) || (this.foe && this.sees && f.hp < f.max * 0.6 && d > 4)) { use(); this.gearWait = 12; } }
    if (f.gadget === 'extinguisher' && m.phase === 'action' && this.last && m.time - this.last.at < 2 && !this.sees && f.hp < f.max * 0.7) { use(); this.gearWait = 10; }
  }

  // ---------- Getting about ----------
  go(goal, k, dt) {
    const { f, m } = this; this.moving = false;
    if (f.vault || f.busy) return;
    if (!this.way || this.wayWait <= 0 || !this.wayTo || Math.hypot(goal.x - this.wayTo.x, goal.z - this.wayTo.z) > 0.6) {
      if (this.act && this.way && this.way[0]?.via && this.wayWait > -4) { /* halfway through a door or window: finish that first */ }
      else {
        this.wayWait = 1.2 + m.random() * 0.8; this.wayTo = { x: goal.x, z: goal.z };
        const e = this.phase === 'enter' && this.entry ? this.entry : null; // its own way in is cheap, the others cost extra
        this.way = m.world.path(f.x, f.z, goal.x, goal.z, e && f.team === 'attack' ? (x, z) => (x > -0.4 && x < 24.4 && z > -0.4 && z < 16.4 && !(x > 0.4 && x < 23.6 && z > 0.4 && z < 15.6) && Math.hypot(x - e.x, z - e.z) > 1.3 ? 14 : 0) : null);
        if (this.way?.length > 1 && Math.hypot(this.way[0].x - f.x, this.way[0].z - f.z) < 0.3) this.way.shift();
        this.act = false;
      }
    }
    const p = this.way?.[0]; if (!p) return;
    const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz);
    this.moving = true;
    if (p.via) {
      const o = p.via, x = o.axis === 'x', face = { x: x ? f.x : o.x + (p.x - o.x), z: x ? o.z + (p.z - o.z) : f.z }; this.act = true;
      const past = x ? (f.z - o.at) * (p.z - o.at) > 0 && Math.abs(f.z - o.at) > o.t / 2 + 0.3 : (f.x - o.at) * (p.x - o.at) > 0 && Math.abs(f.x - o.at) > o.t / 2 + 0.3;
      if (past) { this.way.shift(); this.act = false; return; }
      this.want = { x: face.x, z: face.z, y: 1.3, keen: true };
      const straight = Math.abs(gap(this.yaw, toYaw(face.x - f.x, face.z - f.z))) < 0.2;
      if (m.world.boarded(o)) { if (straight && f.melee <= 0 && !f.was.melee) k.melee = true; }
      else if (p.kind === VAULT) { if (straight && !f.was.vault) k.vault = true; if (straight && f.was.vault) k.z = -0.4; }
      else if (p.kind === DOOR && o.door && !o.door.open) { if (straight && f.gadget === 'ram' && f.gadgets > 0 && !f.was.gadget && m.phase === 'action' && m.ramSpot(f)) k.gadget = true; else if (straight && f.melee <= 0 && !f.was.melee) k.melee = true; }
      else this.push(k, dx, dz, d);
      return;
    }
    if (d < (this.way.length > 1 ? 0.3 : 0.25)) { this.way.shift(); if (!this.way.length) this.moving = false; return; }
    if (p.kind === DUCK || !m.world.fits(f.x + (dx / d) * 0.4, f.z + (dz / d) * 0.4, 0, 1.76, 0.2)) k.crouch = true;
    this.push(k, dx, dz, d);
    if (!this.want) { const n = this.way[1] && d < 1.2 ? this.way[1] : p, l = Math.hypot(n.x - f.x, n.z - f.z); this.want = l > 0.4 ? { x: f.x + (n.x - f.x) * (3 / l), z: f.z + (n.z - f.z) * (3 / l), y: 1.5 } : null; }
    if ((m.phase === 'prep' && (d > 1.2 || this.way.length > 1)) || (f.team === 'defend' && (m.dialBy || (!this.roams && d > 2)))) k.run = true;
    if (f.team === 'attack' && this.phase === 'inside' && !m.dialBy && m.clock > 45 && !this.foe) k.quiet = this.patience > 1.6; // the patient ones take their time
    if (k.run && Math.abs(gap(this.yaw, toYaw(dx, dz))) > 0.6) k.run = false;
  }
  /** Turns a direction in the world into which keys to hold. */
  push(k, dx, dz, d) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = dx / d, z = dz / d; k.x = x * c - z * s; k.z = x * s + z * c; }
  steer(dt, k) {
    const { f, m, skill, want } = this, e = f.eye; if (!want) return;
    this.errWait -= dt;
    if (this.errWait <= 0) { this.errWait = 0.2 + m.random() * 0.3; const n = want.foe ? skill.miss * (1 / (1 + this.seen * 0.9)) * (1 + (this.foe ? Math.hypot(this.foe.vx, this.foe.vz) * 0.16 : 0)) * (f.stun > 0 ? 6 : 1) : 0.03; this.errTo = [(m.random() + m.random() - 1) * n * 2, (m.random() + m.random() - 1) * n * 1.3]; }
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
    if (!this.moving || f.busy || this.act || !(k.x || k.z)) { this.stuck = 0; this.at = { x: f.x, z: f.z }; if (this.act) { this.actTime = (this.actTime ?? 0) + dt; if (this.actTime > 5) { this.act = false; this.way = null; this.actTime = 0; } } return; }
    this.actTime = 0;
    if (Math.hypot(f.x - this.at.x, f.z - this.at.z) > 0.35) { this.stuck = 0; this.at = { x: f.x, z: f.z }; return; }
    this.stuck += dt;
    if (this.stuck > 0.8) { k.x = Math.sin(m.time * 5 + f.id); k.z = Math.cos(m.time * 3 + f.id); if (this.stuck > 1.5) { this.way = null; this.stuck = 0; } }
  }
}
export { SITES };
