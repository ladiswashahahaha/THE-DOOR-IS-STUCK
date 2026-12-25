// Draws the ropes attackers hang on (match.js moves them). A rope that was used stays there for the rest of the round.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
export class Ropes {
  constructor(scene, match) {
    Object.assign(this, { scene, match, group: new THREE.Group(), list: new Map() }); scene.add(this.group);
    this.line = new THREE.CylinderGeometry(0.008, 0.008, 1, 6, 1, true); this.hook = new THREE.BoxGeometry(0.07, 0.05, 0.2);
    this.cord = new THREE.MeshStandardMaterial({ color: 0x8d8672, roughness: 0.95 }); this.steel = new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.4, metalness: 0.9 });
  }
  make() { const g = new THREE.Group(), part = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); return m; }; this.group.add(g); return { hook: part(this.hook, this.steel), top: part(this.line, this.cord), low: part(this.line, this.cord) }; }
  span(mesh, from, to) { d.copy(to).sub(from); const l = Math.max(0.01, d.length()); mesh.position.copy(from).addScaledVector(d, 0.5); mesh.scale.set(1, l, 1); mesh.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); }
  draw() {
    for (const f of this.match.fighters) {
      const r = f.rope; let p = this.list.get(f);
      if (!r) { if (p) { this.hang(p); this.list.delete(f); } continue; }
      if (!p) this.list.set(f, (p = this.make())); p.r = { ...r };
      const x = r.axis === 'x', c = Math.cos(f.yaw) * 0.2, s = -Math.sin(f.yaw) * 0.2, off = r.face + r.side * 0.03; // past the hip, not through the chest
      this.fix(p, x ? f.x : off, r.top, x ? off : f.z); b.set(f.x + (x ? c : 0), f.y + 0.98, f.z + (x ? 0 : s)); p.x = a.x; p.z = a.z;
      this.span(p.top, a, b); a.set(b.x, r.lo + 0.02, b.z); this.span(p.low, b, a);
    }
  }
  fix(p, x, y, z) { a.set(x, y, z); p.hook.position.copy(a); p.hook.rotation.y = p.r.axis === 'x' ? 0 : Math.PI / 2; }
  /** Nobody on it any more: straight down the wall. */
  hang(p) { a.set(p.x, p.r.top, p.z); b.set(p.x, p.r.lo + 0.02, p.z); this.span(p.top, a, b); p.low.visible = false; }
  dispose() { this.scene.remove(this.group); this.line.dispose(); this.hook.dispose(); this.cord.dispose(); this.steel.dispose(); }
}
