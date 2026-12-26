// The last seconds before you went down, kept as they happened and played back from the killer's chest camera. No graphics
// and no sound here: ending.js shows it. What is kept is a copy of every person, many times a second, and what happened.
export const REPLAY = { before: 5, after: 1.3, quick: [2.2, 0.8] }; // seconds shown before and after you go down. quick: when you are back in no time (skirmish.js)

const SMOOTH = ['x', 'y', 'z', 'pitch', 'low', 'flat', 'lean', 'vx', 'vz', 'ads', 'reload', 'wait', 'pace', 'stun'], TURNS = ['yaw', 'lie'];
const plain = (o) => o !== null && typeof o === 'object' && Object.getPrototypeOf(o) === Object.prototype;
const near = (a, b) => Math.hypot(b.x - a.x, b.z - a.z) < 1.5;

/** A copy of something that keeps changing: its own numbers, and one level of what hangs on it. */
function copy(o) {
  const own = { src: o, flat: {}, deep: {} };
  for (const k of Object.keys(o)) { const v = o[k]; if (k === 'brain') continue; if (plain(v)) own.deep[k] = { src: v, flat: { ...v } }; else if (k === 'guns') own.guns = v.map((g) => ({ ...g })); else own.flat[k] = v; }
  return own;
}

export class Recorder {
  constructor() { this.frames = []; this.clip = null; this.kept = null; }
  get full() { return !!this.kept; }
  /** Call once a frame, before the events are thrown away. */
  take(m) {
    if (m.phase === 'prep') return;
    this.frames.push({ t: m.time, clock: m.clock, fighters: m.fighters.map(copy), thrown: m.thrown.map(copy), placed: [...m.placed], charges: [...m.charges], device: m.device && copy(m.device), events: m.events.map((e) => ({ ...e })) });
    if (this.clip && !this.kept) { if (m.time >= this.clip.to) this.kept = this.frames.slice(); else return; }
    while (this.frames[0].t < m.time - REPLAY.before - 0.5) this.frames.shift();
  }
  /** Somebody went down, or was finished on the floor: this is the part to keep. at: when. */
  mark(f, by, at = f.fellAt) { this.clip = { from: at - (this.quick ? REPLAY.quick[0] : REPLAY.before), to: at + (this.quick ? REPLAY.quick[1] : REPLAY.after), at, victim: f, by }; this.kept = null; }
  /** Is there anything to show, seen by whoever did it? */
  get worth() { const c = this.clip; if (!this.full || !c.by || c.by === c.victim) return false; const k = this.kept.findIndex((q) => q.t >= c.at); return k > 0 && this.kept[k - 1].fighters.some((q) => q.src === c.by && q.flat.alive); }
}

/** Plays a recording: `match` looks like the match did then, `killer` is whose eyes it is seen through. */
export class Playback {
  constructor(m, rec) {
    this.live = m; this.frames = rec.kept; this.at = 0; this.time = Math.max(rec.clip.from, this.frames[0].t); this.to = rec.clip.to; this.done = false; this.same = new Map(); this.ghosts = new Map();
    for (const c of this.frames[0].fighters) { const g = Object.create(Object.getPrototypeOf(c.src)); g.guns = c.guns.map((q) => ({ ...q })); this.ghosts.set(c.src, g); }
    this.match = Object.assign(Object.create(m), { fighters: [...this.ghosts.values()], player: this.ghosts.get(m.player) ?? null, events: [], phase: 'action' }); this.killer = this.ghosts.get(rec.clip.by); this.victim = this.ghosts.get(rec.clip.victim);
    while (this.at < this.frames.length - 2 && this.frames[this.at + 1].t <= this.time) this.at++; this.pose();
  }
  /** The same thing in every frame stays the same thing here: what is drawn is looked up by it. */
  put(c, into = null) { let o = into ?? this.same.get(c.src); if (!o) this.same.set(c.src, (o = {})); Object.assign(o, c.flat); for (const [k, d] of Object.entries(c.deep ?? {})) o[k] = this.put(d); return o; }
  step(dt) {
    if (this.done) return; this.time += dt; const { frames } = this;
    while (this.at < frames.length - 1 && frames[this.at + 1].t <= this.time) { this.at++; for (const e of frames[this.at].events) this.match.events.push(this.told(e)); }
    this.pose(); if (this.time >= this.to || this.at >= frames.length - 1 || !this.killer.alive) this.done = true;
  }
  /** An event, about the people in the replay instead of the real ones. */
  told(e) { const n = { ...e }; for (const [k, v] of Object.entries(n)) if (this.ghosts.has(v)) n[k] = this.ghosts.get(v); return n; }
  pose() {
    const a = this.frames[this.at], b = this.frames[this.at + 1] ?? a, k = b === a ? 0 : Math.max(0, Math.min(1, (this.time - a.t) / (b.t - a.t))), m = this.match;
    a.fighters.forEach((c, n) => {
      const g = this.ghosts.get(c.src), p = c.flat, q = b.fighters[n].flat; this.put(c, g); c.guns.forEach((s, i) => Object.assign(g.guns[i], s));
      if (p.alive !== q.alive || !near(p, q)) return;
      for (const s of SMOOTH) if (typeof p[s] === 'number' && typeof q[s] === 'number') g[s] = p[s] + (q[s] - p[s]) * k; for (const s of TURNS) g[s] = p[s] + Math.atan2(Math.sin(q[s] - p[s]), Math.cos(q[s] - p[s])) * k;
      if (c.deep.rope && b.fighters[n].deep.rope) g.rope.u += (b.fighters[n].deep.rope.flat.u - g.rope.u) * k;
      for (const s of ['busy', 'kick', 'vault', 'load', 'change', 'toss']) { const from = c.deep[s], to = b.fighters[n].deep[s]; if (from && to && from.src === to.src) g[s].t += (to.flat.t - from.flat.t) * k; }
    });
    m.time = this.time; m.clock = a.clock; m.thrown = a.thrown.map((c) => this.put(c)); m.placed = a.placed; m.alarms = this.live.alarms; m.charges = a.charges; m.device = a.device && this.put(a.device);
  }
  /** Smoke is one and the same cloud then and now, only younger. Sets it back, and returns what puts it right again. */
  thin() { const ago = this.live.time - this.time, was = this.live.clouds.map((c) => [c, c.age]); for (const [c, age] of was) c.age = Math.max(0, age - ago); return () => { for (const [c, age] of was) c.age = age; }; }
}
