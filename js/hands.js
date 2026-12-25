// Your own arms and gun, seen from the camera on your chest. The gun has weight: it lags, overshoots and settles, the way
// something heavy does, and it points where you aim even when the camera hasn't caught up yet.
import * as THREE from 'three';
import { gunModel } from './people.js';

const HIP = { rifle: [0.085, -0.118, -0.09], smg: [0.085, -0.118, -0.11], shotgun: [0.085, -0.122, -0.09], pistol: [0.05, -0.1, -0.2] };
const SIGHT = { rifle: 0.069, smg: 0.069, shotgun: 0.063, pistol: 0.025 }, NEAR = { rifle: 0.1, smg: 0.08, shotgun: 0.09, pistol: -0.08 };
const mix = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

/** A weight on a spring. stiff: how fast it comes back. calm: 1 stops dead, less swings past. */
class Spring { constructor(stiff, calm) { Object.assign(this, { stiff, calm, x: 0, v: 0 }); } step(dt, to = 0) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * this.stiff * this.stiff - this.v * 2 * this.calm * this.stiff) * h; this.x += this.v * h; } return this.x; } }

// what you hold catches a little more light than the same thing across the room, or dark gloves turn into a black shape
const NEARER = new WeakMap();
function near(m) { let c = NEARER.get(m); if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.color.multiplyScalar(1.9); NEARER.set(m, c); } return c; }

export class Hands {
  constructor(camera, models, f) {
    Object.assign(this, { camera, group: new THREE.Group(), s: { x: new Spring(11, 0.55), y: new Spring(11, 0.55), roll: new Spring(8, 0.5), back: new Spring(24, 0.6), up: new Spring(19, 0.55), side: new Spring(15, 0.45), stepX: new Spring(9, 0.5), stepZ: new Spring(9, 0.5) }, bob: 0, show: 0, last: null, lower: 0, tilt: 0 }); camera.add(this.group); this.group.visible = false; if (!f) return;
    this.f = f; const side = f.team === 'attack' ? 'attack' : 'defend';
    this.guns = f.guns.map((g) => { const m = gunModel(models, g.id); this.group.add(m); return { id: g.id, m, mag: m.children[1] }; });
    this.left = models['handL_' + side].clone(true); this.right = models['handR_' + side].clone(true); this.group.add(this.left, this.right);
    this.tools = {}; for (const n of ['charge', 'horn', 'tin', 'bricks', 'gnomecam']) { const t = models[n].clone(true); t.visible = false; this.group.add(t); this.tools[n] = t; } this.tools.gnomecam.scale.setScalar(0.45); this.tools.bricks.scale.setScalar(0.18); this.tools.charge.scale.setScalar(0.6);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0011, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.35, 0.2), fog: false })); this.dot = dot; this.group.add(dot);
    this.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; if (o !== dot) o.material = near(o.material); } });
  }
  fired(s) { const k = s.pellets > 1 ? 1.7 : 0.8 + s.kick * 12, q = this.s; q.back.v = Math.min(60, q.back.v + 34 * k); q.up.v = Math.min(36, q.up.v + s.kick * 900 + 4); q.side.v += (Math.random() - 0.5) * 16 * k; q.roll.v += (Math.random() - 0.5) * 2.2 * k; }
  toolUsed(kind) { this.tool = { kind: { charge: 'charge', horn: 'horn', tin: 'tin', bricks: 'bricks', gnome: 'gnomecam' }[kind], t: 0.45 }; }
  draw(dt, turn, visible, time, off = null) {
    const { f, group: g } = this; g.visible = !!f && visible && f.alive; if (!g.visible) return;
    const ads = smooth(f.ads), gun = this.guns[f.gun], id = gun.id, h = HIP[id], pace = Math.hypot(f.vx, f.vz), k = 1 - Math.exp(-11 * dt);
    if (this.last !== f.gun) { this.last = f.gun; this.show = 0; } this.show = Math.min(1, this.show + dt / 0.32);
    this.guns.forEach((q, n) => { q.m.visible = n === f.gun; });
    const q = this.s, back = q.back.step(dt), up2 = q.up.step(dt), side = q.side.step(dt); this.bob += dt * pace * (f.running ? 2.15 : 2.75); this.lower = mix(this.lower, f.running || f.vault ? 1 : 0, 1 - Math.exp(-9 * dt)); this.tilt = mix(this.tilt, f.lean, k);
    const per = 0.016 / Math.max(dt, 0.004), lim = (v) => Math.max(-0.07, Math.min(0.07, v)), sx = q.x.step(dt, lim(turn.x * per * 0.8)), sy = q.y.step(dt, lim(turn.y * per * 0.8)), cy = Math.cos(f.yaw), siny = Math.sin(f.yaw), mx = q.stepX.step(dt, (f.vx * cy - f.vz * siny) * 0.0045), mz = q.stepZ.step(dt, -(f.vx * siny + f.vz * cy) * 0.0035), roll = q.roll.step(dt, lim(turn.x * per * 0.7) + mx * 2.2);
    const tuck = (this.tuck = mix(this.tuck ?? 0, this.close ?? 0, 1 - Math.exp(-10 * dt))), w = Math.min(1, pace / 3) * (1 - ads * 0.85), big = 1 + this.lower * 1.6, bx = Math.cos(this.bob) * 0.0085 * w * big, by = Math.cos(this.bob * 2 + 0.5) * 0.0065 * w * big, br = Math.sin(time * 1.5) * 0.0018 * (1 - ads * 0.7), l = this.lower * (1 - ads), up = 1 - smooth(this.show);
    let x = mix(h[0], 0, ads), y = mix(h[1], -SIGHT[id], ads), z = mix(h[2], NEAR[id], ads); const loose = 1 - ads * 0.82; x += bx - sx * 0.12 * loose - mx * loose + side * 0.003; y += by + br - up * 0.24 - l * 0.035 + sy * 0.1 * loose - tuck * 0.05 + back * 0.002 * (1 - ads); z += tuck * 0.17 - ads * 0.05 + back * (0.026 - 0.011 * ads) + mz * loose;
    let rx = up2 * (0.05 - 0.036 * ads) - up * 0.7 - l * (0.1 + Math.sin(this.bob * 2) * 0.05) - sy * 0.12 * (1 - ads) + 0.024 * (1 - ads) + tuck * 0.5 + Math.sin(time * 1.5 + 1) * 0.0022 * loose, ry = 0.022 * (1 - ads) + sx * 0.15 * (1 - ads) + l * (0.72 + Math.cos(this.bob) * 0.06) + side * 0.004 * loose + Math.sin(time * 0.83) * 0.004 * loose, rz = -0.03 * (1 - ads) - 0.05 * ads + roll * (1 - ads * 0.6) - this.tilt * 0.12 + l * 0.22;
    // the off hand, and the magazine in it
    let lx = 0, ly = 0, lz = 0, lr = 0, mag = 0; const s = f.stats; if (id === 'pistol') { lx = 0.004; ly = -0.052; lz = 0.265; } else if (id === 'shotgun') { lz = -0.02; ly = -0.005; } else if (id === 'smg') lz = 0.03;
    if (f.reload > 0) {
      const t = 1 - f.reload / s.reload, dip = smooth(t / 0.18) * smooth((1 - t) / 0.16); rz += dip * 0.42; rx += dip * 0.2; ry += dip * 0.12; y += dip * 0.03; z -= dip * 0.02; const knock = Math.exp(-(((t - 0.68) / 0.025) ** 2)), pull = Math.exp(-(((t - 0.82) / 0.03) ** 2)); y += knock * 0.012; rx += knock * 0.03; z += pull * 0.014; rz -= pull * 0.05;
      if (id === 'shotgun') { const c = Math.sin(t * Math.PI * 9); lz += dip * (0.17 + c * 0.05); ly -= dip * (0.03 + Math.max(0, -c) * 0.05); lx -= dip * 0.01; }
      else { const out = smooth((t - 0.16) / 0.16) * smooth((0.66 - t) / 0.16), at = smooth(t / 0.14) * smooth((0.88 - t) / 0.12); lz += at * 0.13; ly -= at * 0.075 + out * 0.24; lx -= at * 0.01 + out * 0.05; lr = at * 0.5; mag = out; if (t > 0.76 && t < 0.86) { rx += 0.025; y += 0.004; } }
    }
    gun.mag.position.set(-0.05 * mag, -0.26 * mag, 0.03 * mag); if (id === 'shotgun') gun.mag.position.z = f.wait > 0 && f.reload <= 0 ? Math.sin(Math.min(1, (0.62 - f.wait) / 0.45) * Math.PI) * 0.07 * (f.wait < 0.5 ? 1 : 0) : 0; if (id === 'shotgun') lz += gun.mag.position.z;
    // kicking, planting, throwing
    if (f.melee > 0) { const t = 1 - f.melee / 0.75, a = Math.sin(Math.min(1, t * 1.7) * Math.PI); x -= a * 0.03; y -= a * 0.03; z -= a * 0.1; ry += a * 0.5; rx -= a * 0.15; }
    const holding = f.busy ? ({ charge: 'charge', tin: 'tin' }[f.busy.kind] ?? 'hands') : null; this.away = mix(this.away ?? 0, holding || this.tool ? 1 : 0, 1 - Math.exp(-14 * dt)); if (this.tool && (this.tool.t -= dt) <= 0) this.tool = null;
    const a = this.away; y -= a * 0.17; rx -= a * 0.5; x += a * 0.05;
    for (const [n, t] of Object.entries(this.tools)) t.visible = false; const tool = holding && holding !== 'hands' ? holding : this.tool?.kind;
    if (tool && a > 0.05) { const t = this.tools[tool], push = this.tool ? Math.sin((1 - this.tool.t / 0.45) * Math.PI) : 0.6; t.visible = true; t.position.set(-0.06, -0.33 + a * 0.2, -0.42 - push * 0.12); t.rotation.set(tool === 'charge' ? 0 : 0.2, tool === 'charge' ? 0 : 0.6, 0); this.free = true; } else this.free = false;
    g.rotation.set(rx, ry, rz); g.position.set(x, y, z); if (off) { const turned = this.off ??= new THREE.Quaternion(), e = this.e ??= new THREE.Euler(0, 0, 0, 'YXZ'); turned.setFromEuler(e.set(off.pitch, off.yaw, 0)); g.position.applyQuaternion(turned); g.quaternion.premultiply(turned); }
    for (const t of Object.values(this.tools)) if (t.visible) { const e = this.camera; void e; t.position.sub(g.position); }
    this.left.position.set(lx, ly - (this.free ? -0.06 : 0), lz); this.left.rotation.set(0, 0, lr); this.right.position.set(0, 0, 0); this.left.visible = !(id === 'pistol' && f.running);
    this.dot.visible = ads > 0.5 && id !== 'pistol'; if (this.dot.visible) this.dot.position.set(0, SIGHT[id], id === 'rifle' ? -0.361 : -0.341);
  }
  /** The red dot shows where a bullet would go, wherever the eye behind it is, and is gone when that is outside the glass. */
  mark(point) {
    if (!this.dot?.visible) return; const { group: g, dot } = this, sight = dot.position.clone(), c = sight.clone().applyMatrix4(g.updateMatrix() ?? g.matrix), p = this.camera.worldToLocal(point.clone()); if (p.z > -0.1) return;
    p.multiplyScalar(c.z / p.z).applyMatrix4(g.matrix.clone().invert()); dot.visible = Math.hypot(p.x - sight.x, p.y - sight.y) < 0.019; dot.position.copy(p);
  }
  /** Where the barrel ends, in the world. */
  muzzle(out) { const id = this.guns[this.f.gun].id; return this.group.localToWorld(out.set(0, 0.005, { rifle: -0.86, smg: -0.74, shotgun: -0.9, pistol: -0.47 }[id])); }
  dispose() { this.camera.remove(this.group); }
}
