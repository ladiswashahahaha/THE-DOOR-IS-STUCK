// Your own arms and gun, seen from the camera on your chest. The gun has weight: it lags, overshoots and settles, the way
// something heavy does, and it points where you aim even when the camera hasn't caught up yet.
import * as THREE from 'three';
import { FIT, PLACES, assemble, boltAt, crane, opens, handFrame, lineOf, reticle, tipOf } from './gear.js';
import { Arms } from './arms.js';
import { holdOf } from './people.js';
import { GUNS } from './ops.js';
import { BODY, weak, blow, bolting, heldAt, loading, swapping, tossing, work, propped } from './acts.js';

const mix = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

/** A weight on a spring. stiff: how fast it comes back. calm: 1 stops dead, less swings past. */
class Spring { constructor(stiff, calm) { Object.assign(this, { stiff, calm, x: 0, v: 0 }); } step(dt, to = 0) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * this.stiff * this.stiff - this.v * 2 * this.calm * this.stiff) * h; this.x += this.v * h; } return this.x; } }

const UPWARD = new THREE.Vector3(0, 1, 0), t1 = new THREE.Vector3(), ROUND = new THREE.Quaternion(0, 1, 0, 0); // half a turn, so the ring faces the hand that pulls it
// what you hold catches a little more light than the same thing across the room, or dark gloves turn into a black shape
const NEARER = new WeakMap();
function near(m) { let c = NEARER.get(m); if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.color.multiplyScalar(1.6); NEARER.set(m, c); } return c; }

export class Hands {
  constructor(camera, models, f, look = 'attack1') {
    Object.assign(this, { camera, group: new THREE.Group(), s: { x: new Spring(11, 0.55), y: new Spring(11, 0.55), roll: new Spring(8, 0.5), back: new Spring(24, 0.6), up: new Spring(19, 0.55), side: new Spring(15, 0.45), stepX: new Spring(9, 0.5), stepZ: new Spring(9, 0.5) }, bob: 0, show: 0, last: null, lower: 0, tilt: 0 }); camera.add(this.group); this.group.visible = false; if (!f) return;
    this.f = f; 
    this.guns = f.guns.map((g) => { const m = assemble(models, g, true), see = reticle(g); this.group.add(m, see); return { id: g.id, g, m, see, home: see.position.clone(), mag: m.children[1], slide: m.getObjectByName('slide'), brass: m.children[1].getObjectsByProperty('isMesh', true).filter((o) => o.material.name === 'brass'), fit: FIT[g.id], line: lineOf(g), side: GUNS[g.id].slot === 'side' }; });
    this.arms = new Arms(models[look]); camera.add(this.arms.group);
    this.tools = {}; for (const n of ['flash', 'smoke', 'frag', 'satchel']) if (f.gadget === n) { const t = models[n].clone(true); t.visible = false; camera.add(t); this.tools[n] = t; }
    if (f.gadget === 'shield') { this.shield = models.shield.clone(true); this.shield.visible = false; camera.add(this.shield); }
    this.kit = new THREE.Group(); camera.add(this.kit); for (const n of ['hammer', 'bar', 'drill', 'shell', 'pair', 'loader', 'ring']) { const t = models[n].clone(); t.name = n; t.visible = false; this.kit.add(t); }
    for (const g of [this.group, this.arms.group, this.kit, ...(this.shield ? [this.shield] : []), ...Object.values(this.tools)]) g.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = !o.material.isMeshBasicMaterial; o.onBeforeShadow = (r, q, c, light, geo) => { if (light.userData.own) geo.setDrawRange(0, 0); }; o.onAfterShadow = (r, q, c, light, geo) => geo.setDrawRange(0, Infinity); /* the shadow of your own arms and gun, but not from the light on that gun */ if (!o.material.isMeshBasicMaterial) o.material = near(o.material); } });
  }
  fired(s) { this.cycle = 1; const k = s.pellets > 1 ? 2.2 : 1 + s.kick * 22, q = this.s; q.back.v = Math.min(130, q.back.v + 58 * k); q.up.v = Math.min(90, q.up.v + s.kick * 1500 + 7); q.side.v += (Math.random() - 0.5) * 34 * k; q.roll.v += (Math.random() - 0.5) * 5 * k; }
  draw(dt, turn, visible, time, off = null) {
    const { f, group: g } = this; g.visible = !!f && visible && f.alive; if (this.arms) this.arms.group.visible = this.kit.visible = g.visible; if (this.shield) this.shield.visible = g.visible && f.shield > 0.01; if (!g.visible) { for (const t of Object.values(this.tools ?? {})) t.visible = false; return; }
    const ads = smooth(f.ads), gun = this.guns[f.gun], id = gun.id, h = gun.fit.hip, small = gun.side, pace = Math.hypot(f.vx, f.vz), k = 1 - Math.exp(-11 * dt);
    this.show = Math.min(1, this.show + dt / 0.5);
    this.guns.forEach((q, n) => { q.m.visible = n === f.gun; });
    const q = this.s, back = q.back.step(dt), up2 = q.up.step(dt), side = q.side.step(dt); this.bob += dt * pace * (f.running ? 2.15 : 2.75); this.lower = mix(this.lower, f.running || f.vault ? 1 : 0, 1 - Math.exp(-9 * dt)); this.tilt = mix(this.tilt, f.lean, k);
    const per = 0.016 / Math.max(dt, 0.004), lim = (v) => Math.max(-0.07, Math.min(0.07, v)), sx = q.x.step(dt, lim(turn.x * per * 0.8)), sy = q.y.step(dt, lim(turn.y * per * 0.8)), cy = Math.cos(f.yaw), siny = Math.sin(f.yaw), mx = q.stepX.step(dt, (f.vx * cy - f.vz * siny) * 0.0045), mz = q.stepZ.step(dt, -(f.vx * siny + f.vz * cy) * 0.0035), roll = q.roll.step(dt, lim(turn.x * per * 0.7) + mx * 2.2);
    const tuck = (this.tuck = mix(this.tuck ?? 0, this.close ?? 0, 1 - Math.exp(-10 * dt))), w = Math.min(1, pace / 3) * (1 - ads * 0.85), big = 1 + this.lower * 1.6, bx = Math.cos(this.bob) * 0.0085 * w * big, by = Math.cos(this.bob * 2 + 0.5) * 0.0065 * w * big, br = Math.sin(time * 1.5) * 0.0018 * (1 - ads * 0.7), l = this.lower * (1 - ads), up = 1 - smooth(this.show);
    let x = mix(h[0], 0, ads), y = mix(h[1], -gun.line, ads), z = mix(h[2], gun.fit.near + (gun.g.parts?.sight === 'scope' ? 0.12 : 0), ads); const loose = 1 - ads * 0.82; x += bx - sx * 0.12 * loose - mx * loose + side * 0.003; y += by + br - up * 0.24 - l * 0.035 + sy * 0.1 * loose - tuck * 0.05 + back * 0.002 * (1 - ads); z += tuck * 0.17 - ads * 0.05 + Math.min(2.4, back) * (0.03 - 0.012 * ads) + mz * loose;
    let rx = up2 * (0.05 - 0.036 * ads) - up * 0.7 - l * (0.1 + Math.sin(this.bob * 2) * 0.05) - sy * 0.12 * (1 - ads) + 0.024 * (1 - ads) + tuck * 0.5 + Math.sin(time * 1.5 + 1) * 0.0022 * loose, ry = 0.022 * (1 - ads) + sx * 0.15 * (1 - ads) + l * (0.72 + Math.cos(this.bob) * 0.06) + side * 0.004 * loose + Math.sin(time * 0.83) * 0.004 * loose, rz = -0.03 * (1 - ads) - 0.05 * ads + roll * (1 - ads * 0.6) - this.tilt * 0.12 + l * 0.22;
    // reloading: how the gun is held, and what gives when something is pushed home
    let [lx, ly, lz] = gun.fit.off; const load = f.load && f.reload > 0 ? (this.rl = loading(f.load, this.rl)) : null, places = PLACES[id]; this.cycle = Math.max(0, (this.cycle ?? 0) - dt / 0.075);
    if (load) { const o = heldAt(small, load.pose), j = load.jolt; x += o[0]; y += o[1] + j * 0.013; z += o[2] - j * 0.004; rx += o[3] + j * 0.035; ry += o[4]; rz += o[5] - j * 0.03; }
    const pump = id === 'shotgun' ? (load ? load.slide * 0.075 : f.wait > 0 && f.wait < 0.5 ? Math.sin(Math.min(1, (0.5 - f.wait) / 0.36) * Math.PI) * 0.075 : 0) : 0; lz += pump;
    const work2 = bolting(f, id, (this.bolt ??= {})), C = work2?.on && !f.change && !f.toss && !f.busy ? work2 : null; if (C) { rz += C.turn * 0.05 - C.back * 0.03; rx += C.back * 0.03 * (1 - ads * 0.5); z += C.back * 0.008; x -= C.hand * 0.006; }
    // one gun goes down, the other comes up: the long one hangs from its strap, the short one lives at the hip
    const C0 = swapping(f.change), off0 = f.change ? (f.change.done ? 1 - C0.out : C0.away) : 0; if (off0) { if (small) { x += off0 * 0.16; y -= off0 * 0.3; z += off0 * 0.12; rx -= off0 * 1.0; rz -= off0 * 0.3; } else { x -= off0 * 0.13; y -= off0 * 0.27; z -= off0 * 0.02; rx -= off0 * 0.5; ry += off0 * 0.5; rz += off0 * 0.95; } }
    // kicking, planting, throwing
    const { wind, thrust } = blow(f.kick); if (f.kick) { if (f.kick.style === 'boot') { const w = Math.max(wind, thrust); x += w * 0.17; y -= w * 0.07 + thrust * 0.03; z += w * 0.1; rx += w * 0.95; ry -= w * 0.25; rz -= w * 0.3; } else { const w = Math.max(wind, thrust); x += w * 0.1 - thrust * 0.12; y += w * 0.03 + thrust * 0.1; z -= w * 0.12 + thrust * 0.26; ry += w * 1.5 + thrust * 0.75; rx += w * 0.25; rz += w * 0.2; } }
    const job = f.busy?.at ? f.busy : null, toss = tossing(f.toss); this.away = mix(this.away ?? 0, (f.busy && !job) ? 1 : 0, 1 - Math.exp(-14 * dt)); const a = this.away; this.slung = mix(this.slung ?? 0, job ? 1 : 0, 1 - Math.exp(-9 * dt)); const hang = Math.max(this.slung, toss?.home ?? 0); y -= hang * 0.36 + a * 0.17; z += hang * 0.1; x += a * 0.05 - hang * 0.05; rx -= a * 0.5 + hang * 0.45; rz += hang * 0.35;
    const plate = this.shield ? smooth(f.shield) : 0; if (plate) { x += plate * (0.075 - 0.02 * ads); z -= plate * 0.06; ry += plate * 0.03 * (1 - ads); }
    { const w = weak(f); rx += (Math.sin(time * 47) + Math.sin(time * 33 + 2)) * 0.0035 * w * loose; rz += (Math.sin(time * 39 + 1) + Math.sin(time * 57)) * 0.005 * w; y += Math.sin(time * 44) * 0.0012 * w * loose; }
    const r = f.rope, climb = (this.climb = mix(this.climb ?? 0, r && !load && !job && !toss && !f.change && f.ads < 0.2 && (Math.abs(r.v ?? 0) > 0.15 || r.t < 0.7) ? 1 : 0, 1 - Math.exp(-8 * dt))); if (climb > 0.01) { x += climb * 0.07; y -= climb * 0.04; rx += climb * 0.2; rz -= climb * 0.3; }
    const sink = (this.sink = mix(this.sink ?? f.low, f.low, 1 - Math.exp(-9 * dt))), late = f.low - sink; y += late * 0.07 * loose; rx -= late * 0.16 * loose; // the gun is a moment behind the knees
    const prop = load || job || toss || f.change ? 0 : propped(f.flat); if (prop) { x += prop * 0.05; y -= prop * 0.05; rx += prop * 0.3; rz -= prop * 0.45; ry += prop * 0.2; }
    g.rotation.set(rx, ry, rz); g.position.set(x, y, z); if (off) { const turned = this.off ??= new THREE.Quaternion(), e = this.e ??= new THREE.Euler(0, 0, 0, 'YXZ'); turned.setFromEuler(e.set(off.pitch, off.yaw, 0)); g.position.applyQuaternion(turned); g.quaternion.premultiply(turned); }
    // at work: each hand to its place on the real thing in front of you
    let jobs = null; for (const t of this.kit.children) t.visible = false;
    if (job) {
      const W = (this.work = work(job, this.work)), C = this.camera, inv = (this.inv ??= new THREE.Matrix4()).copy(C.matrixWorld).invert(), c = Math.cos(f.yaw), n = Math.sin(f.yaw), V = (a, b, d) => new THREE.Vector3(a, b, d), put = ([r, u, o]) => { const p = V(job.at.x + c * r + n * o, job.at.y + W.rise + u, job.at.z - n * r + c * o).applyMatrix4(inv), l = p.length(); if (l > 0.82) p.multiplyScalar(0.82 / l); return p; };
      const carry = W.carry, dir = ([r, u, o]) => V(c * r + n * o, u, -n * r + c * o).transformDirection(inv), way = dir(W.way), into = dir([0, 0.3, -1]), drill = W.tool === 'drill', hold = drill ? dir([0, -0.25, -1]) : way.clone().cross(into).cross(way).normalize(); jobs = { L: { at: put(W.L), f: into, side: dir([0.6, 0.8, 0]) }, R: { at: put(W.R), f: W.tool ? hold : into, side: drill ? dir([0, 1, 0]) : W.tool ? way : dir([-0.6, 0.8, 0]) } }; if (carry) for (const h of [jobs.L, jobs.R]) { h.f = dir([0, -1, 0]); h.side = dir([0, 0, -1]); }
      const t = W.tool && this.kit.getObjectByName(W.tool); if (t) { const z = dir(drill ? [0, -1, 0] : [0, 0, -1]); z.addScaledVector(way, -z.dot(way)).normalize(); t.position.copy(jobs.R.at); t.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(way.clone().cross(z), way, z)); t.visible = this.slung > 0.4; }
    }
    // the arms follow: each palm to its place on the gun, or to whatever else it is doing
    g.updateMatrix(); const A = this.arms, T = this.held ??= { L: null, R: null }, vec = ([p, q, w]) => ({ at: new THREE.Vector3(...p), f: new THREE.Vector3(...q).normalize(), side: new THREE.Vector3(...w).normalize() }), open = load?.open ?? 0, arm = this.arm0 ??= new THREE.Matrix4(); crane(id, open, arm); const under = small && !gun.fit.fore;
    const onGun = (h, m = null) => { const o = { at: h.at.clone(), f: h.f.clone(), side: h.side.clone(), grasp: h.grasp }; if (m) { o.at.applyMatrix4(m); o.f.transformDirection(m); o.side.transformDirection(m); } o.at.applyMatrix4(g.matrix); o.f.applyQuaternion(g.quaternion); o.side.applyQuaternion(g.quaternion); return o; };
    const place = (n) => (n === 'guard' ? onGun({ at: holdOf('L', id).at.clone().add(t1.set(lx, ly, lz)), f: holdOf('L', id).f, side: holdOf('L', id).side, grasp: under ? 'hold' : 'guard' }, id === 'sawnoff' ? arm : null) : places[n] ? onGun(places[n], opens(id) && !places[n].still ? arm : null) : { ...vec(BODY.pouch), grasp: 'hold' });
    const blend = (p, q, w) => { p.at.lerp(q.at, w); p.f.lerp(q.f, w); p.side.lerp(q.side, w); if (w > 0.5 && q.grasp) p.grasp = q.grasp; return p; }; let on = 0;
    const hand = { L: place('guard'), R: { ...onGun(holdOf('R', id)), grasp: 'grip' } }, { L, R } = hand;
    if (load) { const [from, to, w] = load.hand; Object.assign(L, place(from)); const up = to === 'pouch' || from === 'pouch' ? Math.sin(w * Math.PI) * 0.03 : 0; blend(L, place(to), w); L.at.x -= up; }
    if (C) { const h = places.handle, m = boltAt(C, (this.m4 ??= new THREE.Matrix4())); blend(R, onGun({ at: h.at.clone().applyMatrix4(m), f: h.f, side: h.side, grasp: 'grip' }), C.hand); }
    if (jobs) { on = this.slung; blend(L, { at: jobs.L.at, f: jobs.L.f, side: jobs.L.side, grasp: this.work.carry ? 'grip' : 'loose' }, on); blend(R, { at: jobs.R.at, f: jobs.R.f, side: jobs.R.side, grasp: this.work.tool || this.work.carry ? 'grip' : 'loose' }, on); }
    else if (a > 0.02) { const w = Math.sin(time * 9) * 0.02; blend(L, { at: t1.set(-0.09 + w, -0.2 + w * 0.6, -0.45).clone(), f: new THREE.Vector3(0.35, 0.25, -0.9), side: new THREE.Vector3(0.5, 0.8, 0.2), grasp: 'loose' }, a); }
    if (f.change) { const w = smooth((off0 - 0.35) / 0.5); if (small || f.change.done || w > 0) { const rest = vec([[-0.24, -0.46, -0.2], [0.2, -0.5, -0.85], [0.7, 0.6, 0]]); if (small) blend(L, rest, smooth((off0 - 0.12) / 0.3)); else blend(R, vec(BODY.hip), f.change.done ? smooth((off0 - 0.55) / 0.35) : smooth((off0 - 0.4) / 0.5)); } }
    if (toss) { // pin, wind-up, throw
      const t = f.toss.t, B = BODY, rest = vec([[-0.24, -0.44, -0.24], [0.2, -0.4, -0.9], [0.7, 0.6, 0]]), S = vec(B.pouch); for (const [q, w] of [[B.show, smooth((t - 0.24) / 0.18)], [B.wind, smooth((t - 0.58) / 0.24)], [B.fling, smooth((t - 0.85) / 0.13)], [B.after, smooth((t - 0.98) / 0.2)]]) blend(S, vec(q), w); void rest; S.grasp = t < 0.98 ? 'hold' : 'loose'; blend(L, S, toss.home);
      const P = vec(B.pin); blend(P, vec(B.pull), toss.pull); P.grasp = 'grip'; blend(R, P, smooth((t - 0.2) / 0.18) * (1 - smooth((t - 0.76) / 0.25)));
    }
    if (f.kick?.style === 'boot') { const w = Math.max(wind, thrust); blend(L, vec([[-0.5, -0.16 - thrust * 0.05, -0.3], [-0.5, 0.1, -0.85], [0.6, 0.7, 0]]), w); }
    if (f.vault) { const v = f.vault, u = Math.min(1, v.t), w = smooth(u / 0.18) * smooth((0.7 - u) / 0.2), p = t1.set((v.x + v.to.x) / 2 - Math.cos(f.yaw) * 0.2, Math.max(v.y, v.to.y) + 0.95, (v.z + v.to.z) / 2 + Math.sin(f.yaw) * 0.2); this.camera.worldToLocal(p); if (p.length() > 0.78) p.setLength(0.78); blend(L, { at: p.clone(), f: new THREE.Vector3(0.2, -0.3, -0.93), side: new THREE.Vector3(1, 0, 0.1), grasp: 'loose' }, w); }
    if (r && climb > 0.01) { const X = r.axis === 'x', near = (r.face - (X ? f.z : f.x)) * 0.44, up = 1.24 + (r.v < 0 ? 0.03 * Math.sin(time * 9) : 0.12 * Math.sin(f.y * 5)), p = new THREE.Vector3(f.x + (X ? Math.cos(f.yaw) * 0.12 : near), f.y + up, f.z + (X ? near : -Math.sin(f.yaw) * 0.12)); this.camera.worldToLocal(p); if (p.length() > 0.7) p.setLength(0.7); blend(L, { at: p, f: new THREE.Vector3(0.75, 0.25, -0.6), side: new THREE.Vector3(0.1, 0.95, 0.2), grasp: 'hold' }, climb); } // the left hand rides on the rope
    if (prop) { const s = Math.sin(f.yaw), c = Math.cos(f.yaw), p = new THREE.Vector3(f.x - s * 0.6 - c * 0.17, f.y + 0.035, f.z - c * 0.6 + s * 0.17); this.camera.worldToLocal(p); if (p.length() > 0.8) p.setLength(0.8); blend(L, { at: p, f: new THREE.Vector3(0.1, -0.2, -0.97), side: new THREE.Vector3(0.95, 0.1, 0.2), grasp: 'loose' }, prop); } // a hand on the floor
    if (small && this.lower > 0.02 && !load) L.at.lerp(t1.set(-0.24, -0.42, -0.22), this.lower * (1 - ads));
    if (plate) { // the left arm behind it, the window in front of the camera, the pistol past its edge
      const s = this.shield, low = 1 - plate; s.position.set(-0.265 - ads * 0.035 - low * 0.16 + bx - sx * 0.05, -0.2 - low * 0.75 + by + br - sink * 0.02, -0.42 + low * 0.12 + mz); s.rotation.set(low * 0.5 + rx * 0.12, Math.PI + low * 0.5 + 0.05 + sx * 0.06, low * 0.35 + roll * 0.5); s.updateMatrix();
      blend(L, { at: s.position.clone().add(t1.set(-0.012, -0.004, 0.022)), f: new THREE.Vector3(0.82, 0.05, -0.55), side: new THREE.Vector3(0.05, 1, 0.1), grasp: 'grip' }, smooth(f.shield / 0.35));
    }
    const sick = weak(f); if (sick) { const w = sick * 0.0055, busy = load || jobs || toss || f.change ? 1.8 : 1; L.at.x += Math.sin(time * 53) * w * busy; L.at.y += Math.sin(time * 41 + 1) * w * busy; L.at.z += Math.sin(time * 61 + 2) * w * busy; }
    A.look(Math.max(0, Math.sin(-this.camera.rotation.x)), (this.knelt = mix(this.knelt ?? 0, job?.kneel && !job.up ? 1 : 0, 1 - Math.exp(-6 * dt))));
    for (const s of ['L', 'R']) { // a hand can only go so fast, so it never jumps from one thing to the next
      const h = hand[s], was = T[s]; h.f.normalize(); h.side.normalize(); if (was && dt < 0.2) { const d = h.at.distanceTo(was.at), most = (this.work?.carry && jobs ? 9 : 4.2) * dt; if (d > most + 0.012) { const w = most / d; h.at.lerpVectors(was.at, h.at, w); h.f.lerpVectors(was.f, h.f, w * 1.3 > 1 ? 1 : w * 1.3); h.side.lerpVectors(was.side, h.side, w * 1.3 > 1 ? 1 : w * 1.3); } } T[s] = { at: h.at.clone(), f: h.f.clone(), side: h.side.clone() }; A.put(s, h.at, h.f, h.side);
    }
    const soft = (this.close2 = mix(this.close2 ?? 0, L.grasp === 'loose' ? 1 : 0, 1 - Math.exp(-16 * dt))), firing = f.wait > 0 && !f.change; A.pose({ L: [L.grasp === 'loose' ? (under ? 'hold' : 'guard') : L.grasp, 'loose', soft], R: [R.grasp === 'loose' ? 'hold' : R.grasp === 'grip' && !jobs && !toss && !C && (firing || ads > 0.5) ? 'trigger' : 'grip', R.grasp === 'loose' ? 'loose' : 'trigger', R.grasp === 'loose' ? 0.6 : firing && !jobs && !toss && !C ? 1 : 0] }, ads * 0.5);
    // what the left hand has in it moves with it, held the way it was grabbed
    const M = gun.mag; M.visible = true; M.position.set(0, 0, pump); M.quaternion.identity(); for (const b of gun.brass) b.visible = true;
    const grab = handFrame(L.at, L.f, L.side, (this.m1 ??= new THREE.Matrix4())), inG = (this.m2 ??= new THREE.Matrix4()).copy(g.matrix).invert(), item = load && load.mag === 'new' ? { shotgun: 'shell', revolver: 'loader', sawnoff: 'pair' }[id] : null;
    if (load) {
      if (opens(id)) { arm.decompose(M.position, M.quaternion, t1); for (const b of gun.brass) b.visible = load.mag !== 'none' && load.mag !== 'new'; }
      else if (id !== 'shotgun' && load.mag !== 'gun') { const w = places.well; M.visible = load.mag !== 'none'; const k = handFrame(w.at, w.f, w.side, (this.m3 ??= new THREE.Matrix4())).invert(); inG.multiply(grab).multiply(k).decompose(M.position, M.quaternion, t1); }
      if (item) { const o = this.kit.getObjectByName(item), out = L.f; o.visible = true; o.position.copy(L.at).addScaledVector(out, item === 'loader' ? 0.085 : 0.075).addScaledVector(t1.crossVectors(L.f, L.side), item === 'loader' ? 0.02 : 0.012); o.quaternion.setFromUnitVectors(UPWARD, t1.set(0, 0, -1).applyQuaternion(g.quaternion)); }
    }
    if (work2 && gun.slide) boltAt(work2, (this.m4 ??= new THREE.Matrix4())).decompose(gun.slide.position, gun.slide.quaternion, t1);
    else if (gun.slide) gun.slide.position.z = gun.fit.travel ? (load ? load.slide : small && !gun.g.ammo ? 1 : Math.sin(this.cycle * Math.PI)) * gun.fit.travel : load ? load.slide * (small ? 0.042 : 0.075) : (small && !gun.g.ammo && id !== 'revolver' ? 0.8 : Math.sin(this.cycle * Math.PI)) * (small ? 0.042 : 0.05);
    for (const t of Object.values(this.tools)) t.visible = false; const nade = toss?.held && this.tools[f.toss.kind];
    if (nade) { const n = t1.crossVectors(L.f, L.side).normalize().clone(), up = L.side.clone().addScaledVector(L.f, 0.25).normalize(); nade.visible = true; nade.quaternion.setFromUnitVectors(UPWARD, up).multiply(ROUND); const pin = nade.getObjectByName('pin_' + f.toss.kind); if (pin) pin.visible = !toss.pulled; nade.position.copy(L.at).addScaledVector(n, 0.03).addScaledVector(up, -0.055); const ring = this.kit.getObjectByName('ring'); ring.visible = !!pin && toss.pulled && toss.pull > 0.02 && f.toss.t < 0.9; ring.position.copy(R.at).addScaledVector(R.f, 0.07); }
    this.guns.forEach((q, n) => { q.see.visible = n === f.gun && ads > 0.5; q.see.position.copy(q.home); if (q.g.parts) q.m.children[2].visible = !(q.g.parts.sight === 'scope' && ads > 0.5); });
  }
  /** The red dot shows where a bullet would go, wherever the eye behind it is, and is gone when that is outside the glass. */
  mark(point) {
    const gun = this.guns?.[this.f.gun]; if (!gun?.g.parts || !gun.see.visible) return; const g = this.group, dot = gun.see, sight = dot.position.clone(), c = sight.clone().applyMatrix4(g.updateMatrix() ?? g.matrix), p = this.camera.worldToLocal(point.clone()); if (p.z > -0.1) return;
    p.multiplyScalar(c.z / p.z).applyMatrix4(g.matrix.clone().invert()); dot.visible = Math.hypot(p.x - sight.x, p.y - sight.y) < 0.019; dot.position.copy(p);
  }
  /** Where the barrel ends, in the world. */
  muzzle(out) { return this.group.localToWorld(tipOf(this.guns[this.f.gun].g, out)); }
  dispose() { this.camera.remove(this.group); if (this.kit) this.camera.remove(this.kit); if (this.shield) this.camera.remove(this.shield); if (this.arms) { this.camera.remove(this.arms.group); this.arms.group.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); } for (const t of Object.values(this.tools ?? {})) this.camera.remove(t); }
}
