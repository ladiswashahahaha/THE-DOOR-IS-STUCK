// Turns the names in mats.js into real materials, and teaches every one of them to read the light field.
import * as THREE from 'three';
import { GLOW, MATS } from './mats.js';

const base = new URL('../assets/tex/', import.meta.url).href;
export class Materials {
  constructor(field, renderer) {
    this.field = field; this.list = {}; this.textures = {}; this.waiting = []; this.sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.loader = new THREE.TextureLoader();
  }
  texture(file, colour) {
    return (this.textures[file] ??= (() => {
      let done; this.waiting.push(new Promise((ok) => { done = ok; }));
      const t = this.loader.load(base + file + '.webp', done, undefined, () => { console.warn('missing picture', file); done(); });
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.sharp; if (colour) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })());
  }
  get(name) {
    if (this.list[name]) return this.list[name];
    let m; const [variant] = name.split('+'), man = /^((?:attack|defend)\d)_(man|visor)$/.exec(name);
    if (man) m = this.person(man[1], man[2] === 'visor');
    else if (GLOW[name]) { const [c, s] = GLOW[name]; m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(s * (name === 'bulb' ? 0.35 : 0.3)) }); }
    else if (name === 'domeglass') m = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.6, 1.9) });
    else if (['portrait', 'stencil', 'dust'].includes(name)) m = this.lit(new THREE.MeshStandardMaterial({ map: this.texture(name + '_c', true), roughness: name === 'portrait' ? 0.5 : 0.95, transparent: name !== 'portrait', depthWrite: name === 'portrait', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    else {
      const spec = MATS[variant]; if (!spec) { console.warn('no material', name); return this.get('paint'); }
      const [tex, , tint, rough, metal, bump] = spec;
      m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...tint, THREE.LinearSRGBColorSpace), roughness: rough, metalness: metal, envMapIntensity: 1 });
      if (tex) { m.map = this.texture(tex + '_c', true); m.normalMap = this.texture(tex + '_n'); m.normalScale.setScalar(bump); m.roughnessMap = this.texture(tex + '_r'); }
      if (variant === 'leaf' || variant === 'curtain' || name.endsWith('+2')) m.side = THREE.DoubleSide;
      this.lit(m);
    }
    m.name = name;
    return (this.list[name] = m);
  }
  /** Clothes, skin and gear of one person, all in one picture. */
  person(who, visor) {
    const pic = (k, colour) => { const t = this.texture('../men/' + who + k, colour); t.flipY = false; return t; };
    if (visor) return this.lit(new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.07, metalness: 0, transparent: true, opacity: 0.5, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false }));
    return this.lit(new THREE.MeshStandardMaterial({ map: pic('_c', true), normalMap: pic('_n'), normalScale: new THREE.Vector2(1.1, -1.1), roughnessMap: pic('_r'), roughness: 1, metalness: 0 }));
  }
  /** Another tint of the same thing. */
  tinted(name, base, tint, more = {}) {
    if (this.list[name]) return this.list[name];
    const m = this.lit(this.get(base).clone()); m.color.setRGB(...tint, THREE.LinearSRGBColorSpace); Object.assign(m, more); m.name = name;
    return (this.list[name] = m);
  }
  lit(m) {
    const u = this.field.uniforms;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', `#include <project_vertex>
        vec4 fieldAt = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          fieldAt = instanceMatrix * fieldAt;
        #endif
        vAt = ( modelMatrix * fieldAt ).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt; uniform highp sampler3D uFieldC; uniform highp sampler3D uFieldD; uniform vec3 uFieldMin, uFieldSize, uNight; uniform float uFlash, uFieldTop;`)
        .replace('#include <lights_fragment_end>', `{
          vec3 wn = inverseTransformDirection( geometryNormal, viewMatrix ), flatN = inverseTransformDirection( normalize( vNormal ), viewMatrix );
          vec3 q = vAt + flatN * 0.3 - uFieldMin; float storey = floor( ( vAt.y + flatN.y * 0.1 - uFieldMin.y ) / 3.0 ) * 3.0;
          q.y = storey + clamp( q.y - storey, 0.25, 2.25 ); q /= uFieldSize; // never the light of the floor above or below
          float out_ = max( step( uFieldTop, vAt.y ), smoothstep( 0.0, 0.03, max( max( -q.x, q.x - 1.0 ), max( -q.z, q.z - 1.0 ) ) ) );
          vec4 fc = texture( uFieldC, q ), fd = texture( uFieldD, q );
          float one = length( fd.xyz ); vec3 way = one > 0.01 ? fd.xyz / one : vec3( 0.0, 1.0, 0.0 );
          float warm = clamp( fd.w, 0.3, 4.0 ); vec3 tint = vec3( sqrt( warm ), 1.0, 1.0 / sqrt( warm ) ); tint /= ( tint.x + tint.y + tint.z ) / 3.0;
          vec3 night = uNight * ( 0.75 + 0.45 * wn.y );
          vec3 bounced = mix( ( fc.w + 0.017 * exp( - fc.w * 14.0 ) ) * tint * ( 0.92 - 0.12 * wn.y ), night, out_ );
          vec3 straight = mix( fc.rgb, vec3( 0.0 ), out_ );
          irradiance = ( bounced * 2.1 + straight * ( 1.0 - one ) * 0.5 + uFlash ) * PI;
          #ifdef USE_ENVMAP
            radiance *= clamp( dot( bounced * 2.2 + straight * 0.16, vec3( 0.333 ) ) * 3.0, 0.0, 1.6 ) * mix( vec3( 1.0 ), tint, 0.6 );
          #endif
          IncidentLight soft; soft.visible = true; soft.direction = normalize( ( viewMatrix * vec4( way, 0.0 ) ).xyz ); soft.color = straight * one * PI * 0.62;
          float wrap = 0.18; // light from a room isn't one point
          reflectedLight.directDiffuse += soft.color * wrap * max( 0.0, 0.5 + 0.5 * dot( wn, way ) ) * BRDF_Lambert( material.diffuseColor );
          RE_Direct( soft, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        }
        #include <lights_fragment_end>`);
    };
    m.customProgramCacheKey = () => 'field';
    return m;
  }
  ready() { return Promise.all(this.waiting); }
}
/** Something for shiny things to mirror: a dim room with a lamp and a window. */
export function surroundings(renderer) {
  const s = new THREE.Scene(), box = (w, h, d, x, y, z, c, side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side })); m.position.set(x, y, z); s.add(m); };
  box(10, 5, 10, 0, 1, 0, [0.22, 0.19, 0.17], THREE.BackSide); box(9, 0.1, 9, 0, -1.4, 0, [0.12, 0.08, 0.05]); box(1.2, 0.3, 1.2, 0, 2.6, -1, [14, 9.5, 6]); box(0.1, 1.6, 2.4, 4.9, 1.2, 0.5, [1.3, 1.9, 3.2]); box(2, 2, 0.1, -2, 0.8, 4.9, [0.7, 0.6, 0.5]); box(0.8, 2, 0.1, 2.6, 0.6, -4.9, [0.05, 0.05, 0.06]);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
}
