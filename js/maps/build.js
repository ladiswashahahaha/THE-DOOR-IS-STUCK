// Turns the plan of a building (rooms, doors, furniture against walls) into everything the game needs: walls, floors with
// holes for the stairs, railings, lamps and boxes to bump into. Plain data in, plain data out, no graphics.

export const CELL = 0.1;     // walls break in pieces this big
export const HIGH = 2.7;     // ceiling, above the floor it belongs to
export const STOREY = 3;     // from one floor to the next; what is left over is the floor itself
export const STEPS = 16;     // in a flight of stairs

// What a kind of room looks like, unless it says otherwise. finish: its walls. lamp, glow, power: its light.
const warm = [1, 0.7, 0.43], cosy = [1, 0.8, 0.58], cold = [0.76, 0.9, 1], plain = [1, 0.86, 0.66];
export const STYLES = {
  kitchen: { floor: 'tile', finish: 'mint', lamp: 'tube', glow: plain, power: 5.4 },
  living: { floor: 'wood', finish: 'sand', lamp: 'pendant', glow: warm, power: 6 },
  dining: { floor: 'wood', finish: 'stripe', lamp: 'pendant', glow: [1, 0.72, 0.42], power: 6.4 },
  hall: { floor: 'wood', finish: 'cream', lamp: 'dome', glow: cosy, power: 3.4 },
  bedroom: { floor: 'carpet', finish: 'floral', lamp: 'pendant', glow: [1, 0.68, 0.44], power: 6.4 },
  study: { floor: 'wood', finish: 'green', lamp: 'pendant', glow: [1, 0.74, 0.46], power: 6 },
  bath: { floor: 'tile', finish: 'tiles', lamp: 'dome', glow: [0.86, 0.95, 1], power: 4.4 },
  utility: { floor: 'tile', finish: 'white', lamp: 'tube', glow: [0.9, 0.97, 0.88], power: 3.8 },
  garage: { floor: 'concrete', finish: 'block', lamp: 'tube', glow: [0.72, 0.88, 1], power: 6.4, hard: true },
  cellar: { floor: 'concrete', finish: 'block', lamp: 'dome', glow: [1, 0.78, 0.5], power: 4 },
  office: { floor: 'carpet', finish: 'white', lamp: 'tube', glow: [0.92, 0.97, 0.94], power: 4.6 },
  works: { floor: 'concrete', finish: 'white', lamp: 'tube', glow: cold, power: 6 },
  corridor: { floor: 'carpet', finish: 'cream', lamp: 'dome', glow: cosy, power: 3.4 },
  lobby: { floor: 'tile', finish: 'sand', lamp: 'pendant', glow: warm, power: 6.4 },
};
// Width (its own left to right), height and depth of furniture.
export const SIZES = {
  counter: [2.4, 0.92, 0.62], fridge: [0.75, 1.9, 0.68], island: [2.2, 0.94, 0.95], bin: [0.36, 0.65, 0.36], stool: [0.36, 0.68, 0.36], table: [2.4, 0.76, 1.1], chair: [0.46, 0.95, 0.46],
  dresser: [1.3, 1.05, 0.47], drawers: [1.3, 1.0, 0.45], sofa: [2.3, 0.86, 0.95], armchair: [0.95, 0.9, 0.9], coffee: [1.3, 0.42, 0.65], tv: [2.0, 0.5, 0.45], shelf: [1.5, 2.0, 0.36], lamp: [0.34, 1.6, 0.34], plant: [0.45, 1.3, 0.45],
  console: [1.1, 0.82, 0.32], coats: [1.1, 1.8, 0.3], car: [1.75, 1.42, 4.2], junk: [1.9, 2.0, 0.42], box: [0.8, 0.7, 0.6], bench: [0.9, 0.95, 0.6], bath: [1.75, 0.58, 0.75], toilet: [0.4, 0.8, 0.62], basin: [0.7, 0.86, 0.45],
  washer: [0.62, 0.87, 0.62], basket: [0.5, 0.6, 0.4], bed: [1.7, 0.62, 2.1], night: [0.45, 0.55, 0.42], wardrobe: [1.8, 2.1, 0.58], ottoman: [0.8, 0.45, 0.5], desk: [1.6, 0.76, 0.75], officechair: [0.5, 1.05, 0.5],
  van: [2.0, 2.1, 4.9], planter: [1.2, 0.5, 0.5], hedge: [4.6, 1.15, 0.8], tree: [0.5, 5, 0.5], shed: [2.6, 2.2, 2.2], bins: [0.7, 1.1, 1.5], grill: [1.0, 1.05, 0.55], wheelie: [0.6, 1.1, 0.7], gnome: [0.24, 0.5, 0.24],
  // made of boxes, in js/shell.js
  rack: [2.6, 2.3, 0.9], reception: [2.8, 1.12, 0.7], pillar: [0.5, 2.7, 0.5], screen: [1.8, 1.5, 0.08], pool: [2.6, 0.86, 1.45], crate: [1.1, 1.1, 1.1], locker: [1.2, 1.9, 0.5], vending: [0.95, 1.9, 0.8], boiler: [0.95, 1.95, 0.95],
  worktop: [2.4, 0.92, 0.8], piano: [1.5, 1.25, 0.65], stack: [2.2, 2.2, 0.62], plinth: [1.2, 0.5, 1.2], biggnome: [0.96, 2.0, 0.96], pallet: [1.2, 1.25, 1.0],
  column: [0.5, 2.7, 0.5], duck: [1.7, 1.9, 2.2], cubicle: [1.1, 2.05, 1.1], cloak: [1.8, 1.8, 0.45], bleacher: [2.4, 0.46, 0.5], marble: [2.0, 0.5, 0.6], shower: [0.9, 2.1, 0.8], floats: [1.5, 1.35, 0.5], lifeguard: [0.85, 2.3, 0.95], diving: [0.7, 1.0, 1.4], turnstile: [0.9, 1.05, 0.6],
  pump: [1.9, 1.3, 0.95], filter: [1.4, 2.3, 1.4], pipes: [3.2, 0.36, 0.5],
  gardenwall: [3.6, 2.6, 0.34], container: [6.1, 2.6, 2.44], truck: [6.8, 3.0, 2.4],
};

/** What is left of a rectangle after cutting others out of it. */
export function cut(r, holes) {
  let parts = [{ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 }];
  for (const h of holes) parts = parts.flatMap((p) => {
    const x0 = Math.max(p.x0, h.x0), x1 = Math.min(p.x1, h.x1), z0 = Math.max(p.z0, h.z0), z1 = Math.min(p.z1, h.z1); if (x0 >= x1 || z0 >= z1) return [p];
    return [{ ...p, z1: z0 }, { ...p, z0: z1 }, { x0: p.x0, x1: x0, z0, z1 }, { x0: x1, x1: p.x1, z0, z1 }].filter((q) => q.x1 - q.x0 > 1e-6 && q.z1 - q.z0 > 1e-6);
  });
  return parts;
}
const within = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;
const round = (v) => Math.round(v * 1000) / 1000;
/** How high a flight of stairs is at a spot. */
export function rampAt(s, x, z) {
  const t = s.up === 'e' ? (x - s.x0) / (s.x1 - s.x0) : s.up === 'w' ? (s.x1 - x) / (s.x1 - s.x0) : s.up === 's' ? (z - s.z0) / (s.z1 - s.z0) : (s.z1 - z) / (s.z1 - s.z0);
  return s.y + Math.min(STOREY, Math.max(0, t) * STOREY + 0.09);
}

export function build(plan) {
  const below = plan.below ?? 0, rooms = [], walls = [], props = [], stairs = [], decks = [], rugs = [], puddles = [], pictures = [], holes = plan.levels.map(() => []);
  const fail = (text) => { throw new Error(`${plan.id}: ${text}`); };
  plan.levels.forEach((l, level) => {
    const y = (level - below) * STOREY; l.y = y;
    for (const r of l.rooms) rooms.push({ ...STYLES[r.style], ...r, level, y });
    for (const s of l.stairs ?? []) { const flight = { ...s, level, y, id: stairs.length }; stairs.push(flight); if (!s.outside) holes[level + 1].push({ x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1 }); }
    for (const v of l.voids ?? []) holes[level].push({ ...v });
    for (const d of l.decks ?? []) decks.push({ ...d, level, y });
  });

  // ---------- Walls: wherever a room ends ----------
  plan.levels.forEach((l, level) => {
    const mine = rooms.filter((r) => r.level === level), outer = l.outer ?? plan.outer ?? 'brick', made = [];
    for (const axis of ['x', 'z']) {
      const [lo, hi, a0, a1] = axis === 'x' ? ['z0', 'z1', 'x0', 'x1'] : ['x0', 'x1', 'z0', 'z1'], lines = new Set(mine.flatMap((r) => [r[lo], r[hi]]));
      for (const at of lines) {
        const low = mine.filter((r) => r[hi] === at), high = mine.filter((r) => r[lo] === at), weak = (l.weak ?? []).filter((w) => w[0] === axis && w[1] === at);
        const marks = [...new Set([...low, ...high].flatMap((r) => [r[a0], r[a1]]).concat(weak.flatMap((w) => [w[2], w[3]])))].sort((a, b) => a - b); let last = null;
        for (let k = 0; k + 1 < marks.length; k++) {
          const [from, to] = [marks[k], marks[k + 1]], mid = (from + to) / 2, L = low.find((r) => mid > r[a0] && mid < r[a1]) ?? null, H = high.find((r) => mid > r[a0] && mid < r[a1]) ?? null;
          if (!L && !H) { last = null; continue; }
          const ext = !L || !H, thin = weak.some((w) => mid > w[2] && mid < w[3]), hard = (l.hard ?? []).some((w) => w[0] === axis && w[1] === at && mid > w[2] && mid < w[3]), soft = ext ? thin : !hard && !(L.hard || H.hard);
          if (last && last.low === (L?.id ?? null) && last.high === (H?.id ?? null) && last.soft === soft) { last.to = to; continue; }
          const skin = ext ? (thin ? 'siding' : outer) : null;
          last = { axis, at, from, to, a: L?.finish ?? skin, b: H?.finish ?? skin, low: L?.id ?? null, high: H?.id ?? null, soft, ext, t: ext ? 0.3 : 0.14, holes: [], y: l.y, level }; made.push(last);
        }
      }
    }
    for (const o of l.open ?? []) { // doorways, windows and so on
      const [type, axis, at, mid, more = {}] = o, size = { door: [1, 0, 2.1], stuck: [1, 0, 2.1], arch: [2, 0, 2.3], window: [1.8, 0.9, 2.1], garage: [4, 0, 1.3], slot: [0.4, 0, 0.3] }[type] ?? fail(`no opening called ${type}`), wide = more.wide ?? size[0], a = round(mid - wide / 2), b = round(mid + wide / 2);
      const w = made.find((w) => w.axis === axis && w.at === at && a >= w.from - 1e-6 && b <= w.to + 1e-6); if (!w) fail(`floor ${level}: no wall for ${type} ${axis} ${at} at ${mid}`);
      if (w.holes.some((h) => h.a < b + 0.15 && h.b > a - 0.15)) fail(`floor ${level}: ${type} ${axis} ${at} at ${mid} overlaps another`);
      w.holes.push({ type: type === 'stuck' ? 'door' : type, stuck: type === 'stuck', a, b, y0: more.y0 ?? size[1], y1: size[2] });
    }
    walls.push(...made);
  });

  // ---------- Furniture ----------
  const set = (kind, x, z, turn, y, level, more = {}) => { const base = kind.replace(/_.*/, ''), [w, h, d] = more.size ?? SIZES[base] ?? fail(`no furniture called ${kind}`); props.push({ kind: base, look: kind, x: round(x), z: round(z), w, h, d, turn, y, level, ...more }); };
  for (const r of rooms) for (const p of r.put ?? []) {
    const half = (s, u) => { const [x, z] = { n: [r.x0 + u, r.z0 - 0.2], s: [r.x0 + u, r.z1 + 0.2], w: [r.x0 - 0.2, r.z0 + u], e: [r.x1 + 0.2, r.z0 + u] }[s]; return (rooms.some((q) => q.level === r.level && within(q, x, z)) ? 0.07 : 0.15) + 0.02; }; // outside walls are thicker
    if (typeof p[0] === 'string') { // against a wall: [side, kind, metres along it from the west or north corner]
      const [side, kind, along, more] = p, d = (more?.size ?? SIZES[kind.replace(/_.*/, '')] ?? fail(`no furniture called ${kind}`))[2] / 2, gap = half(side, along) + (more?.off ?? 0);
      if (side === 'n') set(kind, r.x0 + along, r.z0 + gap + d, 0, r.y, r.level, more); if (side === 's') set(kind, r.x0 + along, r.z1 - gap - d, 2, r.y, r.level, more);
      if (side === 'w') set(kind, r.x0 + gap + d, r.z0 + along, 1, r.y, r.level, more); if (side === 'e') set(kind, r.x1 - gap - d, r.z0 + along, 3, r.y, r.level, more);
    } else set(p[2], r.x0 + p[0], r.z0 + p[1], p[3] ?? 0, r.y, r.level, p[4]); // or anywhere: [east, south, kind, turn]
  }
  for (const [x, z, kind, turn, more] of plan.garden ?? []) set(kind, x, z, turn ?? 0, 0, below, more);
  // Something tall between every place where the attackers start and the building, so that nobody is shot before they can move.
  for (const s of plan.spawns) { const c = Math.cos(s.yaw), q = Math.sin(s.yaw), turn = Math.round(s.yaw / (Math.PI / 2)) & 3; for (const [kind, right, ahead, more = 0] of s.cover ?? []) set(kind, s.x + c * right - q * ahead, s.z - q * right - c * ahead, (turn + more) & 3, 0, below, { cover: s.name }); }
  for (const d of decks) for (const p of d.put ?? []) set(p[2], d.x0 + p[0], d.z0 + p[1], p[3] ?? 0, d.y, d.level, p[4]);

  // ---------- Floors and ceilings, as slabs you can stand on or hit ----------
  const slabs = [], T = STOREY - HIGH;
  for (const r of rooms) {
    for (const p of cut(r, holes[r.level])) slabs.push({ ...p, y0: r.y - T, y1: r.y, slab: true, level: r.level, room: r });
    for (const p of cut(r, holes[r.level + 1] ?? [])) slabs.push({ ...p, y0: r.y + HIGH, y1: r.y + STOREY, slab: true, level: r.level + 1, roof: true });
  }
  for (const d of decks) slabs.push({ x0: d.x0, x1: d.x1, z0: d.z0, z1: d.z1, y0: d.y - T, y1: d.y, slab: true, level: d.level, deck: true });
  const floorOn = (level, x, z) => plan.levels[level].y === 0 || rooms.some((r) => r.level === level && within(r, x, z)) ? !holes[level].some((h) => within(h, x, z)) : decks.some((d) => d.level === level && within(d, x, z));

  // ---------- Railings: wherever a floor ends and there is no wall, except where the stairs come up ----------
  const rails = [];
  for (let level = 0; level < plan.levels.length; level++) {
    const y = plan.levels[level].y, edges = [...holes[level], ...decks.filter((d) => d.level === level)], seen = new Set();
    const wallAt = (axis, at, u) => walls.some((w) => w.level === level && w.axis === axis && Math.abs(w.at - at) < 0.2 && u > w.from && u < w.to);
    for (const e of edges) for (const [axis, at, from, to] of [['x', e.z0, e.x0, e.x1], ['x', e.z1, e.x0, e.x1], ['z', e.x0, e.z0, e.z1], ['z', e.x1, e.z0, e.z1]]) {
      let start = null, side = 0; const N = Math.round((to - from) / 0.1);
      for (let k = 0; k <= N; k++) {
        const u = from + (k + 0.5) * 0.1, p = (n) => (axis === 'x' ? [u, at + n] : [at + n, u]), low = floorOn(level, ...p(-0.12)), high = floorOn(level, ...p(0.12)), out = low ? 0.12 : -0.12;
        const steps = stairs.some((s) => within(s, ...p(out)) && (s.level === level - 1 ? rampAt(s, ...p(out)) > y - 0.5 : s.level === level && rampAt(s, ...p(out)) < y + 0.5)), need = k < N && low !== high && !wallAt(axis, at, u) && !steps, s = low ? -1 : 1;
        if (start !== null && (!need || s !== side)) { const a = round(start), b = round(from + k * 0.1), key = [axis, at, a, b].join(); if (b - a > 0.25 && !seen.has(key)) { seen.add(key); const n0 = side < 0 ? at - 0.07 : at, n1 = side < 0 ? at : at + 0.07; rails.push({ ...(axis === 'x' ? { x0: a, x1: b, z0: n0, z1: n1 } : { x0: n0, x1: n1, z0: a, z1: b }), y0: y, y1: y + 1, rail: true, axis, level, outside: !rooms.some((r) => r.level === level && within(r, ...p(low ? -0.12 : 0.12))) }); } start = null; }
        if (need && start === null) { start = from + k * 0.1; side = s; }
      }
    }
  }

  // ---------- Lamps ----------
  const lamps = [];
  for (const r of rooms) {
    if (r.lamp === null) continue;
    const w = r.x1 - r.x0, d = r.z1 - r.z0, nx = Math.max(1, Math.round(w / 5.2)), nz = Math.max(1, Math.round(d / 6)), spots = r.lamps ?? Array.from({ length: nx * nz }, (_, k) => [(w * ((k % nx) + 0.5)) / nx, (d * (Math.floor(k / nx) + 0.5)) / nz]);
    for (const [lx, lz] of spots) {
      let x = r.x0 + lx, z = r.z0 + lz; const open = (x, z) => (holes[r.level + 1] ?? []).some((h) => x > h.x0 - 0.3 && x < h.x1 + 0.3 && z > h.z0 - 0.3 && z < h.z1 + 0.3);
      if (open(x, z)) { const free = [[0, -1.5], [0, 1.5], [-2, 0], [2, 0], [-3.5, 0], [3.5, 0]].map(([a, b]) => [x + a, z + b]).find(([a, b]) => within({ x0: r.x0 + 0.4, x1: r.x1 - 0.4, z0: r.z0 + 0.4, z1: r.z1 - 0.4 }, a, b) && !open(a, b)); if (!free) continue; [x, z] = free; }
      lamps.push({ x: round(x), z: round(z), y: r.y + { tube: 2.55, dome: 2.5, pendant: 1.98 }[r.lamp], base: r.y, level: r.level, kind: r.lamp, room: r, glow: r.glow, power: r.power, across: d > w });
    }
  }
  for (const r of rooms) { for (const [x, z, w, d, mat = 'rug'] of r.rugs ?? []) rugs.push({ x: r.x0 + x, z: r.z0 + z, w, d, y: r.y, mat }); for (const [x, z, size] of r.puddles ?? []) puddles.push({ x: r.x0 + x, z: r.z0 + z, r: size, y: r.y }); for (const [side, along, h = 1.65, s = 0.9] of r.pictures ?? []) { const g = 0.09, wall = { n: [along, 0, 0], s: [along, r.z1 - r.z0, 2], w: [0, along, 1], e: [r.x1 - r.x0, along, 3] }[side], out = rooms.some((q) => q.level === r.level && within(q, r.x0 + wall[0] + (side === 'w' ? -0.2 : side === 'e' ? 0.2 : 0), r.z0 + wall[1] + (side === 'n' ? -0.2 : side === 's' ? 0.2 : 0))) ? g : 0.17; pictures.push({ x: r.x0 + wall[0] + (side === 'w' ? out : side === 'e' ? -out : 0), z: r.z0 + wall[1] + (side === 'n' ? out : side === 's' ? -out : 0), y: r.y + h, turn: wall[2], s }); } }

  const sites = plan.sites.map((s) => { const zone = rooms.filter((r) => s.rooms.includes(r.id)); if (!zone.length) fail(`site ${s.id} has no room`); const r = zone[0]; return { ...s, name: s.name ?? r.name, zone, level: r.level, y: r.y, x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }; });
  const top = Math.max(...rooms.map((r) => r.y)) + HIGH, base = plan.levels[0].y;
  // The power is mostly out: one lamp in seven still burns, at least one on every floor, and never one over a site.
  const luck = (id) => { let n = 7; for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 9973; return n; }, dark = new Set((plan.sites ?? []).flatMap((s) => s.rooms ?? []));
  for (const n of new Set(lamps.map((l) => l.level))) { const here = lamps.filter((l) => l.level === n), can = here.filter((l) => !dark.has(l.room.id)).sort((a, b) => luck(a.room.id + a.x) - luck(b.room.id + b.x)); for (const l of (can.length && !plan.lit ? can : here).slice(0, plan.lit ? here.length : Math.max(1, Math.round(here.length / 7)))) l.on = true; }
  for (const p of props) if (p.kind === 'lamp') p.on = luck(p.kind + p.x + p.z) % 4 === 0;
  return { ...plan, below, rooms, walls, props, stairs, decks, rugs, puddles, pictures, holes, slabs, rails, lamps, sites, top, base, spawns: plan.spawns, house: { x0: plan.x0, x1: plan.x1, z0: plan.z0, z1: plan.z1 } };
}

/** Footprint of a piece of furniture as a box. */
export function boxOf(p) {
  const w = p.turn % 2 ? p.d : p.w, d = p.turn % 2 ? p.w : p.d, y = p.y ?? 0;
  return { x0: p.x - w / 2, x1: p.x + w / 2, z0: p.z - d / 2, z1: p.z + d / 2, y0: y, y1: y + p.h, prop: p };
}
