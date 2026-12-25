// Your own arms: the sleeves and hands of the same person everyone else sees, bent to reach the gun in front of the camera.
import * as THREE from 'three';
import { cloneRig } from 'three';
import { Body, J, LIMB, Q, SIDES, V, clamp, handTurn, wristFor } from './body.js';

const  ROUND = new THREE.Quaternion(0, 1, 0, 0), CUT = new WeakMap(), q1 = Q();
/** Only the triangles that belong to an arm. */
function sleeves(mesh) {
  let g = CUT.get(mesh.geometry); if (g) return g; const src = mesh.geometry, arm = mesh.skeleton.bones.map((b) => /^[LR](UpperArm|Forearm|Hand|Finger)/.test(b.name)), { skinIndex: S, skinWeight: W } = src.attributes, on = new Uint8Array(S.count), index = [];
  for (let i = 0; i < S.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (arm[S.getComponent(i, k)]) w += W.getComponent(i, k); on[i] = w > 0.35 ? 1 : 0; }
  for (let i = 0; i < src.index.count; i += 3) { const a = src.index.getX(i), b = src.index.getX(i + 1), c = src.index.getX(i + 2); if (on[a] && on[b] && on[c]) index.push(a, b, c); }
  // When a hand goes further than an arm can, the shoulder comes along. The cloth is shared out along the upper arm between
  // where the shoulder belongs (the collar bone's place, which nothing else here needs) and where the arm is, so a sleeve gets a
  // little longer all over and its end never comes into view.
  const names = mesh.skeleton.bones.map((b) => b.name.replace(/_\d+$/, '')), index4 = new Uint16Array(S.count * 4), w4 = new Float32Array(S.count * 4), P = src.attributes.position, v = V();
  const sides = Object.fromEntries(SIDES.map((s) => { const up = names.indexOf(s + 'UpperArm'); return [s, { up, collar: names.indexOf(s + 'Clavicle'), to: new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[up], mesh.bindMatrix), ...LIMB['arm' + s][0] }]; }));
  for (let i = 0; i < S.count; i++) {
    if (!on[i]) continue; const parts = new Map(); let side = null, rest = 0;
    for (let k = 0; k < 4; k++) { const b = S.getComponent(i, k), w = W.getComponent(i, k); if (!w) continue; if (arm[b]) { side ??= sides[names[b][0]]; parts.set(b, (parts.get(b) ?? 0) + w); } else rest += w; }
    const upper = (parts.get(side.up) ?? 0) + rest, along = clamp(v.fromBufferAttribute(P, i).applyMatrix4(side.to).dot(side.dir) / side.len, 0, 1); parts.set(side.up, upper * along); parts.set(side.collar, upper * (1 - along));
    const list = [...parts].sort((a, b) => b[1] - a[1]).slice(0, 4), all = list.reduce((t, q) => t + q[1], 0); list.forEach(([b, w], k) => { index4[i * 4 + k] = b; w4[i * 4 + k] = w / all; });
  }
  g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(src.attributes)) g.setAttribute(n, a); g.setAttribute('skinIndex', new THREE.BufferAttribute(index4, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w4, 4)); g.setIndex(index); CUT.set(src, g); return g;
}
export class Arms {
  constructor(model) {
    const rig = cloneRig(model); this.group = new THREE.Group(); this.group.add(rig); this.group.quaternion.copy(ROUND); this.look(0); const spare = [];
    rig.traverse((o) => { if (!o.isMesh) return; if (o.name.endsWith('visor')) spare.push(o); else o.geometry = sleeves(o); }); for (const o of spare) o.removeFromParent();
    this.body = new Body(rig); this.body.slide = { LUpperArm: V(), RUpperArm: V() }; this.at = { L: V(), R: V() }; this.turn = { L: Q(), R: Q() };
  }
  /** down: how far the camera is tipped towards the floor. The shoulders stay where they are, so from its side they go up and back. */
  look(down, kneel = 0) { this.low = 1.57 - down * 0.05 - kneel * 0.02; this.behind = 0.13 + down * 0.02 + kneel * 0.1; this.group.position.set(0, -this.low, this.behind); }
  /** Where a palm goes, which way the fingers point and where the thumb is, as seen from the camera. */
  put(s, palm, fingers, thumb) { const m = (v) => V(-v.x, v.y, -v.z); this.at[s].set(-palm.x, palm.y + this.low, this.behind - palm.z); this.turn[s].copy(handTurn(s, m(fingers), m(thumb))); }
  pose(grasps, out = 0) {
    const B = this.body, up = q1.identity(); for (const s of SIDES) B.slide[s + 'UpperArm'].set(0, 0, 0); B.trunk(J.Pelvis, up, up, up);
    for (const s of SIDES) {
      const n = s === 'L' ? 1 : -1, wrist = wristFor(s, this.at[s], this.turn[s]), from = B.p[s + 'UpperArm'], d = wrist.clone().sub(from), l = d.length(), [a, b] = LIMB['arm' + s], most = (a.len + b.len) * 0.93; // a shoulder comes forward when the hand has to go further than the arm is long
      if (l > most) { B.slide[s + 'UpperArm'].copy(d).multiplyScalar((l - most) / l); B.turn(s + 'UpperArm', up); }
      B.reach('arm', s, wrist, V(n * (0.35 + out), -1, -0.25)); B.hand(s, this.turn[s]); const g = grasps[s]; B.grasp(s, g[0], g[1], g[2]); this.collar(s);
    }
  }
  /** Puts the collar bone where the sleeve's upper end belongs, turned like the upper arm, and leaves the arm itself alone. */
  collar(s) {
    const B = this.body, A = s + 'UpperArm', C = s + 'Clavicle', turn = B.q[A], back = turn.clone().invert(), top = J[A].clone().sub(J[C]), collar = B.bones[C], arm = B.bones[A], at = J[A].clone().sub(top.applyQuaternion(turn));
    collar.position.copy(at).sub(B.p.Spine2); collar.quaternion.copy(turn); arm.position.copy(B.p[A]).sub(at).applyQuaternion(back); arm.quaternion.identity();
  }
}
