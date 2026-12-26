// What somebody has done so far, kept in their browser: experience, the rank that goes with it, statistics, and which finishes
// they have earned. It listens to what happens in a match and changes nothing about it. No graphics, no page elements.
import { winsOf } from './modes.js';
import { GUNS, SKILLS } from './ops.js';
import { SKINS } from './skins.js';

/** What is worth how much. */
export const XP = {
  kills: [50, 'Taken out'], heads: [20, 'Shots to the head'], revives: [60, 'Teammates patched up'], plants: [80, 'Alarm left'], defuses: [100, 'Battery taken out'], rescues: [80, 'Hostage cut loose'], drones: [15, 'Drones shot down'],
  missions: [120, 'Mission stars'], rounds: [40, 'Rounds played'], roundWins: [60, 'Rounds won'], wins: [200, 'Match won'],
};
/** Better bots are worth more. */
export const WORTH = { easy: 0.6, normal: 1, hard: 1.4, yeezy: 1.8 };
export const RANKS = ['Recruit', 'Private', 'Lance Corporal', 'Corporal', 'Sergeant', 'Staff Sergeant', 'Sergeant Major', 'Lieutenant', 'Captain', 'Major', 'Colonel', 'General'];
export const STEPS = 3, TOP = RANKS.length * STEPS; // levels in a rank, and altogether

/** Experience needed to get from level n to the next. */
export const stepUp = (n) => 500 + 110 * (n - 1);
/** Where somebody is: level from 1 to TOP, how far into it, and how much it takes. */
export function levelOf(xp) { let level = 1, left = Math.max(0, xp); while (level < TOP && left >= stepUp(level)) left -= stepUp(level++); return { level, into: level === TOP ? 0 : left, need: level === TOP ? 0 : stepUp(level), ...rankOf(level) }; }
export function rankOf(level) { const n = Math.max(0, Math.min(TOP - 1, Math.floor(Number(level) || 1) - 1)), rank = Math.floor(n / STEPS), step = (n % STEPS) + 1; return { rank, step, name: `${RANKS[rank]} ${'I'.repeat(step)}` }; }

const COUNTS = ['xp', 'kills', 'deaths', 'heads', 'shots', 'hits', 'revives', 'plants', 'defuses', 'rescues', 'drones', 'doors', 'matches', 'wins', 'rounds', 'roundWins', 'attacked', 'taken', 'defended', 'held', 'seconds', 'yeezy', 'streak'], BEST = ['bestRound', 'bestStreak', 'farthest'];
const number = (v) => (Number.isFinite(v) && v > 0 ? v : 0), gunNow = () => ({ kills: 0, heads: 0, shots: 0, hits: 0 }), mapNow = () => ({ rounds: 0, won: 0 });
/** A proper record out of whatever was stored. */
export function tidy(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, out = { guns: {}, maps: {}, seen: [] }; for (const k of [...COUNTS, ...BEST]) out[k] = number(r[k]);
  for (const [name, blank] of [['guns', gunNow], ['maps', mapNow]]) for (const [id, o] of Object.entries(r[name] ?? {})) if (/^[a-z][\w-]{0,30}$/i.test(id) && o && typeof o === 'object') { out[name][id] = blank(); for (const k of Object.keys(out[name][id])) out[name][id][k] = number(o[k]); }
  out.seen = Array.isArray(r.seen) ? [...new Set(r.seen.filter((s) => Object.hasOwn(SKINS, s)))] : []; return out;
}
/** How far along somebody is towards a finish: { done, have, n, say }. */
export function towards(id, record) { const { need } = SKINS[id], have = need.level ? levelOf(record.xp).level : record[need.of], n = need.level ?? need.n; return { done: have >= n, have: Math.min(have, n), n, say: need.level ? `Reach ${rankOf(n).name}` : need.say }; }
const gunCalled = (name) => Object.keys(GUNS).find((g) => GUNS[g].name === name);

export class Career {
  /** store: { read(), write(text) }. */
  constructor(store) { this.store = store; this.match = null; this.round = -1; this.game = this.blank(); this.read(); }
  blank() { return { sums: {}, before: 0, after: 0, earned: [] }; }
  read() { let raw = null; try { raw = JSON.parse(this.store.read() ?? 'null'); } catch { /* nothing there yet, or rubbish */ } return (this.record = tidy(raw ?? this.record)); }
  write() { try { this.store.write(JSON.stringify(this.record)); } catch { /* private window: it lasts until the page closes */ } }
  get level() { return levelOf(this.record.xp).level; }
  has(id) { return Object.hasOwn(SKINS, id) && towards(id, this.record).done; }
  /** Earned, but never looked at. */
  get fresh() { return Object.keys(SKINS).filter((id) => id !== 'factory' && !this.record.seen.includes(id) && this.has(id)); }
  see(id) { if (!this.has(id) || this.record.seen.includes(id)) return; this.read().seen.push(id); this.write(); }

  /** A round starts. Whatever was going on before it and never ended doesn't count. */
  start(match, skill = 'normal') {
    this.match = match.player ? match : null; if (match.round === 1 || match.round !== this.round + 1) { this.game = this.blank(); this.game.before = this.game.after = this.record.xp; } this.round = match.round;
    this.skill = Object.hasOwn(SKILLS, skill) ? skill : 'normal'; const them = match.fighters.filter((f) => match.player && f.team !== match.player.team && f.team !== 'civil'); this.worth = them.some((f) => f.bot) ? WORTH[this.skill] ?? 1 : 1;
    this.bots = them.length > 0 && them.every((f) => f.bot); this.now = { sums: {}, guns: {}, farthest: 0 };
  }
  stop() { this.match = null; this.round = -1; }
  count(k, n = 1) { this.now.sums[k] = (this.now.sums[k] ?? 0) + n; }
  gun(id) { return (this.now.guns[id] ??= gunNow()); }
  /** Call it after every step of the match, before anyone clears its events. */
  hear(match) {
    if (!this.match || match !== this.match) return; const me = match.player, hit = new Set();
    for (const e of match.events) {
      const foe = e.f && e.f.team !== me.team && e.f.team !== 'civil', how = gunCalled(e.how);
      if (e.type === 'shot' && e.f === me && match.phase === 'action') { this.count('shots'); this.gun(e.gun.id).shots++; }
      else if (e.type === 'hurt' && e.by === me && foe && how && !(GUNS[how].pellets > 1 && hit.has(how))) { hit.add(how); this.count('hits'); this.gun(how).hits++; } // a load of shot is one hit, however many of them land
      else if (e.type === 'down') {
        if (e.f === me) this.count('deaths');
        else if (e.by === me && foe) { this.count('kills'); if (how) this.gun(how).kills++; if (e.head) { this.count('heads'); if (how) this.gun(how).heads++; } this.now.farthest = Math.max(this.now.farthest, Math.hypot(e.f.x - me.x, e.f.y - me.y, e.f.z - me.z)); }
      } else if (e.type === 'up' && e.by === me && e.f !== me) this.count('revives');
      else if (e.type === 'alarmSet' && e.f === me) this.count('plants'); else if (e.type === 'alarmOff' && e.f === me) this.count('defuses'); else if (e.type === 'freed' && e.f === me) this.count('rescues'); else if (e.type === 'door' && e.f === me) this.count('doors');
      else if (e.type === 'droneDown' && e.by === me && me.team === 'defend') this.count('drones');
      else if (e.type === 'finish') { this.settle(match, e.mine); return; }
    }
  }
  /** Stars from a mission. Missions count for nothing else: they can be played again and again. */
  grant(stars) {
    const r = this.read(), had = Object.keys(SKINS).filter((id) => this.has(id)), xp = stars * XP.missions[0]; this.match = null; this.game = this.blank(); this.game.before = r.xp; r.xp += xp; this.game.after = r.xp; if (!stars) return;
    this.game.sums.missions = { n: stars, xp }; this.game.earned = Object.keys(SKINS).filter((id) => !had.includes(id) && this.has(id)); this.write();
  }
  /** The round is over: now it counts. */
  settle(match, won) {
    const { sums, guns, farthest } = this.now, { game } = this, attack = match.player.team === 'attack', last = Math.max(...match.score) >= winsOf(match); this.match = null;
    this.count('rounds'); this.count(attack ? 'attacked' : 'defended'); if (won) { this.count('roundWins'); this.count(attack ? 'taken' : 'held'); }
    if (last) { this.count('matches'); if (match.score[0] > match.score[1]) { this.count('wins'); if (this.skill === 'yeezy' && this.bots) this.count('yeezy'); } }
    const r = this.read(), had = Object.keys(SKINS).filter((id) => this.has(id)); let gained = 0; // read again: another tab may have written meanwhile
    for (const [k, n] of Object.entries(sums)) { r[k] += n; if (XP[k]) { const xp = Math.round(n * XP[k][0] * this.worth), s = (game.sums[k] ??= { n: 0, xp: 0 }); s.n += n; s.xp += xp; gained += xp; } }
    for (const [id, g] of Object.entries(guns)) { const o = (r.guns[id] ??= gunNow()); for (const k of Object.keys(g)) o[k] += g[k]; }
    const m = (r.maps[match.map.id] ??= mapNow()); m.rounds++; if (won) m.won++; r.xp += gained; r.seconds += Math.round(number(match.roundTime));
    r.bestRound = Math.max(r.bestRound, sums.kills ?? 0); r.farthest = Math.max(r.farthest, Math.round(farthest * 10) / 10); if (last) { r.streak = sums.wins ? r.streak + 1 : 0; r.bestStreak = Math.max(r.bestStreak, r.streak); }
    game.after = r.xp; game.before = Math.min(game.before, r.xp); game.earned.push(...Object.keys(SKINS).filter((id) => !had.includes(id) && this.has(id))); this.write();
  }
}
