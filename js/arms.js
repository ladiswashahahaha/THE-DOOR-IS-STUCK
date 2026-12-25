// Your own arms: the sleeves and hands of the same person everyone else sees, bent to reach the gun in front of the camera.
import * as THREE from 'three';
import { cloneRig } from 'three';
import { Body, J, LIMB, Q, SIDES, V, handTurn, wristFor } from './body.js';

const  ROUND = new THREE.Quaternion(0, 1, 0, 0), CUT = new WeakMap(), q1 = Q();
/** Only the triangles that belong to an arm. */
function sleeves(mesh) {
  let g = CUT.get(mesh.geometry); if (g) return g; const src = mesh.geometry, arm = mesh.skeleton.bones.map((b) => /^[LR](UpperArm|Forearm|Hand|Finger)/.test(b.name)), { skinIndex: S, skinWeight: W } = src.attributes, on = new Uint8Array(S.count), index = [];
  for (let i = 0; i < S.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (arm[S.getComponent(i, k)]) w += W.getComponent(i, k); on[i] = w > 0.2 ? 1 : 0; }
  for (let i = 0; i < src.index.count; i += 3) { const a = src.index.getX(i), b = src.index.getX(i + 1), c = src.index.getX(i + 2); if (on[a] && on[b] && on[c]) index.push(a, b, c); }
  // when a shoulder has to come forward, the sleeve gets longer evenly from the elbow back, instead of tearing or smearing at one end: a bone no arm needs (the thigh) holds the far end
  const I = S.clone(), U = new THREE.BufferAttribute(new Float32Array(S.count * 4), 4), bone = (n) => mesh.skeleton.bones.findIndex((b) => b.name.replace(/_\d+$/, '') === n), P = src.attributes.position, p = V();
  const ends = Object.fromEntries(SIDES.map((k) => [k, { up: bone(k + 'UpperArm'), far: bone(k + 'Thigh') }]));
  for (let i = 0; i < S.count; i++) {
    const slots = [0, 1, 2, 3].map((k) => [S.getComponent(i, k), W.getComponent(i, k)]), best = slots.filter(([b]) => arm[b]).sort((a, b) => b[1] - a[1])[0]; if (!on[i] || !best) continue;
    const side = mesh.skeleton.bones[best[0]].name[0], E = ends[side], [l] = LIMB['arm' + side], t = Math.max(0, Math.min(1, p.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[E.up]).dot(l.dir) / l.len)); let sum = 0;
    const rest = slots.filter(([b, w]) => { if (arm[b] && b !== E.up) return w > 0; sum += w; return false; }).sort((a, b) => b[1] - a[1]).slice(0, 2), all = [...rest, [E.up, sum * t], [E.far, sum * (1 - t)]], total = all.reduce((a, [, w]) => a + w, 0) || 1;
    for (let k = 0; k < 4; k++) { I.setComponent(i, k, all[k]?.[0] ?? 0); U.setComponent(i, k, (all[k]?.[1] ?? 0) / total); }
  }
  g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(src.attributes)) g.setAttribute(n, a); g.setAttribute('skinIndex', I); g.setAttribute('skinWeight', U); g.setIndex(index); CUT.set(src, g); return g;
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
      B.reach('arm', s, wrist, V(n * (0.35 + out), -1, -0.25)); B.hand(s, this.turn[s]); const g = grasps[s]; B.grasp(s, g[0], g[1], g[2]);
      // the far end of the sleeve: where the shoulder really is
      const turn = B.q[s + 'UpperArm'], end = B.p[s + 'UpperArm'].clone().addScaledVector(B.slide[s + 'UpperArm'], -1.1), far = B.bones[s + 'Thigh']; far.position.copy(J[s + 'Thigh']).sub(J[s + 'UpperArm']).applyQuaternion(turn).add(end).sub(J.Pelvis); far.quaternion.copy(turn);
    }
  }
}
