// Turns the names in mats.js into real materials, and teaches every one of them to read the light field.
import * as THREE from 'three';
import { GLOW, MATS } from './mats.js';
import { BEAM } from './torches.js';

// Photo-scanned pictures cover more wall than the drawn ones that the models and walls were measured for: how many times more.
const SCAN = { brick: 1.55, tile: 1.6, ceil: 1.6, paint: 1.8, siding: 1.45, shingle: 1.4, concrete: 1.15, grass: 1.15 };
const LAMPS = THREE.ShaderChunk.lights_pars_begin.replace('void getSpotLightInfo(', BEAM.code + '\nvoid getSpotLightInfo(').replace('light.color = spotLight.color * spotAttenuation;', '$&\n' + BEAM.use);
// Ultra: shadow edges from three times as many samples.
const TAPS = 14, EDGES = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/, `shadow = 0.0; for ( int i = 0; i < ${TAPS}; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${TAPS}, phi ) * radius * 1.5, shadowCoord.z ) ); shadow /= ${TAPS}.0;`);
const FINE = ['brick', 'floor', 'paint', 'ceil', 'tile', 'grass', 'concrete', 'shingle', 'siding', 'carpet', 'walnut', 'pine']; // surfaces that also come twice as sharp
const base = new URL('../assets/tex/', import.meta.url).href;
// Surfaces that stay where they are get worn: patches, dirt along the floor, streaks below the roof, and shine that isn't even.
const WORN = { floor: [1, 1, 0], wallpaper: [0.7, 0.8, 0], paint: [0.7, 1, 0], trim: [0.7, 1.3, 0], ceil: [0.8, 0, 0], gyp: [0.8, 0.8, 0], kwall: [0.7, 1, 0], tile: [0.9, 0.9, 0], pines: [0.7, 0.8, 0], brick: [1.1, 1, 1], siding: [1, 1, 1], grass: [1.5, 0, 0], carpet: [1.1, 0, 0], rug: [0.9, 0, 0], concrete: [1.2, 1, 0.5], shingle: [1.1, 0, 0.4], enamel: [0.5, 0.6, 0] };
const WEAR = `
        {
          vec3 fn = abs( inverseTransformDirection( normalize( vNormal ), viewMatrix ) ); float wall = step( fn.y, 0.5 ), up = mod( vAt.y + 0.02, 3.0 );
          vec2 at = fn.y > 0.5 ? vAt.xz : ( fn.x > fn.z ? vAt.zy : vAt.xy ); vec4 a = texture2D( uClouds, at * 0.23 + 0.37 ), b = texture2D( uClouds, at.yx * 1.37 );
          float patches = a.r - 0.5, spots = b.g - 0.5, low = wall * exp( - up * 5.5 ) * ( 0.35 + a.g ), run = wall * texture2D( uClouds, vec2( at.x * 0.31, at.y * 0.035 ) ).a;
          float dirt = clamp( low * 0.75 * uWorn.y + smoothstep( 0.45, 0.95, run ) * uWorn.z * 0.36 + smoothstep( 0.62, 0.95, a.r * 0.7 + b.r * 0.3 ) * 0.35 * uWorn.x * ( 1.0 - wall * 0.5 ), 0.0, 0.85 );
          diffuseColor.rgb *= 1.0 + ( patches * 0.42 + spots * 0.16 + ( b.b - 0.5 ) * 0.1 ) * uWorn.x; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.34, 0.3, 0.25 ), dirt );
          roughnessFactor = clamp( roughnessFactor * ( 1.0 + ( patches * 0.55 + spots * 0.5 ) * uWorn.x ) + dirt * 0.25, 0.08, 1.0 );
        }`;
// Things outdoors get wet, or white. Only materials whose name ends in +out, so that nothing changes indoors.
const WEATHER = (worn) => `
        float puddle = 0.0, white = 0.0;
        if ( uWet + uSnow > 0.0 ) {
          vec3 gn = inverseTransformDirection( normalize( vNormal ), viewMatrix ); float n = ${worn ? 'texture2D( uClouds, vAt.xz * 0.13 ).r * 0.75 + texture2D( uClouds, vAt.zx * 0.71 ).g * 0.25' : '0.5 + 0.2 * sin( vAt.x * 3.1 + 2.0 * sin( vAt.z * 2.3 ) ) + 0.1 * sin( vAt.z * 9.0 + vAt.y * 7.0 )'};
          puddle = smoothstep( 0.62 - 0.1 * uWet, 0.7, n ) * step( 0.97, gn.y ) * smoothstep( 0.4, 1.0, uWet ) * step( vAt.y, 0.3 );
          diffuseColor.rgb *= mix( 1.0, 0.55, uWet ) * ( 1.0 - 0.45 * puddle ); roughnessFactor = mix( roughnessFactor, 0.3 + 0.35 * roughnessFactor, uWet ); roughnessFactor = mix( roughnessFactor, 0.035, puddle );
          white = uSnow * smoothstep( 0.3, 0.62, gn.y + ( n - 0.5 ) * 0.55 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.74, 0.78, 0.84 ) * ( 0.88 + 0.24 * n ), white ); roughnessFactor = mix( roughnessFactor, 0.82, white );
        }`;
const CALM = `
        if ( puddle + white > 0.0 ) {
          vec3 up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ); normal = normalize( mix( normal, nonPerturbedNormal, max( puddle, white * 0.85 ) ) );
          if ( puddle > 0.0 && uRain > 0.0 ) { // rings where drops land
            vec2 push = vec2( 0.0 ); for ( int k = 0; k < 2; k ++ ) { vec2 g = vAt.xz * ( 5.0 + 3.0 * float( k ) ) + float( k ) * 3.7, id = floor( g ); float r1 = fract( sin( dot( id, vec2( 12.9, 78.2 ) ) ) * 43758.5 ), t = uTime * 1.7 + r1 * 9.0, age = fract( t ); vec2 at = vec2( 0.5 ) + 0.2 * vec2( sin( floor( t ) * 7.1 + r1 * 40.0 ), cos( floor( t ) * 5.3 + r1 * 20.0 ) ), v = fract( g ) - at; float r = length( v ), w = r - age * 0.45; push += v / max( r, 0.01 ) * sin( w * 60.0 ) * exp( - w * w * 260.0 ) * ( 1.0 - age ); }
            normal = normalize( normal + puddle * 0.22 * ( viewMatrix * vec4( push.x, 0.0, push.y, 0.0 ) ).xyz );
          }
        }`;
// Rain on a window: drops that sit there, and some that run down.
const PANE = `
        if ( uRain > 0.0 ) {
          vec2 w = vec2( vAt.x + vAt.z, vAt.y ), g = w * 34.0, id = floor( g ); float r1 = fract( sin( dot( id, vec2( 127.1, 311.7 ) ) ) * 43758.5 ), r2 = fract( r1 * 57.3 ); vec2 v = fract( g ) - 0.5 - 0.25 * vec2( r1 - 0.5, r2 - 0.5 ); float drop = smoothstep( 0.05 + 0.3 * r2, 0.02, length( v ) ) * step( 0.45, r1 ); vec2 lens = v * drop;
          float col = floor( w.x * 11.0 ), c1 = fract( sin( col * 91.7 ) * 4375.5 ), y = fract( w.y * 0.55 + uTime * ( 0.05 + 0.13 * c1 ) + c1 * 7.0 ), x = fract( w.x * 11.0 ) - 0.5 - 0.22 * sin( w.y * 9.0 + c1 * 40.0 ), run = smoothstep( 0.1, 0.02, abs( x ) ) * step( 0.35, c1 ); float head = smoothstep( 0.03, 0.0, y ) * run, tail = run * smoothstep( 0.0, 0.03, y ) * smoothstep( 0.6, 0.05, y ) * 0.45; lens += vec2( x * 2.5, 0.0 ) * ( head + tail );
          float wetness = clamp( drop + head + tail, 0.0, 1.0 ); diffuseColor.a = mix( diffuseColor.a, 0.34, wetness ); normal = normalize( normal + 2.2 * ( viewMatrix * vec4( lens.x, lens.y, lens.x, 0.0 ) ).xyz );
        }`;
// The air. Outdoors it can be thick; what is seen of it starts where the building ends. Lamps and your own flashlight light it up.
const AIR = `
        #ifdef USE_FOG
        {
          vec3 ray = vAt - cameraPosition; float len = length( ray ); ray /= max( len, 1e-4 ); vec3 inv = 1.0 / ( ray + vec3( 1e-6 ) ), a = ( uHouseLow - cameraPosition ) * inv, b = ( uHouseHigh - cameraPosition ) * inv, lo = min( a, b ), hi = max( a, b ); float t0 = max( 0.0, max( lo.x, max( lo.y, lo.z ) ) ), t1 = min( len, min( hi.x, min( hi.y, hi.z ) ) ), inside = max( 0.0, t1 - t0 ), out1 = len - inside;
          float x = len * uIndoors, thick = 1.0 - exp( - x * x - out1 * uMist ); vec3 air = fogColor * uFogLift;
          if ( uMist > 0.0 && out1 > 0.1 ) {
            float open = out1 / len; vec3 to = uLampAt - cameraPosition; float near = dot( to, ray ), D = sqrt( max( 0.2, dot( to, to ) - near * near ) );
            air += uLamp * open * min( uMist, 0.1 ) * 0.02 * ( atan( ( len - near ) / D ) + atan( near / D ) ) / D / max( thick, 0.05 );
            air += vec3( 1.0, 0.97, 0.92 ) * uOwn * open * min( 1.0, uMist * 6.0 ) * smoothstep( 0.8, 0.99, dot( ray, uOwnWay ) ) * 0.16;
          }
          gl_FragColor.rgb = mix( gl_FragColor.rgb, air, thick );
        }
        #endif`;
/** Clouds that repeat without a seam: broad patches, spots, fine specks and scratches. */
function clouds(n = 256) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, layer = (cells, cx = cells) => { const g = Array.from({ length: cells * cx }, rnd); return (x, y) => { const u = (x / n) * cx, v = (y / n) * cells, i = Math.floor(u), j = Math.floor(v), s = (t) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j), at = (p, q) => g[((q + cells) % cells) * cx + ((p + cx) % cx)]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; };
  const sum = (from, k, stretch = 1) => { const L = Array.from({ length: k }, (_, i) => layer(from * 2 ** i, from * stretch * 2 ** i)); return (x, y) => L.reduce((t, f, i) => t + f(x, y) * 0.5 ** i, 0) / (2 - 0.5 ** (k - 1)); };
  const wide = sum(4, 5), spots = sum(9, 4), fine = sum(48, 2), lines = sum(3, 3, 14), data = new Uint8Array(n * n * 4), put = (v, k) => Math.max(0, Math.min(255, ((v - 0.5) * k + 0.5) * 255));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data.set([put(wide(x, y), 2.1), put(spots(x, y), 2.4), put(fine(x, y), 1.8), put(lines(x, y), 2)], (y * n + x) * 4);
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export class Materials {
  constructor(field, renderer) {
    this.field = field; this.list = {}; this.textures = {}; this.waiting = []; this.sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.loader = new THREE.TextureLoader(); this.clouds = { value: clouds() }; this.ultra = false;
  }
  texture(file, colour) {
    return (this.textures[file] ??= (() => {
      let done; this.waiting.push(new Promise((ok) => { done = ok; }));
      const t = this.loader.load(base + file + '.webp', done, undefined, () => { console.warn('missing picture', file); done(); });
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.sharp; const size = SCAN[file.slice(0, -2)]; if (size) t.repeat.setScalar(1 / size); if (colour) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })());
  }
  get(name) {
    if (this.list[name]) return this.list[name];
    let m; const [variant] = name.split('+'), out = name.endsWith('+out') ? 'out' : '', man = /^((?:attack|defend)\d|hostage)_(man|visor)$/.exec(name);
    if (man) m = this.person(man[1], man[2] === 'visor');
    else if (variant === 'scan') { const pic = (k, colour) => { const t = this.texture('scan_' + k, colour); t.flipY = false; return t; }, rm = pic('r'); m = this.lit(new THREE.MeshStandardMaterial({ map: pic('c', true), normalMap: pic('n'), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1 }), null, out); } // all the scanned furniture, in one picture
    else if (variant === 'leaves') { const t = this.texture('leaf_c', true); t.flipY = false; m = this.lit(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62, metalness: 0 }), null, out); m.forceSinglePass = true; }
    else if (GLOW[name]) { const [c, s] = GLOW[name]; m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(s * (name === 'bulb' ? 0.35 : 0.3)) }); }
    else if (name === 'domeglass') m = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.6, 1.9) });
    else if (name === 'visor') m = this.lit(new THREE.MeshStandardMaterial({ color: 0x30383c, transparent: true, opacity: 0.12, roughness: 0.12, metalness: 0, depthWrite: false }));
    else if (['portrait', 'stencil', 'dust'].includes(name)) m = this.lit(new THREE.MeshStandardMaterial({ map: this.texture(name + '_c', true), roughness: name === 'portrait' ? 0.5 : 0.95, transparent: name !== 'portrait', depthWrite: name === 'portrait', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    else {
      const spec = MATS[variant]; if (!spec) { console.warn('no material', name); return this.get('paint'); }
      const [tex, , tint, rough, metal, bump] = spec;
      m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...tint, THREE.LinearSRGBColorSpace), roughness: rough, metalness: metal, envMapIntensity: 1 });
      if (tex) { m.map = this.texture(tex + '_c', true); m.normalMap = this.texture(tex + '_n'); m.normalScale.setScalar(bump); m.roughnessMap = this.texture(tex + '_r'); }
      if (variant === 'leaf' || variant === 'curtain' || name.endsWith('+2')) m.side = THREE.DoubleSide;
      this.lit(m, WORN[variant], out);
    }
    m.name = name;
    return (this.list[name] = m);
  }
  /** The same material for outdoors, where it can get wet or snowed on. The name itself if there is no such thing. */
  outdoors(name) { return (MATS[name] || name === 'scan' || name === 'leaves') && !GLOW[name] ? name + '+out' : name; }
  /** Clothes, skin and gear of one person, all in one picture. */
  person(who, visor) {
    const pic = (k, colour) => { const t = this.texture('../men/' + who + k, colour); t.flipY = false; return t; };
    if (visor) return this.lit(new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.38, envMapIntensity: 0.35, depthWrite: false }));
    return this.lit(new THREE.MeshStandardMaterial({ map: pic('_c', true), normalMap: pic('_n'), normalScale: new THREE.Vector2(1.1, -1.1), roughnessMap: pic('_r'), roughness: 1, metalness: 0 }));
  }
  /** Another tint of the same thing. */
  tinted(name, base, tint, more = {}) {
    if (this.list[name]) return this.list[name];
    const m = this.lit(this.get(base).clone()); m.color.setRGB(...tint, THREE.LinearSRGBColorSpace); Object.assign(m, more); m.name = name;
    return (this.list[name] = m);
  }
  /** kind: 'out' for what the weather gets at, 'pane' for windows. */
  lit(m, worn = null, kind = '') {
    const u = this.field.uniforms;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u); const ultra = this.ultra; if (worn) { s.uniforms.uClouds = this.clouds; s.uniforms.uWorn = { value: new THREE.Vector3(...worn) }; }
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', `#include <project_vertex>
        vec4 fieldAt = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          fieldAt = instanceMatrix * fieldAt;
        #endif
        vAt = ( modelMatrix * fieldAt ).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt; uniform highp sampler3D uFieldC; uniform highp sampler3D uFieldD; uniform vec3 uFieldMin, uFieldSize, uNight; uniform float uFlash, uFieldTop, uIndoors, uMist, uFogLift, uWet, uSnow, uRain, uTime, uOwn; uniform vec3 uHouseLow, uHouseHigh, uLamp, uLampAt, uOwnWay;${worn ? 'uniform sampler2D uClouds; uniform vec3 uWorn;' : ''}`)
        .replace('#include <lights_pars_begin>', LAMPS).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + (worn ? WEAR : '') + (kind === 'out' ? WEATHER(worn) : ''))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (kind === 'out' ? CALM : kind === 'pane' ? PANE : '')).replace('#include <fog_fragment>', AIR)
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
            radiance *= clamp( dot( bounced * 2.2 + straight * 0.16, vec3( 0.333 ) ) * 3.0, 0.0, 1.6 ) * mix( vec3( 1.0 ), tint, 0.6 );${kind === 'out' ? '\n            radiance = mix( radiance, uNight, puddle ); // a puddle shows the sky' : ''}
          #endif
          IncidentLight soft; soft.visible = true; soft.direction = normalize( ( viewMatrix * vec4( way, 0.0 ) ).xyz ); soft.color = straight * one * PI * 0.62;
          float wrap = 0.18; // light from a room isn't one point
          reflectedLight.directDiffuse += soft.color * wrap * max( 0.0, 0.5 + 0.5 * dot( wn, way ) ) * BRDF_Lambert( material.diffuseColor );
          RE_Direct( soft, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        }
        #include <lights_fragment_end>`);
      // Ultra keeps how shiny each spot is in the picture's alpha, which nothing else uses: under a half for ordinary things, over it for metal. See post.js.
      if (ultra) s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', EDGES).replace('#include <opaque_fragment>', `#include <opaque_fragment>
        #ifdef OPAQUE
          gl_FragColor.a = 0.02 + 0.46 * clamp( roughnessFactor, 0.0, 1.0 ) + step( 0.5, metalnessFactor ) * 0.5;
        #endif`);
    };
    m.customProgramCacheKey = () => (worn ? 'worn' : 'field') + kind + (this.ultra ? '+' : '');
    return m;
  }
  /** Ultra on or off. The sharper pictures are only fetched the first time somebody asks for them, and take over one by one. */
  setUltra(on, renderer) {
    this.ultra = on; for (const m of Object.values(this.list)) m.needsUpdate = true; if (!on || this.fine) return; this.fine = true; const sharp = renderer.capabilities.getMaxAnisotropy();
    const jobs = FINE.flatMap((n) => [n + '_c', n + '_n']), next = () => { const n = jobs.shift(); if (!n) return; const t = this.textures[n]; if (!t) return next(); new THREE.ImageLoader().load(base + 'fine/' + n + '.webp', (img) => { t.dispose(); t.image = img; t.anisotropy = sharp; t.needsUpdate = true; setTimeout(next, 60); }, undefined, next); }; next(); next();
  }
  ready() { return Promise.all(this.waiting); }
  /** For weaker cards: the biggest pictures at half their size, which is a third less memory in all. None of them are see-through, so a canvas can shrink them. */
  slim(on) {
    for (const t of Object.values(this.textures)) {
      if (on === !!t.userData.full) continue; const full = t.userData.full ?? t.image; if (!full || full.width <= 1024) continue; let image = full;
      if (on) { image = document.createElement('canvas'); image.width = full.width / 2; image.height = full.height / 2; const g = image.getContext('2d', { alpha: false }); g.imageSmoothingQuality = 'high'; g.drawImage(full, 0, 0, image.width, image.height); }
      t.userData.full = on ? full : null; t.dispose(); t.image = image; t.needsUpdate = true;
    }
  }
}
/** Something for shiny things to mirror: a dim room with a lamp and a window. */
export function surroundings(renderer) {
  const s = new THREE.Scene(), box = (w, h, d, x, y, z, c, side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side })); m.position.set(x, y, z); s.add(m); };
  box(10, 5, 10, 0, 1, 0, [0.22, 0.19, 0.17], THREE.BackSide); box(9, 0.1, 9, 0, -1.4, 0, [0.12, 0.08, 0.05]); box(1.2, 0.3, 1.2, 0, 2.6, -1, [14, 9.5, 6]); box(0.1, 1.6, 2.4, 4.9, 1.2, 0.5, [1.3, 1.9, 3.2]); box(2, 2, 0.1, -2, 0.8, 4.9, [0.7, 0.6, 0.5]); box(0.8, 2, 0.1, 2.6, 0.6, -4.9, [0.05, 0.05, 0.06]);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
}
