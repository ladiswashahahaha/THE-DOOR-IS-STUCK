// The light inside the house. The house is cut into cells of 40 cm; every cell knows how much light reaches it from which
// side: from the lamps it can see, and what bounces on from its neighbours. Blow a hole in a wall and the light comes
// through, because the cells around it are worked out again. Materials look their light up in here (see materials.js).
import * as THREE from 'three';
import { ROOMS } from './map.js';

const S = 0.4, NX = 70, NY = 7, NZ = 50, X0 = -2.1, Z0 = -2.0; // chosen so no cell's middle is inside a wall
export const NIGHT = [0.028, 0.045, 0.085];
export const LAMPS = ROOMS.flatMap((r) => r.lamps.map(([x, z]) => ({ x, z, y: ['garage', 'laundry', 'kitchen', 'bath'].includes(r.id) ? 2.55 : r.id.includes('hall') ? 2.5 : 1.98, kind: ['garage', 'laundry', 'kitchen'].includes(r.id) ? 'tube' : r.id === 'bath' || r.id.includes('hall') ? 'dome' : 'pendant', room: r, glow: r.glow, power: r.power })));
// smaller lights that never cast a real shadow
const LITTLE = [{ x: 7.4, y: 1.0, z: 1.0, glow: [0.72, 0.9, 1], power: 2.4 }, { x: 22.9, y: 1.4, z: 0.75, glow: [1, 0.62, 0.3], power: 1.6 }, { x: 25, y: 2.2, z: 7.2, glow: [1, 0.75, 0.45], power: 2.4 }, { x: -1, y: 2.2, z: 4.6, glow: [1, 0.75, 0.45], power: 1.6 }];

export class LightField {
  constructor() {
    const n = this.n = NX * NY * NZ;
    this.direct = new Float32Array(n * 3); this.dir = new Float32Array(n * 3); this.links = new Uint8Array(n); this.bounce = new Float32Array(n * 3); this.next = new Float32Array(n * 3);
    const tex = () => { const t = new THREE.Data3DTexture(new Uint16Array(n * 4), NX, NY, NZ); Object.assign(t, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1 }); return t; };
    this.uniforms = { uFieldC: { value: tex() }, uFieldD: { value: tex() }, uFieldMin: { value: new THREE.Vector3(X0 - S / 2, 0, Z0 - S / 2 + 0.2) }, uFieldSize: { value: new THREE.Vector3(NX * S, NY * S, NZ * S) }, uNight: { value: new THREE.Color(...NIGHT) }, uFlash: { value: 0 } };
    this.job = null;
  }
  at(i) { const x = i % NX, y = Math.floor(i / NX) % NY, z = Math.floor(i / (NX * NY)); return [X0 + x * S, (y + 0.5) * S, Z0 + 0.2 + z * S, x, y, z]; }
  /** Everything at once, while loading. */
  bake(world) { this.world = world; const it = this.work(null); while (!it.next().done); this.job = null; }
  /** Something broke: work out the neighbourhood again, a little every frame. */
  touch(x, z) { (this.spots ??= []).push([x, z]); }
  step(ms) {
    if (!this.job && this.spots?.length) { this.job = this.work(this.spots); this.spots = null; }
    if (!this.job) return;
    const end = performance.now() + ms; while (performance.now() < end) if (this.job.next().done) { this.job = null; return; }
  }
  *work(spots) {
    const { world: w, direct, dir, links, n } = this, near = (x, z, r) => !spots || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < r);
    const all = [...LAMPS.map((l) => ({ ...l, power: l.power * 0.62 })), ...LITTLE];
    for (let i = 0; i < n; i++) {
      const [x, y, z, gx, gy, gz] = this.at(i); if (!near(x, z, 7.5)) continue;
      if (i % 40 === 0) yield;
      const inside = x > 0 && x < 24 && z > 0 && z < 16;
      if (near(x, z, 1.6)) { // which neighbours light can go to
        let l = 0;
        if (gx < NX - 1 && !w.ray(x, y, z, 1, 0, 0, S)) l |= 1; if (gy < NY - 1 && !w.ray(x, y, z, 0, 1, 0, S)) l |= 2; if (gz < NZ - 1 && !w.ray(x, y, z, 0, 0, 1, S)) l |= 4;
        links[i] = l;
      }
      let r = 0, g = 0, b = 0, dx = 0, dy = 0, dz = 0;
      for (const L of all) {
        const ax = L.x - x, ay = L.y - y, az = L.z - z, d2 = ax * ax + ay * ay + az * az; if (d2 > 90) continue;
        const d = Math.sqrt(d2), c = ay / d; let e = L.power / (d2 + 0.5); if (e < 0.02) continue;
        if (L.kind === 'pendant') e *= c > 0.42 ? 1 : c > 0.2 ? 0.2 + (c - 0.2) * 3.6 : 0.03; // under the shade, or not
        if (d > 0.3 && w.ray(x, y, z, ax / d, ay / d, az / d, d - 0.12)) continue;
        r += e * L.glow[0]; g += e * L.glow[1]; b += e * L.glow[2]; dx += (ax / d) * e; dy += (ay / d) * e; dz += (az / d) * e;
      }
      if (!inside) { r += NIGHT[0]; g += NIGHT[1]; b += NIGHT[2]; dy += NIGHT[2]; }
      direct.set([r, g, b], i * 3); dir.set([dx, dy, dz], i * 3);
    }
    // bounced light creeps from cell to cell
    const sx = 3, sy = NX * 3, sz = NX * NY * 3; let a = this.bounce, c = this.next;
    for (let round = 0; round < (spots ? 20 : 90); round++) {
      for (let i = 0; i < n; i++) {
        if (i % 1500 === 0) yield;
        const k = i * 3, l = links[i], lx = i % NX ? links[i - 1] & 1 : 0, ly = i >= NX ? links[i - NX] & 2 : 0, lz = i >= NX * NY ? links[i - NX * NY] & 4 : 0;
        for (let q = 0; q < 3; q++) { const j = k + q; let v = 0; if (l & 1) v += a[j + sx]; if (l & 2) v += a[j + sy]; if (l & 4) v += a[j + sz]; if (lx) v += a[j - sx]; if (ly) v += a[j - sy]; if (lz) v += a[j - sz]; c[j] = v * 0.152 + direct[j] * 0.05; }
      }
      [a, c] = [c, a];
    }
    this.bounce = a; this.next = c;
    const C = this.uniforms.uFieldC.value, D = this.uniforms.uFieldD.value, h = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < n; i++) {
      if (i % 1500 === 0) yield;
      const k = i * 3, m = i * 4, l = Math.hypot(dir[k], dir[k + 1], dir[k + 2]) || 1, e = (direct[k] + direct[k + 1] + direct[k + 2]) / 3, s = Math.min(1, l / (e + 1e-4)); // s: how one-sided it is
      C.image.data[m] = h(direct[k]); C.image.data[m + 1] = h(direct[k + 1]); C.image.data[m + 2] = h(direct[k + 2]);
      D.image.data[m] = h((dir[k] / l) * s); D.image.data[m + 1] = h((dir[k + 1] / l) * s); D.image.data[m + 2] = h((dir[k + 2] / l) * s);
      C.image.data[m + 3] = h((a[k] + a[k + 1] + a[k + 2]) / 3); D.image.data[m + 3] = h(a[k] / (a[k + 2] + 1e-3)); // bounced light: how much, and how warm
    }
    C.needsUpdate = D.needsUpdate = true;
  }
}
