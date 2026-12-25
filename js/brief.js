// What the bots know about a building before anyone fires a shot: where to stand in A and B, which walls are worth steel or a
// charge, and every way in. Worked out from the untouched building once, and kept.
import { roomAt } from './map.js';

const kept = {};
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function briefing(world) {
  const { map } = world; if (kept[map.id]) return kept[map.id];
  const spots = (rooms, level) => { const list = []; for (let i = level * world.floor; i < (level + 1) * world.floor; i++) if (world.nav[i] === 1) { const p = world.spot(i); if (Math.abs(p.y - map.levels[level].y) < 0.05 && rooms.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1)) list.push({ ...p, tight: world.tight[i] }); } return list; };
  const start = map.spawns[0], doors = (level) => world.openings.filter((o) => o.level === level);
  const sites = map.sites.map((s) => {
    const cells = spots(s.zone, s.level), ways = doors(s.level), open = (p) => Math.min(9, ...ways.map((o) => far(o, p)));
    // corners and cover first, spread over the room, and never in a doorway
    const good = cells.filter((p) => open(p) > 1.3), anchors = []; for (let n = 0; n < 6 && good.length; n++) { let best = null, top = -1; for (const p of good) { const v = Math.min(5, ...anchors.map((a) => far(a, p))) + (p.tight ? 0.8 : 0) + Math.min(3, open(p)) * 0.4; if (v > top && world.path(s.x, s.z, p.x, p.z, null, s.y, p.y)) { top = v; best = p; } if (top > 6.9) break; } if (!best) break; anchors.push({ x: best.x, z: best.z, y: best.y }); }
    // stretches of two metres of soft wall without a door in them
    const walls = []; for (const w of world.walls) { if (w.kind !== 'wall' || w.ext || !w.soft || w.level !== s.level) continue; const low = s.rooms.includes(w.low), high = s.rooms.includes(w.high); if (low === high) continue; for (let along = 1; along < w.to - w.from - 0.9; along += 1) if (world.canReinforce(w, along)) { const side = low ? 1 : -1, at = w.from + along, p = (n) => (w.axis === 'x' ? { x: at, z: w.at + n, y: s.y } : { x: w.at + n, z: at, y: s.y }), out = p(side * 0.85), inn = p(-side * 0.8), free = (q) => { const i = world.stand(q.x, q.z, q.y); return i >= 0 && far(world.spot(i), q) < 0.35; }; walls.push({ wall: w.id, along, side, outside: free(out) && roomAt(out.x, out.z, s.y) ? out : null, inside: free(inn) ? inn : null }); } }
    const boards = ways.filter((o) => world.canBoard(o) && s.zone.some((r) => (o.axis === 'x' ? o.x > r.x0 && o.x < r.x1 && (o.at === r.z0 || o.at === r.z1) : o.z > r.z0 && o.z < r.z1 && (o.at === r.x0 || o.at === r.x1)))).map((o) => o.id);
    return { id: s.id, anchors, boards, charges: walls.filter((w) => w.outside), seals: walls.filter((w) => w.inside) };
  });
  const rooms = map.rooms.filter((r) => !map.sites.some((s) => s.zone.includes(r))).map((r) => { const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, i = world.stand(x, z, r.y); if (i < 0) return null; const p = world.spot(i); return Math.abs(p.y - r.y) < 0.1 && roomAt(p.x, p.z, p.y) === r ? { x: p.x, z: p.z, y: p.y, near: Math.min(...map.sites.map((s) => far(s, p) + Math.abs(s.y - p.y) * 3)) } : null; }).filter(Boolean).sort((a, b) => a.near - b.near).slice(0, 9);
  const entries = []; for (const o of world.openings) if (o.ext && o.type !== 'slot') for (const d of [1.6, 0.8]) {
    const n = o.out * (o.t / 2 + d), x = o.axis === 'x' ? o.x : o.x + n, z = o.axis === 'x' ? o.z + n : o.z, i = world.stand(x, z, o.y), p = i < 0 ? null : world.spot(i); if (!p || far(p, { x, z }) > 0.45 || !world.path(start.x, start.z, x, z, null, 0, o.y)) continue;
    entries.push({ x: o.x, z: o.z, y: o.y, type: o.type, id: o.id, stage: p }); break;
  }
  for (const s of map.stairs) if (s.pit) { const x = (s.x0 + s.x1) / 2, z = s.up === 's' ? s.z1 + 1 : s.z0 - 1; entries.push({ x, z: s.up === 's' ? s.z1 : s.z0, y: 0, type: 'pit', id: -1 - s.id, stage: { x, z, y: 0 } }); }
  const ropes = []; for (const o of world.openings) if (o.ext && o.type === 'window' && o.y > 1) { // windows upstairs that can be reached on a rope from the ground
    const r = world.rope(o.axis, o.at, o.out, (o.a + o.b) / 2, 0), i = r && r.hi > o.y - 0.3 && world.within(o) ? world.stand(r.x, r.z, 0) : -1, p = i < 0 ? null : world.spot(i); if (p && far(p, r) < 0.5 && Math.abs(p.y) < 0.1 && world.path(start.x, start.z, p.x, p.z, null, 0, 0)) ropes.push({ x: o.x, z: o.z, y: o.y, type: 'rope', id: o.id, stage: p });
  }
  return (kept[map.id] = { sites, roam: rooms, entries, ropes });
}
