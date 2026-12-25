// Draws what a building is made of besides its walls: floors with holes in them, stairs, railings, balconies, the roof, and
// the furniture that is put together from boxes here instead of being a model.
import { HIGH, STEPS, STOREY } from './map.js';
import { cut } from './maps/build.js';

const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const FLOORS = { tile: ['tile', 1.2], wood: ['floor', 1.6], concrete: ['concrete', 2.4], carpet: ['carpet', 1.1], pool: ['w_pool', 0.3] };
const T = STOREY - HIGH;

export function flat(h, mat, p, y, per, up = true) {
  const { x0, x1, z0, z1 } = p;
  if (up) h.quad(mat, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [x0 / per, -z1 / per, x1 / per, -z1 / per, x1 / per, -z0 / per, x0 / per, -z0 / per]);
  else h.quad(mat, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], [x0 / per, z0 / per, x1 / per, z0 / per, x1 / per, z1 / per, x0 / per, z1 / per]);
}
/** A bar from one point to another. */
function beam(h, mat, a, b, w, t) {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, sx = (-dz / l) * w / 2, sz = (dx / l) * w / 2, p = (q, s, v) => [q[0] + s * sx, q[1] + v * t, q[2] + s * sz], n = [sx / (w / 2), 0, sz / (w / 2)], k = Math.hypot(l, b[1] - a[1]) / 0.7, uv = [0, 0, k, 0, k, 0.1, 0, 0.1];
  h.quad(mat, p(a, 1, 0), p(b, 1, 0), p(b, 1, 1), p(a, 1, 1), n, uv); h.quad(mat, p(b, -1, 0), p(a, -1, 0), p(a, -1, 1), p(b, -1, 1), n.map((v) => -v), uv);
  h.quad(mat, p(a, 1, 1), p(b, 1, 1), p(b, -1, 1), p(a, -1, 1), [0, 1, 0], uv); h.quad(mat, p(a, -1, 0), p(b, -1, 0), p(b, 1, 0), p(a, 1, 0), [0, -1, 0], uv);
  void sx;
}

export function shell(h, world) {
  const { map } = world, inHole = (level, x, z) => (map.holes[level] ?? []).some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1);
  for (const r of map.rooms) {
    const [mat, per] = FLOORS[r.floor];
    for (const p of cut(r, map.holes[r.level])) flat(h, mat, p, r.y, per);
    for (const p of cut(r, map.holes[r.level + 1] ?? [])) flat(h, 'ceil', p, r.y + HIGH, 1.2, false);
  }
  // the cut edge of a floor, round every hole
  map.holes.forEach((list, level) => { const y = map.levels[level].y; for (const q of list) for (const [axis, at, from, to, s] of [['x', q.z0, q.x0, q.x1, 1], ['x', q.z1, q.x0, q.x1, -1], ['z', q.x0, q.z0, q.z1, 1], ['z', q.x1, q.z0, q.z1, -1]]) for (let u = from; u < to - 0.01; u += 0.5) {
    const e = Math.min(to, u + 0.5), m = (u + e) / 2; if (axis === 'x' ? inHole(level, m, at - s * 0.1) : inHole(level, at - s * 0.1, m)) continue; const mat = y > 0 ? 'trim' : 'concrete';
    if (axis === 'x') h.box(mat, u, y - T, Math.min(at, at + s * 0.02), e, y + 0.004, Math.max(at, at + s * 0.02), 1); else h.box(mat, Math.min(at, at + s * 0.02), y - T, u, Math.max(at, at + s * 0.02), y + 0.004, e, 1);
  } });
  // between one storey's outside wall and the next
  for (const w of world.walls) if (w.ext && w.kind === 'wall') { const o = w.t / 2 + 0.03, y = w.y + HIGH, mat = w.y < 0 ? 'concrete' : 'trim', e = 0.15; if (w.axis === 'x') h.box(mat, w.from - e, y - 0.02, w.at - o, w.to + e, y + T - (w.y < 0 ? 0.03 : 0), w.at + o, 1); else h.box(mat, w.at - o, y - 0.02, w.from - e, w.at + o, y + T - (w.y < 0 ? 0.03 : 0), w.to + e, 1); }
  for (const c of world.corners) h.box({ block: 'concrete', siding: 'siding', siding2: 'w_panel' }[c.skin] ?? 'brick', c.x - 0.152, c.y, c.z - 0.152, c.x + 0.152, c.y + HIGH + 0.02, c.z + 0.152, 1.1, 'd');
  for (const d of map.decks) { const wood = d.z1 - d.z0 < 12, y = d.y; h.box(wood ? 'gunmetal' : 'concrete', d.x0, y - 0.25, d.z0, d.x1, y - 0.03, d.z1, 1.2, wood ? '' : 'd'); flat(h, wood ? 'pineold+out' : 'concrete+out', d, y, wood ? 0.9 : 2); h.box('trim', d.x0 - 0.02, y - 0.2, d.z0 - 0.02, d.x1 + 0.02, y - 0.002, d.z0 + 0.02, 1); h.box('trim', d.x0 - 0.02, y - 0.2, d.z1 - 0.02, d.x1 + 0.02, y - 0.002, d.z1 + 0.02, 1); h.box('trim', d.x0 - 0.02, y - 0.2, d.z0, d.x0 + 0.02, y - 0.002, d.z1, 1); h.box('trim', d.x1 - 0.02, y - 0.2, d.z0, d.x1 + 0.02, y - 0.002, d.z1, 1);
    const ground = (x, z) => !map.rooms.some((r) => r.level === d.level - 1 && x > r.x0 - 0.3 && x < r.x1 + 0.3 && z > r.z0 - 0.3 && z < r.z1 + 0.3); for (const x of [d.x0 + 0.08, d.x1 - 0.08]) for (let z = d.z0 + 0.08; z <= d.z1; z += Math.max(2, d.z1 - d.z0 - 0.16)) if (ground(x, z) && !map.stairs.some((s) => x > s.x0 - 0.05 && x < s.x1 + 0.05 && z > s.z0 - 0.05 && z < s.z1 + 0.05)) h.box('gunmetal', x - 0.05, 0, z - 0.05, x + 0.05, y - 0.25, z + 0.05, 0.5); }
  for (const s of map.stairs) stairs(h, world, s);
  for (const r of map.rails) rail(h, r);
}
function stairs(h, world, s) {
  const along = s.up === 'e' || s.up === 'w', on = s.up === 'e' || s.up === 's', from = along ? s.x0 : s.z0, to = along ? s.x1 : s.z1, len = (to - from) / STEPS, a = along ? s.z0 : s.x0, b = along ? s.z1 : s.x1, rise = STOREY / STEPS;
  const [body, tread] = s.look ? [s.look, s.look] : s.outside ? (s.thin ? ['gunmetal', 'gunmetal'] : ['concrete', 'concrete']) : s.y < 0 ? ['concrete', 'pineold'] : ['trim', 'walnut'], box = (m, u0, y0, v0, u1, y1, v1, per = 0.8) => (along ? h.box(m, u0, y0, v0, u1, y1, v1, per) : h.box(m, v0, y0, u0, v1, y1, u1, per));
  for (let k = 0; k < STEPS; k++) {
    const u = on ? from + k * len : to - (k + 1) * len, top = s.y + (k + 1) * rise - (k === STEPS - 1 ? 0.004 : 0), low = s.thin ? top - 0.4 : s.y;
    box(body, u, low, a + 0.01, u + len, top - 0.035, b - 0.01, s.look ? 0.3 : 0.8); box(tread, u - (on ? 0.025 : 0), top - 0.035, a, u + len + (on ? 0 : 0.025), top, b, s.look ? 0.3 : 0.7);
  }
  // a banister where there is no wall beside it
  const mid = (from + to) / 2, wall = (v) => world.walls.some((w) => w.kind === 'wall' && w.level === s.level && w.axis === (along ? 'x' : 'z') && Math.abs(w.at - v) < 0.2 && mid > w.from && mid < w.to), metal = s.outside || s.y < 0, bar = metal ? 'gunmetal' : 'trim', hand = metal ? 'gunmetal' : 'walnut';
  if (s.pit) return;
  for (const [v, n] of [[a, 1], [b, -1]]) {
    if (wall(v)) continue; const q = v + n * 0.05, at = (t) => (on ? from + t * (to - from) : to - t * (to - from)), P = (t, y) => (along ? [at(t), s.y + t * STOREY + y, q] : [q, s.y + t * STOREY + y, at(t)]);
    beam(h, hand, P(0.02, 0.98), P(0.99, 0.98), 0.07, 0.05);
    for (let k = 0; k < STEPS; k++) for (const t of metal ? [0.5] : [0.25, 0.75]) { const f = (k + t) / STEPS, p = P(f, 0); h.box(bar, p[0] - 0.016, s.y + (k + 1) * rise, p[2] - 0.016, p[0] + 0.016, p[1] + 0.99, p[2] + 0.016, 0.6, 'ud'); }
    const e = P(0.02, 0); h.box(hand, e[0] - 0.045, s.y, e[2] - 0.045, e[0] + 0.045, s.y + 1.12, e[2] + 0.045, 0.6, 'd');
  }
}
function rail(h, r) {
  const x = r.axis === 'x', from = x ? r.x0 : r.z0, to = x ? r.x1 : r.z1, m = x ? (r.z0 + r.z1) / 2 : (r.x0 + r.x1) / 2, metal = r.outside || r.y0 <= 0, box = (mat, u0, y0, v0, u1, y1, v1) => (x ? h.box(mat, u0, r.y0 + y0, m + v0, u1, r.y0 + y1, m + v1, 0.7) : h.box(mat, m + v0, r.y0 + y0, u0, m + v1, r.y0 + y1, u1, 0.7));
  box(metal ? 'gunmetal' : 'walnut', from, 0.95, -0.035, to, 1.0, 0.035); box(metal ? 'gunmetal' : 'trim', from, 0.06, -0.014, to, 0.1, 0.014);
  const gap = metal ? 0.16 : 0.13, n = Math.max(1, Math.round((to - from) / gap)); for (let k = 0; k <= n; k++) { const u = from + 0.02 + ((to - from - 0.04) * k) / n, thick = k % 12 === 0 || k === n ? 0.032 : 0.011; box(metal ? 'gunmetal' : 'trim', u - thick, k % 12 && k !== n ? 0.1 : 0, -thick, u + thick, 0.96, thick); }
}

/** The roof. Hip: slopes on four sides. Flat: with a low wall round it, and the machines nobody services. */
export function roof(h, map, slope) {
  const r = map.roof, y = map.top;
  if (r.kind === 'flat') {
    h.box('concrete', r.x0, y + T, r.z0, r.x1, y + T + 0.06, r.z1, 2.4, 'd'); const o = 0.2, mat = map.outer === 'siding2' ? 'w_panel' : 'brick';
    for (const [x0, z0, x1, z1] of [[r.x0 - o, r.z0 - o, r.x1 + o, r.z0 + 0.1], [r.x0 - o, r.z1 - 0.1, r.x1 + o, r.z1 + o], [r.x0 - o, r.z0, r.x0 + 0.1, r.z1], [r.x1 - 0.1, r.z0, r.x1 + o, r.z1]]) { h.box(mat, x0, y, z0, x1, y + 0.85, z1, 1.2); h.box('trim', x0 - 0.04, y + 0.85, z0 - 0.04, x1 + 0.04, y + 0.92, z1 + 0.04, 1); }
    for (const [x, z] of [[0.3, 0.4], [0.62, 0.55]]) { const X = r.x0 + (r.x1 - r.x0) * x, Z = r.z0 + (r.z1 - r.z0) * z; h.box('steel', X - 1, y + 0.3, Z - 0.7, X + 1, y + 1.5, Z + 0.7, 0.8, 'd'); }
    return;
  }
  const o = 0.55, x0 = r.x0 - o, x1 = r.x1 + o, z0 = r.z0 - o, z1 = r.z1 + o, y0 = y + 0.12, top = y0 + r.high, half = (z1 - z0) / 2 - 1, zm = (z0 + z1) / 2, r0 = x0 + half, r1 = x1 - half;
  const A = [x0, y0, z1], B = [x1, y0, z1], C = [x1, y0, z0], D = [x0, y0, z0], E = [r0, top, zm], F = [r1, top, zm];
  slope(A, B, F, E, 'x'); slope(C, D, E, F, 'x'); slope(B, C, F, F, 'z'); slope(D, A, E, E, 'z');
  h.box('trim', x0, y, z0, x1, y0, z1, 1, 'u'); h.box('trim', x0 - 0.02, y, z1, x1 + 0.02, y0 + 0.08, z1 + 0.09); h.box('trim', x0 - 0.02, y, z0 - 0.09, x1 + 0.02, y0 + 0.08, z0); h.box('trim', x1, y, z0, x1 + 0.09, y0 + 0.08, z1); h.box('trim', x0 - 0.09, y, z0, x0, y0 + 0.08, z1);
  if (r.chimney) { const [x, z, up = 1] = r.chimney; h.box('brick', x - 0.45, y + 1, z - 0.5, x + 0.45, top + up, z + 0.5, 1.1, 'd'); h.box('concrete', x - 0.52, top + up - 0.05, z - 0.57, x + 0.52, top + up + 0.05, z + 0.57, 1); }
}

// ---------- Furniture made of boxes. Middle of the floor under it is 0, its front looks to +z. ----------
const books = (h, x0, x1, y, z0, z1, seed) => { let x = x0, k = 0; while (x < x1 - 0.03) { const w = 0.022 + hash(k, seed) * 0.035, t = 0.2 + hash(k, seed, 2) * 0.09; if (hash(k, seed, 5) < 0.06) x += 0.09; else h.box(['book1', 'book2', 'book3', 'walnut'][Math.floor(hash(k, seed, 3) * 4)], x, y, z0 + 0.02 * hash(k, seed, 4), Math.min(x1, x + w - 0.003), y + t, z1 - 0.02 * hash(k, seed, 7), 0.3, 'd'); x += w; k++; } };
/** Something round: a ball, an egg or a disc. c: its middle, r: how far it goes each way. */
function ball(h, mat, c, r, n = 16) {
  const g = h.part(mat), k = g.p.length / 3, m = n / 2; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, b = (j / m) * Math.PI, d = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)], l = Math.hypot(d[0] / r[0], d[1] / r[1], d[2] / r[2]); g.p.push(c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]); g.n.push(d[0] / r[0] / l, d[1] / r[1] / l, d[2] / r[2] / l); g.u.push(i / n, j / m); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = k + j * (n + 1) + i, b = a + n + 1; g.i.push(a, b, a + 1, a + 1, b, b + 1); }
}
/** A round bar or drum along an axis, from one end to the other. */
function drum(h, mat, axis, [x, y, z], r, long, n = 14) {
  const at = (u, a, b) => (axis === 'x' ? [u, a, b] : axis === 'y' ? [b, u, a] : [a, b, u]), g = h.part(mat), k = g.p.length / 3, put = (d, nr) => { const q = at(...d); g.p.push(x + q[0], y + q[1], z + q[2]); g.n.push(...at(...nr)); };
  for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); for (const u of [0, long]) { put([u, c * r, s * r], [0, c, s]); g.u.push(u / 0.6, (t * r) / 0.6); } }
  for (let i = 0; i < n; i++) { const a = k + i * 2; g.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  for (const u of [0, long]) { const m = g.p.length / 3; put([u, 0, 0], [u ? 1 : -1, 0, 0]); g.u.push(0, 0); for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); put([u, c * r, s * r], [u ? 1 : -1, 0, 0]); g.u.push((c * r) / 0.6, (s * r) / 0.6); } for (let i = 1; i <= n; i++) if (u) g.i.push(m, m + i, m + i + 1); else g.i.push(m, m + i + 1, m + i); }
}
/** A puddle: a flat shape with a wavy edge. */
export function puddle(h, mat, { x, z, r, y }) {
  const g = h.part(mat), k = g.p.length / 3, n = 40; g.p.push(x, y + 0.006, z); g.n.push(0, 1, 0); g.u.push(0, 0); for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2, q = r * (0.8 + 0.16 * Math.sin(t * 2 + x) + 0.1 * Math.sin(t * 3 + z * 2) + 0.05 * Math.sin(t * 7 + x * 3)); g.p.push(x + Math.sin(t) * q, y + 0.006, z + Math.cos(t) * q); g.n.push(0, 1, 0); g.u.push(0, 0); if (i) g.i.push(k, k + i, k + i + 1); }
}
export const MADE = {
  duck(h) { // blown up as far as it goes
    ball(h, 'duck', [0, 0.54, -0.08], [0.84, 0.62, 1.0], 28); ball(h, 'duck', [0, 1.0, -0.86], [0.34, 0.24, 0.3], 14); ball(h, 'duck', [0, 1.42, 0.4], [0.47, 0.47, 0.47], 24); for (const s of [-1, 1]) { ball(h, 'duck', [s * 0.77, 0.74, -0.16], [0.14, 0.3, 0.55], 16); ball(h, 'white', [s * 0.2, 1.55, 0.775], [0.085, 0.1, 0.05], 12); ball(h, 'glassdark', [s * 0.205, 1.555, 0.81], [0.045, 0.058, 0.032], 10); }
    ball(h, 'beak', [0, 1.37, 0.9], [0.25, 0.055, 0.22], 16); ball(h, 'beak', [0, 1.3, 0.86], [0.2, 0.045, 0.17], 16); drum(h, 'white', 'y', [0, 0.98, -0.42], 0.03, 0.26, 8); // the valve
  },
  cubicle(h) { for (const x of [-0.55, 0.5]) h.box('white', x, 0.12, -0.55, x + 0.05, 2.0, 0.5, 0.8); h.box('mint', -0.5, 0.12, 0.44, 0.5, 1.95, 0.475, 0.8); h.box('trim', -0.55, 1.95, 0.43, 0.55, 2.05, 0.5, 0.8); for (const x of [-0.55, 0.49]) h.box('steel', x, 0, 0.42, x + 0.06, 2.05, 0.51, 0.5); h.box('white', -0.5, 0.12, -0.55, 0.5, 2.0, -0.53, 0.8); h.box('steel', 0.36, 1.0, 0.475, 0.43, 1.07, 0.5, 0.3); h.box('gnomered', 0.3, 1.02, 0.475, 0.34, 1.05, 0.482, 0.3); h.box('pine', -0.5, 0.42, -0.53, 0.5, 0.46, -0.2, 0.6); },
  cloak(h) { for (let k = 0; k < 4; k++) h.box('pine', -0.9, 0.42, -0.19 + k * 0.1, 0.9, 0.455, -0.11 + k * 0.1, 0.6); for (const x of [-0.8, 0.76]) { h.box('bluesteel', x, 0, -0.2, x + 0.04, 0.42, 0.18, 0.5, 'ud'); h.box('bluesteel', x, 0.4, -0.22, x + 0.04, 1.8, -0.18, 0.5); } h.box('pine', -0.9, 1.6, -0.2, 0.9, 1.72, -0.17, 0.6); for (let k = 0; k < 8; k++) { const x = -0.8 + k * 0.228; h.box('brass', x - 0.01, 1.62, -0.17, x + 0.01, 1.64, -0.08, 0.3); if (hash(k, 11) < 0.4) h.box(['brickred', 'bedding', 'brickblue', 'mustard'][k % 4], x - 0.13, 0.85 + hash(k, 12) * 0.2, -0.16, x + 0.13, 1.63, -0.09, 0.5); } },
  bleacher(h) { for (let k = 0; k < 4; k++) h.box('pine', -1.2, 0.42, -0.23 + k * 0.12, 1.2, 0.46, -0.13 + k * 0.12, 0.6); for (const x of [-1.05, 0, 1]) { h.box('bluesteel', x, 0, -0.2, x + 0.05, 0.42, -0.15, 0.5); h.box('bluesteel', x, 0, 0.15, x + 0.05, 0.42, 0.2, 0.5); h.box('bluesteel', x, 0.36, -0.2, x + 0.05, 0.42, 0.2, 0.5); } },
  column(h) { drum(h, 'white', 'y', [0, 0.3, 0], 0.2, 2.1, 24); for (const [y, r, t] of [[0.1, 0.27, 0.1], [0.2, 0.23, 0.1], [2.4, 0.23, 0.08], [2.48, 0.27, 0.08]]) drum(h, 'white', 'y', [0, y, 0], r, t, 24); h.box('ceramic', -0.29, 0, -0.29, 0.29, 0.1, 0.29, 0.5); h.box('ceramic', -0.29, 2.56, -0.29, 0.29, 2.7, 0.29, 0.5); },
  marble(h) { h.box('ceramic', -0.94, 0, -0.24, 0.94, 0.42, 0.22, 0.6, 'd'); h.box('white', -1, 0.42, -0.3, 1, 0.5, 0.3, 0.6); },
  shower(h) { h.box('white', 0.4, 0.05, -0.4, 0.45, 1.9, 0.4, 0.8); h.box('steel', 0.39, 1.9, -0.4, 0.46, 1.93, 0.4, 0.5); drum(h, 'steel', 'y', [0, 1.0, -0.37], 0.014, 1.05, 8); drum(h, 'steel', 'z', [0, 2.05, -0.37], 0.014, 0.28, 8); drum(h, 'steel', 'y', [0, 1.98, -0.09], 0.075, 0.03, 14); for (const x of [-0.09, 0.09]) drum(h, 'brass', 'z', [x, 1.05, -0.4], 0.032, 0.06, 10); h.box('steel', -0.12, 1.035, -0.39, 0.12, 1.065, -0.36, 0.4); },
  floats(h) { for (const x of [-0.75, 0.71]) for (const z of [-0.23, 0.19]) h.box('bluesteel', x, 0, z, x + 0.04, 1.35, z + 0.04, 0.5); for (const [n, y] of [0.12, 0.72].entries()) { h.box('steel', -0.73, y - 0.03, -0.22, 0.73, y, 0.22, 0.6); for (let k = 0; k < 17; k++) if (hash(k, n, 21) > 0.12) { const x = -0.7 + k * 0.083; h.box(['brickred', 'brickyellow', 'brickblue', 'white'][Math.floor(hash(k, n, 22) * 4)], x, y, -0.18 + hash(k, n, 23) * 0.05, x + 0.055, y + 0.4 + hash(k, n, 24) * 0.05, 0.12 + hash(k, n, 25) * 0.07, 0.4); } } },
  lifeguard(h) { const leg = (x) => { h.box('white', x, 0, -0.46, x + 0.05, 2.3, -0.41, 0.6); h.box('white', x, 0, 0.36, x + 0.05, 1.72, 0.41, 0.6); h.box('white', x, 1.68, -0.42, x + 0.05, 1.73, 0.38, 0.6); }; leg(-0.42); leg(0.37); h.box('gnomered', -0.38, 1.45, -0.4, 0.38, 1.5, 0.3, 0.5); h.box('gnomered', -0.38, 1.7, -0.45, 0.38, 2.25, -0.42, 0.5); for (let y = 0.3; y < 1.4; y += 0.28) h.box('steel', -0.38, y, 0.37, 0.38, y + 0.035, 0.405, 0.5); },
  diving(h) { h.box('concrete', -0.35, 0, -0.65, 0.35, 0.2, 0.6, 1); for (const x of [-0.3, 0.25]) { for (const z of [-0.55, 0.35]) h.box('steel', x, 0.2, z, x + 0.05, 0.85, z + 0.05, 0.5); h.box('steel', x, 1.45, -0.6, x + 0.04, 1.49, 0.5, 0.5); for (const z of [-0.6, 0.46]) h.box('steel', x, 0.85, z, x + 0.04, 1.47, z + 0.04, 0.5); } drum(h, 'rubber', 'x', [-0.3, 0.86, 0.3], 0.05, 0.6, 10); h.box('bedding', -0.24, 0.92, -0.65, 0.24, 0.965, 2.1, 0.5); h.box('brickblue', -0.241, 0.966, 1.95, 0.241, 0.968, 2.1, 0.5); }, // the board reaches out over the pool
  turnstile(h) { h.box('steel', -0.45, 0, -0.28, -0.15, 1.05, 0.28, 0.6); h.box('bluesteel', 0.4, 0, -0.04, 0.45, 1.0, 0.04, 0.5); h.box('display', -0.38, 1.05, -0.08, -0.24, 1.052, 0.02, 1); drum(h, 'steel', 'x', [-0.15, 0.85, 0], 0.02, 0.5, 8); drum(h, 'steel', 'x', [-0.15, 0.6, 0], 0.05, 0.05, 10); },
  pump(h) { h.box('concrete', -0.95, 0, -0.42, 0.95, 0.18, 0.42, 1); drum(h, 'gnomeblue', 'x', [-0.75, 0.68, 0], 0.36, 0.85, 20); for (let k = 0; k < 7; k++) drum(h, 'bluesteel', 'x', [-0.7 + k * 0.11, 0.68, 0], 0.385, 0.03, 20); drum(h, 'steel', 'x', [0.08, 0.68, 0], 0.07, 0.3, 10); drum(h, 'gnomeblue', 'z', [0.55, 0.68, -0.22], 0.42, 0.44, 22); drum(h, 'gunmetal', 'z', [0.55, 0.68, 0.2], 0.2, 0.2, 16); drum(h, 'gunmetal', 'y', [0.78, 0.68, 0], 0.13, 0.62, 14); drum(h, 'gunmetal', 'y', [0.78, 1.22, 0], 0.2, 0.05, 14); for (const x of [-0.6, 0.0]) h.box('bluesteel', x - 0.05, 0.18, -0.26, x + 0.05, 0.42, 0.26, 0.5); h.box('steel', -0.55, 1.02, -0.12, -0.25, 1.16, 0.12, 0.4); h.box('gnomered', -0.42, 1.16, -0.03, -0.36, 1.2, 0.03, 0.3); },
  filter(h) { drum(h, 'mint', 'y', [0, 0.22, 0], 0.66, 1.62, 28); ball(h, 'mint', [0, 1.84, 0], [0.66, 0.3, 0.66], 28); for (const y of [0.5, 1.5]) drum(h, 'bluesteel', 'y', [0, y, 0], 0.68, 0.05, 28); for (const [x, z] of [[-0.45, -0.45], [0.4, -0.45], [-0.45, 0.4], [0.4, 0.4]]) h.box('bluesteel', x, 0, z, x + 0.07, 0.4, z + 0.07, 0.5); drum(h, 'gunmetal', 'y', [0, 2.1, 0], 0.09, 0.2, 12); drum(h, 'gunmetal', 'z', [0, 1.0, 0.6], 0.2, 0.09, 18); drum(h, 'white', 'z', [0.3, 1.32, 0.5], 0.085, 0.14, 16); },
  pipes(h) { drum(h, 'mint', 'x', [-1.6, 0.2, -0.1], 0.13, 3.2, 14); drum(h, 'gnomered', 'x', [-1.6, 0.24, 0.15], 0.07, 3.2, 12); for (const x of [-1.5, -0.1, 1.3]) { drum(h, 'gunmetal', 'x', [x, 0.2, -0.1], 0.165, 0.06, 14); h.box('steel', x + 0.09, 0.05, -0.24, x + 0.12, 0.44, 0.24, 0.5); } },
  rack(h) { for (const x of [-1.28, 1.24]) for (const z of [-0.44, 0.4]) h.box('bluesteel', x, 0, z, x + 0.05, 2.3, z + 0.05, 0.5, 'd'); for (const [n, y] of [0.12, 0.95, 1.7].entries()) { h.box('steel', -1.28, y - 0.04, -0.44, 1.28, y, 0.44, 0.8); for (const z of [-0.45, 0.41]) h.box('gnomered', -1.28, y - 0.1, z, 1.28, y - 0.02, z + 0.04, 0.6); let x = -1.2; for (let k = 0; x < 1.0; k++) { const w = 0.35 + hash(k, n) * 0.35, t = 0.3 + hash(k, n, 1) * 0.28; if (x + w > 1.22) break; if (hash(k, n, 2) > 0.14) h.box('cardboard', x, y, -0.36 + hash(k, n, 3) * 0.08, x + w - 0.04, y + t, 0.34 - hash(k, n, 4) * 0.1, 1.2, 'd'); x += w; } } },
  reception(h) { h.box('walnut', -1.36, 0.06, -0.26, 1.36, 1.04, 0.3, 0.8, 'ud'); h.box('rubber', -1.3, 0, -0.22, 1.3, 0.08, 0.25, 1); for (let x = -1.2; x < 1.2; x += 0.4) h.box('pine', x, 0.16, 0.3, x + 0.32, 0.92, 0.315, 0.6, 'n'); h.box('white', -1.4, 1.04, -0.35, 1.4, 1.09, 0.35, 0.8); h.box('brass', -0.5, 1.09, 0.05, -0.38, 1.13, 0.17, 0.3); h.box('bedding', 0.3, 1.09, -0.1, 0.62, 1.1, 0.12, 0.5); },
  pillar(h) { h.box('concrete', -0.25, 0, -0.25, 0.25, 2.7, 0.25, 1.6, 'ud'); h.box('hivis', -0.253, 0.7, -0.253, 0.253, 0.95, 0.253, 0.4, 'ud'); },
  screen(h) { h.box('sofa', -0.88, 0.12, -0.025, 0.88, 1.46, 0.025, 0.4); h.box('steel', -0.9, 0.1, -0.035, 0.9, 0.13, 0.035, 0.6); h.box('steel', -0.9, 1.46, -0.035, 0.9, 1.5, 0.035, 0.6); for (const x of [-0.9, 0.87]) h.box('steel', x, 0, -0.035, x + 0.03, 1.5, 0.035, 0.6); },
  pool(h) { h.box('walnut', -1.3, 0.55, -0.72, 1.3, 0.84, 0.72, 0.8); h.box('sofa', -1.16, 0.84, -0.58, 1.16, 0.846, 0.58, 0.4, 'd'); for (const [a, b, c, d] of [[-1.3, -0.72, 1.3, -0.6], [-1.3, 0.6, 1.3, 0.72], [-1.3, -0.6, -1.18, 0.6], [1.18, -0.6, 1.3, 0.6]]) h.box('walnut', a, 0.84, b, c, 0.885, d, 0.7, 'd'); for (const x of [-1.15, 1]) for (const z of [-0.6, 0.45]) h.box('walnut', x, 0, z, x + 0.15, 0.56, z + 0.15, 0.6, 'ud'); for (let k = 0; k < 9; k++) { const x = -0.8 + hash(k, 4) * 1.7, z = -0.45 + hash(k, 9) * 0.9; h.box(['brickred', 'brickyellow', 'brickblue', 'white', 'glassdark'][k % 5], x, 0.846, z, x + 0.045, 0.89, z + 0.045, 0.3, 'd'); } h.box('pine', -0.6, 0.888, 0.2, 0.7, 0.905, 0.22, 0.6); },
  crate(h) { h.box('pine', -0.52, 0.03, -0.52, 0.52, 1.07, 0.52, 0.6); for (const s of [-1, 1]) for (const [a, b, y0, y1] of [[-0.55, 0.55, 0, 0.12], [-0.55, 0.55, 0.98, 1.1], [-0.55, -0.43, 0.12, 0.98], [0.43, 0.55, 0.12, 0.98]]) { const n0 = s > 0 ? 0.52 : -0.55, n1 = n0 + 0.03; h.box('pineold', a, y0, n0, b, y1, n1, 0.5); h.box('pineold', n0, y0, a, n1, y1, b, 0.5); } },
  locker(h) { h.box('bluesteel', -0.6, 0, -0.25, 0.6, 1.9, 0.235, 0.8, 'd'); for (const k of [-1, 0, 1]) { const x = k * 0.4; h.box('mint', x - 0.19, 0.08, 0.235, x + 0.19, 1.84, 0.25, 0.8, 'n'); for (let y = 1.5; y < 1.72; y += 0.06) h.box('rubber', x - 0.1, y, 0.25, x + 0.1, y + 0.018, 0.252, 1, 'n'); h.box('steel', x + 0.12, 0.95, 0.25, x + 0.15, 1.1, 0.268, 0.3, 'n'); } },
  vending(h) { h.box('redenamel', -0.475, 0.06, -0.4, 0.475, 1.9, 0.37, 0.8); h.box('rubber', -0.45, 0, -0.38, 0.45, 0.07, 0.34, 1); h.box('screen', -0.42, 0.55, 0.37, 0.2, 1.72, 0.385, 1, 'n'); for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) h.box(['brickred', 'brickyellow', 'brickblue', 'gnomeblue', 'white'][(r * 3 + c) % 5], -0.38 + c * 0.115, 0.62 + r * 0.21, 0.385, -0.31 + c * 0.115, 0.74 + r * 0.21, 0.392, 0.3, 'n'); h.box('display', 0.26, 1.35, 0.37, 0.42, 1.43, 0.386, 1, 'n'); h.box('steel', 0.26, 1.0, 0.37, 0.42, 1.28, 0.384, 0.4, 'n'); h.box('rubber', -0.38, 0.2, 0.37, 0.2, 0.42, 0.38, 1, 'n'); h.box('white', -0.44, 1.76, 0.37, 0.44, 1.87, 0.384, 1, 'n'); },
  boiler(h) { h.box('enamel', -0.4, 0.12, -0.4, 0.4, 1.7, 0.4, 0.8); h.box('steel', -0.44, 0, -0.44, 0.44, 0.12, 0.44, 0.6); h.box('steel', -0.42, 1.0, -0.42, 0.42, 1.05, 0.42, 0.6); for (const [x, z] of [[-0.2, -0.2], [0.18, -0.24], [0, 0.1]]) h.box('brass', x - 0.03, 1.7, z - 0.03, x + 0.03, 2.7, z + 0.03, 0.4, 'ud'); h.box('screen', -0.16, 1.2, 0.4, 0.16, 1.45, 0.415, 1, 'n'); h.box('display', -0.1, 1.3, 0.415, 0.02, 1.36, 0.42, 1, 'n'); h.box('redenamel', -0.1, 0.62, 0.4, 0.1, 0.82, 0.44, 0.4, 'n'); },
  worktop(h) { h.box('pine', -1.2, 0.85, -0.4, 1.2, 0.92, 0.4, 0.6); for (const x of [-1.12, 1.06]) for (const z of [-0.34, 0.28]) h.box('bluesteel', x, 0, z, x + 0.06, 0.85, z + 0.06, 0.5, 'ud'); h.box('steel', -1.1, 0.25, -0.32, 1.1, 0.28, 0.32, 0.6); for (let k = 0; k < 9; k++) { const x = -1.05 + k * 0.24 + hash(k, 2) * 0.08, z = -0.25 + hash(k, 6) * 0.35, t = 0.08 + hash(k, 8) * 0.12; h.box(['gnomered', 'bluecer', 'terracotta', 'steel', 'gnomeblue', 'cardboard'][Math.floor(hash(k, 3) * 6)], x, 0.92, z, x + 0.09, 0.92 + t, z + 0.09, 0.4, 'd'); } for (let k = 0; k < 4; k++) h.box('cardboard', -1 + k * 0.52, 0.28, -0.25, -0.62 + k * 0.52, 0.5 + hash(k, 5) * 0.2, 0.2, 1, 'd'); },
  piano(h) { h.box('walnut', -0.75, 0, -0.32, 0.75, 1.25, 0.02, 0.8, 'd'); h.box('walnut', -0.75, 0.6, 0.02, 0.75, 0.72, 0.32, 0.8); for (const x of [-0.73, 0.66]) h.box('walnut', x, 0, 0.24, x + 0.07, 0.6, 0.31, 0.5, 'ud'); h.box('white', -0.66, 0.72, 0.1, 0.66, 0.735, 0.29, 0.6, 'd'); for (let k = 0; k < 36; k++) if (![2, 6].includes(k % 7)) h.box('glassdark', -0.64 + k * 0.036, 0.735, 0.1, -0.622 + k * 0.036, 0.75, 0.21, 1, 'd'); h.box('bedding', -0.2, 0.9, 0.02, 0.2, 1.16, 0.03, 0.4); },
  stack(h) { for (const x of [-1.1, -0.02, 1.06]) h.box('walnut', x, 0, -0.31, x + 0.04, 2.2, 0.31, 0.7, 'd'); h.box('walnut', -1.08, 0, -0.01, 1.08, 2.18, 0.01, 0.7, 'd'); h.box('walnut', -1.1, 2.14, -0.31, 1.1, 2.2, 0.31, 0.7); for (const [n, y] of [0.08, 0.5, 0.92, 1.34, 1.76].entries()) { h.box('walnut', -1.08, y - 0.03, -0.3, 1.08, y, 0.3, 0.7); for (const [m, a, b] of [[0, -1.05, -0.03], [1, 0.03, 1.05]]) { books(h, a, b, y, 0.05, 0.27, n * 4 + m); books(h, a, b, y, -0.27, -0.05, n * 4 + m + 50); } } },
  plinth(h) { h.box('white', -0.57, 0.05, -0.57, 0.57, 0.46, 0.57, 0.8, 'd'); h.box('trim', -0.6, 0, -0.6, 0.6, 0.06, 0.6, 0.8, 'd'); h.box('trim', -0.6, 0.46, -0.6, 0.6, 0.5, 0.6, 0.8); },
  gardenwall(h) { h.box('brick', -1.8, 0, -0.12, 1.8, 2.5, 0.12, 1.1, 'd'); for (const x of [-1.8, 1.46]) h.box('brick', x, 0, -0.17, x + 0.34, 2.5, 0.17, 1.1, 'd'); h.box('concrete', -1.8, 2.5, -0.17, 1.8, 2.6, 0.17, 1.4); },
  container(h) { // corrugated steel, with doors at one end
    h.box('bluesteel', -3.02, 0.12, -1.19, 3.02, 2.52, 1.19, 1.6, 'd'); for (const y of [0, 2.48]) for (const z of [-1.22, 1.1]) h.box('bluesteel', -3.05, y, z, 3.05, y + 0.12, z + 0.12, 0.8); for (const x of [-3.05, 2.93]) for (const z of [-1.22, 1.1]) h.box('bluesteel', x, 0, z, x + 0.12, 2.6, z + 0.12, 0.8);
    for (let x = -2.84; x < 2.8; x += 0.28) for (const z of [-1.215, 1.19]) h.box('mint', x, 0.14, z, x + 0.15, 2.48, z + 0.025, 0.8);
    for (const z of [-0.55, 0.55]) { h.box('mint', 3.02, 0.14, z - 0.53, 3.035, 2.48, z + 0.53, 0.8); for (const k of [-0.25, 0.25]) h.box('steel', 3.035, 0.16, z + k - 0.02, 3.05, 2.46, z + k + 0.02, 0.5); } h.box('steel', 3.035, 1.1, -0.36, 3.05, 1.16, 0.36, 0.5);
  },
  truck(h) { // a removal van: the box behind, the cab in front
    h.box('gnomeblue', -3.4, 0.62, -1.2, 1.55, 3.0, 1.2, 1.6); h.box('trim', -3.4, 1.2, -1.204, 1.55, 1.42, 1.204, 0.8, 'ud'); h.box('rubber', -3.3, 0.3, -1.06, 3.3, 0.62, 1.06, 1); h.box('gunmetal', -3.1, 0.2, -1.15, 1.2, 0.6, 1.15, 0.8); // the side skirts go nearly down to the road
    h.box('vanpaint', 1.65, 0.45, -1.1, 3.36, 1.5, 1.1, 1.6); h.box('vanpaint', 1.65, 1.5, -1.05, 2.9, 2.3, 1.05, 1.6); h.box('glassdark', 2.9, 1.52, -0.96, 2.925, 2.2, 0.96, 1); for (const z of [-1.07, 1.05]) h.box('glassdark', 1.95, 1.55, z, 2.8, 2.15, z + 0.02, 1);
    h.box('gunmetal', 3.3, 0.35, -1.12, 3.4, 0.62, 1.12, 0.6); for (const z of [-0.95, 0.65]) h.box('white', 3.35, 0.78, z, 3.38, 0.98, z + 0.3, 0.4); for (const z of [-1.1, 0.9]) h.box('gnomered', -3.405, 0.7, z, -3.39, 0.95, z + 0.2, 0.4);
    for (const x of [-2.3, 2.35]) for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const a = ((k + 0.5) * Math.PI) / 18, w = 0.44 * Math.cos(a), t = 0.44 * Math.sin(a), z0 = s > 0 ? 0.93 : -1.18; h.box('tyre', x - w, Math.max(0, 0.44 - t), z0, x + w, 0.44 + t, z0 + 0.25, 1); if (!k) for (let j = 0; j < 5; j++) { const c = ((j + 0.5) * Math.PI) / 10; h.box('steel', x - 0.22 * Math.cos(c), 0.44 - 0.22 * Math.sin(c), s > 0 ? 1.17 : -1.19, x + 0.22 * Math.cos(c), 0.44 + 0.22 * Math.sin(c), s > 0 ? 1.19 : -1.17, 0.4); } }
  },
  pallet(h) { for (const z of [-0.5, -0.05, 0.4]) h.box('pineold', -0.6, 0, z, 0.6, 0.1, z + 0.1, 0.5); for (let x = -0.6; x < 0.55; x += 0.2) h.box('pineold', x, 0.1, -0.5, x + 0.15, 0.125, 0.5, 0.5); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) for (let z = 0; z < 2; z++) { const j = hash(x, y, z) * 0.03; h.box('cardboard', -0.56 + x * 0.57 + j, 0.125 + y * 0.56, -0.47 + z * 0.48, -0.02 + x * 0.57 + j, 0.67 + y * 0.56, -0.01 + z * 0.48, 1.1, 'd'); } h.box('hivis', -0.575, 0.6, -0.485, 0.575, 0.64, 0.485, 0.5, 'ud'); },
};
