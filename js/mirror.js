// The match as everybody but the host has it: the same building and the same people, moved by what the host says (relay.js).
// Only the person at this computer is worked out here as well, at once, so walking and shooting feel the same as offline. When
// the host's answer comes in they are put back to where the host had them, and everything pressed since is done again.
import { SPAWNS, SITES, useMap } from './map.js';
import { World } from './world.js';
import { Drone } from './drone.js';
import { Fighter, Match } from './match.js';
import { BLOWS, SWAP, pace } from './acts.js';
import { RULES } from './ops.js';
import { TRAPS } from './traps.js';
import { Packer } from './pack.js';
import { ACTIONS, FLIES, MOTION, OWN, TURNS, foretold, pressed, writeMoment } from './online.js';

const LATE = 0.1; // seconds behind the host the others are shown, so there is always a next place to move them to
const SEND = 0.024, REPEAT = 30; // seconds between two messages; moments the host hasn't answered yet are sent again, up to this many
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), alike = (a, b) => a && b && a.kind === b.kind && a.style === b.style && a.to === b.to && a.id === b.id && a.mate === b.mate;
const between = (a, b, k, turn) => a + (turn ? Math.atan2(Math.sin(b - a), Math.cos(b - a)) : b - a) * k;

export class Mirror extends Match {
  /** me: which person sits here. mine: on the same team as the host. send(message, quick) goes to the host. */
  constructor({ map, mode = 'alarm', size, people, me, mine, side, round, score, send, sky, now = () => performance.now() / 1000 }) {
    super({ map, mode, size, people, me, sky }); this.mirror = true; this.same = mine; this.sendIt = send; this.seconds = now; this.round = round; this.wasOut = 0; this.sites = SITES; this.sides({ side, score });
  }
  sides({ side, score }) { this.side = this.same ? side : this.other(side); this.score = this.same ? [...score] : [score[1], score[0]]; }
  prepare({ side, round, score, goal = null }) { this.goal = goal; useMap(this.map.id); this.sites = SITES; this.round = round; this.sides({ side, score }); this.phase = 'pick'; }
  // What only the host may decide. Here it does nothing.
  hurt() {} shatter() {} breakGnome() {} kick() {} batter() {} giveWay() {} unboard() {} land() {} plant() {} ping() {} tell() {} noise() {} cloud() {} ramDown() {} cutOut() {} pryOpen() {} setOff() {} dent() {} finish() {} judge() {} bang() {} burst() {} takeOver() {}
  emit(type, data) { if (this.mute) return; const e = { type, ...data }; if (foretold(e)) this.events.push(e); }

  /** The host started the round. */
  begin(b) {
    useMap(b.map); this.map = this.map.id === b.map ? this.map : useMap(b.map); this.sites = SITES; this.world = new World(); this.world.locked = true;
    Object.assign(this, { round: b.round, time: b.t, clock: b.clock, over: null, device: null, falling: [], fighters: [], thrown: [], placed: [], charges: [], clouds: [], drones: [], noises: [], pings: [], events: [], roundTime: 0, snaps: [], offset: null, view: b.t, pending: [], number: 0, unsent: 0, newest: 0, slip: null });
    b.fighters.forEach((q, id) => { const f = new Fighter(id, q.name, q.team, q.kit, q.bot); Object.assign(f, { op: q.op, person: q.person, x: q.x, y: q.y, z: q.z, yaw: q.yaw, lie: q.yaw, top: q.y, gate: q.gate === null ? undefined : SPAWNS[q.gate] }); if (q.team === 'civil') f.gadgets = f.plates = 0; this.fighters.push(f); });
    this.player = this.fighters.find((f) => f.person === this.me) ?? null; for (const id of b.drones) this.drones.push(new Drone(this, this.fighters[id])); this.packer = new Packer(this); this.sides(b.state); this.phase = b.state.phase; this.goal = b.state.goal ?? null;
  }

  // ---------- A step of time ----------
  step(dt, input = null) {
    if (!['prep', 'action', 'end'].includes(this.phase)) return; const me = this.player;
    this.roundTime += dt; this.clock -= dt;
    const due = this.offset === null ? this.view + dt : this.seconds() + this.offset - LATE; this.view = due > this.view + 1 ? due : Math.max(this.view + dt * 0.5, Math.min(this.view + dt * 2, due)); // more than a second behind: this tab was asleep
    this.time = this.view; this.shine();
    if (me && input) { const c = { n: ++this.number, dt: Math.round(dt * 1e5) / 1e5, input: { ...input }, seen: this.view }; this.pending.push(c); if (this.pending.length > 240) this.pending.shift(); const b = this.body(); this.lean(b, -1); this.command(me, c); if (this.slip) { const k = Math.exp(-12 * dt); for (const q of ['x', 'y', 'z']) this.slip[q] *= k; } this.lean(b, 1); this.unsent += dt; }
    this.place(); for (const f of this.fighters) this.go(f, dt);
    for (const c of this.clouds) c.age += dt; this.clouds = this.clouds.filter((c) => c.age < c.life); for (const c of this.charges) c.t -= dt; if (this.device) this.device.next -= dt;
    for (const g of this.thrown) if (g.to) for (const [k, q] of ['x', 'y', 'z'].entries()) g[q] += (g.to[k] - g[q]) * (1 - Math.exp(-22 * dt)); this.pings = this.pings.filter((p) => this.time - p.at < p.stays);
    if (this.unsent >= SEND) this.post();
  }
  /** Sends what was pressed lately. */
  post() { this.unsent = 0; const list = this.pending.slice(-REPEAT); if (list.length) this.sendIt({ k: 'do', r: this.round, n: list[0].n, v: Math.round(this.view * 1e4) / 1e4, c: list.map(writeMoment) }, true); }
  /** What this person moves: themselves, or their drone. */
  body() { return (this.player && this.flown(this.player)) ?? this.player; }
  /** A mistake of a few centimetres is made up for little by little: until then they are shown next to where they really are. */
  lean(b, sign) { if (this.slip) for (const q of ['x', 'y', 'z']) b[q] += this.slip[q] * sign; }
  /** Puts everybody else where they were a moment ago. */
  place() {
    const { snaps, view } = this; while (snaps.length > 2 && snaps[1].t <= view) snaps.shift(); const a = snaps[0], b = snaps[1] ?? a; if (!a) return; const k = b === a ? 0 : clamp((view - a.t) / (b.t - a.t), 0, 1), mine = this.body();
    this.fighters.forEach((f, n) => {
      const p = a.f[n], q = b.f[n] ?? p; if (!(p ?? q) || (f === this.player && f.alive)) return; const from = p ?? q, far = Math.hypot(from[0] - q[0], from[2] - q[2]) > 1.5 && !f.vault;
      MOTION.forEach((key, i) => { f[key] = far ? q[i] : between(from[i], q[i], k, TURNS.has(key)); }); if (f.bleeding) f.bleeding.at = { x: f.x, z: f.z };
    });
    if (a.d) this.drones.forEach((d, n) => { const p = a.d[n], q = b.d?.[n] ?? p; if (d === mine || !p) return; const far = Math.hypot(p[0] - q[0], p[2] - q[2]) > 1.5; ['x', 'y', 'z', 'yaw', 'pitch', 'vx', 'vz'].forEach((key, i) => { d[key] = far ? q[i] : between(p[i], q[i], k, key === 'yaw'); }); d.pace = Math.hypot(d.vx, d.vz); d.spun += d.pace / 60 / 0.042; });
  }
  /** Counts the seconds of whatever somebody is doing. */
  go(f, dt) {
    const b = f.bleeding; if (b && !b.healer) b.t = Math.min(b.time, b.t + dt); if (!f.alive || f === this.player) return; const p = pace(f);
    if (f.kick) { f.kick.t += dt; if (f.kick.t >= BLOWS[f.kick.style].hit) f.kick.landed = true; if (f.kick.t > BLOWS[f.kick.style].time) f.kick = null; }
    if (f.vault) f.vault.t = Math.min(1, f.vault.t + dt / f.vault.time); if (f.load) f.load.t += dt * f.load.rate * p; if (f.change) { f.change.t += dt * p; if (f.change.t >= f.change.time * SWAP.change) f.change.done = true; } if (f.toss) f.toss.t += dt * p;
    if (f.busy) { f.busy.t = Math.min(f.busy.time, f.busy.t + dt * f.work * p); if (f.busy.kind === 'drag' && f.busy.mate) Object.assign((f.busy.at ??= {}), { x: f.busy.mate.x, y: f.busy.mate.y + 0.3, z: f.busy.mate.z }); }
    if (f.rope) { const r = f.rope, was = r.y ?? f.y; r.t += dt; r.u = r.axis === 'x' ? f.x : f.z; if (dt) r.v += ((f.y - was) / dt - r.v) * 0.3; r.y = f.y; }
  }

  // ---------- What the host says ----------
  hear(m) {
    if (!this.world) return; if (m.k === 'at') return this.found(m); if (m.k !== 'news') return; const P = this.packer;
    for (const op of m.w ?? []) this.world.again(op);
    for (const [id, kicks, wedged] of m.k2 ?? []) { const w = this.world.walls[id]; if (w) Object.assign(w, { kicks, wedged }); }
    for (const [k, d] of m.p ?? []) this.change(this.fighters[k], d);
    (m.dr ?? []).forEach(([alive, marks], k) => { const d = this.drones[k]; if (d) Object.assign(d, { alive, marks }); if (d && !alive) d.back = 1; });
    if (m.o) { for (const l of ['placed', 'charges', 'clouds']) this[l] = P.open(m.o[l]); this.device = P.open(m.o.device); if (this.device) this.device.off = m.o.off; }
    if (m.i) this.pings = P.open(m.i);
    if (m.s) { const { phase } = this; this.sides(m.s); this.phase = m.s.phase; this.goal = m.s.goal ?? null; this.over = m.s.over && { ...m.s.over, mine: m.s.over.team === this.side }; if (m.c !== undefined) this.clock = m.c; if (phase !== this.phase) this.slip = null; }
    for (const q of m.e ?? []) this.told(P.open(q));
  }
  told(e) {
    if (e.type === 'flood' && e.p) e.p.on = this.time + TRAPS.floodlight.on; const t = () => (this.tally.you ??= { kills: 0, deaths: 0 }), me = this.player; if (e.type === 'finish') e.mine = e.team === this.side; if (e.type === 'droneUp') e.d?.place(); if (e.type === 'chirp' && this.device) this.device.next = 0.28 + 2.3 * Math.max(0, this.clock / RULES.fuse);
    if (e.type === 'down' && me) { if (e.f === me) t().deaths++; else if (e.by === me && e.f?.team !== 'civil') t().kills++; }
    this.events.push(e); if (this.events.length > 500) this.events.splice(0, 200); // nobody is looking
  }
  /** Something about somebody is different. */
  change(f, d) {
    if (!f) return; const own = f === this.player && f.alive && d.alive !== false;
    if (f === this.player && d.alive === false) { for (const k of ACTIONS) f[k] = null; f.reload = 0; } // whatever they had just begun didn't happen
    for (const [k, v] of Object.entries(d)) {
      if (k === 'guns') { if (!own) v.forEach(([ammo, spare], n) => Object.assign(f.guns[n], { ammo, spare })); continue; }
      if (own && (ACTIONS.includes(k) || OWN.includes(k))) continue; // that comes with every message, together with what it belongs to
      const n = this.packer.open(v); f[k] = k === 'load' && n ? n.v : n;
    }
    if (f === this.player && d.alive !== undefined) { this.slip = null; if (d.alive) { this.pending = []; } }
  }
  /** Where everybody is. */
  found(s) {
    if (s.r !== this.round || s.n <= this.newest) return; this.newest = s.n; const o = s.t - this.seconds(); this.offset = this.offset === null || o > this.offset || o < this.offset - 1 ? o : this.offset + (o - this.offset) * 0.01; if (this.snaps.length === 0) this.view = s.t - LATE;
    this.snaps.push(s); if (this.snaps.length > 40) this.snaps.shift(); this.clock = s.c;
    this.thrown = (s.g ?? []).map((q) => { const fresh = !this.packer.things.has(+q.$.slice(1)), g = this.packer.open(q); if (!fresh) g.to = [q.v.x, q.v.y, q.v.z]; return g; });
    if (s.me && this.player?.alive) this.correct(s.me);
  }
  /** Back to where the host had this person, and from there everything they did since. */
  correct(o) {
    const f = this.player, P = this.packer, b = this.body(), seen = { x: b.x, y: b.y, z: b.z, flat: f.flat }, kept = {}, turn = [f.yaw, f.pitch, f.input, f.was]; this.pending = this.pending.filter((c) => c.n > o.a); for (const k of ACTIONS) kept[k] = f[k];
    for (const k of OWN) if (o[k] !== null) f[k] = o[k]; for (const k of ACTIONS) f[k] = o[k] ? P.open(o[k]) : null; o.guns.forEach(([ammo, spare], n) => Object.assign(f.guns[n], { ammo, spare })); f.was = pressed(o.was); if (b !== f && o.drone) FLIES.forEach((k, n) => { b[k] = o.drone[n]; });
    for (const q of this.fighters) if (q.bleeding?.by === f && f.busy?.mate !== q) q.bleeding.by = null;
    this.mute = true; try { for (const c of this.pending) this.command(f, c); } finally { this.mute = false; } if (!this.pending.length) [f.yaw, f.pitch, f.input, f.was] = turn;
    for (const k of ACTIONS) if (f[k] !== kept[k] && alike(f[k], kept[k])) f[k] = Object.assign(kept[k], f[k]); // what is drawn is looked up by it
    const off = { x: seen.x - b.x, y: seen.y - b.y, z: seen.z - b.z }; this.slip = Math.hypot(off.x, off.y, off.z) < 1.2 ? off : null; this.lean(b, 1); this.wrong = Math.hypot(off.x, off.y, off.z);
  }
}
