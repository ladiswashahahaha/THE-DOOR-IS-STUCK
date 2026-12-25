// Draws the targets of the shooting range (see range.js for what they do): plywood people on a steel foot, and their holes.
import * as THREE from 'three';

const N = 60, TALL = 1.36, WIDE = 0.62, LOW = 0.44; // the picture starts this far above the floor
/** The picture on a target. */
function face(kind) {
  const c = document.createElement('canvas'), H = 704, W = Math.round((H * WIDE) / TALL); c.width = W; c.height = H; const g = c.getContext('2d'), k = H / TALL, X = (u) => W / 2 + u * k, Y = (v) => H - (v - LOW) * k;
  const shape = (grow) => { g.beginPath(); g.ellipse(X(0), Y(1.62), (0.115 + grow) * k, (0.14 + grow) * k, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(X(-0.07 - grow), Y(1.56)); g.lineTo(X(0.07 + grow), Y(1.56)); g.lineTo(X(0.08 + grow), Y(1.45)); g.quadraticCurveTo(X(0.235 + grow), Y(1.43 + grow), X(0.235 + grow), Y(1.28)); g.lineTo(X(0.2 + grow), Y(0.48)); g.lineTo(X(-0.2 - grow), Y(0.48)); g.lineTo(X(-0.235 - grow), Y(1.28)); g.quadraticCurveTo(X(-0.235 - grow), Y(1.43 + grow), X(-0.08 - grow), Y(1.45)); g.fill();
    if (kind === 'friend') for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * 0.19), Y(1.4)); g.lineTo(X(s * (0.29 + grow)), Y(1.3)); g.lineTo(X(s * (0.29 + grow)), Y(1.66 + grow)); g.lineTo(X(s * (0.23 - grow)), Y(1.66 + grow)); g.lineTo(X(s * (0.23 - grow)), Y(1.36)); g.fill(); g.beginPath(); g.arc(X(s * 0.255), Y(1.7), (0.045 + grow) * k, 0, 7); g.fill(); } };
  g.fillStyle = kind === 'steel' ? '#b9bdc0' : '#c9b48c'; shape(0.018); g.fillStyle = kind === 'steel' ? '#d8d9d6' : kind === 'friend' ? '#dfe5e8' : '#2b2f33'; shape(0);
  if (kind === 'friend') { g.fillStyle = '#4f7f9e'; g.fillRect(X(-0.19), Y(1.28), 0.38 * k, 0.72 * k); g.fillStyle = '#c99a78'; g.beginPath(); g.ellipse(X(0), Y(1.61), 0.085 * k, 0.11 * k, 0, 0, 7); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.arc(X(s * 0.255), Y(1.7), 0.045 * k, 0, 7); g.fill(); } }
  else { g.strokeStyle = kind === 'steel' ? '#a23a2a' : '#e8e2d2'; g.lineWidth = 3; for (const r of [0.06, 0.12, 0.18]) { g.beginPath(); g.ellipse(X(0), Y(1.16), r * k, r * 1.25 * k, 0, 0, 7); g.stroke(); } g.beginPath(); g.ellipse(X(0), Y(1.62), 0.05 * k, 0.065 * k, 0, 0, 7); g.stroke(); }
  g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 700; i++) { g.globalAlpha = 0.05; g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect((i * 97.3) % W, (i * 53.7) % H, 2 + (i % 9), 1 + (i % 23)); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const kept = {};
export class Targets {
  constructor(scene, mats, match) {
    Object.assign(this, { scene, match, group: new THREE.Group(), list: new Map() }); scene.add(this.group); this.mats = mats;
    const g = (this.shapes = { board: new THREE.BoxGeometry(WIDE, TALL, 0.018).translate(0, LOW + TALL / 2, 0), stick: new THREE.BoxGeometry(0.05, 0.6, 0.02).translate(0, 0.32, -0.02), foot: new THREE.BoxGeometry(0.44, 0.05, 0.34).translate(0, 0.025, 0), hole: new THREE.CircleGeometry(1, 10) }); void g;
    for (const t of match.targets) this.make(t);
  }
  look(kind) { return (kept[kind] ??= this.mats.lit(new THREE.MeshStandardMaterial({ map: face(kind), alphaTest: 0.5, roughness: kind === 'steel' ? 0.45 : 0.9, metalness: 0 }))); }
  make(t) {
    const S = this.shapes, root = new THREE.Group(), hinge = new THREE.Group(), steel = this.mats.get('gunmetal'), mesh = (g, m, to) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; }; mesh(S.foot, steel, root); mesh(S.stick, steel, hinge); mesh(S.board, this.look(t.friend ? 'friend' : t.kind), hinge);
    const holes = new THREE.InstancedMesh(S.hole, (kept.hole ??= new THREE.MeshBasicMaterial({ color: 0x0a0908 })), N), splash = (kept.splash ??= new THREE.MeshBasicMaterial({ color: 0x55585a })); if (t.kind === 'steel') holes.material = splash; holes.count = 0; holes.frustumCulled = false; holes.position.z = 0.0105; hinge.add(holes);
    hinge.position.y = 0.05; root.add(hinge); root.rotation.y = t.yaw; this.group.add(root); this.list.set(t, { root, hinge, holes, n: 0, swing: 0 });
    if (t.run) { const rail = mesh(new THREE.BoxGeometry(0.07, 0.03, t.run[1] - t.run[0] + 0.8), steel, this.group); rail.position.set(t.x, 0.015, (t.run[0] + t.run[1]) / 2); }
  }
  draw() {
    const m = new THREE.Matrix4(); for (const [t, p] of this.list) {
      p.root.position.set(t.x, t.y, t.z); const k = t.lift * t.lift * (3 - 2 * t.lift); p.hinge.rotation.x = -(1 - k) * 1.52;
      if (p.n !== t.hits.length) { p.n = t.hits.length; const r = t.kind === 'steel' ? 0.013 : 0.0065; t.hits.forEach((h, i) => { m.makeScale(r, r, 1); m.setPosition(h.u, h.v - 0.05, 0); p.holes.setMatrixAt(i, m); }); p.holes.count = t.hits.length; p.holes.instanceMatrix.needsUpdate = true; }
    }
  }
  dispose() { this.scene.remove(this.group); for (const p of this.list.values()) p.holes.dispose(); for (const g of Object.values(this.shapes)) g.dispose(); }
}
