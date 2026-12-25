// Puts guns together out of their parts, for your hands, for everybody else and for the pictures on the loadout screen.
import * as THREE from 'three';

// Where things go on each gun, in its own space: x right, y up, z backwards. sight: foot of the sight. eye: height you look along.
// near: how far the gun comes back when you aim. hip: where it sits otherwise. end: tip of the barrel. under: where a grip hangs. side: where a laser sits.
export const FIT = {
  rifle: { torch: [0.04, 0.002, -0.63], sight: [0.036, -0.36], hip: [0.085, -0.118, -0.09], near: 0.1, end: [0.002, -0.785], under: [-0.024, -0.645], laser: [0, 0.036, -0.61], off: [0, 0, 0] },
  smg: { torch: [0.04, 0.002, -0.55], sight: [0.036, -0.34], hip: [0.085, -0.118, -0.11], near: 0.08, end: [0.002, -0.72], under: [-0.028, -0.61], laser: [0, 0.036, -0.475], off: [0, 0, 0.03] },
  shotgun: { torch: [0.036, 0.0, -0.62], sight: [0.0335, -0.32], hip: [0.085, -0.123, -0.09], near: 0.09, end: [0.012, -0.88], under: [-0.042, -0.54], laser: [0, 0.0335, -0.41], off: [0, -0.005, -0.02] },
  marksman: { torch: [0.04, 0.002, -0.74], sight: [0.038, -0.35], hip: [0.085, -0.123, -0.06], near: 0.09, end: [0.002, -0.965], under: [-0.022, -0.69], laser: [0, 0.038, -0.7], off: [0, 0, -0.02] },
  lmg: { torch: [0.044, 0.0, -0.66], sight: [0.044, -0.34], hip: [0.09, -0.133, -0.08], near: 0.09, end: [0.006, -0.86], under: [-0.029, -0.66], laser: [0.036, -0.012, -0.6], off: [0, -0.004, -0.02] },
  pistol: { torch: [0, -0.03, -0.42], iron: 0.025, hip: [0.05, -0.1, -0.2], near: -0.08, end: [0.002, -0.467], off: [0.004, -0.052, 0.265] },
  revolver: { torch: [0, -0.034, -0.42], iron: 0.032, hip: [0.05, -0.1, -0.2], near: -0.08, end: [0.006, -0.496], off: [0.004, -0.052, 0.265] },
  autopistol: { torch: [0, -0.03, -0.45], iron: 0.028, hip: [0.05, -0.1, -0.2], near: -0.08, end: [0.003, -0.518], off: [0.004, -0.052, 0.265] },
};
const EYE = { dot: 0.033, holo: 0.0345, scope: 0.047 }, LONG = { none: 0, suppressor: 0.133, brake: 0.04 };
/** The height of the line of sight above the gun's own middle. */
export const lineOf = (g) => FIT[g.id].iron ?? FIT[g.id].sight[0] + EYE[g.parts.sight];
/** The tip of whatever is on the barrel. */
export function tipOf(g, out) { const [y, z] = FIT[g.id].end; return out.set(0, y, z - 0.02 - LONG[g.parts?.muzzle ?? 'none']); }

// The flashlight every gun has. Its glass only shows as lit while it is on.
const BODY = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.42, metalness: 0.85, name: 'torchbody' }), LENS = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.6, 7.8), name: 'torchlens' }), DULL = new THREE.MeshStandardMaterial({ color: 0x30343a, roughness: 0.08, metalness: 0.4 }); let tube, clamp_, face;
export const lightUp = (mats) => { mats.lit(BODY); mats.lit(DULL); };
function torch([x, y, z]) {
  tube ??= new THREE.LatheGeometry([[0, 0.045], [0.0085, 0.045], [0.01, 0.043], [0.01, 0.036], [0.0092, 0.035], [0.0092, -0.012], [0.0125, -0.022], [0.0135, -0.026], [0.0135, -0.044], [0.0122, -0.046], [0.0112, -0.044]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 20).rotateX(Math.PI / 2); clamp_ ??= new THREE.BoxGeometry(0.02, 0.012, 0.03); face ??= new THREE.CircleGeometry(0.0115, 20).rotateY(Math.PI);
  const g = new THREE.Group(), put = (geo, m, name, px = 0, py = 0, pz = 0) => { const q = new THREE.Mesh(geo, m); q.name = name; q.position.set(px, py, pz); g.add(q); }; g.name = 'torch'; g.position.set(x, y, z);
  put(tube, BODY, 'tube'); put(clamp_, BODY, 'clamp', x ? -0.014 : 0, x ? 0 : 0.014, 0.01); put(face, DULL, 'glass', 0, 0, -0.0425); put(face, LENS, 'lens', 0, 0, -0.0435); g.children[3].visible = false; return g;
}
/** A gun as somebody carries it. The magazine is always its second child, the rail ahead of the sight its third. */
export function assemble(models, g) {
  const all = new THREE.Group(), fit = FIT[g.id], add = (name, x, y, z) => { const m = models[name].clone(true); m.name = name; m.position.set(x, y, z); all.add(m); return m; };
  add('gun_' + g.id, 0, 0, 0); add('mag_' + g.id, 0, 0, 0);
  if (!g.parts) { all.add(torch(fit.torch)); return all; }
  add('rail_' + g.id, 0, 0, 0);
  const { sight, muzzle, grip } = g.parts;
  add('sight_' + sight, 0, ...fit.sight);
  if (muzzle !== 'none') add('muzzle_' + muzzle, 0, ...fit.end);
  if (grip === 'laser') add('grip_laser', ...fit.laser); else if (grip !== 'none') add('grip_' + grip, 0, ...fit.under);
  all.add(torch(fit.torch));
  return all;
}
const FUSED = {};
/** The same gun for somebody else's hands: everything of one material in one piece, so ten people cost less to draw. The magazine and the light stay loose. */
export function fused(models, g) {
  const all = assemble(models, g), loose = all.children.filter((c) => c.name.startsWith('mag_') || c === all.children[all.children.length - 1]), key = JSON.stringify([g.id, g.parts ?? 0]);
  const pieces = (FUSED[key] ??= (() => {
    const by = new Map(), v = new THREE.Vector3(); all.updateMatrixWorld(true);
    for (const c of all.children) if (!loose.includes(c)) c.traverse((o) => { if (o.isMesh) (by.get(o.material) ?? by.set(o.material, []).get(o.material)).push(o); });
    return [...by].map(([material, list]) => {
      const pos = [], nor = [], uv = [], index = []; for (const { geometry: q, matrixWorld: m } of list) { const { position: P, normal: N, uv: U } = q.attributes, from = pos.length / 3, turn = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(turn).normalize(); nor.push(v.x, v.y, v.z); uv.push(U.getX(i), U.getY(i)); } for (let i = 0; i < q.index.count; i++) index.push(from + q.index.getX(i)); }
      const geo = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); geo.setIndex(index); return { geo, material, big: index.length > 3000 };
    });
  })());
  const out = new THREE.Group(); for (const { geo, material, big } of pieces) { const m = new THREE.Mesh(geo, material); m.castShadow = big; m.receiveShadow = true; out.add(m); } for (const c of loose) { c.traverse((o) => { if (o.isMesh) o.castShadow = c.name.startsWith('mag_'); }); out.add(c); } return out;
}
/** What you see when you look through a sight. Sits just behind the gun's sight, at the height of the eye. */
export function reticle(g) {
  const all = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.35, 0.2), fog: false, transparent: true, depthTest: false }), dark = new THREE.MeshBasicMaterial({ color: 0x050505, fog: false, transparent: true, depthTest: false }), part = (geo, m, x = 0, y = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, 0); q.renderOrder = 50; all.add(q); };
  if (!g.parts) return all;
  if (g.parts.sight === 'dot') part(new THREE.CircleGeometry(0.0011, 12), glow);
  if (g.parts.sight === 'holo') { part(new THREE.CircleGeometry(0.0007, 10), glow); part(new THREE.RingGeometry(0.0072, 0.0078, 40), glow); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) part(new THREE.PlaneGeometry(x ? 0.0022 : 0.0006, x ? 0.0006 : 0.0022), glow, x * 0.0085, y * 0.0085); }
  if (g.parts.sight === 'scope') { part(new THREE.CircleGeometry(0.00045, 10), glow); for (const [x, y] of [[1, 0], [-1, 0], [0, -1]]) { part(new THREE.PlaneGeometry(x ? 0.013 : 0.0004, x ? 0.0004 : 0.013), dark, x * 0.0085, y * 0.0085); part(new THREE.PlaneGeometry(x ? 0.007 : 0.0014, x ? 0.0014 : 0.007), dark, x * 0.015, y * 0.015); } }
  const [y, z] = FIT[g.id].sight; all.position.set(0, y + EYE[g.parts.sight], z); return all;
}

/** Red dots on the wall from everyone's lasers. */
export class Lasers {
  constructor(scene) { this.scene = scene; this.group = new THREE.Group(); this.dots = new Map(); this.mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 0.3, 0.2), fog: false, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); scene.add(this.group); }
  draw(match) {
    for (const f of match.fighters) {
      const on = f.alive && f.stats.laser && !f.running && !f.busy && f.reload <= 0; let d = this.dots.get(f); if (!on) { if (d) d.visible = false; continue; }
      if (!d) { d = new THREE.Mesh(this.geo ??= new THREE.CircleGeometry(0.009, 12), this.mat); this.dots.set(f, d); this.group.add(d); }
      const e = f.sight, l = f.look(), hit = match.world.ray(e.x, e.y, e.z, l.x, l.y, l.z, 30); d.visible = !!hit; if (!hit) continue;
      const n = new THREE.Vector3(hit.nx, hit.ny, hit.nz); d.position.set(e.x + l.x * hit.t, e.y + l.y * hit.t, e.z + l.z * hit.t).addScaledVector(n, 0.004); d.lookAt(d.position.clone().add(n)); d.scale.setScalar(0.7 + hit.t * 0.12);
    }
  }
  dispose() { this.scene.remove(this.group); this.mat.dispose(); }
}

/** Takes pictures of guns and gear for the menus. */
export class Studio {
  constructor(renderer, mats, models) {
    Object.assign(this, { renderer, mats, models, plain: new Map(), done: new Map() }); const s = this.scene = new THREE.Scene(), light = (c, k, x, y, z) => { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); s.add(l); };
    light(0xfff0dc, 4.2, 1.2, 2.4, 1.4); light(0x9fc0ff, 2.6, -2, 0.8, -1.2); light(0xffffff, 1.1, 2.5, -0.6, 0.3); s.add(new THREE.AmbientLight(0xffffff, 0.5)); this.camera = new THREE.PerspectiveCamera(16, 1, 0.1, 30);
  }
  /** The same material, lit by the studio instead of by the house. */
  material(m) {
    if (this.plain.has(m)) return this.plain.get(m);
    const p = m.isMeshStandardMaterial ? new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, roughnessMap: m.roughnessMap, color: m.color.clone(), roughness: m.roughness, metalness: m.metalness * 0.85, envMapIntensity: 1.7 }) : m; this.plain.set(m, p); return p;
  }
  /** what: a gun ({ id, parts }) or the name of a model. Gives a canvas. */
  shoot(what, w, h) {
    const key = JSON.stringify([what, w, h]); if (this.done.has(key)) return this.done.get(key);
    const r = this.renderer, thing = typeof what === 'string' ? this.models[what].clone(true) : assemble(this.models, what), box = new THREE.Box3(), size = new THREE.Vector3(), mid = new THREE.Vector3(), gun = typeof what !== 'string', turn = new THREE.Group();
    thing.position.set(0, 0, 0); thing.traverse((o) => { if (o.isMesh) o.material = this.material(o.material); }); turn.add(thing); turn.rotation.set(gun ? 0.1 : 0.42, gun ? Math.PI / 2 - 0.22 : 0.6, 0, 'XYZ'); if (['spikes', 'tripwire', 'wedge'].includes(what)) turn.rotation.x = 0.7; this.scene.environment = this.env; this.scene.add(turn); turn.updateMatrixWorld(true);
    box.setFromObject(turn, true); box.getSize(size); box.getCenter(mid); const c = this.camera, t = Math.tan((c.fov * Math.PI) / 360), far = Math.max(size.y / 2 / t, size.x / 2 / t / (w / h)) * 1.1 + size.z / 2; c.aspect = w / h; c.position.set(mid.x, mid.y, mid.z + far); c.near = far / 20; c.far = far * 4; c.updateProjectionMatrix();
    const target = new THREE.WebGLRenderTarget(w * 2, h * 2, { samples: 4 }), data = new Uint8Array(w * h * 16), was = r.getRenderTarget(), colour = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), tone = r.toneMapping, shadows = r.shadowMap.needsUpdate;
    r.setRenderTarget(target); r.setClearColor(0, 0); r.clear(); r.render(this.scene, c); r.readRenderTargetPixels(target, 0, 0, w * 2, h * 2, data); r.setRenderTarget(was); r.setClearColor(colour, alpha); r.toneMapping = tone; r.shadowMap.needsUpdate = shadows; target.dispose(); this.scene.remove(turn);
    const out = document.createElement('canvas'); out.width = w * 2; out.height = h * 2; const g = out.getContext('2d'), img = g.createImageData(w * 2, h * 2), row = w * 8, curve = (v) => { const x = (v / 255) * 1.15; return 255 * Math.min(1, (x * (1 + x / 4)) / (1 + x * 0.55)) ** (1 / 2.2); };
    for (let y = 0; y < h * 2; y++) for (let x = 0; x < row; x += 4) { const a = (h * 2 - 1 - y) * row + x, b = y * row + x, k = data[a + 3] / 255; for (let q = 0; q < 3; q++) img.data[b + q] = k ? curve(data[a + q] / k) : 0; img.data[b + 3] = data[a + 3]; }
    g.putImageData(img, 0, 0); if (this.done.size > 60) this.done.delete(this.done.keys().next().value); this.done.set(key, out); return out;
  }
}

/** A hammer, a pry bar and a drill. The right palm is at 0, the working end is along y. */
export function handTools(mats) {
  const make = (...parts) => { const g = new THREE.Group(); for (const [geo, mat, x, y, z, rx = 0, rz = 0] of parts) { const m = new THREE.Mesh(geo, mats.get(mat)); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); } return g; }, box = (x, y, z) => new THREE.BoxGeometry(x, y, z), rod = (r, l, q = r) => new THREE.CylinderGeometry(r, q, l, 14);
  return {
    hammer: make([rod(0.011, 0.24, 0.015), 'walnut', 0, 0.06, 0], [box(0.024, 0.026, 0.05), 'gunmetal', 0, 0.19, 0], [rod(0.0145, 0.028), 'gunmetal', 0, 0.19, 0.038, Math.PI / 2], [box(0.022, 0.008, 0.055), 'gunmetal', 0, 0.197, -0.048, 0.3]),
    bar: make([rod(0.0095, 0.52), 'gunmetal', 0, 0.1, 0], [box(0.024, 0.075, 0.008), 'gunmetal', 0, 0.38, 0.018, 0.5]),
    drill: make([box(0.034, 0.05, 0.12), 'rubber', 0, 0.0, 0.02], [box(0.058, 0.07, 0.045), 'gunmetal', 0, 0.0, 0.1], [rod(0.029, 0.15), 'rubber', 0, 0.05, -0.055], [rod(0.015, 0.05, 0.022), 'gunmetal', 0, 0.15, -0.055], [rod(0.004, 0.07), 'gunmetal', 0, 0.2, -0.055]),
  };
}
