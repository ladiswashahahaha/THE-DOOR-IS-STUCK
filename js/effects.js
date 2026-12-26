// Muzzle flashes, holes, dust, flying plaster, splinters of glass, and the things people leave lying around.
import * as THREE from 'three';
import { HOUSE, MAP, roomAt } from './map.js';
import { Heap, free } from './house.js';
import { paint } from './paint.js';
import { work } from './acts.js';

const V = (o) => new THREE.Vector3(o.x, o.y, o.z), rnd = (a = 1) => (Math.random() - 0.5) * 2 * a, UP = new THREE.Vector3(0, 0, 1);
function dab(draw, n = 128) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const art = {};
function pictures() {
  if (art.puff) return art;
  art.puff = dab((g, n) => { for (let k = 0; k < 46; k++) { const a = Math.random() * 6.3, r = Math.random() ** 0.7 * n * 0.26, x = n / 2 + Math.cos(a) * r, y = n / 2 + Math.sin(a) * r, s = n * (0.08 + Math.random() * 0.13), q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); } });
  art.flash = dab((g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n * 0.3); q.addColorStop(0, 'rgba(255,250,225,1)'); q.addColorStop(0.35, 'rgba(255,190,95,.8)'); q.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283 + Math.random() * 0.5, l = n * (0.28 + Math.random() * 0.2); g.fillStyle = 'rgba(255,175,80,.5)'; g.beginPath(); g.moveTo(n / 2 + Math.cos(a + 1.5) * 4, n / 2 + Math.sin(a + 1.5) * 4); g.lineTo(n / 2 + Math.cos(a) * l, n / 2 + Math.sin(a) * l); g.lineTo(n / 2 - Math.cos(a + 1.5) * 4, n / 2 - Math.sin(a + 1.5) * 4); g.fill(); } });
  art.hole = dab((g, n) => { let q = g.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n * 0.46); q.addColorStop(0, 'rgba(190,182,168,.75)'); q.addColorStop(0.45, 'rgba(150,143,130,.4)'); q.addColorStop(1, 'rgba(120,115,105,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); g.fillStyle = 'rgba(12,10,9,.96)'; g.beginPath(); for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.283, r = n * (0.11 + Math.random() * 0.06); g.lineTo(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); } g.fill(); });
  art.spot = dab((g, n) => { for (let k = 0; k < 40; k++) { const a = Math.random() * 6.3, r = Math.random() ** 1.6 * n * 0.42; g.fillStyle = `rgba(52,5,5,${0.5 + Math.random() * 0.4})`; g.beginPath(); g.arc(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r, n * 0.11 * (1 - r / (n * 0.46)) + 1, 0, 7); g.fill(); } });
  return art;
}
/** The smoke alarm: a white plastic saucer with slots, a button and a red light that comes on with every chirp. */
export function alarm(mats) {
  const g = new THREE.Group(), add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); return m; }, white = mats.get('white'), dark = mats.get('rubber');
  add(new THREE.CylinderGeometry(0.105, 0.115, 0.03, 40), white, 0.015); add(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 40), dark, 0.034); add(new THREE.CylinderGeometry(0.07, 0.105, 0.026, 40), white, 0.052); add(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 24), mats.get('ceramic'), 0.067);
  for (let k = 0; k < 14; k++) { const b = add(new THREE.BoxGeometry(0.006, 0.014, 0.012), white, 0.034), a = (k / 14) * 6.283; b.position.x = Math.cos(a) * 0.1; b.position.z = Math.sin(a) * 0.1; b.rotation.y = -a; }
  const led = add(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 0.4, 0.2) }), 0.066); led.position.x = 0.045; g.userData.led = led; return g;
}
export class Effects {
  constructor(scene, mats, house, view) {
    pictures(); Object.assign(this, { scene, mats, house, view, group: new THREE.Group(), bits: [], puffs: [], clouds: [], lines: [], things: new Map(), toppled: [], holes: 0, tmp: new THREE.Matrix4(), q: new THREE.Quaternion(), dusts: [] }); scene.add(this.group);
    this.chunks = this.pool('chunk', 520); this.sticks = this.pool('splinter', 90); this.small = this.simple(new THREE.BoxGeometry(0.018, 0.012, 0.015), mats.get('gyp'), 500); this.shards = this.simple(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.07, 0.01, 0, 0.03, 0.08, 0.004], 3)), new THREE.MeshBasicMaterial({ color: 0x8fa9ba, transparent: true, opacity: 0.35, side: THREE.DoubleSide }), 260); this.cases = this.simple(new THREE.CylinderGeometry(0.0045, 0.0045, 0.03, 7), mats.get('brass'), 120); this.sparks = this.simple(new THREE.BoxGeometry(0.004, 0.004, 0.014), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.2, 1.1) }), 160);
    this.marks = this.simple(new THREE.PlaneGeometry(0.11, 0.11), mats.lit(new THREE.MeshStandardMaterial({ map: art.hole, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), 420); this.stains = this.simple(new THREE.PlaneGeometry(0.4, 0.4), mats.lit(new THREE.MeshStandardMaterial({ map: art.spot, transparent: true, depthWrite: false, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), 60);
    this.line = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.2, 1.1), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }); this.rod = new THREE.BoxGeometry(0.007, 0.007, 1);
    this.motes(); this.puffMap = art.puff;
  }
  simple(geo, mat, count) { if (!geo.attributes.normal) geo.computeVertexNormals(); const m = new THREE.InstancedMesh(geo, mat, count); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; this.group.add(m); let n = 0; return { m, next: () => { const i = n++ % count; m.count = Math.max(m.count, i + 1); return i; }, set: (i, mx) => { m.setMatrixAt(i, mx); m.instanceMatrix.needsUpdate = true; } }; }
  pool(name, count) { const src = []; this.view.models[name].updateMatrixWorld(true); this.view.models[name].traverse((o) => { if (o.isMesh) src.push(o); }); return this.simple(src[0].geometry.clone().applyMatrix4(src[0].matrixWorld), src[0].material, count); }
  motes() { const n = 1100, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([HOUSE.x0 + Math.random() * (HOUSE.x1 - HOUSE.x0), MAP.base + Math.random() * (MAP.top - MAP.base), HOUSE.z0 + Math.random() * (HOUSE.z1 - HOUSE.z0)], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffd9a8, size: 0.008, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })); this.group.add(this.dust); }

  // ---------- Small things that fly ----------
  throw(pool, at, dir, speed, size = 1, more = {}) { if (this.bits.length > 420) this.bits.shift(); this.bits.push({ floor: this.view.world.floorAt(at.x, at.z, at.y - 0.3), pool, i: pool.next(), x: at.x, y: at.y, z: at.z, vx: dir.x * speed + rnd(0.8), vy: dir.y * speed + Math.random() * 1.8, vz: dir.z * speed + rnd(0.8), r: new THREE.Euler(rnd(3), rnd(3), rnd(3)), sx: rnd(9), sy: rnd(9), size, ...more }); }
  puff(at, v, size, grow, life, colour, alpha = 0.5) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: art.puff, color: colour, transparent: true, opacity: alpha, depthWrite: false, rotation: Math.random() * 6 })); m.position.set(at.x, at.y, at.z); m.scale.setScalar(size); this.group.add(m); this.puffs.push({ m, v, grow, life, t: 0, alpha });
    if (this.puffs.length > 70) { const o = this.puffs.shift(); this.group.remove(o.m); o.m.material.dispose(); }
  }
  shade(at) { const r = roomAt(at.x, at.z, (at.y ?? 0) - 0.2), k = r ? 0.5 : 0.09; return r ? new THREE.Color(r.glow[0] * k, r.glow[1] * k, r.glow[2] * k) : new THREE.Color(0.07, 0.09, 0.13); }
  decal(pool, at, n, size) { this.q.setFromUnitVectors(UP, new THREE.Vector3(n.x, n.y, n.z)); const spin = new THREE.Quaternion().setFromAxisAngle(UP, Math.random() * 6.3); this.tmp.compose(new THREE.Vector3(at.x + n.x * 0.004, at.y + n.y * 0.004, at.z + n.z * 0.004), this.q.multiply(spin), new THREE.Vector3(size, size, size)); pool.set(pool.next(), this.tmp); }

  // ---------- What happened ----------
  shot(e, muzzle, mine) {
    const from = muzzle, light = this.view.flash; if (!e.gun.quiet && light.position.distanceTo(from) > 0 && (mine || light.intensity < 6)) { light.position.copy(from); light.intensity = mine ? 13 : 20; }
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: art.flash, color: new THREE.Color(5, 4, 3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, rotation: Math.random() * 6 })); m.position.copy(from); m.scale.setScalar((mine ? 0.13 + Math.random() * 0.09 : 0.32 + Math.random() * 0.2) * (e.gun.quiet ? 0.3 : 1)); this.group.add(m); this.puffs.push({ m, v: { x: 0, y: 0, z: 0 }, grow: 0, life: 0.045, t: 0, alpha: 1 });
    this.puff(from, { x: rnd(0.1), y: 0.25, z: rnd(0.1) }, 0.07, 0.7, 0.55, this.shade(from), 0.1);
    for (const [k, end] of e.ends.entries()) { if (k > 4 || (mine && Math.random() < 0.45)) continue; const b = V(end), d = b.distanceTo(from); if (d < 1.5) continue; const l = new THREE.Mesh(this.rod, this.line); l.position.copy(from).lerp(b, 0.5); l.lookAt(b); l.scale.z = d * 0.75; this.group.add(l); this.lines.push({ m: l, t: 0.045 }); }
    const y = e.f.yaw, r = { x: Math.cos(y), z: -Math.sin(y) }; this.throw(this.cases, { x: e.from.x + r.x * 0.12, y: e.from.y - 0.12, z: e.from.z + r.z * 0.12 }, { x: r.x, y: 0.5, z: r.z }, 1.9, e.gun.pellets > 1 ? 2 : 1);
  }
  impact(e) {
    const { at, n, hit } = e, c = this.shade(at), far = Math.hypot(at.x - this.view.camera.position.x, at.z - this.view.camera.position.z); if (far > 30) return;
    this.puff(at, { x: n.x * 0.5, y: 0.25, z: n.z * 0.5 }, 0.09, 0.9, 0.7, c, 0.35);
    if (e.soft) { for (let k = 0; k < 4; k++) this.throw(this.small, at, n, 1.4 + Math.random() * 1.5, 0.6 + Math.random()); if (Math.random() < 0.4) this.throw(this.chunks, at, n, 1.4, 0.3 + Math.random() * 0.3); }
    else { if (hit.kind !== 'box' || !hit.box.prop || !['tree', 'hedge', 'planter'].includes(hit.box.prop.kind)) if (hit.kind !== 'box' || !hit.box.prop || Math.max(hit.box.x1 - hit.box.x0, hit.box.z1 - hit.box.z0) > 1.1) this.decal(this.marks, at, n, 0.7 + Math.random() * 0.4); for (let k = 0; k < 2; k++) this.throw(this.small, at, n, 1.5, 0.5); if (hit.cell === 2 || hit.kind === 'box') { const l = this.view.flash; if (l.intensity < 2) { l.position.set(at.x + n.x * 0.1, at.y, at.z + n.z * 0.1); l.intensity = 2; } } }
  }
  wall(e) { this.house.stuff(e.wall); if (e.big && e.at) { const n = { x: e.dir.x, y: 0.1, z: e.dir.z }; for (let k = 0; k < 12; k++) this.throw(this.chunks, { x: e.at.x + rnd(0.2), y: e.at.y + rnd(0.2), z: e.at.z + rnd(0.2) }, n, 1.8 + Math.random() * 1.5, 0.6 + Math.random() * 0.8); this.puff(e.at, { x: n.x * 0.6, y: 0.1, z: n.z * 0.6 }, 0.3, 1.1, 1.2, this.shade(e.at), 0.4); this.settle(e.at, 0.9); } }
  settle(at, size) { // plaster dust on the floor
    const m = new THREE.Mesh(this.flat ??= new THREE.PlaneGeometry(1, 1), this.mats.get('dust')); m.rotation.set(-Math.PI / 2, 0, Math.random() * 6); m.position.set(at.x, this.view.world.floorAt(at.x, at.z, (at.y ?? 0) - 0.4) + 0.016 + this.dusts.length * 0.0004, at.z); m.scale.setScalar(size * 2); m.receiveShadow = true; this.group.add(m); this.dusts.push(m); if (this.dusts.length > 26) this.group.remove(this.dusts.shift());
  }
  boom(e) {
    const { at, n } = e, f = at.y - 1.25, l = this.view.flash; l.position.set(at.x + n.x * 0.4, at.y, at.z + n.z * 0.4); l.intensity = 150;
    for (let k = 0; k < 90; k++) { const s = Math.random() < 0.8 ? -1 : 1, p = { x: at.x + (n.z ? rnd(0.6) : 0), y: f + 0.2 + Math.random() * 1.9, z: at.z + (n.x ? rnd(0.6) : 0) }; this.throw(k % 6 === 0 ? this.sticks : this.chunks, p, { x: n.x * s, y: 0.25, z: n.z * s }, 2 + Math.random() * 6, 0.5 + Math.random() * 1.5); }
    for (let k = 0; k < 60; k++) this.throw(this.small, { x: at.x, y: f + 0.3 + Math.random() * 1.7, z: at.z }, { x: -n.x + rnd(0.5), y: 0.4, z: -n.z + rnd(0.5) }, 3 + Math.random() * 4, 1 + Math.random());
    const c = this.shade({ x: at.x - n.x, y: at.y, z: at.z - n.z }); for (let k = 0; k < 16; k++) this.puff({ x: at.x + rnd(0.4), y: f + 0.4 + Math.random() * 1.6, z: at.z + rnd(0.4) }, { x: -n.x * Math.random() * 1.6 + rnd(0.5), y: rnd(0.2), z: -n.z * Math.random() * 1.6 + rnd(0.5) }, 0.7, 1.5, 2.4 + Math.random() * 2, c, 0.42);
    this.settle({ x: at.x - n.x * 0.9, y: at.y, z: at.z - n.z * 0.9 }, 1.5); this.settle({ x: at.x + n.x * 0.6, y: at.y, z: at.z + n.z * 0.6 }, 1); this.things.get(this.near(at))?.removeFromParent();
  }
  /** A cutting torch at work: a white point, a rain of sparks on both sides, and a line that keeps glowing for a while. */
  cutting(f, dt) {
    const b = f.busy, W = (this.job = work(b, this.job)), s = b.spot; if (!W.flame || !s) return; const x = !!s.nz, c = Math.cos(f.yaw), n = Math.sin(f.yaw), [r, u] = W.flame, at = { x: x ? b.at.x + Math.sign(c) * r : b.at.x, y: b.at.y + u, z: x ? b.at.z : b.at.z - Math.sign(n) * r }, near = Math.hypot(at.x - this.view.camera.position.x, at.y - this.view.camera.position.y, at.z - this.view.camera.position.z); if (near > 22) return;
    const l = this.view.flash; if (l.intensity < 5) { l.position.set(at.x + s.nx * 0.12, at.y, at.z + s.nz * 0.12); l.intensity = 2.2 + Math.random() * 2; }
    b.spray = (b.spray ?? 0) + dt * 70; while (b.spray > 1) { b.spray--; const way = Math.random() < 0.65 ? 1 : -1, t = way > 0 ? 0.02 : -(s.wall.t + 0.05); this.throw(this.sparks, { x: at.x + s.nx * t, y: at.y, z: at.z + s.nz * t }, { x: s.nx * way * 0.8 + rnd(0.5), y: -0.1, z: s.nz * way * 0.8 + rnd(0.5) }, 1.5 + Math.random() * 1.5, 0.5 + Math.random(), { dies: 0.25 + Math.random() * 0.5 }); }
    b.seam = (b.seam ?? 0) + dt; if (b.seam > 0.07) { b.seam = 0; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: art.flash, color: new THREE.Color(4, 1.3, 0.25), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(at.x + s.nx * 0.01, at.y, at.z + s.nz * 0.01); m.scale.setScalar(0.045); this.group.add(m); this.puffs.push({ m, v: { x: 0, y: 0, z: 0 }, grow: 0, life: 1.6, t: 0, alpha: 1 }); }
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: art.flash, color: new THREE.Color(9, 11, 16), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, rotation: Math.random() * 6 })); m.position.set(at.x + s.nx * 0.02, at.y, at.z + s.nz * 0.02); m.scale.setScalar(0.09 + Math.random() * 0.05); this.group.add(m); this.puffs.push({ m, v: { x: 0, y: 0, z: 0 }, grow: 0, life: 0.03, t: 0, alpha: 1 });
  }
  /** The piece that was cut loose drops out on the other side. */
  cutout({ at, n, wall }) { const c = this.shade(at); for (let k = 0; k < 9; k++) this.throw(wall.kind === 'door' || wall.kind === 'boards' ? this.sticks : this.chunks, { x: at.x + (n.z ? rnd(0.15) : -n.x * wall.t), y: at.y + rnd(0.15), z: at.z + (n.x ? rnd(0.15) : -n.z * wall.t) }, { x: -n.x, y: 0, z: -n.z }, 0.7, 0.6 + Math.random() * 0.8); for (let k = 0; k < 26; k++) this.throw(this.sparks, at, { x: rnd(0.7), y: 0.1, z: rnd(0.7) }, 1.4, 0.5 + Math.random(), { dies: 0.3 + Math.random() * 0.6 }); this.puff(at, { x: -n.x * 0.3, y: 0.3, z: -n.z * 0.3 }, 0.2, 0.8, 1.4, c, 0.4); this.house.stuff(wall); }
  near(at) { for (const k of this.things.keys()) if (k.wall && Math.hypot(k.x - at.x, k.z - at.z) < 0.3) return k; return null; }
  glass(e) { const o = e.pane.opening, w = o.b - o.a, g = this.house.glass[e.pane.id]; if (g) g.visible = false; for (let k = 0; k < 46; k++) { const u = o.a + Math.random() * w, y = o.y + o.y0 + 0.05 + Math.random() * (o.y1 - o.y0 - 0.1); this.throw(this.shards, o.axis === 'x' ? { x: u, y, z: o.at } : { x: o.at, y, z: u }, { x: rnd(1), y: 0, z: rnd(1) }, 1.1, 0.6 + Math.random() * 1.6); } }
  /** Boards come down, or lose a piece. */
  planks(e, n) { const o = e.wall.opening, x = o.axis === 'x', w = o.b - o.a, lo = (o.y ?? 0) + (o.type === 'window' ? o.y0 : 0.3), hi = (o.y ?? 0) + o.y1; for (let k = 0; k < n; k++) { const u = (Math.random() - 0.5) * w; this.throw(this.sticks, e.at ? { x: e.at.x + rnd(0.15), y: e.at.y + rnd(0.15), z: e.at.z + rnd(0.15) } : { x: x ? o.x + u : e.wall.at, y: lo + Math.random() * (hi - lo), z: x ? e.wall.at : o.z + u }, { x: e.dir.x + rnd(0.2), y: 0.15, z: e.dir.z + rnd(0.2) }, 1.9, 0.8 + Math.random() * 1.2); } this.puff(e.at ?? { x: o.x, y: lo + 0.4, z: o.z }, { x: e.dir.x * 0.4, y: 0.15, z: e.dir.z * 0.4 }, 0.25, 0.9, 1.1, this.shade(o), 0.2); }
  /** A boot on a door, boards or a wall: dust out of every crack, splinters where it landed. */
  boot(e) {
    const { at, dir, n, wall } = e, x = !n.x, w = e.wall ?? null, c = this.shade(at), o = w?.opening, wood = e.on === 'door' || e.on === 'boards'; void wall;
    this.puff({ x: at.x + n.x * 0.05, y: at.y, z: at.z + n.z * 0.05 }, { x: n.x * 0.5, y: 0.15, z: n.z * 0.5 }, 0.12, 1.3, 0.8, c, 0.4); if (e.on === 'metal') return;
    for (let k = 0; k < (wood ? 10 : 4); k++) this.throw(wood ? this.sticks : this.chunks, { x: at.x + rnd(0.09), y: at.y + rnd(0.12), z: at.z + rnd(0.09) }, { x: n.x * 0.9 + rnd(0.5), y: 0.35, z: n.z * 0.9 + rnd(0.5) }, 1.6 + Math.random() * 1.6, 0.2 + Math.random() * 0.45);
    for (let k = 0; k < 14; k++) this.throw(this.small, { x: at.x + rnd(0.1), y: at.y + rnd(0.1), z: at.z + rnd(0.1) }, { x: n.x + rnd(0.7), y: 0.4, z: n.z + rnd(0.7) }, 1.5, 0.5 + Math.random() * 0.8);
    if (!o) return; const mid = (o.a + o.b) / 2, half = (o.b - o.a) / 2; // years of dust out of the frame, on both sides
    for (let k = 0; k < 14; k++) { const top = k % 3 === 0, u = top ? mid + rnd(half) : mid + (k % 2 ? half : -half), y = o.y + (top ? o.y1 : 0.3 + Math.random() * (o.y1 - 0.3)), s = k % 4 ? 1 : -1, p = x ? { x: u, y, z: at.z } : { x: at.x, y, z: u }; this.puff(p, { x: n.x * s * 0.35 + rnd(0.08), y: -0.12, z: n.z * s * 0.35 + rnd(0.08) }, 0.07, 0.5, 1.1 + Math.random() * 0.7, c, 0.3); if (k % 2) for (let j = 0; j < 3; j++) this.throw(this.small, p, { x: n.x * s, y: 0, z: n.z * s }, 0.7, 0.4 + Math.random() * 0.6); }
  }
  /** The door hits the floor. */
  slam(e) { const c = this.shade({ ...e.at, y: e.at.y + 1 }); for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283; this.puff({ x: e.at.x + Math.cos(a) * 0.45, y: e.at.y + 0.05, z: e.at.z + Math.sin(a) * 0.45 }, { x: Math.cos(a) * 0.9, y: 0.12, z: Math.sin(a) * 0.9 }, 0.16, 1.1, 1.3 + Math.random() * 0.5, c, 0.32); } }
  door(e) { this.house.dropDoor(e.door, e.dir); const o = e.door.opening; for (let k = 0; k < 26; k++) this.throw(this.sticks, { x: o.x + rnd(0.4), y: o.y + 0.3 + Math.random() * 1.6, z: o.z + rnd(0.4) }, { x: e.dir.x + rnd(0.35), y: 0.25, z: e.dir.z + rnd(0.35) }, 2 + Math.random() * 3, 0.3 + Math.random() * 0.8); for (let k = 0; k < 5; k++) this.puff({ x: o.x + e.dir.x * k * 0.35, y: o.y + 0.15, z: o.z + e.dir.z * k * 0.35 }, { x: rnd(0.4), y: 0.12, z: rnd(0.4) }, 0.4, 1, 1.6, this.shade({ x: o.x, y: o.y + 1, z: o.z }), 0.25); }
  flesh(e) { this.puff(e.at, { x: e.dir.x * 0.6, y: 0, z: e.dir.z * 0.6 }, 0.09, 1.1, 0.4, new THREE.Color(0.1, 0.008, 0.008), 0.6); const w = this.view.world, h = w.ray(e.at.x + e.dir.x * 0.3, e.at.y, e.at.z + e.dir.z * 0.3, e.dir.x, e.dir.y - 0.12, e.dir.z, 2.2); if (h && h.kind === 'wall') this.decal(this.stains, { x: e.at.x + e.dir.x * (h.t + 0.3), y: e.at.y + (e.dir.y - 0.12) * h.t, z: e.at.z + e.dir.z * (h.t + 0.3) }, { x: h.nx, y: 0, z: h.nz }, 0.5 + Math.random() * 0.6); }
  /** Smoke or powder: big soft puffs that fill the room and stop at the walls. */
  cloud({ c }) {
    const list = [], w = this.view.world, floor = c.y ?? 0, light = this.shade(c).multiplyScalar(c.white ? 0.85 : 0.48); light.add(new THREE.Color(0.02, 0.022, 0.026));
    for (let k = 0; k < 34; k++) {
      const a = k * 2.4, want = c.r * Math.sqrt((k + 0.5) / 34) * 0.92, h = w.ray(c.x, floor + 1.1, c.z, Math.cos(a), 0, Math.sin(a), want + 0.3), far = h ? Math.max(0, h.t - 0.35) : want, shade = 0.6 + Math.random() * 0.75;
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: art.puff, color: light.clone().multiplyScalar(shade), transparent: true, opacity: 0, depthWrite: false, rotation: Math.random() * 6 }));
      m.position.set(c.x, floor + 0.3, c.z); this.group.add(m); list.push({ m, x: c.x + Math.cos(a) * far, y: floor + 0.35 + ((k * 7) % 10) * 0.19, z: c.z + Math.sin(a) * far, size: 2.1 + Math.random() * 1.1, spin: rnd(0.12), phase: Math.random() * 6 });
    }
    this.clouds.push({ c, list });
  }
  drift(dt) {
    for (const q of this.clouds) {
      const t = q.c.age, out = 1 - Math.exp(-t * 2.2), k = Math.min(1, t / 0.6) * Math.min(1, Math.max(0, q.c.life - t) / 2);
      for (const p of q.list) { const o = p.m, e = this.view.camera.position, near = Math.hypot(o.position.x - e.x, o.position.z - e.z); o.position.set(q.c.x + (p.x - q.c.x) * out + Math.sin(t * 0.5 + p.phase) * 0.12, (q.c.y ?? 0) + 0.3 + (p.y - (q.c.y ?? 0) - 0.3) * out + Math.sin(t * 0.7 + p.phase) * 0.06, q.c.z + (p.z - q.c.z) * out + Math.cos(t * 0.4 + p.phase) * 0.12); o.scale.setScalar(p.size * (0.3 + 0.7 * out)); o.material.rotation += p.spin * dt; o.material.opacity = k * 0.95 * Math.min(1, 0.35 + near * 0.6); }
      if (t >= q.c.life) { q.gone = true; for (const p of q.list) { this.group.remove(p.m); p.m.material.dispose(); } }
    }
    this.clouds = this.clouds.filter((q) => !q.gone);
  }
  burst({ at }) {
    const l = this.view.flash; l.position.set(at.x, at.y + 0.5, at.z); l.intensity = 130; const c = this.shade(at);
    for (let k = 0; k < 60; k++) this.throw(k % 5 ? this.small : this.chunks, at, { x: rnd(), y: 0.3 + Math.random(), z: rnd() }, 2 + Math.random() * 6, 0.5 + Math.random());
    for (let k = 0; k < 16; k++) this.puff({ x: at.x + rnd(0.3), y: at.y + Math.random() * 0.8, z: at.z + rnd(0.3) }, { x: rnd(2.2), y: Math.random() * 0.8, z: rnd(2.2) }, 0.5, 1.6, 1.6 + Math.random() * 1.6, c, 0.45); this.settle(at, 1.4);
  }
  flash(e) { for (let k = 0; k < 7; k++) this.puff(e.at, { x: rnd(1.8), y: rnd(0.5), z: rnd(1.8) }, 0.25, 2.2, 0.7, new THREE.Color(0.5, 0.5, 0.5), 0.3); this.view.flash.position.set(e.at.x, e.at.y + 0.4, e.at.z); this.view.flash.intensity = 26; }

  /** Smoke puffs and streaks in the air are gone at once: a cut to another moment. */
  calm() { for (const p of this.puffs) { this.group.remove(p.m); p.m.material.dispose(); } for (const l of this.lines) this.group.remove(l.m); this.puffs = []; this.lines = []; this.view.flash.intensity = 0; }

  // ---------- Every frame ----------
  draw(dt) {
    const m = this.tmp, e = new THREE.Vector3(), s = new THREE.Vector3();
    for (const f of this.view.match.fighters) if (f.busy?.kind === 'cutter') this.cutting(f, dt);
    for (const b of this.bits) {
      if (b.dies !== undefined && !b.done && (b.dies -= dt) <= 0) { b.done = true; b.pool.set(b.i, m.makeScale(0, 0, 0)); continue; } if (b.done && b.dies !== undefined) continue;
      if (!b.rest) {
        b.vy -= 11 * dt; const ox = b.x, oz = b.z; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r.x += b.sx * dt; b.r.y += b.sy * dt;
        if ((this.view.tick + b.i) % 3 === 0) { const d = Math.hypot(b.vx, b.vz); if (d > 0.4) { const h = this.view.world.ray(ox, Math.max(b.floor + 0.03, b.y), oz, b.vx / d, 0, b.vz / d, d * dt * 3 + 0.03); if (h && !(h.kind === 'wall' && h.t < 0.01)) { b.vx *= -0.25; b.vz *= -0.25; b.x = ox; b.z = oz; } } }
        if (b.y < b.floor + 0.012) { const under = this.view.world.floorAt(b.x, b.z, b.floor); if (under < b.floor - 0.4) b.floor = under; } // over the edge of a landing
        if (b.y < b.floor + 0.012) { b.y = b.floor + 0.012; if (Math.abs(b.vy) < 0.9) { b.rest = true; b.r.x = b.pool === this.cases ? Math.PI / 2 : b.pool === this.chunks ? 0 : b.r.x; b.r.x += rnd(0.1); if (b.pool === this.chunks) { b.r.set(-Math.PI / 2 + rnd(0.12), 0, b.r.z); b.r.order = 'XYZ'; } } b.vy *= -0.28; b.vx *= 0.55; b.vz *= 0.55; b.sx *= 0.5; b.sy *= 0.5; }
      } else if (b.done) continue; else b.done = true;
      m.compose(e.set(b.x, b.y, b.z), this.q.setFromEuler(b.r), s.setScalar(b.size)); b.pool.set(b.i, m);
    }
    if (this.bits.length > 200) this.bits = this.bits.filter((b) => !b.done);
    for (const p of this.puffs) { p.t += dt; p.m.position.x += p.v.x * dt; p.m.position.y += p.v.y * dt; p.m.position.z += p.v.z * dt; p.v.x *= 1 - 1.6 * dt; p.v.z *= 1 - 1.6 * dt; p.m.scale.addScalar(p.grow * dt * Math.max(0.15, 1 - p.t / p.life)); p.m.material.opacity = p.alpha * Math.max(0, 1 - p.t / p.life); if (p.t >= p.life) { this.group.remove(p.m); p.m.material.dispose(); } }
    this.puffs = this.puffs.filter((p) => p.t < p.life);
    this.drift(dt);
    this.falling(dt);
    for (const l of this.lines) if ((l.t -= dt) <= 0) this.group.remove(l.m); this.lines = this.lines.filter((l) => l.t > 0);
    const c = this.view.camera.position; void c; this.dust.position.set(Math.sin(this.view.look.time * 0.07) * 0.3, Math.sin(this.view.look.time * 0.11) * 0.1, Math.cos(this.view.look.time * 0.05) * 0.3);
    // charges, grenades, the smoke alarm, and whatever is lying on the floor
    const match = this.view.match, now = new Set([...match.charges, ...match.thrown, ...match.placed, ...(match.device ? [match.device] : []), ...(match.alarms ?? [])]);
    for (const t of now) { let o = this.things.get(t); if (!o) { o = t.site ? alarm(this.mats) : this.house.model(t.wall ? 'charge' : t.kind === 'camera' ? 'gnomecam' : t.kind); this.group.add(o); this.things.set(t, o); const pin = o.getObjectByName('pin_' + t.kind); if (pin) pin.visible = false; if (t.wall) { o.position.set(t.x + t.nx * 0.01, t.y, t.z + t.nz * 0.01); o.rotation.y = Math.atan2(t.nx, t.nz); } else if (!match.thrown.includes(t)) { o.position.set(t.x, (t.y ?? 0) + 0.012, t.z); o.rotation.y = t.yaw + Math.PI; } } if (match.thrown.includes(t)) { o.position.set(t.x, t.y, t.z); o.rotation.x += t.vz * dt * 3; o.rotation.z -= t.vx * dt * 3; } }
    if (match.device) { const o = this.things.get(match.device), on = match.device.next > 0 && match.device.next > 0.28 + 2.3 * Math.max(0, match.clock / 45) - 0.12; o.userData.led.visible = on && !match.device.off; }
    for (const a of match.alarms ?? []) this.things.get(a).userData.led.visible = !a.off && a.next > 3.2;
    for (const q of this.toppled) if (q.t < 1.3) { q.t += dt; const a = Math.min(1, (q.t / 0.5) ** 2), hop = q.t > 0.5 ? Math.abs(Math.sin((q.t - 0.5) * 8)) * 0.05 * Math.max(0, 1 - (q.t - 0.5) / 0.8) : 0; q.o.rotation.x = q.way * (Math.PI / 2 * a - hop); q.o.position.y = q.y + 0.012 + a * 0.05; }
    for (const [t, o] of this.things) if (!now.has(t)) { this.group.remove(o); this.things.delete(t); }
  }
  /** A folding screen is knocked over, and stays on the floor. way: 1 to its front. */
  topple({ p, way }) { const o = this.house.model('mantlet'); o.rotation.order = 'YXZ'; o.position.set(p.x, p.y + 0.012, p.z); o.rotation.y = p.yaw + Math.PI; this.group.add(o); this.toppled.push({ o, t: 0, way, y: p.y }); if (this.toppled.length > 6) this.group.remove(this.toppled.shift().o); this.puff({ x: p.x, y: p.y + 0.15, z: p.z }, { x: 0, y: 0.2, z: 0 }, 0.3, 1.2, 0.8, this.shade({ x: p.x, y: p.y + 0.5, z: p.z }), 0.25); }
  /** An empty magazine falls out of a gun and stays where it lands. */
  drops(e, hands, seen, landed) {
    const mine = e.f === seen, gun = mine ? hands.guns?.[e.f.gun]?.m : this.view.people.list.get(e.f)?.guns[e.f.gun]; if (!gun) return; const o = paint(this.house.model('mag_' + e.id), e.id, e.f.guns[e.f.gun].skin, true), q = new THREE.Quaternion(), box = new THREE.Box3().setFromObject(o), mid = box.getCenter(new THREE.Vector3()), g = new THREE.Group(); o.position.sub(mid); g.add(o); gun.updateWorldMatrix(true, false); g.position.copy(mid).applyMatrix4(gun.matrixWorld); g.quaternion.copy(gun.getWorldQuaternion(q)); this.group.add(g);
    const flat = (box.max.x - box.min.x) / 2 + 0.002; (this.dropped ??= []).push({ g, v: new THREE.Vector3(e.f.vx + (Math.random() - 0.5) * 0.3, -0.5, e.f.vz + (Math.random() - 0.5) * 0.3), spin: new THREE.Vector3((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 7), floor: (this.view.match.world.floorAt(e.f.x, e.f.z, e.f.y) ?? e.f.y) + flat, t: 0, landed }); if (this.dropped.length > 24) this.group.remove(this.dropped.shift().g);
  }
  falling(dt) {
    for (const d of this.dropped ?? []) {
      if (d.t > 1.5) continue; d.v.y -= 9.8 * dt; d.g.position.addScaledVector(d.v, dt); const s = d.spin.length() * dt; if (s > 1e-4) d.g.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(d.spin.clone().normalize(), s));
      if (d.g.position.y < d.floor + 0.05 && d.v.y < 0) { if (d.landed) { d.landed({ x: d.g.position.x, y: d.floor, z: d.g.position.z }); d.landed = null; } d.v.y *= -0.22; d.v.x *= 0.6; d.v.z *= 0.6; d.spin.multiplyScalar(0.4); d.down = true; }
      if (d.down) { d.t += dt; const side = new THREE.Vector3(1, 0, 0).applyQuaternion(d.g.quaternion), up = new THREE.Vector3(0, side.y < 0 ? -1 : 1, 0), k = 1 - Math.exp(-14 * dt); d.g.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(side, up).multiply(d.g.quaternion), k); d.g.position.y = Math.max(d.floor, d.g.position.y); if (d.t > 0.4) { d.g.position.y += (d.floor - d.g.position.y) * k; d.v.multiplyScalar(1 - k); d.v.y = 0; } }
    }
  }
  dispose() { this.scene.remove(this.group); this.rod.dispose(); free(this.group, this.view.models); }
}
void Heap;
