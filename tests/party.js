// Three people in an online match without a network, for the tests: messages arrive late, and some never do.
import { IDLE, Match } from '../js/match.js';
import { Mirror } from '../js/mirror.js';
import { Relay } from '../js/relay.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
/** late: seconds a message takes one way. lost: how many of the quick ones go missing. */
export function party({ map = 'house', side = 'attack', size = [3, 3], late = 0.05, lost = 0.05, seed = 3, picks = {}, kit = 'hinges' } = {}) {
  const chance = dice(seed + 50), post = []; let now = 0; const people = [{ id: 'h', name: 'Host', mine: true }, { id: 'a', name: 'Ann', mine: true }, { id: 'b', name: 'Bob', mine: false }], host = new Match({ map, side, size, people, me: 'h', seed: dice(seed) }), others = {}, bytes = { quick: 0, sure: 0 };
  const mail = (to, message, quick) => { const text = typeof message === 'string' ? message : JSON.stringify(message); bytes[quick ? 'quick' : 'sure'] += text.length; if (quick && chance() < lost) return; post.push({ at: now + late * (quick ? 0.8 + chance() * 0.5 : 1.3), to, text }); };
  for (const p of people.slice(1)) others[p.id] = new Mirror({ map, size, people, me: p.id, mine: p.mine, side, round: 0, score: [0, 0], send: (m, quick) => mail('host:' + p.id, m, quick), now: () => now });
  host.prepare(); for (const m of Object.values(others)) m.prepare({ side: host.side, round: 1, score: host.score }); host.begin(kit, 0, picks); const relay = new Relay(host, ['a', 'b'], mail), log = { h: [], a: [], b: [] };
  const deliver = () => { for (let k = 0; k < post.length;) { if (post[k].at > now) { k++; continue; } const [{ to, text }] = post.splice(k, 1), m = JSON.parse(text); if (to.startsWith('host:')) relay.hear(to.slice(5), m); else if (m.k === 'begin') others[to].begin(m); else others[to].hear(m); } };
  /** press: what each of them does, by id: a function of the seconds gone by. */
  const run = (seconds, press = {}, each = null) => { for (let t = 0; t < seconds; t += 1 / 60) { now += 1 / 60; deliver(); host.step(1 / 60, { ...IDLE, yaw: host.player.yaw, ...press.h?.(t) }); relay.after(1 / 60); log.h.push(...host.events.splice(0)); for (const [id, m] of Object.entries(others)) if (m.world) { m.step(1 / 60, m.player ? { ...IDLE, yaw: m.player.yaw, ...press[id]?.(t) } : null); log[id].push(...m.events.splice(0)); } each?.(t); } };
  return { host, others, relay, run, log, bytes, get now() { return now; }, still: () => { for (const f of host.fighters) if (f.brain) f.brain.step = () => ({ ...IDLE, yaw: f.yaw }); } };
}
