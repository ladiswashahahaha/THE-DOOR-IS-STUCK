// The light inside the house. The house is cut into cells of 40 cm; every cell knows how much light reaches it from which
// side: from the lamps it can see, and what bounces on from its neighbours. Blow a hole in a wall and the light comes
// through, because the cells around it are worked out again. Materials look their light up in here (see materials.js).
import * as THREE from 'three';
import { STOREY } from './map.js';

const S = 0.5, AROUND = 2, UP = STOREY / S; // inside walls stand on whole and half metres, so no cell's middle is ever in one
export const NIGHT = [0.028, 0.045, 0.085]; // a clear one
const SPREAD = [[0.21, 0.21, 0.21], [-0.21, -0.21, 0.21], [-0.21, 0.21, -0.21], [0.21, -0.21, -0.21]]; // a cell sees a lamp from four places, so light through a doorway fades out at its edge
const kept = {}; // buildings worked out before, untouched

export class LightField {
  constructor() {
    const tex = () => new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1);
    this.uniforms = { uFieldC: { value: tex() }, uFieldD: { value: tex() }, uFieldMin: { value: new THREE.Vector3() }, uFieldSize: { value: new THREE.Vector3(1, 1, 1) }, uFieldTop: { value: 0 }, uNight: { value: new THREE.Color(...NIGHT) }, uFlash: { value: 0 },
      // the weather, set by sky.js
      uIndoors: { value: 0.011 }, uMist: { value: 0 }, uFogLift: { value: 1 }, uWet: { value: 0 }, uSnow: { value: 0 }, uRain: { value: 0 }, uTime: { value: 0 }, uHouseLow: { value: new THREE.Vector3() }, uHouseHigh: { value: new THREE.Vector3() }, uLamp: { value: new THREE.Color(0, 0, 0) }, uLampAt: { value: new THREE.Vector3() }, uLampWay: { value: new THREE.Vector3(0, -1, 0) }, uOwn: { value: 0 }, uOwnWay: { value: new THREE.Vector3() } };
    this.sky = { id: 'clear', night: NIGHT, bounce: 0 };
    this.job = null;
  }
  /** What comes in from outside. night: the light of the whole sky. bounce: how much of the sun comes back off what it shines on, from: where it stands, sun: its colour. */
  outside(id, look) { this.sky = { id, night: look.night, bounce: look.bounce, from: look.from, sun: look.sun }; }
  /** Makes room for a building. */
  fit(map) {
    if (this.map === map) return; this.map = map;
    const xs = map.rooms.flatMap((r) => [r.x0, r.x1]), zs = map.rooms.flatMap((r) => [r.z0, r.z1]); this.x0 = Math.min(...xs) - AROUND; this.z0 = Math.min(...zs) - AROUND; this.y0 = map.base;
    const NX = this.nx = Math.round((Math.max(...xs) + AROUND - this.x0) / S), NZ = this.nz = Math.round((Math.max(...zs) + AROUND - this.z0) / S), NY = this.ny = map.levels.length * UP, n = this.n = NX * NY * NZ;
    this.direct = new Float32Array(n * 3); this.dir = new Float32Array(n * 3); this.links = new Uint8Array(n); this.bounce = new Float32Array(n * 3); this.next = new Float32Array(n * 3); this.sharp = new Float32Array(n * 6); this.sunny = new Float32Array(n * 3);
    for (const k of ['uFieldC', 'uFieldD']) { this.uniforms[k].value.dispose(); const t = new THREE.Data3DTexture(new Uint16Array(n * 4), NX, NY, NZ); Object.assign(t, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1 }); this.uniforms[k].value = t; }
    this.uniforms.uFieldMin.value.set(this.x0, this.y0, this.z0); this.uniforms.uFieldSize.value.set(NX * S, NY * S, NZ * S); this.uniforms.uFieldTop.value = map.top + 0.02;
    // lamps, and smaller lights that never cast a real shadow
    const out = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] };
    this.lights = [...map.lamps.filter((l) => l.on).map((l) => ({ ...l, power: l.power * 0.62 })), ...map.porch.map(([x, z, side, level = 0]) => ({ x: x + out[side][0] * 0.8, y: level * STOREY + 2.2, z: z + out[side][1] * 0.8, glow: [1, 0.75, 0.45], power: 1.3 })).filter((_, k) => k % 3 === 0),
      ...map.props.filter((p) => p.kind === 'lamp' && p.on).map((p) => ({ x: p.x, y: p.y + 1.4, z: p.z, glow: [1, 0.62, 0.3], power: 1.6 })), ...map.props.filter((p) => p.kind === 'vending').map((p) => ({ x: p.x + [0, 1, 0, -1][p.turn] * 0.7, y: p.y + 1.2, z: p.z + [1, 0, -1, 0][p.turn] * 0.7, glow: [0.8, 0.9, 1], power: 0.9 }))];
    this.solid = new Uint8Array(n); this.indoors = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const [x, y, z, , gy] = this.at(i), level = Math.floor(gy / UP), r = map.rooms.find((r) => r.level === level && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1); if (r) this.indoors[i] = 1; if (gy % UP === UP - 1 && r && !(map.holes[level + 1] ?? []).some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1)) this.solid[i] = 1; if (!r && y < 0) this.solid[i] = 1; }
  }
  at(i) { const { nx, ny } = this, x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny)); return [this.x0 + (x + 0.5) * S, this.y0 + (y + 0.5) * S, this.z0 + (z + 0.5) * S, x, y, z]; }
  /** Everything at once, while loading. */
  bake(world) {
    this.world = world; this.fit(world.map); this.job = null; const id = `${world.map.id} ${this.sky.id}`, parts = ['sharp', 'direct', 'dir', 'links', 'bounce', 'sunny'];
    if (kept[id]) { for (const k of parts) this[k].set(kept[id][k]); this.upload(); return; }
    this.bounce.fill(0); const it = this.work(null); while (!it.next().done); kept[id] = Object.fromEntries(parts.map((k) => [k, this[k].slice()]));
  }
  /** Something broke: work out the neighbourhood again, a little every frame. */
  touch(x, z, y = 0) { (this.spots ??= []).push([x, z, y]); }
  step(ms) {
    if (!this.job && this.spots?.length) { this.job = this.work(this.spots); this.spots = null; }
    if (!this.job) return;
    const end = performance.now() + ms; while (performance.now() < end) if (this.job.next().done) { this.job = null; return; }
  }
  *work(spots) {
    const { world: w, sharp, direct, dir, links, nx: NX, ny: NY, nz: NZ, map, sky, sunny } = this, N = sky.night, near = (x, y, z, r) => !spots || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < r && Math.abs(s[2] + 1.2 - y) < 4);
    // only the part of the building it matters to
    const lim = [0, NX - 1, 0, NY - 1, 0, NZ - 1]; if (spots) { const g = (v, o) => Math.floor((v - o) / S), R = 8.5; lim[0] = Math.max(0, g(Math.min(...spots.map((s) => s[0])) - R, this.x0)); lim[1] = Math.min(NX - 1, g(Math.max(...spots.map((s) => s[0])) + R, this.x0)); lim[2] = Math.max(0, g(Math.min(...spots.map((s) => s[2])) - 3, this.y0)); lim[3] = Math.min(NY - 1, g(Math.max(...spots.map((s) => s[2])) + 5.5, this.y0)); lim[4] = Math.max(0, g(Math.min(...spots.map((s) => s[1])) - R, this.z0)); lim[5] = Math.min(NZ - 1, g(Math.max(...spots.map((s) => s[1])) + R, this.z0)); }
    const cells = []; for (let z = lim[4]; z <= lim[5]; z++) for (let y = lim[2]; y <= lim[3]; y++) for (let x = lim[0]; x <= lim[1]; x++) cells.push((z * NY + y) * NX + x);
    const wells = map.levels.map((_, l) => map.holes[l + 1] ?? []); let count = 0;
    for (const i of cells) {
      if (this.solid[i]) { links[i] = 0; continue; }
      const [x, y, z, gx, gy, gz] = this.at(i); if (!near(x, y, z, 7.5)) continue;
      if (++count % 40 === 0) yield;
      if (near(x, y, z, 1.6)) { // which neighbours light can go to
        let l = 0;
        if (gx < NX - 1 && !w.ray(x, y, z, 1, 0, 0, S)) l |= 1; if (gy < NY - 1 && !w.ray(x, y, z, 0, 1, 0, S)) l |= 2; if (gz < NZ - 1 && !w.ray(x, y, z, 0, 0, 1, S)) l |= 4;
        links[i] = l;
      }
      const from = SPREAD.map(([p, q, o]) => { const l = Math.hypot(p, q, o); return w.ray(x, y, z, p / l, q / l, o / l, l) ? null : [x + p, y + q, z + o]; }).filter(Boolean), level = Math.floor(gy / UP); let r = 0, g = 0, b = 0, dx = 0, dy = 0, dz = 0;
      for (const L of this.lights) {
        const ax = L.x - x, ay = L.y - y, az = L.z - z, d2 = ax * ax + ay * ay + az * az; if (d2 > 90) continue;
        const other = Math.floor((L.y - this.y0) / STOREY); if (other !== level && this.indoors[i] && (Math.abs(other - level) > 1 || !wells[Math.min(other, level)].some((h) => x > h.x0 - 5 && x < h.x1 + 5 && z > h.z0 - 5 && z < h.z1 + 5))) continue; // through a floor? Only by the stairs
        const d = Math.sqrt(d2), c = ay / d; let e = (L.power / (d2 + 0.5)) * Math.min(1, (90 - d2) / 45); if (e < 0.02) continue;
        if (L.kind === 'pendant') e *= c > 0.42 ? 1 : c > 0.2 ? 0.2 + (c - 0.2) * 3.6 : 0.03; // under the shade, or not
        if (d > 0.6 && from.length) { let open = 0; for (const [px, py, pz] of from) { const bx = L.x - px, by = L.y - py, bz = L.z - pz, f = Math.hypot(bx, by, bz); if (!w.ray(px, py, pz, bx / f, by / f, bz / f, f - 0.12)) open++; } if (!open) continue; e *= open / from.length; }
        else if (d > 0.3 && w.ray(x, y, z, ax / d, ay / d, az / d, d - 0.12)) continue;
        r += e * L.glow[0]; g += e * L.glow[1]; b += e * L.glow[2]; dx += (ax / d) * e; dy += (ay / d) * e; dz += (az / d) * e;
      }
      if (!this.indoors[i]) { r += N[0]; g += N[1]; b += N[2]; dy += N[2]; }
      const s = sky.bounce && !w.ray(x, y, z, sky.from.x, sky.from.y, sky.from.z, 40) ? sky.bounce * 0.062 : 0; for (let q = 0; q < 3; q++) sunny[i * 3 + q] = s && s * sky.sun[q];
      sharp.set([r, g, b, dx, dy, dz], i * 6);
    }
    // the edges of shadows are evened out with the cells next door, never through a wall
    const sx = 3, sy = NX * 3, sz = NX * NY * 3; count = 0;
    for (const i of cells) {
      if (++count % 1500 === 0) yield;
      const l = links[i], from = [i, i]; if (l & 1) from.push(i + 1); if (l & 2) from.push(i + NX); if (l & 4) from.push(i + NX * NY); if (i % NX && links[i - 1] & 1) from.push(i - 1); if (i >= NX && links[i - NX] & 2) from.push(i - NX); if (i >= NX * NY && links[i - NX * NY] & 4) from.push(i - NX * NY);
      for (let q = 0; q < 6; q++) { let v = 0; for (const j of from) v += sharp[j * 6 + q]; (q < 3 ? direct : dir)[i * 3 + (q % 3)] = v / from.length; }
    }
    // bounced light creeps from cell to cell
    let a = this.bounce, c = this.next; if (spots) c.set(a);
    for (let round = 0; round < (spots ? 16 : 70); round++) {
      count = 0;
      for (const i of cells) {
        if (++count % 1500 === 0) yield;
        const k = i * 3, l = links[i], lx = i % NX ? links[i - 1] & 1 : 0, ly = i >= NX ? links[i - NX] & 2 : 0, lz = i >= NX * NY ? links[i - NX * NY] & 4 : 0;
        for (let q = 0; q < 3; q++) { const j = k + q; let v = 0; if (l & 1) v += a[j + sx]; if (l & 2) v += a[j + sy]; if (l & 4) v += a[j + sz]; if (lx) v += a[j - sx]; if (ly) v += a[j - sy]; if (lz) v += a[j - sz]; c[j] = v * 0.1505 + direct[j] * 0.062 + sunny[j]; }
      }
      [a, c] = [c, a];
    }
    this.bounce = a; this.next = c; yield; this.upload(cells);
  }
  upload(cells = null) {
    const { direct, dir, n, bounce: a } = this, C = this.uniforms.uFieldC.value, D = this.uniforms.uFieldD.value, h = THREE.DataUtils.toHalfFloat;
    for (let t = 0; t < (cells ? cells.length : n); t++) {
      const i = cells ? cells[t] : t, k = i * 3, m = i * 4, l = Math.hypot(dir[k], dir[k + 1], dir[k + 2]) || 1, e = (direct[k] + direct[k + 1] + direct[k + 2]) / 3, s = Math.min(1, l / (e + 1e-4)); // s: how one-sided it is
      C.image.data[m] = h(direct[k]); C.image.data[m + 1] = h(direct[k + 1]); C.image.data[m + 2] = h(direct[k + 2]);
      D.image.data[m] = h((dir[k] / l) * s); D.image.data[m + 1] = h((dir[k + 1] / l) * s); D.image.data[m + 2] = h((dir[k + 2] / l) * s);
      C.image.data[m + 3] = h((a[k] + a[k + 1] + a[k + 2]) / 3); D.image.data[m + 3] = h(a[k] / (a[k + 2] + 1e-3)); // bounced light: how much, and how warm
    }
    C.needsUpdate = D.needsUpdate = true;
  }
}
