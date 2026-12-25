// What happens to the picture after it is drawn: soft shade in corners, glow round lamps, film colours, and what being
// dazed or hurt looks like.
import * as THREE from 'three';

const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); quad.frustumCulled = false;
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), vs = 'varying vec2 uv_; void main(){ uv_ = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';
const pass = (fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 uv_;\n' + fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, ...more });
const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };

export class Post {
  constructor(renderer) {
    this.r = renderer; this.quality = 2; this.exposure = 1; this.mips = [];
    this.ao = pass(`uniform sampler2D depth; uniform vec2 near, px; uniform mat4 inv; uniform float time;
      vec3 at(vec2 u){ float d=texture2D(depth,u).r; vec4 p=inv*vec4(u*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 p=at(uv_); if(p.z<-40.){ gl_FragColor=vec4(1.); return; }
        vec3 dx=at(uv_+vec2(px.x,0.))-p, dx2=p-at(uv_-vec2(px.x,0.)), dy=at(uv_+vec2(0.,px.y))-p, dy2=p-at(uv_-vec2(0.,px.y));
        vec3 n=normalize(cross(abs(dx.z)<abs(dx2.z)?dx:dx2, abs(dy.z)<abs(dy2.z)?dy:dy2)); float a=0., r=.55, R=r*.62*near.x/-p.z; if(R>.22){ R=.22; } float turn=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283;
        for(int i=0;i<12;i++){ float k=(float(i)+.5)/12., t=turn+float(i)*2.4; vec2 o=vec2(cos(t)*near.y,sin(t))*R*k; vec3 v=at(uv_+o)-p; float l=length(v); a+=max(0.,dot(n,v)/(l+.001)-.06)*smoothstep(r*1.6,r*.3,l); }
        gl_FragColor=vec4(vec3(clamp(1.-a/12.*2.1,0.,1.)),-p.z); }`, { depth: null, near: new THREE.Vector2(), px: new THREE.Vector2(), inv: new THREE.Matrix4(), time: 0 });
    this.smooth = pass(`uniform sampler2D map; uniform vec2 px; void main(){ vec4 c=texture2D(map,uv_); float s=0.,w=0.; for(int x=-2;x<=1;x++) for(int y=-2;y<=1;y++){ vec4 q=texture2D(map,uv_+(vec2(x,y)+.5)*px); float k=max(0.,1.-abs(q.a-c.a)*6./(1.+c.a*.3)); s+=q.r*k; w+=k; } gl_FragColor=vec4(vec3(w>0.?s/w:c.r),c.a); }`, { map: null, px: new THREE.Vector2() });
    this.down = pass(`uniform sampler2D map; uniform vec2 px; uniform float cut; void main(){ vec3 c=vec3(0.); for(int x=0;x<2;x++) for(int y=0;y<2;y++){ vec3 q=min(texture2D(map,uv_+(vec2(x,y)-.5)*px*1.4).rgb,vec3(24.)); c+=q/(1.+dot(q,vec3(.3))*.25); } c*=.25; float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-cut)/max(l,1e-4); gl_FragColor=vec4(c,1.); }`, { map: null, px: new THREE.Vector2(), cut: 0 });
    this.up = pass(`uniform sampler2D map; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) c+=texture2D(map,uv_+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y))); gl_FragColor=vec4(c/16.*k,1.); }`, { map: null, px: new THREE.Vector2(), k: 1 }, { blending: THREE.AdditiveBlending, transparent: true });
    this.last = pass(`uniform sampler2D map, ao, glow; uniform float exposure, time, stun, hurt, dead, shade; uniform vec2 px;
      vec3 film(vec3 x){ x*=.6; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 u=uv_, c=u-.5; float d=dot(c,c); float ab=.0022*d+stun*.006; vec3 col;
        if(stun>.01){ vec2 o=vec2(sin(time*3.1),cos(time*2.3))*.012*stun; col=(texture2D(map,u+o).rgb+texture2D(map,u-o).rgb+texture2D(map,u+o.yx).rgb+texture2D(map,u-o.yx).rgb)*.25; }
        else col=vec3(texture2D(map,u+c*ab).r,texture2D(map,u).g,texture2D(map,u-c*ab).b);
        col*=mix(1.,texture2D(ao,u).r,shade); col+=texture2D(glow,u).rgb*.55; col*=exposure*(1.-d*.85);
        col=film(col); float l=dot(col,vec3(.3,.6,.1)); col=mix(vec3(l),col,1.06); col=mix(col,col*vec3(.94,.99,1.07),smoothstep(.35,.0,l)*.7);
        col=mix(col,vec3(l*1.05)*vec3(1.,.97,.93),dead*.85); col=mix(col,vec3(1.,.98,.94),clamp(stun*1.5-.4,0.,1.)); col=mix(col,vec3(.32,.015,.01),hurt*smoothstep(.08,.5,d));
        col=pow(col,vec3(1./2.2)); float g=fract(sin(dot(gl_FragCoord.xy+fract(time)*91.,vec2(12.9898,78.233)))*43758.5453); col+=(g-.5)*.028*(1.-l*.6); gl_FragColor=vec4(col,1.); }`, { map: null, ao: null, glow: null, exposure: 1, time: 0, stun: 0, hurt: 0, dead: 0, shade: 1, px: new THREE.Vector2() });
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
  }
  size(w, h, quality) {
    for (const t of [this.main, this.a1, this.a2, ...this.mips]) t?.dispose(); this.quality = quality; this.w = w; this.h = h;
    this.main = new THREE.WebGLRenderTarget(w, h, { ...half, depthBuffer: true, samples: quality >= 1 ? 4 : 0 }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const a = quality >= 2 ? 1 : 2, aw = Math.ceil(w / a), ah = Math.ceil(h / a), n = { ...half, type: THREE.HalfFloatType }; this.a1 = new THREE.WebGLRenderTarget(aw, ah, n); this.a2 = new THREE.WebGLRenderTarget(aw, ah, n);
    this.mips = []; let mw = w, mh = h; for (let k = 0; k < 5; k++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); this.mips.push(new THREE.WebGLRenderTarget(mw, mh, half)); }
  }
  draw(material, target, clear = true) { quad.material = material; const r = this.r; r.setRenderTarget(target); const was = r.autoClear; r.autoClear = clear; r.render(quad, cam); r.autoClear = was; }
  render(scene, camera, look) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    if (this.quality >= 1) {
      const u = this.ao.uniforms; u.depth.value = this.main.depthTexture; u.near.value.set(camera.projectionMatrix.elements[5] * 0.8, this.h / this.w); u.px.value.set(1 / this.w, 1 / this.h); u.inv.value.copy(camera.projectionMatrixInverse); this.draw(this.ao, this.a1);
      this.smooth.uniforms.map.value = this.a1.texture; this.smooth.uniforms.px.value.set(1 / this.a1.width, 1 / this.a1.height); this.draw(this.smooth, this.a2);
    }
    let from = this.main; for (const [k, m] of this.mips.entries()) { this.down.uniforms.map.value = from.texture; this.down.uniforms.px.value.set(1 / from.width, 1 / from.height); this.down.uniforms.cut.value = k ? 0 : 0.75; this.draw(this.down, m); from = m; }
    for (let k = this.mips.length - 1; k > 0; k--) { this.up.uniforms.map.value = this.mips[k].texture; this.up.uniforms.px.value.set(1 / this.mips[k].width, 1 / this.mips[k].height); this.up.uniforms.k.value = 0.8; this.draw(this.up, this.mips[k - 1], false); }
    const u = this.last.uniforms; u.map.value = this.main.texture; u.ao.value = this.quality >= 1 ? this.a2.texture : this.white; u.glow.value = this.mips[0].texture; u.exposure.value = this.exposure; u.px.value.set(1 / this.w, 1 / this.h); for (const k of ['time', 'stun', 'hurt', 'dead']) u[k].value = look[k] ?? 0; this.draw(this.last, null);
  }
}
