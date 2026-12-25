// Blood on the floor: a dark pool that spreads under somebody who went down, a smear along the way they were dragged, and
// a new pool where they were left.
import * as THREE from 'three';

const wide = (t) => 0.1 + 0.42 * (1 - Math.exp(-t / 7)), STEP = 0.07, MOST = 1100;
// a smear is a few stripes side by side, as cloth leaves them: [from the middle, how wide]
const LANES = [[-0.13, 0.03], [-0.085, 0.045], [-0.03, 0.06], [0.03, 0.05], [0.08, 0.045], [0.125, 0.03]];
export class Blood {
  constructor(scene, mats) {
    this.group = new THREE.Group(); scene.add(this.group); this.list = new Map(); const look = (n) => mats.lit(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.026, 0.0012, 0.001), roughness: n ? 0.6 : 0.16, metalness: 0, transparent: n > 0, opacity: n ? 0.9 : 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 + n, polygonOffsetUnits: -4 + n }));
    this.mat = look(0); this.thin = look(1); const g = new THREE.BufferGeometry(), points = MOST * LANES.length * 6, up = new Float32Array(points * 3); for (let i = 1; i < up.length; i += 3) up[i] = 1; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(up, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(points * 2), 2)); g.setDrawRange(0, 0);
    this.streak = new THREE.Mesh(g, this.thin); this.streak.frustumCulled = false; this.streak.receiveShadow = true; this.group.add(this.streak); this.n = 0;
  }
  /** An uneven round shape, flat on the floor. */
  shape() { const s = new THREE.Shape(), a = Math.random() * 6, n = 40; for (let i = 0; i <= n; i++) { const u = (i / n) * Math.PI * 2, r = 1 + 0.13 * Math.sin(u * 2 + a) + 0.09 * Math.sin(u * 3 + a * 2) + 0.05 * Math.sin(u * 7 + a * 3); s[i ? 'lineTo' : 'moveTo'](Math.cos(u) * r, Math.sin(u) * r); } const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g; }
  /** Across the way they are dragged: both edges of every stripe. They run on from one piece to the next, thinner here and there. */
  across(p, dx, dz, l, far, seed, world, y) { return LANES.map(([at, w], k) => { const wide = w * 0.62 * Math.max(0, Math.min(1, 0.85 + 0.5 * Math.sin(far * (3.1 + k * 0.7) + seed + k * 2) + 0.35 * Math.sin(far * 9.7 + k * 5))), mid = at + 0.02 * Math.sin(far * 2.3 + seed); return [mid - wide, mid + wide].map((u) => { const x = p.x + (dz / l) * u, z = p.z - (dx / l) * u; return [x, world.floorAt(x, z, y + 0.1) + 0.009 + k * 0.0004, z]; }); }); }
  smear(q, b, world, y) {
    const a = q.last, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); q.far = (q.far ?? 0) + l; const now = this.across(b, dx, dz, l, q.far, q.seed ??= Math.random() * 6, world, y), was = q.edge ?? this.across(a, dx, dz, l, q.far - l, q.seed, world, y), P = this.streak.geometry.attributes.position; let i = (this.n % MOST) * LANES.length * 6; this.n++; const from = i;
    now.forEach(([c, d], k) => { const [e, f] = was[k]; for (const v of [e, c, d, e, d, f]) P.setXYZ(i++, ...v); }); P.addUpdateRange(from * 3, (i - from) * 3); P.needsUpdate = true; this.streak.geometry.setDrawRange(0, Math.min(this.n, MOST) * LANES.length * 6); q.edge = now;
  }
  draw(match, people, world) {
    for (const [f, q] of this.list) { const on = match.fighters.includes(f); for (const o of q.pools) o.visible = on; }
    for (const f of match.fighters) {
      let q = this.list.get(f); if (f.alive || (!f.diedBy && !f.head)) { if (q) q.now = q.last = q.edge = null; continue; } const R = people.list.get(f)?.rag; if (!R || match.time - f.fellAt < 1.1) continue;
      if (!q) this.list.set(f, (q = { pools: [], now: null, last: null })); const p = f.head ? R.P.hea.p : R.P.pel.p, held = !!f.bleeding?.by;
      if (held) { // off the pool, and a stripe behind them
        q.now = null; if (!q.last) q.last = p.clone(); const l = Math.hypot(p.x - q.last.x, p.z - q.last.z); if (l > 1.2) { q.last = p.clone(); q.edge = null; } else if (l > STEP) { this.smear(q, p, world, f.y); q.last = p.clone(); } continue;
      }
      q.last = q.edge = null; if (!q.now) { const o = (q.now = new THREE.Mesh(this.shape(), this.mat)); o.receiveShadow = true; o.userData.from = match.time; q.pools.push(o); this.group.add(o); o.position.set(p.x, world.floorAt(p.x, p.z, f.y + 0.1) + 0.012 + q.pools.length * 0.0005, p.z); }
      q.now.scale.setScalar(wide(Math.min(match.time - q.now.userData.from, 40)));
    }
  }
  /** The people of a replay are gone again. */
  forget(fighters) { for (const f of fighters) { for (const o of this.list.get(f)?.pools ?? []) { this.group.remove(o); o.geometry.dispose(); } this.list.delete(f); } }
  dispose() { this.group.removeFromParent(); this.forget([...this.list.keys()]); this.streak.geometry.dispose(); this.mat.dispose(); this.thin.dispose(); }
}
