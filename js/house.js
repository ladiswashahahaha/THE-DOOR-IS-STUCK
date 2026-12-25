// Draws the house: walls that come apart, frames, floors, furniture, the garden and the night around it.
import * as THREE from 'three';
import { CELL, HIGH, PROPS, ROOMS, SITES, YARD } from './map.js';
import { LAMPS } from './light.js';

// finish: material, metres per tile, and what runs along the bottom
const FINISH = {
  mint: { mat: 'w_mint', per: 1, low: 'skirt' }, stripe: { mat: 'wallpaper', per: 1.05, low: 'panel' }, sand: { mat: 'w_teal', per: 1.05, low: 'panel' }, cream: { mat: 'w_cream', per: 1, low: 'panel' },
  block: { mat: 'concrete', per: 1.6 }, tiles: { mat: 'w_white', per: 0.8, low: 'skirt' }, white: { mat: 'w_white', per: 0.8, low: 'skirt' }, floral: { mat: 'pines', per: 1.05, low: 'panel' }, green: { mat: 'w_green', per: 1, low: 'panel' },
  brick: { mat: 'brick', per: 1.1 }, siding: { mat: 'siding', per: 1.4 }, door: { mat: 'walnut', per: 0.7 },
};
const FLOORS = { tile: ['tile', 1.2], wood: ['floor', 1.6], concrete: ['concrete', 2.4], carpet: ['carpet', 1.1] };
const hash = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

/** Collects boxes and quads per material and makes meshes of them. */
export class Heap {
  constructor() { this.of = {}; }
  part(m) { return (this.of[m] ??= { p: [], n: [], u: [], i: [] }); }
  /** Four corners, anticlockwise seen from the front. */
  quad(m, a, b, c, d, n, uv) { const g = this.part(m), k = g.p.length / 3; g.p.push(...a, ...b, ...c, ...d); g.n.push(...n, ...n, ...n, ...n); g.u.push(...uv); g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  box(m, x0, y0, z0, x1, y1, z1, per = 1, skip = '') {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, long = Math.max(w, h, d), o = hash(x0, y0, z0); // the grain runs along the longest side
    const uv = (a0, a1, b0, b1, along) => { const [p0, p1, q0, q1] = [a0 / per + o, a1 / per + o, b0 / per + o, b1 / per + o]; return along ? [p0, q0, p1, q0, p1, q1, p0, q1] : [q0, p0, q0, p1, q1, p1, q1, p0]; };
    const X = long === w, Y = long === h && !X;
    if (!skip.includes('s')) this.quad(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uv(x0, x1, y0, y1, !Y));
    if (!skip.includes('n')) this.quad(m, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uv(x1, x0, y0, y1, !Y));
    if (!skip.includes('e')) this.quad(m, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uv(z1, z0, y0, y1, !Y));
    if (!skip.includes('w')) this.quad(m, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uv(z0, z1, y0, y1, !Y));
    if (!skip.includes('u')) this.quad(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], uv(x0, x1, z1, z0, X || Y));
    if (!skip.includes('d')) this.quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], uv(x0, x1, z0, z1, X || Y));
  }
  add(other) { for (const [m, g] of Object.entries(other.of)) { const t = this.part(m), k = t.p.length / 3; for (const key of ['p', 'n', 'u']) for (const v of g[key]) t[key].push(v); for (const v of g.i) t.i.push(v + k); } }
  meshes(mats, parent, more = {}) {
    for (const [m, g] of Object.entries(this.of)) {
      if (!g.i.length) continue;
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); b.setIndex(g.i);
      const mesh = new THREE.Mesh(b, mats.get(m)); mesh.castShadow = more.cast ?? true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; parent.add(mesh);
    }
    return parent;
  }
}

export class House {
  constructor(scene, mats, models, world) {
    Object.assign(this, { scene, mats, models, world, group: new THREE.Group(), loose: new Map(), seen: new Map() });
    scene.add(this.group);
    mats.tinted('w_mint', 'paint', [0.55, 0.74, 0.66]); mats.tinted('w_teal', 'wallpaper', [1.5, 1.0, 0.78]); mats.tinted('w_cream', 'paint', [0.98, 0.86, 0.66]); mats.tinted('w_white', 'paint', [1.2, 1.24, 1.2], { roughness: 0.7 }); mats.tinted('w_green', 'paint', [0.24, 0.33, 0.27]);
    mats.lit(mats.get('concrete'));
    this.walls = new THREE.Group(); this.group.add(this.walls);
    for (const w of world.walls) this.seen.set(w, w.version);
    this.mergeWalls(); this.fixed(); this.furniture(); this.lamps(); this.openings(); this.outside();
    this.panels = new THREE.Group(); this.fluff = this.instanced('fluff', 700); this.studs = this.instanced('splinter', 300); this.group.add(this.panels); this.lumps = 0; this.splints = 0;
    this.leaves = [];
  }

  // ---------- Models ----------
  /** One of the models, as a new object that shares its shapes. */
  model(name, cast = true) {
    const src = this.models[name]; if (!src) { console.warn('no model', name); return new THREE.Group(); }
    const c = src.clone(true); c.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = true; } }); return c;
  }
  instanced(name, count) {
    const parts = []; this.models[name].updateMatrixWorld(true);
    this.models[name].traverse((o) => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld), m = new THREE.InstancedMesh(g, o.material, count); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; this.group.add(m); parts.push(m); } });
    return { parts, count, set(i, matrix) { for (const p of parts) { p.setMatrixAt(i % count, matrix); p.count = Math.max(p.count, Math.min(count, i + 1)); p.instanceMatrix.needsUpdate = true; } } };
  }

  // ---------- Walls ----------
  mergeWalls() {
    for (const c of [...this.walls.children]) { c.geometry.dispose(); this.walls.remove(c); }
    const all = new Heap(); for (const w of this.world.walls) if (!w.open && !this.loose.has(w)) all.add(this.cached(w));
    all.meshes(this.mats, this.walls);
  }
  cached(w) { return (w.heap ??= this.build(w)); }
  /** Call every frame: redraws the walls that changed. */
  update() {
    let merge = false;
    for (const w of this.world.walls) {
      if (this.seen.get(w) === w.version) continue;
      this.seen.set(w, w.version);
      const old = this.loose.get(w); if (w.kind === 'boards') { if (old) { for (const c of old.children) c.geometry.dispose(); this.group.remove(old); } const g = new THREE.Group(); if (!w.open) this.planks(w).meshes(this.mats, g); g.position.y = w.y ?? 0; this.group.add(g); this.loose.set(w, g); continue; }
      if (old) { for (const c of old.children) c.geometry.dispose(); this.group.remove(old); } else merge = true;
      const g = new THREE.Group(); if (!w.open) this.build(w).meshes(this.mats, g); this.group.add(g); this.loose.set(w, g);
      for (const p of w.plates ?? []) if (!p.drawn) { p.drawn = true; this.panel(w, p); }
    }
    if (merge) this.mergeWalls();
  }
  panel(w, [a, b]) {
    const mid = w.from + ((a + b) / 2) * CELL;
    for (const s of [-1, 1]) {
      const p = this.model('panel'), off = w.at + s * (w.t / 2 + 0.02); p.scale.x = ((b - a) * CELL) / 2;
      if (w.axis === 'x') { p.position.set(mid, 0, off); p.rotation.y = s > 0 ? 0 : Math.PI; } else { p.position.set(off, 0, mid); p.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; }
      const d = new THREE.Mesh(this.flat ??= new THREE.PlaneGeometry(0.84, 0.42), this.mats.get('stencil')); d.position.set(0, 1.36, 0.105); d.rotation.z = 0.03; d.receiveShadow = true; p.add(d); this.panels.add(p);
    }
  }
  /** Boards across an opening: planks two squares high, and two uprights behind them. */
  planks(w) {
    const h = new Heap(), { nu, nv } = w; for (let v = w.opening.type === 'window' ? Math.round((w.opening.y0 - 0.1) / CELL) : 0; v < nv; v += 2) {
      let from = -1; const there = (u) => u < nu && (w.has(u, v) || w.has(u, v + 1));
      for (let u = 0; u <= nu; u++) { if (there(u) && from < 0) from = u; if (there(u) || from < 0) continue; const j = (n) => (hash(v, n, w.id) - 0.5) * 0.09, torn = (n) => (hash(v, n, w.id + 5) - 0.5) * 0.12, a = from * CELL + (from ? torn(from) : j(1)), b = u * CELL + (u < nu ? torn(u) : j(2)), low = w.has(from, v) ? 0.008 : 0.1, high = w.has(from, v + 1) ? 0.186 : 0.1, y = v * CELL + j(3) * 0.1, out = 0.014 + hash(v, 4, w.id) * 0.01; from = -1; if (b - a < 0.03) continue; for (const s of [-1, 1]) this.slab(w, h, 'pine', a, b, y + low, y + high, 0, s * out, 0.6 + hash(v, 7, w.id) * 0.2); }
    }
    const lo = w.opening.type === 'window' ? w.opening.y0 - 0.08 : 0.02; for (const c of [0.16, nu * CELL - 0.26]) { const u = Math.floor(c / CELL); let v = Math.round(lo / CELL), s = v; for (; v <= nv; v++) if (v === nv || !w.has(u, v)) { if (v - s > 2) this.slab(w, h, 'pine', c, c + 0.09, s * CELL + 0.02, v * CELL - 0.02, w.side * 0.02, w.side * 0.045, 0.5); s = v + 1; } }
    return h;
  }
  build(w) {
    const h = new Heap(), { nu, nv } = w, alongX = w.axis === 'x', half = w.t / 2, broken = (u, v) => u >= 0 && v >= 0 && u < nu && v < nv && w.whole[v * nu + u] && !w.cells[v * nu + u];
    const at = (u, y, n) => (alongX ? [w.from + u, y, w.at + n] : [w.at + n, y, w.from + u]);
    // a corner of a cell; next to a hole it moves a little, so edges look torn
    const corner = (u, v) => {
      let x = u * CELL, y = v * CELL; const torn = broken(u, v) || broken(u - 1, v) || broken(u, v - 1) || broken(u - 1, v - 1); if (!torn) return [x, y];
      let n = 0, ax = 0, ay = 0; for (const [du, dv] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (w.has(u + du, v + dv)) { n++; ax += du + 0.5; ay += dv + 0.5; } // cuts the steps off, so it isn't a staircase
      const j = w.kind === 'door' ? 0.045 : 0.055, cut = n === 1 || n === 3 ? 0.075 : 0; x += ax * cut; y += ay * cut; if (n === 3) { x -= 2 * ax * cut; y -= 2 * ay * cut; }
      x += (hash(u, v, w.id) - 0.5) * j; y += (hash(u, v, w.id + 9) - 0.5) * j; if (u % 10 === 0 || u === 0 || u === nu) x = u * CELL; if (!v || v === nv) y = v * CELL; return [x, y];
    };
    const face = (mat, per, pts, side, depth = half) => { // side: -1 looks towards the low end of the normal
      const flip = (side > 0) === alongX, order = flip ? [0, 1, 2, 3] : [1, 0, 3, 2], q = order.map((k) => pts[k]), n = alongX ? [0, 0, side] : [side, 0, 0];
      h.quad(mat, ...q.map(([x, y]) => at(x, y, side * depth)), n, q.flatMap(([x, y]) => [(w.from + x) / per, y / per]));
    };
    const hurt = (c) => { for (let u = c * 10 - 1; u <= Math.min(nu, c * 10 + 10); u++) for (let v = 0; v < nv; v++) if (broken(u, v)) return true; return false; };
    const FA = FINISH[w.a], FB = FINISH[w.b], sides = [[-1, FA], [1, FB]], skin = 0.014;
    for (let c = 0; c < Math.ceil(nu / 10); c++) {
      const u0 = c * 10, u1 = Math.min(nu, u0 + 10);
      if (!hurt(c)) { // untouched: a few big pieces
        const done = new Set();
        for (let v = 0; v < nv; v++) for (let u = u0; u < u1; u++) {
          if (!w.cells[v * nu + u] || done.has(v * nu + u)) continue;
          let a = u; while (a < u1 && w.cells[v * nu + a] && !done.has(v * nu + a)) a++;
          let b = v + 1; grow: for (; b < nv; b++) for (let k = u; k < a; k++) if (!w.cells[b * nu + k] || done.has(b * nu + k)) break grow;
          for (let k = v; k < b; k++) for (let q = u; q < a; q++) done.add(k * nu + q);
          const p = [[u * CELL, v * CELL], [a * CELL, v * CELL], [a * CELL, b * CELL], [u * CELL, b * CELL]]; for (const [s, F] of sides) face(F.mat, F.per, p, s);
        }
        continue;
      }
      for (let v = 0; v < nv; v++) for (let u = u0; u < u1; u++) {
        if (!w.cells[v * nu + u]) continue;
        const p = [corner(u, v), corner(u + 1, v), corner(u + 1, v + 1), corner(u, v + 1)], edge = broken(u + 1, v) || broken(u - 1, v) || broken(u, v + 1) || broken(u, v - 1) || broken(u + 1, v + 1) || broken(u - 1, v - 1) || broken(u + 1, v - 1) || broken(u - 1, v + 1);
        for (const [s, F] of sides) {
          const bare = edge && w.kind !== 'door' && F.mat !== 'siding' && F.mat !== 'brick' && hash(u, v, s * 3 + w.id) < 0.5; // torn paper shows plaster
          face(bare ? 'gyp' : F.mat, bare ? 0.7 : F.per, p, s);
          if (w.kind !== 'door') face('gyp', 0.7, p, -s, -(half - skin));
        }
        // the cut edges
        for (const [du, dv, i, j] of [[1, 0, 1, 2], [-1, 0, 3, 0], [0, 1, 2, 3], [0, -1, 0, 1]]) {
          if (!broken(u + du, v + dv)) continue;
          const [a, b] = [p[i], p[j]], core = w.kind === 'door' ? 'pine' : 'gyp', strips = w.kind === 'door' ? [[-half, half]] : [[-half, -half + skin], [half - skin, half]];
          for (const [n0, n1] of strips) { const n = alongX ? [du, dv, 0] : [0, dv, du], q = [at(a[0], a[1], n0), at(b[0], b[1], n0), at(b[0], b[1], n1), at(a[0], a[1], n1)], uv = [0, 0, 0.14, 0, 0.14, 0.04, 0, 0.04]; if (alongX) h.quad(core, q[3], q[2], q[1], q[0], n, uv); else h.quad(core, ...q, n, uv); }
        }
      }
    }
    // the ends of openings that were always there are covered by frames; the steel plates are models
    if (w.kind === 'door') { this.doorTrim(w, h, at); return h; }
    if (w.soft) this.insides(w, h, broken);
    this.trim(w, h, sides);
    return h;
  }
  doorTrim(w, h) {
    const { nu } = w, L = nu * CELL, whole = (a, b, y0, y1) => { for (let v = Math.floor(y0 / CELL); v < Math.ceil(y1 / CELL); v++) for (let u = Math.floor(a / CELL); u < Math.ceil(b / CELL); u++) if (!w.cells[Math.min(w.nv - 1, v) * nu + Math.min(nu - 1, u)]) return false; return true; };
    const bit = (a, b, y0, y1, d, mat = 'walnut') => { if (!whole(a, b, y0, y1)) return; for (const s of [-1, 1]) this.slab(w, h, mat, a, b, y0, y1, s * w.t / 2, s * (w.t / 2 + d), 0.7); };
    for (const [y0, y1] of [[0.02, 0.24], [0.82, 0.98], [1.42, 1.54], [1.94, 2.08]]) bit(0.02, L - 0.02, y0, y1, 0.012);
    for (const [a, b] of [[0.02, 0.13], [L / 2 - 0.05, L / 2 + 0.05], [L - 0.13, L - 0.02]]) for (const [y0, y1] of [[0.24, 0.82], [0.98, 1.42], [1.54, 1.94]]) bit(a, b, y0, y1, 0.012);
    bit(L / 2 - 0.17, L / 2 + 0.17, 0.01, 0.31, 0.02, 'polymer'); bit(L / 2 - 0.135, L / 2 + 0.135, 0.02, 0.28, 0.026, 'rubber'); // the pet flap
    bit(L - 0.11, L - 0.05, 0.9, 1.1, 0.018, 'brass'); bit(L - 0.19, L - 0.07, 1.0, 1.02, 0.05, 'brass');
  }
  slab(w, h, mat, a, b, y0, y1, n0, n1, per = 0.8) {
    const lo = w.at + Math.min(n0, n1), hi = w.at + Math.max(n0, n1), back = n1 > n0 ? 0 : 1;
    if (w.axis === 'x') h.box(mat, w.from + a, y0, lo, w.from + b, y1, hi, per, back ? 's' : 'n'); else h.box(mat, lo, y0, w.from + a, hi, y1, w.from + b, per, back ? 'e' : 'w');
  }
  /** Studs you can see through a hole. */
  insides(w, h, broken) {
    const { nu, nv } = w, d = w.t / 2 - 0.02;
    for (let u = 2; u < nu; u += 4) for (let v = 0; v < nv; v++) {
      if (!broken(u, v)) continue; let near = 9; for (let k = 1; k <= 3; k++) if (w.has(u, v + k) || w.has(u, v - k) || v - k < 0) { near = k; break; }
      const hole = broken(u - 1, v) && broken(u + 1, v); if (hole && near > 1 + (hash(u, v, w.id) < 0.4 ? 1 : 0)) continue;
      this.slab(w, h, 'pine', u * CELL + 0.03, u * CELL + 0.072, v * CELL, (v + 1) * CELL, -d, d, 0.6);
    }
  }
  trim(w, h, sides) {
    const { nu, nv } = w, solid = (a, b, y0, y1) => { for (let v = Math.floor(y0 / CELL); v < Math.ceil(y1 / CELL); v++) for (let u = a; u < b; u++) if (w.cells[v * nu + u] !== 1) return false; return true; };
    for (const [s, F] of sides) {
      if (!F.low) continue;
      const f = w.t / 2, put = (a, b, y0, y1, d, d0 = 0) => this.slab(w, h, 'trim', a * CELL, b * CELL, y0, y1, s * (f + d0), s * (f + d));
      const runs = (y0, y1, each) => { let a = -1; for (let u = 0; u <= nu; u++) { const ok = u < nu && solid(u, u + 1, y0, y1); if (ok && a < 0) a = u; if (!ok && a >= 0) { each(a, u); a = -1; } } };
      runs(0, 0.13, (a, b) => { put(a, b, 0, 0.12, 0.024); put(a, b, 0.12, 0.14, 0.016); });
      runs(nv * CELL - 0.1, nv * CELL, (a, b) => { put(a, b, HIGH - 0.03, HIGH, 0.075); put(a, b, HIGH - 0.065, HIGH - 0.03, 0.05); put(a, b, HIGH - 0.115, HIGH - 0.065, 0.024); });
      if (F.low !== 'panel') continue;
      runs(0, 0.9, (a, b) => {
        put(a, b, 0.14, 0.84, 0.01); put(a, b, 0.82, 0.862, 0.045); put(a, b, 0.76, 0.82, 0.026, 0.01); put(a, b, 0.14, 0.2, 0.024, 0.01);
        for (let u = Math.ceil(a / 5) * 5; u <= b; u += 5) { const c = Math.min(Math.max(u * CELL, a * CELL + 0.035), b * CELL - 0.035); this.slab(w, h, 'trim', c - 0.035, c + 0.035, 0.2, 0.76, s * (f + 0.01), s * (f + 0.024)); }
      });
    }
  }
  /** Pictures fall when the wall behind them goes. */
  loosen(w) {
    this.pictures = this.pictures.filter((p) => {
      const n = w.axis === 'x' ? p.z : p.x, u = Math.floor(((w.axis === 'x' ? p.x : p.z) - w.from) / CELL), v = Math.floor(p.y / CELL);
      if (Math.abs(n - w.at) > 0.25 || u < 0 || u >= w.nu || w.has(u, v)) return true;
      p.g.position.y = 0.3; p.g.rotateX(-0.12); p.g.rotateZ(0.7); this.falling = p.g; return false;
    });
  }
  /** Pink insulation and splinters round the edge of a new hole. */
  stuff(w) {
    if (!w.soft || w.kind !== 'wall') return; this.loosen(w);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), { nu, nv } = w; w.stuffed ??= new Set();
    const gone = (u, v) => u >= 0 && v >= 0 && u < nu && v < nv && w.whole[v * nu + u] && !w.cells[v * nu + u];
    for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) {
      const i = v * nu + u; if (!gone(u, v) || w.stuffed.has(i)) continue;
      const big = gone(u + 1, v) && gone(u, v + 1) && gone(u - 1, v) + gone(u, v - 1) > 0, l = w.has(u - 1, v), r = w.has(u + 1, v), t = w.has(u, v + 1); if (!(l || r || t)) continue;
      if (!(big || gone(u - 1, v) && gone(u - 2, v) || gone(u + 1, v) && gone(u + 2, v))) continue;
      w.stuffed.add(i);
      const along = w.from + (u + 0.5 + (r ? 0.45 : 0) - (l ? 0.45 : 0)) * CELL, y = (v + 0.5 + (t && !l && !r ? 0.4 : 0)) * CELL, x = w.axis === 'x' ? along : w.at, z = w.axis === 'x' ? w.at : along;
      if (t && !l && !r && u % 4 === 2) { e.set(Math.PI, hash(u, v) * 6, 0); m.compose(new THREE.Vector3(x, y + 0.06, z), q.setFromEuler(e), new THREE.Vector3(1, 1, 1)); this.studs.set(this.splints++, m); continue; }
      if (hash(u, v, 5) > 0.72) continue;
      const k = 0.62 + hash(u, v, 3) * 0.5; e.set(hash(u, v, 1) * 6, hash(u, v, 2) * 6, 0); m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e), w.axis === 'x' ? new THREE.Vector3(k, k * 1.1, k * 0.8) : new THREE.Vector3(k * 0.8, k * 1.1, k)); this.fluff.set(this.lumps++, m);
    }
  }

  // ---------- What never moves ----------
  fixed() {
    const h = new Heap();
    for (const r of ROOMS) {
      const [mat, per] = FLOORS[r.floor], up = [0, 1, 0], down = [0, -1, 0], { x0, x1, z0, z1 } = r;
      h.quad(mat, [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], up, [x0 / per, -z1 / per, x1 / per, -z1 / per, x1 / per, -z0 / per, x0 / per, -z0 / per]);
      h.quad('ceil', [x0, HIGH, z0], [x1, HIGH, z0], [x1, HIGH, z1], [x0, HIGH, z1], down, [x0 / 1.2, z0 / 1.2, x1 / 1.2, z0 / 1.2, x1 / 1.2, z1 / 1.2, x0 / 1.2, z1 / 1.2]);
    }
    const rug = (x, z, w, d) => h.box('rug', x - w / 2, 0, z - d / 2, x + w / 2, 0.012, z + d / 2, 1.1, 'd');
    rug(11, 2.9, 3.4, 2.4); rug(19.4, 2.9, 3.6, 2.4); rug(13.6, 12.6, 3, 3.2); rug(20.4, 12.4, 2.2, 3); rug(20.6, 7.2, 4.6, 1.1); rug(9, 7.2, 4.4, 1.0);
    // corners of the house
    for (const x of [0, 24]) for (const z of [0, 16]) h.box('brick', x - 0.152, 0, z - 0.152, x + 0.152, HIGH + 0.05, z + 0.152, 1.1, 'd');
    h.meshes(this.mats, this.group);
    for (const [x, y, z, turn, s] of [[8.09, 1.62, 5.45, 1, 1], [12.9, 1.65, 5.91, 2, 0.8], [23.82, 1.6, 1.2, 3, 0.9], [16.3, 1.65, 8.31, 2, 0.9], [11.09, 1.75, 11.6, 1, 1], [9.7, 1.65, 6.09, 0, 0.8], [23.82, 1.6, 10.2, 3, 0.9]]) this.portrait(x, y, z, turn, s);
    // thermostats: only one of them is the one that matters
    this.dials = SITES.map((s) => { const d = this.model('thermostat', false); d.position.set(s.x, s.y, s.z); d.rotation.y = s.n[0] > 0 ? Math.PI / 2 : -Math.PI / 2; this.group.add(d); return d; });
  }
  portrait(x, y, z, turn, s) {
    const g = new THREE.Group(), h = new Heap(), w = 0.18 * s, t = 0.055 * s, k = 0.24 * s;
    h.box('gold', -w - t, -k - t, 0, -w, k + t, 0.035, 0.4); h.box('gold', w, -k - t, 0, w + t, k + t, 0.035, 0.4); h.box('gold', -w, k, 0, w, k + t, 0.034, 0.4); h.box('gold', -w, -k - t, 0, w, -k, 0.034, 0.4);
    h.quad('portrait', [-w, -k, 0.012], [w, -k, 0.012], [w, k, 0.012], [-w, k, 0.012], [0, 0, 1], [0, 0, 1, 0, 1, 1, 0, 1]); h.meshes(this.mats, g);
    g.position.set(x, y, z); g.rotation.y = (turn * Math.PI) / 2; g.rotateZ((hash(x, z) - 0.5) * 0.09); g.updateMatrixWorld(true); this.group.add(g); (this.pictures ??= []).push({ g, x, z, y });
  }
  furniture() {
    const names = (p) => ({ counter: p.hob ? 'counter_hob' : p.sink ? 'counter_sink' : 'counter', shelf: p.junk ? 'shelf_junk' : 'shelf', dresser: p.d < 0.46 && p.h < 1.02 ? 'dresser_bed' : 'dresser' })[p.kind] ?? p.kind;
    const size = { shelf: 1.5, hedge: 4.6, planter: 1.2, box: 0.8, console: 1.0, coats: 1.1 };
    this.props = new THREE.Group(); this.group.add(this.props);
    for (const p of PROPS) {
      const m = this.model(names(p)), swap = ['planter', 'hedge', 'bins', 'van', 'car'].includes(p.kind) && p.d > p.w && !['van', 'car'].includes(p.kind); // long things given sideways
      m.position.set(p.x, 0, p.z); m.rotation.y = (p.turn * Math.PI) / 2 + (swap && p.kind !== 'bins' ? Math.PI / 2 : 0);
      if (size[p.kind] && !p.junk) m.scale.x = (swap ? p.d : p.w) / size[p.kind];
      if (p.kind === 'box') m.scale.set(p.w / 0.8, p.h / 0.7, p.d / 0.6);
      if (p.kind === 'car') m.rotation.y = 0; if (p.kind === 'van') m.rotation.y = Math.PI;
      if (p.kind === 'chair') m.rotation.y += Math.PI + (hash(p.x, p.z) - 0.5) * 0.5;
      this.props.add(m);
    }
  }
  lamps() {
    this.shades = LAMPS.map((l) => { const m = this.model(l.kind, false); m.position.set(l.x, l.kind === 'pendant' ? 2.08 : HIGH, l.z); if (l.kind === 'tube' && l.room.z1 - l.room.z0 > 6.5) m.rotation.y = Math.PI / 2; this.group.add(m); return m; });
  }
  openings() {
    const h = new Heap(), glass = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, envMapIntensity: 0.5, depthWrite: false }); this.mats.lit(glass);
    this.glass = []; const slat = new Heap(); slat.box('enamel', -0.5, -0.0008, -0.022, 0.5, 0.0008, 0.022, 0.8); const sg = new THREE.Group(); slat.meshes(this.mats, sg); const slats = []; const M4 = new THREE.Matrix4(), O = new THREE.Object3D();
    for (const o of this.world.openings) {
      const x = o.axis === 'x', T = o.t / 2, m = o.ext && o.type === 'garage' ? 'bluesteel' : 'trim';
      const put = (a, b, y0, y1, n0, n1, mat = m) => (x ? h.box(mat, a, y0, o.at + n0, b, y1, o.at + n1, 0.8) : h.box(mat, o.at + n0, y0, a, o.at + n1, y1, b, 0.8));
      if (o.type !== 'garage') { // lining, and a board round it on both sides
        const L = 0.02, C = 0.08, D = 0.018;
        put(o.a - 0.001, o.a + L, o.y0, o.y1, -T, T); put(o.b - L, o.b + 0.001, o.y0, o.y1, -T, T); put(o.a, o.b, o.y1 - L, o.y1 + 0.001, -T, T);
        for (const s of [-1, 1]) { const a = s * T, b = s * (T + D), lo = Math.min(a, b), hi = Math.max(a, b); put(o.a - C, o.a + 0.004, Math.max(0, o.y0 - (o.y0 ? C : 0)), o.y1 + C, lo, hi); put(o.b - 0.004, o.b + C, Math.max(0, o.y0 - (o.y0 ? C : 0)), o.y1 + C, lo, hi); put(o.a, o.b, o.y1 - 0.004, o.y1 + C, lo, hi); }
      } else { // a roller door that stuck halfway up
        put(o.a, o.b, 1.27, 1.33, -0.05, 0.05); for (const u of [o.a, o.b]) put(u - 0.04, u + 0.04, 0, 1.34, -T - 0.01, T + 0.01);
        for (let y = 1.34; y < 2.62; y += 0.16) put(o.a, o.b, y, y + 0.145, T, T + 0.03, 'enamel');
      }
      if (o.type !== 'window') continue;
      const inside = (x ? o.z < 1 : o.x < 1) ? 1 : -1, mid = (o.a + o.b) / 2, w = o.b - o.a;
      put(o.a, o.b, o.y0 - 0.001, o.y0 + 0.03, -T - 0.04, T + 0.06 * inside); for (const [a, b, c, d] of [[o.a, o.a + 0.05, o.y0, o.y1], [o.b - 0.05, o.b, o.y0, o.y1], [o.a, o.b, o.y1 - 0.06, o.y1], [o.a, o.b, o.y0 + 0.03, o.y0 + 0.08]]) put(a, b, c, d, -0.03, 0.03);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, o.y1 - o.y0 - 0.1), glass); pane.position.set(o.x, (o.y0 + o.y1) / 2, o.z); if (!x) pane.rotation.y = Math.PI / 2; this.group.add(pane); this.glass[o.pane.id] = pane;
      for (let y = o.y1 - 0.08; y > o.y1 - 0.42; y -= 0.036) { O.position.set(x ? mid : o.at + inside * (T - 0.05), y, x ? o.at + inside * (T - 0.05) : mid); O.rotation.set(0, x ? 0 : Math.PI / 2, 0); O.rotateX(inside * (x ? 0.6 : 0.6)); O.scale.set(w - 0.06, 1, 1); O.updateMatrix(); slats.push(O.matrix.clone()); }
      put(o.a - 0.35, o.b + 0.35, 2.29, 2.315, inside * (T + 0.06) - 0.012, inside * (T + 0.06) + 0.012, 'brass');
      for (const s of [-1, 1]) { const flip = x ? inside : -inside, c = this.model((s * flip < 0) ? 'curtain_l' : 'curtain_r'); const u = mid + s * (w / 2 + 0.32); c.position.set(x ? u : o.at + inside * (T + 0.02), 0, x ? o.at + inside * (T + 0.02) : u); c.rotation.y = x ? (inside > 0 ? 0 : Math.PI) : inside > 0 ? Math.PI / 2 : -Math.PI / 2; this.group.add(c); }
    }
    h.meshes(this.mats, this.group);
    const sm = sg.children[0], im = new THREE.InstancedMesh(sm.geometry, sm.material, slats.length); slats.forEach((s, k) => im.setMatrixAt(k, s)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.group.add(im); void M4;
  }
  outside() {
    const h = new Heap(), Y = YARD, flat = (mat, x0, z0, x1, z1, y, per) => h.quad(mat, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [x0 / per, -z1 / per, x1 / per, -z1 / per, x1 / per, -z0 / per, x0 / per, -z0 / per]);
    flat('grass', -60, -60, 84, 76, -0.02, 2.2); flat('concrete', 24.15, 6.4, 29, 8, 0.004, 2); flat('concrete', 1, 16.15, 6, 25, 0.004, 2.4); flat('concrete', 29, -60, 38, 76, 0.002, 3.2); flat('concrete', -3.6, 3.4, -0.15, 6.2, 0.004, 1.8); flat('concrete', 14.5, -3, 21, -0.15, 0.003, 1.8);
    // fence
    const board = (x0, z0, x1, z1) => { const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), n = Math.round((along ? x1 - x0 : z1 - z0) / 0.16); for (let k = 0; k < n; k++) { const t = k * 0.16, y = 1.86 + hash(k, x0, z0) * 0.08; if (along) h.box('pineold', x0 + t, 0, z0, x0 + t + 0.145, y, z0 + 0.025, 0.6, 'd'); else h.box('pineold', x0, 0, z0 + t, x0 + 0.025, y, z0 + t + 0.145, 0.6, 'd'); } if (along) for (const y of [0.5, 1.5]) h.box('pine', x0, y, z0 - 0.03, x1, y + 0.08, z0 + 0.055, 0.6); else for (const y of [0.5, 1.5]) h.box('pine', x0 - 0.03, y, z0, x0 + 0.055, y + 0.08, z1, 0.6); };
    board(Y.x0, Y.z0 - 0.05, Y.x1, Y.z0); board(Y.x0, Y.z1, Y.x1, Y.z1); board(Y.x0 - 0.05, Y.z0, Y.x0, Y.z1); board(Y.x1, Y.z0, Y.x1, Y.z1);
    // roof
    const o = 0.55, x0 = -o, x1 = 24 + o, z0 = -o, z1 = 16 + o, y0 = HIGH + 0.12, top = 6.1, r0 = 7, r1 = 17, zm = 8, up = (a, b, c) => { const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize(); return [u.x, u.y, u.z]; };
    const A = [x0, y0, z1], B = [x1, y0, z1], C = [x1, y0, z0], D = [x0, y0, z0], E = [r0, top, zm], F = [r1, top, zm], tri = (a, b, c, d, along) => { const n = up(a, b, c); h.quad('shingle', a, b, c, d, n, [a, b, c, d].flatMap((p) => [(along === 'x' ? p[0] : p[2]) / 2.2, Math.hypot(p[1] - y0, along === 'x' ? p[2] - a[2] : p[0] - a[0]) / 2.2])); };
    tri(A, B, F, E, 'x'); tri(C, D, E, F, 'x'); tri(B, C, F, F, 'z'); tri(D, A, E, E, 'z');
    h.box('trim', x0, HIGH, z0, x1, y0, z1, 1, 'u'); h.box('trim', x0 - 0.02, HIGH, z1, x1 + 0.02, y0 + 0.08, z1 + 0.09); h.box('trim', x0 - 0.02, HIGH, z0 - 0.09, x1 + 0.02, y0 + 0.08, z0); h.box('trim', x1, HIGH, z0, x1 + 0.09, y0 + 0.08, z1); h.box('trim', x0 - 0.09, HIGH, z0, x0, y0 + 0.08, z1);
    h.box('brick', 18.5, 4.4, 5, 19.4, 7, 6, 1.1, 'd');
    // the neighbours, who have not gone to bed
    for (const [x, z, w, d, t] of [[48, 4, 9, 14, 0], [48, 24, 9, 12, 1], [48, -18, 9, 13, 2], [8, -26, 16, 9, 3], [32, -28, 14, 9, 4], [-26, 6, 9, 15, 5], [6, 42, 15, 9, 6], [28, 44, 14, 9, 7]]) {
      h.box(t % 2 ? 'siding' : 'brick', x - w / 2, 0, z - d / 2, x + w / 2, 5, z + d / 2, 1.4, 'd'); const E1 = [x - w * 0.12, 8, z], q = [[x - w / 2 - 0.4, 5, z + d / 2 + 0.4], [x + w / 2 + 0.4, 5, z + d / 2 + 0.4], [x + w / 2 + 0.4, 5, z - d / 2 - 0.4], [x - w / 2 - 0.4, 5, z - d / 2 - 0.4]]; for (let k = 0; k < 4; k++) tri(q[k], q[(k + 1) % 4], E1, E1, k % 2 ? 'z' : 'x');
      for (let k = 0; k < 6; k++) if (hash(k, t, 3) > 0.45) { const s = (k % 3) - 1, y = k < 3 ? 1.1 : 3.4, wx = x < 24 && Math.abs(z - 8) > 20 ? x + s * w * 0.3 : 0; if (wx || x === 32 || x === 28) { const f = z < 8 ? z + d / 2 + 0.02 : z - d / 2 - 0.02, a = (wx || x + s * w * 0.3); h.box('lit', a - 0.6, y, f - 0.02, a + 0.6, y + 1.1, f + 0.02, 1); } else { const f = x > 24 ? x - w / 2 - 0.02 : x + w / 2 + 0.02, a = z + s * d * 0.3; h.box('lit', f - 0.02, y, a - 0.6, f + 0.02, y + 1.1, a + 0.6, 1); } }
    }
    this.mats.list.lit ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.5, 0.2) });
    // porch lamps and a street light
    this.mats.list.warm ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.2, 1.6) });
    h.box('gunmetal', 24.15, 2.2, 7.86, 24.3, 2.45, 8.0); h.box('warm', 24.17, 2.12, 7.88, 24.28, 2.2, 7.98); h.box('gunmetal', -0.3, 2.2, 5.26, -0.15, 2.45, 5.4); h.box('warm', -0.28, 2.12, 5.28, -0.17, 2.2, 5.38);
    h.box('gunmetal', 33.2, 0, -1.06, 33.32, 5.4, -0.94, 0.3); h.box('gunmetal', 31.6, 5.32, -1.05, 33.3, 5.42, -0.95, 0.3); h.box('warm', 31.6, 5.26, -1.12, 32.3, 5.32, -0.88);
    h.meshes(this.mats, this.group);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { moon: { value: new THREE.Vector3() } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 moon; float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); } float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ vec3 v=normalize(d); float up=max(v.y,0.); vec3 c=mix(vec3(.05,.045,.06),vec3(.006,.011,.028),smoothstep(0.,.45,up)); float m=max(dot(v,moon),0.); vec3 q=v/(up+.18)*1.4; float cl=smoothstep(.45,.85,n(q*1.5)*.6+n(q*3.7)*.3+n(q*8.)*.12);
        c+=vec3(.5,.62,.9)*(pow(m,900.)*.0+pow(m,40.)*.05+pow(m,6.)*.03); vec3 g=floor(v*340.); float s=step(.9978,h(g)); c+=s*vec3(.5,.55,.7)*h(g+3.)*(1.-cl)*smoothstep(.05,.3,up); c=mix(c,vec3(.03,.036,.055)*(1.+pow(m,8.)*3.),cl*.8*smoothstep(0.,.2,up)); c+=vec3(4.,4.4,5.)*smoothstep(.99955,.9997,m)*(1.-cl*.5); gl_FragColor=vec4(c,1.); }` }));
    sky.frustumCulled = false; this.sky = sky; this.group.add(sky);
  }

  /** A door comes down: a leaf that falls flat, and stays. */
  dropDoor(d, dir) {
    const w = d.to - d.from, g = new THREE.Group(), h = new Heap(), fake = { ...d, axis: 'x', at: 0, from: -w / 2 }; Object.setPrototypeOf(fake, Object.getPrototypeOf(d)); fake.id = d.id;
    const old = this.build(fake); h.add(old); h.meshes(this.mats, g);
    const x = d.axis === 'x', s = Math.sign(x ? dir.z : dir.x) || 1; g.position.set(x ? (d.from + d.to) / 2 : d.at + s * 0.02, 0.005, x ? d.at + s * 0.02 : (d.from + d.to) / 2); g.rotation.order = 'YXZ'; g.rotation.y = x ? (s > 0 ? 0 : Math.PI) : s > 0 ? Math.PI / 2 : -Math.PI / 2; g.userData = { t: 0 };
    for (const c of g.children) c.matrixAutoUpdate = true;
    this.group.add(g); this.leaves.push(g);
  }
  step(dt) { for (const l of this.leaves) if (l.userData.t < 1) { l.userData.t = Math.min(1, l.userData.t + dt * 1.9); const t = l.userData.t; l.rotation.x = (Math.PI / 2 - 0.02) * t * t * (t > 0.92 ? 1 : 1); } }
  dispose() { this.scene.remove(this.group); this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); for (const g of [this.walls, ...this.loose.values()]) for (const c of g.children) c.geometry?.dispose(); }
}
