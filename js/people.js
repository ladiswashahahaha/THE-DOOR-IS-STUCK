// Draws the ten people. Feet stay where they were put down and step when they have to, arms reach for wherever the gun
// is, bodies give a little when hit, and whoever goes down falls like a body falls. No recorded animations.
import * as THREE from 'three';
import { cloneRig } from 'three';
import { FIT, assemble } from './gear.js';
import { GUNS } from './ops.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), UP = V(0, 1, 0);
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// where the joints are when standing straight, arms hanging (x: its left, y: up, z: forward)
const J = { pelvis: V(0, 0.95, -0.02), spine: V(0, 1.08, -0.02), chest: V(0, 1.26, -0.01), head: V(0, 1.53, -0.005), upL: V(0.182, 1.435, 0), foL: V(0.302, 1.178, 0.012), upR: V(-0.182, 1.435, 0), foR: V(-0.302, 1.178, 0.012), thighL: V(0.095, 0.92, -0.005), shinL: V(0.108, 0.5, 0.012), footL: V(0.112, 0.095, -0.03), thighR: V(-0.095, 0.92, -0.005), shinR: V(-0.108, 0.5, 0.012), footR: V(-0.112, 0.095, -0.03) };
const WRIST = { L: V(0.362, 0.932, 0.062), R: V(-0.362, 0.932, 0.062) }, ANKLE = 0.095;
const LIMB = {}; for (const s of ['L', 'R']) { const seg = (a, b, pole) => ({ dir: b.clone().sub(a).normalize(), len: a.distanceTo(b), pole }); LIMB['arm' + s] = [seg(J['up' + s], J['fo' + s], V(0, 0, -1)), seg(J['fo' + s], WRIST[s], V(0, 0, -1))]; LIMB['leg' + s] = [seg(J['thigh' + s], J['shin' + s], V(0, 0, 1)), seg(J['shin' + s], J['foot' + s], V(0, 0, 1))]; }
// in the gun's own space: where the wrists are, and which way the forearms come in
const GRIP = { L: V(-0.058, -0.088, -0.4), R: V(0.032, -0.15, -0.115) }, ARM_IN = { L: V(0.14, 0.125, -0.272).normalize(), R: V(-0.117, 0.148, -0.215).normalize() };

const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = Q(), q2 = Q(), e1 = new THREE.Euler();
/** The turn that lays one direction, and roughly a second one, onto two others. */
function basis(m, dir, pole) { t3.copy(dir).normalize(); t4.copy(pole).addScaledVector(t3, -pole.dot(t3)); if (t4.lengthSq() < 1e-6) t4.set(t3.y, -t3.x, 0.001); t4.normalize(); return m.makeBasis(t3, t4, t1.crossVectors(t3, t4)); }
function lay(out, rest, restPole, dir, pole) { basis(m1, rest, restPole); basis(m2, dir, pole); return out.setFromRotationMatrix(m2.multiply(m1.transpose())); }

export class People {
  constructor(scene, models, match) {
    Object.assign(this, { scene, models, match, group: new THREE.Group(), list: new Map() }); scene.add(this.group);
    for (const f of match.fighters) {
      const side = f.team === 'attack' ? 'attack' : 'defend', rig = cloneRig(models[side === 'attack' ? 'attacker' : 'defender']), bones = {}, root = new THREE.Group(); root.add(rig); this.group.add(root);
      rig.traverse((o) => { if (o.isBone) bones[o.name.replace(/_\d+$/, '')] = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } });
      const guns = f.guns.map((g) => { const m = assemble(models, g); m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); root.add(m); return m; });
      const gloves = {}; for (const s of ['L', 'R']) { gloves[s] = new THREE.Group(); gloves[s].add(models[`glove${s}_${side}`].clone(true)); gloves[s].traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); root.add(gloves[s]); }
      const p = { f, root, bones, guns, gloves, turn: f.yaw, phase: Math.random(), low: 0, flat: 0, vx: 0, vz: 0, raise: 0.5, run: 0, kick: 0, away: 0, flinch: { x: 0, z: 0, vx: 0, vz: 0 }, feet: {}, seed: Math.random() * 50, pushed: null, rag: null, wasYaw: f.yaw };
      for (const s of ['L', 'R']) { const a = this.rest(p, s, f.yaw); p.feet[s] = { ...a, yaw: f.yaw, y: 0, pitch: 0, from: null, t: 1 }; }
      this.list.set(f, p);
    }
  }
  kick(f) { const p = this.list.get(f); if (p) { p.kick = 1; p.raise = Math.max(p.raise, 0.8); } }
  /** Somebody was hit, from this direction. */
  hit(f, dir, n = 30, head = false) { const p = this.list.get(f); if (!p || !dir) return; const k = Math.min(1.1, 0.4 + n / 80), c = Math.cos(f.yaw), s = Math.sin(f.yaw); p.flinch.vx += -(dir.x * s + dir.z * c) * k * 3.4; p.flinch.vz += (dir.x * c - dir.z * s) * k * 3; p.pushed = { x: dir.x * k, z: dir.z * k, head }; }
  ground(x, z, y) { return this.match.world.floorAt?.(x, z, y) ?? y; }
  /** Where a foot belongs when standing still. */
  rest(p, s, yaw) { const { f } = p, k = s === 'L' ? 1 : -1, low = p.low ?? 0, side = -k * (0.115 + low * 0.03), ahead = k > 0 ? 0.1 + low * 0.16 : -0.1 - low * 0.2; return { x: f.x + Math.cos(yaw) * side - Math.sin(yaw) * ahead, z: f.z - Math.sin(yaw) * side - Math.cos(yaw) * ahead }; }

  walk(p, dt, speed) {
    const { f, feet } = p, moving = speed > 0.3 && !f.vault, turnRate = Math.abs(gap(p.wasYaw, f.yaw)) / Math.max(dt, 1e-3); p.wasYaw = f.yaw; void turnRate;
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw), right = p.vx * c - p.vz * s, ahead = -(p.vx * s + p.vz * c);
    let hips = moving ? Math.atan2(right, Math.abs(ahead) < 0.25 ? 0.25 : ahead) : 0; if (Math.abs(hips) > Math.PI / 2) hips -= Math.sign(hips) * Math.PI; hips = clamp(hips, -0.75, 0.75);
    const wantTurn = f.yaw - hips - 0.28 * (1 - Math.min(1, speed / 2)); p.turn += gap(p.turn, wantTurn) * (1 - Math.exp(-(moving ? 8 : Math.abs(gap(p.turn, wantTurn)) > 0.6 || p.turning ? 9 : 0) * dt)); p.turning = Math.abs(gap(p.turn, wantTurn)) > 0.06 && (p.turning || Math.abs(gap(p.turn, wantTurn)) > 0.6); if (Math.abs(gap(p.turn, f.yaw)) > 1.15) p.turn = f.yaw - Math.sign(gap(p.turn, f.yaw)) * 1.15;
    const stance = mix(0.64, 0.4, smooth((speed - 2.4) / 2.4)), rate = (1.6 + speed * 0.5) / 2; if (moving) p.phase = (p.phase + rate * dt) % 1;
    for (const [side, off] of [['L', 0], ['R', 0.5]]) {
      const F = feet[side], r = this.rest(p, side, p.turn), other = feet[side === 'L' ? 'R' : 'L'];
      if (moving) {
        const ph = (p.phase + off) % 1; F.t = 1;
        if (ph < stance) { F.from = null; const e = smooth((ph / stance - 0.6) / 0.4), dx = F.x - r.x, dz = F.z - r.z, d = Math.hypot(dx, dz), most = 0.3 + speed * 0.1; if (d > most) { F.x = r.x + (dx / d) * most; F.z = r.z + (dz / d) * most; } F.y = e * 0.07; F.pitch = e * 0.62 - (1 - smooth(ph / stance / 0.16)) * 0.24 * Math.min(1, speed / 2); }
        else {
          const k = (ph - stance) / (1 - stance); F.from ??= { x: F.x, z: F.z, y: F.y, yaw: F.yaw }; const lead = ((1 - ph) + stance * 0.46) / rate, tx = r.x + p.vx * lead, tz = r.z + p.vz * lead, b = side === 'L' ? 0.1 : -0.1; // the rest pose has one foot in front; walking doesn't
          const u = smooth(k), nx = tx + Math.sin(p.turn) * b, nz = tz + Math.cos(p.turn) * b; F.x = mix(F.from.x, nx, u); F.z = mix(F.from.z, nz, u); F.yaw = F.from.yaw + gap(F.from.yaw, p.turn) * u; F.y = Math.sin(Math.PI * Math.min(1, k * 1.08)) * (0.06 + 0.035 * speed) * (1 - p.low * 0.35) + F.from.y * (1 - k); if (k >= 0.93) F.y *= 1 - (k - 0.93) / 0.07; F.pitch = mix(0.62, -0.24 * Math.min(1, speed / 2), smooth(k * 1.25));
        }
      } else {
        F.from = F.t < 1 ? F.from : null; const err = Math.hypot(F.x - r.x, F.z - r.z) + Math.abs(gap(F.yaw, p.turn)) * 0.22;
        if (F.t >= 1 && err > (p.settled ? 0.17 : 0.05) && other.t >= 1) { F.t = 0; F.from = { x: F.x, z: F.z, y: F.y, yaw: F.yaw }; }
        if (F.t < 1) { F.t = Math.min(1, F.t + dt / 0.27); const u = smooth(F.t), o = F.from ?? { ...F }; F.x = mix(o.x, r.x, u); F.z = mix(o.z, r.z, u); F.yaw = o.yaw + gap(o.yaw, p.turn) * u; F.y = Math.sin(Math.PI * F.t) * 0.055 + o.y * (1 - F.t); F.pitch = Math.sin(Math.PI * F.t) * 0.25; }
        else { F.y *= Math.exp(-14 * dt); F.pitch *= Math.exp(-14 * dt); }
      }
    }
    p.settled = !moving && feet.L.t >= 1 && feet.R.t >= 1; return { right, ahead };
  }
  /** Bends a limb so its end is at `to`. All in the person's own space. Returns where the end really is. */
  reach(p, name, from, to, pole, parentQ, a, b) {
    const [s1, s2] = LIMB[name], d = t2.copy(to).sub(from), far = clamp(d.length(), Math.abs(s1.len - s2.len) + 0.04, s1.len + s2.len - 0.002); d.normalize();
    const bend = Math.acos(clamp((s1.len ** 2 + far ** 2 - s2.len ** 2) / (2 * s1.len * far), -1, 1)), out = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), u = d.clone().multiplyScalar(Math.cos(bend)).addScaledVector(out, Math.sin(bend)), mid = from.clone().addScaledVector(u, s1.len), end = from.clone().addScaledVector(d, far), l = end.clone().sub(mid).normalize();
    lay(q1, s1.dir, s1.pole, u, name[0] === 'a' ? out : out); a.quaternion.copy(q2.copy(parentQ).invert().multiply(q1)); const qa = q1.clone(); lay(q1, s2.dir, s2.pole, l, out); b.quaternion.copy(qa.invert().multiply(q1)); return { end, mid, q: q1.clone(), dir: l };
  }
  /** Places the trunk and says where the joints ended up. */
  trunk(p, at, qPelvis, qSpine, qChest, qHead) {
    const b = p.bones; b.pelvis.position.copy(at); b.pelvis.quaternion.copy(qPelvis); b.spine.quaternion.copy(qPelvis).invert().multiply(qSpine); b.chest.quaternion.copy(qSpine).invert().multiply(qChest); b.head.quaternion.copy(qChest).invert().multiply(qHead);
    const spine = J.spine.clone().sub(J.pelvis).applyQuaternion(qPelvis).add(at), chest = J.chest.clone().sub(J.spine).applyQuaternion(qSpine).add(spine), from = (n, o, base, q) => J[n].clone().sub(J[o]).applyQuaternion(q).add(base);
    return { chest, head: from('head', 'chest', chest, qChest), upL: from('upL', 'chest', chest, qChest), upR: from('upR', 'chest', chest, qChest), thighL: from('thighL', 'pelvis', at, qPelvis), thighR: from('thighR', 'pelvis', at, qPelvis) };
  }
  draw(dt, camera) {
    for (const p of this.list.values()) {
      const { f, root } = p, hide = f === this.hidden || Math.hypot(f.x - camera.position.x, f.z - camera.position.z) > 70; root.visible = !hide;
      p.guns.forEach((g, k) => { g.visible = k === f.gun; });
      if (!f.alive) { if (!p.rag) { if (hide) this.stand(p, dt, false); p.rag = this.collapse(p); } this.fall(p, dt); root.visible = !hide; continue; }
      this.stand(p, dt, hide);
    }
  }
  stand(p, dt, hide) {
    const { f, root } = p, k = 1 - Math.exp(-10 * dt), time = this.match.time + p.seed; const went = p.last && dt > 0 ? { x: (f.x - p.last.x) / dt, z: (f.z - p.last.z) / dt } : { x: 0, z: 0 }, jump = Math.hypot(went.x, went.z) > 9; p.last = { x: f.x, z: f.z }; // how fast it really goes, also when it walks into a wall
    if (jump) for (const s of ['L', 'R']) Object.assign(p.feet[s], this.rest(p, s, p.turn), { from: null, t: 1 }); p.vx = mix(p.vx, f.vault || jump ? 0 : went.x, k); p.vz = mix(p.vz, f.vault || jump ? 0 : went.z, k); p.low = mix(p.low, f.low, 1 - Math.exp(-13 * dt)); p.kick *= Math.exp(-16 * dt); p.flat = smooth(f.flat); if (f.flat > 0.3) p.turn += gap(p.turn, f.lie) * (1 - Math.exp(-12 * dt));
    const speed = Math.hypot(p.vx, p.vz), { right, ahead } = this.walk(p, dt, speed); if (hide) return;
    p.run = mix(p.run, f.running ? 1 : 0, 1 - Math.exp(-7 * dt)); p.raise = mix(p.raise, f.ads > 0.4 || f.wait > 0 ? 1 : 0.35, 1 - Math.exp(-(f.ads > 0.4 ? 14 : 3.5) * dt)); p.away = mix(p.away, f.busy ? 1 : 0, 1 - Math.exp(-9 * dt)); p.ax = mix(p.ax ?? 0, right, 1 - Math.exp(-4 * dt)); p.az = mix(p.az ?? 0, ahead, 1 - Math.exp(-4 * dt));
    const fl = p.flinch; for (const a of ['x', 'z']) { fl['v' + a] += (-190 * fl[a] - 15 * fl['v' + a]) * dt; fl[a] = clamp(fl[a] + fl['v' + a] * dt, -0.6, 0.6); }
    if (f.rope) p.turn += gap(p.turn, f.rope.axis === 'x' ? (f.rope.side > 0 ? 0 : Math.PI) : f.rope.side * Math.PI / 2) * k;
    root.position.set(f.x, f.y, f.z); root.rotation.set(0, p.turn + Math.PI, 0); root.updateMatrix(); const low = p.low, inv = m1.copy(root.matrix).invert().clone(), twist = gap(p.turn, f.yaw);
    const melee = f.melee > 0 ? Math.sin(Math.min(1, (0.75 - f.melee) / 0.55) * Math.PI) : 0, stride = Math.min(1, speed / 2.5), beat = Math.cos(p.phase * 4 * Math.PI), sway = Math.sin(p.phase * 2 * Math.PI + 0.9), accel = clamp((ahead - p.az) * 0.12, -0.18, 0.2);
    // the hips: down for a crouch, up and down with the steps, over the foot that stands
    const at = V(sway * 0.022 * stride, 0.925 - low * 0.38 - (0.012 + beat * 0.014) * stride - 0.03 * p.run + Math.sin(time * 1.7) * 0.002 - melee * 0.03, -0.02 - low * 0.05), feet = {};
    for (const s of ['L', 'R']) { const F = p.feet[s], g = this.ground(F.x, F.z, f.y) + F.y; const toes = Math.max(F.pitch, s === 'R' ? low * 1.05 * (1 - stride) : 0); feet[s] = { at: V(F.x, g + ANKLE + Math.max(0, toes) * 0.085, F.z).applyMatrix4(inv), yaw: gap(p.turn, F.yaw), pitch: toes }; }
    if (f.vault) { const a = Math.sin(Math.min(1, f.vault.t) * Math.PI); feet.L.at.set(0.13, 0.1 + a * 0.42, 0.16); feet.R.at.set(-0.12, 0.1 + a * 0.2, -0.3 * a); feet.R.pitch = a * 0.8; for (const s of ['L', 'R']) { const w = t1.copy(feet[s].at).applyMatrix4(root.matrix); Object.assign(p.feet[s], { x: w.x, z: w.z, yaw: p.turn, y: 0 }); } }
    if (f.rope) { const t = (f.y + f.rope.u) * 1.15, a = Math.sin(t * Math.PI * 2) * 0.13, wall = Math.abs((f.rope.axis === 'x' ? f.z : f.x) - f.rope.face) - 0.1; at.y = 0.72; at.z -= 0.16; for (const s of ['L', 'R']) { const k2 = s === 'L' ? 1 : -1; feet[s].at.set(k2 * 0.15, 0.4 + a * k2, wall); feet[s].pitch = -1.05; feet[s].yaw = k2 * 0.12; const w = t1.copy(feet[s].at).applyMatrix4(root.matrix); Object.assign(p.feet[s], { x: w.x, z: w.z, yaw: p.turn, y: 0, from: null, t: 1 }); } } // sitting in the rope, feet on the wall
    if (melee) { feet.R.at.lerp(t1.set(-0.1 + Math.sin(twist) * 0.6, 0.72, Math.cos(twist) * 0.68), melee); feet.R.pitch = mix(feet.R.pitch, -0.9, melee); feet.R.yaw = mix(feet.R.yaw, twist, melee); }
    for (const s of ['L', 'R']) { const h = J['thigh' + s], dx = feet[s].at.x - h.x - at.x, dz = feet[s].at.z - h.z, l = 0.822, flat = Math.min(0.62, Math.hypot(dx, dz)), most = feet[s].at.y + Math.sqrt(l * l - flat * flat) + 0.03; at.y = Math.min(at.y, most); }
    const pr = p.flat, crawl = Math.min(1, speed / 0.5); // lying down: hips on the floor behind the shoulders, legs apart, one knee up while crawling
    if (pr > 0.001) {
      const c1 = Math.sin(p.phase * 2 * Math.PI) * crawl; at.lerp(t1.set(c1 * 0.03, 0.135 + Math.sin(Math.min(1, pr) * Math.PI) * 0.1, -0.6), pr);
      for (const s of ['L', 'R']) { const k2 = s === 'L' ? 1 : -1, up = Math.max(0, c1 * k2); feet[s].at.lerp(t1.set(k2 * (0.2 + up * 0.12), 0.085, -1.36 + up * 0.34), pr); feet[s].yaw = mix(feet[s].yaw, k2 * 0.9, pr); feet[s].pitch = mix(feet[s].pitch, 1.35, pr); const w = t1.copy(feet[s].at).applyMatrix4(root.matrix); if (pr > 0.5) Object.assign(p.feet[s], { x: w.x, z: w.z, yaw: p.turn, y: 0, from: null, t: 1 }); }
    }
    const e = (x, y, z, o = 'YXZ') => new THREE.Quaternion().setFromEuler(e1.set(x, y, z, o)), tilt = p.run * 0.26 + low * 0.3 + stride * 0.045 + accel, roll = -f.lean * 0.34, blade = -0.3 * (1 - p.run * 0.8) * (1 - p.away), pitch = f.pitch;
    const qp = e(tilt * 0.35 - melee * 0.25, sway * 0.07 * stride, -sway * 0.03 * stride + roll * 0.25), qs = e(tilt * 0.7 - pitch * 0.25 + fl.x * 0.35 - melee * 0.2, twist * 0.5 + blade * 0.4, roll * 0.7 + fl.z * 0.35), qc = e(tilt - pitch * 0.5 + fl.x * 0.8 + 0.05 + Math.sin(time * 1.7) * 0.008 - p.kick * 0.03, twist + blade - sway * 0.05 * stride, roll + fl.z * 0.7);
    const aim = p.raise * (1 - p.run) * (1 - p.away), qh = e(-pitch * 0.85 + 0.1 * aim + tilt * 0.15 + fl.x * 1.1, twist + (f.running ? sway * 0.04 : 0), roll * 0.45 - 0.13 * aim + fl.z); if (pr > 0.001) { const c1 = Math.sin(p.phase * 2 * Math.PI) * crawl * 0.1; qp.slerp(e(1.5, c1, c1), pr); qs.slerp(e(1.36, twist * 0.3 - c1, 0), pr); qc.slerp(e(1.12 - pitch * 0.3 + fl.x * 0.3, twist * 0.7, -c1), pr); qh.slerp(e(-pitch * 0.8 + 0.12, twist, 0), pr); }
    const j = this.trunk(p, at, qp, qs, qc, qh);
    for (const s of ['L', 'R']) { const F = feet[s], leg = this.reach(p, 'leg' + s, j['thigh' + s], F.at, V((s === 'L' ? 1 : -1) * (0.12 + low * 0.35) + Math.sin(F.yaw) * 0.7, 0.05, 1).lerp(t2.set(s === 'L' ? 1 : -1, -0.15, 0.15), pr), qp, p.bones['thigh' + s], p.bones['shin' + s]); p.bones['foot' + s].quaternion.copy(leg.q.invert().multiply(e(F.pitch, F.yaw + (s === 'L' ? 0.1 : -0.16), 0))); }
    // the gun: at the shoulder, across the chest when running, hanging when the hands are needed
    const s = f.stats, id = f.guns[f.gun].id, gun = p.guns[f.gun], small = GUNS[id].slot === 'side', head = j.head, ready = 1 - p.raise, off = V(-0.075, 0, 0).applyQuaternion(e(0, twist, 0));
    const gp = V(head.x + off.x, head.y - 0.045 - ready * 0.12, head.z + off.z + 0.02), qg = e(-pitch + ready * 0.3 - p.kick * 0.045 + fl.x * 0.5, twist + ready * 0.12 + Math.sin(time * 0.9) * 0.012, -f.lean * 0.3 + fl.z * 0.4), front = V(0, 0, 1).applyQuaternion(qg); gp.addScaledVector(front, (small ? 0.12 : 0.045) - p.kick * 0.035);
    if (p.run > 0.01) { const swing = Math.sin(p.phase * 2 * Math.PI) * 0.05; gp.lerp(t1.set(j.chest.x - 0.13 + Math.sin(twist) * 0.12, j.chest.y + 0.07 + beat * 0.012, j.chest.z + 0.2 * Math.cos(twist)), p.run); qg.slerp(e(0.62 + swing, twist + 0.75 + swing, 0.25), p.run); }
    if (p.away > 0.01) { gp.lerp(t1.set(j.chest.x - 0.1, j.chest.y - 0.1, j.chest.z + 0.17), p.away); qg.slerp(e(1.05, twist + 0.6, 0.3), p.away); }
    const t = f.reload > 0 ? 1 - f.reload / s.reload : -1, dip = t >= 0 ? smooth(t / 0.15) * smooth((1 - t) / 0.14) : 0; if (dip) { qg.multiply(e(0.12 * dip, 0, 0.42 * dip)); gp.y -= dip * 0.03; }
    gun.position.copy(gp); gun.quaternion.copy(qg).multiply(e(0, Math.PI, 0)); gun.updateMatrix();
    const hands = {}, offhand = V(...FIT[id].off);
    for (const h of ['L', 'R']) { const g = p.gloves[h]; g.quaternion.copy(gun.quaternion); g.position.copy(h === 'L' ? offhand : t1.set(0, 0, 0)).applyMatrix4(gun.matrix); hands[h] = GRIP[h].clone().applyQuaternion(g.quaternion).add(g.position); }
    const mag = gun.children.find((o) => o.name.startsWith('mag_')); if (mag && !mag.userData.home) mag.userData.home = mag.position.clone();
    const send = (h, to, w) => { const g = p.gloves[h], by = to.clone().sub(hands[h]).multiplyScalar(w); g.position.add(by); hands[h].add(by); };
    if (t >= 0) { // old magazine out, down to the pouch, new one in
      const well = V(0.0, -0.13, -0.4).applyMatrix4(gun.matrix).add(GRIP.L.clone().applyQuaternion(gun.quaternion).multiplyScalar(0.12)), pouch = V(0.09, j.chest.y - 0.18, j.chest.z + 0.2), w = smooth(t / 0.14) * smooth((0.92 - t) / 0.12), down = smooth((t - 0.2) / 0.16) * smooth((0.68 - t) / 0.16); send('L', well.lerp(pouch, down), w); if (mag && id !== 'shotgun') { mag.position.copy(mag.userData.home); if (down > 0.01) mag.position.add(t1.copy(hands.L).sub(V(0.0, -0.13, -0.4).applyMatrix4(gun.matrix)).applyQuaternion(q2.copy(gun.quaternion).invert()).multiplyScalar(0.92)); mag.visible = down < 0.86; }
    } else if (mag) { mag.position.copy(mag.userData.home); mag.visible = true; }
    if (p.away > 0.01) { const w = Math.sin(time * 9) * 0.03, reach = { dial: [0.16, 0.2, 0.5], seal: [0.14, 0.18, 0.46], board: [0.12, 0.2, 0.44], unboard: [0.12, 0.16, 0.46], charge: [0.1, 0.08, 0.42], glass: [0.1, 0.24, 0.4] }[f.busy?.kind] ?? [0.09, -0.02, 0.3], fwd = e(0, twist, 0); send('L', V(reach[0], reach[1] + w * 0.5, reach[2] + w).applyQuaternion(fwd).add(j.chest), p.away); send('R', V(-0.1, reach[1] - 0.05 - w * 0.5, reach[2] - 0.05).applyQuaternion(fwd).add(j.chest), p.away * 0.9); }
    if (f.melee > 0) send('L', t1.copy(j.chest).add(V(0.3, 0.05, 0.25)).clone(), melee * 0.7);
    for (const h of ['L', 'R']) { const k2 = h === 'L' ? 1 : -1, pole = V(k2 * (0.55 + (h === 'R' ? 0.25 * p.raise : 0) + pr * 0.9), -1, -0.25).applyQuaternion(e(0, twist, 0)), arm = this.reach(p, 'arm' + h, j['up' + h], hands[h], pole, qc, p.bones['up' + h], p.bones['fo' + h]); p.gloves[h].position.add(arm.end.sub(hands[h])); }
  }

  // ---------- Going down ----------
  collapse(p) {
    const { f, root, bones } = p; root.visible = true; root.updateWorldMatrix(true, true); const P = {}, w = (n) => bones[n].getWorldPosition(V()), put = (n, v, r) => { P[n] = { p: v, o: v.clone(), r }; };
    put('pel', w('pelvis'), 0.11); put('che', w('chest'), 0.12); const h = w('head'); put('hea', h.add(V(0, 0.15, 0.02).applyQuaternion(bones.head.getWorldQuaternion(Q()))), 0.105);
    for (const s of ['L', 'R']) { put('sh' + s, w('up' + s), 0.07); put('el' + s, w('fo' + s), 0.05); put('wr' + s, V().copy(WRIST[s]).sub(J['fo' + s]).applyQuaternion(bones['fo' + s].getWorldQuaternion(Q())).add(P['el' + s].p), 0.045); put('hi' + s, w('thigh' + s), 0.1); put('kn' + s, w('shin' + s), 0.065); put('an' + s, w('foot' + s), 0.07); }
    const rest = { pel: J.pelvis, che: J.chest, hea: V(0, 1.68, 0.015) }; for (const s of ['L', 'R']) Object.assign(rest, { ['sh' + s]: J['up' + s], ['el' + s]: J['fo' + s], ['wr' + s]: WRIST[s], ['hi' + s]: J['thigh' + s], ['kn' + s]: J['shin' + s], ['an' + s]: J['foot' + s] });
    const link = (a, b, k = 1) => [P[a], P[b], rest[a].distanceTo(rest[b]), k, false], apart = (a, b, d) => [P[a], P[b], d, 0.6, true], links = [link('pel', 'che'), link('shL', 'shR'), link('shL', 'che'), link('shR', 'che'), link('hiL', 'hiR'), link('hiL', 'pel'), link('hiR', 'pel'), link('hiL', 'che', 0.5), link('hiR', 'che', 0.5), link('shL', 'pel', 0.4), link('shR', 'pel', 0.4), link('shL', 'hiL', 0.12), link('shR', 'hiR', 0.12), link('hea', 'che', 0.7), link('hea', 'shL', 0.6), link('hea', 'shR', 0.6), apart('knL', 'knR', 0.15), apart('anL', 'anR', 0.14), apart('hea', 'knL', 0.45), apart('hea', 'knR', 0.45), apart('elL', 'pel', 0.24), apart('elR', 'pel', 0.24)];
    for (const s of ['L', 'R']) links.push(link('sh' + s, 'el' + s), link('el' + s, 'wr' + s), link('hi' + s, 'kn' + s), link('kn' + s, 'an' + s), apart('hi' + s, 'an' + s, 0.42), apart('sh' + s, 'wr' + s, 0.24), apart('che', 'kn' + s, 0.4));
    const b = p.pushed ?? { x: 0, z: 0 }, speed = 1 / 90; for (const [n, q] of Object.entries(P)) { const top = { che: 1.5, shL: 1.4, shR: 1.4, hea: b.head ? 3 : 1.4, pel: 0.7 }[n] ?? 0.4; q.o.x -= (p.vx * 0.9 + b.x * top) * speed; q.o.z -= (p.vz * 0.9 + b.z * top) * speed; }
    const gun = p.guns[f.gun], gq = gun.getWorldQuaternion(Q()), gw = gun.getWorldPosition(V()); return { P, links, t: 0, left: 0, floor: this.ground(f.x, f.z, f.y), gun: { p: gw, q: gq, v: V(p.vx + b.x, 0.8, p.vz + b.z), spin: V(Math.random() * 5 - 2.5, Math.random() * 4 - 2, Math.random() * 7 - 3.5) }, from: 0 };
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
      if (g.flat) { t1.set(0, 0, -1).applyQuaternion(g.q); t1.y *= 0.8; const side = t2.set(0, t1.x * 0 + 1, 0), want = lay(q2, V(0, 0, -1), V(1, 0, 0), t1.clone().normalize(), side); g.q.slerp(want, 0.12); } else { const a = g.spin.length() * h; g.q.premultiply(q2.setFromAxisAngle(t1.copy(g.spin).normalize(), a)); }
    }
    // from the points back to a body
    const { root } = p, P = R.P, at = (n) => P[n].p; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrix(); const k = smooth(R.t / 0.12), x = V(1, 0, 0);
    const solve = (up, side) => lay(Q(), UP, x, up, side), sh = at('shL').clone().sub(at('shR')), hi = at('hiL').clone().sub(at('hiR')), mid = at('shL').clone().add(at('shR')).multiplyScalar(0.5), qc = solve(mid.clone().sub(at('pel')), sh), qp = solve(at('che').clone().sub(at('pel')), hi), qs = qp.clone().slerp(qc, 0.5), qh = solve(at('hea').clone().sub(mid), sh); void k;
    const j = this.trunk(p, at('pel').clone(), qp, qs, qc, qh), fwd = V(0, 0, 1).applyQuaternion(qp), back = V(0, 0, -1).applyQuaternion(qc);
    for (const s of ['L', 'R']) {
      const bow = (a, b, c, d) => { const u = at(c).clone().sub(at(a)), v = at(b).clone().sub(at(a)); v.addScaledVector(u, -v.dot(u) / (u.lengthSq() || 1)); return v.lengthSq() > 4e-4 ? v : d.clone(); };
      const leg = this.reach(p, 'leg' + s, j['thigh' + s], at('an' + s), bow('hi' + s, 'kn' + s, 'an' + s, fwd), qp, p.bones['thigh' + s], p.bones['shin' + s]); p.bones['foot' + s].quaternion.setFromEuler(e1.set(0.45, s === 'L' ? 0.25 : -0.25, 0)); void leg;
      const arm = this.reach(p, 'arm' + s, j['up' + s], at('wr' + s), bow('sh' + s, 'el' + s, 'wr' + s, back), qc, p.bones['up' + s], p.bones['fo' + s]), g = p.gloves[s]; g.quaternion.setFromUnitVectors(ARM_IN[s], arm.dir); g.position.copy(arm.end).sub(t1.copy(GRIP[s]).applyQuaternion(g.quaternion));
    }
    const gun = p.guns[p.f.gun]; gun.position.copy(R.gun.p); gun.quaternion.copy(R.gun.q);
  }
  /** The chest of somebody who went down: where the camera on it is, and how it is turned. */
  chest(f) { const p = this.list.get(f), R = p?.rag; if (!R) return null; const b = p.bones.chest, turn = (this.turned ??= Q()), at = (this.at ??= V()); p.root.updateWorldMatrix(true, true); b.getWorldPosition(at); b.getWorldQuaternion(turn); at.add(t1.set(0, 0.12, 0.17).applyQuaternion(turn)); at.y = Math.max(R.floor + 0.09, at.y); turn.multiply(q2.setFromAxisAngle(UP, Math.PI)); return { at, turn }; }
  dispose() { this.scene.remove(this.group); }
}
