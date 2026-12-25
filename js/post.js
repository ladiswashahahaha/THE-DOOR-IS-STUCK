// What happens to the picture after it is drawn: soft shade in corners, glow round lamps, film colours, and what being
// dazed or hurt looks like.
import * as THREE from 'three';

const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); quad.frustumCulled = false;
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), vs = 'varying vec2 uv_; void main(){ uv_ = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';
const pass = (fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 uv_;\n' + fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, ...more });
const EYE = `uniform sampler2D depth; uniform mat4 inv; uniform vec2 px;
      vec3 at(vec2 u){ float d=texture2D(depth,u).r; vec4 p=inv*vec4(u*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
      vec3 facing(vec3 p){ vec3 dx=at(uv_+vec2(px.x,0.))-p, dx2=p-at(uv_-vec2(px.x,0.)), dy=at(uv_+vec2(0.,px.y))-p, dy2=p-at(uv_-vec2(0.,px.y)); return normalize(cross(abs(dx.z)<abs(dx2.z)?dx:dx2, abs(dy.z)<abs(dy2.z)?dy:dy2)); }
      float dither(float k){ return fract(52.98*fract(dot(gl_FragCoord.xy+k*vec2(5.6,3.3),vec2(.0671,.00584)))); }\n`;
const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };

/** Tangent of the angle from the middle of the picture to its corners. */
const lens = (camera) => Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(camera.aspect, 1);
/** Where a spot on the flat picture (-1 to 1) ends up once the lens has bent it. */
export function bent(v, camera, fish = 1) { const w = lens(camera), h = Math.hypot(camera.aspect, 1), r = Math.hypot(v.x * camera.aspect, v.y) / h; if (r < 1e-4 || !fish) return v; const k = Math.atan(r * w) / Math.atan(w) / r; v.x *= 1 + (k - 1) * fish; v.y *= 1 + (k - 1) * fish; return v; }
/** Pixels from the middle for a small angle. */
export const spread = (angle, camera, height, fish = 1) => { const w = lens(camera), h = (Math.hypot(camera.aspect, 1) * height) / 2; return angle * h * (fish ? 1 / Math.atan(w) : 1 / w); };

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
    // how bright the picture is on average, remembered from one frame to the next, so the camera takes a moment to adjust
    this.meter = pass(`uniform sampler2D map, was; uniform float k; void main(){ float s=0.,w=0.; for(int x=0;x<6;x++) for(int y=0;y<5;y++){ vec2 u=(vec2(x,y)+.5)/vec2(6.,5.); float q=1.-dot(u-.5,u-.5); s+=log(.004+dot(min(texture2D(map,u).rgb,vec3(4.)),vec3(.3,.6,.1)))*q; w+=q; } gl_FragColor=vec4(mix(texture2D(was,vec2(.5)).r,s/w,k)); }`, { map: null, was: null, k: 1 }); this.eyes = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { ...half, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    // The camera on your chest: a wide lens, grain, smear when it swings, and colours a little off towards the edges.
    this.last = pass(`uniform sampler2D map, ao, glow, meter, depth, near_, shine; uniform float more; uniform float exposure, time, stun, hurt, dead, shade, fish, wide, aspect, grain, adapt, feed, lost, drops; uniform vec2 px, drag;
      vec3 film(vec3 x){ x*=.6; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      // water on the lens: a few drops that sit there for a while and bend what is behind them
      vec2 water(vec2 u){ vec2 o=vec2(0.); for(int k=0;k<2;k++){ float s=k==0?5.:9.; vec2 g=vec2(u.x*aspect,u.y)*s+float(k)*4.3, id=floor(g); float h=hash(id+7.), t=time*(.07+.05*h)+h*9.; vec2 q=id+floor(t)*17., at=.5+.3*(vec2(hash(q+3.),hash(q+11.))-.5), v=fract(g)-at; v.y*=.85; float age=fract(t), R=(.07+.16*hash(q+5.))*step(hash(q+1.),drops*.42)*smoothstep(0.,.03,age)*smoothstep(1.,.6,age); if(R>.01){ float r=length(v)/R; o-=v*smoothstep(1.,.3,r)*(1.1+r)/s*vec2(1./aspect,1.); } } return o; }
      void main(){ vec2 c=uv_-.5; float r=length(c*vec2(aspect,1.))*2./sqrt(aspect*aspect+1.), a=atan(wide); float bend=r>.001?tan(r*a)/(wide*r):a/wide; vec2 u=.5+c*mix(1.,bend,fish); if(drops>.02) u+=water(uv_); c=u-.5; float d=dot(c,c); vec3 col;
        float ab=.0022*d+fish*.011*r*r+stun*.006; vec2 e=c*ab, g=vec2(0.);
        if(texture2D(depth,u).r>.968) g=drag; if(stun>.01) g+=vec2(sin(time*3.1),cos(time*2.3))*.02*stun;
        if(dot(g,g)>1e-7){ col=vec3(0.); float j=hash(gl_FragCoord.xy+time*60.)-.5; for(int i=0;i<7;i++){ vec2 o=g*((float(i)+j)/6.-.5); col+=vec3(texture2D(map,u+o+e).r,texture2D(map,u+o).g,texture2D(map,u+o-e).b); } col/=7.; }
        else col=vec3(texture2D(map,u+e).r,texture2D(map,u).g,texture2D(map,u-e).b);
        if(more>0.){ vec3 own=texture2D(map,u).rgb; col+=texture2D(near_,u).rgb*own/max(max(own.r,max(own.g,own.b)),.004)*1.1; } col*=mix(1.,texture2D(ao,u).r,shade); if(more>0.) col+=texture2D(shine,u).rgb; col+=texture2D(glow,u).rgb*(.55+.2*fish); float gain=mix(1.,clamp(exp((-3.15-texture2D(meter,vec2(.5)).r)*.34),.72,1.7),adapt);
        col*=exposure*gain*(1.-d*.85)*mix(1.,smoothstep(1.1,.72,r)*.75+.25,fish);
        col=film(col); float l=dot(col,vec3(.3,.6,.1)); col=mix(vec3(l),col,mix(1.06,.95,fish)); col=mix(col,col*vec3(.94,.99,1.07),smoothstep(.35,.0,l)*.7);
        col=mix(col,vec3(l*1.05)*vec3(1.,.97,.93),dead*.85); col=mix(col,vec3(1.,.98,.94),clamp(stun*1.5-.4,0.,1.)); col=mix(col,vec3(.32,.015,.01),hurt*smoothstep(.08,.5,d));
        col=pow(col,vec3(1./2.2));
        if(feed>0.){ l=dot(col,vec3(.3,.6,.1)); col=mix(col,vec3(l)*vec3(.86,1.02,.96),feed*.6); col*=1.-feed*.07*step(.5,fract(gl_FragCoord.y/4.)); }
        float t=floor(time*24.), n=hash(gl_FragCoord.xy+t*vec2(17.,31.)), m=hash(floor(gl_FragCoord.xy/2.)+t*vec2(29.,13.)); col+=((n-.5)*.6+(m-.5)*.75)*grain*(1.-l*.7)*(.7+.3*gain)*vec3(1.,.93,1.08);
        if(lost>0.){ float row=hash(vec2(floor(uv_.y*90.),t)), s=hash(floor(gl_FragCoord.xy/vec2(5.,2.))+t); col=mix(col,vec3(s*.4+.05*row),lost); }
        gl_FragColor=vec4(col,1.); }`, { map: null, ao: null, glow: null, meter: null, depth: null, near_: null, shine: null, more: 0, exposure: 1, time: 0, stun: 0, hurt: 0, dead: 0, shade: 1, fish: 1, wide: 1, aspect: 1, grain: 0.05, adapt: 1, feed: 0, lost: 0, drops: 0, px: new THREE.Vector2(), drag: new THREE.Vector2() });
    // Only for Ultra. What lit surfaces throw on whatever is close to them, colour and all.
    this.bounce = pass(EYE + `uniform sampler2D map; uniform vec2 near;
      void main(){ vec3 p=at(uv_); if(p.z<-30.){ gl_FragColor=vec4(0.,0.,0.,-p.z); return; } vec3 n=facing(p), s=vec3(0.); float turn=dither(0.)*6.283, off=dither(1.), R=min(.34,1.5*near.x/-p.z);
        for(int i=0;i<20;i++){ float k=(float(i)+off)/20., t=turn+float(i)*2.4; vec2 u=uv_+vec2(cos(t)*near.y,sin(t))*R*k; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) continue; vec3 v=at(u)-p; float l=length(v)+.02; s+=min(texture2D(map,u).rgb,vec3(6.))*max(0.,dot(n,v)/l-.04)*k/(.12+l*l)*smoothstep(3.,.6,l); }
        gl_FragColor=vec4(s/20.,-p.z); }`, { depth: null, map: null, near: new THREE.Vector2(), px: new THREE.Vector2(), inv: new THREE.Matrix4() });
    // Also only for Ultra: a ray from every shiny spot, followed through the picture until it runs into something.
    this.mirror = pass(EYE + `uniform sampler2D map; uniform mat4 proj;
      void main(){ vec3 p=at(uv_); gl_FragColor=vec4(0.,0.,0.,-p.z); float a=fract(texture2D(map,uv_).a); if(a<.015||p.z<-30.||p.z>-.9) return; bool metal=a>.5; float rough=clamp((metal?a-.52:a-.02)/.46,0.,1.); if(rough>.92) return; rough*=.86;
        vec3 n=facing(p), v=normalize(p); float turn=dither(2.)*6.283, wide=rough*rough*.32*sqrt(dither(3.)); vec3 side=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), m=normalize(n+(side*cos(turn)+cross(n,side)*sin(turn))*wide), r=reflect(v,m); if(dot(r,n)<.01) return;
        vec3 from=p+n*(.012-p.z*.003); float was=0., off=dither(4.);
        for(int i=0;i<44;i++){ float t=11.*pow((float(i)+.4+off)/45.,1.9); vec3 q=from+r*t; if(q.z>-.06) return; vec4 c=proj*vec4(q,1.); vec2 u=c.xy/c.w*.5+.5; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return; float d=at(u).z-q.z;
          if(d>0.&&d<.1+(t-was)*1.3){ float lo=was, hi=t; for(int j=0;j<5;j++){ float h=(lo+hi)*.5; q=from+r*h; c=proj*vec4(q,1.); u=c.xy/c.w*.5+.5; if(at(u).z>q.z) hi=h; else lo=h; }
            vec2 e=min(u,1.-u); float f0=metal?.6:.04, f=f0+(max(1.-rough,f0)-f0)*pow(1.-max(0.,dot(-v,n)),5.); gl_FragColor.rgb=min(texture2D(map,u).rgb,vec3(8.))*f*smoothstep(0.,.08,min(e.x,e.y))*smoothstep(.8,.4,rough)*1.5*smoothstep(11.,7.,t); return; }
          was=t; } }`, { depth: null, map: null, px: new THREE.Vector2(), inv: new THREE.Matrix4(), proj: new THREE.Matrix4() });
    this.soft = pass(`uniform sampler2D map; uniform vec2 px; void main(){ vec4 c=texture2D(map,uv_); vec3 s=vec3(0.); float w=0.; for(int x=-3;x<=3;x++) for(int y=-3;y<=3;y++){ vec4 q=texture2D(map,uv_+vec2(x,y)*px); float k=max(0.,1.-abs(q.a-c.a)*8./(1.+c.a*.4))*exp(-float(x*x+y*y)*.12); s+=q.rgb*k; w+=k; } gl_FragColor=vec4(w>0.?s/w:c.rgb,c.a); }`, { map: null, px: new THREE.Vector2() });
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
  }
  size(w, h, quality) {
    for (const t of [this.main, this.a1, this.a2, ...this.mips]) t?.dispose(); this.quality = quality; this.w = w; this.h = h;
    this.main = new THREE.WebGLRenderTarget(w, h, { ...half, depthBuffer: true, samples: quality >= 1 ? 4 : 0 }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const a = quality >= 2 ? 1 : 2, aw = Math.ceil(w / a), ah = Math.ceil(h / a), n = { ...half, type: THREE.HalfFloatType }; this.a1 = new THREE.WebGLRenderTarget(aw, ah, n); this.a2 = new THREE.WebGLRenderTarget(aw, ah, n);
    for (const t of [this.b1, this.b2, this.s1, this.s2]) t?.dispose(); this.b1 = this.b2 = this.s1 = this.s2 = null; if (quality >= 3) { const cut = (k) => new THREE.WebGLRenderTarget(Math.ceil(w / k), Math.ceil(h / k), half); this.b1 = cut(2); this.b2 = cut(2); this.s1 = cut(1.5); this.s2 = cut(1.5); }
    this.mips = []; let mw = w, mh = h; for (let k = 0; k < 5; k++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); this.mips.push(new THREE.WebGLRenderTarget(mw, mh, half)); }
  }
  draw(material, target, clear = true) { quad.material = material; const r = this.r; r.setRenderTarget(target); const was = r.autoClear; r.autoClear = clear; r.render(quad, cam); r.autoClear = was; }
  render(scene, camera, look) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    if (this.quality >= 1) {
      const u = this.ao.uniforms; u.depth.value = this.main.depthTexture; u.near.value.set(camera.projectionMatrix.elements[5] * 0.8, this.h / this.w); u.px.value.set(1 / this.w, 1 / this.h); u.inv.value.copy(camera.projectionMatrixInverse); this.draw(this.ao, this.a1);
      this.smooth.uniforms.map.value = this.a1.texture; this.smooth.uniforms.px.value.set(1 / this.a1.width, 1 / this.a1.height); this.draw(this.smooth, this.a2);
    }
    if (this.quality >= 3) {
      const near = this.ao.uniforms.near.value; for (const [m, a, b] of [[this.bounce, this.b1, this.b2], [this.mirror, this.s1, this.s2]]) { const u = m.uniforms; u.depth.value = this.main.depthTexture; u.map.value = this.main.texture; u.px.value.set(1 / this.w, 1 / this.h); u.inv.value.copy(camera.projectionMatrixInverse); u.near?.value.copy(near); u.proj?.value.copy(camera.projectionMatrix); this.draw(m, a); this.soft.uniforms.map.value = a.texture; this.soft.uniforms.px.value.set(1 / a.width, 1 / a.height); this.draw(this.soft, b); }
    }
    let from = this.main; for (const [k, m] of this.mips.entries()) { this.down.uniforms.map.value = from.texture; this.down.uniforms.px.value.set(1 / from.width, 1 / from.height); this.down.uniforms.cut.value = k ? 0 : 0.75; this.draw(this.down, m); from = m; }
    for (let k = this.mips.length - 1; k > 0; k--) { this.up.uniforms.map.value = this.mips[k].texture; this.up.uniforms.px.value.set(1 / this.mips[k].width, 1 / this.mips[k].height); this.up.uniforms.k.value = 0.8; this.draw(this.up, this.mips[k - 1], false); }
    const u = this.last.uniforms; u.map.value = this.main.texture; u.ao.value = this.quality >= 1 ? this.a2.texture : this.white; u.glow.value = this.mips[0].texture; u.exposure.value = this.exposure; u.px.value.set(1 / this.w, 1 / this.h); for (const k of ['time', 'stun', 'hurt', 'dead', 'feed', 'lost', 'drops']) u[k].value = look[k] ?? 0;
    u.more.value = this.b2 ? 1 : 0; u.near_.value = this.b2?.texture ?? this.black; u.shine.value = this.s2?.texture ?? this.black;
    const m = this.meter.uniforms, [was, now] = this.eyes; m.map.value = this.mips[2].texture; m.map.value = this.main.texture; m.was.value = was.texture; m.k.value = this.fresh === false ? Math.min(1, (look.dt ?? 0.016) * 2.2) : 1; this.fresh = false; this.draw(this.meter, now); this.eyes.reverse(); u.meter.value = now.texture;
    u.depth.value = this.main.depthTexture; u.aspect.value = camera.aspect; u.wide.value = lens(camera); u.fish.value = look.fish ?? 1; u.grain.value = look.grain ?? 0.09; u.adapt.value = look.adapt ?? 1; u.drag.value.set(look.dragX ?? 0, look.dragY ?? 0); this.draw(this.last, null);
  }
}
