// Puts guns together out of their parts, for your hands, for everybody else and for the pictures on the loadout screen.
import * as THREE from 'three';
import { GUNS } from './ops.js';
import { paint, paints, recoat } from './paint.js';

// Where things go on each gun, in its own space: x right, y up, z backwards. sight: foot of the sight. eye: height you look along.
// near: how far the gun comes back when you aim. hip: where it sits otherwise. end: tip of the barrel. under: where a grip hangs. side: where a laser sits.
export const FIT = {
  rifle: { torch: [0.04, 0.002, -0.63], sight: [0.036, -0.36], hip: [0.085, -0.118, -0.09], near: 0.1, end: [0.002, -0.785], under: [-0.024, -0.645], laser: [0, 0.036, -0.61], off: [0, 0, 0] },
  smg: { torch: [0.04, 0.002, -0.55], sight: [0.036, -0.34], hip: [0.085, -0.118, -0.11], near: 0.08, end: [0.002, -0.72], under: [-0.028, -0.61], laser: [0, 0.036, -0.475], off: [0, 0, 0.03] },
  shotgun: { torch: [0.036, 0.0, -0.62], sight: [0.0335, -0.32], hip: [0.085, -0.123, -0.09], near: 0.09, end: [0.012, -0.88], under: [-0.042, -0.54], laser: [0, 0.0335, -0.41], off: [0, -0.005, -0.02] },
  marksman: { torch: [0.04, 0.002, -0.74], sight: [0.038, -0.35], hip: [0.085, -0.123, -0.06], near: 0.09, end: [0.002, -0.965], under: [-0.022, -0.69], laser: [0, 0.038, -0.7], off: [0, 0, -0.02] },
  lmg: { torch: [0.044, 0.0, -0.66], sight: [0.044, -0.34], hip: [0.09, -0.133, -0.08], near: 0.09, end: [0.006, -0.86], under: [-0.029, -0.66], laser: [0.036, -0.012, -0.6], off: [0, -0.004, -0.02] },
  carbine: { torch: [0.04, 0.0, -0.6], sight: [0.037, -0.36], hip: [0.085, -0.118, -0.09], near: 0.1, end: [0.002, -0.785], under: [-0.021, -0.6], laser: [0, 0.037, -0.55], off: [0, 0, 0] },
  pdw: { torch: [0.042, 0.0, -0.53], sight: [0.037, -0.32], hip: [0.085, -0.118, -0.12], near: 0.08, end: [0.002, -0.665], under: [-0.028, -0.565], laser: [0, 0.037, -0.395], off: [0, -0.002, 0.025] },
  autoshotgun: { torch: [0.045, -0.002, -0.6], sight: [0.0355, -0.335], hip: [0.085, -0.123, -0.09], near: 0.09, end: [0.004, -0.85], under: [-0.034, -0.61], laser: [0, 0.0355, -0.425], off: [0, -0.006, 0] },
  bolt: { torch: [0.034, 0.002, -0.68], sight: [0.033, -0.36], hip: [0.085, -0.123, -0.07], near: 0.09, end: [0.004, -0.987], under: [-0.036, -0.64], laser: [0, 0.033, -0.455], off: [0, 0.004, -0.03], travel: 0.085 },
  hush: { torch: [0, -0.0265, -0.45], iron: 0.0285, hip: [0.05, -0.1, -0.2], near: -0.08, end: [0.004, -0.555], off: [0.004, -0.052, 0.265], travel: 0.026 },
  sawnoff: { torch: [0.035, 0.0, -0.5], iron: 0.024, hip: [0.055, -0.1, -0.19], near: -0.06, end: [0.004, -0.555], off: [0, 0.0, 0.135], fore: true }, // fore: the left hand goes under the barrel, though it is a small gun
  pistol: { torch: [0, -0.03, -0.42], iron: 0.025, hip: [0.05, -0.1, -0.2], near: -0.08, end: [0.002, -0.467], off: [0.004, -0.052, 0.265] },
  revolver: { torch: [0, -0.034, -0.42], iron: 0.032, hip: [0.05, -0.1, -0.2], near: -0.08, end: [0.006, -0.496], off: [0.004, -0.052, 0.265] },
  autopistol: { torch: [0, -0.03, -0.45], iron: 0.028, hip: [0.05, -0.1, -0.2], near: -0.08, end: [0.003, -0.518], off: [0.004, -0.052, 0.265] },
};
// Where the left hand goes on a gun when it reloads, in the gun's own space: middle of the palm, where the fingers point, where the thumb is.
const P = (at, f, side, grasp = 'hold') => ({ at: new THREE.Vector3(...at), f: new THREE.Vector3(...f).normalize(), side: new THREE.Vector3(...side), grasp });
const stick = (y, z, x = -0.02) => ({ well: P([x, y, z], [0.42, 0.05, -0.9], [0, 1, 0.1]), tap: P([x + 0.012, y - 0.1, z + 0.01], [0.75, 0.05, -0.65], [-0.65, 0, -0.75], 'loose'), below: P([x - 0.07, y - 0.15, z + 0.0], [0.5, 0.1, -0.84], [0.15, 1, 0.1]) });
const RACK = { bolt: P([-0.078, 0.0, -0.4], [0.62, 0.35, -0.7], [-0.2, 0.9, 0.35], 'grip'), pull: P([-0.078, 0.0, -0.325], [0.62, 0.35, -0.7], [-0.2, 0.9, 0.35], 'grip'), off: P([-0.13, -0.04, -0.3], [0.6, 0.2, -0.75], [-0.2, 0.9, 0.3], 'loose') };
const GRIPWELL = { well: P([-0.002, -0.168, -0.262], [0.66, 0.1, -0.74], [-0.74, 0.1, -0.66]), below: P([-0.03, -0.31, -0.235], [0.6, 0.2, -0.76], [-0.76, 0.1, -0.6]), bolt: P([-0.012, 0.047, -0.285], [0.72, -0.12, -0.69], [0.69, 0.1, 0.72], 'grip'), pull: P([-0.012, 0.047, -0.238], [0.72, -0.12, -0.69], [0.69, 0.1, 0.72], 'grip'), off: P([-0.03, 0.07, -0.17], [0.9, 0.0, -0.4], [0.4, 0.1, 0.9], 'loose') };
export const PLACES = {
  rifle: { ...stick(-0.145, -0.43), ...RACK }, smg: { ...stick(-0.155, -0.415, -0.018), ...RACK }, marksman: { ...stick(-0.118, -0.43), ...RACK }, lmg: { ...stick(-0.11, -0.385, -0.06), ...RACK }, carbine: { ...stick(-0.145, -0.434), ...RACK }, pdw: { ...stick(-0.165, -0.42, -0.018), ...RACK }, autoshotgun: { ...stick(-0.14, -0.436, -0.024), ...RACK },
  bolt: { ...stick(-0.095, -0.43), handle: P([0.064, -0.048, -0.222], [-0.62, 0.42, -0.66], [0.2, 0.9, 0.38], 'grip') }, hush: { ...GRIPWELL, bolt: P([-0.012, 0.047, -0.275], [0.72, -0.12, -0.69], [0.69, 0.1, 0.72], 'grip'), pull: P([-0.012, 0.047, -0.249], [0.72, -0.12, -0.69], [0.69, 0.1, 0.72], 'grip') },
  sawnoff: { breech: P([-0.03, 0.03, -0.25], [0.45, 0.05, -0.89], [-0.3, 0.9, 0.2]), breechin: P([-0.025, 0.022, -0.29], [0.45, 0.05, -0.89], [-0.3, 0.9, 0.2]) },
  pistol: GRIPWELL, autopistol: { ...GRIPWELL, well: P([-0.002, -0.246, -0.232], [0.66, 0.1, -0.74], [-0.74, 0.1, -0.66]), below: P([-0.03, -0.4, -0.2], [0.6, 0.2, -0.76], [-0.76, 0.1, -0.6]) },
  revolver: { wheel: P([-0.034, -0.016, -0.318], [0.62, 0.3, -0.72], [-0.25, 0.92, 0.3]), rod: P([-0.012, -0.016, -0.43], [0.55, 0.83, 0.1], [-0.83, 0.55, 0], 'loose'), rodin: P([-0.012, -0.012, -0.398], [0.55, 0.83, 0.1], [-0.83, 0.55, 0], 'loose'), behind: { ...P([-0.075, -0.07, -0.13], [0.3, 0.2, -0.93], [-0.1, 0.98, 0.15]), still: true }, load: { ...P([-0.048, -0.05, -0.205], [0.22, 0.2, -0.95], [-0.1, 0.98, 0.15]), still: true } },
  shotgun: { saddle: P([-0.075, -0.012, -0.33], [0.75, 0.1, -0.62], [-0.1, 1, 0.1]), port: P([-0.03, -0.1, -0.3], [0.38, 0.35, -0.86], [-0.88, 0.3, -0.35]), portin: P([-0.02, -0.07, -0.345], [0.38, 0.4, -0.84], [-0.88, 0.3, -0.35]) },
};
/** The part of a gun that swings open by k: the revolver's cylinder to the left on its arm, the barrels of the sawn-off down at the hinge. */
export function crane(id, k, out) { if (id === 'sawnoff') return out.makeTranslation(0, -0.02, -0.332).multiply(new THREE.Matrix4().makeRotationX(k * -0.85)).multiply(new THREE.Matrix4().makeTranslation(0, 0.02, 0.332)); return out.makeTranslation(0, -0.03, 0).multiply(new THREE.Matrix4().makeRotationZ(k * 1.35)).multiply(new THREE.Matrix4().makeTranslation(0, 0.03, 0)); }
/** A hand somewhere, as a matrix, so that what it holds can go along. */
export function handFrame(at, f, side, out) { const x = f.clone().normalize(), y = side.clone().addScaledVector(x, -side.dot(x)).normalize(); return out.makeBasis(x, y, x.clone().cross(y)).setPosition(at); }
/** The guns that open like that, and the one with a bolt that turns. */
export const opens = (id) => id === 'revolver' || id === 'sawnoff';
export function boltAt(C, out) { return out.makeTranslation(0, 0.006, C.back * FIT.bolt.travel).multiply(new THREE.Matrix4().makeRotationZ(C.turn * 1.15)).multiply(new THREE.Matrix4().makeTranslation(0, -0.006, 0)); }
const EYE = { dot: 0.033, holo: 0.0345, scope: 0.047 }, LONG = { none: 0, suppressor: 0.133, brake: 0.04 };
/** The height of the line of sight above the gun's own middle. */
export const lineOf = (g) => FIT[g.id].iron ?? FIT[g.id].sight[0] + EYE[g.parts.sight];
/** The tip of whatever is on the barrel. */
export function tipOf(g, out) { const [y, z] = FIT[g.id].end; return out.set(0, y, z - 0.02 - LONG[g.parts?.muzzle ?? 'none']); }

// The flashlight every gun has. Its glass only shows as lit while it is on.
const BODY = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.42, metalness: 0.85, name: 'torchbody' }), LENS = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.6, 7.8), name: 'torchlens' }), DULL = new THREE.MeshStandardMaterial({ color: 0x30343a, roughness: 0.08, metalness: 0.4 }); let tube, clamp_, face;
export const lightUp = (mats) => { paints(mats); mats.lit(BODY); mats.lit(DULL); };
function torch([x, y, z]) {
  tube ??= new THREE.LatheGeometry([[0, 0.045], [0.0085, 0.045], [0.01, 0.043], [0.01, 0.036], [0.0092, 0.035], [0.0092, -0.012], [0.0125, -0.022], [0.0135, -0.026], [0.0135, -0.044], [0.0122, -0.046], [0.0112, -0.044]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 20).rotateX(Math.PI / 2); clamp_ ??= new THREE.BoxGeometry(0.02, 0.012, 0.03); face ??= new THREE.CircleGeometry(0.0115, 20).rotateY(Math.PI);
  const g = new THREE.Group(), put = (geo, m, name, px = 0, py = 0, pz = 0) => { const q = new THREE.Mesh(geo, m); q.name = name; q.position.set(px, py, pz); g.add(q); }; g.name = 'torch'; g.position.set(x, y, z);
  put(tube, BODY, 'tube'); put(clamp_, BODY, 'clamp', x ? -0.014 : 0, x ? 0 : 0.014, 0.01); put(face, DULL, 'glass', 0, 0, -0.0425); put(face, LENS, 'lens', 0, 0, -0.0435); g.children[3].visible = false; return g;
}
const CARVED = {}; let KNOB;
/** The slide of a pistol, cut loose from the rest of it so it can move. */
function carve(model, id, all) {
  const slide = new THREE.Group(), v = new THREE.Vector3(); slide.name = 'slide'; model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isMesh) return; const key = id + o.material.name + o.geometry.index.count, c = (CARVED[key] ??= (() => { const G = o.geometry, Y = Float32Array.from({ length: G.attributes.position.count }, (_, i) => v.fromBufferAttribute(G.attributes.position, i).applyMatrix4(o.matrixWorld).y), up = [], low = [], I = G.index; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), d = I.getX(i + 2); ((Y[a] + Y[b] + Y[d]) / 3 > -0.0118 ? up : low).push(a, b, d); } return [up, low].map((list) => { const q = new THREE.BufferGeometry(); for (const [n, at] of Object.entries(G.attributes)) q.setAttribute(n, at); q.setIndex(list); return q; }); })());
    const m = new THREE.Mesh(c[0], o.material), w = new THREE.Group(); m.applyMatrix4(o.matrixWorld); w.add(m); slide.add(w); o.geometry = c[1];
  });
  all.add(slide);
}
/** The handle on the left that pulls the bolt back. */
function knob(all) { KNOB ??= { rod: new THREE.CylinderGeometry(0.0042, 0.0048, 0.03, 12).rotateZ(Math.PI / 2), ball: new THREE.CapsuleGeometry(0.0062, 0.012, 4, 12).rotateX(Math.PI / 2) }; const g = new THREE.Group(); g.name = 'slide'; const a = new THREE.Mesh(KNOB.rod, BODY), b = new THREE.Mesh(KNOB.ball, BODY); a.position.set(-0.03, 0.012, -0.455); b.position.set(-0.045, 0.012, -0.455); g.add(a, b); all.add(g); }
/** A gun as somebody carries it. The magazine is always its second child, the rail ahead of the sight its third. moving: with a slide or bolt that can move. */
export function assemble(models, g, moving = false) {
  const all = new THREE.Group(), fit = FIT[g.id], add = (name, x, y, z) => { const m = models[name].clone(true); m.name = name; m.position.set(x, y, z); all.add(m); return m; };
  add('gun_' + g.id, 0, 0, 0); add('mag_' + g.id, 0, 0, 0); paint(all, g.id, g.skin);
  if (models['slide_' + g.id]) add('slide_' + g.id, 0, 0, 0).name = 'slide'; else if (GUNS[g.id].slot === 'main' && g.id !== 'shotgun') knob(all); if (moving && (g.id === 'pistol' || g.id === 'autopistol')) carve(all.children[0], g.id, all);
  if (!g.parts) { all.add(torch(fit.torch)); return all; }
  add('rail_' + g.id, 0, 0, 0);
  const { sight, muzzle, grip } = g.parts;
  add('sight_' + sight, 0, ...fit.sight);
  if (muzzle !== 'none') add('muzzle_' + muzzle, 0, ...fit.end);
  if (grip === 'laser') add('grip_laser', ...fit.laser); else if (grip !== 'none') add('grip_' + grip, 0, ...fit.under);
  paint(all, g.id, g.skin); all.add(torch(fit.torch));
  return all;
}
const FUSED = {};
/** The same gun for somebody else's hands: everything of one material in one piece, so ten people cost less to draw. The magazine and the light stay loose. */
export function fused(models, g) {
  const all = assemble(models, g), loose = all.children.filter((c) => c.name.startsWith('mag_') || (c.name === 'slide' && g.id === 'bolt') || c === all.children[all.children.length - 1]), key = JSON.stringify([g.id, g.parts ?? 0, g.skin ?? 0]);
  const pieces = (FUSED[key] ??= (() => {
    const by = new Map(), v = new THREE.Vector3(); all.updateMatrixWorld(true);
    for (const c of all.children) if (!loose.includes(c)) c.traverse((o) => { if (o.isMesh) (by.get(o.material) ?? by.set(o.material, []).get(o.material)).push(o); });
    return [...by].map(([material, list]) => {
      const pos = [], nor = [], uv = [], index = []; for (const { geometry: q, matrixWorld: m } of list) { const { position: P, normal: N, uv: U } = q.attributes, from = pos.length / 3, turn = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(turn).normalize(); nor.push(v.x, v.y, v.z); uv.push(U.getX(i), U.getY(i)); } for (let i = 0; i < q.index.count; i++) index.push(from + q.index.getX(i)); }
      const geo = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); geo.setIndex(index); geo.setAttribute('aGun', geo.attributes.position); return { geo, material, big: index.length > 3000 };
    });
  })());
  const out = new THREE.Group(); for (const { geo, material, big } of pieces) { const m = new THREE.Mesh(geo, material); m.castShadow = big; m.receiveShadow = true; out.add(m); } for (const c of loose) { c.traverse((o) => { if (o.isMesh) o.castShadow = c.name.startsWith('mag_') || c.name === 'slide'; }); out.add(c); } return out;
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
    const p = m.isMeshStandardMaterial ? new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, roughnessMap: m.roughnessMap, color: m.color.clone(), roughness: m.roughness, metalness: m.metalness * 0.85, envMapIntensity: 1.7 }) : m; recoat(m, p); this.plain.set(m, p); return p;
  }
  /** what: a gun ({ id, parts }) or the name of a model. Gives a canvas. */
  shoot(what, w, h) {
    const key = JSON.stringify([what, w, h]); if (this.done.has(key)) return this.done.get(key);
    const r = this.renderer, thing = typeof what === 'string' ? this.models[what].clone(true) : assemble(this.models, what), box = new THREE.Box3(), size = new THREE.Vector3(), mid = new THREE.Vector3(), gun = typeof what !== 'string', turn = new THREE.Group();
    thing.position.set(0, 0, 0); thing.traverse((o) => { if (o.isMesh) o.material = this.material(o.material); }); turn.add(thing); turn.rotation.set(gun ? 0.1 : 0.42, gun ? Math.PI / 2 - 0.22 : 0.6, 0, 'XYZ'); if (['spikes', 'tripwire', 'wedge', 'satchel'].includes(what)) turn.rotation.x = 0.7; if (what === 'shield') turn.rotation.y = -0.5; if (what === 'snake') turn.rotation.y = 2.7; this.scene.environment = this.env; this.scene.add(turn); turn.updateMatrixWorld(true);
    box.setFromObject(turn, true); box.getSize(size); box.getCenter(mid); const c = this.camera, t = Math.tan((c.fov * Math.PI) / 360), far = Math.max(size.y / 2 / t, size.x / 2 / t / (w / h)) * 1.1 + size.z / 2; c.aspect = w / h; c.position.set(mid.x, mid.y, mid.z + far); c.near = far / 20; c.far = far * 4; c.updateProjectionMatrix();
    const target = new THREE.WebGLRenderTarget(w * 2, h * 2, { samples: 4 }), data = new Uint8Array(w * h * 16), was = r.getRenderTarget(), colour = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), tone = r.toneMapping, shadows = r.shadowMap.needsUpdate;
    r.setRenderTarget(target); r.setClearColor(0, 0); r.clear(); r.render(this.scene, c); r.readRenderTargetPixels(target, 0, 0, w * 2, h * 2, data); r.setRenderTarget(was); r.setClearColor(colour, alpha); r.toneMapping = tone; r.shadowMap.needsUpdate = shadows; target.dispose(); this.scene.remove(turn);
    const out = document.createElement('canvas'); out.width = w * 2; out.height = h * 2; const g = out.getContext('2d'), img = g.createImageData(w * 2, h * 2), row = w * 8, curve = (v) => { const x = (v / 255) * 1.15; return 255 * Math.min(1, (x * (1 + x / 4)) / (1 + x * 0.55)) ** (1 / 2.2); };
    for (let y = 0; y < h * 2; y++) for (let x = 0; x < row; x += 4) { const a = (h * 2 - 1 - y) * row + x, b = y * row + x, k = data[a + 3] / 255; for (let q = 0; q < 3; q++) img.data[b + q] = k ? curve(data[a + q] / k) : 0; img.data[b + 3] = data[a + 3]; }
    g.putImageData(img, 0, 0); if (this.done.size > 160) this.done.delete(this.done.keys().next().value); this.done.set(key, out); return out;
  }
}

/** A hammer, a pry bar and a drill. The right palm is at 0, the working end is along y. */
export function handTools(mats) {
  const make = (...parts) => { const g = new THREE.Group(); for (const [geo, mat, x, y, z, rx = 0, rz = 0] of parts) { const m = new THREE.Mesh(geo, mats.get(mat)); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); } return g; }, box = (x, y, z) => new THREE.BoxGeometry(x, y, z), rod = (r, l, q = r) => new THREE.CylinderGeometry(r, q, l, 14);
  return {
    shell: make([rod(0.0098, 0.05), 'redenamel', 0, 0, 0], [rod(0.0102, 0.014), 'brass', 0, -0.03, 0]),
    pair: make(...[-1, 1].flatMap((s) => [[rod(0.0098, 0.05), 'redenamel', s * 0.0105, 0, 0], [rod(0.0102, 0.014), 'brass', s * 0.0105, -0.03, 0]])),
    loader: make([rod(0.0195, 0.012), 'gunmetal', 0, 0.0, 0], [rod(0.008, 0.02), 'gunmetal', 0, -0.014, 0], ...[0, 1, 2, 3, 4, 5].map((k) => [rod(0.0052, 0.034), 'brass', Math.cos(k * 1.047) * 0.0132, 0.022, Math.sin(k * 1.047) * 0.0132])),
    bandage: make([rod(0.024, 0.05), 'white', 0, 0, 0, 0, 0], [rod(0.008, 0.052), 'cardboard', 0, 0, 0]),
    ring: make([new THREE.TorusGeometry(0.011, 0.0014, 6, 20), 'steel', 0, 0, 0], [rod(0.0012, 0.03), 'steel', 0, -0.022, 0]),
    hammer: make([rod(0.011, 0.24, 0.015), 'walnut', 0, 0.06, 0], [box(0.024, 0.026, 0.05), 'gunmetal', 0, 0.19, 0], [rod(0.0145, 0.028), 'gunmetal', 0, 0.19, 0.038, Math.PI / 2], [box(0.022, 0.008, 0.055), 'gunmetal', 0, 0.197, -0.048, 0.3]),
    bar: make([rod(0.0095, 0.52), 'gunmetal', 0, 0.1, 0], [box(0.024, 0.075, 0.008), 'gunmetal', 0, 0.38, 0.018, 0.5]),
    drill: make([box(0.034, 0.05, 0.12), 'rubber', 0, 0.0, 0.02], [box(0.058, 0.07, 0.045), 'gunmetal', 0, 0.0, 0.1], [rod(0.029, 0.15), 'rubber', 0, 0.05, -0.055], [rod(0.015, 0.05, 0.022), 'gunmetal', 0, 0.15, -0.055], [rod(0.004, 0.07), 'gunmetal', 0, 0.2, -0.055]),
  };
}
