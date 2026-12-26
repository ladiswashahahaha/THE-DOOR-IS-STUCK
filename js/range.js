// The shooting range: a match with nobody else in it. Targets fall when they have had enough and say what hit them, bullets and gear come
// back by themselves, you can do what both sides can do, and there are three courses: plywood people against the clock, and the two with
// real ones, which are in courses.js. Nothing in here counts for ranks.
import { Fighter, Match, IDLE, facing } from './match.js';
import { briefing } from './brief.js';
import { HELMET, SIDES, VEST, bestText, clock, freshBot, phaseOf, startHold, startLive, stepCourse, timeOf } from './courses.js';
import { RULES, SKILLS, opsOf } from './ops.js';
import { putBack } from './skirmish.js';
import { useMap } from './map.js';
import { World } from './world.js';

const W = { rise: 0.22, back: 1.6, refill: 2.2, near: 9, sign: 1.6, ready: 3, foes: 12, friends: 3, fine: 5, breath: 3.5, heal: 20 }; // seconds and metres. sign: how close to one you can start a course. fine: seconds for shooting somebody with their hands up. breath, heal: against enemies, seconds without being hit before you get better, and how much a second
const HEAD = { r: 0.115, y: 1.62 }, BODY = { w: 0.235, y0: 0.5, y1: 1.46 }; // the parts of a target that count, above the floor
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CALLED = { paper: 'Start the target course', live: 'Start the course against enemies', hold: 'Start the defense course' };

export class Range extends Match {
  /** kit: a loadout. best: the fastest target course so far, in seconds. bests: the same for the other two, by name (keyOf in courses.js). kitFor: your loadout for a side, for the courses that need the other one. */
  constructor({ kit, side = 'attack', name = 'You', best = null, bests = {}, kitFor = null, skill = 'normal', sky = 'clear', seed = Math.random } = {}) { super({ map: 'range', sky, side, skill, name, size: [1, 1], seed }); Object.assign(this, { range: true, kit, best, bests, kitFor, skillId: SKILLS[skill] ? skill : 'normal', sites: [], round: 1, course: null, said: null, saidAt: -9, saidFor: 5 }); }
  begin() {
    useMap(this.map.id); const at = this.map.first; Object.assign(this, { phase: 'action', clock: 3600, over: null, device: null, noises: [], pings: [], drones: [], known: { attack: new Map(), defend: new Map(), range: new Map() }, roundTime: 0 });
    this.player = Object.assign(new Fighter(0, this.people[0].name, this.side, this.kit, false), { person: this.me, light: false, x: at.x, y: at.y, z: at.z, yaw: at.yaw }); this.again(); { const b = briefing(this.world); this.brief = { ...b, roam: b.roam.filter((p) => this.map.inside.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1)) }; } this.emit('round', {});
  }
  /** Everything whole again: walls, doors, windows, targets, and nobody else here. */
  again() {
    this.world = new World(); Object.assign(this, { fighters: [this.player], sites: [], device: null, job: null, noises: [], pings: [], thrown: [], placed: [], charges: [], clouds: [], falling: [] }); for (const k of Object.values(this.known)) k.clear(); const f = this.player; Object.assign(f, { vault: null, rope: null, busy: null, kick: null, toss: null, stun: 0 }); this.world.settle(f, f.y, f.tall);
    this.targets = this.map.lanes.map((l, id) => ({ id, kind: l.kind, x: l.x, y: 0, z: l.z, yaw: -Math.PI / 2, run: l.run ?? null, way: 1, up: true, lift: 1, hits: [], taken: 0, shots: 0, since: null, wait: 0 }));
  }
  /** Something else in the hands, from either side. Puts the place back together too, because the pictures are made again anyway. */
  equip(kit, side) { const { x, y, z, yaw, pitch } = this.player; Object.assign(this, { kit, side, course: null }); this.player = Object.assign(new Fighter(0, this.player.name, side, kit, false), { person: this.me, light: false, x, y, z, yaw, pitch }); this.again(); }
  say(text, time = 5) { this.said = text; this.saidAt = this.time; this.saidFor = time; }
  /** Other bots from now on. A course against the old ones doesn't count any more. */
  setSkill(id) { if (!SKILLS[id] || id === this.skillId) return; this.skillId = id; this.skill = SKILLS[id]; if (this.course?.live) this.home('Other enemies. Start the course again'); }
  /** Back to where the courses start, in one piece. */
  home(text) { const f = this.player, { x, y, z, yaw } = this.map.home, light = f.light; this.course = null; this.skill = SKILLS[this.skillId]; this.again(); putBack(this, f, { x, y, z }, yaw); f.light = light; if (text) this.say(text, 9); this.emit('rebuilt', { yaw }); }
  /** With people in the course nobody bleeds out: down is down, and you are back in a moment. */
  get quick() { return !!this.course?.live; }
  arriving() { return false; }
  fresh(f) { if (f.bot) freshBot(this, f); }

  step(dt, input = null) {
    const f = this.player, c = this.course, held = c?.state === 'ready'; if (this.phase === 'action' && !this.device) this.clock = 3600; const from = this.events.length;
    super.step(dt, held && input ? { ...input, x: 0, z: 0, fire: false, vault: false, melee: false, gadget: false } : input);
    for (const e of this.events.slice(from)) if (e.type === 'burst') this.blast(e.at, 5, 150); else if (e.type === 'boom') this.blast(e.at, 3.2, 120);
    for (const g of f.guns) g.spare = g.s.spare; if (c?.live) { f.full ??= f.gadgets; if (f.alive && this.time - f.hurtAt > W.breath) f.hp = Math.min(f.max, f.hp + W.heal * dt); for (const t of this.targets) this.stand(t, dt); return this.running(dt); } f.plates = RULES.plates; // there is always more of everything
    if (f.gadgets < f.full) { if ((f.empty = (f.empty ?? 0) + dt) > W.refill && !f.busy && !f.toss) { f.gadgets++; f.empty = 0; } } else { f.full ??= f.gadgets; f.empty = 0; }
    if (this.time - f.hurtAt > 3) f.hp = Math.min(f.max, f.hp + 30 * dt);
    for (const p of this.placed) if (['spikes', 'tripwire', 'wire', 'floodlight'].includes(p.kind) && p.team !== 'range') { p.age = (p.age ?? 0) + dt; if (p.age > 2.5) p.team = 'range'; } // nobody else is here to walk into them, so they will do for you
    for (const t of this.targets) this.stand(t, dt); this.running(dt);
  }
  judge() {} // nobody wins
  /** With people in the course the battery is only one of many, so that the match goes on. */
  finish(team, why) { if (!this.course?.live) return super.finish(team, why); if (this.device?.off) { this.device = null; this.say('The battery is out'); } }
  /** It hurts, but you can't die here, unless you asked for enemies. */
  hurt(f, n, by, more) { const c = this.course; if (c?.state === 'lost' && f === this.player) return; super.hurt(f, c?.live ? (f === this.player ? (more?.head ? Math.min(n, HELMET) : n * VEST) : n) : Math.min(n, f.hp - 1), by, more); }

  // ---------- Targets ----------
  stand(t, dt) {
    if (t.course) { if (!t.up && !t.done && this.course?.state === 'run' && Math.abs(t.y - this.player.y) < 1.5 && Math.hypot(t.x - this.player.x, t.z - this.player.z) < W.near && this.world.clear(this.player.eye, { x: t.x, y: t.y + 1.3, z: t.z })) { t.up = true; this.emit('target', { at: t, what: 'up' }); } }
    else if (!t.up && (t.wait -= dt) <= 0) { Object.assign(t, { up: true, hits: [], taken: 0, shots: 0, since: null }); this.emit('target', { at: t, what: 'up' }); }
    t.lift = clamp(t.lift + (t.up ? dt : -dt) / W.rise, 0, 1);
    if (t.run && t.up) { t.z += t.way * 1.9 * dt; if (t.z > t.run[1]) t.way = -1; if (t.z < t.run[0]) t.way = 1; }
  }
  /** Called for every stretch of a bullet's way. Returns where it stops, if it does. */
  struck(o, d, far, gone, power, s, f) {
    const list = []; for (const t of this.targets) {
      if (t.lift < 0.85) continue; const n = facing(t.yaw + Math.PI), down = d.x * n.x + d.z * n.z; if (Math.abs(down) < 0.05) continue; const k = ((t.x - o.x) * n.x + (t.z - o.z) * n.z) / down; if (!(k > 0 && k < far)) continue;
      const x = o.x + d.x * k, y = o.y + d.y * k - t.y, z = o.z + d.z * k, u = (x - t.x) * n.z - (z - t.z) * n.x, head = Math.hypot(u, y - HEAD.y) < HEAD.r; if (head || (Math.abs(u) < BODY.w && y > BODY.y0 && y < BODY.y1)) list.push({ t, k, u, v: y, head, at: { x, y: y + t.y, z } });
    }
    for (const h of list.sort((a, b) => a.k - b.k)) {
      const dist = gone + h.k, n = h.head ? 100 : s.damage * power * (1 - 0.4 * clamp((dist - s.far) / s.far, 0, 1)), steel = h.t.kind === 'steel'; this.mark(h.t, n, h.head, dist, h, s.pellets);
      this.emit('target', { at: h.at, what: steel ? 'steel' : 'paper', dir: d }); if (steel) return h.at; // paper and plywood don't stop anything
    }
    return null;
  }
  mark(t, n, head, dist, h = null, pellets = 1) {
    if (!t.up) return; if (h && t.hits.length < 60) t.hits.push({ u: h.u, v: h.v }); t.since ??= this.time; if (t.last !== this.time) { t.shots++; t.load = 0; } t.last = this.time; t.load += n; t.taken += n; const far = Math.round(dist * 10) / 10;
    if (t.friend) { t.up = false; t.done = true; this.course.fines++; this.emit('target', { at: t, what: 'friend' }); return this.say(`Hands up: ${W.fine} seconds extra`); }
    const down = t.taken >= 100, part = !h ? 'Blast' : head ? 'Head' : 'Body', sum = `${part}, ${Math.round(t.load)}${pellets > 1 ? ' together' : ''} at ${far} m`;
    if (!down) return this.say(sum);
    const took = this.time - t.since; this.say(`${sum}. Down in ${t.shots} ${t.shots === 1 ? 'shot' : `shots, ${took.toFixed(2)} s`}`); t.up = false; t.wait = W.back; if (t.course) { t.done = true; this.course.left--; } this.emit('target', { at: t, what: 'down' });
  }
  blast(at, reach, most) { for (const t of this.targets) { const c = { x: t.x, y: t.y + 1, z: t.z }, d = Math.hypot(t.x - at.x, t.z - at.z); if (t.up && d < reach && Math.abs(t.y - at.y) < 1.8 && this.world.clear(at, c)) this.mark(t, most * (1 - d / reach), false, Math.hypot(t.x - this.player.x, t.z - this.player.z)); } }

  // ---------- The course ----------
  offer(f) {
    const mine = super.offer(f), able = mine?.kind === 'plant' && f === this.player ? null : mine; if (this.course?.live || f !== this.player) return this.course?.state === 'ready' && f === this.player ? null : able;
    if (this.course?.state === 'ready') return null; const s = !this.course && Math.abs(f.y) < 1 && this.map.signs.map((q) => ({ ...q, far: Math.hypot(f.x - q.x, f.z - q.z) })).sort((a, b) => a.far - b.far)[0]; if (s && s.far < W.sign) return { kind: 'course', id: s.id, time: 0.7, text: CALLED[s.id] + bestText(this, s.id) };
    if (able) return able; f.team = this.other(this.side); try { return super.offer(f); } finally { f.team = this.side; } // steel, boards and ropes, whichever side you came as
  }
  useThings(f, dt) {
    if (!f.input.use && f.busy?.kind === 'course') f.busy = null; const b = f.busy; super.useThings(f, dt); if (b?.kind === 'course' && !f.busy && b.t >= b.time) this.ready(b.id);
  }
  /** On the mark: a whole house, and other people in it every time. */
  ready(id = 'paper') {
    const side = SIDES[id]; if (side && side !== this.side) { this.side = side; this.kit = this.kitFor?.(side) ?? opsOf(side)[0].id; this.player = Object.assign(new Fighter(0, this.player.name, side, this.kit, false), { person: this.me, light: this.player.light }); }
    const f = this.player, s = id === 'hold' ? this.map.hold : this.map.start; this.again(); Object.assign(f, { x: s.x, y: s.y, z: s.z, vx: 0, vz: 0, reload: 0, load: null, hp: f.max, gun: 0 }); for (const g of f.guns) g.ammo = g.s.clip; if (f.full) f.gadgets = f.full; this.said = null; this.emit('rebuilt', { yaw: s.yaw });
    if (id !== 'paper') { f.plates = id === 'hold' ? RULES.plates + 2 : 0; this.course = (id === 'live' ? startLive : startHold)(this); return; }
    const spots = [...this.map.course].sort(() => this.random() - 0.5).slice(0, W.foes + W.friends); this.targets.push(...spots.map((p, k) => ({ id: 100 + k, kind: 'paper', x: p.x, y: p.y, z: p.z, yaw: (p.turn * Math.PI) / 2, run: null, up: false, lift: 0, hits: [], taken: 0, shots: 0, since: null, wait: 0, course: true, friend: k >= W.foes, done: false })));
    this.course = { id, state: 'ready', t: -W.ready, left: W.foes, n: W.foes, fines: 0 };
  }
  running(dt) {
    const c = this.course; if (!c) return; const was = c.t; c.t += dt;
    if (c.state === 'ready') { if (c.t >= 0) { c.state = 'run'; this.emit('course', { what: 'go' }); } else if (Math.floor(was) !== Math.floor(c.t)) this.emit('course', { what: 'beep' }); return; }
    if (c.state === 'rest' && c.t < 0 && c.t > -3 && Math.floor(was) !== Math.floor(c.t)) this.emit('course', { what: 'beep' }); if (c.live) return stepCourse(this, c, dt);
    if (c.left > 0) { if (c.t > 600) this.course = null; return; }
    const time = c.t + c.fines * W.fine, best = this.best === null || time < this.best, before = this.best; if (best) this.best = time; this.course = null; this.last = time;
    this.emit('course', { what: 'done', time, best, text: `${clock(time)}${c.fines ? `, with ${c.fines * W.fine} s extra` : ''}. ${best ? (before === null ? 'Your first time' : `Your best, by ${(before - time).toFixed(1)} s`) : `Your best is ${clock(before)}`}` });
  }
  /** For the writing on the screen. */
  get clockText() { const c = this.course; return c?.live ? timeOf(c, this.device && this.clock) : c ? (c.state === 'ready' ? String(Math.ceil(-c.t)) : clock(c.t + c.fines * W.fine)) : this.last !== undefined ? clock(this.last) : '0:00.0'; }
  get phaseText() { return this.course?.live ? phaseOf(this.course) : this.course ? (this.course.state === 'ready' ? 'Get ready' : `${this.course.left} to go`) : this.best !== null ? `Best ${clock(this.best)}` : 'The Range'; }
  get bar() { return this.said && this.time - this.saidAt < this.saidFor ? { text: this.said, k: null } : null; }
}
export { IDLE };
