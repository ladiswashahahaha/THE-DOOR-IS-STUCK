// Solo missions: three that teach the game, and eight with a job to do. Each is an ordinary match (or the shooting range) with its own
// people, weather, briefing and goal, and up to three stars: one for finishing it and one for each extra. Bots play in them as they always
// do. No graphics, no page elements: the screens are in missionscreen.js, and hud.js writes down what `todo` says.
import { Match } from './match.js';
import { Range } from './range.js';
import { RULES } from './ops.js';
import { SPAWNS, roomAt } from './map.js';
import { putBack } from './skirmish.js';
import { hostageOf, outside } from './modes.js';

const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, ((a.y ?? 0) - (b.y ?? 0)) * 1.4), place = (f) => ({ x: f.x, y: f.y, z: f.z });
const JOB = { take: 4, near: 7, chirp: 3.4, rest: 12, hunt: 14, gap: 1 }; // seconds to take a battery out; metres from which you notice an alarm you are looking for; seconds between chirps, between waves, and between two sightings of the last defender; metres from an alarm to the next doorway

// ---------- The extras ----------
// say: what it says on the screen. ok: is it done, going by what has happened so far (s). lost: it can't be done any more. n comes from the mission.
export const EXTRAS = {
  time: { say: (n) => `Finish within ${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`, ok: (s, n) => s.time <= n, lost: (s, n) => s.time > n },
  team: { say: () => 'Everybody on your team lives', ok: (s) => !s.lost, lost: (s) => s.lost > 0 },
  unhurt: { say: (n) => `Lose no more than ${n} health`, ok: (s, n) => s.hurt <= n, lost: (s, n) => s.hurt > n },
  upright: { say: () => 'Never go down', ok: (s) => !s.downs, lost: (s) => s.downs > 0 },
  kills: { say: (n) => `Take out ${n} yourself`, ok: (s, n) => s.kills >= n, sofar: (s) => s.kills },
  heads: { say: (n) => `${n} shots to the head`, ok: (s, n) => s.heads >= n, sofar: (s) => s.heads },
  quiet: { say: () => 'Fire no shot without a silencer', ok: (s) => !s.loud, lost: (s) => s.loud > 0 },
  peace: { say: () => 'Take nobody out', ok: (s) => !s.gone, lost: (s) => s.gone > 0 },
  noalarm: { say: () => 'They never get to leave their alarm', ok: (s) => !s.alarms, lost: (s) => s.alarms > 0 },
  freed: { say: () => 'Cut the hostage loose yourself', ok: (s) => s.freed > 0, sofar: (s) => s.freed },
  unharmed: { say: () => 'The hostage is not hit once', ok: (s) => !s.harm, lost: (s) => s.harm > 0 },
  marks: { say: (n) => `Mark ${n === 1 ? 'a defender' : n + ' defenders'} with your drone`, ok: (s, n) => s.marks >= n, sofar: (s) => s.marks },
};

// ---------- What the training says ----------
// say: {names} become the button for it. until: when to go on to the next one. at: where to go, marked in the building.
const there = (at, r = 1.5) => (m) => apart(m.player, { y: 0, ...at }) < r, saw = (type, test = () => true) => (m, seen) => seen.some((e) => e.type === type && test(e, m)), out = (m) => m.phase !== 'prep';
const LESSONS = {
  basics: [
    { say: 'Walk to the firing line with {move}, and look around with {look}.', at: { x: 3.4, z: 5.6 }, until: there({ x: 3.4, z: 5.6 }, 2) },
    { say: 'Hold {aim} to look down the sight.', until: (m) => m.player.ads > 0.9 },
    { say: 'There is no crosshair. Bullets go where the barrel points. Hit the targets three times.', until: (m, seen, c) => (c.n = (c.n ?? 0) + seen.filter((e) => e.type === 'target' && e.dir).length) >= 3 },
    { say: 'Press {reload} to reload.', until: (m, seen, c) => { c.on ||= m.player.reload > 0; return c.on && m.player.reload <= 0; } },
    { say: 'A hit to the head is always enough. Bring down a target with one.', until: (m, seen) => m.headed && seen.some((e) => e.type === 'target' && e.what === 'down') },
    { say: 'Crouch with {crouch}. You are smaller, steadier and hardly heard.', until: (m) => m.player.low > 0.8 },
    { say: 'Lie down with {prone}.', until: (m) => m.player.flat > 0.9 },
    { say: 'Get up again and lean round corners with {lean}.', until: (m) => Math.abs(m.player.lean) > 0.7 },
    { say: 'Shut doors are stuck. Go up to this one and kick it with {melee} until it gives.', at: { x: 7.1, z: 16 }, until: saw('door') },
    { say: 'Hold {run} to sprint down the hallway. Everybody hears it.', at: { x: 27, z: 16 }, until: there({ x: 27, z: 16 }, 2.2) },
    { say: 'Throw a flashbang with {gadget}, and look away before it goes off.', until: saw('flash') },
    { say: 'Thin walls break. Go into the breaching rooms and kick a hole in one with {melee}.', at: { x: 36, z: 13.5 }, until: saw('wall', (e) => e.big) },
    { say: 'Go through to the back room and climb out of the window with {vault}.', at: { x: 32.6, z: 23.2 }, until: (m) => !roomAt(m.player.x, m.player.z, m.player.y) && !m.player.vault },
    { say: 'Attackers go up outside walls. Stand at the wall under the window upstairs and hold {use} to hook a rope on.', at: { x: 25.9, z: 24.7 }, until: (m) => !!m.player.rope },
    { say: 'Climb with {climb}. At the window, press {vault} to get in.', until: (m) => m.player.y > 2.5 && !m.player.rope && !m.player.vault && !!roomAt(m.player.x, m.player.z, m.player.y) },
    { say: 'Switch your flashlight on or off with {light}. It shows you the room, and shows them where you are.', until: saw('torch', (e, m) => e.f === m.player) },
  ],
  attack: [
    { say: 'You are driving a drone. Use {move}, hop with {vault}, and go in through a steel slot low in the wall.', until: (m) => out(m) || m.drones.some((d) => d.f === m.player && roomAt(d.x, d.z, d.y)) },
    { say: 'Find a defender, look at them and mark them with {fire}. Your team sees the mark.', until: (m, seen) => out(m) || seen.some((e) => e.type === 'mark' && e.f && e.d.f === m.player) },
    { say: 'Keep looking around. The round starts when the clock runs out.', until: out },
    { say: 'Get inside: kick a door in with {melee}, climb through a window with {vault}, or hold {use} at a wall for a rope.', until: (m) => m.device || !!roomAt(m.player.x, m.player.z, m.player.y) },
    { say: 'Get to A or B. Inside, hold {use} to leave the smoke alarm.', until: (m) => !!m.device },
    { say: `Keep them away from it for ${RULES.fuse} seconds. Pick a corner where you can see the alarm.`, until: () => false },
  ],
  defend: [
    { say: 'Attackers can break thin walls. Stand close to one inside your site and hold {use} to bolt steel over it.', until: (m, seen) => out(m) || seen.some((e) => e.type === 'sealed' && e.f === m.player) },
    { say: 'Hold {use} at an open doorway or window to nail boards over it.', until: (m, seen) => out(m) || seen.some((e) => e.type === 'boarded' && e.f === m.player) },
    { say: 'Their drones come in along the floor. Shoot them, and pick a corner to wait in.', until: out },
    { say: 'Now they come. Stay still, listen, and keep your flashlight off with {light}. Whoever waits sees them first.', until: (m) => !!m.device },
    { say: 'The alarm is chirping. Get next to it and hold {use} to take the battery out.', until: (m) => !m.device },
  ],
};

// ---------- The missions ----------
// kind: 'take' batteries out of alarms (rooms: where they are), 'clear' the building, or 'waves' of attackers. Without one, the mode's own rules decide.
// size: your team with you, and theirs. time: seconds on the clock. kit: a loadout you can't change. ear: the alarms aren't marked. leave: get out again afterwards.
export const MISSIONS = [
  { id: 'basics', part: 'Training', name: 'Range Day', map: 'range', side: 'attack', sky: 'clear', kit: 'foghorn', lesson: 'basics', extras: [['time', 240]], brief: 'Moving, shooting, breaking in and climbing, one thing at a time. Nobody shoots back.' },
  { id: 'attack', part: 'Training', name: 'First Visit', map: 'house', side: 'attack', sky: 'clear', skill: 'easy', size: [2, 2], lesson: 'attack', extras: [['marks', 1], ['upright']], brief: 'Two defenders are inside 14 Larch Close. Find them with your drone, go in with one teammate, leave the smoke alarm at A or B and guard it until the clock runs out.' },
  { id: 'defend', part: 'Training', name: 'Stay Indoors', map: 'gnomes', side: 'defend', sky: 'dusk', skill: 'easy', size: [2, 2], lesson: 'defend', extras: [['noalarm'], ['upright']], brief: 'Two people want to leave a smoke alarm in the gnome factory. Close it up with one teammate, and keep them out until the clock runs out.' },

  { id: 'batteries', part: 'Operations', name: 'Flat Batteries', map: 'hotel', side: 'attack', sky: 'rain', size: [3, 3], kind: 'take', rooms: ['bar', 'r102', 'suite', 'r203', 'flat', 'kitchen'], count: 3, time: 330, extras: [['time', 210], ['team']], brief: 'Three smoke alarms are chirping in The Adequate Hotel, and the people who left them are still there. Take the battery out of every one. Your team follows you.' },
  { id: 'nightshift', part: 'Operations', name: 'Night Shift', map: 'gnomes', side: 'defend', sky: 'snow', size: [5, 3], kind: 'waves', waves: 3, time: 420, extras: [['noalarm'], ['kills', 4]], brief: 'The factory is snowed in and they are coming in three groups. Hold it until all three are gone. Between groups you get steel and gear for the next one.' },
  { id: 'overdue', part: 'Operations', name: 'Overdue', map: 'library', side: 'attack', sky: 'fog', size: [1, 2], kit: { gun: 'pdw', sight: 'holo', muzzle: 'suppressor', grip: 'stop', arm: 'hush', ability: 'snake', stats: { tough: 1, speed: 2, aim: 2, hands: 1, quiet: 5, tools: 1 } }, kind: 'take', rooms: ['children', 'lost', 'office', 'history', 'club', 'computers'], count: 3, ear: true, leave: true, time: 420, extras: [['quiet'], ['peace']], brief: 'You are alone in Whisper Street Library with two guards. Three alarms are hidden there and nobody knows where. Follow the chirping, take the batteries out and get back outside.' },
  { id: 'checkout', part: 'Operations', name: 'Late Checkout', map: 'hotel', side: 'attack', sky: 'storm', size: [4, 3], mode: 'hostage', time: 240, extras: [['freed'], ['unharmed']], brief: 'Three people are holding a guest in the Honeymoon Suite or in the Restaurant. Find out which with your drone, cut the guest loose and bring them outside alive.' },
  { id: 'deepend', part: 'Operations', name: 'Out of Your Depth', map: 'baths', side: 'attack', sky: 'storm', size: [4, 3], mode: 'secure', time: 210, extras: [['time', 150], ['heads', 2]], brief: 'They have settled into one room of Puddle Lane Baths. Clear it, and stay in it for 12 seconds without one of them inside.' },
  { id: 'housecall', part: 'Operations', name: 'House Call', map: 'house', side: 'attack', sky: 'dawn', skill: 'easy', size: [1, 4], kind: 'clear', time: 420, extras: [['unhurt', 50], ['heads', 2]], brief: 'Early morning at 14 Larch Close. Four people inside, three floors, and nobody with you. Take all of them out, one room at a time.' },
  { id: 'oldstock', part: 'Operations', name: 'Old Stock', map: 'gnomes', side: 'attack', sky: 'storm', skill: 'hard', size: [5, 3], kind: 'take', rooms: ['packing', 'showroom', 'walkway', 'design', 'board', 'reception', 'boss'], count: 4, leave: true, time: 390, extras: [['time', 270], ['upright']], brief: 'Four alarms among the gnomes, and three people who know what they are doing. Take every battery out and leave the way you like.' },
  { id: 'lastlight', part: 'Operations', name: 'Last Light', map: 'baths', side: 'defend', sky: 'dusk', size: [5, 3], kind: 'waves', waves: 3, time: 480, extras: [['noalarm'], ['upright']], brief: 'The sun is going down over Puddle Lane, and three groups are on their way with two sites to choose from. Hold the baths until the last of them is gone.' },
];
export const missionOf = (id) => MISSIONS.find((d) => d.id === id) ?? null;
export const extrasOf = (d) => d.extras.map(([id, n]) => EXTRAS[id].say(n));

// ---------- What you have finished ----------
/** A proper list out of whatever was stored: { id: [finished, first extra, second extra] }. */
export function tidyStars(raw) { const o = {}; for (const d of MISSIONS) { const s = raw && typeof raw === 'object' && Object.hasOwn(raw, d.id) ? raw[d.id] : null; if (Array.isArray(s) && s[0] === true) o[d.id] = [true, ...d.extras.map((e, k) => s[k + 1] === true)]; } return o; }
export const starsOf = (done, id) => (done[id] ?? []).filter(Boolean).length, starsIn = (d) => 1 + d.extras.length;
/** Training is always open. Of the rest, the next two that aren't finished. */
export function isOpen(done, id) { const d = missionOf(id); if (d.part === 'Training' || done[id]) return true; const list = MISSIONS.filter((q) => q.part === d.part); return list.slice(0, list.indexOf(d)).filter((q) => !done[q.id]).length < 2; }
/** The one to play next, or null when everything is finished. */
export const nextOf = (done, after = null) => { const from = after ? MISSIONS.findIndex((d) => d.id === after) + 1 : 0, list = [...MISSIONS.slice(from), ...MISSIONS.slice(0, from)]; return list.find((d) => !done[d.id] && isOpen(done, d.id)) ?? null; };
/** Adds what somebody just did. Returns how many stars are new. */
export function keep(done, id, got) { if (!got[0]) return 0; const was = done[id] ?? []; let n = 0; done[id] = got.map((g, k) => { if (g && !was[k]) n++; return !!(g || was[k]); }); return n; }

// ---------- Playing one ----------
/** What every mission has, whether it is a match or a lesson at the range. */
const Briefed = (Base) => class extends Base {
  get wins() { return 1; }
  /** Call it once everybody is in place. */
  brace() { this.stats = { time: 0, hurt: 0, downs: 0, kills: 0, heads: 0, loud: 0, lost: 0, gone: 0, alarms: 0, freed: 0, harm: 0, marks: 0 }; this.lines = LESSONS[this.mission.lesson] ?? []; this.line = 0; this.count = {}; }
  /** Listens to one step of the match: for the extras, and for the lesson. */
  note(dt, seen) {
    const s = this.stats, me = this.player, mine = (f) => f && f.team === me.team; if (this.phase === 'action') s.time += dt;
    for (const e of seen) {
      if (e.type === 'hurt') { if (e.f === me) s.hurt += Math.max(0, Math.min(e.n, e.f.hp + e.n)); if (e.f.team === 'civil') s.harm++; }
      else if (e.type === 'down') { if (e.f === me) s.downs++; else if (e.f.team === this.other(me.team)) { if (mine(e.by)) s.gone++; if (e.by === me) { s.kills++; if (e.head) s.heads++; } } }
      else if (e.type === 'dead') { if (e.f !== me && mine(e.f)) s.lost++; }
      else if (e.type === 'shot') { if (e.f === me && !e.gun.quiet) s.loud++; }
      else if (e.type === 'alarmSet') { if (!mine(e.f)) s.alarms++; }
      else if (e.type === 'freed') { if (e.f === me) s.freed++; }
      else if (e.type === 'mark') { if (e.f && e.d.f === me) s.marks++; }
    }
    const l = this.lines[this.line]; if (l && (this.phase === 'prep' || this.phase === 'action') && l.until(this, seen, this.count)) { this.line++; this.count = {}; this.emit('task', {}); }
  }
  get lesson() { return this.lines?.[this.line] ?? null; }
  /** The extras so far: { say, state }, where state is 'done', 'lost' or ''. */
  extras() { return this.mission.extras.map(([id, n]) => { const x = EXTRAS[id], s = this.stats, so = x.sofar && n > 1 ? `, ${Math.min(n, x.sofar(s))} of ${n}` : ''; return { say: x.say(n) + so, state: x.lost?.(s, n) ? 'lost' : x.sofar && x.ok(s, n) ? 'done' : '' }; }); }
  /** Finished, and each extra. */
  get result() { const won = !!this.over?.mine; return [won, ...this.mission.extras.map(([id, n]) => won && EXTRAS[id].ok(this.stats, n))]; }
};

export class Mission extends Briefed(Match) {
  /** def: one of MISSIONS. */
  constructor(def, { name = 'You', seed = Math.random } = {}) { super({ map: def.map, mode: def.mode, skill: def.skill, side: def.side, size: def.size, sky: def.sky, name, seed }); this.mission = def; }
  get limit() { return this.mission.time ?? super.limit; }
  begin(pick, spot, picks) {
    const d = this.mission; super.begin(d.kit ?? pick, spot, picks); this.brace(); Object.assign(this, { wave: 1, next: 0, kept: this.limit, seenAt: 0, alarms: d.kind === 'take' ? this.hide(d.rooms, d.count) : null });
  }
  /** Alarms in some of these rooms, where there is space on the floor and a way to them. */
  hide(rooms, count) {
    const w = this.world, s = SPAWNS[0], reach = w.reach(s.x, s.z, 0), list = [];
    for (const id of [...rooms].sort(() => this.random() - 0.5)) {
      if (list.length === count) break; const r = this.map.rooms.find((q) => q.id === id); let best = null, top = -Infinity;
      for (let k = 0; k < 24; k++) {
        const x = r.x0 + 0.7 + this.random() * (r.x1 - r.x0 - 1.4), z = r.z0 + 0.7 + this.random() * (r.z1 - r.z0 - 1.4), i = w.stand(x, z, r.y); if (i < 0) continue;
        const p = w.spot(i), door = Math.min(9, ...w.openings.filter((o) => Math.abs(o.y - r.y) < 1).map((o) => Math.hypot(o.x - p.x, o.z - p.z))), good = Math.min(3, door) + (w.tight[i] ? 0.8 : 0); // against something, and out of the way
        if (door > JOB.gap && good > top && Math.abs(p.y - r.y) < 0.1 && roomAt(p.x, p.z, p.y) === r && reach(p.x, p.z, p.y)) { top = good; best = p; }
      }
      if (best) list.push({ x: best.x, y: best.y, z: best.z, yaw: this.random() * 6.283, site: { id: String(list.length + 1), name: r.name }, room: id, off: false, next: 0.6 + list.length * 1.1 });
    }
    return list;
  }
  get left() { return this.alarms?.filter((a) => !a.off) ?? []; }

  step(dt, input = null) {
    if (!this.stats) return super.step(dt, input); const from = this.events.length; super.step(dt, input); if (!this.device && this.phase === 'action') this.kept = this.clock;
    const seen = this.events.slice(from); this.note(dt, seen); if (this.phase !== 'action') return; const me = this.player, d = this.mission;
    if (!me.alive && (me.dead || !this.team(me.team, true).length)) return this.finish(this.other(me.team), 'You were taken out');
    if (d.kind === 'take') this.chirping(dt); if (d.kind === 'waves' && this.next && this.time >= this.next) this.arrive();
    if (d.kind === 'clear') { // the last one doesn't get to hide for ever
      if (seen.some((e) => e.type === 'down')) this.seenAt = this.time; const left = this.team(this.other(me.team), true); if (left.length === 1 && this.time - this.seenAt > JOB.hunt * 2) { this.seenAt = this.time - JOB.hunt; this.ping(me.team, left[0], 5); this.emit('gnomeSaw', { p: { team: me.team }, f: left[0] }); }
    }
  }
  chirping(dt) { for (const a of this.alarms) if (!a.off && (a.next -= dt) <= 0) { a.next = JOB.chirp; this.emit('chirp', { at: a, left: 1 }); } }
  offer(f) {
    const { kind } = this.mission; if (f.team === 'attack' && kind === 'take' && f.alive && !f.vault && !f.rope && !f.air && this.phase === 'action') { const a = this.left.find((q) => apart(q, f) < 1.25); if (a) return { kind: 'defuse', item: a, time: JOB.take, text: 'Take the battery out' }; }
    const o = super.offer(f); return o?.kind === 'plant' && (kind === 'take' || kind === 'clear') ? null : o; // nobody is here to leave one
  }
  /** Somebody held the button long enough. */
  took(f, a) { if (a.off) return; a.off = true; this.emit('battery', { f, at: a, left: this.left.length }); this.emit('task', {}); }

  judge(dt) {
    const { kind } = this.mission, A = this.team('attack', true), D = this.team('defend', true);
    if (kind === 'take') {
      if (!A.length) return this.finish('defend', 'No attackers left'); if (this.left.length) return this.clock <= 0 ? this.finish('defend', 'Out of time') : undefined;
      if (!this.mission.leave) return this.finish('attack', 'Every battery is out'); const p = this.player;
      if (p.alive && outside(this, p)) return this.finish('attack', 'Every battery is out, and so are you'); if (this.clock <= 0) this.finish('defend', 'Out of time'); return;
    }
    if (this.goal?.mode === 'hostage' && !D.length && A.length) { // the building is quiet, but somebody still has to be brought out of it
      const h = hostageOf(this); if (this.goal.state === 'follows' && h?.alive && outside(this, h)) this.finish('attack', 'The hostage is safe'); else if (this.clock <= 0) this.finish('defend', 'Out of time'); return;
    }
    if (kind === 'waves' && this.next) return; if (kind === 'clear' && !D.length) return this.finish('attack', 'The building is empty'); super.judge(dt);
  }
  /** A group is beaten when nobody is left of it. Taking the battery out only means they have to try again, and if more are coming, it isn't over yet. */
  finish(team, why) {
    if (this.phase !== 'action') return; if (this.mission.kind !== 'waves' || team !== 'defend' || this.clock <= 0) return super.finish(team, why);
   if (this.next) return; if (this.team('attack', true).length) { this.device = null; this.clock = this.kept; return; } if (this.wave >= this.mission.waves) return super.finish(team, why);
    this.wave++; this.next = this.time + JOB.rest; this.device = null; this.clock = this.kept;
    for (const f of this.team('defend')) if (f.bot && !f.alive) { const a = this.brief.sites[f.id % 2].anchors, p = a[f.id % a.length]; putBack(this, f, p, this.openTo(p)); } // somebody else takes their place
    for (const f of this.team('defend', true)) { f.plates = Math.max(f.plates, 1); f.hp = Math.min(f.max, f.hp + 40); if (f.gadget !== 'shield') f.gadgets = Math.max(f.gadgets, 1); for (const g of f.guns) g.spare = Math.max(g.spare, Math.round(g.s.spare / 2)); }
    this.emit('task', {});
  }
  /** The next group, out of sight behind the cover they would have started from. */
  arrive() {
    this.next = 0; this.target = Math.floor(this.random() * 2); this.known.attack.clear(); const gates = [...SPAWNS].sort(() => this.random() - 0.5);
    this.team('attack').forEach((f, k) => { const g = gates[k >> 1], s = k % 2 ? 0.55 : -0.55; f.gate = g; putBack(this, f, { x: g.x + Math.cos(g.yaw) * s, y: 0, z: g.z - Math.sin(g.yaw) * s }, g.yaw); });
    this.emit('wave', { n: this.wave });
  }

  /** Bots on your team stay with you when the job is yours to lead. undefined: they do as they always do. */
  follow(brain, k) {
    const { f } = brain, { kind } = this.mission, me = this.player; if (!['take', 'clear'].includes(kind) || f === me || !me.alive) return undefined; if (this.phase !== 'action') return null;
    Object.assign(brain, { phase: 'inside', breach: null, rope: null, pause: 0 }); if (f.rope) return undefined;
    const n = this.team(me.team, true).filter((o) => o.bot).indexOf(f), far = 1.9 + n * 0.9; if (!me.rope && !me.air && !me.vault && (!brain.escort || apart(brain.escort, me) > 1.2)) brain.escort = place(me);
    const d = brain.escort ? apart(brain.escort, f) : 0; if (d < far) { k.crouch = me.low > 0.5; return null; } k.run = d > 6; k.quiet = !k.run && me.input.quiet; return brain.escort;
  }

  // ---------- What it says on the screen ----------
  get phaseText() { const d = this.mission; if (this.phase !== 'action') return undefined; return d.kind === 'take' ? `${this.alarms.length - this.left.length} of ${this.alarms.length} batteries` : d.kind === 'waves' ? `Group ${this.wave} of ${d.waves}` : d.kind === 'clear' ? `${this.team('defend', true).length} left` : undefined; }
  /** Marks in the building, or nothing for the usual ones. */
  get marks() {
    const { kind, ear } = this.mission, me = this.player; if (kind === 'clear') return []; if (kind !== 'take') return null; const mark = (key, letter, p, up) => ({ key, letter, x: p.x, y: p.y + up, z: p.z, floor: p.y });
    if (!this.left.length) return this.map.spawns.map((s, n) => mark('out' + n, '↑', { x: s.x, y: 0, z: s.z }, 1.6));
    return this.left.filter((a) => !ear || (apart(a, me) < JOB.near && this.phase === 'action' && this.world.clear(me.eye, { x: a.x, y: a.y + 0.15, z: a.z }))).map((a) => mark('alarm' + a.site.id, a.site.id, a, 0.5));
  }
  /** What to do right now, in one line. */
  get todo() {
    if (this.lesson) return this.lesson.say; const { kind, ear, waves } = this.mission, m = this;
    if (kind === 'take') return m.left.length ? (ear ? 'Follow the chirping and take the batteries out with {use}.' : m.phase === 'prep' ? 'Find a safe way to the alarms with your drone.' : 'Get to the alarms and hold {use} to take the batteries out.') : 'Get outside, to any of the marks.';
    if (kind === 'waves') return m.next ? `Group ${m.wave} of ${waves} is here in ${Math.max(1, Math.ceil(m.next - m.time))} s.` : m.phase === 'prep' ? 'Close the building up.' : m.device ? 'Take the battery out with {use}.' : 'Keep them away from A and B.';
    if (kind === 'clear') return m.phase === 'prep' ? 'Find them with your drone.' : 'Take everybody in the building out.';
    if (m.goal?.mode === 'hostage') return m.goal.state === 'follows' ? 'Bring the hostage outside.' : m.goal.found ? 'Get to the hostage and hold {use} to cut them loose.' : 'Find out where they keep the hostage.';
    return m.goal?.mode === 'secure' ? 'Clear the room and stay in it.' : '';
  }
}

/** A lesson at the shooting range. It ends when there is nothing left to say. */
export class Drill extends Briefed(Range) {
  constructor(def, { name = 'You', seed = Math.random, kit } = {}) { super({ kit: kit ?? def.kit, side: def.side, name, sky: def.sky, seed }); this.mission = def; }
  begin() { super.begin(); Object.assign(this.player, { x: 4.4, z: 15.4, yaw: 0 }); this.world.settle(this.player, 0, this.player.tall); this.headed = false; this.brace(); }
  step(dt, input = null) {
    if (!this.stats) return super.step(dt, input); this.headed = false; const from = this.events.length; super.step(dt, input); if (this.phase !== 'action') return;
    this.note(dt, this.events.slice(from)); if (this.line >= this.lines.length) this.finish(this.side, 'That is everything you need');
  }
  offer(f) { const o = super.offer(f); return o?.kind === 'course' ? null : o; }
  mark(t, n, head, ...rest) { super.mark(t, n, head, ...rest); if (head) this.headed = true; }
  get clockText() { const t = this.stats?.time ?? 0; return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; }
  get phaseText() { return this.lines ? `${Math.min(this.line + 1, this.lines.length)} of ${this.lines.length}` : ''; }
  get marks() { const p = this.lesson?.at; return p ? [{ key: 'way' + this.line, letter: '↓', x: p.x, y: (p.y ?? 0) + 1.7, z: p.z, floor: p.y ?? 0 }] : []; }
  get todo() { return this.lesson?.say ?? ''; }
}
/** A mission, ready to be played. */
export const play = (id, more) => { const d = missionOf(id); return d.map === 'range' ? new Drill(d, more) : new Mission(d, more); };
