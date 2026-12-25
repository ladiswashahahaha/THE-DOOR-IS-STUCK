// The flashlights on everybody's guns: real light with real shadows for the few that matter most to the picture, and for
// all of them the glare of the lens and the beam hanging in the dust.
import * as THREE from 'three';
import { FIT } from './gear.js';

const V = () => new THREE.Vector3(), FORWARD = new THREE.Vector3(0, 0, -1), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ANGLE = 0.5, POWER = 300;

/** What a flashlight throws on a white wall: a hot middle, a weak ring, and spill that ends in a soft edge. Worked out in
 *  the shader and not kept as a picture, because every flashlight would need its own picture slot and most cards have 16. */
const DECAY = 1.75; // no other light has this, which is how the shader knows a flashlight
export const BEAM = {
  code: `vec3 beam( float c ) {
    float r = sqrt( max( 0.0, 1.0 - c * c ) ) / max( c, 0.01 ) / ${Math.tan(ANGLE).toFixed(5)}, ring = ( r - 0.36 ) / 0.045, edge = smoothstep( 0.0, 1.0, ( 0.97 - r ) / 0.1 ), warm = clamp( ( r - 0.25 ) * 0.25, 0.0, 0.12 );
    return min( ( 0.85 * exp( - r * r / 0.0529 ) + 0.045 * exp( - ring * ring ) + 0.17 * ( 1.0 - r * 0.35 ) ) * edge, 1.0 ) * vec3( 1.0, 0.99 - warm * 0.5, 0.95 - warm );
  }`,
  use: `if ( abs( spotLight.decay - ${DECAY} ) < 0.001 ) light.color *= beam( angleCos );`,
};

export class Torches {
  constructor(scene) {
    this.scene = scene; this.slots = []; this.group = new THREE.Group(); scene.add(this.group); this.list = new Map(); this.tick = 0;
    this.bounce = new THREE.PointLight(new THREE.Color(1, 0.94, 0.85), 0, 7, 1.5); scene.add(this.bounce);
    // the beam in the dust, seen from the side
    const cone = new THREE.CylinderGeometry(1, 0.03, 1, 28, 1, true); cone.translate(0, 0.5, 0); cone.rotateX(-Math.PI / 2); this.cone = cone;
    this.dust = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, uniforms: { k: { value: 0 }, len: { value: 1 } },
      vertexShader: 'varying float far; varying vec3 n_, v_; void main(){ far=-position.z; vec4 p=modelViewMatrix*vec4(position,1.); n_=normalize(normalMatrix*normal); v_=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying float far; varying vec3 n_, v_; uniform float k, len; void main(){ float e=abs(dot(normalize(n_),normalize(v_))), d=far*len; gl_FragColor=vec4(vec3(1.,.96,.88)*k*pow(e,2.2)*(1.-smoothstep(.55,1.,far))/(1.+d*d*.9),1.); }' });
    this.glare = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { k: { value: 0 }, size: { value: 0.3 } },
      vertexShader: 'varying vec2 q; uniform float size; void main(){ q=position.xy*2.; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); p.xyz*=1.-.06/max(.1,length(p.xyz)); p.xy+=position.xy*size; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec2 q; uniform float k; void main(){ float r=length(q); float a=atan(q.y,q.x); float s=exp(-r*r*60.)*8.+exp(-r*5.)*.55*(1.+.25*sin(a*7.)*sin(a*3.+1.)); gl_FragColor=vec4(vec3(1.,.97,.9)*s*k*smoothstep(1.,.6,r),1.); }' });
    this.quad = new THREE.PlaneGeometry(1, 1);
  }
  setQuality(q) {
    for (const s of this.slots) { this.scene.remove(s.light, s.light.target); s.light.dispose(); }
    this.slots = Array.from({ length: q.torches }, (_, n) => { const l = new THREE.SpotLight(new THREE.Color(1, 0.97, 0.92), 0, 26, ANGLE, 0.05, DECAY), size = n ? q.shadow : Math.max(q.shadow, 512); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.camera.near = 0.1; l.shadow.bias = -0.0015; l.shadow.normalBias = 0.015; l.shadow.radius = 1.6; l.shadow.autoUpdate = false; this.scene.add(l, l.target); return { light: l, f: null, k: 0 }; });
  }
  start(match) { this.match = match; for (const p of this.list.values()) this.group.remove(p.beam, p.star); this.list.clear(); for (const s of this.slots) { s.f = null; s.k = 0; }
    for (const q of this.lamps?.values() ?? []) this.group.remove(q.star); this.lamps = new Map();
    for (const f of match.fighters) { const beam = new THREE.Mesh(this.cone, this.dust()), star = new THREE.Mesh(this.quad, this.glare()); beam.frustumCulled = star.frustumCulled = false; beam.renderOrder = 8; star.renderOrder = 9; this.group.add(beam, star); this.list.set(f, { f, beam, star, at: V(), way: V(), k: 0 }); } }
  /** Floodlights on the floor that came on: they borrow the same lights, because the number of lights can't change while playing. */
  floods(dt, cam) {
    const m = this.match; for (const [p, q] of this.lamps) if (!m.placed.includes(p)) { this.group.remove(q.star); this.lamps.delete(p); }
    for (const p of m.placed) {
      if (p.kind !== 'floodlight') continue; let q = this.lamps.get(p);
      if (!q) { const star = new THREE.Mesh(this.quad, this.glare()); star.frustumCulled = false; star.renderOrder = 9; this.group.add(star); const way = V().set(-Math.sin(p.yaw), 0.16, -Math.cos(p.yaw)).normalize(); q = { f: { spot: null }, star, way, at: V().set(p.x, p.y + 0.5, p.z).addScaledVector(way, 0.06), k: 0 }; const h = m.world.ray(q.at.x, q.at.y, q.at.z, way.x, way.y, way.z, 12); q.f.spot = { t: Math.max(2.4, h?.t ?? 12), x: q.at.x + way.x * 3, y: q.at.y, z: q.at.z + way.z * 3 }; this.lamps.set(p, q); }
      q.k = clamp(q.k + ((p.on ?? 0) > m.time ? dt * 9 : -dt * 5), 0, 1); q.star.visible = q.k > 0; if (!q.k) continue;
      const to = V().copy(cam).sub(q.at), d = to.length(), face = Math.max(0, to.dot(q.way) / d), u = q.star.material.uniforms; q.star.position.copy(q.at); u.k.value = q.k * (0.05 + 0.6 * face ** 2 + 3.4 * face ** 14); u.size.value = clamp(0.2 + d * 0.06, 0.2, 1.6) * (0.6 + 1.6 * face ** 6);
    }
  }
  /** own: whose chest the camera is on, if anyone's. hands: their gun as they see it. */
  draw(dt, camera, own, people, hands) {
    const m = this.match, q = new THREE.Quaternion(), to = V(), cam = camera.position; this.tick++;
    for (const p of this.list.values()) {
      const { f } = p, on = f.alive && f.light; p.k += ((on ? 1 : 0) - p.k) * (1 - Math.exp(-40 * dt)); if (p.k < 0.02) p.k = 0;
      const mine = f === own && hands?.f === f, gun = mine ? hands.guns[f.gun].m : people.list.get(f)?.guns[f.gun]; if (!gun) continue;
      for (const g of [gun]) { const lens = g.getObjectByName('lens'); if (lens) lens.visible = on; }
      if (!on && !p.k) { p.beam.visible = p.star.visible = false; continue; }
      if (on) { gun.updateWorldMatrix(true, false); p.at.set(...FIT[f.guns[f.gun].id].torch); p.at.z -= 0.06; p.at.applyMatrix4(gun.matrixWorld); gun.getWorldQuaternion(q); p.way.copy(FORWARD).applyQuaternion(q);
        const job = f.busy?.at ?? (f.kick?.style === 'boot' ? f.kick.at : null); if (job) { p.job = job; p.soft = f.busy?.kind === 'ram' ? 0.9 : 0.985; } /* a ram is swung from further away than a screwdriver */ p.aside = (p.aside ?? 0) + ((job ? 1 : 0) - (p.aside ?? 0)) * (1 - Math.exp((job ? -12 : -4) * dt)); // hands full: the light goes on the shoulder and shines on the work
        if (p.aside > 0.02 && p.job) { const c = f.chest, r = Math.cos(f.yaw) * 0.08, n = -Math.sin(f.yaw) * 0.08; to.set(c.x - r + Math.sin(f.yaw) * 0.3, c.y + (f.low > 0.3 ? 0.75 : 0.55), c.z - n + Math.cos(f.yaw) * 0.3); p.at.lerp(to, p.aside); p.way.lerp(to.set(p.job.x, p.job.y, p.job.z).sub(p.at).normalize(), p.aside).normalize(); } }
      const seen = !mine && f !== own && p.at.distanceTo(cam) < 40; p.beam.visible = p.star.visible = seen && !(p.aside > 0.5); if (!p.beam.visible) continue;
      const long = clamp(f.spot?.t ?? 6, 0.5, 6), wide = Math.tan(0.2) * long; p.beam.position.copy(p.at); p.beam.quaternion.setFromUnitVectors(FORWARD, p.way); p.beam.scale.set(wide, wide, long); p.beam.material.uniforms.k.value = 0.16 * p.k * (this.thick?.(p.at) ?? 1); p.beam.material.uniforms.len.value = long;
      to.copy(cam).sub(p.at); const d = to.length(), face = Math.max(0, to.dot(p.way) / d), u = p.star.material.uniforms; p.star.position.copy(p.at); u.k.value = p.k * (0.02 + 0.3 * face ** 5 + 3.2 * face ** 40); u.size.value = clamp(0.12 + d * 0.05, 0.12, 1.2) * (0.5 + 1.1 * face ** 12 + 2 * face ** 40);
    }
    this.floods(dt, cam); const find = (f) => this.list.get(f) ?? [...this.lamps.values()].find((q) => q.f === f);
    // which of them light the room: yours, then whichever is, or points, nearest to you
    const score = (p) => (p.f === own ? -99 : Math.min(p.at.distanceTo(cam), p.f.spot ? Math.hypot(p.f.spot.x - cam.x, p.f.spot.y - cam.y, p.f.spot.z - cam.z) : 99)), want = [...this.list.values(), ...this.lamps.values()].filter((p) => p.k > 0 && score(p) < 24).sort((a, b) => score(a) - score(b)).slice(0, this.slots.length);
    for (const s of this.slots) if (s.f && !want.some((p) => p.f === s.f)) { s.k -= dt * 6; if (s.k <= 0) { s.k = 0; s.f = null; } }
    for (const p of want) if (!this.slots.some((s) => s.f === p.f)) { const s = this.slots.find((s) => !s.f); if (s) { s.f = p.f; s.k = p.f === own ? 1 : 0.05; s.fresh = true; } }
    this.slots.forEach((s, n) => {
      const l = s.light, p = s.f && find(s.f); l.shadow.camera.userData.own = !!own && s.f === own; /* you never stand in your own light */ if (!p) { l.intensity = 0; l.shadow.needsUpdate = false; return; }
      if (want.includes(p)) s.k = Math.min(1, s.k + dt * 6); s.iris = (s.iris ?? 1) + (clamp((p.f.spot?.t ?? 9) / 3, 0.22, 1) - (s.iris ?? 1)) * (1 - Math.exp(-9 * dt)); l.intensity = POWER * s.k * p.k * s.iris * (1 - (p.soft ?? 0.985) * (p.aside ?? 0)); l.position.copy(p.at); l.target.position.copy(p.at).add(p.way); l.target.updateMatrixWorld();
      l.shadow.needsUpdate = s.fresh || p.f === own || this.tick % 2 === n % 2; s.fresh = false;
    });
    // what comes back from the wall you light up
    const p = own && this.list.get(own); let glow = 0; if (p?.k) { const h = m.world.ray(p.at.x, p.at.y, p.at.z, p.way.x, p.way.y, p.way.z, 16); if (h) { const t = Math.max(0.05, h.t - 0.45); this.bounce.position.copy(p.at).addScaledVector(p.way, t); glow = (6.5 * p.k * (1 - (p.soft < 0.95 ? 0.6 : 0.93) * (p.aside ?? 0))) / (1 + h.t * 0.22); } } this.bounce.intensity += (glow - this.bounce.intensity) * (1 - Math.exp(-14 * dt));
  }
}
