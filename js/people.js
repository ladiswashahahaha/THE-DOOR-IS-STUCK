// Draws the ten people. Legs, hips and backs move as recorded people do (body.js); feet stay where they were put down, arms
// reach for wherever the gun is, bodies give a little when hit, and whoever goes down falls like a body falls.
import * as THREE from 'three';
import { cloneRig } from 'three';
import { FIT, PLACES, boltAt, crane, opens, fused, handFrame, lineOf } from './gear.js';
import { GUNS } from './ops.js';
import { BODY, weak, blow, bolting, heldAt, loading, swapping, tossing, work, propped, ramming } from './acts.js';
import { Body, J, Q, SIDES, V, breath, clamp, euler as e, gap, handTurn, lay, mix, smooth, stride, wristFor } from './body.js';

const UP = V(0, 1, 0), ANKLE = 0.1, LEG = 0.795, m1 = new THREE.Matrix4(), t1 = V(), t2 = V(), q1 = Q(), q2 = Q(), NONE = Q();
const ROUND = new THREE.Quaternion(0, 1, 0, 0); // a grenade is held with its ring towards the hand that pulls it
const LOOKS = { attack: ['attack1', 'attack2', 'attack1', 'attack2', 'attack1'], defend: ['defend1', 'defend2', 'defend3', 'defend2', 'defend1'] };
// in the gun's own space: the middle of each palm, where the fingers point, and where the thumb is
export const HOLD = {
  R: { at: V(0.006, -0.088, -0.282), f: V(-0.1, -0.34, -0.93), side: V(0, 0.94, -0.34) },
  L: { at: V(-0.004, -0.052, -0.565), f: V(0.8, 0.16, -0.58), side: V(-0.35, 0.25, -0.9) }, Lside: { at: V(-0.008, -0.052, -0.565), f: V(0.42, -0.22, -0.88), side: V(0.1, 0.95, -0.25) },
};
export const holdOf = (h, id) => (h === 'L' && GUNS[id].slot === 'side' && !FIT[id].fore ? HOLD.Lside : HOLD[h]);

const CUT = new WeakMap();
/** The same person with the triangles sorted: arms, then body and legs, then the shoulders, then the head. Your own camera hangs on the
    chest, so it is shown the middle only (its arms are the ones that hold the gun, hands.js), and the light sees the head too. */
function sorted(mesh) {
  let g = CUT.get(mesh.geometry); if (g) return g; const src = mesh.geometry, part = mesh.skeleton.bones.map((b) => (/^(Neck|Head)/.test(b.name) ? 2 : /^[LR](UpperArm|Forearm|Hand|Finger)/.test(b.name) ? 1 : 0)), { skinIndex: S, skinWeight: W } = src.attributes, of = new Uint8Array(S.count), lists = [[], [], [], []];
  for (let i = 0; i < S.count; i++) { const w = [0, 0, 0]; for (let k = 0; k < 4; k++) w[part[S.getComponent(i, k)]] += W.getComponent(i, k); of[i] = w[2] > 0.4 ? 3 : w[1] > 0.5 ? 0 : 1; }
  // what sticks up round the neck, such as a collar or the wire of a radio, hangs right in front of that camera when you lie down
  const at = V(); for (let i = 0; i < S.count; i++) if (of[i] === 1) { const b = S.getX(i); if (at.fromBufferAttribute(src.attributes.position, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[b]).y + (J[mesh.skeleton.bones[b].name.replace(/_\d+$/, '')]?.y ?? 0) > 1.35) of[i] = 2; }
  const all = /visor|helmet/.test(mesh.name) ? 3 : -1; for (let i = 0; i < src.index.count; i += 3) { const t = [0, 1, 2].map((k) => src.index.getX(i + k)), [a, b, c] = t.map((k) => of[k]); lists[all > 0 ? all : Math.min(a, b, c) && Math.max(a, b, c)].push(...t); }
  g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(src.attributes)) g.setAttribute(n, a); g.setIndex(lists.flat()); g.userData = { arms: lists[0].length, body: lists[1].length, top: lists[2].length }; CUT.set(src, g); return g;
}
const NOTHING = () => {};
export class People {
  constructor(scene, models, match) {
    Object.assign(this, { scene, models, match, group: new THREE.Group(), list: new Map() }); scene.add(this.group); const count = { attack: 0, defend: 0 };
    for (const f of match.fighters) {
      const side = f.team === 'attack' ? 'attack' : 'defend', civil = f.team === 'civil', look = civil ? 'hostage' : LOOKS[side][count[side]++ % 5], rig = cloneRig(models[look]), about = new THREE.Sphere(V(0, 0.9, 0), 2), root = new THREE.Group(), body = new Body(rig); root.add(rig); this.group.add(root);
      rig.traverse((o) => { if (o.isMesh) { o.boundingSphere = about; o.castShadow = !o.name.endsWith('visor'); o.receiveShadow = true; } });
      const guns = f.guns.map((g) => { const m = fused(models, g); root.add(m); return m; });
      const p = { f, look, about, root, body, guns, turn: f.yaw, phase: Math.random(), low: 0, flat: 0, vx: 0, vz: 0, raise: 0.5, run: 0, kick: 0, away: 0, go: 0, flinch: { x: 0, z: 0, vx: 0, vz: 0 }, feet: {}, seed: Math.random() * 50, pushed: null, rag: null, wasYaw: f.yaw, rope: 0 };
      for (const s of SIDES) p.feet[s] = { ...this.rest(p, s, f.yaw), yaw: f.yaw, h: 0, rot: Q(), toes: Q(), off: { x: 0, z: 0 }, from: null, t: 1, was: null };
      this.list.set(f, p);
    }
  }
  kick(f) { const p = this.list.get(f); if (p) { p.kick = 1; p.raise = Math.max(p.raise, 0.8); } }
  /** Your own body, seen from the camera on its chest. The shadow has the head on as well; the arms and gun in it are your real ones. */
  own(p, on) {
    if (!!p.own === on) return; p.own = on;
    p.body.rig.traverse((o) => {
      if (!o.isMesh) return; o.userData.whole ??= o.geometry; o.geometry = on ? sorted(o) : o.userData.whole; if (!on) { o.onBeforeRender = o.onBeforeShadow = NOTHING; return; }
      const g = o.geometry, n = g.userData; o.onBeforeRender = () => (p.f.alive ? g.setDrawRange(n.arms, n.body + (p.f.flat > 0.35 ? 0 : n.top)) : p.rag?.t > 1.2 ? g.setDrawRange(0, n.arms + n.body + n.top) : g.setDrawRange(n.arms, n.body)); o.onBeforeShadow = (r, q, c, light) => (light.userData.own ? g.setDrawRange(0, 0) : g.setDrawRange(p.f.alive ? n.arms : 0, Infinity));
    });
  }
  /** Puts your own body where a body with that camera on its chest would be: right behind it, never in it. */
  wear(p, dt, camera) {
    const { f, root, body: B } = p, e = camera.position, c = Math.cos(f.yaw), s = Math.sin(f.yaw); t1.set(0, 0.1, 0.2 + 0.14 * p.flat).applyQuaternion(B.q.Spine2).add(B.p.Spine2).applyMatrix4(root.matrix.compose(root.position, root.quaternion, root.scale)); const x = e.x - t1.x, z = e.z - t1.z, side = x * c - z * s, ahead = -(x * s + z * c), k = p.worn ? 1 - Math.exp(-14 * dt) : 1, w = (p.worn ??= { side: 0, ahead: 0 });
    w.side += (side - w.side) * k; w.ahead += (ahead - w.ahead) * k; root.position.x += w.side * c - w.ahead * s; root.position.z += -w.side * s - w.ahead * c;
  }
  /** Somebody was hit, from this direction. */
  hit(f, dir, n = 30, head = false) { const p = this.list.get(f); if (!p || !dir) return; const k = Math.min(1.1, 0.4 + n / 80), c = Math.cos(f.yaw), s = Math.sin(f.yaw); p.flinch.vx += -(dir.x * s + dir.z * c) * k * 3.4; p.flinch.vz += (dir.x * c - dir.z * s) * k * 3; p.pushed = { x: dir.x * k, z: dir.z * k, head }; }
  ground(x, z, y) { return this.match.world.floorAt?.(x, z, y) ?? y; }
  /** Where a foot belongs when standing still: the left one ahead, and on one knee when crouched. */
  rest(p, s, yaw) { const { f } = p, k = s === 'L' ? 1 : -1, low = p.low ?? 0, side = -k * (0.13 + low * 0.02), ahead = k > 0 ? 0.13 + low * 0.16 : -0.13 - low * 0.27; return { x: f.x + Math.cos(yaw) * side - Math.sin(yaw) * ahead, z: f.z - Math.sin(yaw) * side - Math.cos(yaw) * ahead }; }

  walk(p, dt, speed) {
    const { f, feet } = p, moving = speed > 0.25 && !f.vault && !f.rope, c = Math.cos(f.yaw), s = Math.sin(f.yaw), right = p.vx * c - p.vz * s, ahead = -(p.vx * s + p.vz * c);
    let hips = moving ? Math.atan2(right, Math.abs(ahead) < 0.25 ? 0.25 : ahead) : 0; if (Math.abs(hips) > Math.PI / 2) hips -= Math.sign(hips) * Math.PI; hips = clamp(hips, -0.8, 0.8);
    const want = f.yaw - hips - 0.35 * (1 - Math.min(1, speed / 2)); if (!f.rope) { const off = Math.abs(gap(p.turn, want)); p.turn += gap(p.turn, want) * (1 - Math.exp(-(moving ? 8 : off > 0.6 || p.turning ? 8 : 0) * dt)); p.turning = off > 0.06 && (p.turning || off > 0.6); if (Math.abs(gap(p.turn, f.yaw)) > 1.15) p.turn = f.yaw - Math.sign(gap(p.turn, f.yaw)) * 1.15; }
    p.go = mix(p.go, moving ? 1 : 0, 1 - Math.exp(-(moving ? 9 : 7) * dt)); const T = Math.cos(p.turn), S = Math.sin(p.turn), lie = p.flat > 0.5;
    if (moving && !lie) {
      const gait = f.running ? Math.max(2.4, speed) : Math.min(speed * 0.62 + 0.28, 2.15) * (1 - p.low * 0.25), G = (p.gait = stride(gait, p.phase, p.gait)), pace = gait, stretch = clamp(speed / pace, 0.45, 1.22), long = G.long * stretch;
      let x = -(p.vx * T - p.vz * S) / speed, z = -(p.vx * S + p.vz * T) / speed; const back = z < -0.15 ? -1 : 1; x *= back; z *= back; p.phase = (p.phase + (back * speed * dt) / long + 1) % 1; p.slant = Math.atan2(x, z);
      for (const side of SIDES) {
        const F = feet[side], g = G[side], b = (side === 'L' ? 1 : -1) * (0.095 + 0.05 * Math.abs(x) + 0.03 * p.low), dz = g.at.z * stretch, dx = g.at.x * 0.9 - b * 0.9, lx = b + x * dz + z * dx, lz = z * dz - x * dx; // the same step, slanted towards where they go
        const wx = f.x - T * lx - S * lz, wz = f.z + S * lx - T * lz, down = g.at.y < 0.128; if (F.t < 1 || !F.live) { F.off.x = F.x - wx; F.off.z = F.z - wz; F.t = 1; F.live = true; }
        if (down && F.was) { F.off.x += F.was.x - wx; F.off.z += F.was.z - wz; const l = Math.hypot(F.off.x, F.off.z); if (l > 0.14) { F.off.x *= 0.14 / l; F.off.z *= 0.14 / l; } } else { const k = Math.exp(-11 * dt); F.off.x *= k; F.off.z *= k; }
        F.was = down ? { x: wx, z: wz } : null; F.x = wx + F.off.x; F.z = wz + F.off.z; F.yaw += gap(F.yaw, p.turn + p.slant * 0.35) * (1 - Math.exp(-(down ? 4 : 16) * dt)); F.h = mix(F.h, (g.at.y - ANKLE) * (1 - p.low * 0.25), 1 - Math.exp(-30 * dt)); const kq = 1 - Math.exp(-26 * dt); F.rot.slerp(q1.copy(NONE).slerp(g.turn, Math.min(1, 0.5 + stretch * 0.5)), kq); F.toes.slerp(g.toes, kq); F.step = null;
      }
      p.settled = false; return { right, ahead };
    }
    for (const side of SIDES) { // standing: a foot steps when it is too far from where it belongs
      const F = feet[side], r = this.rest(p, side, p.turn), other = feet[side === 'L' ? 'R' : 'L']; if (F.live) { F.live = false; F.was = null; F.t = F.h > 0.03 ? 0 : 1; F.from = { x: F.x, z: F.z, h: F.h, yaw: F.yaw }; }
      const err = Math.hypot(F.x - r.x, F.z - r.z) + Math.abs(gap(F.yaw, p.turn)) * 0.22, heel = side === 'R' ? p.low * 1.15 : 0;
      if (F.t >= 1 && err > (p.settled ? 0.17 : 0.06) && other.t >= 1) { F.t = 0; F.from = { x: F.x, z: F.z, h: F.h, yaw: F.yaw }; }
      if (F.t < 1) { F.t = Math.min(1, F.t + dt / 0.3); const u = smooth(F.t), o = F.from; F.x = mix(o.x, r.x, u); F.z = mix(o.z, r.z, u); F.yaw = o.yaw + gap(o.yaw, p.turn) * u; F.h = Math.sin(Math.PI * F.t) * 0.06 + o.h * (1 - F.t) + heel * 0.06 * F.t; F.rot.slerp(e(Math.sin(Math.PI * F.t) * 0.35 + heel * F.t, 0, 0), 1 - Math.exp(-18 * dt)); }
      else { F.h += (heel * 0.06 - F.h) * (1 - Math.exp(-14 * dt)); F.rot.slerp(e(heel, 0, 0), 1 - Math.exp(-12 * dt)); }
      F.toes.slerp(e(-heel * 0.9, 0, 0), 1 - Math.exp(-14 * dt));
    }
    if (lie) p.phase = (p.phase + speed * 0.75 * dt) % 1; p.settled = feet.L.t >= 1 && feet.R.t >= 1; return { right, ahead };
  }
  draw(dt, camera) {
    for (const p of this.list.values()) {
      const { f, root } = p, mine = f === this.hidden, hide = Math.hypot(f.x - camera.position.x, f.z - camera.position.z) > 70; root.visible = !hide; this.own(p, mine);
      if (f.absent) { root.visible = false; p.rag = null; continue; } // not here yet (courses.js)
      p.guns.forEach((g, k) => { g.visible = !mine && f.team !== 'civil' && (f.alive || k === f.gun); });
      if (!f.alive) { if (p.shield) p.shield.visible = false; if (!p.rag) { p.rag = this.collapse(p); } this.fall(p, dt); if (f.bleeding) this.suffer(p, dt); root.visible = !hide; continue; }
      p.rag = null;
      this.stand(p, dt, hide); if (mine && !hide) this.wear(p, dt, camera); else p.worn = null;
    }
  }
  stand(p, dt, hide) {
    const { f, root, body: B } = p, k = 1 - Math.exp(-10 * dt), time = this.match.time + p.seed, went = p.last && dt > 0 ? { x: (f.x - p.last.x) / dt, z: (f.z - p.last.z) / dt } : { x: 0, z: 0 }, jump = Math.hypot(went.x, went.z) > 9; p.last = { x: f.x, z: f.z }; // how fast it really goes, also when it walks into a wall
    if (jump) for (const s of SIDES) Object.assign(p.feet[s], this.rest(p, s, p.turn), { from: null, t: 1, live: false, was: null }); p.vx = mix(p.vx, f.vault || jump ? 0 : went.x, k); p.vz = mix(p.vz, f.vault || jump ? 0 : went.z, k); p.low = mix(p.low, f.low, 1 - Math.exp(-11 * dt)); p.kick *= Math.exp(-16 * dt); p.flat = smooth(f.flat); if (f.flat > 0.3) p.turn += gap(p.turn, f.lie) * (1 - Math.exp(-12 * dt));
    const Ra = f.busy?.kind === 'ram' && f.busy.at ? ramming(f.busy.t) : null, K = f.kick, B0 = blow(K), boot = K?.style === 'boot', wind = B0.wind, thrust = B0.thrust; if (boot) p.turn += gap(p.turn, Math.atan2(K.n.x, K.n.z)) * k * 1.4;
    if (f.rope) p.turn += gap(p.turn, f.rope.axis === 'x' ? (f.rope.side > 0 ? 0 : Math.PI) : (f.rope.side * Math.PI) / 2) * k; p.rope = mix(p.rope, f.rope ? 1 : 0, 1 - Math.exp(-9 * dt));
    const speed = Math.hypot(p.vx, p.vz), { right, ahead } = this.walk(p, dt, speed); if (hide) return;
    p.run = mix(p.run, f.running ? 1 : 0, 1 - Math.exp(-7 * dt)); p.raise = mix(p.raise, f.ads > 0.4 || f.wait > 0 ? 1 : 0.3, 1 - Math.exp(-(f.ads > 0.4 ? 14 : 3.5) * dt)); p.away = mix(p.away, f.busy || f.team === 'civil' || (f.rope && f.ads < 0.3 && f.wait <= 0 && f.reload <= 0) ? 1 : 0, 1 - Math.exp(-9 * dt)); if (Ra) p.away = Math.max(p.away, Ra.up); p.ax = mix(p.ax ?? 0, right, 1 - Math.exp(-4 * dt)); p.az = mix(p.az ?? 0, ahead, 1 - Math.exp(-4 * dt));
    const fl = p.flinch; for (const a of ['x', 'z']) { fl['v' + a] += (-190 * fl[a] - 15 * fl['v' + a]) * dt; fl[a] = clamp(fl[a] + fl['v' + a] * dt, -0.6, 0.6); }
    root.position.set(f.x, f.y, f.z); root.rotation.set(0, p.turn + Math.PI, 0); root.updateMatrix(); const inv = m1.copy(root.matrix).invert().clone(), low = p.low, twist = gap(p.turn, f.yaw), go = p.go * (1 - p.flat), G = p.gait, A = (p.idle = breath(time, p.idle)), still = 1 - go;
    const accel = clamp((ahead - p.az) * 0.1, -0.16, 0.18), quick = Math.min(1, speed / 3.2) * go;
    // the hips: where the recording has them, lower for a crouch
    const at = V(A.hips.x * still + (G ? G.hips.x * go : 0), mix(J.Pelvis.y - 0.045 + A.hips.y, G ? G.hips.y - 0.035 : 0.86, go) - low * mix(0.42, 0.3, go) - (boot ? thrust * 0.03 + wind * 0.02 : 0), (G ? G.hips.z * go : 0) - low * 0.03 + (boot ? thrust * 0.12 - wind * 0.05 : thrust * 0.05)), feet = {};
    for (const s of SIDES) { const F = p.feet[s], g = this.ground(F.x, F.z, f.y) - f.y; feet[s] = { at: V(F.x, f.y + g + ANKLE + F.h, F.z).applyMatrix4(inv), yaw: gap(p.turn, F.yaw), rot: F.rot.clone() }; }
    const plant = (s) => { const w = t1.copy(feet[s].at).applyMatrix4(root.matrix); Object.assign(p.feet[s], { x: w.x, z: w.z, yaw: p.turn, h: 0, from: null, t: 1, live: false, was: null }); };
    if (Ra) { at.z += Ra.go * 0.1 + Ra.after * 0.1 - Ra.back * 0.13; at.y -= 0.05 + Ra.back * 0.05 + Ra.go * (1 - Ra.after) * 0.03; at.x -= Ra.back * 0.04; } // the hips start it
    if (f.lean && !f.rope && !f.vault && !boot) { const k = f.lean * (1 - p.flat) * (1 - go * 0.7), on = k > 0 ? 'R' : 'L', off = k > 0 ? 'L' : 'R', q = Math.abs(k); at.x -= k * 0.13; at.y -= q * 0.045; feet[on].at.x -= k * 0.12; feet[off].at.y += q * 0.05; feet[off].rot.multiply(e(q * 0.42, 0, 0)); } // the weight goes onto one leg, the other heel comes up
    if (f.vault) { const v = Math.min(1, f.vault.t), a = Math.sin(v * Math.PI); const lead = Math.sin(Math.min(1, v * 1.35) * Math.PI), trail = Math.sin(clamp(v * 1.35 - 0.35, 0, 1) * Math.PI); feet.R.at.set(-0.13, 0.1 + lead * 0.52, 0.06 + lead * 0.34); feet.L.at.set(0.15, 0.1 + trail * 0.42, 0.02 - 0.34 * lead * (1 - trail) - 0.1 * trail); feet.L.rot = e(a * 0.8, 0, 0); feet.R.rot = e(-lead * 0.2, 0, 0); at.y -= a * 0.18; if (f === this.hidden) { at.z -= 0.38 * a; at.y -= 0.1 * a; for (const s of SIDES) { feet[s].at.z -= 0.2 * a; feet[s].at.y -= 0.12 * a; } } /* your own knees stay out of your camera */ plant('L'); plant('R'); }
    if (f.rope) { // sitting in the rope, feet on the wall
      const r = f.rope, wall = Math.abs((r.axis === 'x' ? f.z : f.x) - r.face) - 0.1, t = (f.y + r.u) * 1.15, slide = smooth((-(r.v ?? 0) - 2.4) / 1.2), a = Math.sin(t * Math.PI * 2) * 0.13 * (1 - slide); at.set(0, 0.74, -0.2 - slide * 0.06 + Math.sin(time * 0.9) * 0.012);
      for (const s of SIDES) { const n = s === 'L' ? 1 : -1, lift = Math.max(0, Math.cos(t * Math.PI * 2) * n) * 0.05 * Math.min(1, Math.abs(r.v ?? 0)) * (1 - slide); feet[s].at.set(n * (0.16 + slide * 0.05), 0.42 + a * n + slide * 0.08, wall - lift); feet[s].rot = e(-1.12, 0, 0); feet[s].yaw = n * 0.14; plant(s); }
    }
    if (boot) { // the knee comes up to the chest, then the whole leg goes in, sole flat on what it hits; through it when it gives
      const gone = K.landed && K.wall.open ? 0.24 * smooth((K.t - 0.54) / 0.1) : 0, to = V(K.at.x + K.n.x * (0.09 - gone), K.at.y - 0.07 - gone * 0.8, K.at.z + K.n.z * (0.09 - gone)).applyMatrix4(inv), up = Math.max(wind, thrust);
      feet.R.at.lerp(t1.set(-0.12, 0.62, 0.16), up).lerp(to, thrust); feet.R.at.y += Math.sin(Math.min(1, thrust) * Math.PI) * 0.05; feet.R.rot.slerp(e(-0.35, 0, 0), up).slerp(e(-1.38, 0, 0), thrust); feet.R.yaw = mix(feet.R.yaw, 0, up); if (up > 0.6) plant('R'); p.feet.R.h = 0;
    }
    for (const s of SIDES) { const h = J[s + 'Thigh'], dx = feet[s].at.x - h.x - at.x, dz = feet[s].at.z - h.z - at.z, flat = Math.min(0.6, Math.hypot(dx, dz)), most = feet[s].at.y + Math.sqrt(LEG * LEG - flat * flat) + J.Pelvis.y - h.y; at.y = Math.min(at.y, most); }
    const pr = p.flat, crawl = Math.min(1, speed / 0.5); // lying down: hips on the floor behind the shoulders, legs apart, one knee up while crawling
    if (pr > 0.001) {
      const c1 = Math.sin(p.phase * 2 * Math.PI) * crawl; at.lerp(t1.set(c1 * 0.03, 0.15 + Math.sin(Math.min(1, pr) * Math.PI) * 0.1, -0.56), pr);
      for (const s of SIDES) { const n = s === 'L' ? 1 : -1, up = Math.max(0, c1 * n); feet[s].at.lerp(t1.set(n * (0.2 + up * 0.12), 0.09, -1.31 + up * 0.34), pr); feet[s].yaw = mix(feet[s].yaw, n * 0.9, pr); feet[s].rot.slerp(e(1.35, 0, 0), pr); if (pr > 0.5) plant(s); }
    }
    const part = (q, w) => q1.copy(NONE).slerp(q, w).clone(), rope = p.rope, tilt = (boot ? -0.75 * thrust + 0.1 * wind : 0.22 * thrust - 0.08 * wind) + (f.busy?.kneel ? 0.28 : 0) + (Ra ? 0.16 * Ra.up - Ra.back * 0.24 + Ra.go * 0.26 + Ra.after * 0.24 - Ra.hit * 0.14 - Ra.down * 0.2 : 0) + p.run * 0.2 + low * (p.own ? 0.14 : 0.42) - (p.own ? 0.09 * (1 - low) : 0) + (f.vault ? 0.4 * Math.sin(Math.PI * Math.min(1, f.vault.t)) : 0) + quick * 0.05 + accel + 0.07 - rope * 0.4, roll = f.lean * 0.34 + (f.vault ? -0.32 * Math.sin(Math.PI * Math.min(1, f.vault.t)) : 0), blade = -0.38 * (p.own ? 0.4 : 1) * (1 - p.run * 0.8) * (1 - p.away) * (1 - rope) + (Ra ? Ra.go * 0.3 * (1 - Ra.down) - Ra.back * 0.55 - Ra.up * (1 - Ra.down) * 0.15 : 0), pitch = f.pitch, aim = p.raise * (1 - p.run) * (1 - p.away);
    const qp = e(tilt * 0.45, 0, roll * 0.25).multiply(part(A.pelvis, still)).multiply(G ? part(G.pelvis, go * 0.85) : NONE);
    const qc = e(tilt - pitch * (p.own ? 0.12 : 0.5) + fl.x * 0.8 + 0.06 + 0.1 * aim + weak(f) * 0.16 - p.kick * 0.07, twist + blade, roll + fl.z * 0.7).multiply(part(A.chest, still)).multiply(G ? part(G.chest, go * mix(0.3, 0.75, p.run)) : NONE);
    const qh = e(-pitch * 0.85 + 0.17 * aim + tilt * 0.15 + fl.x * 1.1, twist - 0.05 * aim, roll * 0.12 + 0.16 * aim + fl.z).multiply(part(A.head, still * (1 - aim * 0.7))).multiply(G ? part(G.head, go * 0.25) : NONE);
    if (pr > 0.001) { const c1 = Math.sin(p.phase * 2 * Math.PI) * crawl * 0.1; qp.slerp(e(1.5, c1, c1), pr); qc.slerp(e(1.1 - pitch * 0.3 + fl.x * 0.3, twist * 0.7, -c1), pr); qh.slerp(e(-pitch * 0.8 + 0.12, twist, 0), pr); }
    B.trunk(at, qp, qc, qh, { L: [0.16 * (1 - p.away) + 0.1, 0.03], R: [0.05, 0.05 + 0.1 * aim] });
    for (const s of SIDES) { const F = feet[s], n = s === 'L' ? 1 : -1; B.reach('leg', s, F.at, V(n * (0.14 + low * 0.22 + rope * 0.3) + Math.sin(F.yaw) * 0.7, s === 'R' ? -low * 0.5 : 0.05, 1).lerp(t2.set(n, -0.15, 0.15), pr)); B.turn(s + 'Foot', e(0, F.yaw + n * 0.13, 0).multiply(F.rot)); B.turn(s + 'Toe0', q2.copy(B.q[s + 'Foot']).multiply(p.feet[s].toes)); }
    // the gun: at the shoulder, across the chest when running, hanging when the hands are needed
    const s = f.stats, g = f.guns[f.gun], id = g.id, gun = p.guns[f.gun], small = GUNS[id].slot === 'side', ready = 1 - p.raise, eye = V(-0.03, 0.1, 0.085).applyQuaternion(qh).add(B.p.Head);
    const qg = e(-pitch + ready * 0.42 - p.kick * 0.085 + fl.x * 0.5, twist + ready * 0.1 + Math.sin(time * 0.9) * 0.01 + Math.sin(time * 41) * 0.006 * weak(f), f.lean * 0.3 + fl.z * 0.4), front = V(0, 0, 1).applyQuaternion(qg), above = V(0, 1, 0).applyQuaternion(qg), gp = eye.clone().addScaledVector(above, -lineOf(g) - ready * 0.1).addScaledVector(front, (small ? 0.16 : -0.1) - p.kick * 0.055 - ready * 0.02);
    if (p.run > 0.01) { const swing = G ? G.chest.y * 0.5 : 0; gp.lerp(V(-0.15, -0.02, 0.17).applyQuaternion(qc).add(B.p.Spine2), p.run); qg.slerp(q1.copy(qc).multiply(e(0.5 + swing, 0.95 + swing, 0.3)), p.run); }
    if (p.away > 0.01) { gp.lerp(V(-0.12, -0.12, 0.17).applyQuaternion(qc).add(B.p.Spine2), p.away); qg.slerp(q1.copy(qc).multiply(e(1.15 - low * 0.95, 0.5 + low * 0.7, 0.3)), p.away); }
    if (K && !boot) { const w = Math.max(wind, thrust); gp.lerp(V(-0.1 + thrust * 0.08, 0.02 + thrust * 0.1, 0.1 + thrust * 0.42).applyQuaternion(qc).add(B.p.Spine2), w); qg.slerp(q1.copy(e(0, twist, 0)).multiply(e(-1.75 - thrust * 0.35, 0.25, 0.3)), w); } // the stock goes in first
    const load = f.load && f.reload > 0 ? (p.rl = loading(f.load, p.rl)) : null, places = PLACES[id], toss = tossing(f.toss); if (load) { const o = heldAt(small, load.pose), w = Math.max(Math.abs(o[3]), Math.abs(o[5])) > 0 ? 1 : 0, j = load.jolt; gp.add(t1.set(-o[0] * 0.55, o[1] * 0.55 - w * 0.1 * Math.min(1, Math.abs(o[3]) + Math.abs(o[5])) + j * 0.012, -o[2]).applyQuaternion(e(0, twist, 0))); qg.multiply(e(-o[3] * 0.6 - j * 0.03, o[4] * 0.7, -o[5] + j * 0.03)); }
    // where a gun goes that is not in use: the long one hangs from its strap in front, the short one sits at the right hip
    const home = (short) => (short ? { at: V(-0.21, -0.02, 0.06).applyQuaternion(qp).add(B.p.Pelvis), q: qp.clone().multiply(e(1.45, 0, 0)) } : { at: V(-0.17, -0.02, 0.17).applyQuaternion(qc).add(B.p.Spine2), q: qc.clone().multiply(e(1.25 - low * 0.85, 0.35 + low * 0.7, 0.5)) });
    const C0 = swapping(f.change), off0 = f.change ? (f.change.done ? 1 - C0.out : C0.away) : 0, hang = toss ? toss.home : 0; if (off0) { const h = home(small); gp.lerp(h.at, off0); qg.slerp(h.q, off0); } if (hang && !off0) { const h = home(false); gp.lerp(h.at, hang); qg.slerp(h.q, hang); }
    if (f.shield) gp.add(V(-0.15 * f.shield, -0.02 * f.shield, 0.13 * f.shield).applyQuaternion(e(0, twist, 0))); // past the edge of the shield
    gun.position.copy(gp); gun.quaternion.copy(qg).multiply(e(0, Math.PI, 0)); gun.updateMatrix(); p.guns.forEach((o, k) => { if (k === f.gun) return; const h = home(GUNS[f.guns[k].id].slot === 'side'); o.position.copy(h.at); o.quaternion.copy(h.q).multiply(e(0, Math.PI, 0)); });
    const hands = {}; for (const h of SIDES) { const H = holdOf(h, id), palm = H.at.clone(); if (h === 'L') { const o = FIT[id].off; if (small && !FIT[id].fore) palm.set(-0.008, -0.1, -0.292); else palm.add(t1.set(...o)); } hands[h] = { palm: palm.applyMatrix4(gun.matrix), turn: handTurn(h, H.f.clone().applyQuaternion(gun.quaternion), H.side.clone().applyQuaternion(gun.quaternion)), free: 0 }; }
    /** Takes a hand off the gun: where the palm goes, where the fingers point, where the thumb is. */
    const send = (h, to, w, fingers = null, thumb = null) => { const H = hands[h]; w = clamp(w, 0, 1); H.palm.lerp(to, w); H.free = Math.max(H.free, w); const dir = fingers ?? to.clone().sub(B.p[h + 'UpperArm']).normalize(); H.turn.slerp(handTurn(h, dir, thumb ?? V(h === 'L' ? -0.5 : 0.5, 0.85, 0)), w); };
    const mag = gun.children.find((o) => o.name.startsWith('mag_')); if (mag && !mag.userData.home) mag.userData.home = mag.position.clone(); const fwd = e(0, twist, 0), chest = B.p.Spine2;
    if (mag) { mag.position.copy(mag.userData.home); mag.quaternion.identity(); mag.visible = true; } const item = load?.mag === 'new' ? { shotgun: 'shell', revolver: 'loader', sawnoff: 'pair' }[id] : null; let nade = null;
    /** A place on the body, which acts.js gives as the camera on the chest sees it. */
    const seen = ([a, b, c]) => ({ at: V(-a[0], a[1] + 0.02, -a[2] * 0.95 + 0.06).applyQuaternion(fwd).add(chest), f: V(-b[0], b[1], -b[2]).applyQuaternion(fwd).normalize(), side: V(-c[0], c[1], -c[2]).applyQuaternion(fwd).normalize() });
    const blend = (a, b, w) => ({ at: a.at.clone().lerp(b.at, w), f: a.f.clone().lerp(b.f, w).normalize(), side: a.side.clone().lerp(b.side, w).normalize() });
    if (load) { // each step of it: js/acts.js says where the hand is, js/gear.js where that is on this gun
      const arm = crane(id, load.open, new THREE.Matrix4()), place = (n) => { const h = places[n]; if (!h) return seen(BODY.pouch); const o = { at: h.at.clone(), f: h.f.clone(), side: h.side.clone() }; if (opens(id) && !h.still) { o.at.applyMatrix4(arm); o.f.transformDirection(arm); o.side.transformDirection(arm); } o.at.applyMatrix4(gun.matrix); o.f.applyQuaternion(gun.quaternion); o.side.applyQuaternion(gun.quaternion); return o; };
      const [from, to, w] = load.hand, free = (n) => (n === 'guard' ? 0 : 1), a = place(from === 'guard' ? to : from), b = place(to === 'guard' ? from : to), at = from !== 'guard' && to !== 'guard' ? blend(a, b, w) : a; send('L', at.at, free(from) + (free(to) - free(from)) * w, at.f, at.side);
      if (id === 'shotgun') mag.position.z += load.slide * 0.075;
      else if (opens(id)) { arm.decompose(mag.position, mag.quaternion, t1); }
      else if (load.mag !== 'gun') { mag.visible = load.mag !== 'none'; const h = places.well, M = gun.matrix.clone().invert().multiply(handFrame(at.at, at.f, at.side, new THREE.Matrix4())).multiply(handFrame(h.at, h.f, h.side, new THREE.Matrix4()).invert()); M.decompose(mag.position, mag.quaternion, t1); mag.position.add(t2.copy(mag.userData.home).applyQuaternion(mag.quaternion)); }
      if (item) this.item(p, item, at.at.clone().addScaledVector(at.f, 0.08), q1.setFromUnitVectors(UP, V(0, 0, 1).applyQuaternion(qg)));
    } if (!item) this.item(p, null);
    const C = bolting(f, id, (p.bolt ??= {})), bolt = C && gun.children.find((o) => o.name === 'slide'); if (bolt) { const M = boltAt(C, new THREE.Matrix4()); M.decompose(bolt.position, bolt.quaternion, t1); if (C.on && !f.change && !f.toss && !f.busy) { const h = places.handle; M.premultiply(gun.matrix); send('R', h.at.clone().applyMatrix4(M), C.hand, h.f.clone().applyQuaternion(gun.quaternion), h.side.clone().applyQuaternion(gun.quaternion)); } } // the right hand works the bolt
    if (f.change) { const hip = seen(BODY.hip), rest = { at: V(0.2, -0.36, 0.16).applyQuaternion(fwd).add(chest) }; if (small) send('L', rest.at, smooth((off0 - 0.12) / 0.3)); else send('R', hip.at, f.change.done ? smooth((off0 - 0.55) / 0.35) : smooth((off0 - 0.4) / 0.5), hip.f, hip.side); }
    if (toss) { // pin, wind-up, throw
      const T = f.toss.t; let S = seen(BODY.pouch); for (const [q, w] of [[BODY.show, smooth((T - 0.24) / 0.18)], [BODY.wind, smooth((T - 0.58) / 0.24)], [BODY.fling, smooth((T - 0.85) / 0.13)], [BODY.after, smooth((T - 0.98) / 0.2)]]) S = blend(S, seen(q), w); send('L', S.at, toss.home, S.f, S.side);
      const P = blend(seen(BODY.pin), seen(BODY.pull), toss.pull); send('R', P.at, smooth((T - 0.2) / 0.18) * (1 - smooth((T - 0.76) / 0.25)), P.f, P.side); if (toss.held) { const up = S.side.clone().addScaledVector(S.f, 0.25).normalize(); nade = f.toss.kind; this.item(p, nade, S.at.clone().addScaledVector(up, -0.055).addScaledVector(t1.crossVectors(S.f, S.side), 0.03), q1.setFromUnitVectors(UP, up).multiply(ROUND)); const pin = p.items[nade].getObjectByName('pin_' + nade); if (pin) pin.visible = !toss.pulled; }
    }
    if (f.rope) { const up = Math.sin((f.y ?? 0) * 3.2) * 0.12, w = p.away; const r = f.rope, X = r.axis === 'x', near = (r.face - (X ? f.z : f.x)) * 0.46; send('L', V(f.x + (X ? Math.cos(f.yaw) * 0.12 : near), f.y + 1.42 + up, f.z + (X ? near : -Math.sin(f.yaw) * 0.12)).applyMatrix4(m1.copy(root.matrix).invert()), w, V(-0.75, 0.25, 0.6), V(0, 1, 0.2)); send('R', V(-0.24, -0.42, 0.02).applyQuaternion(fwd).add(chest), w, V(0, -0.8, 0.5), V(0.3, 0.2, 0.9)); }
    else if (f.busy?.at) { // both hands at the work, where it really is
      const b = f.busy, W = (p.work = work(b, p.work)), inv = m1.copy(root.matrix).invert(), c = Math.cos(f.yaw), n = Math.sin(f.yaw), out = V(n, 0, c), put = ([r, u, o]) => V(b.at.x + c * r + out.x * o, b.at.y + W.rise + u, b.at.z - n * r + out.z * o).applyMatrix4(inv), way = V(c * W.way[0] + out.x * W.way[2], W.way[1], -n * W.way[0] + out.z * W.way[2]).transformDirection(inv), into = V(-out.x, 0.25, -out.z).transformDirection(inv), drill = W.tool === 'drill', carry = W.carry, hold = drill ? into : W.tool ? way.clone().cross(into).cross(way).normalize() : into;
      const down = carry && V(0, -1, 0), on = carry && V(-out.x, 0, -out.z).transformDirection(inv); send('L', put(W.L), p.away, down || into, on || V(-0.4, 0.9, 0)); send('R', put(W.R), p.away, down || (W.tool ? hold : into), on || (drill ? V(0, 1, 0) : W.tool ? way : V(0.4, 0.9, 0))); this.tool(p, W.tool, put(W.R), way, drill ? V(0, 1, 0) : out.transformDirection(inv));
    } else if (p.away > 0.01) { const w = Math.sin(time * 9) * 0.03, r = { plant: [0.13, -0.2, 0.42], defuse: [0.13, -0.24, 0.42], seal: [0.16, 0.2, 0.46], board: [0.15, 0.22, 0.44], unboard: [0.13, 0.18, 0.46], charge: [0.12, 0.1, 0.44], glass: [0.12, 0.26, 0.42], rope: [0.1, 0.4, 0.3] }[f.busy?.kind] ?? [0.11, 0, 0.32]; send('L', V(r[0], r[1] + w * 0.5, r[2] + w).applyQuaternion(fwd).add(chest), p.away); send('R', V(-r[0], r[1] - 0.04 - w * 0.5, r[2] - 0.05).applyQuaternion(fwd).add(chest), p.away * 0.95); }
    if (f.team === 'civil') { const tied = (p.tied = mix(p.tied ?? 1, this.match.goal?.state === 'held' ? 1 : 0, 1 - Math.exp(-5 * dt))), swing = G ? G.chest.y * go : 0; for (const h of SIDES) { const n = h === 'L' ? 1 : -1; send(h, V(n * mix(0.25, 0.045, tied), mix(-0.4 + low * 0.08, -0.36, tied), mix(0.1 + n * swing * 0.6 + low * 0.12, -0.2, tied)).applyQuaternion(qc).add(chest), 1, V(-n * tied * 0.5, -1, mix(0.35, -0.1, tied)).applyQuaternion(qc).normalize(), V(-n * 0.2, 0.1, mix(1, -1, tied)).applyQuaternion(qc)); } } // hands tied behind the back, until somebody cuts them loose
    if (f.vault) { const u = Math.min(1, f.vault.t), a = smooth(u / 0.18) * smooth((0.78 - u) / 0.2), v = f.vault; send('L', V((v.x + v.to.x) / 2 + Math.cos(f.yaw) * -0.22, Math.max(v.y, v.to.y) + 0.93, (v.z + v.to.z) / 2 + Math.sin(f.yaw) * 0.22).applyMatrix4(m1.copy(root.matrix).invert()), a, V(0, -0.4, 0.9), V(-1, 0, 0)); }
    if (f.gadget === 'shield') { // on the back until it is needed, then in front of them with the window at their eyes
      const S = p.shield ??= (() => { const o = this.models.shield.clone(true); p.root.add(o); return o; })(), w = smooth(f.shield), h = f.eye.y - f.y - 0.24; S.visible = !p.own && f.gadgets > 0;
      S.position.copy(V(0, -0.02, -0.25).applyQuaternion(qc).add(B.p.Spine2)).lerp(V(0.08, h, 0.42).applyQuaternion(fwd), w); if (w > 0 && w < 1) S.position.add(V(Math.sin(w * Math.PI) * 0.4, 0, 0).applyQuaternion(fwd)); S.quaternion.copy(qc).multiply(e(0, Math.PI, 0)).slerp(q1.copy(fwd).multiply(e(fl.x * 0.4, 0, 0)), w);
      if (w) send('L', V(0, 0, -0.022).applyQuaternion(S.quaternion).add(S.position), smooth(f.shield / 0.4), V(-0.8, 0.05, 0.6).applyQuaternion(fwd), V(0, 1, 0));
    }
    { const w = f.load || f.change || f.toss || f.busy ? 0 : propped(f.flat); if (w) send('L', V(0.2, 0.05, 0.34 + pr * 0.1), w, V(-0.1, -0.2, 1), V(-1, 0.1, 0)); } // a hand on the floor takes the weight
    if (!f.busy?.at) this.tool(p, null); if (boot) send('L', V(0.36, 0.0, 0.2).applyQuaternion(qc).add(chest), Math.max(wind * 0.6, thrust)); // an arm out for balance
    for (const h of SIDES) { const H = hands[h], was = (p.held ??= {})[h], at = H.palm.clone(); if (was && dt < 0.2 && (f.load || f.change || f.toss || p.settle > 0)) { const d = at.distanceTo(was), most = (Ra ? 9 : 4.5) * dt + 0.012; if (d > most && d < 1.5) H.palm.lerpVectors(was, at, most / d); } p.held[h] = H.palm.clone(); } p.settle = f.load || f.change || f.toss ? 0.3 : Math.max(0, (p.settle ?? 0) - dt); // no hand jumps from one thing to the next
    for (const h of SIDES) { const n = h === 'L' ? 1 : -1, H = hands[h], pole = V(n * (0.5 + (h === 'R' ? 0.35 * aim : 0) + pr * 0.9), -1, h === 'R' ? -0.45 : -0.1).applyQuaternion(fwd); B.reach('arm', h, wristFor(h, H.palm, H.turn), pole); B.hand(h, H.turn); }
    if (Ra) { B.grasp('L', 'grip', 'loose', 0); B.grasp('R', 'grip', 'loose', 0); return; } B.grasp('L', small && !FIT[id].fore ? 'hold' : 'guard', 'loose', hands.L.free * 0.6); B.grasp('R', p.kick > 0.1 || f.ads > 0.6 ? 'trigger' : 'grip', 'loose', hands.R.free * 0.7);
  }

  /** What the left hand holds for a moment: a shell, a loader, a grenade. */
  item(p, name, at, turn) { if (p.items) for (const [n, o] of Object.entries(p.items)) o.visible = n === name; if (!name) return; let o = (p.items ??= {})[name]; if (!o) { o = p.items[name] = this.models[name].clone(true); p.root.add(o); } o.position.copy(at); o.quaternion.copy(turn); o.visible = !p.own; }
  /** What the right hand works with, or nothing. */
  tool(p, name, at, way, out) {
    if (p.tools) for (const [n, t] of Object.entries(p.tools)) t.visible = n === name; if (!name) return; let t = (p.tools ??= {})[name]; if (!t) { t = p.tools[name] = this.models[name].clone(); p.root.add(t); }
    const y = t1.copy(way).normalize(), z = t2.copy(out).negate(); z.addScaledVector(y, -z.dot(y)).normalize(); t.position.copy(at); t.quaternion.setFromRotationMatrix(m1.makeBasis(V().crossVectors(y, z), y, z)); t.visible = !p.own;
  }

  // ---------- Going down ----------
  collapse(p) {
    const { f, root, body: B } = p; root.visible = true; root.updateWorldMatrix(true, true); const P = {}, w = (n) => B.bones[n].getWorldPosition(V()), put = (n, v, r) => { P[n] = { p: v, o: v.clone(), r }; };
    put('pel', w('Pelvis'), 0.12); put('che', w('Spine2'), 0.14); put('hea', w('Head').add(V(0, 0.11, 0.03).applyQuaternion(B.bones.Head.getWorldQuaternion(Q()))), 0.12);
    for (const s of SIDES) { put('sh' + s, w(s + 'UpperArm'), 0.08); put('el' + s, w(s + 'Forearm'), 0.055); put('wr' + s, w(s + 'Hand'), 0.05); put('hi' + s, w(s + 'Thigh'), 0.11); put('kn' + s, w(s + 'Calf'), 0.07); put('an' + s, w(s + 'Foot'), 0.075); }
    const rest = { pel: J.Pelvis, che: J.Spine2, hea: J.Head.clone().add(V(0, 0.11, 0.03)) }; for (const s of SIDES) Object.assign(rest, { ['sh' + s]: J[s + 'UpperArm'], ['el' + s]: J[s + 'Forearm'], ['wr' + s]: J[s + 'Hand'], ['hi' + s]: J[s + 'Thigh'], ['kn' + s]: J[s + 'Calf'], ['an' + s]: J[s + 'Foot'] });
    const link = (a, b, k = 1) => [P[a], P[b], rest[a].distanceTo(rest[b]), k, false], apart = (a, b, d) => [P[a], P[b], d, 0.6, true], links = [link('pel', 'che'), link('shL', 'shR'), link('shL', 'che'), link('shR', 'che'), link('hiL', 'hiR'), link('hiL', 'pel'), link('hiR', 'pel'), link('hiL', 'che', 0.5), link('hiR', 'che', 0.5), link('shL', 'pel', 0.4), link('shR', 'pel', 0.4), link('shL', 'hiL', 0.12), link('shR', 'hiR', 0.12), link('hea', 'che', 0.7), link('hea', 'shL', 0.6), link('hea', 'shR', 0.6), apart('knL', 'knR', 0.17), apart('anL', 'anR', 0.15), apart('hea', 'knL', 0.45), apart('hea', 'knR', 0.45), apart('elL', 'pel', 0.27), apart('elR', 'pel', 0.27), apart('elL', 'che', 0.26), apart('elR', 'che', 0.26)];
    for (const s of SIDES) links.push(link('sh' + s, 'el' + s), link('el' + s, 'wr' + s), link('hi' + s, 'kn' + s), link('kn' + s, 'an' + s), apart('hi' + s, 'an' + s, 0.42), apart('sh' + s, 'wr' + s, 0.24), apart('che', 'kn' + s, 0.4));
    const b = p.pushed ?? { x: 0, z: 0 }, speed = 1 / 90; for (const [n, q] of Object.entries(P)) { const top = { che: 1.5, shL: 1.4, shR: 1.4, hea: b.head ? 3 : 1.4, pel: 0.7 }[n] ?? 0.4; q.o.x -= (p.vx * 0.9 + b.x * top) * speed; q.o.z -= (p.vz * 0.9 + b.z * top) * speed; }
    const gun = p.guns[f.gun], gq = gun.getWorldQuaternion(Q()), gw = gun.getWorldPosition(V()); return { P, links, t: 0, left: 0, floor: this.ground(f.x, f.z, f.y), gun: { p: gw, q: gq, v: V(p.vx + b.x * 0.7, -0.4, p.vz + b.z * 0.7), spin: V(Math.random() * 5 - 2.5, Math.random() * 4 - 2, Math.random() * 7 - 3.5) }, from: 0 };
  }
  fall(p, dt) {
    const R = p.rag; if (R.t > 4) { return; } R.t += dt; R.left = Math.min(0.1, R.left + dt); const h = 1 / 90, world = this.match.world, all = Object.values(R.P);
    while (R.left >= h) {
      R.left -= h; R.n = (R.n ?? 0) + 1; const calm = R.t > 1.6 ? 0.94 : 0.994;
      for (const q of all) { const vx = (q.p.x - q.o.x) * calm, vy = (q.p.y - q.o.y) * calm, vz = (q.p.z - q.o.z) * calm; q.o.copy(q.p); q.p.x += vx; q.p.y += vy - 9.8 * h * h; q.p.z += vz; }
      for (let i = 0; i < 6; i++) {
        for (const [a, b, d, k, far] of R.links) { t1.copy(b.p).sub(a.p); const l = t1.length() || 1e-4; if (far && l > d) continue; t1.multiplyScalar(((l - d) / l) * 0.5 * k); a.p.add(t1); b.p.sub(t1); }
        for (const q of all) { const y = R.floor + q.r; if (q.p.y < y) { q.p.y = y; q.o.x = mix(q.o.x, q.p.x, 0.22); q.o.z = mix(q.o.z, q.p.z, 0.22); } }
      }
      if (R.n % 2) for (const q of all) { const at = { x: q.p.x, z: q.p.z }; world.settle(at, q.p.y - 0.28, 0.33, q.r); q.p.x = at.x; q.p.z = at.z; }
      const g = R.gun; g.v.y -= 9.8 * h; g.p.addScaledVector(g.v, h); const down = R.floor + 0.035; if (g.p.y < down) { g.p.y = down; g.v.y = Math.abs(g.v.y) > 1 ? -g.v.y * 0.25 : 0; g.v.x *= 0.8; g.v.z *= 0.8; g.spin.multiplyScalar(0.6); g.flat = true; }
      if (g.flat) { t1.set(0, 0, -1).applyQuaternion(g.q); t1.y *= 0.8; const want = lay(Q(), V(0, 0, -1), V(1, 0, 0), t1.clone().normalize(), UP); g.q.slerp(want, 0.12); } else { const a = g.spin.length() * h; g.q.premultiply(q2.setFromAxisAngle(t1.copy(g.spin).normalize(), a)); }
    }
    // from the points back to a body
    const { root, body: B } = p, P = R.P, at = (n) => P[n].p; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrix(); const x = V(1, 0, 0);
    const solve = (up, side) => lay(Q(), UP, x, up, side), sh = at('shL').clone().sub(at('shR')), hi = at('hiL').clone().sub(at('hiR')), mid = at('shL').clone().add(at('shR')).multiplyScalar(0.5), qc = solve(mid.clone().sub(at('pel')), sh), qp = solve(at('che').clone().sub(at('pel')), hi), qh = solve(at('hea').clone().sub(mid), sh);
    p.about.center.copy(at('pel')); B.trunk(at('pel').clone(), qp, qc, qh); const fwd = V(0, 0, 1).applyQuaternion(qp), back = V(0, 0, -1).applyQuaternion(qc), limp = smooth(R.t / 0.35);
    for (const s of SIDES) {
      const n = s === 'L' ? 1 : -1, bow = (a, b, c, d) => { const u = at(c).clone().sub(at(a)), v = at(b).clone().sub(at(a)); v.addScaledVector(u, -v.dot(u) / (u.lengthSq() || 1)); return v.lengthSq() > 4e-4 ? v : d.clone(); };
      B.reach('leg', s, at('an' + s), bow('hi' + s, 'kn' + s, 'an' + s, fwd)); B.turn(s + 'Foot', q2.copy(B.q[s + 'Calf']).multiply(e(0.45, n * 0.3, 0)).clone()); B.turn(s + 'Toe0', B.q[s + 'Foot']);
      B.reach('arm', s, at('wr' + s), bow('sh' + s, 'el' + s, 'wr' + s, back)); B.turn(s + 'Hand', q2.copy(B.q[s + 'Forearm']).multiply(e(0.12, 0, n * -0.2)).clone()); B.grasp(s, 'hold', 'loose', limp);
    }
    const gun = p.guns[p.f.gun]; gun.position.copy(R.gun.p); gun.quaternion.copy(R.gun.q);
  }
  /** Still alive down there: a hand goes to the wound, a knee comes up, the chest goes up and down. */
  suffer(p, dt) {
    const R = p.rag, { P } = R, f = p.f; if (R.t > 3) R.t = 3; const t = this.match.time + p.seed, k = Math.min(1, R.t / 1.5) * (1 - 0.8 * (f.bleeding.t / f.bleeding.time)), h = Math.min(dt, 0.05), move = (n, to, w) => { t1.copy(to).sub(P[n].p); const l = t1.length(); if (l > 0.02) P[n].p.addScaledVector(t1, Math.min(w * (w > 30 ? 1 : k) * h, (w > 30 ? 0.07 : 0.012) / l)); };
    const by = f.bleeding.by; if (by) { R.floor = this.ground(f.x, f.z, f.y); move('che', t2.set(f.x, f.y + 0.3, f.z), 60); for (const s of SIDES) move('sh' + s, t2.set(f.x + (P['sh' + s].p.x - P.che.p.x), f.y + 0.3, f.z + (P['sh' + s].p.z - P.che.p.z)), 40); }
    else if (f.bleeding.at) move('che', t2.set(f.bleeding.at.x, P.che.p.y, f.bleeding.at.z), 6); // online: to where they lie for everybody
    move('wrL', t2.copy(P.pel.p).lerp(P.che.p, 0.35).setY(P.pel.p.y + 0.14), 5); const s = Math.sin(t * 0.55) > 0 ? 'L' : 'R', up = Math.max(0, Math.sin(t * 1.1 + 0.4)); if (up > 0.2) move('kn' + s, t2.copy(P['hi' + s].p).lerp(P['an' + s].p, 0.45).setY(R.floor + 0.1 + up * 0.3), 4); move('che', t2.copy(P.che.p).setY(P.che.p.y + Math.max(0, Math.sin(t * 5)) * 0.03), 6);
    const at = (n, r, head) => ({ x: P[n].p.x, y: P[n].p.y, z: P[n].p.z, r, head }); f.bleeding.body = [at('che', 0.22), at('pel', 0.2), at('knL', 0.12), at('knR', 0.12), at('hea', 0.15, true)];
  }
  /** Nobody was drawing them for a while: puts everyone where they are by now, and those who went down on the floor. */
  settle() { for (const p of this.list.values()) { p.last = null; if (p.f.alive || p.f.absent) continue; if (!p.rag) { p.pushed = null; this.stand(p, 0.016, false); p.vx = p.vz = 0; p.rag = this.collapse(p); } for (let k = 0; k < 40 && p.rag.t < 4; k++) this.fall(p, 0.06); } }
  /** The chest of somebody who went down: where the camera on it is, and how it is turned. */
  chest(f) { const p = this.list.get(f), R = p?.rag; if (!R) return null; const b = p.body.bones.Spine2, turn = (this.turned ??= Q()), at = (this.at ??= V()); p.root.updateWorldMatrix(true, true); b.getWorldPosition(at); b.getWorldQuaternion(turn); at.add(t1.set(0, 0.08, 0.19).applyQuaternion(turn)); at.y = Math.max(R.floor + 0.09, at.y); turn.multiply(q2.setFromAxisAngle(UP, Math.PI)); return { at, turn }; }
  dispose() { this.scene.remove(this.group); this.group.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
}
