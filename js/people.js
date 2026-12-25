// Draws the ten people: one skinned body each, legs that step where the ground is, and a gun held to the shoulder.
import * as THREE from 'three';
import { cloneRig } from 'three';

const HIP = 0.9, L1 = Math.hypot(0.38, 0.03), L2 = Math.hypot(0.45, 0.06), REST1 = Math.atan2(0.03, 0.38), REST2 = -Math.atan2(0.06, 0.45), ANKLE = 0.07;
const mix = (a, b, t) => a + (b - a) * t, gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function gunModel(models, id, mag = true) {
  const g = new THREE.Group(); for (const n of ['gun_' + id, ...(mag ? ['mag_' + id] : [])]) { const m = models[n].clone(true); m.name = n; g.add(m); } return g;
}
export class People {
  constructor(scene, models, match) {
    Object.assign(this, { scene, models, match, group: new THREE.Group(), list: new Map() }); scene.add(this.group);
    for (const f of match.fighters) {
      const rig = cloneRig(models[f.team === 'attack' ? 'attacker' : 'defender']), bones = {}, root = new THREE.Group(); root.add(rig); this.group.add(root);
      rig.traverse((o) => { if (o.isBone) { bones[o.name.replace(/_\d+$/, '')] = o; o.userData.rest = o.position.clone(); } if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } });
      const hold = new THREE.Group(); bones.spine.add(hold); hold.position.set(-0.085, 1.4 - 1.05, 0.03); hold.rotation.set(0, Math.PI - 0.05, 0); // the armature looks towards +z, the guns towards -z
      const guns = f.guns.map((g) => { const m = gunModel(models, g.id); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); hold.add(m); return m; });
      this.list.set(f, { f, root, bones, guns, walk: Math.random() * 6, turn: f.yaw, fall: 0, side: Math.random() < 0.5 ? 1 : -1, kick: 0, low: 0, x: f.x, z: f.z, vx: 0, vz: 0 });
    }
  }
  kick(f) { const p = this.list.get(f); if (p) p.kick = 1; }
  draw(dt, camera) {
    for (const p of this.list.values()) {
      const { f, root, bones: b } = p, hide = f === this.hidden || Math.hypot(f.x - camera.position.x, f.z - camera.position.z) > 60;
      p.guns.forEach((g, k) => { g.visible = k === f.gun; });
      root.visible = !hide; if (hide) continue;
      if (!f.alive) { p.fall = Math.min(1, p.fall + dt / 0.75); if (p.fall >= 1 && p.still) continue; if (p.fall >= 1) p.still = true; }
      const c = Math.cos(f.yaw), s = Math.sin(f.yaw), speed = f.alive ? Math.hypot(f.vx, f.vz) : 0, k = 1 - Math.exp(-10 * dt);
      p.vx = mix(p.vx, f.vx, k); p.vz = mix(p.vz, f.vz, k); p.low = mix(p.low, f.low, 1 - Math.exp(-14 * dt)); p.kick *= Math.exp(-14 * dt);
      const right = p.vx * c - p.vz * s, ahead = -(p.vx * s + p.vz * c), pace = Math.hypot(right, ahead);
      // hips turn towards where it walks, the chest stays on the target
      let hips = pace > 0.4 ? Math.atan2(right, Math.abs(ahead) < 0.2 ? 0.2 : ahead) : 0; if (Math.abs(hips) > Math.PI / 2) hips -= Math.sign(hips) * Math.PI; hips = Math.max(-0.7, Math.min(0.7, hips)) * Math.min(1, pace);
      p.turn += gap(p.turn, f.yaw - hips) * (1 - Math.exp(-9 * dt)); if (Math.abs(gap(p.turn, f.yaw)) > 0.95) p.turn = f.yaw - Math.sign(gap(p.turn, f.yaw)) * 0.95;
      const back = ahead < -0.2 ? -1 : 1, stride = Math.min(1, pace / 4.5); p.walk += (pace * dt * mix(4.6, 3.1, stride)) * back;
      root.position.set(f.x, f.y, f.z); root.rotation.set(0, p.turn + Math.PI, 0);
      const low = p.low, bob = Math.abs(Math.sin(p.walk)) * 0.035 * Math.min(1, pace / 2), drop = low * 0.43 + 0.035 + bob * -1 + (f.vault ? 0.1 : 0);
      b.pelvis.position.y = b.pelvis.userData.rest.y - drop; b.pelvis.position.z = b.pelvis.userData.rest.z - low * 0.12;
      const twist = gap(p.turn, f.yaw), run = f.running ? 0.22 : 0;
      b.pelvis.rotation.set(0, 0, 0); b.spine.rotation.order = 'YXZ'; b.spine.rotation.set(-f.pitch * 0.75 + low * 0.18 + run + 0.02 - p.kick * 0.035, twist, f.lean * 0.42); b.head.rotation.set(-f.pitch * 0.2 - low * 0.1 - run, 0, -f.lean * 0.12);
      b.armL.rotation.set(f.reload > 0 ? 0.5 + Math.sin(f.reload * 7) * 0.22 : 0, 0, f.reload > 0 ? 0.15 : 0); if (f.busy) b.armL.rotation.x = Math.sin(this.match.time * 9) * 0.12 - 0.1; if (f.melee > 0.35) b.spine.rotation.y += Math.sin((0.75 - f.melee) * 8) * 0.5;
      for (const [side, sign] of [['L', 1], ['R', -1]]) {
        const w = p.walk + (sign > 0 ? 0 : Math.PI), len = 0.16 + 0.34 * stride, on = Math.min(1, pace / 0.8);
        const z = (Math.cos(w) * len * back * on) * back + (1 - on) * (sign > 0 ? 0.13 : -0.1) * (1 + low) + low * 0.06, y = ANKLE + Math.max(0, -Math.sin(w) * back) * (0.09 + 0.16 * stride) * on + (f.vault ? 0.35 : 0) + (f.melee > 0.35 && sign < 0 ? 0.4 : 0);
        this.leg(b['thigh' + side], b['shin' + side], HIP - drop - y, z + low * 0.12 + (f.melee > 0.35 && sign < 0 ? 0.55 : 0)); b['thigh' + side].rotation.z = sign * (0.02 + low * 0.2);
      }
      if (!f.alive) this.drop(p);
    }
  }
  /** Bends a leg so the foot ends up `down` below the hip and `ahead` in front of it. */
  leg(thigh, shin, down, ahead) {
    const d = Math.min(L1 + L2 - 0.004, Math.max(0.2, Math.hypot(down, ahead))), dir = Math.atan2(ahead, down), a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)))), k = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
    const t = dir + a, sh = t - (Math.PI - k); // angles forward from straight down
    thigh.rotation.x = -(t - REST1); shin.rotation.x = -(sh - REST2) - thigh.rotation.x;
  }
  drop(p) {
    const t = p.fall, k = t * t * (3 - 2 * t), b = p.bones, s = p.side;
    p.root.rotation.order = 'YXZ'; p.root.rotation.x = -k * 1.5; p.root.rotation.z = s * k * 0.25; p.root.position.y = Math.sin(k * Math.PI) * 0.03 + k * 0.17;
    b.pelvis.position.y = b.pelvis.userData.rest.y - Math.sin(k * Math.PI) * 0.4; const buckle = Math.sin(k * Math.PI) * 1.1;
    b.thighL.rotation.x = -0.2 * k - buckle * 0.8; b.shinL.rotation.x = 0.55 * k + buckle; b.thighR.rotation.x = -0.45 * k - buckle * 0.7; b.shinR.rotation.x = 0.9 * k + buckle; b.thighL.rotation.z = 0.18 * k; b.thighR.rotation.z = -0.25 * k;
    b.spine.rotation.set(0.1 * k, s * 0.3 * k, s * 0.15 * k); b.head.rotation.set(-0.15 * k, s * 0.5 * k, 0); b.armL.rotation.set(0.5 * k, 0, 0.9 * k);
  }
  dispose() { this.scene.remove(this.group); }
}
