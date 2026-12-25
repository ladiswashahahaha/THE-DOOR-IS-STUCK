// Your own arms and gun, seen from the camera on your chest. The gun has weight: it lags, overshoots and settles, the way
// something heavy does, and it points where you aim even when the camera hasn't caught up yet.
import * as THREE from 'three';
import { FIT, assemble, lineOf, reticle, tipOf } from './gear.js';
import { Arms } from './arms.js';
import { holdOf } from './people.js';
import { ABILITIES, GUNS } from './ops.js';

const mix = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

/** A weight on a spring. stiff: how fast it comes back. calm: 1 stops dead, less swings past. */
class Spring { constructor(stiff, calm) { Object.assign(this, { stiff, calm, x: 0, v: 0 }); } step(dt, to = 0) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * this.stiff * this.stiff - this.v * 2 * this.calm * this.stiff) * h; this.x += this.v * h; } return this.x; } }

const FORWARD = new THREE.Vector3(0, 0, 1), t1 = new THREE.Vector3();
// what you hold catches a little more light than the same thing across the room, or dark gloves turn into a black shape
const NEARER = new WeakMap();
function near(m) { let c = NEARER.get(m); if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.color.multiplyScalar(1.6); NEARER.set(m, c); } return c; }

export class Hands {
  constructor(camera, models, f, look = 'attack1') {
    Object.assign(this, { camera, group: new THREE.Group(), s: { x: new Spring(11, 0.55), y: new Spring(11, 0.55), roll: new Spring(8, 0.5), back: new Spring(24, 0.6), up: new Spring(19, 0.55), side: new Spring(15, 0.45), stepX: new Spring(9, 0.5), stepZ: new Spring(9, 0.5) }, bob: 0, show: 0, last: null, lower: 0, tilt: 0 }); camera.add(this.group); this.group.visible = false; if (!f) return;
    this.f = f; 
    this.guns = f.guns.map((g) => { const m = assemble(models, g), see = reticle(g); this.group.add(m, see); return { id: g.id, g, m, see, home: see.position.clone(), mag: m.children[1], fit: FIT[g.id], line: lineOf(g), side: GUNS[g.id].slot === 'side' }; });
    this.arms = new Arms(models[look]); camera.add(this.arms.group);
    this.tools = {}; for (const [n, name] of [[f.gadget, f.gadget === 'camera' ? 'gnomecam' : f.gadget]]) { const t = models[name].clone(true); t.visible = false; this.group.add(t); this.tools[n] = t; } this.tools[f.gadget].scale.setScalar({ camera: 0.45, spikes: 0.18, charge: 0.6, tripwire: 0.3, extinguisher: 0.8 }[f.gadget] ?? 1);
    for (const g of [this.group, this.arms.group]) g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; if (!o.material.isMeshBasicMaterial) o.material = near(o.material); } });
  }
  fired(s) { const k = s.pellets > 1 ? 1.7 : 0.8 + s.kick * 12, q = this.s; q.back.v = Math.min(60, q.back.v + 34 * k); q.up.v = Math.min(36, q.up.v + s.kick * 900 + 4); q.side.v += (Math.random() - 0.5) * 16 * k; q.roll.v += (Math.random() - 0.5) * 2.2 * k; }
  toolUsed(kind) { if (ABILITIES[kind]) this.tool = { kind, t: 0.45 }; }
  draw(dt, turn, visible, time, off = null) {
    const { f, group: g } = this; g.visible = !!f && visible && f.alive; if (this.arms) this.arms.group.visible = g.visible; if (!g.visible) return;
    const ads = smooth(f.ads), gun = this.guns[f.gun], id = gun.id, h = gun.fit.hip, small = gun.side, pace = Math.hypot(f.vx, f.vz), k = 1 - Math.exp(-11 * dt);
    if (this.last !== f.gun) { this.last = f.gun; this.show = 0; } this.show = Math.min(1, this.show + dt / 0.32);
    this.guns.forEach((q, n) => { q.m.visible = n === f.gun; });
    const q = this.s, back = q.back.step(dt), up2 = q.up.step(dt), side = q.side.step(dt); this.bob += dt * pace * (f.running ? 2.15 : 2.75); this.lower = mix(this.lower, f.running || f.vault ? 1 : 0, 1 - Math.exp(-9 * dt)); this.tilt = mix(this.tilt, f.lean, k);
    const per = 0.016 / Math.max(dt, 0.004), lim = (v) => Math.max(-0.07, Math.min(0.07, v)), sx = q.x.step(dt, lim(turn.x * per * 0.8)), sy = q.y.step(dt, lim(turn.y * per * 0.8)), cy = Math.cos(f.yaw), siny = Math.sin(f.yaw), mx = q.stepX.step(dt, (f.vx * cy - f.vz * siny) * 0.0045), mz = q.stepZ.step(dt, -(f.vx * siny + f.vz * cy) * 0.0035), roll = q.roll.step(dt, lim(turn.x * per * 0.7) + mx * 2.2);
    const tuck = (this.tuck = mix(this.tuck ?? 0, this.close ?? 0, 1 - Math.exp(-10 * dt))), w = Math.min(1, pace / 3) * (1 - ads * 0.85), big = 1 + this.lower * 1.6, bx = Math.cos(this.bob) * 0.0085 * w * big, by = Math.cos(this.bob * 2 + 0.5) * 0.0065 * w * big, br = Math.sin(time * 1.5) * 0.0018 * (1 - ads * 0.7), l = this.lower * (1 - ads), up = 1 - smooth(this.show);
    let x = mix(h[0], 0, ads), y = mix(h[1], -gun.line, ads), z = mix(h[2], gun.fit.near + (gun.g.parts?.sight === 'scope' ? 0.12 : 0), ads); const loose = 1 - ads * 0.82; x += bx - sx * 0.12 * loose - mx * loose + side * 0.003; y += by + br - up * 0.24 - l * 0.035 + sy * 0.1 * loose - tuck * 0.05 + back * 0.002 * (1 - ads); z += tuck * 0.17 - ads * 0.05 + back * (0.026 - 0.011 * ads) + mz * loose;
    let rx = up2 * (0.05 - 0.036 * ads) - up * 0.7 - l * (0.1 + Math.sin(this.bob * 2) * 0.05) - sy * 0.12 * (1 - ads) + 0.024 * (1 - ads) + tuck * 0.5 + Math.sin(time * 1.5 + 1) * 0.0022 * loose, ry = 0.022 * (1 - ads) + sx * 0.15 * (1 - ads) + l * (0.72 + Math.cos(this.bob) * 0.06) + side * 0.004 * loose + Math.sin(time * 0.83) * 0.004 * loose, rz = -0.03 * (1 - ads) - 0.05 * ads + roll * (1 - ads * 0.6) - this.tilt * 0.12 + l * 0.22;
    // the off hand, and the magazine in it
    let [lx, ly, lz] = gun.fit.off, lr = 0, mag = 0; const s = f.stats;
    if (f.reload > 0) {
      const t = 1 - f.reload / s.reload, dip = smooth(t / 0.18) * smooth((1 - t) / 0.16); rz += dip * 0.42; rx += dip * 0.2; ry += dip * 0.12; y += dip * 0.03; z -= dip * 0.02; const knock = Math.exp(-(((t - 0.68) / 0.025) ** 2)), pull = Math.exp(-(((t - 0.82) / 0.03) ** 2)); y += knock * 0.012; rx += knock * 0.03; z += pull * 0.014; rz -= pull * 0.05;
      if (id === 'shotgun') { const c = Math.sin(t * Math.PI * 9); lz += dip * (0.17 + c * 0.05); ly -= dip * (0.03 + Math.max(0, -c) * 0.05); lx -= dip * 0.01; }
      else { const out = smooth((t - 0.16) / 0.16) * smooth((0.66 - t) / 0.16), at = smooth(t / 0.14) * smooth((0.88 - t) / 0.12); lz += at * 0.13; ly -= at * 0.075 + out * 0.24; lx -= at * 0.01 + out * 0.05; lr = at * 0.5; mag = out; if (t > 0.76 && t < 0.86) { rx += 0.025; y += 0.004; } }
    }
    gun.mag.position.set(-0.05 * mag, -0.26 * mag, 0.03 * mag); if (id === 'shotgun') gun.mag.position.z = f.wait > 0 && f.reload <= 0 ? Math.sin(Math.min(1, (0.62 - f.wait) / 0.45) * Math.PI) * 0.07 * (f.wait < 0.5 ? 1 : 0) : 0; if (id === 'shotgun') lz += gun.mag.position.z;
    // kicking, planting, throwing
    if (f.melee > 0) { const t = 1 - f.melee / 0.75, a = Math.sin(Math.min(1, t * 1.7) * Math.PI); x -= a * 0.03; y -= a * 0.03; z -= a * 0.1; ry += a * 0.5; rx -= a * 0.15; }
    const holding = f.busy ? (this.tools[f.busy.kind] ? f.busy.kind : 'hands') : null; this.away = mix(this.away ?? 0, holding || this.tool ? 1 : 0, 1 - Math.exp(-14 * dt)); if (this.tool && (this.tool.t -= dt) <= 0) this.tool = null;
    const a = this.away; y -= a * 0.17; rx -= a * 0.5; x += a * 0.05;
    for (const [n, t] of Object.entries(this.tools)) t.visible = false; const tool = holding && holding !== 'hands' ? holding : this.tool?.kind;
    if (tool && a > 0.05) { const t = this.tools[tool], push = this.tool ? Math.sin((1 - this.tool.t / 0.45) * Math.PI) : 0.6; t.visible = true; t.position.set(-0.06, -0.33 + a * 0.2, -0.42 - push * 0.12); t.rotation.set(tool === 'charge' ? 0 : 0.2, tool === 'charge' ? 0 : 0.6, 0); this.free = true; } else this.free = false;
    g.rotation.set(rx, ry, rz); g.position.set(x, y, z); if (off) { const turned = this.off ??= new THREE.Quaternion(), e = this.e ??= new THREE.Euler(0, 0, 0, 'YXZ'); turned.setFromEuler(e.set(off.pitch, off.yaw, 0)); g.position.applyQuaternion(turned); g.quaternion.premultiply(turned); }
    for (const t of Object.values(this.tools)) if (t.visible) { const e = this.camera; void e; t.position.sub(g.position); }
    // the arms follow: each palm to its place on the gun, or to whatever else it is doing
    g.updateMatrix(); const A = this.arms, spin = new THREE.Quaternion().setFromAxisAngle(FORWARD, lr); let on = 0;
    for (const s of ['L', 'R']) {
      const H = holdOf(s, id), palm = H.at.clone(), fingers = H.f.clone(), thumb = H.side.clone(); if (s === 'L') { palm.add(t1.set(lx, ly, lz)); fingers.applyQuaternion(spin); thumb.applyQuaternion(spin); } palm.applyMatrix4(g.matrix); fingers.applyQuaternion(g.quaternion); thumb.applyQuaternion(g.quaternion);
      if (s === 'L' && a > 0.02) { const w = Math.sin(time * 9) * 0.02 * (this.tool ? 0 : 1), push = this.tool ? Math.sin((1 - this.tool.t / 0.45) * Math.PI) : 0.6; palm.lerp(t1.set(-0.09 + w, -0.2 + w * 0.6, -0.4 - push * 0.12), a); fingers.lerp(t1.set(0.35, 0.25, -0.9), a); thumb.lerp(t1.set(0.5, 0.8, 0.2), a); on = a; }
      if (s === 'L' && small && this.lower > 0.02) palm.lerp(t1.set(-0.24, -0.42, -0.22), this.lower * (1 - ads));
      A.put(s, palm, fingers, thumb);
    }
    A.pose({ L: [small ? 'hold' : 'guard', 'loose', Math.max(on * 0.5, mag * 0.3)], R: [f.wait > 0 || ads > 0.5 ? 'trigger' : 'grip', 'trigger', f.wait > 0 ? 1 : 0] }, ads * 0.5);
    this.guns.forEach((q, n) => { q.see.visible = n === f.gun && ads > 0.5; q.see.position.copy(q.home); if (q.g.parts) q.m.children[2].visible = !(q.g.parts.sight === 'scope' && ads > 0.5); });
  }
  /** The red dot shows where a bullet would go, wherever the eye behind it is, and is gone when that is outside the glass. */
  mark(point) {
    const gun = this.guns?.[this.f.gun]; if (!gun?.g.parts || !gun.see.visible) return; const g = this.group, dot = gun.see, sight = dot.position.clone(), c = sight.clone().applyMatrix4(g.updateMatrix() ?? g.matrix), p = this.camera.worldToLocal(point.clone()); if (p.z > -0.1) return;
    p.multiplyScalar(c.z / p.z).applyMatrix4(g.matrix.clone().invert()); dot.visible = Math.hypot(p.x - sight.x, p.y - sight.y) < 0.019; dot.position.copy(p);
  }
  /** Where the barrel ends, in the world. */
  muzzle(out) { return this.group.localToWorld(tipOf(this.guns[this.f.gun].g, out)); }
  dispose() { this.camera.remove(this.group); if (this.arms) this.camera.remove(this.arms.group); }
}
