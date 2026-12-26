// A match: two teams of one to five, rounds, guns, gadgets and the smoke alarm nobody wants in their house. Knows nothing about graphics or keys: main.js
// hands it what the player presses, bots.js what the bots would press, and what happened comes out as events.
import { chooseSky, flashAt } from './weather.js';
import { HIGH, MAPS, PLANS, SITES, SPAWNS, roomAt, siteAt, useMap } from './map.js';
import { briefing } from './brief.js';
import { World, RADIUS, TALL, LOW, FLAT, ROUTE } from './world.js';
import { ABILITIES, NAMES, OPS, PACE, RULES, SKILLS, opsOf } from './ops.js';
import { body, clean, tune } from './loadout.js';
import { Brain, joinIn, planRound } from './bots.js';
import { Drone } from './drone.js';
import { GUARDS, MODES, foes, goalDone, goalOffer, goalPlace, hurtHostage, judgeGoal, newGoal, stepGoal, takeHostage, winsOf } from './modes.js';
import { BLEED, bleedOut, care, finish, getUp, goDown, grab, lies, rayFallen } from './bleed.js';

const EYE = 1.62, EYE_LOW = 1.0, CAM = 1.46, CAM_LOW = 0.94, EYE_FLAT = 0.36; // a player looks through the camera on their chest
import { BACK, BLOWS, RAM, REACH, SWAP, TOSS, load, pace, ramming } from './acts.js';
import { direct, forget, stepOrders } from './orders.js';
import { TRAPS, dragged, lights, satchelOf, screenSpot, sweep, tick } from './traps.js';
export const IDLE = { x: 0, z: 0, yaw: 0, pitch: 0, run: false, crouch: false, prone: false, quiet: false, lean: 0, fire: false, aim: false, reload: false, use: false, melee: false, gadget: false, swap: false, vault: false, light: false, mark: false, follow: false, hold: false, breach: false, carry: false };
/** How far apart two things are, floors and all. */
export const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, ((a.y ?? 0) - (b.y ?? 0)) * 1.4);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const facing = (yaw, pitch = 0) => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

const BEAM = { far: 24, wide: 0.93 }, DARK = 4.5; // flashlights: metres, cosine of the edge. DARK: how far you see somebody in a black room
const CUT = { from: 0.45, to: 1.7, r: 0.235 }; // a cutting torch: how low and how high it works, and how big the hole gets
export const SHIELD = { wide: 0.29, high: 1.0, out: 0.42, left: 0.08, holds: 600 }; // half as wide, as high, in front of them, off to the left, and how much it takes before it cracks
const LAID = ['spikes', 'camera', 'tripwire', 'wire', 'floodlight'], LAY = { tripwire: 1.9, wire: 2.8, floodlight: 2.2 }; // put on the floor, and the seconds that takes if it isn't 1.5
const SHOT = { camera: [], tripwire: [], satchel: [0.03, 0.13], floodlight: [0.5, 0.17] }; // what a bullet breaks: how high its middle is, and how big
const THROWN = { flash: 1.5, smoke: 1.4, frag: 3, satchel: TRAPS.satchel.fuse }; // seconds before they go off

const PLACE = ['x', 'y', 'z', 'yaw', 'low', 'flat', 'lie', 'lean']; // where somebody is, as far as a bullet is concerned

export class Fighter {
  /** kit: a loadout, or the name of a ready-made one. */
  constructor(id, name, team, kit, bot) {
    const k = clean(kit, team === 'attack' ? team : 'defend'), able = ABILITIES[k.ability], b = body(k.stats), parts = { sight: k.sight, muzzle: k.muzzle, grip: k.grip }, op = typeof kit === 'string' ? kit : null;
    Object.assign(this, { id, name, team, op, bot, x: 0, z: 0, y: 0, yaw: 0, pitch: 0, low: 0, flat: 0, lie: 0, lean: 0, vx: 0, vz: 0, vy: 0, kit: k, title: k.name, max: b.max, pace0: b.pace, tread: b.tread, work: b.work, hp: b.max, alive: true, up: 1, ads: 0,
      guns: [[k.gun, parts, k.skin], [k.arm, null, k.armskin]].map(([id, on, skin]) => { const s = tune(id, on, k.stats); return { id, parts: on, skin, s, ammo: s.clip, spare: s.spare }; }), gun: 0, wait: 0, left: 0, reload: 0, bloom: 0, held: false, gadgets: able.count, gadget: k.ability, guard: false, shield: 0, plate: k.ability === 'shield' ? SHIELD.holds : 0, busy: null, plates: team === 'defend' ? RULES.plates : 0,
      stun: 0, slow: 0, melee: 0, kick: null, vault: null, rope: null, spotted: 0, stepped: 0, was: {}, kills: 0, input: { ...IDLE }, hurtFrom: null, hurtAt: -9, order: null, bleeding: null, dead: false, light: !bot, glow: 0, spot: null, shotAt: -9 });
  }
  get stats() { return this.guns[this.gun].s; }
  get tall() { return this.flat > 0.5 ? FLAT : TALL + (LOW - TALL) * this.low; }
  get eye() { const s = EYE + (EYE_LOW - EYE) * this.low * this.low * (3 - 2 * this.low), h = s + (EYE_FLAT - s) * this.flat - (this.vault ? Math.sin(Math.PI * Math.min(1, this.vault.t)) * 0.5 : 0), k = this.lean; return { x: this.x + Math.cos(this.yaw) * k * 0.36, y: this.y + h - Math.abs(k) * 0.07, z: this.z - Math.sin(this.yaw) * k * 0.36 }; }
  /** Where they look and shoot from. */
  get sight() { const e = this.eye; if (!this.bot) e.y += CAM - EYE + (CAM_LOW - EYE_LOW - CAM + EYE) * this.low - (CAM - EYE + (CAM_LOW - EYE_LOW - CAM + EYE) * this.low) * this.flat; return e; }
  get chest() { const s = 1.25 - 0.5 * this.low, h = s + (0.2 - s) * this.flat, k = this.lean, b = 0.28 * this.flat; return { x: this.x + Math.cos(this.yaw) * k * 0.2 + Math.sin(this.lie) * b, y: this.y + h, z: this.z - Math.sin(this.yaw) * k * 0.2 + Math.cos(this.lie) * b }; }
  look() { return facing(this.yaw, this.pitch); }
}

export class Match {
  /** map: which building, or nothing for a random one. side: where the player starts. player: false makes everyone a bot. size: how many on your team and on the other one.
   *  people: everyone who isn't a bot, as { id, name, mine } (mine: on your team); me: which of them sits at this computer. Bots take the other places. */
  constructor({ map = null, mode = 'alarm', skill = 'normal', side = 'attack', name = 'You', player = true, size = [RULES.size, RULES.size], people = player ? [{ id: 'me', name, mine: true }] : [], me = 'me', seed = Math.random, sky = 'clear' } = {}) {
    Object.assign(this, { sky: chooseSky(sky, seed), size: size.map((n) => clamp(Math.round(n) || 1, 1, RULES.size)), people, me, skill: SKILLS[skill] ?? SKILLS.normal, side, mode: Object.hasOwn(MODES, mode) ? mode : 'alarm', goal: null, random: seed, score: [0, 0], round: 0, events: [], time: 0, phase: 'wait', tally: {} });
    this.map = useMap(PLANS.some((p) => p.id === map) ? map : MAPS[Math.floor(seed() * MAPS.length)].id); // score: yours, theirs
  }
  emit(type, data) { this.events.push(this.acting ? { type, ...data, acting: this.acting } : { type, ...data }); } // acting: whose doing it is, if they play on another computer
  other(team) { return team === 'attack' ? 'defend' : 'attack'; }

  /** The next round, before anyone has picked who to be. */
  prepare() {
    this.round++;
    if (this.round > 1) this.side = this.other(this.side);
    useMap(this.map.id); this.sites = SITES; this.goal = newGoal(this);
    this.phase = 'pick';
  }
  /** Where the player can start: the attackers outside, the defenders at a site or in the middle. */
  places(side = this.side) {
    useMap(this.map.id); if (side === 'attack') return this.map.spawns.map((s) => ({ name: s.name, x: s.x, z: s.z, y: 0 }));
    const { sites, roam: [r] } = (this.brief ??= briefing(new World())); return [...sites.map((s, k) => ({ name: `${s.id}, ${this.map.sites[k].name}`, ...s.anchors[0] })), { name: roomAt(r.x, r.z, r.y).name, ...r }];
  }
  starts(side) { return this.places(side).map((p) => p.name); }
  /** pick: the player's loadout, or the name of a ready-made one. spot: which of starts() they begin at, or null for any. picks: the same for the others, by id: { kit, spot }. */
  begin(pick, spot = null, picks = {}) {
    useMap(this.map.id); this.world = new World(); this.brief = briefing(this.world);
    Object.assign(this, { job: null, phase: 'prep', clock: MODES[this.mode].prep ?? RULES.prep, over: null, device: null, falling: [], fighters: [], thrown: [], placed: [], charges: [], clouds: [], drones: [], noises: [], pings: [], known: { attack: new Map(), defend: new Map() }, roundTime: 0 });
    const taken = this.people.map((p) => p.name), names = NAMES.filter((n) => !taken.includes(n)).sort(() => this.random() - 0.5), want = { ...picks, [this.me]: { kit: pick, spot } }; let id = 0;
    for (const team of ['attack', 'defend']) {
      const mine = team === this.side, n = this.size[mine ? 0 : 1], here = this.people.filter((p) => p.mine === mine).slice(0, n), pool = opsOf(team).map((o) => o.id).sort(() => this.random() - 0.5), has = new Set(here.map((p) => (OPS[want[p.id]?.kit ?? opsOf(team)[0].id] ?? want[p.id].kit).ability)), bots = []; // the bots bring what you don't, and no two of them the same
      for (const o of pool) if (bots.length < n - here.length && !has.has(OPS[o].ability)) { has.add(OPS[o].ability); bots.push(o); } for (const o of pool) if (bots.length < n - here.length && !bots.includes(o)) bots.push(o);
      for (const p of here) {
        this.fighters.push(Object.assign(new Fighter(id++, p.name, team, want[p.id]?.kit ?? opsOf(team)[0].id, false), { person: p.id }));
      }
      for (const op of bots) this.fighters.push(new Fighter(id++, names.pop(), team, op, true));
    }
    this.player = this.fighters.find((f) => f.person === this.me) ?? null;
    const attackers = this.team('attack'), defenders = this.team('defend'), chose = (f, n) => { const k = f.bot ? null : want[f.person]?.spot; return k !== null && k >= 0 && k < n ? k : null; }, any = (n) => Math.floor(this.random() * n);
    // two come from the first place, two from another, and one from a third; whoever picked a place starts there
    const first = chose(attackers[0], SPAWNS.length) ?? any(SPAWNS.length), gates = [SPAWNS[first], ...SPAWNS.filter((s, k) => k !== first).sort(() => this.random() - 0.5)], at = new Map(gates.map((g) => [g, []]));
    for (const f of attackers) { const k = chose(f, SPAWNS.length); f.gate = k !== null ? SPAWNS[k] : gates.find((g) => at.get(g).length < 2) ?? gates[0]; at.get(f.gate).push(f); }
    for (const [g, list] of at) list.forEach((f, k) => { const n = list.length, s = n === 1 ? 0 : n === 2 ? (k ? 0.55 : -0.55) : (k - (n - 1) / 2) * 0.505; Object.assign(f, { x: g.x + Math.cos(g.yaw) * s, z: g.z - Math.sin(g.yaw) * s, yaw: g.yaw + (k % 2 ? -1 : 1) * (Math.PI / 2) }); }); // back to back, each facing a way out from behind the cover
    const [A, B] = this.brief.sites, turn = defenders.length < 5 ? any(2) : 0, homes = (this.goal ? GUARDS[this.mode].slice(0, defenders.length) : [[0], [0, 1], [0, 1, 2], [0, 1, 1, 0], [0, 1, 1, 0, 2]][defenders.length - 1]).map((h) => (h === 2 ? 2 : h ^ (this.goal?.site ?? turn))), free = [[...A.anchors], [...B.anchors], [...this.brief.roam]], seat = this.mode === 'hostage' ? free[this.goal.site].splice(any(Math.min(3, free[this.goal.site].length)), 1)[0] : null; this.seat = seat;
    for (const f of defenders) if (!f.bot) { f.home = chose(f, 3) ?? any(3); const k = homes.indexOf(f.home); homes.splice(k < 0 ? homes.length - 1 : k, 1); }
    for (const f of defenders) { if (f.bot) f.home = homes.shift(); const s = free[f.home].shift() ?? free.flat()[0]; Object.assign(f, { x: s.x, z: s.z, y: s.y, yaw: this.openTo(s) }); }
    for (const f of this.fighters) { this.world.settle(f, f.y, TALL); if (f.bot) f.brain = new Brain(f, this); }
    if (seat) takeHostage(this, Fighter, seat);
    planRound(this); const pilots = this.quick ? [] : [...attackers].sort((a, b) => a.bot - b.bot);
    for (const f of pilots.slice(0, Math.max(3, pilots.filter((p) => !p.bot).length))) this.drones.push(new Drone(this, f));
    this.emit('round', {});
  }
  /** Nobody is out for long: no bleeding out, and no drones first (skirmish.js). */
  get quick() { return this.mode === 'skirmish'; }
  /** Somebody is back in the round, somewhere else: a bot starts thinking afresh. */
  fresh(f) { if (f.bot) { f.brain = new Brain(f, this); joinIn(this, f); } }
  /** Somebody left in the middle of a round: a bot carries on in their place. */
  takeOver(f) { if (!f || f.bot) return; Object.assign(f, { bot: true, person: null, remote: null, brain: new Brain(f, this) }); f.brain.pitch = f.pitch; joinIn(this, f); }
  /** Seconds a round lasts, once it has started. */
  get limit() { return MODES[this.mode].time ?? RULES.action; }
  team(t, alive = false) { return this.fighters.filter((f) => f.team === t && (!alive || f.alive)); }

  step(dt, input = null) {
    if (!['prep', 'action', 'end'].includes(this.phase)) return;
    this.time += dt; this.roundTime += dt; this.clock -= dt;
    this.world.refresh(); this.shine(); if (this.job) { if (this.job.asked < this.time - dt * 1.5) this.job = null; else { this.planned = this.time; this.job.search.go(ROUTE); } } // nobody asks for it any more
    const mine = this.player ? this.flown(this.player) : null; // attackers spend the setup behind a drone
    if (this.player && input) direct(this, this.player, input); stepOrders(this);
    if (this.player && input) this.player.input = mine ? { ...IDLE, yaw: this.player.yaw } : input;
    if (this.phase === 'prep') for (const d of this.drones) if (!d.f.remote) d.step(dt, d === mine ? input ?? IDLE : null);
    if (this.phase !== 'end') for (const f of this.fighters) if (f.bot && f.alive) f.input = f.brain.step(dt);
    for (const f of this.fighters) if (f.remote) for (const c of f.remote.take(dt)) this.command(f, c); else if (f.alive) this.move(f, dt);
    this.spread(dt); bleedOut(this, dt);
    for (const f of this.fighters) if (f.alive && !f.remote) this.act(f, dt);
    for (const d of this.falling) if (!d.down && this.time >= d.t) { d.down = true; this.noises.push({ ...d.at, r: d.soft ? 6 : 14, team: d.f?.team, by: d.f, at: this.time }); this.emit('slam', { at: d.at, soft: d.soft }); }
    this.gadgets(dt);
    this.noises = this.noises.filter((n) => this.time - n.at < 1.5); this.pings = this.pings.filter((p) => this.time - p.at < p.stays);
    if (this.phase === 'prep' && this.clock <= 0) { this.phase = 'action'; this.clock = this.limit; this.emit('go', {}); }
    if (this.goal && this.phase !== 'end') stepGoal(this, dt); if (this.phase === 'action') this.judge(dt);
    if (this.phase === 'end' && this.clock <= 0) this.phase = Math.max(...this.score) >= winsOf(this) ? 'over' : 'done';
  }
  /** A way for a bot or a drone (who), without holding up the picture: one search at a time, a few thousand squares a step. Returns the way, null if there is none, or undefined while it isn't known yet. Keep asking. what: what World.search() wants. */
  route(who, what) {
    let j = this.job; if (j && j.who !== who) return undefined;
    if (!j) { if (this.planned === this.time) return undefined; this.planned = this.time; j = this.job = { who, search: this.world.search(...what), what }; j.search.go(ROUTE); }
    j.asked = this.time; if (!j.search.done) return undefined; this.job = null; return j.search.way;
  }
  /** The drone somebody is driving, during the setup. */
  flown(f) { return this.phase === 'prep' ? this.drones.find((d) => d.f === f) : null; }
  /** A moment of somebody playing on another computer: how long it took, what they pressed, and when what they saw happened (seen). The same thing happens there and here. */
  command(f, { dt, input, seen = null }) {
    const d = this.flown(f); this.acting = f; this.seen = seen; f.input = d ? { ...IDLE, yaw: f.yaw, pitch: f.pitch } : input;
    try { d?.step(dt, input); direct(this, f, input); if (f.alive) this.move(f, dt); if (f.alive) this.act(f, dt); } finally { this.acting = this.seen = null; }
  }
  /** Remembers where everybody was, for asSeen(). */
  remember() { this.past ??= []; this.past.push({ t: this.time, at: this.fighters.map((f) => (f.alive ? PLACE.map((k) => f[k]) : null)), drones: this.drones.map((d) => [d.x, d.y, d.z]) }); while (this.past.length > 2 && this.past[0].t < this.time - 0.6) this.past.shift(); }
  /** Somebody far away sees everyone as they were a moment ago. What they aim at is put back there while their shot is worked out. */
  asSeen(f, todo) {
    if (this.acting !== f || this.seen === null || !this.past?.length) return todo(); const t = clamp(this.seen, this.time - 0.5, this.time), then = this.past.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)), back = [];
    this.fighters.forEach((o, k) => { const p = then.at[k]; if (o === f || !o.alive || !p) return; back.push([o, PLACE.map((q) => o[q])]); PLACE.forEach((q, n) => { o[q] = p[n]; }); }); const drones = this.drones.map((d) => [d.x, d.y, d.z]); this.drones.forEach((d, k) => { const p = d.alive && then.drones[k]; if (p) [d.x, d.y, d.z] = p; });
    try { return todo(); } finally { for (const [o, p] of back) { PLACE.forEach((q, n) => { o[q] = p[n]; }); if (!o.alive) o.y = this.world.floorAt(o.x, o.z, o.y); } this.drones.forEach((d, k) => { if (d.alive) [d.x, d.y, d.z] = drones[k]; }); }
  }
  /** The round has only just started and somebody is still on their way in from outside, without a shot fired: bots inside leave them be. */
  arriving(o) { return !this.quick && this.phase === 'action' && this.clock > this.limit - RULES.calm && o.team === 'attack' && !roomAt(o.x, o.z, o.y) && !this.noises.some((n) => n.by === o && n.r > 20); }
  /** Which way there is the most room to look. */
  openTo(p) { let best = 0, far = 0; const turn = this.random(); for (let k = 0; k < 16; k++) { const a = ((k + turn) / 16) * 2 * Math.PI, d = facing(a), t = this.world.ray(p.x, p.y + 1.4, p.z, d.x, 0, d.z, 14)?.t ?? 14; if (t > far) { far = t; best = a; } } return best; }
  /** Runs the rest of the setup at once. Only for tests: in the game nobody can skip it. */
  skipPrep() { let n = 0; while (this.phase === 'prep' && n++ < 3000) this.step(1 / 30, { ...IDLE, yaw: this.player?.yaw ?? 0, pitch: this.player?.pitch ?? 0 }); }

  // ---------- Bodies ----------
  move(f, dt) {
    const i = f.input, w = this.world, dragging = f.busy?.kind === 'drag', holding = dragging ? null : f.busy;
    f.yaw = i.yaw; f.pitch = clamp(i.pitch, -1.5, 1.5); const lens = f.busy?.lens; if (lens) { f.busy.turn = clamp(Math.atan2(Math.sin(i.yaw - lens.yaw), Math.cos(i.yaw - lens.yaw)), -1.15, 1.15); f.busy.tip = clamp(i.pitch, -0.35, 0.8); f.yaw = lens.yaw; f.pitch = -0.5; } // they turn the lens, not themselves
    for (const k of ['stun', 'slow', 'melee', 'spotted', 'wait']) f[k] = Math.max(0, f[k] - dt);
    if (f.vault) {
      const v = f.vault; v.t += dt / v.time; const k = Math.min(1, v.t), s = k * k * (3 - 2 * k);
      f.x = v.x + (v.to.x - v.x) * s; f.z = v.z + (v.to.z - v.z) * s; f.y = v.y + (v.to.y - v.y) * s + Math.max(0, Math.sin(Math.PI * Math.min(1, k * 1.05))) * 0.92; f.low = Math.min(1, f.low + dt * 6);
      f.vx = f.vz = f.vy = 0;
      if (k >= 1 && v.to.rope) { f.vault = null; f.low = 0; this.hook(f, v.to.rope, v.to.y); return; }
      if (k >= 1) { f.vault = null; f.y = v.to.y; f.top = v.y; this.noise(f, v.soft ? 2 : 7); this.emit('land', { f, soft: v.soft }); }
      return;
    }
    if (f.rope) return this.hang(f, i, dt);
    // flat on the floor: slower to get into than a crouch, and the legs need room too
    const wantFlat = (i.prone && (f.flat > 0 || this.roomToLie(f))) || (f.flat > 0.05 && !w.fits(f.x, f.z, f.y, LOW, RADIUS - 0.03)); if (!f.flat) f.lie = f.yaw; const wasFlat = f.flat; f.flat = clamp(f.flat + dt * pace(f) * (wantFlat ? 1.15 : -0.95), 0, 1); if (f.flat >= 0.85 && wasFlat < 0.85) { this.noise(f, 3); this.emit('lie', { f }); } // a knee, a hand, then the belly
   
    if (f.flat) { f.lie += clamp(Math.atan2(Math.sin(f.yaw - f.lie), Math.cos(f.yaw - f.lie)), -2.4 * dt, 2.4 * dt); f.pitch = clamp(f.pitch, -1.5 + 0.9 * f.flat, 1.5 - 0.7 * f.flat); }
    const wantLow = f.busy?.kneel || (i.crouch && f.kick?.style !== 'boot') || f.flat > 0.05 || (f.low > 0.05 && !w.fits(f.x, f.z, f.y, TALL, RADIUS - 0.03));
    f.low = clamp(f.low + dt * (wantLow ? 4 : -3.4), 0, 1);
    const lean = holding || f.flat > 0.3 || f.shield > 0.3 ? 0 : i.lean, want = clamp(lean, -1, 1); // no leaning into a wall
    let room = want; if (want) { const e = f.eye, s = Math.sign(want), hit = w.ray(f.x, e.y, f.z, Math.cos(f.yaw) * s, 0, -Math.sin(f.yaw) * s, 0.55); if (hit) room = s * Math.min(Math.abs(want), Math.max(0, (hit.t - 0.17) / 0.36)); }
    f.lean += clamp((room - f.lean) * dt * 9, -dt * 4, dt * 4); if (Math.abs(room - f.lean) < 0.004) f.lean = room;
    const forward = -i.z, running = i.run && forward > 0.4 && f.low < 0.3 && !f.flat && !i.aim && !i.fire && f.reload <= 0 && !f.busy;
    f.running = running;
    let speed = f.flat > 0.02 ? PACE.crawl : f.low > 0.5 ? PACE.creep : running ? PACE.run : PACE.walk;
    if (i.aim) speed = Math.min(speed, PACE.aim); if (i.quiet && !running) speed = Math.min(speed, PACE.quiet); if (f.flat > 0.02 && f.flat < 0.95) speed *= 0.4;
    speed *= f.stats.move * f.pace0 * (f.slow > 0 ? 0.5 : 1) * (f.stun > 1 ? 0.7 : 1) * (1 - 0.32 * f.shield) * dragged(this, f);
    if (dragging) speed = Math.min(speed, BLEED.drag);
    if (holding || f.kick?.style === 'boot' || (this.phase === 'end' && this.over)) speed = 0;
    let mx = i.x, mz = i.z; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw), tx = (mx * c + mz * s) * speed, tz = (-mx * s + mz * c) * speed, k = 1 - Math.exp(-(l > 0.01 ? 11 : 14) * dt);
    f.vx += (tx - f.vx) * k; f.vz += (tz - f.vz) * k;
    const ox = f.x, oz = f.z;
    f.x += f.vx * dt; f.z += f.vz * dt;
    if (f.kick?.style === 'boot') this.lunge(f, dt); else if (f.busy?.stand) this.closeIn(f, dt);
    w.settle(f, f.y, f.tall); if (f.flat > 0.3) this.legs(f); this.fall(f, dt);
    if (this.phase === 'prep' && f.team === 'attack') { const dx = f.x - f.gate.x, dz = f.z - f.gate.z, d = Math.hypot(dx, dz); if (d > 4.5) { f.x = f.gate.x + (dx / d) * 4.5; f.z = f.gate.z + (dz / d) * 4.5; } }
    if (this.phase === 'prep' && f.team === 'defend' && !roomAt(f.x, f.z, f.y)) { f.x = ox; f.z = oz; } // nobody goes out before it starts
    const went = Math.hypot(f.x - ox, f.z - oz); f.pace = dt ? went / dt : 0;
    f.stepped += went;
    if (f.stepped > (running ? 1.35 : 0.95)) { f.stepped = 0; const loud = (running ? 11 : f.flat > 0.3 ? 1.5 : f.low > 0.5 ? 0 : f.pace < 1.95 ? 1.5 : 5) * f.tread; // slow is quiet, whichever way you do it
      if (loud) this.noise(f, loud); this.emit('step', { f, loud, inside: !!roomAt(f.x, f.z, f.y) }); }
    if (i.vault && !f.was.vault && !holding && !f.flat) { const d = facing(f.yaw), to = f.air ? null : this.outside(f) ?? w.vaultSpot(f.x, f.z, d.x, d.z, f.y); if (to && (this.phase !== 'prep' || (f.team === 'defend' ? !!roomAt(to.x, to.z, to.y) : true))) { const soft = i.quiet || f.low > 0.6; f.vault = { x: f.x, z: f.z, y: f.y, to, t: 0, soft, time: (soft ? 1.7 : 1) / pace(f) }; // slowly and carefully, or in one go
      this.breakGlassBetween(f, to); this.emit('vault', { f }); } }
  }
  // ---------- On a rope down the outside wall: attackers only ----------
  hook(f, r, y = f.y) { Object.assign(f, { rope: { ...r, t: 0, v: 0, gone: 0 }, x: r.x, z: r.z, y, vx: 0, vz: 0, vy: 0, air: false, top: y, running: false }); this.noise(f, 4); this.emit('rope', { f }); }
  /** Feet against the wall: up, down and sideways along it. */
  hang(f, i, dt) {
    const r = f.rope, w = this.world, x = r.axis === 'x', slide = i.z > 0.4 && i.run, speed = f.pace0 * (f.slow > 0 ? 0.5 : 1), over = this.phase === 'end' && this.over; r.t += dt; f.running = false; f.flat = Math.max(0, f.flat - dt * 4); f.low = Math.max(0, f.low - dt * 5); f.lean += clamp((f.busy ? 0 : i.lean) - f.lean, -dt * 5, dt * 5);
    const still = f.busy || f.kick || over, up = still ? 0 : -i.z * (i.aim ? 0.6 : i.quiet ? 0.7 : i.z < 0 ? (i.run ? 2.1 : 1.45) : slide ? 4.6 : 1.9) * speed; r.v += (up - r.v) * (1 - Math.exp(-9 * dt));
    let along = x ? Math.cos(f.yaw) : -Math.sin(f.yaw); if (Math.abs(along) < 0.3) along = x ? r.side : -r.side; const move = still ? 0 : i.x * Math.sign(along) * (i.quiet || i.aim ? 0.6 : 1.25) * speed * dt; let went = 0;
    const spot = (u, y) => { const n = w.rope(r.axis, r.at, r.side, u, y); return n && y <= n.hi + 0.02 && w.fits(n.x, n.z, Math.max(y, n.lo), 1.7, 0.26) ? n : null; };
    if (move && f.y > r.lo + 0.05) { const n = spot(r.u + move, f.y); if (n) { Object.assign(r, n); f.x = n.x; f.z = n.z; went += Math.abs(move); } }
    const y = clamp(f.y + r.v * dt, r.lo, r.hi); if (y !== f.y) { const n = spot(r.u, y); if (n) { went += Math.abs(y - f.y); f.y = y; r.lo = n.lo; r.hi = n.hi; } else r.v = 0; }
    f.pace = dt ? went / dt : 0; r.gone += went; f.top = f.y; f.vx = f.vz = 0;
    if (r.gone > 0.75) { r.gone = 0; const loud = (slide ? 9 : f.pace < 0.9 ? 1.5 : 5) * f.tread; this.noise(f, loud); this.emit('step', { f, loud, wall: true }); }
    if (f.y <= r.lo + 0.02 && i.z > 0.2 && r.t > 0.3) { f.rope = null; f.y = r.lo; this.noise(f, slide ? 10 : 3); this.emit('land', { f, soft: !slide }); return; } // back on their feet
    if (i.use && !f.was.use && f.y - r.lo < 1.7 && r.t > 0.3) { f.rope = null; f.air = true; return; }
    if (i.vault && !f.was.vault && !f.busy) { const c = this.climbIn(f); if (!c) return; const soft = i.quiet; f.rope = null; f.vault = { x: f.x, z: f.z, y: f.y, to: c.to, t: 0, soft, time: (soft ? 1.7 : 1.05) / pace(f) }; if (c.o?.pane) this.shatter(c.o.pane, f); this.emit('vault', { f }); }
  }
  /** What somebody on a rope could climb into from here: a window without boards, or the terrace at the top. */
  climbIn(f) {
    const r = f.rope, w = this.world; if (!r) return null;
    const o = w.openings.find((q) => q.type === 'window' && q.ext && q.axis === r.axis && q.at === r.at && r.u > q.a + 0.05 && r.u < q.b - 0.05 && f.y > q.y - 0.5 && f.y < q.y + 0.75);
    if (o) { const to = w.boarded(o) ? null : w.within(o, clamp(r.u, o.a + 0.3, o.b - 0.3)) ?? w.within(o); return to && { o, to }; }
    if (r.over && f.y > r.hi - 0.4) for (const d of [0.7, 0.9, 1.1]) { const n = r.at - r.side * d, x = r.axis === 'x' ? r.u : n, z = r.axis === 'x' ? n : r.u, y = w.floorAt(x, z, r.top); if (Math.abs(y - r.top) < 0.3 && w.fits(x, z, y, 1.1)) return { to: { x, z, y } }; }
    return null;
  }
  /** An attacker who climbs out of a window upstairs goes onto a rope, not into the street. */
  outside(f) {
    if (f.team !== 'attack' || this.phase !== 'action') return null; const d = facing(f.yaw), w = this.world;
    const o = w.openings.find((q) => { if (q.type !== 'window' || !q.ext || Math.abs(q.y - f.y) > 0.5) return false; const x = q.axis === 'x', n = ((x ? f.z : f.x) - q.at) * -q.out, u = x ? f.x : f.z; return n > 0 && n < 1.2 && u > q.a && u < q.b && (x ? d.z : d.x) * q.out > 0.7; }); if (!o || w.boarded(o)) return null;
    const r = w.rope(o.axis, o.at, o.out, clamp(o.axis === 'x' ? f.x : f.z, o.a + 0.3, o.b - 0.3), o.y); return r && r.lo < o.y - 1.5 && r.hi > o.y - 0.3 ? { x: r.x, z: r.z, y: Math.min(o.y, r.hi), rope: r } : null;
  }
  /** The step back before a kick, and the weight going into it. */
  lunge(f, dt) {
    const k = f.kick, B = BLOWS.boot, x = k.n.x !== 0, off = x ? (f.x - k.at.x) * k.n.x : (f.z - k.at.z) * k.n.z; k.from ??= off; const s = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, back = Math.max(k.from, BACK);
    const want = k.t < B.out ? k.from + (back - k.from) * s(k.t / B.back) : k.t < B.hit ? back + (REACH - back) * ((k.t - B.out) / (B.hit - B.out)) : REACH, step = clamp(want - off, -6 * dt, 3.4 * dt); f.x += k.n.x * step; f.z += k.n.z * step;
    const u = x ? 'z' : 'x', side = clamp(k.at[u] - f[u], -0.25, 0.25); f[u] += side * (1 - Math.exp(-5 * dt)); // in front of what they kick
  }
  /** Up to the work, so the hands can reach it. */
  closeIn(f, dt) {
    const b = f.busy; if (b.kind === 'ram') { const d = ramming(b.t).body; b.stand.x = b.at.x + b.nx * d; b.stand.z = b.at.z + b.nz * d; } // back, in, and on
    const s = b.stand, dx = s.x - f.x, dz = s.z - f.z, d = Math.hypot(dx, dz); if (d > (b.kind === 'ram' ? 0.001 : 0.03) && d < 1.8) { const k = Math.min(1, ((b.kind === 'ram' ? 3.2 : 1.5) * dt) / d); f.x += dx * k; f.z += dz * k; } }
  /** Where the hands belong during a job (at), where to stand for it, and whether to go down on one knee. */
  workplace(f, b) {
    const d = facing(f.yaw), ahead = (n, y) => ({ x: f.x + d.x * n, y: f.y + y, z: f.z + d.z * n }), on = (axis, at, t, u, y, far) => { const x = axis === 'x', s = Math.sign((x ? f.z : f.x) - at) || 1, p = (n) => (x ? { x: u, z: at + s * (t / 2 + n) } : { x: at + s * (t / 2 + n), z: u }); return { at: { ...p(0), y }, stand: p(far) }; }, mid = (w) => (w.from + w.to) / 2;
    switch (b.kind) {
      case 'seal': return on(b.wall.axis, b.wall.at, b.wall.t, b.wall.from + b.along, b.wall.y + 1.3, 0.62);
      case 'board': return on(b.o.axis, b.o.at, b.o.t, b.o.axis === 'x' ? b.o.x : b.o.z, b.o.y + 1.3, 0.66);
      case 'unboard': return on(b.wall.axis, b.wall.at, b.wall.t, mid(b.wall), b.wall.y + 1.3, 0.62);
      case 'charge': return on(b.spot.wall.axis, b.spot.wall.at, b.spot.wall.t, b.spot.wall.axis === 'x' ? b.spot.x : b.spot.z, b.spot.y ?? f.y + 1.25, 0.6);
      case 'cutter': return on(b.spot.wall.axis, b.spot.wall.at, b.spot.wall.t, b.spot.wall.axis === 'x' ? b.spot.x : b.spot.z, b.spot.y, 0.92);
      case 'spreader': { const w = b.door, u = w.kind === 'door' ? w.to - 0.05 : (w.axis === 'x' ? f.x : f.z) > mid(w) ? w.to - 0.12 : w.from + 0.12; return on(w.axis, w.at, w.t, u, w.y + 1.3, 0.86); }
      case 'snake': return { ...on(b.spot.wall.axis, b.spot.wall.at, b.spot.wall.t, b.spot.u, b.spot.y - 0.03, 0.62), kneel: true };
      case 'wedge': return { ...on(b.door.axis, b.door.at, b.door.t, mid(b.door), b.door.y + 0.06, 0.55), kneel: true };
      case 'rope': return { at: { x: b.rope.axis === 'x' ? b.rope.u : b.rope.face, y: f.y + 1.42, z: b.rope.axis === 'x' ? b.rope.face : b.rope.u } };
      case 'spikes': case 'camera': case 'tripwire': case 'wire': case 'floodlight': return { at: { x: b.spot.x, y: b.spot.y + 0.04, z: b.spot.z }, kneel: true };
      case 'ram': { const s = this.ramSpot(f); return s ? { at: { ...s.at, y: f.y + 1.2 }, nx: s.hit.nx, nz: s.hit.nz, stand: { x: s.at.x + s.hit.nx * RAM.far, z: s.at.z + s.hit.nz * RAM.far } } : {}; }
      case 'extinguisher': return { at: ahead(0.52, 1.36) };
      case 'mantlet': return { at: { x: b.spot.x, y: b.spot.y + 0.62, z: b.spot.z }, kneel: true, up: true };
      case 'satchel': return { at: ahead(0.52, 1.42) };
      case 'plant': return { at: ahead(0.5, 0.06), kneel: true };
      case 'defuse': { const v = b.item ?? this.device, x = f.x - v.x, z = f.z - v.z, l = Math.hypot(x, z) || 1; return { at: { x: v.x, y: v.y + 0.06, z: v.z }, stand: { x: v.x + (x / l) * 0.55, z: v.z + (z / l) * 0.55 }, kneel: true }; }
      case 'firstaid': { const o = this.team(f.team, true).filter((q) => q !== f && q.hp < q.max && apart(q, f) < 3).sort((a, c) => apart(a, f) - apart(c, f))[0]; return o ? { at: { x: o.chest.x + ((f.x - o.x) / (apart(o, f) || 1)) * 0.19, y: o.chest.y + 0.06, z: o.chest.z + ((f.z - o.z) / (apart(o, f) || 1)) * 0.19 }, stand: { x: o.x + ((f.x - o.x) / (apart(o, f) || 1)) * 0.62, z: o.z + ((f.z - o.z) / (apart(o, f) || 1)) * 0.62 } } : {}; }
      case 'revive': { const o = lies(b.mate), l = Math.hypot(f.x - o.x, f.z - o.z) || 1; return { at: { x: o.x, y: o.y + 0.2, z: o.z }, stand: { x: o.x + ((f.x - o.x) / l) * 0.6, z: o.z + ((f.z - o.z) / l) * 0.6 }, kneel: true }; }
      case 'free': case 'lead': case 'stay': return goalPlace(this, f, b.kind);
      case 'mic': { const e = f.eye, hit = this.world.ray(e.x, e.y, e.z, d.x, 0, d.z, 0.9); return hit ? { at: { x: e.x + d.x * hit.t, y: f.y + 1.35, z: e.z + d.z * hit.t } } : { at: ahead(0.5, 1.3) }; }
    }
    return {};
  }
  /** Is there space behind them for the legs? */
  roomToLie(f) { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); return !f.vault && [0.5, 0.95].every((d) => this.world.fits(f.x + s * d, f.z + c * d, f.y, FLAT, 0.17)); }
  /** Keeps the legs of somebody lying down out of the walls. */
  legs(f) { const s = Math.sin(f.lie), c = Math.cos(f.lie); for (const d of [0.95, 0.5]) { const p = { x: f.x + s * d, z: f.z + c * d }, x = p.x, z = p.z; this.world.settle(p, f.y, FLAT, 0.17); f.x += clamp(p.x - x, -0.05, 0.05); f.z += clamp(p.z - z, -0.05, 0.05); } this.world.settle(f, f.y, FLAT); }
  /** Keeps feet on the floor or the stairs, and drops whoever has neither under them. */
  fall(f, dt) {
    const floor = this.world.floorAt(f.x, f.z, f.y), up = floor - f.y;
    if (up > -0.35 && !f.air) { f.y += Math.abs(up) < 0.005 ? up : up * (1 - Math.exp(-22 * dt)); f.vy = 0; f.top = f.y; return; }
    f.air = true; f.top = Math.max(f.top ?? f.y, f.y); f.vy = (f.vy ?? 0) - 15 * dt; f.y += f.vy * dt;
    if (f.y > floor) return;
    f.y = floor; f.vy = 0; f.air = false; const drop = f.top - floor; f.top = f.y; this.noise(f, drop > 1.5 ? 13 : 7); this.emit('land', { f });
    if (drop > 2) this.hurt(f, (drop - 1.6) * 16, null, { how: 'The ground' });
  }
  breakGlassBetween(f, to) { const dx = to.x - f.x, dz = to.z - f.z, l = Math.hypot(dx, dz), hit = this.world.ray(f.x, f.y + 1.5, f.z, dx / l, 0, dz / l, l, true); if (hit?.kind === 'glass') this.shatter(hit.pane, f); }
  spread() { // friends don't stand inside each other
    const list = this.fighters.filter((f) => f.alive && !f.vault && !f.rope);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > 0.5 || d < 1e-4 || Math.abs(a.y - b.y) > 1.2) continue;
      const k = (0.5 - d) / d / 2; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k;
      this.world.settle(a, a.y, a.tall); this.world.settle(b, b.y, b.tall); if (a.flat > 0.3) this.legs(a); if (b.flat > 0.3) this.legs(b);
    }
  }
  noise(f, r) { if (f.team !== 'civil') this.noises.push({ x: f.x, z: f.z, y: f.y, r: r < 12 && this.sky.hush < 1 && !roomAt(f.x, f.z, f.y) ? r * this.sky.hush : r, team: f.team, by: f, at: this.time }); }

  // ---------- Hands ----------
  act(f, dt) {
    const i = f.input, was = f.was, g = f.guns[f.gun], s = f.stats, pressed = (k) => i[k] && !was[k];
    f.ads = clamp(f.ads + (i.aim && !f.running && f.reload <= 0 && !f.change && !f.toss && !f.busy && !f.vault && !f.kick ? dt : -dt) / (f.bot ? 0.16 : s.raise), 0, 1); if (f.running) f.wait = Math.max(f.wait, 0.22); // after a sprint the gun has to come up first
    f.bloom = Math.max(0, f.bloom - dt * 5); if (f.guard || f.shield) f.shield = clamp(f.shield + dt * pace(f) * (f.guard && f.gadgets && f.gun === 1 && !f.change && f.reload <= 0 && !f.busy && !f.toss && !f.vault && !f.rope && !f.kick && f.flat < 0.1 && !f.running ? 1.7 : -2.6), 0, 1);
    if (f.bot ? !!i.torch !== f.light : pressed('light')) { f.light = !f.light; this.emit('torch', { f }); }
    if (this.phase === 'end') { f.busy = null; f.was = { ...i }; return; }
    const took = (pressed('melee') || (pressed('fire') && f.busy?.kind === 'drag')) && !f.vault && grab(this, f); // a teammate on the floor: take hold, or let go
    this.useThings(f, dt); if (f.kick) this.kicking(f, dt);
    if (f.reload > 0) this.loading(f, dt, pressed('fire')); else f.load = null; if (f.change) this.changing(f, dt); if (f.toss) this.tossing(f, dt);
    if (f.left && (f.reload > 0 || f.busy || f.vault || f.change || f.toss || f.kick || f.running || !g.ammo)) f.left = 0; // whatever else the hands do ends a burst
    if (!f.busy && !f.vault && !f.change && !f.toss && !took) {
      if (pressed('swap')) { f.guard = false; f.change = { t: 0, time: f.stats.swap, to: 1 - f.gun, from: f.gun, done: false }; f.reload = 0; this.emit('swap', { f }); }
      else if (pressed('melee') && f.melee <= 0 && !f.flat) this.strike(f);
      else if (pressed('gadget')) this.useGadget(f);
      if (f.change || f.toss || f.busy) { /* hands full */ }
      else if (((i.reload && !was.reload) || (!g.ammo && pressed('fire'))) && f.reload <= 0 && !f.kick && g.ammo < s.clip && g.spare > 0) { f.load = load(g.id, s.reload, !g.ammo, Math.min(s.clip - g.ammo, g.spare)); f.reload = f.load.time; this.emit('reload', { f, id: g.id, time: f.reload }); }
      else if (((i.fire && (s.auto || !was.fire)) || f.left > 0) && f.wait <= 0 && f.reload <= 0 && f.melee < 0.3 && (f.flat < 0.05 || f.flat > 0.9) && !(this.phase === 'prep' && f.team === 'attack')) {
        if (g.ammo > 0) { this.shoot(f, g, s); if (s.burst) { f.left = g.ammo ? (f.left > 0 ? f.left : s.burst) - 1 : 0; f.wait = f.left ? s.delay : s.gap; } } else if (!was.fire) this.emit('dry', { f });
      }
    }
    if (f.guard && !f.gadgets) f.guard = false; if (f.guard && f.gun === 0 && !f.change && !f.busy && !f.kick && !f.vault && !f.rope && !f.reload) { f.change = { t: 0, time: f.stats.swap, to: 1, from: 0, done: false }; this.emit('swap', { f }); } // one hand for the shield leaves one for a pistol
    f.was = { ...i };
  }
  /** The hands go through it step by step; the rounds count from the moment they are in the gun. */
  loading(f, dt, fire) {
    const l = f.load, g = f.guns[f.gun], P = l.plan; if (fire && P.close && g.ammo > 0 && l.t < P.close) { l.t = P.close + 0.001; l.short = true; } // shells: enough is enough
    const was = l.t;
    const rate = l.rate * pace(f); l.t += dt * rate; f.reload = Math.max(0, (P.T - l.t) / rate);
    for (const [t, step] of P.marks) if (t >= was && t < l.t) { this.emit('load', { f, id: g.id, step }); if (step === 'in') { const n = Math.min(P.close ? 1 : f.stats.clip - g.ammo, g.spare); g.ammo += n; g.spare -= n; } }
    if (l.t >= P.T) { f.reload = 0; f.load = null; }
  }
  changing(f, dt) { const c = f.change; c.t += dt * pace(f); if (!c.done && c.t >= c.time * SWAP.change) { c.done = true; f.gun = c.to; f.bloom = 0; } if (c.t >= c.time) f.change = null; }
  /** Pin out, arm back, and it leaves the hand where they are looking by then. */
  tossing(f, dt) {
    const s = f.toss, was = s.t; s.t += dt * pace(f); if (was < TOSS.pin && s.t >= TOSS.pin) this.emit('pin', { f, kind: s.kind });
    if (was < TOSS.out && s.t >= TOSS.out) { const e = f.sight, d = s.d ?? f.look(), v = s.kind === 'satchel' ? TRAPS.satchel.speed : 10; if (!this.mirror) this.thrown.push({ kind: s.kind, x: e.x + d.x * 0.3, y: e.y, z: e.z + d.z * 0.3, vx: d.x * v + f.vx, vy: d.y * v + 2.6, vz: d.z * v + f.vz, yaw: f.yaw, t: THROWN[s.kind], by: f, team: f.team }); f.gadgets--; this.emit('gadget', { f, kind: s.kind }); }
    if (s.t >= TOSS.time) f.toss = null;
  }
  shoot(f, g, s) {
    g.ammo--; f.wait = s.delay; f.shotAt = s.quiet ? -9 : this.time; this.noise(f, s.loud);
    const e = f.sight, move = Math.hypot(f.vx, f.vz) / PACE.run, cone = s.pellets > 1 ? s.spread * (1 - 0.35 * f.ads) : (f.bot ? 1 : 0.18) * ((s.spread * (1 - 0.93 * f.ads) + move * 0.03 * (1 - 0.6 * f.ads)) * (1 - 0.25 * f.low) * (1 - 0.3 * f.flat) + f.bloom * 0.012 * (1 - 0.75 * f.ads)); // a player's gun wanders by itself, and bullets go where the barrel points
    f.bloom = Math.min(1, f.bloom + 0.2 * s.climb);
    if (this.mute) return; const ends = [];
    this.asSeen(f, () => { for (let n = 0; n < s.pellets; n++) {
      const a = this.random() * 6.283, r = Math.sqrt(this.random()) * cone, d = facing(f.yaw - Math.cos(a) * r, f.pitch + Math.sin(a) * r);
      ends.push(this.bullet(f, e, d, s));
    } });
    this.emit('shot', { f, from: e, ends, gun: s });
  }
  bullet(f, from, d, s) {
    const w = this.world; let o = { ...from }, power = 1, gone = 0;
    for (let n = 0; n < 7; n++) {
      const hit = w.ray(o.x, o.y, o.z, d.x, d.y, d.z, 70 - gone, true), t = hit?.t ?? 70 - gone, up = this.rayFighters(o, d, t, f), who = rayFallen(this, o, d, up?.t ?? t, f) ?? up, screen = this.rayShields(o, d, who?.t ?? t, f);
      if (screen) { const at = { x: o.x + d.x * screen.t, y: o.y + d.y * screen.t, z: o.z + d.z * screen.t }; this.emit('impact', { at, n: screen.n, hit: { kind: 'shield', cell: 2 }, soft: false }); this.dent(screen.f, s.damage * power, d); return at; }
      const plate = this.struck?.(o, d, who?.t ?? t, gone, power, s, f); if (plate) return plate; // the targets of the shooting range
      if (who) {
        const at = { x: o.x + d.x * who.t, y: o.y + d.y * who.t, z: o.z + d.z * who.t }, dist = gone + who.t, fall = 1 - 0.4 * clamp((dist - s.far) / s.far, 0, 1);
        this.emit('flesh', { at, dir: d, head: who.head, f: who.f });
        this.hurt(who.f, who.head ? Math.max(who.f.hp, s.damage) : s.damage * power * fall * (who.legs ? 0.75 : 1), f, { head: who.head, how: s.name, spot: at }); // one to the head is always enough
        return at;
      }
      const at = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
      if (!hit) return at;
      const gnome = this.placed.find((p) => SHOT[p.kind] && p.team !== f.team && this.near(p, o, d, t, ...SHOT[p.kind])); if (gnome) { this.breakGnome(gnome); return at; }
      const drone = this.phase === 'prep' && this.drones.find((p) => p.alive && p.team !== f.team && this.near(p, o, d, t, 0.08, 0.16)); if (drone) { drone.hit(f); return at; }
      if (hit.kind === 'glass') { this.shatter(hit.pane, f); }
      else {
        const soft = hit.kind === 'wall' && hit.wall.soft && hit.cell === 1;
        this.emit('impact', { at, n: { x: hit.nx, y: hit.ny, z: hit.nz }, hit: hit.box?.screen ? { kind: 'shield', cell: 2 } : hit, soft });
        if (!soft) return at;
        const along = (hit.wall.axis === 'x' ? at.x : at.z) - hit.wall.from;
        if (w.smash(hit.wall, along + d.x * 1e-3, at.y - hit.wall.y, s.hole)) { this.emit('wall', { wall: hit.wall }); this.sag(hit.wall, f, d); }
        power *= hit.wall.kind === 'wall' ? s.pierce ?? 0.68 : Math.max(0.85, s.pierce ?? 0);
      }
      const go = t + 0.02; o = { x: o.x + d.x * go, y: o.y + d.y * go, z: o.z + d.z * go }; gone += go;
    }
    return o;
  }
  near(p, o, d, max, up = 0.22, r = 0.2) { const y = (p.y ?? 0) + up, t = (p.x - o.x) * d.x + (y - o.y) * d.y + (p.z - o.z) * d.z; return t > 0 && t < max && Math.hypot(o.x + d.x * t - p.x, o.y + d.y * t - y, o.z + d.z * t - p.z) < r; }
  /** The first enemy a bullet meets. Friends are let through. */
  /** Is this spot behind somebody's shield, seen from there? */
  behind(f, from) { return f.shield > 0.7 && ((from.x - f.x) * -Math.sin(f.yaw) + (from.z - f.z) * -Math.cos(f.yaw)) / (Math.hypot(from.x - f.x, from.z - f.z) || 1) > 0.6; }
  /** The first raised shield in the way: { t, f, n }. It only stops what comes from in front. */
  rayShields(o, d, max, by) {
    let best = null; for (const f of this.fighters) {
      if (!f.alive || f.team === by.team || f.shield < 0.6) continue; const l = facing(f.yaw), into = d.x * l.x + d.z * l.z; if (into > -0.05) continue;
      const r = { x: Math.cos(f.yaw), z: -Math.sin(f.yaw) }, cx = f.x + l.x * SHIELD.out - r.x * SHIELD.left, cz = f.z + l.z * SHIELD.out - r.z * SHIELD.left, t = ((cx - o.x) * l.x + (cz - o.z) * l.z) / into; if (t < 0 || t > max || (best && t > best.t)) continue;
      const u = (o.x + d.x * t - cx) * r.x + (o.z + d.z * t - cz) * r.z, y = o.y + d.y * t, top = f.eye.y + 0.16; if (Math.abs(u) < SHIELD.wide && y < top && y > top - SHIELD.high) best = { t, f, n: l };
    }
    return best;
  }
  /** Every bullet pushes them back a little, and in the end the plate cracks. */
  dent(f, n, d) { f.plate = Math.max(0, f.plate - n); f.vx += d.x * 0.35; f.vz += d.z * 0.35; if (!f.plate) { f.gadgets = 0; f.guard = false; f.shield = 0; this.emit('cracked', { f, at: f.chest }); } }
  rayFighters(o, d, max, by) {
    let best = null;
    for (const f of this.fighters) {
      if ((!f.alive && !(f.bleeding && f.fellAt === this.time)) || f.team === by.team) continue; // the rest of the same blast still hits them
      const h = f.eye, c = f.chest, ball = (x, y, z, r) => { const a = x - o.x, b = y - o.y, k = z - o.z, t = a * d.x + b * d.y + k * d.z; return t > 0 && a * a + b * b + k * k - t * t < r * r ? t : null; };
      let t = ball(h.x, h.y + 0.02, h.z, 0.15), head = true, legs = false;
      if (t === null) { head = false; for (const [q, r] of f.flat > 0.4 ? [[0, 0.21]] : [[0.12, 0.24], [-0.1, 0.24], [-0.32, 0.21]]) { t = ball(c.x, c.y + q * (1 - f.low * 0.4), c.z, r); if (t !== null) break; } }
      if (t === null && f.flat > 0.4) { for (const k of [0.25, 0.5]) if (t === null) t = ball(f.x + Math.sin(f.lie) * k, f.y + 0.19, f.z + Math.cos(f.lie) * k, 0.2); if (t === null) { legs = true; for (const k of [0.8, 1.1]) if (t === null) t = ball(f.x + Math.sin(f.lie) * k, f.y + 0.14, f.z + Math.cos(f.lie) * k, 0.15); } }
      else if (t === null) { legs = true; for (const y of f.low > 0.5 ? [0.35] : [0.72, 0.5, 0.28]) { t = ball(f.x, f.y + y, f.z, 0.18); if (t !== null) break; } }
      if (t !== null && t < max && (!best || t < best.t)) best = { t, f, head, legs };
    }
    return best;
  }
  hurt(f, n, by, more = {}) {
    if (f.team === 'civil') return hurtHostage(this, f, n, by, more);
    if (f.bleeding && this.phase === 'action' && n > 0) return finish(this, f, by, more);
    if (!f.alive || this.phase !== 'action' || n <= 0) return;
    f.hp -= n; f.hurtAt = this.time; f.hurtFrom = by ? { x: by.x, z: by.z } : (more.at ?? null);
    if (by && by.team !== f.team) f.brain?.hit(by);
    if (f.busy) f.busy = null;
    this.emit('hurt', { f, by, n, ...more });
    if (f.hp > 0) return;
    const t = (p) => (this.tally[p.id] ??= { kills: 0, deaths: 0 });
    if (f === this.player) t({ id: 'you' }).deaths++;
    if (by && by.team !== f.team) { by.kills++; if (by === this.player) t({ id: 'you' }).kills++; }
    goDown(this, f, by, more);
  }
  /** V: a boot for doors, boards and thin walls, the stock of the gun for people and glass. It lands a moment later, in land(). */
  strike(f) {
    const e = f.sight, d = f.look(), w = this.world, hit = w.ray(e.x, e.y, e.z, d.x, d.y, d.z, 1.4, true), shut = this.phase === 'prep' && f.team === 'attack', over = this.boardsAt(f, 1.4), k = { style: 'butt', t: 0, landed: false }; f.reload = 0;
    const way = over ? null : w.openingAt(e, d, 1.4), door = way?.o.door && !way.o.door.open && !(hit && hit.t < way.t - 0.1) ? way : null; // also where it has been shot full of holes, and a foot aimed at one would go through
    const wall = over && !(hit && hit.t < over.t - 0.1) ? over.o.boards : door ? door.o.door : hit?.kind === 'wall' ? hit.wall : null;
    if (!shut && !this.asSeen(f, () => this.foeAhead(f)) && wall) {
      const x = wall.axis === 'x', side = Math.sign((x ? f.z : f.x) - wall.at) || 1, t = over && wall === over.o.boards ? over.t : door ? door.t : hit.t, from = wall.from + 0.2, to = wall.to - 0.2, u = clamp((x ? e.x + d.x * t : e.z + d.z * t), Math.min(from, to), Math.max(from, to)), low = wall.opening?.type === 'window' ? wall.opening.y0 + 0.2 : 0.35;
      const y = f.y + (wall.kind === 'door' ? 1.02 : clamp(e.y + d.y * t - f.y, low, Math.max(low, 1.2))), face = wall.at + side * (wall.t / 2);
      Object.assign(k, { style: 'boot', wall, at: x ? { x: u, y, z: face } : { x: face, y, z: u }, n: x ? { x: 0, y: 0, z: side } : { x: side, y: 0, z: 0 } });
    }
    f.kick = k; f.melee = BLOWS[k.style].time; this.noise(f, 6); this.emit('windup', { f, heavy: k.style === 'boot' });
  }
  foeAhead(f) { const e = f.sight, d = f.look(); return this.fighters.find((o) => (o.alive || o.bleeding?.t > 0.5) && foes(o, f) && apart(o, f) < 1.45 && ((o.x - f.x) * d.x + (o.z - f.z) * d.z) / Math.hypot(o.x - f.x, o.z - f.z) > 0.7 && this.world.clear(e, o.chest)); }
  kicking(f, dt) {
    const k = f.kick, B = BLOWS[k.style], was = k.t; k.t += dt; if (was < B.out && k.t >= B.out) this.emit('swing', { f });
    if (!k.landed && k.t >= B.hit) { k.landed = true; this.land(f, k); } if (k.t >= B.time) f.kick = null;
  }
  /** The moment it connects. */
  land(f, k) {
    const d = f.look(), w = this.world;
    if (k.style === 'boot') {
      const { wall, at, n } = k, dir = { x: -n.x, y: 0, z: -n.z }, along = (wall.axis === 'x' ? at.x : at.z) - wall.from; if (wall.open || Math.abs((f.x - at.x) * n.x + (f.z - at.z) * n.z) > 1.3) return; // somebody else was first
      const cell = w.ray(at.x + n.x * 0.05, at.y, at.z + n.z * 0.05, dir.x, 0, dir.z, 0.2)?.cell ?? 1; this.emit('boot', { f, wall, at, dir, n, on: wall.kind === 'wall' ? (cell === 2 ? 'metal' : 'wall') : wall.kind });
      if (wall.kind === 'door') return this.kick(wall, f, dir, at);
      if (wall.kind === 'boards') return this.batter(wall, f, dir, at);
      const soft = wall.soft && cell === 1; this.noise(f, 14); this.emit('impact', { at, n, hit: { kind: 'wall', wall, cell }, soft, melee: true });
      if (soft) { w.smash(wall, along, at.y - wall.y, 0.34); this.emit('wall', { wall, big: true, at, dir }); } return;
    }
    const foe = this.asSeen(f, () => this.foeAhead(f)); if (foe && this.behind(foe, f)) { foe.shield = 0; foe.stun = Math.max(foe.stun, 0.5); foe.slow = Math.max(foe.slow, 1.2); this.noise(f, 14); this.emit('impact', { at: { x: (f.x + foe.x) / 2, y: foe.chest.y, z: (f.z + foe.z) / 2 }, n: facing(foe.yaw), hit: { kind: 'shield', cell: 2 }, soft: false, melee: true }); return; } // knocked aside
    if (foe) { this.emit('flesh', { at: foe.chest, dir: d, f: foe }); this.hurt(foe, 200, f, { how: 'Bare hands' }); return; }
    if (this.phase === 'prep' && f.team === 'attack') return; const a = facing(f.yaw), wire = this.placed.find((p) => p.kind === 'wire' && foes(f, p) && Math.abs(p.y - f.y) < 0.7 && Math.hypot(p.x - f.x - a.x * 0.6, p.z - f.z - a.z * 0.6) < TRAPS.wire.r); if (wire) { this.noise(f, TRAPS.wire.loud); if ((wire.hits = (wire.hits ?? 0) + 1) >= TRAPS.wire.blows) this.breakGnome(wire); this.emit('rattle', { f, at: wire }); return; } // stamped flat
    const e = f.sight, hit = w.ray(e.x, e.y, e.z, d.x, d.y, d.z, 1.4, true); if (!hit) return;
    if (hit.kind === 'glass') return this.shatter(hit.pane, f);
    this.emit('impact', { at: { x: e.x + d.x * hit.t, y: e.y + d.y * hit.t, z: e.z + d.z * hit.t }, n: { x: hit.nx, y: hit.ny, z: hit.nz }, hit, soft: hit.wall?.soft && hit.cell === 1, melee: true });
  }
  /** A door gives way: it is on the floor a moment later. */
  giveWay(door, f, dir, soft = false) { this.world.openDoor(door); this.emit('door', { door, f, dir, soft }); const o = door.opening; this.falling.push({ t: this.time + 0.45, f, soft, at: { x: o.x + Math.sign(dir.x) * 0.9 * (o.axis === 'z'), y: o.y, z: o.z + Math.sign(dir.z) * 0.9 * (o.axis === 'x') } }); }
  kick(door, f, d, at = null) {
    door.kicks--; this.noise(f, 16);
    if (door.kicks > 0) { if (at && door.kicks === 1) this.world.smash(door, (door.axis === 'x' ? at.x : at.z) - door.from, at.y - door.y, 0.075); this.emit('stuck', { f, door, left: door.kicks, dir: d, at }); }
    else this.giveWay(door, f, d);
  }
  /** The boards right in front of somebody: { o, side, t }. */
  boardsAt(f, reach) { const a = this.world.openingAt(f.sight, f.look(), reach); return a && this.world.boarded(a.o) ? a : null; }
  /** Kicking boards: a hole first, and the lot comes down on the third. */
  batter(w, f, d, at) {
    w.kicks--; this.noise(f, 14); if (w.kicks <= 0) return this.unboard(w, f, d);
    this.world.smash(w, (w.axis === 'x' ? at.x : at.z) - w.from, at.y - w.y, 0.28); this.emit('crack', { wall: w, at, dir: d, f }); this.sag(w, f, d);
  }
  /** Boards with too many holes fall down by themselves. */
  sag(w, f, d) { if (w.kind === 'boards' && !w.open && this.world.loose(w)) this.unboard(w, f, d); }
  unboard(w, f, d = { x: 0, y: 0, z: 0 }, neat = false) { if (w.open) return; this.world.openDoor(w); this.emit('unboarded', { wall: w, f, dir: d, neat }); }
  shatter(pane, f) { if (this.world.shatter(pane)) { const o = pane.opening; this.noises.push({ x: o.x, z: o.z, y: o.y, r: 16, team: f?.team, by: f, at: this.time }); this.emit('glass', { pane }); } }

  // ---------- Holding a button: the smoke alarm, steel panels, breaching charges ----------
  /** What the use button would do here. */
  offer(f) {
    if (!f.alive || f.vault || f.rope) return null;
    const d = f.look(), e = f.sight;
    if (f.team === 'defend' && this.phase === 'action' && this.device && apart(f, this.device) < 1.25) return { kind: 'defuse', time: RULES.defuse, text: 'Take the battery out' };
    const hurtMate = care(this, f); if (hurtMate) return hurtMate; const aim = this.goal && goalOffer(this, f); if (aim) return aim;
    if (f.team === 'attack' && this.phase === 'action' && !this.goal && !this.device && !f.air) { const s = siteAt(f.x, f.z, f.y); if (s) return { kind: 'plant', time: RULES.plant, site: s, text: `Leave the smoke alarm here, at ${s.id}` }; }
    if (f.team === 'attack' && this.phase === 'action' && !f.air && f.flat < 0.3) { const rope = this.world.ropeNear(f.x, f.z, -Math.sin(f.yaw), -Math.cos(f.yaw), f.y); if (rope) return { kind: 'rope', time: RULES.rope, rope, text: 'Hook a rope onto this wall' }; }
    if (f.team === 'defend' && f.flat < 0.3) {
      const a = this.world.openingAt(e, d), hit = this.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, 1.9);
      if (a && this.world.boarded(a.o) && !(hit && hit.t < a.t - 0.35)) return { kind: 'unboard', time: RULES.unboard, wall: a.o.boards, text: 'Take the boards down' };
      if (a && this.world.canBoard(a.o) && !(hit && hit.t < a.t - a.o.t) && !this.inTheWay(a.o)) return { kind: 'board', time: RULES.board, o: a.o, side: a.side, text: a.o.type === 'window' ? 'Board up this window' : 'Board up this doorway' };
    }
    if (f.team === 'defend' && f.plates > 0 && f.flat < 0.3) {
      const hit = this.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, 1.7);
      if (hit?.kind === 'wall' && hit.wall.kind === 'wall' && roomAt(f.x, f.z, f.y)) { const along = (hit.wall.axis === 'x' ? e.x + d.x * hit.t : e.z + d.z * hit.t) - hit.wall.from; if (this.world.canReinforce(hit.wall, along)) return { kind: 'seal', time: RULES.seal, wall: hit.wall, along, text: `Bolt steel to this wall (${f.plates} left)` }; }
    }
    return null;
  }
  inTheWay(o) { return this.fighters.some((q) => q.alive && (o.axis === 'x' ? q.x > o.a - 0.2 && q.x < o.b + 0.2 && Math.abs(q.z - o.at) < o.t / 2 + 0.3 : q.z > o.a - 0.2 && q.z < o.b + 0.2 && Math.abs(q.x - o.at) < o.t / 2 + 0.3)); }
  useThings(f, dt) {
    if (!f.input.use) { if (f.busy && ['plant', 'defuse', 'seal', 'board', 'unboard', 'rope', 'revive', 'free', 'lead', 'stay'].includes(f.busy.kind)) { f.busy = null; } }
    else if (!f.busy && !f.was.use && !f.kick && !f.toss && !f.change) { const o = this.offer(f); if (o) { f.busy = { ...o, ...this.workplace(f, o), t: 0 }; f.reload = 0; this.emit('busy', { f, kind: o.kind }); } }
    const b = f.busy; if (!b) return;
    const knock = Math.floor(b.t / 0.42), was = b.t; b.t += dt * f.work * pace(f); if (b.kind === 'ram') { if (was < RAM.back && b.t >= RAM.back) this.emit('windup', { f }); if (was < RAM.go + 0.08 && b.t >= RAM.go + 0.08) this.emit('swing', { f }); } if (b.kind === 'board' && Math.floor(b.t / 0.42) !== knock) { this.emit('hammer', { f }); this.noise(f, 12); }
    if (b.kind === 'cutter' && Math.floor(b.t / 0.5) !== Math.floor(was / 0.5)) this.noise(f, 7); if (b.kind === 'spreader' && b.t < b.time * 0.72 && Math.floor(b.t / 0.55) !== Math.floor(was / 0.55)) { this.emit('pump', { f }); this.noise(f, 5); }
    if (b.lens) this.peep(f, b, was);
    if ((b.kind === 'plant' && this.device) || (b.kind === 'defuse' && (b.item ? b.item.off : !this.device))) { f.busy = null; return; } // somebody was quicker
    if (b.hit && b.t >= b.hit) { // these do their work halfway, and are put away after it
      b.hit = 0; if (b.kind === 'ram') this.ramDown(f);
      if (b.kind === 'cutter') this.cutOut(f, b);
      if (b.kind === 'spreader') this.pryOpen(f, b);
      if (b.kind === 'satchel') this.setOff(f);
      if (b.kind === 'extinguisher') { const e = f.eye, d = facing(f.yaw), hit = this.world.ray(e.x, e.y, e.z, d.x, 0, d.z, 2.4), far = hit ? Math.max(0.3, hit.t - 0.3) : 2.4; f.gadgets--; this.cloud({ x: f.x + d.x * far, z: f.z + d.z * far, y: f.y, r: 2.3, life: 9, white: true, by: f }); this.emit('gadget', { f, kind: 'extinguisher' }); }
    }
    if (b.mate && !b.mate.bleeding) { f.busy = null; return; } // too late
    if (b.t >= b.time) {
      f.busy = null; if (this.mirror && b.kind !== 'rope') return; // the host does the rest
      if (b.kind === 'revive') getUp(this, b.mate, f);
      if (b.kind === 'rope') this.hook(f, b.rope);
      if (b.kind === 'plant') this.plant(f, b.site); if (['free', 'lead', 'stay'].includes(b.kind)) goalDone(this, f, b.kind);
      if (b.item) this.took(f, b.item); else if (b.kind === 'defuse') { this.device.off = true; this.emit('alarmOff', { f, at: this.device }); this.finish('defend', 'The battery is out'); }
      if (b.kind === 'seal' && this.world.reinforce(b.wall, b.along)) { f.plates--; this.emit('sealed', { f, wall: b.wall }); }
      if (b.kind === 'board' && !this.inTheWay(b.o)) { const w = this.world.board(b.o, b.side); if (w) this.emit('boarded', { f, wall: w }); }
      if (b.kind === 'unboard') this.unboard(b.wall, f, undefined, true);
      if (b.kind === 'mic') { f.gadgets--; for (const o of this.fighters) if (o.alive && foes(o, f) && apart(o, f) < 11) { this.tell(f.team, o); this.ping(f.team, o); } this.emit('gadget', { f, kind: 'mic' }); }
      if (b.kind === 'firstaid') { f.gadgets--; for (const o of this.team(f.team, true)) if (apart(o, f) < 3) o.hp = Math.min(o.max, o.hp + 55); this.emit('gadget', { f, kind: 'firstaid' }); }
      if (b.kind === 'wedge' && !b.door.open && !b.door.wedged) { const o = b.door.opening, d = f.look(), away = Math.sign(o.axis === 'x' ? f.z - o.at : f.x - o.at) || 1; b.door.kicks += 3; b.door.wedged = true; f.gadgets--; this.placed.push({ kind: 'wedge', door: b.door, x: o.axis === 'x' ? o.x : o.at + away * 0.16, z: o.axis === 'x' ? o.at + away * 0.16 : o.z, y: f.y, yaw: Math.atan2(-d.x, -d.z), team: f.team, by: f }); this.emit('gadget', { f, kind: 'wedge' }); }
      if (b.kind === 'mantlet') { const s = b.spot, w = this.world; if (w.blocks(w.screenAt(s.x, s.z, s.y, s.axis), s.y)) return this.emit('nope', { f, text: 'Not enough room' }); this.placed.push({ kind: 'mantlet', ...s, screen: w.screen(s.x, s.z, s.y, s.axis), team: f.team, by: f, id: this.time + f.id }); f.gadgets--; this.emit('gadget', { f, kind: b.kind }); }
      if (LAID.includes(b.kind)) { this.placed.push({ kind: b.kind, ...b.spot, team: f.team, by: f, id: this.time + f.id }); f.gadgets--; this.emit('gadget', { f, kind: b.kind }); }
      if (b.kind === 'charge') { this.charges.push({ ...b.spot, by: f, team: f.team, t: 2.4 }); f.gadgets--; this.emit('planted', { f, at: b.spot }); }
    }
  }
  /** The smoke alarm goes down, with a battery that is nearly flat. From now on the clock is how long anyone can bear it. */
  plant(f, site) {
    const d = facing(f.yaw), p = { x: f.x + d.x * 0.5, z: f.z + d.z * 0.5 }; if (!this.world.fits(p.x, p.z, f.y, 0.4, 0.12) || !roomAt(p.x, p.z, f.y) || Math.abs(this.world.floorAt(p.x, p.z, f.y) - f.y) > 0.2) Object.assign(p, { x: f.x, z: f.z });
    this.device = { ...p, y: this.world.floorAt(p.x, p.z, f.y), yaw: f.yaw, site, by: f, at: this.time, next: 0 }; this.clock = RULES.fuse; forget(this, 'defend');
    this.emit('alarmSet', { f, site, at: this.device });
  }
  chargeSpot(f) {
    const e = f.sight, d = f.look(), hit = this.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, 1.7);
    if (hit?.kind !== 'wall' || !hit.wall.soft || (!hit.nx && !hit.nz)) return null;
    const x = e.x + d.x * hit.t, z = e.z + d.z * hit.t;
    return { wall: hit.wall, along: (hit.wall.axis === 'x' ? x : z) - hit.wall.from, x, y: hit.wall.y + 1.25, z, nx: hit.nx, nz: hit.nz };
  }

  // ---------- Gadgets ----------
  /** The handle is squeezed, and whatever they threw goes up. */
  setOff(f) { const p = satchelOf(this, f); if (!p) return; this.placed.splice(this.placed.indexOf(p), 1); this.burst({ x: p.x, y: p.y + 0.15, z: p.z }, { team: p.team, by: f, how: 'Remote Charge' }); }
  useGadget(f) {
    if (f.gadget === 'satchel' && (satchelOf(this, f) || this.thrown.some((g) => g.kind === 'satchel' && g.by === f))) { // one at a time: the next press sets it off
      if (!satchelOf(this, f)) return; if (this.phase !== 'action') return this.emit('nope', { f, text: 'Not before the attackers come' });
      f.busy = { kind: 'satchel', t: 0, time: 1.05, hit: 0.6, ...this.workplace(f, { kind: 'satchel' }) }; f.reload = 0; return this.emit('busy', { f, kind: 'satchel' });
    }
    if (f.gadgets <= 0 || (this.phase === 'prep' && f.team === 'attack')) { if (f.gadgets <= 0) this.emit('empty', { f }); return; }
    if (f.gadget === 'shield') { f.guard = !f.guard; f.reload = 0; this.emit('raise', { f, up: f.guard }); return; }
    if (f.flat > 0.3 && !THROWN[f.gadget]) return this.emit('nope', { f, text: 'Not lying down' });
    const d = f.look(), e = f.sight;
    if (f.gadget === 'charge') { const spot = this.chargeSpot(f); if (!spot) return this.emit('nope', { f, text: 'Needs a wall it can break' }); f.busy = { kind: 'charge', t: 0, time: 1.9, spot, ...this.workplace(f, { kind: 'charge', spot }) }; this.emit('busy', { f, kind: 'charge' }); return; }
    if (THROWN[f.gadget]) { f.toss = { t: 0, kind: f.gadget, d: f.bot ? d : null }; f.reload = 0; return this.emit('toss', { f, kind: f.gadget }); }
    const hold = (time, more) => { f.busy = { kind: f.gadget, t: 0, time, ...more, ...this.workplace(f, { kind: f.gadget, ...more }) }; f.reload = 0; this.emit('busy', { f, kind: f.gadget }); };
    if (f.gadget === 'mic') return hold(1.8);
    if (f.gadget === 'extinguisher') return hold(1.7, { hit: 0.75 });
    if (f.gadget === 'firstaid') { if (this.team(f.team, true).every((o) => o.hp >= o.max || apart(o, f) > 3)) return this.emit('nope', { f, text: 'Nobody here is hurt' }); return hold(3.2); }
    if (f.gadget === 'ram') { if (!this.ramSpot(f)) return this.emit('nope', { f, text: 'Needs a shut door or a thin wall' }); return hold(RAM.time, { hit: RAM.hit }); }
    if (f.gadget === 'cutter') { const spot = this.cutSpot(f); return spot ? hold(4.6, { hit: 4.05, spot }) : this.emit('nope', { f, text: 'Needs a thin wall, a door or steel' }); }
    if (f.gadget === 'spreader') { const spot = this.prySpot(f); return spot ? hold(3.9, { hit: 3.15, door: spot.wall }) : this.emit('nope', { f, text: 'Needs a shut door or boards' }); }
    if (f.gadget === 'snake') { const spot = this.snakeSpot(f); if (!spot) return this.emit('nope', { f, text: 'Needs a shut door or a thin wall' }); f.gadgets--; return hold(10, { spot, lens: spot.lens }); }
    if (f.gadget === 'wedge') { const door = this.doorAhead(f); if (!door || door.wedged) return this.emit('nope', { f, text: door ? 'Already wedged' : 'Needs a shut door' }); return hold(2, { door }); }
    if (f.gadget === 'mantlet') { const spot = screenSpot(this, f); return spot ? hold(2.6, { spot }) : this.emit('nope', { f, text: 'Not enough room' }); }
    if (LAID.includes(f.gadget)) { const p = { x: f.x + d.x * 0.55, z: f.z + d.z * 0.55 }; if (!this.world.fits(p.x, p.z, f.y, 0.5, 0.15)) Object.assign(p, { x: f.x, z: f.z }); p.y = this.world.floorAt(p.x, p.z, f.y); return hold(LAY[f.gadget] ?? 1.5, { spot: { ...p, yaw: f.yaw } }); }
  }
  doorAhead(f) { const e = f.eye, d = f.look(), hit = this.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, 1.7); return hit?.kind === 'wall' && hit.wall.kind === 'door' && !hit.wall.open ? hit.wall : null; }
  /** A shut door or a thin wall within reach, and where it would hit. */
  ramSpot(f, d = f.look()) {
    const e = f.eye, hit = this.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, 1.9);
    if (hit?.kind !== 'wall' || !(['door', 'boards'].includes(hit.wall.kind) || (hit.wall.soft && hit.cell === 1))) return null;
    return { hit, at: { x: e.x + d.x * hit.t, y: e.y + d.y * hit.t, z: e.z + d.z * hit.t }, d };
  }
  ramDown(f) {
    const b = f.busy.at, e = f.eye, x = b.x - e.x, y = b.y - e.y, z = b.z - e.z, l = Math.hypot(x, y, z) || 1, s = this.ramSpot(f, { x: x / l, y: y / l, z: z / l }); if (!s) return; // where it was aimed, wherever they look by now
    const { hit, at, d } = s, w = hit.wall; f.gadgets--; this.noise(f, 20); this.emit('gadget', { f, kind: 'ram', at, dir: d });
    if (w.kind === 'boards') return this.unboard(w, f, d);
    if (w.kind === 'door') return this.giveWay(w, f, d);
    this.world.smash(w, (w.axis === 'x' ? at.x : at.z) - w.from, 1.0 + f.y - w.y, 0.5); this.emit('impact', { at, n: { x: hit.nx, y: hit.ny, z: hit.nz }, hit, soft: true, melee: true }); this.emit('wall', { wall: w, big: true, at, dir: d });
  }
  /** Somewhere a cutting torch gets through: a thin wall, a door, boards, or the steel over any of them. */
  cutSpot(f) {
    const e = f.sight, d = f.look(), hit = this.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, 1.7); if (hit?.kind !== 'wall' || !hit.wall.soft || hit.wall.open || (!hit.nx && !hit.nz)) return null;
    const x = e.x + d.x * hit.t, z = e.z + d.z * hit.t; return { wall: hit.wall, along: (hit.wall.axis === 'x' ? x : z) - hit.wall.from, x, y: clamp(e.y + d.y * hit.t, f.y + CUT.from, f.y + CUT.to), z, nx: hit.nx, nz: hit.nz };
  }
  /** The piece falls out: big enough to look and shoot through, too small to climb through. */
  cutOut(f, { spot: s }) {
    if (s.wall.open || !this.world.smash(s.wall, s.along, s.y - s.wall.y, CUT.r, 2)) return; f.gadgets--; this.noise(f, 8);
    this.emit('cutout', { f, at: { x: s.x, y: s.y, z: s.z }, n: { x: s.nx, z: s.nz }, wall: s.wall }); this.sag(s.wall, f, { x: -s.nx, y: 0, z: -s.nz });
  }
  /** What a door spreader could go into: { wall }. */
  prySpot(f) { const over = this.boardsAt(f, 1.7); if (over) return { wall: over.o.boards }; const door = this.doorAhead(f); return door && { wall: door }; }
  pryOpen(f, { door: wall }) {
    if (wall.open) return; const x = wall.axis === 'x', s = Math.sign((x ? f.z : f.x) - wall.at) || 1, dir = { x: x ? 0 : -s, y: 0, z: x ? -s : 0 }; f.gadgets--; this.noise(f, 6); this.emit('gadget', { f, kind: 'spreader' });
    if (wall.kind === 'boards') this.unboard(wall, f, dir, true); else this.giveWay(wall, f, dir, true);
  }
  /** Where the end of a fibre-optic camera comes out: under a shut door, or through a hole as wide as a finger in a thin wall. */
  snakeSpot(f) {
    const e = f.sight, d = facing(f.yaw), low = this.world.ray(e.x, e.y, e.z, f.look().x, f.look().y, f.look().z, 1.8), hit = low?.kind === 'wall' && (low.nx || low.nz) ? low : this.world.ray(e.x, f.y + 0.5, e.z, d.x, 0, d.z, 1.7), w = hit?.kind === 'wall' && hit.wall; if (!w || w.open || !w.soft) return null;
    const x = w.axis === 'x', u = clamp((x ? e.x + d.x * hit.t : e.z + d.z * hit.t), w.from + 0.15, w.to - 0.15), s = Math.sign((x ? f.z : f.x) - w.at) || 1, y = f.y + (w.kind === 'door' ? 0.05 : 0.3), n = -s * (w.t / 2 + 0.05), there = x ? { x: u, z: w.at + n } : { x: w.at + n, z: u };
    return this.world.ray(there.x, y + 0.02, there.z, x ? 0 : -s, 0, x ? -s : 0, 0.25) ? null : { wall: w, u, y, lens: { ...there, y: y + 0.03, yaw: x ? (s > 0 ? 0 : Math.PI) : s > 0 ? Math.PI / 2 : -Math.PI / 2 } };
  }
  /** While they look through it: everybody it shows is marked for the team. The gadget button, or a shot, pulls it back. */
  peep(f, b, was) {
    const i = f.input, out = b.time - 0.6; if (was < 1.5 || b.t > out) return; if (['gadget', 'fire', 'melee', 'vault'].some((k) => i[k] && !f.was[k])) { b.t = out; return; }
    if (this.mirror) return; const { lens } = b, look = facing(lens.yaw + (b.turn ?? 0));
    for (const o of this.fighters) { if (!o.alive || o.team === f.team) continue; const x = o.x - lens.x, z = o.z - lens.z, d = Math.hypot(x, z); if (d < 11 && (x * look.x + z * look.z) / (d || 1) > 0.6 && (this.sees(lens, o.chest) || this.sees(lens, { x: o.x, y: o.y + 0.25, z: o.z }))) { this.tell(f.team, o); if (o.spotted <= 0) { this.ping(f.team, o); o.spotted = 1; this.emit('gnomeSaw', { p: { team: f.team }, f: o }); } } }
  }
  /** Something nobody can see through. */
  cloud(c) { const n = { age: 0, ...c }; this.clouds.push(n); this.emit('cloud', { c: n }); }
  // ---------- Light ----------
  /** How brightly everyone stands in the light, and where their flashlights end. A few people a step is enough. */
  shine() {
    const n = this.fighters.length; this.turn = ((this.turn ?? 0) + 1) % n;
    for (const k of [this.turn, (this.turn + (n >> 1)) % n]) {
      const f = this.fighters[k]; if (!f.alive) { f.light = false; f.spot = null; continue; }
      f.glow = this.lampLight(f.chest);
      if (!f.light) { f.spot = null; continue; }
      const e = f.sight, d = f.look(), t = Math.max(0.1, (this.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, BEAM.far)?.t ?? BEAM.far) - 0.1); f.spot = { x: e.x + d.x * t, y: e.y + d.y * t, z: e.z + d.z * t, t };
    }
  }
  /** Light from the lamps that still work, or the moon outside. 0: black, 1: well lit. */
  lampLight(p) {
    let sum = roomAt(p.x, p.z, p.y - 1) ? 0 : this.sky.glow + (this.sky.id === 'storm' ? flashAt(this.time) : 0);
    for (const l of this.world.map.lamps) { if (!l.on) continue; const x = l.x - p.x, y = l.y - 0.15 - p.y, z = l.z - p.z, d2 = x * x + y * y + z * z; if (d2 > 64 || Math.abs(y) > 2.6) continue; if (this.world.clear(p, { x: l.x, y: l.y - 0.15, z: l.z })) sum += l.power / (d2 + 1.5) * 0.8; }
    return Math.min(1, sum);
  }
  /** Is somebody's flashlight on this spot? */
  beamOn(q, except = null) {
    for (const f of this.fighters) {
      if (!f.light || !f.alive || f === except) continue; const e = f.sight, x = q.x - e.x, y = q.y - e.y, z = q.z - e.z, d = Math.hypot(x, y, z); if (d > BEAM.far) continue; const l = f.look();
      if ((x * l.x + y * l.y + z * l.z) / (d || 1) > BEAM.wide && this.world.clear(e, q)) return Math.min(1, 1.25 - d / BEAM.far);
    }
    for (const p of this.placed) if (p.on > this.time && lights(this, p, q)) return 1;
    return 0;
  }
  /** From how far away you can make somebody out: how much light they stand in, whether they carry some, whether they just fired, and the weather if either of you is out in it. */
  seenFrom(o, at) { return this.sky.far > 34 || (roomAt(o.x, o.z, o.y) && roomAt(at.x, at.z, at.y - 1)) ? this.lit(o, at) : Math.min(this.lit(o, at), this.sky.far); }
  /** The same, without the weather. */
  lit(o, at) {
    if (this.time - o.shotAt < 0.35) return 34; let far = 0;
    if (o.light) { const e = o.eye, l = o.look(), x = at.x - e.x, z = at.z - e.z, d = Math.hypot(x, z) || 1; far = (x * l.x + z * l.z) / d > 0.5 ? 34 : 13; if (far === 34) return far; }
    return Math.max(far, DARK + 30 * Math.min(1, o.glow * 1.5), DARK + 30 * this.beamOn(o.chest, o)) * (o.pace > 1.2 ? 1.2 : 1);
  }
  /** Can somebody at a see b? Walls and thick smoke are in the way; bullets don't mind the smoke. */
  sees(a, b) {
    for (const c of this.clouds) {
      const r = c.r * Math.min(1, c.age / 0.8, Math.max(0, c.life - c.age) / 2), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); if (l < 1.1 || r < 0.5 || Math.abs((a.y + b.y) / 2 - c.y - 1.2) > 2.2) continue;
      const ux = dx / l, uz = dz / l, along = (c.x - a.x) * ux + (c.z - a.z) * uz, off = Math.hypot(a.x + ux * along - c.x, a.z + uz * along - c.z); if (off >= r) continue;
      const half = Math.sqrt(r * r - off * off); if (Math.min(l, along + half) - Math.max(0, along - half) > 1.1) return false;
    }
    return this.world.clear(a, b);
  }
  /** Blinds whoever sees it: everyone but the thrower's friends. The thrower too, unless spare. */
  bang(at, team, by, reach = 8, spare = false) {
    this.emit('flash', { at }); this.noises.push({ x: at.x, z: at.z, y: at.y, r: 24, team, by, at: this.time });
    for (const f of this.fighters) { if (!f.alive || (f.team === team && (spare || f !== by))) continue; const d = Math.hypot(f.x - at.x, f.z - at.z); if (d < reach && this.sees(at, f.eye)) { const look = f.look(), e = f.eye, dot = ((at.x - e.x) * look.x + (at.z - e.z) * look.z) / (d || 1); f.stun = Math.max(f.stun, (dot > 0.2 ? 3.4 : 1.6) * (1 - d / 14)); } }
  }
  burst(at, g) {
    const w = this.world; this.emit('burst', { at }); this.noises.push({ x: at.x, z: at.z, y: at.y, r: 40, team: g.team, by: g.by, at: this.time });
    for (const q of w.walls) { if (!q.soft || q.open) continue; const along = q.axis === 'x' ? at.x : at.z, off = Math.abs((q.axis === 'x' ? at.z : at.x) - q.at); if (off < 1.3 && along > q.from && along < q.to && w.smash(q, along - q.from, at.y + 0.4 - q.y, 0.62 - off * 0.3)) this.emit('wall', { wall: q, big: true, at: { x: q.axis === 'x' ? along : q.at, y: at.y + 0.4, z: q.axis === 'x' ? q.at : along }, dir: { x: q.axis === 'x' ? 0 : Math.sign(q.at - at.x) || 1, y: 0, z: q.axis === 'x' ? Math.sign(q.at - at.z) || 1 : 0 } }); }
    for (const p of w.panes) if (!p.broken && Math.hypot(p.opening.x - at.x, p.opening.z - at.z) < 3 && at.y > p.opening.y - 0.3 && at.y < p.opening.y + 2.8) this.shatter(p, g.by);
    for (const f of this.fighters) { const d = Math.hypot(f.x - at.x, f.z - at.z); if ((f.alive || f.bleeding) && d < 5 && (w.clear(at, f.chest) || w.clear(at, f.eye))) { f.stun = Math.max(f.stun, 0.7); this.hurt(f, 150 * (1 - d / 5) * (this.behind(f, at) ? 0.35 : 1) * (f.team === g.team && f !== g.by ? 0.4 : 1), g.by, { how: g.how ?? 'Frag Grenade', at }); } }
    sweep(this, at);
  }
  breakGnome(p) { this.placed.splice(this.placed.indexOf(p), 1); this.emit('gnomeDown', { p }); }
  /** A mark on the spot where somebody was seen or heard. It stays put; they may not. */
  ping(team, f, stays = 3.5) { this.pings = this.pings.filter((p) => p.f !== f || p.team !== team); this.pings.push({ team, f, x: f.x, y: f.eye.y, z: f.z, at: this.time, stays }); }
  /** The team now knows where somebody is. */
  tell(team, f) { this.known[team].set(f, { x: f.x, z: f.z, y: f.y, at: this.time }); }
  gadgets(dt) {
    const w = this.world;
    for (const g of this.thrown) {
      g.t -= dt; g.vy -= 15 * dt;
      const v = Math.hypot(g.vx, g.vy, g.vz), far = v * dt, hit = v > 0.05 && w.ray(g.x, g.y, g.z, g.vx / v, g.vy / v, g.vz / v, far + 0.06, true);
      if (hit && hit.kind === 'glass') this.shatter(hit.pane, g.by);
      if (hit && hit.kind !== 'glass') { const dot = g.vx * hit.nx + g.vy * hit.ny + g.vz * hit.nz; g.vx = (g.vx - 1.45 * dot * hit.nx) * 0.72; g.vy = (g.vy - 1.45 * dot * hit.ny) * 0.72; g.vz = (g.vz - 1.45 * dot * hit.nz) * 0.72; if (v > 1.2) this.emit('clink', { at: { x: g.x, y: g.y, z: g.z } }); }
      else { g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; }
      const under = w.floorAt(g.x, g.z, g.y); if (g.y < under + 0.05) { g.y = under + 0.05; g.vy = Math.abs(g.vy) * (g.kind === 'satchel' ? 0.15 : 0.4); if (g.kind === 'satchel') { const k = Math.exp(-7 * dt); g.vx *= k; g.vz *= k; } }
      if (g.t > 0) continue; if (g.kind === 'satchel') { if (v > 0.5 && g.t > -2) continue; g.done = true; this.placed.push({ kind: 'satchel', x: g.x, y: under, z: g.z, yaw: g.yaw, team: g.team, by: g.by, id: this.time + g.by.id }); continue; }
      g.done = true; const at = { x: g.x, y: g.y + 0.15, z: g.z };
      if (g.kind === 'smoke') this.cloud({ x: g.x, z: g.z, y: g.y, r: 3.2, life: 14, by: g.by }); else if (g.kind === 'frag') this.burst(at, g); else this.bang(at, g.team, g.by);
    }
    this.thrown = this.thrown.filter((g) => !g.done);
    for (const c of this.charges) {
      const beep = Math.floor(c.t / 0.4); c.t -= dt; if (Math.floor(c.t / 0.4) !== beep && c.t > 0) this.emit('beep', { at: c });
      if (c.t > 0) continue;
      c.done = true; w.smash(c.wall, c.along, 1.1, 0.68, 2, c.wall.kind === 'wall'); if (c.wall.kind === 'door') { w.openDoor(c.wall); this.emit('door', { door: c.wall, f: c.by, dir: { x: -c.nx, y: 0, z: -c.nz } }); }
      for (const q of w.walls) if (q.kind === 'boards' && !q.open && (q === c.wall || (q.opening.level === c.wall.level && Math.hypot(q.opening.x - c.x, q.opening.z - c.z) < 2.2))) this.unboard(q, c.by, { x: -c.nx, y: 0, z: -c.nz });
      for (const p of w.panes) if (!p.broken && Math.hypot(p.opening.x - c.x, p.opening.z - c.z) < 3 && p.opening.level === c.wall.level) this.shatter(p, c.by);
      this.emit('boom', { at: { x: c.x, y: c.y, z: c.z }, n: { x: c.nx, z: c.nz }, wall: c.wall }); this.emit('wall', { wall: c.wall, big: true });
      this.noises.push({ x: c.x, z: c.z, y: c.wall.y, r: 40, team: c.team, by: c.by, at: this.time });
      sweep(this, { x: c.x, y: c.wall.y, z: c.z }, 1.8);
      for (const f of this.fighters) { const d = Math.hypot(f.x - c.x, f.z - c.z); if ((f.alive || f.bleeding) && d < 3.2 && Math.abs(f.y - c.wall.y) < 1.5 && w.clear({ x: c.x + c.nx * (((f.x - c.x) * c.nx + (f.z - c.z) * c.nz) > 0 ? 0.2 : -0.3), y: c.y, z: c.z + c.nz * (((f.x - c.x) * c.nx + (f.z - c.z) * c.nz) > 0 ? 0.2 : -0.3) }, f.chest)) { f.stun = Math.max(f.stun, 1); this.hurt(f, 120 * (1 - d / 3.2) * (f.team === c.team && f !== c.by ? 0.4 : 1), c.by, { how: 'Breaching Charge' }); } }
    }
    this.charges = this.charges.filter((c) => !c.done);
    for (const c of this.clouds) c.age += dt; this.clouds = this.clouds.filter((c) => c.age < c.life);
    for (const p of this.placed) {
      if (tick(this, p)) continue; if (p.kind === 'wedge') { if (p.door.open) p.done = true; }
      else if (p.kind === 'tripwire') { const ax = Math.cos(p.yaw), az = -Math.sin(p.yaw), f = this.fighters.find((o) => { if (!o.alive || !foes(o, p) || o.vault) return false; const s = clamp((o.x - p.x) * ax + (o.z - p.z) * az, -0.6, 0.6); return Math.abs(o.y - p.y) < 1 && Math.hypot(o.x - p.x - ax * s, o.z - p.z - az * s) < 0.32; }); if (f && this.phase === 'action') { p.done = true; this.ping(p.team, f); this.tell(p.team, f); this.bang({ x: p.x, y: p.y + 0.3, z: p.z }, p.team, p.by, 6, true); } }
      else if (p.kind === 'spikes') { const f = this.fighters.find((o) => o.alive && foes(o, p) && !o.vault && apart(o, p) < 0.75); if (f && this.phase === 'action') { p.done = true; f.slow = 3; this.tell(p.team, f); this.ping(p.team, f); this.noise(f, 14); this.emit('ouch', { f, at: p }); this.hurt(f, 25, p.by, { how: 'Caltrops' }); } }
      else if (this.phase === 'action') for (const f of this.fighters) if (f.alive && foes(f, p) && apart(f, p) < 6.5 && this.sees({ x: p.x, y: p.y + 0.45, z: p.z }, f.chest)) { if (f.spotted <= 0) { this.emit('gnomeSaw', { p, f }); this.ping(p.team, f); f.spotted = 1; } this.tell(p.team, f); }
    }
    this.placed = this.placed.filter((p) => !p.done);
  }

  // ---------- Who wins ----------
  chirps(dt) { const v = this.device; if (v && (v.next -= dt) <= 0) { v.next = 0.28 + 2.3 * Math.max(0, this.clock / RULES.fuse); this.emit('chirp', { at: v, left: this.clock / RULES.fuse }); } }
  judge(dt) {
    if (this.goal) return judgeGoal(this, dt);
    const a = this.team('attack', true).length, d = this.team('defend', true).length, v = this.device;
    this.chirps(dt);
    if (!d) this.finish('attack', a ? 'No defenders left' : 'Nobody left');
    else if (!a && !v) this.finish('defend', 'No attackers left'); // once it chirps, somebody still has to take the battery out
    else if (this.clock <= 0) { if (v) this.finish('attack', 'Nobody can stand the chirping'); else if (!this.team('attack', true).some((f) => f.busy?.kind === 'plant')) this.finish('defend', 'Out of time'); }
  }
  finish(team, why) {
    if (this.phase !== 'action') return;
    this.phase = 'end'; this.clock = RULES.end; this.over = { team, why, mine: team === this.side };
    this.score[team === this.side ? 0 : 1]++;
    this.emit('finish', this.over);
  }
}
export { HIGH };
