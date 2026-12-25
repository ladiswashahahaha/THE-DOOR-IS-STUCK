// The solid house: walls that break cell by cell, doors, glass, furniture, ray tests, bodies bumping into things, and
// finding a way through it all. No graphics in here, so the same code runs in the tests and could run an online host.
import { CELL, HIGH, HOUSE, PROPS, WALLS, YARD, boxOf } from './map.js';

export const RADIUS = 0.27, TALL = 1.76, LOW = 1.16, FLAT = 0.56, STEP = 0.3;
const GRID = 0.25;
export const OK = 1, DOOR = 2, VAULT = 3, DUCK = 4; // what it takes to cross a square of the nav grid

export class Wall {
  constructor(id, spec) {
    Object.assign(this, spec, { id });
    this.nu = Math.round((spec.to - spec.from) / CELL); this.nv = Math.round((spec.high ?? HIGH) / CELL);
    this.cells = new Uint8Array(this.nu * this.nv).fill(1); // 0 gone, 1 there, 2 reinforced
    for (const h of spec.holes ?? []) for (let v = Math.round(h.y0 / CELL); v < Math.round(h.y1 / CELL); v++) for (let u = Math.round((h.a - spec.from) / CELL); u < Math.round((h.b - spec.from) / CELL); u++) this.cells[v * this.nu + u] = 0;
    this.whole = this.cells.slice();
    this.version = 0;
    const lo = this.at - this.t / 2, hi = this.at + this.t / 2;
    Object.assign(this, spec.axis === 'x' ? { x0: spec.from, x1: spec.to, z0: lo, z1: hi } : { x0: lo, x1: hi, z0: spec.from, z1: spec.to });
  }
  has(u, v) { return u >= 0 && v >= 0 && u < this.nu && v < this.nv ? this.cells[v * this.nu + u] : 0; }
  /** Is anything left in this column between two heights? */
  column(u, y0, y1) {
    const a = Math.max(0, Math.floor(y0 / CELL + 1e-6)), b = Math.min(this.nv, Math.ceil(y1 / CELL - 1e-6));
    for (let v = a; v < b; v++) if (this.cells[v * this.nu + u]) return true;
    return false;
  }
}

export class World {
  constructor() {
    this.walls = []; this.doors = []; this.panes = []; this.boxes = PROPS.map(boxOf); this.openings = [];
    for (const spec of WALLS) {
      this.walls.push(new Wall(this.walls.length, { ...spec, kind: 'wall' }));
      for (const h of spec.holes) {
        const mid = (h.a + h.b) / 2, o = { ...h, axis: spec.axis, at: spec.at, ext: spec.ext, t: spec.t, x: spec.axis === 'x' ? mid : spec.at, z: spec.axis === 'x' ? spec.at : mid, id: this.openings.length };
        this.openings.push(o);
        if (h.type === 'door' && h.stuck) {
          const d = new Wall(this.walls.length, { axis: spec.axis, at: spec.at, from: h.a, to: h.b, high: h.y1, t: 0.05, soft: true, a: 'door', b: 'door', kind: 'door', holes: [], ext: spec.ext });
          Object.assign(d, { open: false, kicks: spec.ext ? 3 : 2, opening: o }); o.door = d;
          this.walls.push(d); this.doors.push(d);
        }
        if (h.type === 'window') { const p = { opening: o, broken: false, id: this.panes.length }; o.pane = p; this.panes.push(p); }
      }
    }
    // the outside corners, and a fence around it all
    for (const x of [HOUSE.x0, HOUSE.x1]) for (const z of [HOUSE.z0, HOUSE.z1]) this.boxes.push({ x0: x - 0.15, x1: x + 0.15, z0: z - 0.15, z1: z + 0.15, y0: 0, y1: HIGH, corner: true });
    const y = YARD, f = 0.3;
    for (const b of [[y.x0 - f, y.x0, y.z0, y.z1], [y.x1, y.x1 + f, y.z0, y.z1], [y.x0, y.x1, y.z0 - f, y.z0], [y.x0, y.x1, y.z1, y.z1 + f]]) this.boxes.push({ x0: b[0], x1: b[1], z0: b[2], z1: b[3], y0: 0, y1: 2, fence: true });
    this.w = Math.round((y.x1 - y.x0) / GRID); this.d = Math.round((y.z1 - y.z0) / GRID);
    this.nav = new Uint8Array(this.w * this.d); this.tight = new Uint8Array(this.w * this.d); this.via = new Int16Array(this.w * this.d).fill(-1);
    this.dirty = null; this.cost = new Float32Array(this.w * this.d); this.from = new Int32Array(this.w * this.d); this.stamp = new Int32Array(this.w * this.d); this.run = 0;
    this.survey(y.x0, y.z0, y.x1, y.z1);
  }

  // ---------- Rays ----------
  /** First thing hit. d must be unit length. glass: windows count too. */
  ray(ox, oy, oz, dx, dy, dz, max = 80, glass = false) {
    let best = null, far = max;
    for (const w of this.walls) { if (w.open) continue; const h = this.rayWall(w, ox, oy, oz, dx, dy, dz, far); if (h) { best = h; far = h.t; } }
    for (const b of this.boxes) {
      let near = 0, end = far, nx = 0, ny = 0, nz = 0;
      if (Math.abs(dx) < 1e-9) { if (ox < b.x0 || ox > b.x1) continue; }
      else { const i = 1 / dx, a = ((dx > 0 ? b.x0 : b.x1) - ox) * i, c = ((dx > 0 ? b.x1 : b.x0) - ox) * i; if (a > near) { near = a; nx = dx > 0 ? -1 : 1; } if (c < end) end = c; if (near > end) continue; }
      if (Math.abs(dz) < 1e-9) { if (oz < b.z0 || oz > b.z1) continue; }
      else { const i = 1 / dz, a = ((dz > 0 ? b.z0 : b.z1) - oz) * i, c = ((dz > 0 ? b.z1 : b.z0) - oz) * i; if (a > near) { near = a; nx = 0; nz = dz > 0 ? -1 : 1; } if (c < end) end = c; if (near > end) continue; }
      if (Math.abs(dy) < 1e-9) { if (oy < b.y0 || oy > b.y1) continue; }
      else { const i = 1 / dy, a = ((dy > 0 ? b.y0 : b.y1) - oy) * i, c = ((dy > 0 ? b.y1 : b.y0) - oy) * i; if (a > near) { near = a; nx = 0; nz = 0; ny = dy > 0 ? -1 : 1; } if (c < end) end = c; if (near > end) continue; }
      if (near > 0 && near < far) { far = near; best = { t: near, kind: 'box', box: b, nx, ny, nz }; }
    }
    if (dy < 0) { const t = -oy / dy; if (t < far) { far = t; best = { t, kind: 'floor', nx: 0, ny: 1, nz: 0 }; } }
    else if (dy > 0 && oy < HIGH) { const t = (HIGH - oy) / dy, x = ox + dx * t, z = oz + dz * t; if (t < far && x > 0 && x < 24 && z > 0 && z < 16) { far = t; best = { t, kind: 'ceiling', nx: 0, ny: -1, nz: 0 }; } }
    if (glass) for (const p of this.panes) {
      if (p.broken) continue;
      const o = p.opening, x = o.axis === 'x', dn = x ? dz : dx; if (Math.abs(dn) < 1e-6) continue;
      const t = (o.at - (x ? oz : ox)) / dn; if (t <= 0 || t >= far) continue;
      const u = x ? ox + dx * t : oz + dz * t, v = oy + dy * t;
      if (u > o.a && u < o.b && v > o.y0 && v < o.y1) { far = t; best = { t, kind: 'glass', pane: p, nx: x ? 0 : -Math.sign(dn), ny: 0, nz: x ? -Math.sign(dn) : 0 }; }
    }
    return best;
  }
  rayWall(w, ox, oy, oz, dx, dy, dz, max) {
    const alongX = w.axis === 'x', on = alongX ? oz : ox, dn = alongX ? dz : dx, ou = (alongX ? ox : oz) - w.from, du = alongX ? dx : dz, half = w.t / 2, len = w.to - w.from;
    let t0, t1;
    if (Math.abs(dn) < 1e-6) { if (Math.abs(on - w.at) > half) return null; t0 = 0; t1 = max; }
    else { const s = Math.sign(dn); t0 = (w.at - s * half - on) / dn; t1 = (w.at + s * half - on) / dn; if (t1 <= 0) return null; }
    if (t0 > max) return null;
    const start = t0;
    t0 = Math.max(0, t0); t1 = Math.min(max, t1);
    let endFace = false;
    if (Math.abs(du) > 1e-9) { // only the stretch where the wall is
      const a = ((du > 0 ? 0 : len) - ou) / du, b = ((du > 0 ? len : 0) - ou) / du;
      if (a > t0) { t0 = a; endFace = true; } t1 = Math.min(t1, b);
    } else if (ou < 0 || ou > len) return null;
    if (t0 > t1) return null;
    const run = t1 - t0, n = Math.min(400, Math.ceil((run * Math.max(Math.abs(du), Math.abs(dy))) / 0.04) + 1);
    for (let i = 0; i <= n; i++) {
      const t = t0 + (run * i) / n, u = Math.floor((ou + du * t) / CELL), v = Math.floor((oy + dy * t) / CELL), c = w.has(Math.min(w.nu - 1, Math.max(0, u)), v);
      if (!c) continue;
      if (t <= 0 && start < 0) return null; // started inside it
      const face = i === 0 && !endFace, s = -Math.sign(dn) || 1, e = -Math.sign(du) || 1;
      return { t, kind: 'wall', wall: w, u: Math.min(w.nu - 1, Math.max(0, u)), v, cell: c, nx: face ? (alongX ? 0 : s) : alongX ? e : 0, ny: 0, nz: face ? (alongX ? s : 0) : alongX ? 0 : e };
    }
    return null;
  }
  /** Can you see from one point to another? Looks through glass and through holes. */
  clear(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    return l < 0.01 || !this.ray(a.x, a.y, a.z, dx / l, dy / l, dz / l, l - 0.02);
  }

  // ---------- Breaking things ----------
  /** Breaks a hole around a point of a wall (metres along it and up). tall: makes a doorway instead of a circle. Returns how many cells went. */
  smash(w, along, up, r, power = 1, tall = false) {
    if (!w.soft || w.open) return 0;
    const cu = along / CELL, cv = up / CELL, rc = r / CELL, gone = [];
    const top = tall ? 21 : Math.ceil(cv + rc);
    for (let v = tall ? 0 : Math.max(0, Math.floor(cv - rc)); v <= Math.min(w.nv - 1, top); v++) for (let u = Math.max(0, Math.floor(cu - rc)); u <= Math.min(w.nu - 1, Math.ceil(cu + rc)); u++) {
      const i = v * w.nu + u, c = w.cells[i], du = u + 0.5 - cu, dv = v + 0.5 - cv;
      if (!c || c > power) continue;
      const rough = rc > 1.5 ? 0.86 + 0.28 * Math.abs(Math.sin(u * 12.9 + v * 78.2)) : 1;
      const inside = tall ? Math.abs(du) < rc * rough && (v < 19 || Math.abs(du) < rc * (1 - (v - 18) * 0.25)) : Math.hypot(du, dv) < rc * rough || (u === Math.floor(cu) && v === Math.floor(cv));
      if (inside) { w.cells[i] = 0; gone.push(i); }
    }
    if (!gone.length) return 0;
    this.dropLoose(w, gone);
    this.changed(w, gone);
    return gone.length;
  }
  /** Whatever isn't joined to the floor, the ceiling or the ends any more falls out. */
  dropLoose(w, gone) {
    const { nu, nv, cells } = w, seen = new Uint8Array(cells.length), todo = [];
    const visit = (u, v) => { if (u < 0 || v < 0 || u >= nu || v >= nv) return; const i = v * nu + u; if (cells[i] && !seen[i]) { seen[i] = 1; todo.push(i); } };
    for (let u = 0; u < nu; u++) { visit(u, 0); visit(u, nv - 1); }
    for (let v = 0; v < nv; v++) { visit(0, v); visit(nu - 1, v); }
    while (todo.length) { const i = todo.pop(), u = i % nu, v = (i - u) / nu; visit(u + 1, v); visit(u - 1, v); visit(u, v + 1); visit(u, v - 1); }
    for (let i = 0; i < cells.length; i++) if (cells[i] && !seen[i]) { cells[i] = 0; gone.push(i); }
  }
  changed(w, gone) {
    w.version++;
    let lo = Infinity, hi = -Infinity;
    for (const i of gone) { const u = i % w.nu; lo = Math.min(lo, u); hi = Math.max(hi, u); }
    lo = w.from + lo * CELL - 0.6; hi = w.from + hi * CELL + 0.7;
    this.touch(w.axis === 'x' ? [lo, w.at - 0.8, hi, w.at + 0.8] : [w.at - 0.8, lo, w.at + 0.8, hi]);
  }
  touch([x0, z0, x1, z1]) { const d = this.dirty; this.dirty = d ? [Math.min(d[0], x0), Math.min(d[1], z0), Math.max(d[2], x1), Math.max(d[3], z1)] : [x0, z0, x1, z1]; }
  /** Bolts steel over about two metres of wall. Returns the stretch it covered, or null if there is nothing to cover. */
  reinforce(w, along) {
    if (!this.canReinforce(w, along)) return null;
    const { a, b } = this.panelAt(w, along);
    for (let v = 0; v < w.nv; v++) for (let u = a; u < b; u++) if (w.whole[v * w.nu + u]) w.cells[v * w.nu + u] = 2;
    w.version++; (w.plates ??= []).push([a, b]);
    this.changed(w, [a, b - 1]);
    return { a, b };
  }
  panelAt(w, along) { // a stretch of 20 cells that starts on a whole metre
    const n = Math.min(20, w.nu); let a = Math.round((along / CELL - n / 2) / 5) * 5;
    a = Math.max(0, Math.min(w.nu - n, a));
    return { a, b: a + n };
  }
  canReinforce(w, along) {
    if (!w.soft || w.kind !== 'wall') return false;
    const { a, b } = this.panelAt(w, along);
    for (let u = a; u < b; u++) if (!w.whole[10 * w.nu + u] || w.cells[10 * w.nu + u] === 2) return false; // no steel across a doorway, or twice
    return true;
  }
  openDoor(d) { if (d.open) return; d.open = true; d.version++; this.changed(d, [0, d.nu - 1]); }
  // Boards over a doorway or a window, nailed to the frame on one side. They break square by square, like a wall.
  /** The opening somebody at e looks through, close enough to touch: { o, side, t }, or null. */
  openingAt(e, d, reach = 1.7) {
    let best = null;
    for (const o of this.openings) {
      const x = o.axis === 'x', dn = x ? d.z : d.x; if (o.type === 'garage' || o.type === 'slot' || Math.abs(dn) < 0.2) continue;
      const t = (o.at - (x ? e.z : e.x)) / dn, u = (x ? e.x : e.z) + (x ? d.x : d.z) * t, v = e.y + d.y * t - (o.y ?? 0); if (t <= 0 || t > reach || t > (best?.t ?? 9) || u < o.a || u > o.b || v < 0 || v > o.y1) continue;
      best = { o, side: -Math.sign(dn), t };
    }
    return best;
  }
  boarded(o) { return !!o.boards && !o.boards.open; }
  canBoard(o) { return o.type !== 'slot' && o.type !== 'garage' && (o.type === 'window' || o.b - o.a < 1.7) && !(o.door && !o.door.open) && !this.boarded(o); }
  board(o, side) {
    if (!this.canBoard(o)) return null;
    const from = o.a - 0.1, to = o.b + 0.1, window = o.type === 'window', gap = window ? o.y0 - 0.1 : 0;
    const w = new Wall(this.walls.length, { axis: o.axis, at: o.at + side * (o.t / 2 + 0.03), from, to, high: Math.round((o.y1 + 0.1) / CELL) * CELL, t: 0.05, soft: true, a: 'door', b: 'door', kind: 'boards', holes: [{ a: from, b: to, y0: 0, y1: gap }], ext: o.ext, y: o.y });
    Object.assign(w, { open: false, kicks: 3, opening: o, side }); o.boards = w; this.walls.push(w); this.changed(w, [0, w.nu - 1]); return w;
  }
  /** Too little left to hold? */
  loose(w) { let left = 0, all = 0; for (let i = 0; i < w.cells.length; i++) { all += w.whole[i]; left += w.cells[i] ? 1 : 0; } return left < all * 0.45; }
  shatter(p) { if (p.broken) return false; return (p.broken = true); }

  // ---------- Bodies ----------
  /** Moves a circle out of everything it overlaps. y: its feet, h: how tall it is. */
  settle(p, y, h, r = RADIUS) {
    for (let round = 0; round < 3; round++) {
      let hit = false;
      const out = (x0, x1, z0, z1) => {
        const cx = Math.max(x0, Math.min(x1, p.x)), cz = Math.max(z0, Math.min(z1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
        if (d >= r) return;
        hit = true;
        if (d > 1e-6) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; return; }
        const push = [p.x - x0 + r, x1 - p.x + r, p.z - z0 + r, z1 - p.z + r], k = push.indexOf(Math.min(...push));
        if (k === 0) p.x = x0 - r; else if (k === 1) p.x = x1 + r; else if (k === 2) p.z = z0 - r; else p.z = z1 + r;
      };
      for (const b of this.boxes) if (p.x + r > b.x0 && p.x - r < b.x1 && p.z + r > b.z0 && p.z - r < b.z1 && b.y1 > y + STEP && b.y0 < y + h) out(b.x0, b.x1, b.z0, b.z1);
      for (const w of this.walls) {
        if (w.open || p.x + r <= w.x0 || p.x - r >= w.x1 || p.z + r <= w.z0 || p.z - r >= w.z1) continue;
        this.runs(w, p, r, y, h, (a, b) => (w.axis === 'x' ? out(a, b, w.z0, w.z1) : out(w.x0, w.x1, a, b)));
      }
      if (!hit) break;
    }
  }
  /** The solid stretches of a wall next to a circle. */
  runs(w, p, r, y, h, each) {
    const c = (w.axis === 'x' ? p.x : p.z) - w.from, a = Math.max(0, Math.floor((c - r) / CELL) - 1), b = Math.min(w.nu - 1, Math.floor((c + r) / CELL) + 1);
    let start = -1;
    for (let u = a; u <= b + 1; u++) {
      const solid = u <= b && w.column(u, y + STEP, y + h);
      if (solid && start < 0) start = u;
      if (!solid && start >= 0) { each(w.from + start * CELL, w.from + u * CELL); start = -1; }
    }
  }
  /** Would a body fit here? but: walls to ignore. */
  fits(x, z, y, h, r = RADIUS, but = null) {
    for (const b of this.boxes) if (b.y1 > y + STEP && b.y0 < y + h && this.near(b, x, z, r)) return false;
    for (const w of this.walls) {
      if (w.open || (but && but(w)) || !this.near(w, x, z, r)) continue;
      let ok = true;
      this.runs(w, { x, z }, r, y, h, (a, b) => { if (ok && this.near(w.axis === 'x' ? { x0: a, x1: b, z0: w.z0, z1: w.z1 } : { x0: w.x0, x1: w.x1, z0: a, z1: b }, x, z, r)) ok = false; });
      if (!ok) return false;
    }
    return true;
  }
  near(b, x, z, r) { const dx = x - Math.max(b.x0, Math.min(b.x1, x)), dz = z - Math.max(b.z0, Math.min(b.z1, z)); return dx * dx + dz * dz < r * r; }
  /** Climbing over something low: where you'd land, or null. */
  vaultSpot(x, z, dx, dz) {
    if (this.fits(x + dx * 0.5, z + dz * 0.5, 0, TALL)) return null; // nothing in the way
    for (let d = 0.8; d <= 1.7; d += 0.1) {
      const nx = x + dx * d, nz = z + dz * d;
      if (!this.fits(nx, nz, 0, LOW)) continue;
      for (let k = 0.1; k < d; k += 0.1) if (!this.fits(x + dx * k, z + dz * k, 0.85, 1.1, 0.2)) return null;
      return { x: nx, z: nz };
    }
    return null;
  }

  // ---------- Finding the way ----------
  gx(x) { return Math.max(0, Math.min(this.w - 1, Math.floor((x - YARD.x0) / GRID))); }
  gz(z) { return Math.max(0, Math.min(this.d - 1, Math.floor((z - YARD.z0) / GRID))); }
  spot(i) { return { x: YARD.x0 + ((i % this.w) + 0.5) * GRID, z: YARD.z0 + (Math.floor(i / this.w) + 0.5) * GRID }; }
  /** Works out where one can stand, for part of the map. */
  survey(x0, z0, x1, z1) {
    const a = this.gx(x0), b = this.gx(x1), c = this.gz(z0), d = this.gz(z1), notDoor = (w) => w.kind === 'door' || w.kind === 'boards';
    for (let gz = c; gz <= d; gz++) for (let gx = a; gx <= b; gx++) {
      const i = gz * this.w + gx, { x, z } = this.spot(i);
      let kind = this.fits(x, z, 0, TALL) ? OK : this.fits(x, z, 0, LOW) ? DUCK : 0;
      this.via[i] = -1;
      if (!kind) for (const o of this.openings) {
        const u = o.axis === 'x' ? x : z, n = Math.abs((o.axis === 'x' ? z : x) - o.at);
        if (n > o.t / 2 + 0.42 || u < o.a + 0.28 || u > o.b - 0.28) continue;
        if (o.type === 'window') { if (n <= o.t / 2 + 0.3 && this.fits(x, z, 0.85, 1.1, 0.2, notDoor)) { kind = VAULT; this.via[i] = o.id; } }
        else if (((o.door && !o.door.open) || this.boarded(o)) && this.fits(x, z, 0, TALL, RADIUS, notDoor)) { kind = DOOR; this.via[i] = o.id; }
      }
      this.nav[i] = kind;
    }
    for (let gz = Math.max(1, c - 1); gz <= Math.min(this.d - 2, d + 1); gz++) for (let gx = Math.max(1, a - 1); gx <= Math.min(this.w - 2, b + 1); gx++) {
      const i = gz * this.w + gx; let n = 0;
      for (const j of [1, -1, this.w, -this.w, this.w + 1, this.w - 1, -this.w + 1, -this.w - 1]) if (!this.nav[i + j]) n++;
      this.tight[i] = n;
    }
  }
  refresh() { if (this.dirty) { this.survey(...this.dirty); this.dirty = null; } }
  /** The nearest square one can stand on. */
  stand(x, z) {
    const gx = this.gx(x), gz = this.gz(z); let best = -1, far = Infinity;
    for (let r = 0; r <= 8 && best < 0; r++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
      if (Math.max(Math.abs(j), Math.abs(k)) !== r) continue;
      const a = gx + k, b = gz + j; if (a < 0 || b < 0 || a >= this.w || b >= this.d) continue;
      const i = b * this.w + a; if (this.nav[i] !== OK && this.nav[i] !== DUCK) continue;
      const s = this.spot(i), d = Math.hypot(s.x - x, s.z - z); if (d < far) { far = d; best = i; }
    }
    return best;
  }
  /** A way from one place to another: [{ x, z, kind, via }], or null. danger(x, z): extra cost, so a squad spreads out. */
  path(x, z, tx, tz, danger = null) {
    this.refresh();
    const start = this.stand(x, z), goal = this.stand(tx, tz); if (start < 0 || goal < 0) return null;
    const { w, nav, cost, from, stamp, tight } = this, run = ++this.run, gx = goal % w, gz = (goal - gx) / w, heap = [], keys = [];
    const push = (i, k) => { let n = heap.length; heap.push(i); keys.push(k); while (n) { const p = (n - 1) >> 1; if (keys[p] <= k) break; heap[n] = heap[p]; keys[n] = keys[p]; n = p; } heap[n] = i; keys[n] = k; };
    const pop = () => { const top = heap[0], i = heap.pop(), k = keys.pop(), size = heap.length; if (size) { let n = 0; for (;;) { let c = 2 * n + 1; if (c >= size) break; if (c + 1 < size && keys[c + 1] < keys[c]) c++; if (keys[c] >= k) break; heap[n] = heap[c]; keys[n] = keys[c]; n = c; } heap[n] = i; keys[n] = k; } return top; };
    const guess = (i) => { const dx = Math.abs((i % w) - gx), dz = Math.abs(Math.floor(i / w) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const STEPS = [[1, 1], [-1, 1], [w, 1], [-w, 1], [w + 1, 1.414], [w - 1, 1.414], [-w + 1, 1.414], [-w - 1, 1.414]], EXTRA = [0, 0, 1.6, 2.4, 1.2], done = new Uint8Array(nav.length);
    cost[start] = 0; stamp[start] = run; from[start] = -1; push(start, guess(start));
    while (heap.length) {
      const i = pop(); if (done[i]) continue; done[i] = 1;
      if (i === goal) break;
      const cx = i % w;
      for (const [s, len] of STEPS) {
        const j = i + s; if (j < 0 || j >= nav.length || !nav[j] || done[j] || Math.abs((j % w) - cx) > 1) continue;
        if (len > 1) { const side = s > 0 ? w : -w, a = i + side, b = i + s - side; if (nav[a] !== OK || nav[b] !== OK || nav[j] !== OK) continue; } // no cutting corners
        const at = danger ? this.spot(j) : null, c = cost[i] + len * (1 + tight[j] * 0.12) + EXTRA[nav[j]] + (at ? danger(at.x, at.z) : 0);
        if (stamp[j] === run && cost[j] <= c) continue;
        stamp[j] = run; cost[j] = c; from[j] = i; push(j, c + guess(j));
      }
    }
    if (stamp[goal] !== run || !done[goal]) return null;
    const cells = []; for (let i = goal; i >= 0; i = from[i]) cells.push(i);
    cells.reverse();
    return this.tidy(cells);
  }
  /** Straightens a way, and turns windows and doors into single steps. */
  tidy(cells) {
    const { nav, via } = this, out = []; let anchor = cells[0], last = cells[0];
    const add = (i) => { const s = this.spot(i); out.push({ ...s, kind: nav[i] }); };
    for (let k = 1; k < cells.length; k++) {
      const i = cells[k];
      if (nav[i] === VAULT || nav[i] === DOOR) {
        const o = this.openings[via[i]], x = o.axis === 'x', b = this.spot(last), side = Math.sign((x ? b.z : b.x) - o.at) || 1, off = o.t / 2 + 0.45;
        const at = (s, d = off) => (x ? { x: o.x, z: o.at + s * d } : { x: o.at + s * d, z: o.z });
        while (k + 1 < cells.length && via[cells[k + 1]] === via[i]) k++;
        out.push({ ...at(side), kind: OK }, { ...at(-side, off + 0.1), kind: nav[i], via: o });
        k = Math.min(k + 1, cells.length - 1); anchor = last = cells[k];
        continue;
      }
      if (nav[i] !== nav[anchor] || !this.straight(anchor, i)) { add(last); anchor = last; }
      last = i;
    }
    add(last);
    return out;
  }
  straight(a, b) {
    const p = this.spot(a), q = this.spot(b), n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.12);
    for (let k = 1; k <= n; k++) { const i = this.gz(p.z + ((q.z - p.z) * k) / n) * this.w + this.gx(p.x + ((q.x - p.x) * k) / n); if (this.nav[i] !== this.nav[a]) return false; if (this.tight[i] > 3) return false; }
    return true;
  }
}
