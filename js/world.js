// The solid building: walls that break cell by cell, doors, glass, furniture, floors and stairs, ray tests, bodies bumping
// into things, and finding a way through it all. No graphics in here, so the same code runs in the tests and could run an online host.
import { CELL, HIGH, MAP, STEPS, STOREY, boxOf, levelAt, rampAt, roomAt } from './map.js';

export const RADIUS = 0.27, TALL = 1.76, LOW = 1.16, FLAT = 0.56, STEP = 0.3, CLIMB = 0.5, RISE = 0.3; // CLIMB: how much higher the floor may be a step further on; RISE: the same, for planning a route
const GRID = 0.25, BIN = 2; let looks = 0; // looks: numbers every search through the bins, for all worlds together
export const SCREEN = { wide: 1.2, deep: 0.16, high: 1.06 }; // a folding screen, in metres
export const ROUTE = 2500; // squares a search for a way may look at in one step of the match
export const OK = 1, DOOR = 2, VAULT = 3, DUCK = 4, SLOT = 5; // what it takes to cross a square of the nav grid

export class Wall {
  constructor(id, spec) {
    Object.assign(this, spec, { id }); this.y ??= 0;
    this.nu = Math.round((spec.to - spec.from) / CELL); this.nv = Math.round((spec.tall ?? HIGH) / CELL);
    this.cells = new Uint8Array(this.nu * this.nv).fill(1); // 0 gone, 1 there, 2 reinforced
    for (const h of spec.holes ?? []) for (let v = Math.round(h.y0 / CELL); v < Math.round(h.y1 / CELL); v++) for (let u = Math.round((h.a - spec.from) / CELL); u < Math.round((h.b - spec.from) / CELL); u++) this.cells[v * this.nu + u] = 0;
    this.whole = this.cells.slice();
    this.version = 0; this.y0 = this.y; this.y1 = this.y + this.nv * CELL;
    const lo = this.at - this.t / 2, hi = this.at + this.t / 2;
    Object.assign(this, spec.axis === 'x' ? { x0: spec.from, x1: spec.to, z0: lo, z1: hi } : { x0: lo, x1: hi, z0: spec.from, z1: spec.to });
  }
  has(u, v) { return u >= 0 && v >= 0 && u < this.nu && v < this.nv ? this.cells[v * this.nu + u] : 0; }
  /** Is anything left in this column between two heights? Heights are in the world. */
  column(u, y0, y1) {
    const a = Math.max(0, Math.floor((y0 - this.y) / CELL + 1e-6)), b = Math.min(this.nv, Math.ceil((y1 - this.y) / CELL - 1e-6));
    for (let v = a; v < b; v++) if (this.cells[v * this.nu + u]) return true;
    return false;
  }
}

export class World {
  constructor() {
    const map = this.map = MAP, y = map.yard;
    this.walls = []; this.doors = []; this.panes = []; this.openings = []; this.slabs = map.slabs; this.stairs = map.stairs; this.boxes = map.props.map(boxOf);
    for (const spec of map.walls) {
      this.walls.push(new Wall(this.walls.length, { ...spec, kind: 'wall' }));
      for (const h of spec.holes) {
        const mid = (h.a + h.b) / 2, o = { ...h, axis: spec.axis, at: spec.at, ext: spec.ext, t: spec.t, level: spec.level, y: spec.y, out: spec.low === null ? -1 : 1, x: spec.axis === 'x' ? mid : spec.at, z: spec.axis === 'x' ? spec.at : mid, id: this.openings.length };
        this.openings.push(o); // out: which side of it is outdoors, if one is
        if (h.type === 'door' && h.stuck) {
          const d = new Wall(this.walls.length, { axis: spec.axis, at: spec.at, from: h.a, to: h.b, tall: h.y1, y: spec.y, level: spec.level, t: 0.05, soft: true, a: 'door', b: 'door', kind: 'door', holes: [], ext: spec.ext });
          Object.assign(d, { open: false, kicks: spec.ext ? 3 : 2, opening: o }); o.door = d;
          this.walls.push(d); this.doors.push(d);
        }
        if (h.type === 'window') { const p = { opening: o, broken: false, id: this.panes.length, ...(o.axis === 'x' ? { x0: o.a, x1: o.b, z0: o.at, z1: o.at } : { x0: o.at, x1: o.at, z0: o.a, z1: o.b }), y0: o.y + o.y0, y1: o.y + o.y1 }; o.pane = p; this.panes.push(p); }
      }
    }
    // outside corners, steps, railings, and a fence around it all
    this.corners = [];
    for (const a of map.walls) if (a.ext && a.axis === 'x') for (const b of map.walls) if (b.ext && b.axis === 'z' && b.level === a.level && [a.from, a.to].includes(b.at) && [b.from, b.to].includes(a.at) && !this.corners.some((c) => c.level === a.level && c.x === b.at && c.z === a.at)) {
      this.corners.push({ x: b.at, z: a.at, y: a.y, level: a.level, skin: a.low === null ? a.a : a.b }); this.boxes.push({ x0: b.at - 0.15, x1: b.at + 0.15, z0: a.at - 0.15, z1: a.at + 0.15, y0: a.y, y1: a.y + HIGH, corner: true });
    }
    for (const s of map.stairs) for (let k = 0; k < STEPS; k++) { const along = s.up === 'e' || s.up === 'w', len = (along ? s.x1 - s.x0 : s.z1 - s.z0) / STEPS, n = s.up === 'e' || s.up === 's' ? k : STEPS - 1 - k; this.boxes.push({ ...(along ? { x0: s.x0 + n * len, x1: s.x0 + (n + 1) * len, z0: s.z0, z1: s.z1 } : { x0: s.x0, x1: s.x1, z0: s.z0 + n * len, z1: s.z0 + (n + 1) * len }), y0: s.thin ? s.y + ((k + 1) * STOREY) / STEPS - 0.4 : s.y, y1: s.y + ((k + 1) * STOREY) / STEPS, stair: s }); }
    this.boxes.push(...map.rails);
    const f = 0.3; for (const b of [[y.x0 - f, y.x0, y.z0, y.z1], [y.x1, y.x1 + f, y.z0, y.z1], [y.x0, y.x1, y.z0 - f, y.z0], [y.x0, y.x1, y.z1, y.z1 + f]]) this.boxes.push({ x0: b[0], x1: b[1], z0: b[2], z1: b[3], y0: 0, y1: 2, fence: true });
    this.sort();
    this.w = Math.round((y.x1 - y.x0) / GRID); this.d = Math.round((y.z1 - y.z0) / GRID); this.levels = map.levels.length; this.floor = this.w * this.d; const n = this.floor * this.levels;
    this.nav = new Uint8Array(n); this.high = new Float32Array(n).fill(NaN); this.tight = new Uint8Array(n); this.via = new Int16Array(n).fill(-1); // high: how high the floor is there
    this.steps = new Uint8Array(n); this.dirty = null; this.looked = 0; const sheet = () => ({ cost: new Float32Array(n), from: new Int32Array(n), stamp: new Int32Array(n), shut: new Int32Array(n), run: 0 }); this.sheets = [sheet(), sheet()]; // two, so a search that takes a few steps isn't disturbed by others. looked: squares looked at so far
    for (let l = 0; l < this.levels; l++) for (let i = 0; i < this.floor; i++) { const s = this.spot(i); this.high[l * this.floor + i] = this.surface(l, s.x, s.z); }
    this.survey(y.x0, y.z0, y.x1, y.z1);
  }
  /** Puts everything solid in bins of two by two metres, so a ray or a body only has to look at what is near. */
  sort() {
    const y = this.map.yard; this.bx = y.x0 - 1; this.bz = y.z0 - 1; this.bw = Math.ceil((y.x1 - y.x0 + 2) / BIN); this.bd = Math.ceil((y.z1 - y.z0 + 2) / BIN); this.bins = Array.from({ length: this.bw * this.bd }, () => []);
    const put = (o, what) => this.put(o, what);
    for (const w of this.walls) put(w, 1); for (const b of this.boxes) put(b, 2); for (const p of this.panes) put(p, 3); for (const s of this.slabs) put(s, 4);
  }
  put(o, what) { o.what = what; o.seen = 0; for (let j = this.binZ(o.z0); j <= this.binZ(o.z1); j++) for (let i = this.binX(o.x0); i <= this.binX(o.x1); i++) this.bins[j * this.bw + i].push(o); }
  binX(x) { return Math.max(0, Math.min(this.bw - 1, Math.floor((x - this.bx) / BIN))); }
  binZ(z) { return Math.max(0, Math.min(this.bd - 1, Math.floor((z - this.bz) / BIN))); }
  /** Calls each(thing) once for everything in the bins under a rectangle. Stops when each returns true. */
  around(x0, z0, x1, z1, each) {
    const n = ++looks, a = this.binX(x0), b = this.binX(x1), d = this.binZ(z1);
    for (let j = this.binZ(z0); j <= d; j++) for (let i = a; i <= b; i++) for (const o of this.bins[j * this.bw + i]) { if (o.seen === n) continue; o.seen = n; if (each(o)) return true; }
    return false;
  }

  // ---------- Floors ----------
  /** The height of the floor of one storey at a spot, or NaN where there is none: a hole, or the air next to a balcony. */
  surface(level, x, z) {
    for (const s of this.stairs) if (s.level === level && x >= s.x0 && x < s.x1 && z >= s.z0 && z < s.z1) return rampAt(s, x, z);
    const y = this.map.levels[level].y; for (const h of this.map.holes[level]) if (x >= h.x0 && x < h.x1 && z >= h.z0 && z < h.z1) return NaN;
    if (y === 0) return 0; // the street, or a room
    for (const r of this.map.rooms) if (r.level === level && x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return y;
    for (const d of this.map.decks) if (d.level === level && x >= d.x0 && x < d.x1 && z >= d.z0 && z < d.z1) return y;
    return NaN;
  }
  /** The highest floor or stair that is no more than a step above y. */
  floorAt(x, z, y = 0) { let best = this.map.base; for (let l = 0; l < this.levels; l++) { const h = this.surface(l, x, z); if (h <= y + CLIMB && h > best) best = h; } return best; }

  // ---------- Rays ----------
  /** First thing hit. d must be unit length. glass: windows count too. */
  ray(ox, oy, oz, dx, dy, dz, max = 80, glass = false) {
    let best = null, far = max; const n = ++looks, { bw, bd, bins } = this;
    if (dy && !(oy < 0 && dy > 0)) { const t = -oy / dy; if (t > 0 && t < far && dy < 0) { const x = ox + dx * t, z = oz + dz * t; if (!this.map.holes[this.map.below].some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1)) { far = t; best = { t, kind: 'floor', nx: 0, ny: 1, nz: 0 }; } } }
    // from bin to bin along the ray, until something nearer than the next bin was hit
    let i = this.binX(ox), j = this.binZ(oz), at = 0; const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ddx = dx ? Math.abs(BIN / dx) : Infinity, ddz = dz ? Math.abs(BIN / dz) : Infinity;
    let tx = dx ? (this.bx + (i + (dx > 0 ? 1 : 0)) * BIN - ox) / dx : Infinity, tz = dz ? (this.bz + (j + (dz > 0 ? 1 : 0)) * BIN - oz) / dz : Infinity;
    for (;;) {
      const top = Math.max(oy, oy + dy * far), low = Math.min(oy, oy + dy * far);
      for (const o of bins[j * bw + i]) {
        if (o.seen === n) continue; o.seen = n; if (o.y0 > top || o.y1 < low || o.rail) continue;
        if (o.what === 1) { if (o.open) continue; const h = this.rayWall(o, ox, oy, oz, dx, dy, dz, far); if (h) { best = h; far = h.t; } }
        else if (o.what === 3) { if (glass && !o.broken) { const h = this.rayPane(o, ox, oy, oz, dx, dy, dz, far); if (h) { best = h; far = h.t; } } }
        else { const h = this.rayBox(o, ox, oy, oz, dx, dy, dz, far); if (h) { best = h; far = h.t; } }
      }
      at = Math.min(tx, tz); if (at >= far) break;
      if (tx < tz) { i += si; tx += ddx; if (i < 0 || i >= bw) break; } else { j += sj; tz += ddz; if (j < 0 || j >= bd) break; }
    }
    return best;
  }
  rayBox(b, ox, oy, oz, dx, dy, dz, far) {
    let near = 0, end = far, nx = 0, ny = 0, nz = 0;
    if (Math.abs(dx) < 1e-9) { if (ox < b.x0 || ox > b.x1) return null; }
    else { const i = 1 / dx, a = ((dx > 0 ? b.x0 : b.x1) - ox) * i, c = ((dx > 0 ? b.x1 : b.x0) - ox) * i; if (a > near) { near = a; nx = dx > 0 ? -1 : 1; } if (c < end) end = c; if (near > end) return null; }
    if (Math.abs(dz) < 1e-9) { if (oz < b.z0 || oz > b.z1) return null; }
    else { const i = 1 / dz, a = ((dz > 0 ? b.z0 : b.z1) - oz) * i, c = ((dz > 0 ? b.z1 : b.z0) - oz) * i; if (a > near) { near = a; nx = 0; nz = dz > 0 ? -1 : 1; } if (c < end) end = c; if (near > end) return null; }
    if (Math.abs(dy) < 1e-9) { if (oy < b.y0 || oy > b.y1) return null; }
    else { const i = 1 / dy, a = ((dy > 0 ? b.y0 : b.y1) - oy) * i, c = ((dy > 0 ? b.y1 : b.y0) - oy) * i; if (a > near) { near = a; nx = 0; nz = 0; ny = dy > 0 ? -1 : 1; } if (c < end) end = c; if (near > end) return null; }
    if (near <= 0 || near >= far) return null;
    return { t: near, kind: b.slab && ny ? (ny > 0 ? 'floor' : 'ceiling') : 'box', box: b, nx, ny, nz };
  }
  rayPane(p, ox, oy, oz, dx, dy, dz, far) {
    const o = p.opening, x = o.axis === 'x', dn = x ? dz : dx; if (Math.abs(dn) < 1e-6) return null;
    const t = (o.at - (x ? oz : ox)) / dn; if (t <= 0 || t >= far) return null;
    const u = x ? ox + dx * t : oz + dz * t, v = oy + dy * t;
    return u > o.a && u < o.b && v > p.y0 && v < p.y1 ? { t, kind: 'glass', pane: p, nx: x ? 0 : -Math.sign(dn), ny: 0, nz: x ? -Math.sign(dn) : 0 } : null;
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
    oy -= w.y;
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
  // Online (relay.js, mirror.js): the host keeps a log of everything that breaks, and the others break the same things in the
  // same order. Their own copy is locked, so nothing breaks there before the host says so. All of it has to go through here.
  again([what, id, ...more]) { const on = what === 'board' ? this.openings[id] : what === 'shatter' ? this.panes[id] : what === 'screen' || what === 'fold' ? id : this.walls[id]; if (on === undefined) return; this.locked = false; try { this[what](on, ...more); } finally { this.locked = true; } }
  /** Breaks a hole around a point of a wall (metres along it and up from its foot). tall: makes a doorway instead of a circle. Returns how many cells went. */
  smash(w, along, up, r, power = 1, tall = false) {
    if (!w.soft || w.open || this.locked) return 0;
    const cu = along / CELL, cv = up / CELL, rc = r / CELL, gone = [];
    const top = tall ? 21 : Math.ceil(cv + rc);
    for (let v = tall ? 0 : Math.max(0, Math.floor(cv - rc)); v <= Math.min(w.nv - 1, top); v++) for (let u = Math.max(0, Math.floor(cu - rc)); u <= Math.min(w.nu - 1, Math.ceil(cu + rc)); u++) {
      const i = v * w.nu + u, c = w.cells[i], du = u + 0.5 - cu, dv = v + 0.5 - cv;
      if (!c || c > power) continue;
      const rough = rc > 1.5 ? 0.86 + 0.28 * Math.abs(Math.sin(u * 12.9 + v * 78.2)) : 1;
      const inside = tall ? Math.abs(du) < rc * rough && (v < 19 || Math.abs(du) < rc * (1 - (v - 18) * 0.25)) : Math.hypot(du, dv) < rc * rough || (u === Math.floor(cu) && v === Math.floor(cv));
      if (inside) { w.cells[i] = 0; gone.push(i); }
    }
    if (!gone.length) return 0; this.log?.push(['smash', w.id, along, up, r, power, tall]);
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
  /** This part has to be looked at again. Places that overlap are taken together, places far apart are not. */
  touch(a) { let list = this.dirty ?? []; for (let k = 0; k < list.length; k++) { const b = list[k]; if (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3]) continue; a = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; list = list.filter((o) => o !== b); k = -1; } this.dirty = [...list, a]; }
  /** Bolts steel over about two metres of wall. Returns the stretch it covered, or null if there is nothing to cover. */
  reinforce(w, along) {
    if (this.locked || !this.canReinforce(w, along)) return null; this.log?.push(['reinforce', w.id, along]);
    const { a, b } = this.panelAt(w, along);
    for (let v = 0; v < w.nv; v++) for (let u = a; u < b; u++) if (w.whole[v * w.nu + u]) w.cells[v * w.nu + u] = 2;
    w.version++; (w.plates ??= []).push([a, b]);
    this.changed(w, [a, b - 1]);
    return { a, b };
  }
  panelAt(w, along) { // a stretch of 20 cells that starts on a whole metre
    const n = Math.min(20, w.nu), u = along / CELL, mid = Math.round((u - n / 2) / 5) * 5, room = (a) => { for (let k = a; k < a + n; k++) if (!w.whole[10 * w.nu + k] || w.cells[10 * w.nu + k] === 2) return false; return true; };
    for (const by of [0, 5, -5, 10, -10]) { const a = Math.max(0, Math.min(w.nu - n, mid + by)); if (u >= a && u <= a + n && room(a)) return { a, b: a + n }; } // next to a doorway it slides along until it fits
    const a = Math.max(0, Math.min(w.nu - n, mid)); return { a, b: a + n };
  }
  canReinforce(w, along) {
    if (!w.soft || w.kind !== 'wall') return false;
    const { a, b } = this.panelAt(w, along);
    for (let u = a; u < b; u++) if (!w.whole[10 * w.nu + u] || w.cells[10 * w.nu + u] === 2) return false; // no steel across a doorway, or twice
    return true;
  }
  openDoor(d) { if (d.open || this.locked) return; this.log?.push(['openDoor', d.id]); d.open = true; d.version++; this.changed(d, [0, d.nu - 1]); }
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
    if (this.locked || !this.canBoard(o)) return null; this.log?.push(['board', o.id, side]);
    const from = o.a - 0.1, to = o.b + 0.1, window = o.type === 'window', gap = window ? o.y0 - 0.1 : 0;
    const w = new Wall(this.walls.length, { axis: o.axis, at: o.at + side * (o.t / 2 + 0.03), from, to, tall: Math.round((o.y1 + 0.1) / CELL) * CELL, t: 0.05, soft: true, a: 'door', b: 'door', kind: 'boards', holes: [{ a: from, b: to, y0: 0, y1: gap }], ext: o.ext, y: o.y, level: o.level });
    Object.assign(w, { open: false, kicks: 3, opening: o, side }); o.boards = w; this.walls.push(w); this.put(w, 1); this.changed(w, [0, w.nu - 1]); return w;
  }
  /** Too little left to hold? */
  loose(w) { let left = 0, all = 0; for (let i = 0; i < w.cells.length; i++) { all += w.whole[i]; left += w.cells[i] ? 1 : 0; } return left < all * 0.45; }
  shatter(p) { if (p.broken || this.locked) return false; this.log?.push(['shatter', p.id]); return (p.broken = true); }

  // Folding screens: a steel plate on feet, waist high, along x or z. Bullets stop there, and people have to go round or over.
  screenAt(x, z, y, axis) { const [a, b] = axis === 'x' ? [SCREEN.wide / 2, SCREEN.deep / 2] : [SCREEN.deep / 2, SCREEN.wide / 2]; return { x0: x - a, x1: x + a, z0: z - b, z1: z + b, y0: y, y1: y + SCREEN.high, screen: true, axis }; }
  /** Puts one up. Returns its number. */
  screen(x, z, y, axis) { if (this.locked) return -1; this.log?.push(['screen', x, z, y, axis]); const b = this.screenAt(x, z, y, axis); (this.screens ??= []).push(b); this.boxes.push(b); this.put(b, 2); this.touch([b.x0 - 0.6, b.z0 - 0.6, b.x1 + 0.6, b.z1 + 0.6]); return this.screens.length - 1; }
  /** Knocked flat: out of everybody's way. */
  fold(n) { const b = this.screens?.[n]; if (!b || b.open || this.locked) return; this.log?.push(['fold', n]); this.touch([b.x0 - 0.6, b.z0 - 0.6, b.x1 + 0.6, b.z1 + 0.6]); b.open = true; b.y0 = b.y1 = -99; }
  /** Would something solid here cut one place off from another? Looks at the floor a few metres round it, so nobody can wall a room up. */
  blocks(b, y) {
    const { nav, high, w } = this, R = 13, n = 2 * R + 1, cx = this.gx((b.x0 + b.x1) / 2), cz = this.gz((b.z0 + b.z1) / 2), level = this.map.levels.findIndex((l) => Math.abs(l.y - y) < 0.6); if (level < 0) return true;
    if (this.stairs.some((s) => (s.level === level || s.level === level - 1) && b.x1 > s.x0 - 0.9 && b.x0 < s.x1 + 0.9 && b.z1 > s.z0 - 0.9 && b.z0 < s.z1 + 0.9)) return true; // not at the top or the foot of the stairs
    const free = new Uint8Array(n * n), left = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = cx + i - R, z = cz + j - R; if (x < 0 || z < 0 || x >= w || z >= this.d) continue; const c = level * this.floor + z * w + x, s = this.spot(c); if (!nav[c] || nav[c] === SLOT || Math.abs(high[c] - y) > 1.2) continue; free[j * n + i] = 1; left[j * n + i] = this.near(b, s.x, s.z, RADIUS) ? 0 : 1; }
    const label = (on) => { const of = new Int16Array(n * n).fill(-1); let count = 0; for (let k = 0; k < on.length; k++) { if (!on[k] || of[k] >= 0) continue; const todo = [k]; of[k] = count; while (todo.length) { const q = todo.pop(), i = q % n; for (const [o, ok] of [[q + 1, i < n - 1], [q - 1, i > 0], [q + n, q + n < n * n], [q - n, q >= n]]) if (ok && on[o] && of[o] < 0) { of[o] = count; todo.push(o); } } count++; } return of; };
    const was = label(free), now = label(left), into = new Map(); for (let k = 0; k < left.length; k++) if (left[k]) { const a = was[k]; if (into.has(a) && into.get(a) !== now[k]) return true; into.set(a, now[k]); }
    return false;
  }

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
      const near = []; this.around(p.x - r, p.z - r, p.x + r, p.z + r, (b) => { if (b.what < 3 && !b.open && b.y0 < y + h && b.y1 > y + (b.stair ? CLIMB : STEP)) near.push(b); });
      near.sort((a, b) => b.what - a.what); // furniture first, walls have the last word
      for (const b of near) {
        if (p.x + r <= b.x0 || p.x - r >= b.x1 || p.z + r <= b.z0 || p.z - r >= b.z1) continue;
        if (b.what === 2) out(b.x0, b.x1, b.z0, b.z1); else this.runs(b, p, r, y, h, (c, d) => (b.axis === 'x' ? out(c, d, b.z0, b.z1) : out(b.x0, b.x1, c, d)));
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
    return !this.around(x - r, z - r, x + r, z + r, (w) => {
      if (w.what > 2 || w.open || w.y0 >= y + h || w.y1 <= y + (w.stair ? CLIMB : STEP) || !this.near(w, x, z, r)) return false;
      if (w.what === 2) return true; if (but && but(w)) return false;
      let hit = false;
      this.runs(w, { x, z }, r, y, h, (a, b) => { if (!hit && this.near(w.axis === 'x' ? { x0: a, x1: b, z0: w.z0, z1: w.z1 } : { x0: w.x0, x1: w.x1, z0: a, z1: b }, x, z, r)) hit = true; });
      return hit;
    });
  }
  near(b, x, z, r) { const dx = x - Math.max(b.x0, Math.min(b.x1, x)), dz = z - Math.max(b.z0, Math.min(b.z1, z)); return dx * dx + dz * dz < r * r; }
  /** Climbing over something low: where you'd land, or null. The floor there may be lower: then you drop. */
  vaultSpot(x, z, dx, dz, y = 0) {
    if (this.fits(x + dx * 0.5, z + dz * 0.5, this.floorAt(x + dx * 0.5, z + dz * 0.5, y), TALL)) return null; // nothing in the way
    for (let d = 0.8; d <= 1.7; d += 0.1) {
      const nx = x + dx * d, nz = z + dz * d, ny = Math.max(y - 0.3, this.floorAt(nx, nz, y));
      if (!this.fits(nx, nz, ny, LOW)) continue;
      for (let k = 0.1; k < d; k += 0.1) if (!this.fits(x + dx * k, z + dz * k, y + 0.85, 1.1, 0.2)) return null;
      return { x: nx, z: nz, y: ny };
    }
    return null;
  }

  // ---------- Ropes down the outside ----------
  /** Hanging on an outside wall, at u metres along it: where that is, how low and high the feet can go (lo, hi), where the rope is tied (top), and the terrace at the top if there is one (over). Null where there is no wall to hang on. */
  rope(axis, at, side, u, y) {
    const face = at + side * 0.15, off = face + side * 0.42, x = axis === 'x' ? u : off, z = axis === 'x' ? off : u, lo = this.floorAt(x, z, y), { levels } = this.map;
    const wall = (l) => [-0.3, 0.3].every((d) => this.walls.some((w) => w.kind === 'wall' && w.ext && w.level === l && w.axis === axis && w.at === at && u + d >= w.from && u + d <= w.to));
    let l = levels.findIndex((q) => Math.abs(q.y - lo) < 0.5); if (l < 0 || lo < -0.1 || roomAt(x, z, lo) || !wall(l)) return null;
    while (l + 1 < levels.length && wall(l + 1)) l++;
    const top = levels[l].y + STOREY, back = at - side * 0.7, over = l + 1 < levels.length && !Number.isNaN(this.surface(l + 1, axis === 'x' ? u : back, axis === 'x' ? back : u)); let hi = over ? top - 1.1 : top - 1.9;
    for (let k = 0; k < levels.length; k++) if (levels[k].y > lo + 0.5 && [-0.3, 0.3].some((d) => !Number.isNaN(this.surface(k, axis === 'x' ? u + d : off, axis === 'x' ? off : u + d)))) hi = Math.min(hi, levels[k].y - 2.1); // a balcony in the way
    return hi - lo < 1.2 ? null : { axis, at, side, face, u, x, z, lo, hi, top, over };
  }
  /** The outside wall right in front of somebody, to hook a rope onto. */
  ropeNear(x, z, dx, dz, y) {
    if (roomAt(x, z, y)) return null; const axis = Math.abs(dz) > Math.abs(dx) ? 'x' : 'z', to = axis === 'x' ? dz : dx, p = axis === 'x' ? z : x, u = axis === 'x' ? x : z;
    if (Math.abs(to) < 0.8) return null; const side = -Math.sign(to), w = this.walls.find((q) => q.kind === 'wall' && q.ext && q.axis === axis && Math.abs(q.y - y) < 0.6 && u >= q.from && u <= q.to && (p - q.at) * side > 0 && (p - q.at) * side < 1.15); if (!w) return null;
    const r = this.rope(axis, w.at, side, u, y); return r && this.fits(r.x, r.z, y, TALL, 0.26) ? r : null;
  }
  /** Where you land inside when you climb in through a window from a rope. */
  within(o, u = (o.a + o.b) / 2) { for (let d = 0.45; d < 1.2; d += 0.1) { const n = o.at - o.out * (o.t / 2 + d), x = o.axis === 'x' ? u : n, z = o.axis === 'x' ? n : u, y = this.floorAt(x, z, o.y); if (Math.abs(y - o.y) < 0.4 && this.fits(x, z, y, LOW)) return { x, z, y }; } return null; }

  // ---------- Finding the way ----------
  gx(x) { return Math.max(0, Math.min(this.w - 1, Math.floor((x - this.map.yard.x0) / GRID))); }
  gz(z) { return Math.max(0, Math.min(this.d - 1, Math.floor((z - this.map.yard.z0) / GRID))); }
  spot(i) { const k = i % this.floor; return { x: this.map.yard.x0 + ((k % this.w) + 0.5) * GRID, z: this.map.yard.z0 + (Math.floor(k / this.w) + 0.5) * GRID, y: this.high[i] }; }
  /** Works out where one can stand, on every floor, for part of the map. */
  survey(x0, z0, x1, z1) {
    const a = this.gx(x0), b = this.gx(x1), c = this.gz(z0), d = this.gz(z1), notDoor = (w) => w.kind === 'door' || w.kind === 'boards', { w, nav, high, floor } = this;
    const ways = this.openings.filter((o) => (o.axis === 'x' ? o.b > x0 - 1 && o.a < x1 + 1 && o.at > z0 - 1 && o.at < z1 + 1 : o.b > z0 - 1 && o.a < z1 + 1 && o.at > x0 - 1 && o.at < x1 + 1));
    for (let l = 0; l < this.levels; l++) for (let gz = c; gz <= d; gz++) for (let gx = a; gx <= b; gx++) {
      const i = l * floor + gz * w + gx, y = high[i]; this.via[i] = -1; if (y !== y) { nav[i] = 0; continue; }
      const x = this.map.yard.x0 + (gx + 0.5) * GRID, z = this.map.yard.z0 + (gz + 0.5) * GRID;
      let kind = this.fits(x, z, y, TALL) ? OK : this.fits(x, z, y, LOW) ? DUCK : 0;
      if (!kind) for (const o of ways) {
        if (o.level !== l) continue; if (o.type === 'slot') { if (!kind && Math.abs((o.axis === 'x' ? x : z) - (o.a + o.b) / 2) <= 0.2 && Math.abs((o.axis === 'x' ? z : x) - o.at) <= o.t / 2 + 0.42) { kind = SLOT; this.via[i] = o.id; } continue; }
        const u = o.axis === 'x' ? x : z, n = Math.abs((o.axis === 'x' ? z : x) - o.at);
        if (n > o.t / 2 + 0.42 || u < o.a + 0.28 || u > o.b - 0.28) continue;
        if (o.type === 'window') { if (n <= o.t / 2 + 0.3 && this.fits(x, z, y + 0.85, 1.1, 0.2, notDoor)) { kind = VAULT; this.via[i] = o.id; } }
        else if (((o.door && !o.door.open) || this.boarded(o)) && this.fits(x, z, y, TALL, RADIUS, notDoor)) { kind = DOOR; this.via[i] = o.id; }
      }
      nav[i] = kind;
    }
    for (let l = 0; l < this.levels; l++) for (let gz = Math.max(1, c - 1); gz <= Math.min(this.d - 2, d + 1); gz++) for (let gx = Math.max(1, a - 1); gx <= Math.min(w - 2, b + 1); gx++) {
      const i = l * floor + gz * w + gx; let n = 0;
      for (const j of [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]) if (!nav[i + j] || nav[i + j] === SLOT) n++;
      this.tight[i] = n;
    }
  }
  refresh() { if (this.dirty) { for (const d of this.dirty) this.survey(...d); this.dirty = null; } }
  /** The nearest square one can stand on, on the floor that is at about height y. */
  stand(x, z, y = 0) {
    const gx = this.gx(x), gz = this.gz(z), { nav, high, floor } = this; let best = -1, far = Infinity;
    for (let r = 0; r <= 8 && best < 0; r++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
      if (Math.max(Math.abs(j), Math.abs(k)) !== r) continue;
      const a = gx + k, b = gz + j; if (a < 0 || b < 0 || a >= this.w || b >= this.d) continue;
      for (let l = 0; l < this.levels; l++) {
        const i = l * floor + b * this.w + a; if ((nav[i] !== OK && nav[i] !== DUCK) || Math.abs(high[i] - y) > 1) continue;
        const s = this.spot(i), d = Math.hypot(s.x - x, s.z - z) + Math.abs(high[i] - y); if (d < far) { far = d; best = i; }
      }
    }
    return best;
  }
  /** At least how far it still is to the goal, for every floor, by way of the stairs. */
  hints(goal) {
    const g = this.spot(goal), gl = Math.floor(goal / this.floor), far = (a, b) => { const dx = Math.abs(a.x - b.x) / GRID, dz = Math.abs(a.z - b.z) / GRID; return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    // the head of each flight is a place on two floors at once
    const nodes = this.stairs.flatMap((s) => { const p = { x: s.up === 'e' ? s.x1 : s.up === 'w' ? s.x0 : (s.x0 + s.x1) / 2, z: s.up === 's' ? s.z1 : s.up === 'n' ? s.z0 : (s.z0 + s.z1) / 2 }, slack = 5; const lo = { ...p, level: s.level, left: Infinity, slack }, hi = { ...p, level: s.level + 1, left: Infinity, slack }; lo.twin = hi; hi.twin = lo; return [lo, hi]; });
    for (const n of nodes) if (n.level === gl) n.left = Math.max(0, far(n, g) - n.slack);
    for (let k = 0; k < 6; k++) for (const n of nodes) { n.left = Math.min(n.left, n.twin.left); for (const o of nodes) if (o !== n && o.level === n.level) n.left = Math.min(n.left, o.left + Math.max(0, far(n, o) - n.slack)); }
    const list = Array.from({ length: this.levels }, (_, l) => nodes.filter((n) => n.level === l && n.left < Infinity && l !== gl).map((n) => ({ gx: this.gx(n.x), gz: this.gz(n.z), left: n.left - n.slack })));
    list[gl].push({ gx: this.gx(g.x), gz: this.gz(g.z), left: 0 }); return list;
  }
  /** Can this square be crossed? Something small goes through slots, but can't kick doors or climb. */
  opens(i, small) { const k = this.nav[i]; return small ? k === OK || k === DUCK || k === SLOT : k && k !== SLOT; }
  /** A way from one place to another: [{ x, z, y, kind, via }], or null. danger(x, z, y, square): extra cost, so a squad spreads out. y and ty: the heights it starts and ends at. small: for a drone. most: give up when it would cost more than this. */
  path(x, z, tx, tz, danger = null, y = 0, ty = 0, small = false, most = Infinity) { const s = this.search(x, z, tx, tz, danger, y, ty, small, most, this.sheets[0]); s.go(Infinity); return s.way; }
  /** The same, a bit at a time: go(squares) returns true once it is done, and then the way is in .way. Only one of these at a time. */
  search(x, z, tx, tz, danger = null, y = 0, ty = 0, small = false, most = Infinity, sheet = this.sheets[1]) {
    this.refresh(); const found = { way: null, done: false, go: () => true };
    const start = this.stand(x, z, y), goal = this.stand(tx, tz, ty); if (start < 0 || goal < 0) { found.done = true; return found; }
    const { w, floor, nav, high, tight } = this, { cost, from, stamp, shut } = sheet, run = ++sheet.run, heap = [], keys = [], hints = this.hints(goal);
    const push = (i, k) => { let n = heap.length; heap.push(i); keys.push(k); while (n) { const p = (n - 1) >> 1; if (keys[p] <= k) break; heap[n] = heap[p]; keys[n] = keys[p]; n = p; } heap[n] = i; keys[n] = k; };
    const pop = () => { const top = heap[0], i = heap.pop(), k = keys.pop(), size = heap.length; if (size) { let n = 0; for (;;) { let c = 2 * n + 1; if (c >= size) break; if (c + 1 < size && keys[c + 1] < keys[c]) c++; if (keys[c] >= k) break; heap[n] = heap[c]; keys[n] = keys[c]; n = c; } heap[n] = i; keys[n] = k; } return top; };
    const guess = (i) => { const l = Math.floor(i / floor), k = i - l * floor, a = k % w, b = (k - a) / w; let best = Infinity; for (const n of hints[l]) { const dx = Math.abs(a - n.gx), dz = Math.abs(b - n.gz), g = n.left + Math.max(dx, dz) + 0.414 * Math.min(dx, dz); if (g < best) best = g; } return best === Infinity ? 0 : Math.max(0, best); };
    const STEPS8 = [[1, 1], [-1, 1], [w, 1], [-w, 1], [w + 1, 1.414], [w - 1, 1.414], [-w + 1, 1.414], [-w - 1, 1.414]], EXTRA = [0, 0, 1.6, 2.4, small ? 0 : 1.2, 0];
    cost[start] = 0; stamp[start] = run; from[start] = -1; push(start, guess(start));
    const end = (way) => { found.way = way; return (found.done = true); };
    found.go = (squares) => { if (found.done) return true; let left = squares; while (heap.length) {
      if (left-- <= 0) return false; if (keys[0] > most) return end(null); const i = pop(); if (shut[i] === run) continue; shut[i] = run; this.looked++;
      if (i === goal) break;
      const h = high[i], k = i % floor, cx = k % w;
      for (const [s, len] of STEPS8) {
        const flat = k + s; if (flat < 0 || flat >= floor || Math.abs((flat % w) - cx) > 1) continue;
        let j = i + s; if (!this.opens(j, small) || Math.abs(high[j] - h) > RISE) { // the stairs lead to another floor
          if (len > 1) continue; const up = j + floor, dn = j - floor; j = up < nav.length && this.opens(up, small) && Math.abs(high[up] - h) <= RISE ? up : dn >= 0 && this.opens(dn, small) && Math.abs(high[dn] - h) <= RISE ? dn : -1; if (j < 0) continue;
        }
        if (shut[j] === run) continue;
        if (len > 1) { const side = s > 0 ? w : -w, a = i + side, b = i + s - side; if (nav[a] !== OK || nav[b] !== OK || nav[j] !== OK) continue; } // no cutting corners
        const at = danger ? this.spot(j) : null, c = cost[i] + len * (1 + tight[j] * 0.12) + EXTRA[nav[j]] + (at ? danger(at.x, at.z, at.y, j) : 0);
        if (stamp[j] === run && cost[j] <= c) continue;
        stamp[j] = run; cost[j] = c; from[j] = i; push(j, c + guess(j));
      }
    }
    if (stamp[goal] !== run || shut[goal] !== run) return end(null);
    const cells = []; for (let i = goal; i >= 0; i = from[i]) cells.push(i);
    cells.reverse();
    return end(this.tidy(cells)); }; return found;
  }
  /** Every square that can be reached from a spot: answers "is there a way?" for many places at once. */
  reach(x, z, y = 0) {
    this.refresh(); const { w, floor, nav, high } = this, seen = new Uint8Array(nav.length), first = this.stand(x, z, y), todo = first < 0 ? [] : [first]; if (first >= 0) seen[first] = 1;
    while (todo.length) { const i = todo.pop(), k = i % floor, cx = k % w; for (const s of [1, -1, w, -w]) { const flat = k + s; if (flat < 0 || flat >= floor || Math.abs((flat % w) - cx) > 1) continue; for (const j of [i + s, i + s + floor, i + s - floor]) if (j >= 0 && j < nav.length && !seen[j] && this.opens(j, false) && Math.abs(high[j] - high[i]) <= RISE) { seen[j] = 1; todo.push(j); } } }
    return (px, pz, py = 0) => { const i = this.stand(px, pz, py); return i >= 0 && !!seen[i]; };
  }
  /** Straightens a way, and turns windows and doors into single steps. */
  tidy(cells) {
    const { nav, via } = this, out = []; let anchor = cells[0], last = cells[0];
    const add = (i) => { const s = this.spot(i); out.push({ ...s, kind: nav[i] }); };
    for (let k = 1; k < cells.length; k++) {
      const i = cells[k];
      if (nav[i] === VAULT || nav[i] === DOOR || nav[i] === SLOT) {
        const o = this.openings[via[i]], x = o.axis === 'x', b = this.spot(last), side = Math.sign((x ? b.z : b.x) - o.at) || 1, off = o.t / 2 + 0.45;
        const at = (s, d = off) => (x ? { x: o.x, z: o.at + s * d, y: o.y } : { x: o.at + s * d, z: o.z, y: o.y });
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
    const l = Math.floor(a / this.floor); if (Math.floor(b / this.floor) !== l) return false;
    const p = this.spot(a), q = this.spot(b), n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.12); let h = p.y;
    for (let k = 1; k <= n; k++) { const i = l * this.floor + this.gz(p.z + ((q.z - p.z) * k) / n) * this.w + this.gx(p.x + ((q.x - p.x) * k) / n); if (this.nav[i] !== this.nav[a] || Math.abs(this.high[i] - h) > RISE) return false; if (this.tight[i] > 3) return false; h = this.high[i]; }
    return true;
  }
}
export { levelAt, roomAt };
