// Your own hands and gun: raised, lowered, reloading, kicking, and swaying as you walk.
import * as THREE from 'three';
import { gunModel } from './people.js';

const HIP = { rifle: [0.115, -0.145, -0.03], smg: [0.115, -0.145, -0.05], shotgun: [0.115, -0.15, -0.03], pistol: [0.08, -0.13, -0.1] };
const SIGHT = { rifle: 0.069, smg: 0.069, shotgun: 0.063, pistol: 0.025 }, NEAR = { rifle: 0.1, smg: 0.08, shotgun: 0.09, pistol: -0.08 };
const mix = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export class Hands {
  constructor(camera, models, f) {
    Object.assign(this, { camera, group: new THREE.Group(), kickBack: 0, kickUp: 0, sway: { x: 0, y: 0 }, bob: 0, show: 0, last: null, lower: 0, tilt: 0 }); camera.add(this.group); this.group.visible = false; if (!f) return;
    this.f = f; const side = f.team === 'attack' ? 'attack' : 'defend';
    this.guns = f.guns.map((g) => { const m = gunModel(models, g.id); this.group.add(m); return { id: g.id, m, mag: m.children[1] }; });
    this.left = models['handL_' + side].clone(true); this.right = models['handR_' + side].clone(true); this.group.add(this.left, this.right);
    this.tools = {}; for (const n of ['charge', 'horn', 'tin', 'bricks', 'gnomecam']) { const t = models[n].clone(true); t.visible = false; this.group.add(t); this.tools[n] = t; } this.tools.gnomecam.scale.setScalar(0.45); this.tools.bricks.scale.setScalar(0.18); this.tools.charge.scale.setScalar(0.6);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0011, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.35, 0.2), fog: false })); this.dot = dot; this.group.add(dot);
    this.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
  }
  fired(s) { this.kickBack = Math.min(1.6, this.kickBack + (s.pellets > 1 ? 1.5 : 0.75)); this.kickUp = Math.min(1.4, this.kickUp + s.kick * 26); }
  toolUsed(kind) { this.tool = { kind: { charge: 'charge', horn: 'horn', tin: 'tin', bricks: 'bricks', gnome: 'gnomecam' }[kind], t: 0.45 }; }
  draw(dt, turn, visible, time) {
    const { f, group: g } = this; g.visible = !!f && visible && f.alive; if (!g.visible) return;
    const ads = smooth(f.ads), gun = this.guns[f.gun], id = gun.id, h = HIP[id], pace = Math.hypot(f.vx, f.vz), k = 1 - Math.exp(-11 * dt);
    if (this.last !== f.gun) { this.last = f.gun; this.show = 0; } this.show = Math.min(1, this.show + dt / 0.32);
    this.guns.forEach((q, n) => { q.m.visible = n === f.gun; });
    this.kickBack *= Math.exp(-15 * dt); this.kickUp *= Math.exp(-11 * dt); this.bob += dt * pace * 2.75; this.lower = mix(this.lower, f.running || f.vault ? 1 : 0, 1 - Math.exp(-9 * dt)); this.tilt = mix(this.tilt, f.lean, k);
    this.sway.x = mix(this.sway.x, Math.max(-0.05, Math.min(0.05, turn.x * 0.9)), k); this.sway.y = mix(this.sway.y, Math.max(-0.05, Math.min(0.05, turn.y * 0.9)), k);
    const w = Math.min(1, pace / 3) * (1 - ads * 0.85), bx = Math.cos(this.bob) * 0.009 * w, by = -Math.abs(Math.sin(this.bob)) * 0.011 * w, br = Math.sin(time * 1.5) * 0.0018 * (1 - ads * 0.7), l = this.lower * (1 - ads), up = 1 - smooth(this.show);
    let x = mix(h[0], 0, ads), y = mix(h[1], -SIGHT[id], ads), z = mix(h[2], NEAR[id], ads); x += bx - this.sway.x * 0.35 * (1 - ads * 0.7); y += by + br - up * 0.24 - l * 0.075 + this.sway.y * 0.3 * (1 - ads * 0.7); z += this.kickBack * (0.02 - 0.008 * ads);
    let rx = this.kickUp * (0.05 - 0.034 * ads) - up * 0.7 - l * 0.32 - this.sway.y * 0.6 * (1 - ads), ry = 0.02 * (1 - ads) + this.sway.x * 0.8 * (1 - ads) + l * 0.55, rz = -0.02 * (1 - ads) + this.sway.x * 1.1 - this.tilt * 0.1;
    // the off hand, and the magazine in it
    let lx = 0, ly = 0, lz = 0, lr = 0, mag = 0; const s = f.stats; if (id === 'pistol') { lx = 0.004; ly = -0.052; lz = 0.265; } else if (id === 'shotgun') { lz = -0.02; ly = -0.005; } else if (id === 'smg') lz = 0.03;
    if (f.reload > 0) {
      const t = 1 - f.reload / s.reload, dip = smooth(t / 0.18) * smooth((1 - t) / 0.16); rz += dip * 0.32; rx += dip * 0.12; y -= dip * 0.02;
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
    g.position.set(x, y, z); g.rotation.set(rx, ry, rz);
    for (const t of Object.values(this.tools)) if (t.visible) { const e = this.camera; void e; t.position.sub(g.position); }
    this.left.position.set(lx, ly - (this.free ? -0.06 : 0), lz); this.left.rotation.set(0, 0, lr); this.right.position.set(0, 0, 0); this.left.visible = !(id === 'pistol' && f.running);
    this.dot.visible = ads > 0.5 && id !== 'pistol'; if (this.dot.visible) this.dot.position.set(0, SIGHT[id], id === 'rifle' ? -0.361 : -0.341);
  }
  /** Where the barrel ends, in the world. */
  muzzle(out) { const id = this.guns[this.f.gun].id; return this.group.localToWorld(out.set(0, 0.005, { rifle: -0.86, smg: -0.74, shotgun: -0.9, pistol: -0.47 }[id])); }
  dispose() { this.camera.remove(this.group); }
}
