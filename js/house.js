// Draws the house: walls that come apart, frames, floors, furniture, the garden and the street around it.
import * as THREE from 'three';
import { CELL, HIGH, STOREY } from './map.js';
import { SIZES, cut } from './maps/build.js';
import { work } from './acts.js';
import { MADE, flat, puddle, roof, shell } from './shell.js';

// finish: material, metres per tile, and what runs along the bottom
const FINISH = {
  mint: { mat: 'w_mint', per: 1, low: 'skirt' }, stripe: { mat: 'wallpaper', per: 1.05, low: 'panel' }, sand: { mat: 'w_teal', per: 1.05, low: 'panel' }, cream: { mat: 'w_cream', per: 1, low: 'panel' },
  block: { mat: 'concrete', per: 1.6 }, tiles: { mat: 'w_white', per: 0.8, low: 'skirt' }, white: { mat: 'w_white', per: 0.8, low: 'skirt' }, floral: { mat: 'pines', per: 1.05, low: 'panel' }, green: { mat: 'w_green', per: 1, low: 'panel' },
  pool: { mat: 'w_pool', per: 0.3 }, brick: { mat: 'brick', per: 1.1 }, siding: { mat: 'siding', per: 1.4 }, siding2: { mat: 'w_panel', per: 1.4 }, door: { mat: 'walnut', per: 0.7 },
};
const shapes = {}, kept = {}; // models as numbers, and the furniture of every building seen so far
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
  lift(y) { if (y) for (const g of Object.values(this.of)) for (let k = 1; k < g.p.length; k += 3) g.p[k] += y; return this; }
  meshes(mats, parent, more = {}) {
    for (const [m, g] of Object.entries(this.of)) {
      if (!g.i.length) continue;
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); b.setIndex(g.i);
      const mesh = new THREE.Mesh(b, mats.get(m)); mesh.userData.part = m; mesh.castShadow = more.cast ?? true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; parent.add(mesh);
    }
    return parent;
  }
}

/** Gives back the graphics memory of everything under `group` that was made for one round. Shapes that belong to the models stay, and so does all under the things in `keep`. */
export function free(group, models, keep = new Set()) {
  const shared = new Set(); for (const m of Object.values(models)) m.traverse((o) => { if (o.geometry) shared.add(o.geometry); });
  const visit = (o) => {
    if (keep.has(o)) return; for (const c of o.children) visit(c); if (o.isInstancedMesh) o.dispose(); if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose();
    for (const m of [].concat(o.material ?? [])) if (m.map?.isCanvasTexture) m.map.dispose(); // painted signs, pictures and letters
  };
  visit(group);
}

export class House {
  constructor(scene, mats, models, world) {
    Object.assign(this, { scene, mats, models, world, group: new THREE.Group(), loose: new Map(), seen: new Map() });
    scene.add(this.group);
    mats.tinted('w_mint', 'paint', [0.55, 0.74, 0.66]); mats.tinted('w_teal', 'wallpaper', [1.5, 1.0, 0.78]); mats.tinted('w_cream', 'paint', [0.98, 0.86, 0.66]); mats.tinted('w_white', 'paint', [1.2, 1.24, 1.2], { roughness: 0.7 }); mats.tinted('w_green', 'paint', [0.24, 0.33, 0.27]);
    mats.tinted('w_panel', 'siding', [0.62, 0.74, 0.8]); mats.lit(mats.get('concrete')); mats.tinted('w_pool', 'tile', [0.72, 1.12, 1.22], { roughness: 0.6 }); mats.tinted('w_line', 'tile', [0.05, 0.1, 0.2], { roughness: 0.6 });
    mats.list.water ??= mats.lit(new THREE.MeshStandardMaterial({ color: 0x0b1f22, transparent: true, opacity: 0.5, roughness: 0.03, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.map = world.map; this.walls = new THREE.Group(); this.group.add(this.walls);
    for (const w of world.walls) this.seen.set(w, w.version);
    this.mergeWalls(); this.fixed(); this.furniture(); this.lamps(); this.openings(); this.outside();
    this.panels = new THREE.Group(); this.fluff = this.instanced('fluff', 700); this.studs = this.instanced('splinter', 300); this.group.add(this.panels); this.lumps = 0; this.splints = 0;
    this.shaking = new Map(); this.leaves = [];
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
    const all = new Heap(); this.places = new Map(); // where in the big meshes each wall is
    for (const w of this.world.walls) if (!w.open && !this.loose.has(w)) { const h = this.cached(w); this.places.set(w, Object.entries(h.of).map(([m, g]) => [m, all.part(m).i.length, g.i.length])); all.add(h); }
    all.meshes(this.mats, this.walls);
  }
  /** Takes one wall out of the big meshes, because it is drawn by itself from now on. Making them again would stop the picture for a moment. */
  unmerge(w) {
    for (const [m, from, n] of this.places.get(w) ?? []) { const i = n && this.walls.children.find((c) => c.userData.part === m)?.geometry.index; if (!i) continue; i.array.fill(0, from, from + n); i.addUpdateRange(from, n); i.needsUpdate = true; }
    this.places.delete(w);
  }
  cached(w) { return (w.heap ??= this.build(w)); }
  /** Call every frame: redraws the walls that changed. */
  update() {
    for (const w of this.world.walls) {
      if (this.seen.get(w) === w.version) continue;
      this.seen.set(w, w.version);
      for (const p of w.plates ?? []) if (!p.cut && this.holed(w, p)) { p.cut = true; for (const g of p.drawn ?? []) this.panels.remove(g); } // a hole in the steel: from now on it is drawn piece by piece
      const old = this.loose.get(w); if (w.kind === 'boards') { if (old) { for (const c of old.children) c.geometry.dispose(); this.group.remove(old); } const g = new THREE.Group(); if (!w.open) this.planks(w).meshes(this.mats, g); g.position.y = w.y ?? 0; this.group.add(g); this.loose.set(w, g); continue; }
      if (old) { for (const c of old.children) c.geometry.dispose(); this.group.remove(old); } else this.unmerge(w);
      const g = new THREE.Group(); if (!w.open) this.build(w).meshes(this.mats, g); this.group.add(g); this.loose.set(w, g);
      for (const p of w.plates ?? []) if (!p.drawn && !p.cut) p.drawn = this.panel(w, p);
    }
  }
  panel(w, [a, b]) {
    const mid = w.from + ((a + b) / 2) * CELL, made = [];
    for (const s of [-1, 1]) {
      const p = this.model('panel'), off = w.at + s * (w.t / 2 + 0.02); p.scale.x = ((b - a) * CELL) / 2;
      if (w.axis === 'x') { p.position.set(mid, w.y, off); p.rotation.y = s > 0 ? 0 : Math.PI; } else { p.position.set(off, w.y, mid); p.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; }
      const d = new THREE.Mesh(this.flat ??= new THREE.PlaneGeometry(0.84, 0.42), this.mats.get('stencil')); d.position.set(0, 1.36, 0.105); d.rotation.z = 0.03; d.receiveShadow = true; p.add(d); this.panels.add(p); made.push(p);
    }
    return made;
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
  build(w) { const h = this.shape(w); this.steel(w, h); return h.lift(w.y); }
  holed(w, [a, b]) { for (let v = 0; v < w.nv; v++) for (let u = a; u < b; u++) if (w.whole[v * w.nu + u] && !w.cells[v * w.nu + u]) return true; return false; }
  /** What is left of steel panels with a hole in them. */
  steel(w, h) {
    for (const p of w.plates ?? []) { if (!p.cut) continue; const [a, b] = p, n = w.t / 2, there = (u, v) => w.cells[v * w.nu + u] === 2;
      for (let v = 0; v < w.nv; v++) for (let u = a, from = -1; u <= b; u++) { const ok = u < b && there(u, v); if (ok && from < 0) from = u; if (ok || from < 0) continue; const rib = v % 7 === 0 || v === w.nv - 1; for (const s of [-1, 1]) this.slab(w, h, rib ? 'bluesteel' : 'steel', from * CELL, u * CELL, v * CELL, (v + 1) * CELL, s * n, s * (n + (rib ? 0.05 : 0.036)), 0.6); from = -1; } }
  }
  /** One wall, as if its foot were at 0. */
  shape(w) {
    const all = new Heap(), { nu, nv } = w, alongX = w.axis === 'x', half = w.t / 2; let h = all; const broken = (u, v) => u >= 0 && v >= 0 && u < nu && v < nv && w.whole[v * nu + u] && !w.cells[v * nu + u];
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
    const metre = (c) => {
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
        return;
      }
      for (let v = 0; v < nv; v++) for (let u = u0; u < u1; u++) {
        if (!w.cells[v * nu + u]) continue;
        const p = [corner(u, v), corner(u + 1, v), corner(u + 1, v + 1), corner(u, v + 1)], edge = broken(u + 1, v) || broken(u - 1, v) || broken(u, v + 1) || broken(u, v - 1) || broken(u + 1, v + 1) || broken(u - 1, v - 1) || broken(u + 1, v - 1) || broken(u - 1, v + 1);
        for (const [s, F] of sides) {
          const bare = edge && w.kind !== 'door' && !['siding', 'w_panel'].includes(F.mat) && F.mat !== 'brick' && hash(u, v, s * 3 + w.id) < 0.5; // torn paper shows plaster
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
    // a metre at a time, and only those where something changed since the last time: a bullet hole shouldn't cost a whole wall
    w.metres ??= [];
    for (let c = 0; c < Math.ceil(nu / 10); c++) {
      let now = ''; for (let u = Math.max(0, c * 10 - 2); u < Math.min(nu, c * 10 + 12); u++) for (let v = 0; v < nv; v++) now += w.cells[v * nu + u];
      if (w.metres[c]?.now !== now) { h = new Heap(); metre(c); w.metres[c] = { now, h }; } all.add(w.metres[c].h);
    }
    h = all;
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
      const n = w.axis === 'x' ? p.z : p.x, u = Math.floor(((w.axis === 'x' ? p.x : p.z) - w.from) / CELL), v = Math.floor((p.y - w.y) / CELL);
      if (Math.abs(n - w.at) > 0.25 || v < 0 || v >= w.nv || u < 0 || u >= w.nu || w.has(u, v)) return true;
      p.g.position.y = w.y + 0.3; p.g.rotateX(-0.12); p.g.rotateZ(0.7); this.falling = p.g; return false;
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
      const along = w.from + (u + 0.5 + (r ? 0.45 : 0) - (l ? 0.45 : 0)) * CELL, y = w.y + (v + 0.5 + (t && !l && !r ? 0.4 : 0)) * CELL, x = w.axis === 'x' ? along : w.at, z = w.axis === 'x' ? w.at : along;
      if (t && !l && !r && u % 4 === 2) { e.set(Math.PI, hash(u, v) * 6, 0); m.compose(new THREE.Vector3(x, y + 0.06, z), q.setFromEuler(e), new THREE.Vector3(1, 1, 1)); this.studs.set(this.splints++, m); continue; }
      if (hash(u, v, 5) > 0.72) continue;
      const k = 0.62 + hash(u, v, 3) * 0.5; e.set(hash(u, v, 1) * 6, hash(u, v, 2) * 6, 0); m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e), w.axis === 'x' ? new THREE.Vector3(k, k * 1.1, k * 0.8) : new THREE.Vector3(k * 0.8, k * 1.1, k)); this.fluff.set(this.lumps++, m);
    }
  }

  // ---------- What never moves ----------
  fixed() {
    const h = new Heap(), m = this.map; shell(h, this.world);
    for (const r of m.rugs) h.box(r.mat, r.x - r.w / 2, r.y, r.z - r.d / 2, r.x + r.w / 2, r.y + 0.012, r.z + r.d / 2, 1.1, 'd');
    for (const p of m.puddles) puddle(h, 'water', p);
    h.meshes(this.mats, this.group);
    this.pictures = []; for (const n of m.notices ?? []) this.notice(...n); for (const p of m.pictures) this.portrait(p.x, p.y, p.z, p.turn, p.s);
    for (const s of m.sites) this.letter(s);
  }
  /** A big A or B on the wall of a site, so you know when you have arrived. */
  letter(s) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#e2a13c'; g.font = '700 220px Door, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.id, 128, 138); g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 500; k++) { g.globalAlpha = hash(k, 3) * 0.5; g.fillRect(hash(k, 1) * 256, hash(k, 2) * 256, 1 + hash(k, 4) * 5, 1 + hash(k, 5) * 3); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mat = this.mats.lit(new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    const clear = (w, a, b) => { for (let u = Math.floor((a - w.from) / CELL); u < (b - w.from) / CELL; u++) for (let v = 12; v < 24; v++) if (!w.whole[v * w.nu + u]) return false; return true; };
    for (const w of this.world.walls) { if (w.kind !== 'wall' || w.level !== s.level) continue; const low = s.rooms.includes(w.low), high = s.rooms.includes(w.high); if (low === high) continue; const n = low ? -1 : 1; for (let u = w.from + 0.8; u < w.to - 0.8; u += 0.5) if (clear(w, u - 0.6, u + 0.6)) { const p = new THREE.Mesh(this.tile ??= new THREE.PlaneGeometry(0.95, 0.95), mat), q = w.at + n * (w.t / 2 + 0.006); p.position.set(w.axis === 'x' ? u : q, w.y + 1.9, w.axis === 'x' ? q : u); p.rotation.y = w.axis === 'x' ? (n > 0 ? 0 : Math.PI) : n > 0 ? Math.PI / 2 : -Math.PI / 2; p.receiveShadow = true; this.group.add(p); this.pictures.push({ g: p, x: p.position.x, z: p.position.z, y: p.position.y }); break; } }
  }
  /** An enamel sign on a wall. The first line is the biggest. w: how wide; every line makes it higher. */
  notice(text, x, y, z, turn, w) {
    const lines = text.split('\n'), H = 90 + lines.length * 120, c = document.createElement('canvas'); c.width = 640; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#e8e6dc'; g.fillRect(0, 0, 640, H); g.strokeStyle = g.fillStyle = '#173a5c'; g.lineWidth = 12; g.strokeRect(20, 20, 600, H - 40); g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, k) => { g.font = '700 108px Door, sans-serif'; g.fillText(l, 320, 112 + k * 120, 540); });
    g.fillStyle = '#6b4a2c'; for (let k = 0; k < 90; k++) { g.globalAlpha = hash(k, 5) * 0.4; g.fillRect(hash(k, 1, x) * 640, hash(k, 2, x) ** 0.3 * H, 1 + hash(k, 3) * 6, 1 + hash(k, 4) * 16); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const p = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * H) / 640), this.mats.lit(new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }))), o = new THREE.Group(); p.position.z = 0.012; p.receiveShadow = true; o.add(p);
    o.position.set(x, y, z); o.rotation.y = (turn * Math.PI) / 2; this.group.add(o); this.pictures.push({ g: o, x, z, y });
  }
  portrait(x, y, z, turn, s) {
    const g = new THREE.Group(), h = new Heap(), w = 0.18 * s, t = 0.055 * s, k = 0.24 * s;
    h.box('gold', -w - t, -k - t, 0, -w, k + t, 0.035, 0.4); h.box('gold', w, -k - t, 0, w + t, k + t, 0.035, 0.4); h.box('gold', -w, k, 0, w, k + t, 0.034, 0.4); h.box('gold', -w, -k - t, 0, w, -k, 0.034, 0.4);
    h.quad('portrait', [-w, -k, 0.012], [w, -k, 0.012], [w, k, 0.012], [-w, k, 0.012], [0, 0, 1], [0, 0, 1, 0, 1, 1, 0, 1]); h.meshes(this.mats, g);
    g.position.set(x, y, z); g.rotation.y = (turn * Math.PI) / 2; g.rotateZ((hash(x, z) - 0.5) * 0.09); g.updateMatrixWorld(true); this.group.add(g); (this.pictures ??= []).push({ g, x, z, y });
  }
  /** The shapes of a model as plain numbers, so many of them can be made into one. */
  parts(name) {
    return (shapes[name] ??= (() => {
      const out = [];
      if (MADE[name]) { const h = new Heap(); MADE[name](h); for (const [m, g] of Object.entries(h.of)) out.push({ m, p: g.p, n: g.n, u: g.u, i: g.i }); return out; }
      const src = this.models[name]; if (!src) { console.warn('no model', name); return out; }
      src.updateMatrixWorld(true); const v = new THREE.Vector3(), back = src.matrixWorld.clone().invert();
      src.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, a = g.attributes, m4 = back.clone().multiply(o.matrixWorld), n3 = new THREE.Matrix3().getNormalMatrix(m4), p = [], n = [], u = [], i = []; for (let k = 0; k < a.position.count; k++) { v.fromBufferAttribute(a.position, k).applyMatrix4(m4); p.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, k).applyMatrix3(n3).normalize(); n.push(v.x, v.y, v.z); u.push(a.uv ? a.uv.getX(k) : 0, a.uv ? a.uv.getY(k) : 0); } const c = g.index ? g.index.count : a.position.count; for (let k = 0; k < c; k++) i.push(g.index ? g.index.getX(k) : k); out.push({ m: o.material.name, p, n, u, i }); });
      return out;
    })());
  }
  furniture() { // all the furniture of a room is one thing to draw per material; it never moves, so it is kept for the next round
    if (kept[this.map.id]) { this.props = kept[this.map.id]; this.group.add(this.props); return; }
    const names = { shelf: 'shelf', junk: 'shelf_junk', drawers: 'dresser_bed', biggnome: 'gnome' }, wide = { console: 1, counter_hob: 2.6 }, rooms = new Map(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), O = new THREE.Object3D(), v = new THREE.Vector3();
    for (const p of this.map.props) {
      const base = SIZES[p.kind], big = p.kind === 'biggnome' ? 4 : 1; O.position.set(p.x, p.y, p.z); O.rotation.set(0, (p.turn * Math.PI) / 2 + (p.kind === 'van' ? Math.PI : p.kind === 'chair' ? Math.PI + (hash(p.x, p.z) - 0.5) * 0.5 : p.kind === 'gnome' ? (hash(p.x, p.z) - 0.5) * 0.9 : 0), 0); O.scale.set((p.w / (p.look === 'counter_sink' ? 1.3 : wide[p.look] ?? base[0])) * big, (p.h / base[1]) * big, (p.d / base[2]) * big); O.updateMatrix(); M.copy(O.matrix); N.getNormalMatrix(M);
      const room = this.map.rooms.find((r) => r.level === p.level && p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1), key = room?.id ?? `out${p.x > (this.map.x0 + this.map.x1) / 2}${p.z > (this.map.z0 + this.map.z1) / 2}`, h = rooms.get(key) ?? new Heap(); rooms.set(key, h);
      for (const s of this.parts(names[p.kind] ?? p.look)) { const g = h.part(p.kind === 'lamp' && !p.on && s.m === 'bulb' ? 'white' : s.m), k = g.p.length / 3; for (let j = 0; j < s.p.length; j += 3) { v.set(s.p[j], s.p[j + 1], s.p[j + 2]).applyMatrix4(M); g.p.push(v.x, v.y, v.z); v.set(s.n[j], s.n[j + 1], s.n[j + 2]).applyMatrix3(N).normalize(); g.n.push(v.x, v.y, v.z); } for (const q of s.u) g.u.push(q); for (const q of s.i) g.i.push(q + k); }
    }
    this.props = kept[this.map.id] = new THREE.Group(); for (const [key, h] of rooms) { const g = new THREE.Group(); g.name = key; if (key.startsWith('out')) this.weathered(h); h.meshes(this.mats, g); this.props.add(g); }
    this.group.add(this.props);
  }
  lamps() {
    this.shades = this.map.lamps.map((l) => { const m = this.model(l.kind, false); if (!l.on) m.traverse((o) => { if (o.isMesh && ['bulb', 'domeglass', 'tube'].includes(o.material.name)) o.material = this.mats.get('white'); }); m.position.set(l.x, l.base + (l.kind === 'pendant' ? 2.08 : HIGH), l.z); if (l.kind === 'tube' && l.across) m.rotation.y = Math.PI / 2; this.group.add(m); return m; });
  }
  openings() {
    const h = new Heap(), glass = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, envMapIntensity: 0.5, depthWrite: false }); this.mats.lit(glass, null, 'pane');
    this.glass = []; const slat = new Heap(); slat.box('enamel', -0.5, -0.0008, -0.022, 0.5, 0.0008, 0.022, 0.8); const sg = new THREE.Group(); slat.meshes(this.mats, sg); const slats = []; const M4 = new THREE.Matrix4(), O = new THREE.Object3D();
    for (const o of this.world.openings) {
      const x = o.axis === 'x', T = o.t / 2, m = o.ext && o.type === 'garage' ? 'bluesteel' : 'trim',
        Y = o.y, put = (a, b, y0, y1, n0, n1, mat = m) => (x ? h.box(mat, a, Y + y0, o.at + n0, b, Y + y1, o.at + n1, 0.8) : h.box(mat, o.at + n0, Y + y0, a, o.at + n1, Y + y1, b, 0.8));
      if (o.type === 'slot') { // for the drones: a steel frame, screwed on both sides
        const W = 0.07; put(o.a - 0.001, o.a + 0.012, 0, o.y1, -T, T, 'bluesteel'); put(o.b - 0.012, o.b + 0.001, 0, o.y1, -T, T, 'bluesteel'); put(o.a, o.b, o.y1 - 0.012, o.y1 + 0.001, -T, T, 'bluesteel'); put(o.a, o.b, 0, 0.006, -T, T, 'steel');
        for (const s of [-1, 1]) { const n = (d0, d1) => [Math.min(s * (T + d0), s * (T + d1)), Math.max(s * (T + d0), s * (T + d1))], f = n(0, 0.022), g = n(0.022, 0.028); put(o.a - W, o.a, 0, o.y1 + W, ...f, 'steel'); put(o.b, o.b + W, 0, o.y1 + W, ...f, 'steel'); put(o.a, o.b, o.y1, o.y1 + W, ...f, 'steel'); for (const u of [o.a - W / 2, o.b + W / 2]) for (const y of [0.05, o.y1 + W / 2]) put(u - 0.009, u + 0.009, y - 0.009, y + 0.009, ...g, 'brass'); }
        continue;
      }
      if (o.type !== 'garage') { // lining, and a board round it on both sides
        const L = 0.02, C = 0.08, D = 0.018;
        put(o.a - 0.001, o.a + L, o.y0, o.y1, -T, T); put(o.b - L, o.b + 0.001, o.y0, o.y1, -T, T); put(o.a, o.b, o.y1 - L, o.y1 + 0.001, -T, T);
        for (const s of [-1, 1]) { const a = s * T, b = s * (T + D), lo = Math.min(a, b), hi = Math.max(a, b); put(o.a - C, o.a + 0.004, Math.max(0, o.y0 - (o.y0 ? C : 0)), o.y1 + C, lo, hi); put(o.b - 0.004, o.b + C, Math.max(0, o.y0 - (o.y0 ? C : 0)), o.y1 + C, lo, hi); put(o.a, o.b, o.y1 - 0.004, o.y1 + C, lo, hi); }
      } else { // a roller door that stuck halfway up
        put(o.a, o.b, 1.27, 1.33, -0.05, 0.05); for (const u of [o.a, o.b]) put(u - 0.04, u + 0.04, 0, 1.34, -T - 0.01, T + 0.01);
        for (let y = 1.34; y < 2.62; y += 0.16) put(o.a, o.b, y, y + 0.145, o.out * T, o.out * T + 0.03, 'enamel');
      }
      if (o.type !== 'window') continue;
      const inside = -o.out, mid = (o.a + o.b) / 2, w = o.b - o.a;
      put(o.a, o.b, o.y0 - 0.001, o.y0 + 0.03, -T - 0.04, T + 0.06 * inside); for (const [a, b, c, d] of [[o.a, o.a + 0.05, o.y0, o.y1], [o.b - 0.05, o.b, o.y0, o.y1], [o.a, o.b, o.y1 - 0.06, o.y1], [o.a, o.b, o.y0 + 0.03, o.y0 + 0.08]]) put(a, b, c, d, -0.03, 0.03);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, o.y1 - o.y0 - 0.1), glass); pane.position.set(o.x, Y + (o.y0 + o.y1) / 2, o.z); if (!x) pane.rotation.y = Math.PI / 2; this.group.add(pane); this.glass[o.pane.id] = pane;
      if (!o.ext) continue; // no curtains or blinds between two rooms
      for (let y = o.y1 - 0.08; y > o.y1 - 0.42; y -= 0.036) { O.position.set(x ? mid : o.at + inside * (T - 0.05), Y + y, x ? o.at + inside * (T - 0.05) : mid); O.rotation.set(0, x ? 0 : Math.PI / 2, 0); O.rotateX(inside * (x ? 0.6 : 0.6)); O.scale.set(w - 0.06, 1, 1); O.updateMatrix(); slats.push(O.matrix.clone()); }
      put(o.a - 0.35, o.b + 0.35, 2.29, 2.315, inside * (T + 0.06) - 0.012, inside * (T + 0.06) + 0.012, 'brass');
      for (const s of [-1, 1]) { const flip = x ? inside : -inside, c = this.model((s * flip < 0) ? 'curtain_l' : 'curtain_r'); const u = mid + s * (w / 2 + 0.32); c.position.set(x ? u : o.at + inside * (T + 0.02), Y, x ? o.at + inside * (T + 0.02) : u); c.rotation.y = x ? (inside > 0 ? 0 : Math.PI) : inside > 0 ? Math.PI / 2 : -Math.PI / 2; this.group.add(c); }
    }
    h.meshes(this.mats, this.group);
    const sm = sg.children[0], im = new THREE.InstancedMesh(sm.geometry, sm.material, slats.length); slats.forEach((s, k) => im.setMatrixAt(k, s)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.group.add(im); void M4;
  }
  outside() {
    const h = new Heap(), m = this.map, Y = m.yard, pits = [...m.holes[m.below], ...m.rooms.filter((r) => r.level === m.below)] /* no grass under the floors: it came through them */, land = (mat, x0, z0, x1, z1, y, per) => { for (const p of cut({ x0, x1, z0, z1 }, pits)) flat(h, mat, p, y, per); };
    land('grass', Y.x0 - 60, Y.z0 - 60, Y.x1 + 60, Y.z1 + 60, -0.02, 2.2); m.paths.forEach(([x0, z0, x1, z1], k) => land('concrete', x0, z0, x1, z1, 0.002 + k * 0.001, 2.6));
    // fence
    const board = (x0, z0, x1, z1) => { const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), n = Math.round((along ? x1 - x0 : z1 - z0) / 0.16); for (let k = 0; k < n; k++) { const t = k * 0.16, y = 1.86 + hash(k, x0, z0) * 0.08; if (along) h.box('pineold', x0 + t, 0, z0, x0 + t + 0.145, y, z0 + 0.025, 0.6, 'd'); else h.box('pineold', x0, 0, z0 + t, x0 + 0.025, y, z0 + t + 0.145, 0.6, 'd'); } if (along) for (const y of [0.5, 1.5]) h.box('pine', x0, y, z0 - 0.03, x1, y + 0.08, z0 + 0.055, 0.6); else for (const y of [0.5, 1.5]) h.box('pine', x0 - 0.03, y, z0, x0 + 0.055, y + 0.08, z1, 0.6); };
    board(Y.x0, Y.z0 - 0.05, Y.x1, Y.z0); board(Y.x0, Y.z1, Y.x1, Y.z1); board(Y.x0 - 0.05, Y.z0, Y.x0, Y.z1); board(Y.x1, Y.z0, Y.x1, Y.z1);
    const up = (a, b, c) => { const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize(); return [u.x, u.y, u.z]; };
    const tri = (a, b, c, d, along) => { const n = up(a, b, c), y0 = a[1]; h.quad('shingle', a, b, c, d, n, [a, b, c, d].flatMap((p) => [(along === 'x' ? p[0] : p[2]) / 2.2, Math.hypot(p[1] - y0, along === 'x' ? p[2] - a[2] : p[0] - a[0]) / 2.2])); };
    roof(h, m, tri);
    // the neighbours, who have not gone to bed
    const row = (n, at) => Array.from({ length: n }, (_, k) => at(k)), cx = (Y.x0 + Y.x1) / 2, cz = (Y.z0 + Y.z1) / 2;
    const around = [...row(3, (k) => [Y.x1 + 14, cz + (k - 1) * 19, 9, 13, 'w']), ...row(3, (k) => [Y.x0 - 14, cz + (k - 1) * 19 + 4, 9, 13, 'e']), ...row(3, (k) => [cx + (k - 1) * 21, Y.z0 - 14, 15, 9, 's']), ...row(3, (k) => [cx + (k - 1) * 21 - 5, Y.z1 + 14, 15, 9, 'n'])];
    around.forEach(([x, z, w, d, look], t) => {
      h.box(t % 2 ? 'siding' : 'brick', x - w / 2, 0, z - d / 2, x + w / 2, 5, z + d / 2, 1.4, 'd'); const E1 = [x - w * 0.12, 8, z], q = [[x - w / 2 - 0.4, 5, z + d / 2 + 0.4], [x + w / 2 + 0.4, 5, z + d / 2 + 0.4], [x + w / 2 + 0.4, 5, z - d / 2 - 0.4], [x - w / 2 - 0.4, 5, z - d / 2 - 0.4]]; for (let k = 0; k < 4; k++) tri(q[k], q[(k + 1) % 4], E1, E1, k % 2 ? 'z' : 'x');
      for (let k = 0; k < 6; k++) if (hash(k, t, 3) > 0.45) { const u = ((k % 3) - 1) * 0.3, y = k < 3 ? 1.1 : 3.4; if (look === 's' || look === 'n') { const f = look === 's' ? z + d / 2 + 0.02 : z - d / 2 - 0.02, a = x + u * w; h.box('lit', a - 0.6, y, f - 0.02, a + 0.6, y + 1.1, f + 0.02, 1); } else { const f = look === 'e' ? x + w / 2 + 0.02 : x - w / 2 - 0.02, a = z + u * d; h.box('lit', f - 0.02, y, a - 0.6, f + 0.02, y + 1.1, a + 0.6, 1); } }
    });
    this.mats.list.lit ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.5, 0.2) });
    // porch lamps and a street light
    this.mats.list.warm ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.2, 1.6) });
    for (const [x, z, side, level = 0] of m.porch) { const y = level * STOREY, dx = { e: 1, w: -1 }[side] ?? 0, dz = { s: 1, n: -1 }[side] ?? 0, a = x + dx * 0.075, c = z + dz * 0.075; h.box('gunmetal', a - 0.075, y + 2.2, c - 0.075, a + 0.075, y + 2.45, c + 0.075); h.box('warm', a - 0.055, y + 2.12, c - 0.055, a + 0.055, y + 2.2, c + 0.055); }
    const { x, z, arm } = m.street, ax = x + arm[0], az = z + arm[1]; h.box('gunmetal', x - 0.06, 0, z - 0.06, x + 0.06, 5.4, z + 0.06, 0.3); h.box('gunmetal', Math.min(x, ax) - 0.05, 5.32, Math.min(z, az) - 0.05, Math.max(x, ax) + 0.05, 5.42, Math.max(z, az) + 0.05, 0.3); h.box('warm', ax - 0.2, 5.26, az - 0.2, ax + 0.2, 5.32, az + 0.2);
    if (m.sign) { // the name over the door, half of it lit
      const [text, sx, sz, sy] = m.sign, c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#14181a'; g.fillRect(0, 0, 1024, 160); g.font = '700 128px Door, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd9a0'; g.fillText(text, 512, 88); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.84), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0.9, 0.9, 0.9) })); s.position.set(sx, sy, sz + 0.05); this.group.add(s); h.box('gunmetal', sx - 2.75, sy - 0.46, sz, sx + 2.75, sy + 0.46, sz + 0.045);
    }
    this.weathered(h).meshes(this.mats, this.group);
  }
  /** Everything in this heap is out in the weather. */
  weathered(h) { h.of = Object.fromEntries(Object.entries(h.of).map(([m, g]) => [this.mats.outdoors(m), g])); return h; }

  /** A door comes down: a leaf that falls flat, and stays. */
  dropDoor(d, dir) {
    const w = d.to - d.from, g = new THREE.Group(), h = new Heap(), fake = { ...d, axis: 'x', at: 0, y: 0, from: -w / 2, metres: null }; Object.setPrototypeOf(fake, Object.getPrototypeOf(d)); fake.id = d.id;
    const old = this.build(fake); h.add(old); h.meshes(this.mats, g);
    const x = d.axis === 'x', s = Math.sign(x ? dir.z : dir.x) || 1; g.position.set(x ? (d.from + d.to) / 2 : d.at + s * 0.02, d.y + 0.005, x ? d.at + s * 0.02 : (d.from + d.to) / 2); g.rotation.order = 'YXZ'; g.rotation.y = x ? (s > 0 ? 0 : Math.PI) : s > 0 ? Math.PI / 2 : -Math.PI / 2; g.userData = { t: 0 };
    for (const c of g.children) c.matrixAutoUpdate = true;
    this.group.add(g); this.leaves.push(g);
  }
  /** A blow that doesn't break it: the door jumps in its frame and stays a little crooked. dir: the way it was hit. */
  shudder(w, dir, hard = 1) { if (w.open) return; const old = this.shaking.get(w); this.shaking.set(w, { t: 0, hard, dir: w.axis === 'x' ? Math.sign(dir.z) : Math.sign(dir.x), bent: Math.min(0.03, (old?.bent ?? 0) + (w.kind === 'door' ? 0.007 : 0)) }); if (!this.loose.has(w)) this.seen.set(w, -1); }
  /** What is half done: boards nailed up so far, and the steel somebody is bolting on. */
  works(match, alarm = null) {
    this.jobs ??= new Map(); for (const [b, g] of this.jobs) if (!match.fighters.some((f) => f.busy === b)) { this.group.remove(g); this.jobs.delete(b); }
    for (const f of match.fighters) {
      const b = f.busy; if (!b?.at) continue; const W = work(b, (this.doing ??= {}).L ? this.doing : undefined); this.doing = W;
      if (W.item) { // what they are putting down, between their hands
        let o = this.jobs.get(b); if (!o) { o = W.item === 'alarm' ? alarm() : this.model(W.item); this.jobs.set(b, o); this.group.add(o); } const c = Math.cos(f.yaw), n = Math.sin(f.yaw), [r, u, d] = W.put; o.position.set(b.at.x + c * r + n * d, b.at.y + u, b.at.z - n * r + c * d); o.rotation.order = 'YXZ'; o.rotation.y = W.item === 'charge' ? Math.atan2(b.spot.nx, b.spot.nz) : f.yaw + Math.PI; o.rotation.x = W.tip; o.rotation.z = -W.roll; if (b.kind === 'mantlet') o.rotation.y = b.spot.yaw + Math.PI; if (W.size.length) o.scale.set(...W.size); else o.scale.setScalar(W.size); continue;
      }
      if (b.kind !== 'board' && b.kind !== 'seal') continue; let g = this.jobs.get(b);
      if (!g) {
        g = new THREE.Group(); this.jobs.set(b, g); this.group.add(g);
        if (b.kind === 'seal') { const w = b.wall, n = Math.sign((w.axis === 'x' ? f.z : f.x) - w.at) || 1, p = this.model('panel'), x = w.axis === 'x', u = w.from + b.along; p.position.set(x ? u : w.at + n * (w.t / 2 + 0.03), w.y, x ? w.at + n * (w.t / 2 + 0.03) : u); p.rotation.y = x ? (n > 0 ? 0 : Math.PI) : n > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(p); }
        else { const o = b.o, x = o.axis === 'x', lo = o.type === 'window' ? o.y0 - 0.1 : 0, n = o.at + b.side * (o.t / 2 + 0.045), w = o.b - o.a + 0.2; for (let y = lo; y < o.y1; y += 0.2) { const m = new THREE.Mesh(this.plank ??= new THREE.BoxGeometry(1, 0.178, 0.026), this.mats.get('pine')); m.scale.x = w - hash(y, 3) * 0.08; m.position.set(x ? o.x : n, o.y + y + 0.097, x ? n : o.z); m.rotation.set(0, x ? 0 : Math.PI / 2, (hash(y, 1) - 0.5) * 0.02); m.castShadow = m.receiveShadow = true; g.add(m); } }
      }
      if (b.kind === 'board') g.children.forEach((m, k) => { m.visible = k < (b.t / b.time) * (g.children.length + 1); });
    }
  }
  step(dt) {
    for (const l of this.leaves) if (l.userData.t < 2) { // torn out of the frame: it goes over, slams down and jumps once
      const u = l.userData; u.t = Math.min(2, u.t + dt / 0.45); u.home ??= l.position.clone(); const t = Math.min(1, u.t), q = Math.max(0, u.t - 1), hop = Math.abs(Math.sin(q * Math.PI * 2)) * 0.07 * (1 - q) ** 2; l.rotation.x = (Math.PI / 2 - 0.02) * t ** 1.7 - hop; l.rotation.z = (u.skew ??= (Math.random() - 0.5) * 0.16) * t; const out = 0.34 * Math.sin(t * Math.PI * 0.5); l.position.set(u.home.x + Math.sin(l.rotation.y) * out, u.home.y + hop * 0.4, u.home.z + Math.cos(l.rotation.y) * out);
    }
    for (const [w, s] of this.shaking) {
      const g = this.loose.get(w); if (!g || w.open) { this.shaking.delete(w); continue; } s.t += dt; const hit = Math.exp(-s.t * 8), swing = s.hard * hit * Math.cos(s.t * 46) * (1 - Math.exp(-s.t * 90)), a = s.dir * (swing * 0.05 + s.bent), x = w.axis === 'x', base = w.kind === 'boards' ? w.y ?? 0 : 0;
      if (w.kind === 'boards') { g.position.set(x ? 0 : a * 0.6, base + swing * 0.006, x ? a * 0.6 : 0); continue; }
      const turn = x ? -a : a, c = Math.cos(turn), n = Math.sin(turn), px = x ? w.from : w.at, pz = x ? w.at : w.from; g.rotation.y = turn; g.position.set(px - (px * c + pz * n), swing * 0.004, pz - (-px * n + pz * c)); // about its hinges
    }
  }
  dispose() { this.scene.remove(this.group); free(this.group, this.models, new Set([this.props])); }
}
