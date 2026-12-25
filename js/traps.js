// What defenders leave behind: barbed wire, remote charges, folding screens and lamps that come on when somebody moves.
// match.js calls these. All of it is worked out by the host; only the slowing down is done by everybody for themselves.
import { SCREEN, TALL } from './world.js';
import { foes } from './modes.js';

export const TRAPS = {
  wire: { r: 0.8, slow: 0.42, own: 0.75, every: 0.65, loud: 13, blows: 2 }, // slow: what is left of an attacker's speed in it. own: the same for the people who put it there. blows: with the stock of a gun, to flatten it
  satchel: { fuse: 1, speed: 6.5, near: 3 }, // fuse: seconds before it lies still enough to set off
  floodlight: { far: 8, wide: 0.55, on: 4, moves: 0.35, up: 0.5 }, // wide: cosine of half the angle it sees. on: seconds. moves: slower than this it doesn't notice
};
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), facing = (yaw) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

/** The barbed wire somebody stands in, if any. */
export const inWire = (m, f) => m.placed.find((p) => p.kind === 'wire' && Math.abs(p.y - f.y) < 0.7 && flat(p, f) < TRAPS.wire.r);
export const dragged = (m, f) => { const p = f.rope || f.vault ? null : inWire(m, f); return p ? TRAPS.wire[foes(f, p) ? 'slow' : 'own'] : 1; };
/** The remote charge that goes off when they squeeze the handle. */
export const satchelOf = (m, f) => m.placed.find((p) => p.kind === 'satchel' && p.by === f);
/** Where a folding screen would stand, straight in front of them and square to the room, or null. */
export function screenSpot(m, f) {
  const d = facing(f.yaw), x = Math.abs(d.x) > Math.abs(d.z), yaw = x ? (d.x > 0 ? -Math.PI / 2 : Math.PI / 2) : d.z > 0 ? Math.PI : 0, n = facing(yaw), w = m.world, axis = x ? 'z' : 'x', side = SCREEN.wide / 2 - 0.1;
  for (const [far, off] of [[0.72, 0], [0.72, 0.15], [0.72, -0.15], [0.72, 0.3], [0.72, -0.3], [0.6, 0]]) { // a little to one side if it doesn't fit straight ahead
    const p = { x: f.x + n.x * far + (x ? 0 : off), z: f.z + n.z * far + (x ? off : 0) }; p.y = w.floorAt(p.x, p.z, f.y); const at = [-side, 0, side].map((u) => (x ? { x: p.x, z: p.z + u } : { x: p.x + u, z: p.z }));
    if (Math.abs(p.y - f.y) > 0.05 || !at.every((q) => w.fits(q.x, q.z, p.y, TALL, 0.1) && Math.abs(w.floorAt(q.x, q.z, p.y) - p.y) < 0.02)) continue;
    if (!w.blocks(w.screenAt(p.x, p.z, p.y, axis), p.y)) return { ...p, yaw, axis };
  }
  return null;
}
/** An explosion clears away what people left on the floor there, and knocks screens flat. */
export function sweep(m, at, r = 2.2) {
  for (const p of [...m.placed]) if (p.kind !== 'wedge' && Math.abs(p.y - at.y) < 1.5 && flat(p, at) < r) { if (p.kind === 'mantlet') topple(m, p, at); else m.breakGnome(p); }
}
export function topple(m, p, from) { const n = facing(p.yaw), way = (p.x - from.x) * n.x + (p.z - from.z) * n.z >= 0 ? 1 : -1; m.world.fold(p.screen); m.placed.splice(m.placed.indexOf(p), 1); m.emit('felled', { p, way }); }
/** One step of time for one of them. Returns false when it is none of these. */
export function tick(m, p) {
  if (p.kind === 'satchel' || p.kind === 'mantlet') return true;
  if (p.kind === 'wire') {
    if (m.phase !== 'action' || m.time < (p.next ?? 0)) return true; const f = m.fighters.find((o) => o.alive && foes(o, p) && !o.vault && Math.hypot(o.vx, o.vz) > 0.25 && inWire(m, o) === p); if (!f) return true;
    p.next = m.time + TRAPS.wire.every; m.noise(f, TRAPS.wire.loud); m.emit('rattle', { f, at: p }); return true;
  }
  if (p.kind === 'floodlight') {
    if (m.phase !== 'action') return true; const T = TRAPS.floodlight, lens = { x: p.x, y: p.y + T.up, z: p.z }, left = (p.on ?? 0) - m.time; if (left > T.on - 1.5) return true;
    const f = m.fighters.find((o) => o.alive && foes(o, p) && Math.hypot(o.vx, o.vz) > T.moves && lights(m, p, o.chest)); if (!f) return true;
    p.on = m.time + T.on; m.tell(p.team, f); m.ping(p.team, f); m.emit('flood', { p, f, first: left <= 0, at: lens }); return true;
  }
  return false;
}
/** Is this spot in front of the lamp, with nothing in between? */
export function lights(m, p, q) { const T = TRAPS.floodlight, d = facing(p.yaw), x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z); return l < T.far && Math.abs(q.y - p.y - 1) < 1.4 && (x * d.x + z * d.z) / (l || 1) > T.wide && m.sees({ x: p.x, y: p.y + T.up, z: p.z }, q); }
