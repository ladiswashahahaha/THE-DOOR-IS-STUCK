// The host's side of an online match. The match runs here, for everybody: this feeds it what the others press, and tells them
// what came of it. Where everyone is goes out 25 times a second and may get lost; whatever happens for good goes out once and
// always arrives. mirror.js is the other side. No graphics, no network: it only calls send().
import { SPAWNS } from './map.js';
import { lies } from './bleed.js';
import { Packer } from './pack.js';
import { ACTIONS, EVERY, FLIES, MOTION, OWN, PRIVATE, bits, foretold, readMoment } from './online.js';
import { IDLE } from './match.js';
import { tellGoal } from './modes.js';

/** The buttons of one person far away, in a queue, so that they come out as evenly as they were pressed. */
export class Remote {
  constructor(person) { Object.assign(this, { person, queue: [], heard: 0, done: 0, credit: 0, quiet: 0, last: { ...IDLE }, watching: false }); }
  /** from: the number of the first moment. now: when what they saw during the last one happened. */
  add(from, list, now) {
    if (!Array.isArray(list) || !Number.isSafeInteger(from)) return; const got = list.slice(0, 80).filter(Array.isArray).map(readMoment); let seen = Number.isFinite(now) ? now : null;
    for (let k = got.length - 1; k >= 0; k--) { got[k].n = from + k; got[k].seen = seen; if (seen !== null) seen -= got[k].dt; }
    for (const c of got) if (c.n > this.heard) { this.heard = c.n; this.queue.push(c); } if (this.queue.length > 240) this.queue.splice(0, this.queue.length - 240);
  }
  /** What they did in the next dt seconds. Never more than the time that has gone by, so nobody can be faster than the clock. */
  take(dt) {
    const { queue } = this, out = [], behind = queue.reduce((n, c) => n + c.dt, 0); this.credit = Math.min(0.12, this.credit + dt) + Math.max(0, behind - 0.1) * 0.2;
    while (queue.length && this.credit >= queue[0].dt * 0.98) { const c = queue.shift(); this.credit -= c.dt; this.done = c.n; this.last = c.input; this.watching = c.input.watching; out.push(c); }
    if (!queue.length) this.credit = Math.min(this.credit, 0.02); this.quiet = out.length ? 0 : this.quiet + dt;
    if (this.quiet > 0.3) { const { yaw, pitch, prone, crouch } = this.last; this.watching = false; out.push({ dt, input: { ...IDLE, yaw, pitch, prone, crouch }, seen: null }); } // not a word from them: they stand still
    return out;
  }
}

export class Relay {
  /** guests: the ids of the people on other computers. send(id, message, quick): quick ones may get lost. */
  constructor(match, guests, send) {
    Object.assign(this, { match, send, guests: new Set(guests), pack: new Packer(match), events: [], since: 0, was: match.fighters.map(() => ({})), kicks: new Map(), state: '', things: '', pings: '', flown: '', told: new WeakSet() });
    match.world.log = []; for (const f of match.fighters) if (this.guests.has(f.person)) f.remote = new Remote(f.person);
    match.fighters.forEach((f, k) => { for (const q of Object.keys(f)) if (!PRIVATE.has(q)) this.was[k][q] = this.text(f[q]); this.was[k].guns = this.ammo(f); }); for (const w of match.world.walls) if ('kicks' in w) this.kicks.set(w, this.worn(w));
    this.state = this.how(); this.start();
  }
  text(v) { return JSON.stringify(this.pack.pack(v)) ?? 'null'; }
  ammo(f) { return JSON.stringify(f.guns.map((g) => [g.ammo, g.spare])); }
  worn(w) { return `[${w.id},${w.kicks},${!!w.wedged}]`; }
  how() { const m = this.match; return JSON.stringify({ phase: m.phase, side: m.side, score: m.score, over: m.over && { team: m.over.team, why: m.over.why }, goal: tellGoal(m.goal) }); }
  fighterOf(id) { return this.match.fighters.find((f) => f.person === id); }
  /** The round begins: who is where, with what. */
  start() {
    const m = this.match, message = { k: 'begin', t: m.time, map: m.map.id, round: m.round, clock: m.clock, state: JSON.parse(this.state), drones: m.drones.map((d) => d.f.id),
      fighters: m.fighters.map((f) => ({ name: f.name, team: f.team, kit: f.kit, op: f.op, bot: f.bot, person: f.person ?? null, x: f.x, y: f.y, z: f.z, yaw: f.yaw, gate: f.gate ? SPAWNS.indexOf(f.gate) : null })) };
    for (const id of this.guests) this.send(id, message);
  }
  /** What somebody pressed. */
  hear(id, message) { if (message.r === this.match.round) this.fighterOf(id)?.remote?.add(message.n, message.c, message.v); }
  /** Somebody is gone. A bot carries on. */
  leave(id) { this.guests.delete(id); const f = this.fighterOf(id); if (f) this.match.takeOver(f); }
  /** Call it after every step of the match, before anyone clears its events. */
  after(dt) {
    const m = this.match; m.remember(); if (m.phase === 'end' && m.fighters.some((f) => f.remote?.watching)) m.clock = Math.max(m.clock, 2.4); // somebody is still watching how they died
    for (const e of m.events) { if (this.told.has(e)) continue; this.told.add(e); this.events.push({ own: e.acting && foretold(e) ? e.acting.person : null, text: JSON.stringify(this.pack.pack(e)) }); }
    if ((this.since += dt) < EVERY && !['done', 'over'].includes(m.phase)) return; this.since %= EVERY; this.flush();
  }
  flush() {
    const m = this.match, parts = this.changes(); this.sent = (this.sent ?? 0) + 1;
    for (const id of this.guests) { const list = this.events.filter((e) => e.own !== id).map((e) => e.text); if (parts || list.length) this.send(id, `{"k":"news"${parts}${list.length ? `,"e":[${list}]` : ''}}`); } this.events = [];
    if (['done', 'over'].includes(m.phase)) return;
    const at = m.fighters.map((f) => { const p = f.bleeding ? lies(f) : f; return JSON.stringify(MOTION.map((k) => Math.round((k === 'x' || k === 'z' ? p[k] : f[k] ?? 0) * 1e3) / 1e3)); }), rest = `${m.phase === 'prep' ? `,"d":${JSON.stringify(m.drones.map((d) => [d.x, d.y, d.z, d.yaw, d.pitch, d.vx, d.vz].map((n) => Math.round(n * 1e3) / 1e3)))}` : ''}${m.thrown.length ? `,"g":${this.text(m.thrown)}` : ''}`;
    for (const id of this.guests) { const f = this.fighterOf(id); this.send(id, `{"k":"at","r":${m.round},"n":${this.sent},"t":${m.time.toFixed(4)},"c":${m.clock.toFixed(3)},"f":[${at.map((s, k) => (m.fighters[k] === f && f.alive ? 'null' : s))}]${rest}${f?.remote && f.alive ? `,"me":${this.own(f)}` : ''}}`, true); }
  }
  own(f) { const o = { a: f.remote.done, was: bits(f.was), guns: f.guns.map((g) => [g.ammo, g.spare]) }, d = this.match.flown(f); for (const k of OWN) o[k] = this.pack.pack(f[k] ?? null); for (const k of ACTIONS) if (f[k]) o[k] = this.pack.pack(f[k]); if (d?.alive) o.drone = FLIES.map((k) => this.pack.pack(d[k])); return JSON.stringify(o); }
  /** Everything that is different since the last time, as pieces of JSON. */
  changes() {
    const m = this.match, P = this.pack; let out = ''; if (m.world.log.length) out += `,"w":${JSON.stringify(m.world.log.splice(0))}`;
    const state = this.how(); if (state !== this.state) { this.state = state; out += `,"s":${state},"c":${m.clock.toFixed(3)}`; }
    const people = []; m.fighters.forEach((f, k) => {
      const was = this.was[k], now = []; for (const q of Object.keys(f)) if (!PRIVATE.has(q)) { const t = this.text(f[q]); if (was[q] !== t) { was[q] = t; now.push(`"${q}":${t}`); } }
      const guns = this.ammo(f), turned = now.some((t) => t.startsWith('"alive"')); if (turned) for (const q of ['gun', 'gadgets', 'plates']) if (!now.some((t) => t.startsWith(`"${q}"`))) now.push(`"${q}":${was[q]}`); // whoever it is about may have been ahead of us
      if (was.guns !== guns || turned) { was.guns = guns; now.push(`"guns":${guns}`); }
      for (const q of ACTIONS) { const v = f[q], key = v ? `${P.tag(v)}${q === 'rope' ? `,${v.lo},${v.hi}` : ''}` : ''; if ((was[q] ?? '') !== key) { was[q] = key; now.push(`"${q}":${v ? JSON.stringify(P.inside(v.plan ? { v } : v)) : null}`); } }
      { const b = f.bleeding, key = b ? `${P.tag(b)},${b.time},${b.by?.id},${b.healer?.id}` : ''; if ((was.bleeding ?? '') !== key) { was.bleeding = key; now.push(`"bleeding":${b ? JSON.stringify(P.inside({ t: b.t, time: b.time, by: b.by, healer: b.healer, gone: 0 })) : null}`); } }
      if (now.length) people.push(`[${k},{${now}}]`);
    }); if (people.length) out += `,"p":[${people}]`;
    const worn = []; for (const w of m.world.walls) if ('kicks' in w) { const t = this.worn(w); if (this.kicks.get(w) !== t) { this.kicks.set(w, t); worn.push(t); } } if (worn.length) out += `,"k2":[${worn}]`;
    const things = JSON.stringify([['placed', 'charges', 'clouds'].map((l) => m[l].map((o) => P.uid(o))), m.device && [P.uid(m.device), !!m.device.off]]); if (things !== this.things) { this.things = things; out += `,"o":{"placed":${this.text(m.placed)},"charges":${this.text(m.charges)},"clouds":${this.text(m.clouds)},"device":${this.text(m.device)},"off":${!!m.device?.off}}`; }
    const pings = JSON.stringify(m.pings.map((p) => [p.team, p.f?.id, p.at])); if (pings !== this.pings) { this.pings = pings; out += `,"i":${this.text(m.pings)}`; }
    const flown = JSON.stringify(m.drones.map((d) => [d.alive, d.marks])); if (flown !== this.flown) { this.flown = flown; out += `,"dr":${flown}`; }
    return out;
  }
}
