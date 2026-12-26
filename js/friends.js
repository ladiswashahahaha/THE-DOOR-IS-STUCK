// A room with friends: who is in it, on which team, what the host has set, and going from one round to the next.
// The host's computer runs the match for everybody (relay.js); the others follow it (mirror.js). No page elements in here:
// main.js and rooms.js do the showing.
import { TOP } from './career.js';
import { MAPS } from './map.js';
import { Match } from './match.js';
import { Mirror } from './mirror.js';
import { SKIES } from './weather.js';
import { MODES, tellGoal } from './modes.js';
import { Room, SEATS } from './net.js';
import { RULES, SKILLS } from './ops.js';
import { Relay } from './relay.js';

export const TALK = 10; // goes up whenever the messages change or a building or gear is added, so that an old copy of the game can't join a new one
export const PICK = { first: 45, next: 25 }; // seconds to choose a loadout and a place before the round starts by itself
export const TEAM_SIZES = [1, 2, 3, 4, 5].slice(0, RULES.size);
const LAG = 1.2; // seconds the host waits longer than it says, for what was chosen at the last moment
export const tidyName = (raw) => String(raw ?? '').replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 14).trim();
const levelFrom = (v) => Math.max(1, Math.min(TOP, Math.floor(Number(v)) || 1)); // somebody's rank, as they say it is
const stamp = () => { const t = Date.parse(globalThis.document?.lastModified ?? ''); return Number.isFinite(t) ? t : 0; }; // when this copy of the game was put online

export class Friends {
  /** on: { change(), pick(match), begin(match), stop(), closed(why), note(text) }. connect: makes the connection. level(): how far this person has come. */
  constructor(on, connect = (h) => new Room(h), level = () => 1) { Object.assign(this, { on, connect, level }); this.clear(); }
  clear() { Object.assign(this, { room: null, role: null, open: false, me: 0, code: '', people: [], set: null, phase: 'room', match: null, relay: null, picks: {}, ready: new Set(), left: 0, again: 0, warned: false }); }
  get active() { return !!this.room; }
  get hosting() { return this.role === 'host'; }
  get you() { return this.people.find((p) => p.id === this.me) ?? null; }
  /** Is there a round going on that this person is in? */
  get playing() { return this.phase === 'play' && !!this.match?.world; }
  crew(t) { return this.people.filter((p) => p.team === t); }

  // ---------- Getting in and out ----------
  host(name, set = {}) {
    this.clear(); this.role = 'host'; this.set = { map: 'any', sky: 'any', mode: 'alarm', skill: 'normal', size: [5, 5], first: 0, ...set }; this.people = [{ id: 0, name: tidyName(name) || 'Host', team: 0, level: levelFrom(this.level()) }];
    this.room = this.connect({ open: (code) => { this.code = code; this.open = true; this.on.change(); }, join: () => {}, message: (id, m) => this.asked(id, m), leave: (id) => this.gone(id), fail: (why) => this.shut(why) }); this.room.host(); this.on.change();
  }
  join(name, code) {
    this.clear(); this.role = 'guest'; this.name = tidyName(name); this.code = code;
    this.room = this.connect({ open: () => {}, trying: (n) => { this.again = n; this.on.change(); }, join: () => this.room.send(0, { k: 'hello', v: TALK, name: this.name, at: stamp(), level: levelFrom(this.level()) }), message: (id, m) => this.told(m), leave: () => this.shut('The host left, so the room is closed.'), fail: (why) => this.shut(why) }); this.room.join(code); this.on.change();
  }
  /** Out of the room. If it is the host's, that is the end of the room. */
  leave() { const r = this.room; this.clear(); r?.close(); this.on.change(); }
  shut(why) { if (!this.room) return; const r = this.room; this.clear(); r.close(); this.on.closed(why); }

  // ---------- The host: who is here, and what is set ----------
  asked(id, m) {
    const p = this.people.find((q) => q.id === id);
    if (m.k === 'hello' && !p) return this.welcome(id, m); if (!p) return;
    if (m.k === 'do') this.relay?.hear(id, m);
    else if (m.k === 'team') this.move(id, m.team);
    else if (m.k === 'ready') this.chose(id, m);
    else if (m.k === 'level') { p.level = levelFrom(m.level); this.tell(); }
  }
  welcome(id, m) {
    const no = (why) => this.room.send(id, { k: 'no', why }); if (m.v !== TALK) return no('You and the host have different versions of the game. Both of you should reload the page, then try again.');
    const { size } = this.set, free = [0, 1].map((t) => size[t] - this.crew(t).length); if (free[0] + free[1] <= 0) return no('That room is full. The host can make the teams bigger.');
    const raw = tidyName(m.name) || 'Friend', used = new Set(this.people.map((p) => p.name.toLowerCase())); let name = raw; for (let n = 2; used.has(name.toLowerCase()); n++) name = `${raw} ${n}`;
    const crowd = [0, 1].map((t) => this.crew(t).length), team = free[0] <= 0 ? 1 : free[1] <= 0 ? 0 : crowd[1] < crowd[0] ? 1 : 0; this.people.push({ id, name, team, level: levelFrom(m.level) });
    const here = stamp(); if (here && m.at && Math.abs(here - m.at) > 60000) this.odd = name; // not a reason to keep them out
    this.tell(); this.on.note(`${name} joined${this.phase === 'play' ? '. They get in at the next round' : ''}`); if (this.phase === 'pick') { this.invite(id); this.waiting(); }
  }
  gone(id) {
    const p = this.people.find((q) => q.id === id); if (!p) return; this.people = this.people.filter((q) => q !== p); delete this.picks[id]; this.ready.delete(id); const f = this.phase === 'play' && this.relay?.fighterOf(id); if (this.phase === 'play') this.relay?.leave(id);
    this.tell(); this.on.note(`${p.name} left${f ? '. A bot takes over' : ''}`); if (this.phase === 'pick') this.waiting();
  }
  /** Everybody gets to know the room as it is now. */
  tell() { for (const { id } of this.people) if (id) this.room.send(id, { k: 'room', you: id, people: this.people, set: this.set, phase: this.phase }); this.on.change(); }
  roomOn(t) { return this.crew(t).length < this.set.size[t]; }
  /** Somebody goes to the other team. Only between matches. */
  move(id, team) { if (team !== 0 && team !== 1) return; if (!this.hosting) { this.room?.send(0, { k: 'team', team }); return; } const p = this.people.find((q) => q.id === id); if (!p || p.team === team || this.phase !== 'room' || !this.roomOn(team)) return; p.team = team; this.tell(); }
  /** The host changes something: map, sky, mode, skill, first (the team that attacks first), or size as [team, n]. */
  change(what, v) {
    if (!this.hosting || this.phase !== 'room') return; const { set } = this;
    if (what === 'map' && (v === 'any' || MAPS.some((m) => m.id === v))) set.map = v; else if (what === 'sky' && (v === 'any' || SKIES.some((s) => s.id === v))) set.sky = v; else if (what === 'mode' && Object.hasOwn(MODES, v)) set.mode = v; else if (what === 'skill' && Object.hasOwn(SKILLS, v)) set.skill = v; else if (what === 'first') set.first = v ? 1 : 0;
    else if (what === 'size') { const [t, n] = v; if (!TEAM_SIZES.includes(n) || n < this.crew(t).length) return; set.size[t] = n; } else return; this.tell();
  }

  // ---------- The host: from round to round ----------
  list() { const t = this.you.team; return this.people.map((p) => ({ id: p.id, name: p.name, mine: p.team === t })); }
  start() {
    if (!this.hosting || !this.open || this.phase !== 'room') return; const { set } = this, t = this.you.team;
    this.match = new Match({ map: set.map, sky: set.sky, mode: set.mode, skill: set.skill, side: set.first === t ? 'attack' : 'defend', size: [set.size[t], set.size[1 - t]], people: this.list(), me: 0 }); this.next();
  }
  /** Everybody chooses what to bring to the next round. */
  next() { const m = this.match; this.relay = null; m.people = this.list(); m.prepare(); this.phase = 'pick'; this.sure = this.last = false; this.picks = {}; this.ready = new Set(); this.left = m.round === 1 ? PICK.first : PICK.next; this.tell(); for (const p of this.people) if (p.id) this.invite(p.id); this.on.pick(m); this.waiting(); }
  invite(id) { const m = this.match, p = this.people.find((q) => q.id === id); this.room.send(id, { k: 'pick', map: m.map.id, sky: m.sky.id, mode: m.mode, goal: tellGoal(m.goal), round: m.round, side: m.side, score: m.score, size: m.size, people: this.list(), mine: p.team === this.you.team, left: this.left }); }
  chose(id, { kit, spot, set }) { if (this.phase !== 'pick') return; this.picks[id] = { kit: kit && typeof kit === 'object' ? kit : undefined, spot: Number.isInteger(spot) ? spot : null }; const was = this.ready.size; if (set) this.ready.add(id); else this.ready.delete(id); if (was !== this.ready.size) this.waiting(); }
  waiting() { if (this.phase !== 'pick') return; const names = this.people.filter((p) => !this.ready.has(p.id)).map((p) => p.name); for (const p of this.people) if (p.id) this.room.send(p.id, { k: 'wait', names, left: Math.max(0, this.left) }); this.names = names; this.on.change(); if (!names.length) this.go(); }
  go() {
    const m = this.match, { 0: mine, ...rest } = this.picks; m.people = this.list(); m.begin(mine?.kit, mine?.spot ?? null, rest); this.phase = 'play'; this.tell();
    this.relay = new Relay(m, this.people.filter((p) => p.id && m.fighters.some((f) => f.person === p.id)).map((p) => p.id), (id, message, quick) => this.room?.send(id, message, quick)); this.on.begin(m);
  }
  /** Somebody may have been promoted since. */
  risen() { const p = this.you, level = levelFrom(this.level()); if (!p || p.level === level) return; if (this.hosting) { p.level = level; this.tell(); } else this.room.send(0, { k: 'level', level }); }
  /** The match is over, or the host ends it: back to the room. */
  finish(early = false) { if (!this.hosting) return; this.phase = 'room'; this.relay = null; this.match = null; if (early) { for (const p of this.people) if (p.id) this.room.send(p.id, { k: 'stop' }); } this.tell(); if (early) this.on.stop(); }

  // ---------- What everybody calls ----------
  /** What this person brings. set: they are ready. */
  bring(kit, spot, set = false) { if (this.phase !== 'pick') return; if (this.hosting) this.chose(0, { kit, spot, set }); else this.room.send(0, { k: 'ready', kit, spot, set }); this.sure = set; }
  /** Call it all the time, also when nobody is looking at the page. */
  tick(dt) { if (this.phase !== 'pick') return; this.left -= dt; if (this.hosting && this.left < -LAG) this.go(); }
  /** The host, after every step of the match. */
  after(dt) { this.relay?.after(dt); }

  // ---------- Everybody else ----------
  told(m) {
    if (m.k === 'no') return this.shut(String(m.why).slice(0, 160));
    if (m.k === 'room') {
      const was = this.people, first = !this.open; Object.assign(this, { open: true, me: m.you, people: m.people, set: m.set }); if (m.phase !== 'pick' && !(m.phase === 'play' && this.phase === 'pick')) this.phase = m.phase === 'room' ? 'room' : this.match?.world ? this.phase : 'play';
      if (!first) { for (const p of m.people) if (!was.some((q) => q.id === p.id)) this.on.note(`${p.name} joined`); for (const p of was) if (!m.people.some((q) => q.id === p.id)) this.on.note(`${p.name} left${this.playing ? '. A bot takes over' : ''}`); } this.on.change();
    } else if (m.k === 'pick') {
      const old = this.match; this.match = new Mirror({ map: m.map, sky: m.sky, mode: m.mode, size: m.mine ? m.size : [...m.size].reverse(), people: m.people, me: this.me, mine: m.mine, side: m.side, round: m.round, score: m.score, send: (message, quick) => this.room?.send(0, message, quick) });
      if (old && m.round > 1) this.match.tally = old.tally; this.match.prepare(m); this.phase = 'pick'; this.left = m.left; this.sure = this.last = false; this.names = m.people.map((p) => p.name); this.on.pick(this.match);
    } else if (m.k === 'wait') { this.names = m.names; this.left = m.left; this.on.change(); } else if (m.k === 'begin') { if (this.phase !== 'pick') return; this.match.begin(m); this.phase = 'play'; this.on.begin(this.match); } else if (m.k === 'stop') { this.match = null; this.phase = 'room'; this.on.stop(); } else this.match?.hear(m);
  }
}
export { SEATS };
