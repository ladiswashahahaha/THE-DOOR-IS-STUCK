// The world outside: the sky, the light it gives, fog, rain and snow in the air, splashes, and lightning. Which weather it is
// comes from the match (js/weather.js); this file is only about how that looks. What gets wet or white is in materials.js.
import * as THREE from 'three';
import { boxOf, STOREY } from './map.js';
import { flashAt, skyOf } from './weather.js';

const way = (x, y, z) => new THREE.Vector3(x, y, z).normalize(), MOON = way(0.55, 0.62, -0.42), LOW = way(0.8, 0.27, -0.46), EARLY = way(0.84, 0.16, 0.42);
// sun: what the moon or the sun gives, straight. night: what the whole sky gives. air: the colour of the distance, thick: how
// soon it swallows things indoors and out, mist: extra for outdoors, as part lost per metre. top, low, glow: the sky overhead,
// at its edge, and round the sun. disc: how bright the moon or sun itself is, and wide. warm: light of the sun that bounces about inside.
const LOOKS = {
  clear: { from: MOON, sun: [0.575, 0.78, 1.15], night: [0.028, 0.045, 0.085], air: [0.02, 0.026, 0.042], thick: 0.011, mist: 0, top: [0.006, 0.011, 0.028], low: [0.05, 0.045, 0.06], glow: [0.025, 0.031, 0.045], stars: 1, cloud: 0.8, grey: [0.03, 0.036, 0.055], disc: [4, 4.4, 5], wide: 0.00045, bounce: 0 },
  rain: { from: MOON, sun: [0.1, 0.13, 0.18], night: [0.03, 0.042, 0.066], air: [0.026, 0.032, 0.045], thick: 0.012, mist: 0.016, top: [0.016, 0.02, 0.03], low: [0.05, 0.05, 0.058], glow: [0, 0, 0], stars: 0, cloud: 1, grey: [0.03, 0.035, 0.048], disc: null, bounce: 0, wet: 1, rain: 1, wind: [1.3, 0.5] },
  storm: { from: way(-0.5, 0.6, 0.55), sun: [0.05, 0.065, 0.1], night: [0.021, 0.031, 0.054], air: [0.02, 0.026, 0.04], thick: 0.012, mist: 0.022, top: [0.009, 0.012, 0.02], low: [0.036, 0.038, 0.05], glow: [0, 0, 0], stars: 0, cloud: 1, grey: [0.022, 0.026, 0.038], disc: null, bounce: 0, wet: 1, rain: 1.7, wind: [3.4, 1.6], bolts: true },
  fog: { from: MOON, sun: [0.1, 0.13, 0.18], night: [0.05, 0.064, 0.09], air: [0.062, 0.073, 0.094], thick: 0.013, mist: 0.1, top: [0.045, 0.055, 0.075], low: [0.062, 0.073, 0.094], glow: [0.02, 0.022, 0.026], stars: 0, cloud: 0, grey: [0, 0, 0], disc: null, bounce: 0, wet: 0.45 },
  snow: { from: MOON, sun: [0.2, 0.25, 0.34], night: [0.06, 0.078, 0.115], air: [0.052, 0.06, 0.078], thick: 0.011, mist: 0.024, top: [0.035, 0.041, 0.056], low: [0.075, 0.075, 0.085], glow: [0.01, 0.012, 0.016], stars: 0, cloud: 1, grey: [0.05, 0.056, 0.07], disc: null, bounce: 0, white: 1, flakes: 1, wind: [0.5, 0.25] },
  dusk: { from: LOW, sun: [2.5, 1.22, 0.55], night: [0.1, 0.082, 0.105], air: [0.17, 0.1, 0.082], thick: 0.007, mist: 0.0035, top: [0.045, 0.06, 0.13], low: [0.42, 0.2, 0.12], glow: [1.1, 0.42, 0.12], stars: 0.08, cloud: 0.9, grey: [0.17, 0.085, 0.085], disc: [9, 4.6, 1.7], wide: 0.0007, bounce: 0.17 },
  dawn: { from: EARLY, sun: [0.95, 0.62, 0.5], night: [0.085, 0.105, 0.14], air: [0.15, 0.15, 0.17], thick: 0.009, mist: 0.02, top: [0.075, 0.115, 0.19], low: [0.3, 0.235, 0.23], glow: [0.42, 0.2, 0.13], stars: 0.15, cloud: 0.55, grey: [0.16, 0.14, 0.16], disc: [2.6, 1.7, 1.2], wide: 0.0007, bounce: 0.05, wet: 0.25 },
};
const DROPS = { low: 1100, bare: 700, medium: 2400, high: 4200, ultra: 6500 }, MAP_STEP = 0.25, TORCHES = 4;
const BOLT = new THREE.Color(5.2, 6.2, 8.4), calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const HASH = 'float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }\n';
// what lights a drop: the sky, the street lamp and the flashlights near it
const LIT = `uniform vec3 uNight, uLamp, uLampAt, uLampWay, torchAt[${TORCHES}], torchWay[${TORCHES}]; uniform float torchK[${TORCHES}];
  vec3 lit(vec3 p){ vec3 c=uNight*1.6, v=p-uLampAt; float d2=dot(v,v); c+=uLamp*smoothstep(.45,.75,dot(v,uLampWay)/sqrt(d2))/(1.+d2)*.1;
    for(int i=0;i<${TORCHES};i++){ if(torchK[i]<=0.) continue; v=p-torchAt[i]; d2=dot(v,v); c+=vec3(1.,.97,.9)*torchK[i]*smoothstep(.885,.985,dot(v,torchWay[i])/sqrt(d2))*4./(1.+d2); } return c; }\n`;
const ROOF = `uniform sampler2D roof; uniform vec4 plot; float top(vec2 q){ return texture2D(roof,(q-plot.xy)/plot.zw).r; }\n`;

export class Sky {
  constructor(scene, field) {
    this.scene = scene; this.field = field; this.group = new THREE.Group(); scene.add(this.group); this.sun = new THREE.Vector3().copy(MOON); this.look = LOOKS.clear; this.flash = 0; this.time = 0; this.count = DROPS.high;
    const v3 = () => ({ value: new THREE.Vector3() }), F = field.uniforms; this.u = { top: v3(), low: v3(), glow: v3(), grey: v3(), disc: v3(), sun: { value: this.sun }, stars: { value: 1 }, cloud: { value: 1 }, wide: { value: 0.0005 }, bolt: { value: 0 }, mist: { value: 0 }, air: v3(), drift: { value: 0 }, boltAt: v3() };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, low, glow, grey, disc, sun, air, boltAt; uniform float stars, cloud, wide, bolt, mist, drift; float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); } float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ vec3 v=normalize(d); float up=max(v.y,0.); vec3 c=mix(low,top,smoothstep(0.,.45,up)); float m=max(dot(v,sun),0.); vec3 q=v/(up+.18)*1.4+vec3(drift,0.,drift*.4); float body=n(q*1.5)*.6+n(q*3.7)*.3+n(q*8.)*.12, cl=smoothstep(.45,.85,body);
          c+=glow*(pow(m,40.)*1.1+pow(m,6.)*.7+pow(m,2.)*.12); vec3 g=floor(v*340.); float s=step(.9978,h(g)); c+=stars*s*vec3(.5,.55,.7)*h(g+3.)*(1.-cl)*smoothstep(.05,.3,up);
          c=mix(c,grey*(1.+pow(m,8.)*3.)+glow*pow(m,5.)*.5*(1.-cl),cl*cloud*smoothstep(0.,.2,up)); c+=disc*smoothstep(1.-wide,1.-wide*.65,m)*(1.-cl*.5);
          c+=vec3(.5,.58,.85)*bolt*(.12+.5*body*body+1.4*pow(max(dot(v,boltAt),0.),9.)); c=mix(c,air,(1.-exp(-mist*14./(up+.06)))*step(.0001,mist)); gl_FragColor=vec4(c,1.); }` }));
    this.dome.frustumCulled = false; this.dome.matrixAutoUpdate = true; this.group.add(this.dome);
    this.roof = new THREE.DataTexture(new Float32Array(1), 1, 1, THREE.RedFormat, THREE.FloatType); this.shared = { roof: { value: this.roof }, plot: { value: new THREE.Vector4(0, 0, 1, 1) }, time: { value: 0 }, cam: { value: new THREE.Vector3() }, uNight: F.uNight, uLamp: F.uLamp, uLampAt: F.uLampAt, uLampWay: F.uLampWay, torchAt: { value: Array.from({ length: TORCHES }, () => new THREE.Vector3()) }, torchWay: { value: Array.from({ length: TORCHES }, () => new THREE.Vector3()) }, torchK: { value: new Array(TORCHES).fill(0) } };
    this.falling = this.drops(); this.landing = this.splashes(); this.group.add(this.falling, this.landing);
  }
  /** Rain or snow: a box of it that goes wherever you go. */
  drops() {
    const n = DROPS.ultra, seed = new Float32Array(n * 3).map(() => Math.random()), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 3)); g.instanceCount = 0;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...this.shared, vel: { value: new THREE.Vector3(0, -9, 0) }, snow: { value: 0 } },
      vertexShader: `attribute vec3 seed; varying vec2 q; varying vec4 tint; uniform vec3 cam, vel; uniform float time, snow;\n${HASH}${ROOF}${LIT}
        void main(){ vec3 B=vec3(11.,7.,11.), c=cam+vec3(0.,1.2,0.), p=seed*B+vel*time; if(snow>.5) p+=vec3(sin(time*.9+seed.y*40.),0.,cos(time*.7+seed.x*40.))*.35; p=mod(p-c+B*.5,B)+c-B*.5;
          q=vec2(position.x,position.y*2.-1.); float roofed=step(p.y,top(p.xz)), d=distance(p,cameraPosition), far=smoothstep(5.5,3.4,d)*smoothstep(.25,.8,d); float k=h1(seed*91.); vec3 at;
          if(snow>.5){ float s=.005+.008*k*k; s=max(s,d*.0024); vec4 e=viewMatrix*vec4(p,1.); e.xy+=q*s; gl_Position=projectionMatrix*e; tint=vec4(lit(p)*2.2,.8)*far; }
          else { vec3 a=normalize(vel), side=normalize(cross(a,p-cameraPosition)); float w=max(.0012+.0012*k,d*.002); at=p+side*position.x*w-a*position.y*(.16+.16*k); gl_Position=projectionMatrix*viewMatrix*vec4(at,1.); tint=vec4(lit(p)*2.1,.12)*far*(.35+.5*k); }
          if(roofed>.5||far<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'varying vec2 q; varying vec4 tint; uniform float snow; void main(){ float a=snow>.5?smoothstep(1.,.25,length(q)):(1.-abs(q.x))*(1.-q.y*q.y); gl_FragColor=tint*max(a,0.); }' }));
    m.frustumCulled = false; m.renderOrder = 7; m.visible = false; return m;
  }
  /** Where the rain lands: a little crown for every drop, on the ground, the balconies and the cars. */
  splashes() {
    const n = 900, seed = new Float32Array(n * 3).map(() => Math.random()), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 3)); g.instanceCount = 0;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: this.shared,
      vertexShader: `attribute vec3 seed; varying vec3 q; varying vec3 tint; uniform vec3 cam; uniform float time;\n${HASH}${ROOF}${LIT}
        void main(){ float t=time/.32+seed.z*7., turn=floor(t), age=fract(t); vec2 R=vec2(h1(vec3(seed.xy*71.,mod(turn,251.))),h1(vec3(mod(turn,251.),seed.yx*53.)))*13.; vec2 at=mod(R-cam.xz+6.5,13.)+cam.xz-6.5; float y=top(at); vec3 p=vec3(at.x,y+.004,at.y); float d=distance(p,cameraPosition), s=.018+.03*age;
          q=vec3(position.x,position.y,age); vec4 e=viewMatrix*vec4(p+vec3(0.,position.y*s*1.5,0.),1.); e.x+=position.x*s; gl_Position=projectionMatrix*e; tint=lit(p+vec3(0.,.05,0.))*smoothstep(6.5,3.,d)*(1.-age)*.75; if(y>cameraPosition.y||y>3.5) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'varying vec3 q; varying vec3 tint; void main(){ float r=length(vec2(q.x,q.y*.9)), a=smoothstep(.28,.0,abs(r-(.35+.45*q.z)))*(1.-q.y*.6); gl_FragColor=vec4(tint*max(a,0.),1.); }' }));
    m.frustumCulled = false; m.renderOrder = 6; m.visible = false; return m;
  }
  setQuality(id) { this.count = DROPS[id] ?? DROPS.high; this.fill(); }
  fill() { const L = this.look, k = L.rain ? L.rain / 1.7 : L.flakes ? 1 : 0; this.falling.visible = k > 0; this.falling.geometry.instanceCount = Math.round(this.count * k); this.landing.visible = !!L.rain; this.landing.geometry.instanceCount = L.rain ? Math.round(Math.min(900, this.count * 0.2) * k) : 0; }
  /** A round begins: this weather, over this building. */
  start(match) {
    const map = match.world.map, L = this.look = LOOKS[skyOf(match.sky?.id).id], F = this.field.uniforms, u = this.u, set = (k, v) => u[k].value.fromArray(v ?? [0, 0, 0]); this.match = match; this.sun.copy(L.from); this.flash = 0;
    for (const k of ['top', 'low', 'glow', 'grey', 'disc', 'air']) set(k, L[k]); u.stars.value = L.stars; u.cloud.value = L.cloud; u.wide.value = L.wide ?? 0.0005; u.mist.value = L.mist > 0.05 ? L.mist : 0;
    this.scene.fog.color.setRGB(...L.air); this.scene.fog.density = L.thick + L.mist * 0.45; this.light = new THREE.Color(...L.sun);
    F.uNight.value.setRGB(...L.night); F.uIndoors.value = 0.011; F.uMist.value = L.mist; F.uWet.value = L.wet ?? 0; F.uSnow.value = L.white ?? 0; F.uRain.value = L.rain ? 1 : 0;
    const X = map.rooms.flatMap((r) => [r.x0, r.x1]), Z = map.rooms.flatMap((r) => [r.z0, r.z1]); F.uHouseLow.value.set(Math.min(...X) - 0.15, map.base - 1, Math.min(...Z) - 0.15); F.uHouseHigh.value.set(Math.max(...X) + 0.15, map.top + 0.3, Math.max(...Z) + 0.15);
    const { x, z, arm } = map.street; F.uLampAt.value.set(x + arm[0], 5.2, z + arm[1]); F.uLampWay.value.set(arm[0] * 0.6, -5.2, arm[1] * 0.6 + 0.4).normalize(); F.uLamp.value.setRGB(130, 93, 54);
    this.falling.material.uniforms.vel.value.set(L.wind?.[0] ?? 0, L.flakes ? -1.15 : -9.2, L.wind?.[1] ?? 0); this.falling.material.uniforms.snow.value = L.flakes ? 1 : 0; this.cover(map); this.fill();
  }
  /** How high the highest thing is at every spot, seen from above: below it, it is dry. */
  cover(map) {
    if (this.covered === map) return; this.covered = map; const Y = map.yard, M = 12, S = MAP_STEP, x0 = Y.x0 - M, z0 = Y.z0 - M, w = Math.ceil((Y.x1 + M - x0) / S), d = Math.ceil((Y.z1 + M - z0) / S), a = new Float32Array(w * d);
    const lay = (r, y) => { for (let j = Math.max(0, Math.round((r.z0 - z0) / S)); j < Math.min(d, Math.round((r.z1 - z0) / S)); j++) for (let i = Math.max(0, Math.round((r.x0 - x0) / S)); i < Math.min(w, Math.round((r.x1 - x0) / S)); i++) a[j * w + i] = Math.max(a[j * w + i], y); };
    const o = map.roof.kind === 'flat' ? 0.2 : 0.55, R = map.roof; for (const r of map.rooms) lay({ x0: r.x0 - 0.15, x1: r.x1 + 0.15, z0: r.z0 - 0.15, z1: r.z1 + 0.15 }, r.y + STOREY); lay({ x0: R.x0 - o, x1: R.x1 + o, z0: R.z0 - o, z1: R.z1 + o }, map.top + 0.3); for (const q of map.decks) lay(q, q.y);
    for (const p of map.props) if (['car', 'van', 'truck', 'container', 'shed', 'crate', 'bins', 'wheelie', 'gardenwall'].includes(p.kind) && !map.rooms.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1)) { const b = boxOf(p); lay(b, b.y1); }
    this.high = { a, w, d, x0, z0 }; this.roof.dispose(); this.roof = new THREE.DataTexture(a, w, d, THREE.RedFormat, THREE.FloatType); this.roof.needsUpdate = true; this.shared.roof.value = this.roof; this.shared.plot.value.set(x0, z0, w * S, d * S);
  }
  /** Is there nothing over this spot? */
  open(p) { const h = this.high; if (!h) return false; const i = Math.floor((p.x - h.x0) / MAP_STEP), j = Math.floor((p.z - h.z0) / MAP_STEP); return i < 0 || j < 0 || i >= h.w || j >= h.d || h.a[j * h.w + i] < p.y; }
  /** time: the match's own, so that everybody sees the same lightning. sun: the lamp that stands in for the sun or moon. */
  draw(dt, camera, time, sun, torches, look) {
    const L = this.look, F = this.field.uniforms, S = this.shared, c = camera.position; this.time = (this.time + dt) % 600; S.time.value = F.uTime.value = this.time; S.cam.value.copy(c); this.dome.position.copy(c); this.u.drift.value = this.time * (L.bolts ? 0.012 : 0.003);
    let f = L.bolts ? flashAt(time) : 0; if (calm?.matches) f *= 0.35; const was = this.flash; this.flash = f; sun.color.copy(this.light); if (f) sun.color.lerp(BOLT, f); sun.intensity = 1;
    F.uNight.value.setRGB(L.night[0] + 0.3 * f, L.night[1] + 0.36 * f, L.night[2] + 0.5 * f); F.uFlash.value = 0.012 * f; F.uFogLift.value = 1 + 7 * f; this.u.bolt.value = f; if (f && !was) { const a = Math.floor(time) * 2.4; this.u.boltAt.value.set(Math.cos(a), 0.25, Math.sin(a)).normalize(); }
    torches.slots.slice(0, TORCHES).forEach(({ light: l }, k) => { S.torchK.value[k] = l.intensity / 300; S.torchAt.value[k].copy(l.position); S.torchWay.value[k].copy(l.target.position).sub(l.position).normalize(); }); for (let k = torches.slots.length; k < TORCHES; k++) S.torchK.value[k] = 0;
    const own = torches.slots.find((s) => s.f && s.light.shadow.camera.userData.own); F.uOwn.value = own ? own.light.intensity / 300 : 0; if (own) F.uOwnWay.value.copy(own.light.target.position).sub(own.light.position).normalize(); torches.thick = L.mist ? (p) => (this.open(p) ? 1 + L.mist * 16 : 1) : null;
    // water on the glass of your own camera
    const wet = L.rain && this.open(c) ? 1 : 0; look.drops = (look.drops ?? 0) + (wet - (look.drops ?? 0)) * (1 - Math.exp(-dt * (wet ? 0.35 : 0.16))); if (!L.rain) look.drops = 0;
  }
}
