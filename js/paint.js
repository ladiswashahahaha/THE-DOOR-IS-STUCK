// Puts a finish (skins.js) on a gun. The patterns are worked out by the graphics card from where a spot is on the gun, so they
// need no pictures, run over seams, and stay under the number of textures a card allows. All finishes share one shader.
import * as THREE from 'three';
import { SKINS } from './skins.js';

const KINDS = ['solid', 'camo', 'digital', 'tiger', 'spray', 'hazard', 'check', 'heat', 'folded', 'paper', 'brick', 'wrap', 'split', 'brushed'];
const METAL = new Set(['gunmetal']), REST = new Set(['polymer', 'walnut', 'helmet', 'tan', 'olive']), ALSO = { revolver: ['steel'], sawnoff: ['steel'] }; // which materials count as what. ALSO: more metal on this gun
const PARTS = /^(gun|mag|rail)_|^grip_(vertical|stop)$/; // what gets painted. Sights, lights and what sits on the barrel stay black.

const NOISE = `
  varying vec3 vGun, vGunN; uniform vec3 uPaint[4]; uniform vec4 uCoat; uniform int uKind;
  float gHash( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
  float gNoise( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( gHash( i ), gHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( gHash( i + vec3( 0, 1, 0 ) ), gHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( gHash( i + vec3( 0, 0, 1 ) ), gHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( gHash( i + vec3( 0, 1, 1 ) ), gHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
  float gCloud( vec3 p ) { return gNoise( p ) * 0.55 + gNoise( p * 2.1 + 7.0 ) * 0.29 + gNoise( p * 4.3 + 19.0 ) * 0.16; }
`;
const PAINT = `
  {
    vec3 at = vGun + 5.0, n = abs( vGunN ), p = at / uCoat.w; float fuzz = length( fwidth( vGun ) ), close = 1.0 - smoothstep( 0.002, 0.006, fuzz );
    vec2 flat_ = n.x > max( n.y, n.z ) ? at.zy : n.y > n.z ? at.zx : at.xy; vec2 q = flat_ / uCoat.w; float soft = fuzz / uCoat.w + 0.001;
    vec3 c = uPaint[ 0 ]; float rough = uCoat.x, metal = uCoat.y;
    if ( uKind == 1 || uKind == 2 ) {
      vec3 s = uKind == 2 ? floor( p * 9.0 ) / 9.0 : p; s *= vec3( 1.0, 1.35, 0.75 ); float e = uKind == 2 ? 0.001 : 0.012;
      c = mix( c, uPaint[ 1 ], smoothstep( 0.52 - e, 0.52 + e, gCloud( s + 3.7 ) ) ); c = mix( c, uPaint[ 2 ], smoothstep( 0.58 - e, 0.58 + e, gCloud( s * 1.1 + 31.0 ) ) ); c = mix( c, uPaint[ 3 ], smoothstep( 0.615 - e, 0.615 + e, gCloud( s * 1.25 + 57.0 ) ) );
    } else if ( uKind == 3 ) {
      float w = gCloud( p * vec3( 0.8, 0.8, 0.5 ) ) * 3.4, s = sin( ( p.z * 1.1 + p.y * 1.6 + w ) * 4.2 ) + ( gCloud( p * 1.7 + 9.0 ) - 0.5 ) * 1.3; c = mix( c, uPaint[ 2 ], smoothstep( 0.1, 0.16, -s - 0.35 ) ); c = mix( c, uPaint[ 1 ], smoothstep( 0.0, 0.07, s - 0.28 ) ); rough = mix( rough, rough * 0.8, smoothstep( 0.0, 0.07, s - 0.28 ) );
    } else if ( uKind == 4 ) {
      float grain = ( gHash( floor( at * 2600.0 ) ) - 0.5 ) * 0.22 * close; c = mix( c, uPaint[ 1 ], smoothstep( 0.42, 0.64, gNoise( p * vec3( 1.0, 0.9, 0.7 ) + 2.0 ) + grain ) ); c = mix( c, uPaint[ 2 ], 0.85 * smoothstep( 0.55, 0.78, gNoise( p * vec3( 1.0, 1.1, 0.8 ) + 41.0 ) + grain ) );
    } else if ( uKind == 5 ) {
      float s = abs( fract( ( flat_.x + flat_.y ) / uCoat.w * 0.7 ) - 0.5 ); c = mix( c, uPaint[ 1 ], smoothstep( 0.25 - soft, 0.25 + soft, s ) );
    } else if ( uKind == 6 ) {
      vec2 s = smoothstep( 0.25 - soft, 0.25 + soft, abs( fract( q ) - 0.5 ) ); c = mix( c, uPaint[ 1 ], ( s.x + s.y ) * 0.5 * mix( 1.0, 0.92 + 0.16 * step( 0.5, fract( ( q.x + q.y ) * 9.0 ) ), close ) );
    } else if ( uKind == 7 ) {
      vec3 s = p + vec3( gCloud( p + 11.0 ), gCloud( p + 23.0 ), gCloud( p + 37.0 ) ) * 2.2; float a = gCloud( s ), b = gCloud( s * 0.8 + 50.0 );
      c = mix( uPaint[ 3 ], uPaint[ 1 ], smoothstep( 0.3, 0.46, a ) ); c = mix( c, uPaint[ 2 ], smoothstep( 0.45, 0.54, a ) ); c = mix( c, uPaint[ 0 ], smoothstep( 0.52, 0.62, a ) ); c = mix( c, uPaint[ 3 ], 0.7 * smoothstep( 0.55, 0.72, b ) ); rough *= 0.8 + 0.5 * b;
    } else if ( uKind == 8 ) {
      vec3 s = p + vec3( gCloud( p * 0.9 + 4.0 ), gCloud( p * 0.9 + 14.0 ), gCloud( p * 0.9 + 24.0 ) ) * 1.6; float w = sin( ( s.y * 1.3 + s.x + gCloud( s ) * 2.2 ) * 21.0 ); w = mix( 0.5, smoothstep( -0.5, 0.5, w ), 1.0 - smoothstep( 0.05, 0.16, fuzz / uCoat.w ) ); c = mix( c, uPaint[ 1 ], w ); rough += 0.22 * w;
    } else if ( uKind == 9 ) {
      c = mix( c, uPaint[ 1 ], smoothstep( 0.25 - soft, 0.25 + soft, abs( fract( q.x ) - 0.5 ) ) ); vec2 cell = q * vec2( 1.0, 0.8 ); cell.y += 0.5 * mod( floor( cell.x ), 2.0 ); vec2 m = fract( cell ) - 0.5; float r = length( m ), petal = 0.17 + 0.1 * cos( atan( m.y, m.x ) * 5.0 );
      c = mix( uPaint[ 2 ], c, smoothstep( petal - soft, petal + soft, r ) ); c = mix( uPaint[ 1 ] * 0.6, c, smoothstep( 0.06 - soft, 0.06 + soft, r ) );
    } else if ( uKind == 10 ) {
      vec2 b = q * vec2( 1.0, 2.6 ); b.x += 0.5 * mod( floor( b.y ), 2.0 ); vec2 f = fract( b ), g = min( f, 1.0 - f ) * vec2( 1.0, 0.42 ); float line = smoothstep( 0.035 - soft, 0.05 + soft, min( g.x, g.y ) );
      c = mix( uPaint[ 2 ], mix( uPaint[ 0 ], uPaint[ 1 ], gHash( vec3( floor( b ), 3.0 ) ) ) * ( 0.8 + 0.4 * gNoise( at * 420.0 ) ), line ); rough = mix( 1.0, rough, line );
    } else if ( uKind == 11 ) {
      float s = q.x + q.y * 0.35 + 0.12 * gNoise( at * 30.0 ), f = fract( s ), k = floor( s ); c *= 0.82 + 0.3 * gHash( vec3( k, 1.0, 2.0 ) ); c = mix( uPaint[ 1 ], c, smoothstep( 0.0, 0.13 + soft, f ) ); c = mix( c, uPaint[ 1 ], 0.55 * smoothstep( 0.62, 0.8, gCloud( at * 26.0 ) ) ); c *= mix( 1.0, 0.9 + 0.2 * step( 0.5, fract( flat_.x * 900.0 ) ) * step( 0.5, fract( flat_.y * 900.0 ) ), close );
    } else if ( uKind == 12 ) {
      float s = smoothstep( uCoat.w - 0.001, uCoat.w + 0.001, - vGun.z ); c = mix( c, uPaint[ 1 ], s ); metal = mix( 0.1, 1.0, s ); rough = mix( 0.35, 0.28, s );
    } else if ( uKind == 13 ) {
      float s = gNoise( vec3( at.x * 900.0, at.y * 900.0, at.z * 12.0 ) ); s = mix( 0.5, s, close ); c = mix( c, uPaint[ 1 ], s ); rough += ( s - 0.5 ) * 0.16;
    }
    // use: a grain in the coat, and chips and rubs down to what is under it
    float grain = mix( 0.5, gNoise( at * 700.0 ), close ); c *= 0.94 + 0.12 * grain; rough *= 0.94 + 0.12 * gNoise( at * 60.0 ) + 0.06 * grain;
    float gone = gCloud( at * 34.0 ) * 0.62 + gNoise( at * vec3( 260.0, 260.0, 70.0 ) ) * 0.38 * close + 0.19 * ( 1.0 - close ), bare = smoothstep( 0.0, 0.035, gone - ( 0.86 - uCoat.z * 0.3 ) );
    diffuseColor.rgb = mix( c, UNDER, bare ); roughnessFactor = clamp( mix( rough, 0.42, bare ), 0.08, 1.0 ); metalnessFactor = mix( metal, BAREMETAL, bare );
  }`;
/** Teaches a material to show a finish. The program is the same for all of them; only the numbers differ. */
function coat(m, spec, metal) {
  const u = { uPaint: { value: [0, 1, 2, 3].map((k) => new THREE.Vector3(...(spec.c[k] ?? spec.c[0]))) }, uCoat: { value: new THREE.Vector4(spec.rough, spec.metal, spec.wear ?? 0, spec.size ?? 0.05) }, uKind: { value: KINDS.indexOf(spec.kind) } };
  const first = m.onBeforeCompile, key = m.customProgramCacheKey; m.userData.coat = { spec, metal };
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r); Object.assign(s.uniforms, u); // the ones from the vertex: where on the gun this is
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aGun; varying vec3 vGun, vGunN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGun = aGun; vGunN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + PAINT.replace('UNDER', metal ? 'vec3( 0.3, 0.3, 0.31 )' : 'vec3( 0.02 )').replace('BAREMETAL', metal ? '1.0' : '0.0'));
  };
  m.customProgramCacheKey = () => key.call(m) + (metal ? 'coat-m' : 'coat-r'); return m;
}
/** Where every corner of a model is on the gun, in metres. It stays with the shape, so this is worked out once. root: the gun. */
function measure(o, root) {
  const G = o.geometry; if (G.attributes.aGun) return; const v = new THREE.Vector3(), into = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(o.matrixWorld), P = G.attributes.position, at = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(into).toArray(at, i * 3); G.setAttribute('aGun', new THREE.BufferAttribute(at, 3));
}
const DONE = new WeakMap(); let mats = null;
/** The materials of the game, so that new ones are kept with them. */
export const paints = (m) => { mats = m; };
function painted(m, id, metal) {
  const spec = metal ? SKINS[id].metal : SKINS[id].rest === undefined ? SKINS[id].metal : SKINS[id].rest; if (!spec) return m;
  let by = DONE.get(m); if (!by) DONE.set(m, (by = {})); if (by[id]) return by[id];
  const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.name = `${m.name}~${id}`; coat(c, spec, metal); if (mats) mats.list[c.name] = c; return (by[id] = c);
}
/** Paints a gun, or one loose part of it. all: a group with the parts in it, by name. */
export function paint(all, gun, id, loose = false) {
  if (!id || id === 'factory' || !SKINS[id]?.metal) return all; all.updateMatrixWorld(true); const also = ALSO[gun] ?? [];
  for (const part of loose ? [all] : all.children) if (loose || PARTS.test(part.name)) part.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; const n = o.material.name, metal = METAL.has(n) || also.includes(n); if (!metal && !REST.has(n)) return; measure(o, all); o.material = painted(o.material, id, metal); });
  return all;
}
/** The same finish for a material that is lit in another way, such as in the pictures for the menus. */
export function recoat(from, to) { const c = from.userData.coat; return c ? coat(to, c.spec, c.metal) : to; }
