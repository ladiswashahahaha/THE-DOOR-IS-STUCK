// Everything you see of a match: sets up the renderer, loads the models, and keeps the house, the people, the lights and
// the effects in step with what match.js says is going on.
import * as THREE from 'three';
import { GLTFLoader, MeshoptDecoder } from 'three';
import { Materials, surroundings } from './materials.js';
import { LightField } from './light.js';
import { House } from './house.js';
import { Sky } from './sky.js';
import { Post } from './post.js';
import { People } from './people.js';
import { Hands } from './hands.js';
import { Effects, alarm } from './effects.js';
import { Lasers, Studio, handTools, lightUp } from './gear.js';
import { Ropes } from './ropes.js';
import { Blood } from './blood.js';
import { Drones } from './drones.js';
import { Targets } from './targets.js';
import { Torches } from './torches.js';

export const QUALITY = { low: { name: 'Fast', post: 0, scale: 0.8, spots: 1, torches: 2, shadow: 512, moon: 1024, max: 1 }, medium: { name: 'Balanced', post: 1, scale: 1, spots: 1, torches: 3, shadow: 512, moon: 2048, max: 1.25 }, high: { name: 'Beautiful', post: 2, scale: 1, spots: 2, torches: 4, shadow: 1024, moon: 2048, max: 2 },
  ultra: { name: 'Ultra', post: 3, scale: 1.5, spots: 2, torches: 4, shadow: 2048, moon: 4096, max: 2, most: 6.5e6 } }; // most: never more pixels than this

const LOWER = { ultra: 'high', high: 'medium', medium: 'low', low: 'bare' }; // 'bare' is only for cards that can't even do Fast
QUALITY.bare = { ...QUALITY.low, name: 'Bare', spots: 0, torches: 1 };

export class View {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    // A shader the card refuses leaves holes where the walls should be. Never show that: go down a step until everything draws.
    this.refused = new Set(); this.broken = false; r.debug.onShaderError = (gl, program) => { console.error('This card refused a shader at', this.qid, gl.getProgramInfoLog(program)); this.broken = true; };
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(new THREE.Color(0.02, 0.026, 0.042), 0.011); this.camera = new THREE.PerspectiveCamera(75, 1, 0.025, 260); this.scene.add(this.camera); this.camera.rotation.order = 'YXZ';
    this.field = new LightField(); this.mats = new Materials(this.field, r); this.scene.environment = surroundings(r); this.post = new Post(r); this.post.exposure = 1.15; this.look = {}; this.sky = new Sky(this.scene, this.field);
    this.moon = new THREE.DirectionalLight(new THREE.Color(0.5, 0.68, 1), 1.15); this.moon.castShadow = true; Object.assign(this.moon.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 90 }); this.moon.shadow.bias = -0.0006; this.moon.shadow.normalBias = 0.03; this.scene.add(this.moon, this.moon.target);
    this.flash = new THREE.PointLight(0xffc27a, 0, 11, 1.6); this.scene.add(this.flash); this.street = new THREE.SpotLight(new THREE.Color(1, 0.72, 0.42), 130, 24, 1.0, 0.9, 1.7); this.scene.add(this.street, this.street.target);
    lightUp(this.mats); this.torches = new Torches(this.scene); this.spots = []; this.setQuality('high'); this.tick = 0;
  }
  async load(progress = () => {}) {
    const l = new GLTFLoader(), files = ['models', 'people', 'gear', 'men', 'furniture', 'hostage'], got = files.map(() => 0); l.setMeshoptDecoder(MeshoptDecoder); this.models = {};
    const all = await Promise.all(files.map((n, i) => this.fetchAll(new URL(`../assets/${n}.glb`, import.meta.url).href, (k) => { got[i] = k; progress(got.reduce((a, b) => a + b) / files.length); }).then((b) => l.parseAsync(b, ''))));
    for (const g of all) this.unpack(g); // the later file wins where both have a model
    for (const m of ['floor', 'wallpaper', 'tile', 'pines', 'brick', 'siding', 'grass', 'carpet', 'concrete', 'shingle', 'rug', 'paint', 'gyp', 'ceil', 'trim', 'pine', 'pineold', 'walnut', 'insul', 'dust', 'stencil', 'portrait', 'steel']) this.mats.get(m);
    Object.assign(this.models, handTools(this.mats)); for (const n of ['flash', 'smoke', 'frag']) this.models[n].add(this.models['pin_' + n]); // each grenade wears its ring until somebody pulls it
    this.studio = new Studio(this.renderer, this.mats, this.models); this.studio.env = this.scene.environment;
    progress(0.9); await this.mats.ready(); this.mats.slim(this.qid === 'low'); progress(1);
  }
  unpack(g) {
    g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh) { o.material = this.mats.get(o.material.name); o.castShadow = o.receiveShadow = true; } });
    for (const c of [...g.scene.children]) { // packed models carry their own scale, so each gets a wrapper that can be moved about
      const name = c.name.replace(/_rig$/, ''); if (name !== c.name) { this.models[name] = c; continue; }
      const w = new THREE.Group(); w.name = name; w.add(c); this.models[name] = w;
    }
  }
  async fetchAll(url, progress) {
    const res = await fetch(url); if (!res.ok) throw new Error('models ' + res.status); const total = +res.headers.get('content-length') || 3.9e6, parts = []; let got = 0; const rd = res.body.getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; progress(Math.min(0.75, (got / total) * 0.75)); }
    return new Blob(parts).arrayBuffer();
  }
  setQuality(id) {
    if (!QUALITY[id]) id = 'high'; while (this.refused.has(id) && LOWER[id]) id = LOWER[id];
    const q = this.q = QUALITY[id]; this.qid = id; this.ease = 1; this.slow = { n: 0, late: 0, at: 0 }; this.mats.setUltra(id === 'ultra', this.renderer); this.mats.slim(id === 'low');
    for (const s of this.spots) { this.scene.remove(s.light, s.light.target); s.light.dispose(); }
    this.spots = Array.from({ length: q.spots }, () => { const l = new THREE.SpotLight(0xffffff, 0, 9, 1.16, 0.35, 1.9); l.castShadow = true; l.shadow.mapSize.set(q.shadow, q.shadow); l.shadow.camera.near = 0.12; l.shadow.bias = -0.002; l.shadow.normalBias = 0.02; l.shadow.radius = 2.5; this.scene.add(l, l.target); return { light: l, lamp: null, k: 0 }; });
    this.torches.setQuality(q); this.sky.setQuality(id); this.moon.shadow.mapSize.set(q.moon, q.moon); this.moon.shadow.map?.dispose(); this.moon.shadow.map = null; this.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); this.resize(); this.ready();
  }
  resize() { const w = innerWidth, h = innerHeight, k = Math.min(Math.min(devicePixelRatio || 1, this.q.max) * this.q.scale, Math.sqrt((this.q.most ?? 1e9) / (w * h))) * this.ease; this.renderer.setPixelRatio(k); this.renderer.setSize(w, h, false); this.post.size(Math.max(2, Math.floor(w * k)), Math.max(2, Math.floor(h * k)), this.q.post); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** A new round: a house nobody has shot at yet. */
  start(match) {
    this.live(); this.blood?.dispose(); this.blood = new Blood(this.scene, this.mats);
    this.house?.dispose(); this.people?.dispose(); this.hands?.dispose(); this.effects?.dispose(); this.lasers?.dispose();
    this.match = match; this.world = match.world; this.house = new House(this.scene, this.mats, this.models, this.world); this.sky.start(match); this.field.outside(match.sky?.id ?? 'clear', this.sky.look);
    { const { x, z, arm } = match.world.map.street; this.street.position.set(x + arm[0], 5.2, z + arm[1]); this.street.target.position.set(x + arm[0] * 1.6, 0, z + arm[1] * 1.6 + 0.4); }
    this.field.spots = null; this.field.bake(this.world); this.people = new People(this.scene, this.models, match); this.hands = new Hands(this.camera, this.models, match.player, this.people.list.get(match.player)?.look); this.lasers = new Lasers(this.scene); this.effects = new Effects(this.scene, this.mats, this.house, this); this.ropes?.dispose(); this.ropes = new Ropes(this.scene, match); this.drones?.dispose(); this.drones = new Drones(this.scene, this.models, match); this.targets?.dispose(); this.targets = match.targets ? new Targets(this.scene, this.mats, match) : null; this.torches.start(match); this.post.fresh = true; for (const s of this.spots) { s.lamp = null; s.k = 0; } this.ready();
  }
  /** Has the graphics card prepare everything that can turn up in a round before it starts, or the picture stops at the first shot. One of each effect is kept for good:
   *  a shader is thrown away with the last thing that uses it, so without them every burst of fire after a quiet moment would have to wait again. */
  ready() {
    if (!this.house) return; const r = this.renderer;
    if (!this.spare) {
      const g = (this.spare = new THREE.Group()), add = (mat) => g.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat)), sprite = (more) => g.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: this.effects.puffMap, transparent: true, depthWrite: false, ...more })));
      sprite({}); sprite({ blending: THREE.AdditiveBlending }); add(this.effects.line.clone()); add(this.lasers.mat.clone()); add(this.ropes.cord.clone()); add(this.ropes.steel.clone()); g.add(alarm(this.mats));
      for (const m of Object.values(this.mats.list)) add(m);
    }
    const was = r.getRenderTarget(); this.scene.add(this.spare); r.setRenderTarget(this.post.main); try { r.compile(this.scene, this.camera); } finally { r.setRenderTarget(was); this.scene.remove(this.spare); }
  }
  /** Whose arms and gun are in the picture: yours, or those of whoever you are watching. */
  hold(f) { if (this.hands.f === f) return; this.hands.dispose(); this.hands = new Hands(this.camera, this.models, f, this.people.list.get(f)?.look); }
  /** Shows a replay instead: the same building, with the people of a moment ago in it. */
  rewind(match) {
    this.live(); this.kept = { match: this.match, people: this.people, ropes: this.ropes }; this.people.group.visible = this.ropes.group.visible = false; for (const d of this.lasers.dots.values()) d.visible = false;
    this.match = match; this.people = new People(this.scene, this.models, match); this.people.settle(); this.ropes = new Ropes(this.scene, match); this.torches.start(match); this.effects.calm(); this.post.fresh = true;
  }
  /** Back to what is going on. */
  live() {
    const k = this.kept; if (!k) return; this.kept = null; const ghosts = this.match.fighters; this.people.dispose(); this.ropes.dispose(); this.blood.forget(ghosts); for (const f of ghosts) { const d = this.lasers.dots.get(f); if (d) { d.removeFromParent(); this.lasers.dots.delete(f); } }
    Object.assign(this, k); this.people.group.visible = this.ropes.group.visible = true; this.people.settle(); this.torches.start(this.match); this.effects.calm(); this.post.fresh = true;
  }
  lights(dt) {
    const c = this.camera.position, d = this.camera.getWorldDirection(new THREE.Vector3());
    const score = (l) => { const x = l.x - c.x, z = l.z - c.z, far = Math.hypot(x, z, (l.y - 0.4 - c.y) * 3); return far - (x * d.x + z * d.z) * 0.35; }; // the lamps on your own floor first
    const best = this.world.map.lamps.filter((l) => l.on).sort((a, b) => score(a) - score(b)).slice(0, this.spots.length);
    for (const s of this.spots) if (s.lamp && !best.includes(s.lamp)) { s.k = Math.max(0, s.k - dt * 2.5); if (!s.k) s.lamp = null; }
    for (const l of best) if (!this.spots.some((s) => s.lamp === l)) { const s = this.spots.find((s) => !s.lamp); if (s) { s.lamp = l; s.k = 0.02; const p = s.light; p.position.set(l.x, l.kind === 'pendant' ? l.base + 2.13 : l.y, l.z); p.target.position.set(l.x, l.base, l.z + 0.001); p.color.setRGB(...l.glow); p.angle = l.kind === 'pendant' ? 1.12 : 1.38; p.penumbra = l.kind === 'pendant' ? 0.3 : 0.6; s.fresh = true; } }
    for (const s of this.spots) { if (s.lamp && best.includes(s.lamp)) s.k = Math.min(1, s.k + dt * 2.5); s.light.intensity = s.lamp ? s.lamp.power * 1.9 * s.k : 0; }
    this.moon.target.position.set(Math.round(c.x), 0, Math.round(c.z)); this.moon.position.copy(this.moon.target.position).addScaledVector(this.sky.sun, 45);
    // one lamp's shadows a frame are enough
    this.tick++; const turn = this.tick % (this.spots.length + 1); this.spots.forEach((s, k) => { s.light.shadow.autoUpdate = false; s.light.shadow.needsUpdate = s.fresh || (k === turn && s.k > 0); s.fresh = false; }); this.moon.shadow.autoUpdate = false; this.moon.shadow.needsUpdate = turn === this.spots.length || this.tick < 4; this.renderer.shadowMap.needsUpdate = true;
  }
  /** Ultra draws more pixels than the screen has. If that turns out to be too slow, a few less. */
  pace() {
    const s = this.slow, now = performance.now(), took = now - s.at; s.at = now; if (!this.q.most || this.ease < 0.6 || window.keepQuality || took > 250) return;
    s.n++; if (took > 21) s.late++; if (s.n >= 120) { if (s.late > 60) { this.ease *= 0.85; this.resize(); } s.n = s.late = 0; }
  }
  draw(dt) {
    this.pace();
    this.house.update(); this.house.works(this.match, () => alarm(this.mats)); this.house.step(dt); this.field.step(this.q.post ? 2.5 : 1.5); this.people.draw(dt, this.camera); this.effects.draw(dt); this.blood.draw(this.match, this.people, this.world); this.lasers.draw(this.match); this.lights(dt); this.torches.draw(dt, this.camera, this.people.hidden, this.people, this.hands); this.flash.intensity *= Math.exp(-dt * 26); this.sky.draw(dt, this.camera, this.match.time ?? 0, this.moon, this.torches, this.look);
    this.drones.draw(dt); this.targets?.draw(); this.ropes.draw(); this.look.time = (this.look.time ?? 0) + dt; this.look.dt = dt; this.renderer.info.reset(); this.post.render(this.scene, this.camera, this.look);
    for (let k = 0; this.broken && LOWER[this.qid] && k < 3; k++) { this.broken = false; this.refused.add(this.qid); this.setQuality(LOWER[this.qid]); this.renderer.shadowMap.needsUpdate = true; this.post.render(this.scene, this.camera, this.look); } // the same frame again, so nobody sees the holes
    this.broken = false;
  }
}
