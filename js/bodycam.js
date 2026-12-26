// The camera strapped to somebody's chest. It is a moment behind the gun, swings past and settles, and goes up and down
// with every step. shake: how much of all that.
import { Euler, Quaternion } from 'three';
import { blow, propped, ramming, weak } from './acts.js';

const gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** A spring that follows a moving goal. */
const pull = (s, to, stiff, calm, dt) => { const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n; for (let i = 0; i < n; i++) { s.v += ((to - s.x) * stiff * stiff - 2 * calm * stiff * s.v) * h; s.x += s.v * h; } return s.x; };
const drift = (t, a) => Math.sin(t * 0.71 + a) * 0.5 + Math.sin(t * 1.63 + a * 2.1) * 0.3 + Math.sin(t * 3.1 + a * 3.7) * 0.12;

/** Your arms. The mouse says where you want to aim; the gun gets there on its own weight, swings a little past it, never
    hangs quite still, and climbs when it fires. Where it points is where the bullets go. */
export class Arms {
  constructor() { this.reset(0, 0); }
  reset(yaw, pitch) { const z = () => ({ x: 0, v: 0 }); Object.assign(this, { yaw, pitch, last: yaw, sum: 0, s: { x: z(), y: { x: pitch, v: 0 }, kickX: z(), kickY: z() }, t: Math.random() * 60, stride: 0, wind: 0, air: 1, gasp: 0, holding: false, climb: 0, slide: 0, drift: 0, heat: 0, lean: Math.random() * 6 }); }
  /** A shot. The barrel jumps, and most of the climb stays until you pull it down again. A long burst wanders to a side, and
      not the same one every time. ease: less of it, for thumbs. */
  fired(gun, f, ease = 1) {
    if (this.heat < 0.05) this.lean = Math.random() * 6; const k = gun.kick * ease * (1 - 0.2 * f.low - 0.5 * f.flat) * (1.3 - 0.3 * f.ads), more = gun.climb ?? 1, first = this.heat < 0.6 ? 1.25 : 1; this.heat = Math.min(4, this.heat + 0.25 + gun.kick * 9);
    this.s.kickY.v += k * 46 * (0.85 + Math.random() * 0.3); this.s.kickX.v += (Math.random() - 0.5) * k * 52; this.climb += k * 0.92 * more * first; this.slide += k * more * (Math.sin(this.lean + this.heat * 1.7) * 0.62 + (Math.random() - 0.5) * 0.5);
  }
  /** yaw, pitch: where the player wants to aim. steady: they are holding their breath. Returns how much the view climbs by itself. */
  step(f, yaw, pitch, dt, steady = false) {
    const { s } = this, w = Math.sqrt(f.stats.weight ?? 1), ads = f.ads, stiff = (12.5 + ads * 5) / w, speed = Math.hypot(f.vx, f.vz), most = 0.32 - ads * 0.14; this.t += dt;
    this.wind = clamp(this.wind + (f.running ? dt / 6 : -dt / 5), 0, 1); this.gasp = Math.max(0, this.gasp - dt); this.holding = steady && ads > 0.6 && speed < 0.6 && this.gasp <= 0; this.air = clamp(this.air + (this.holding ? -dt / 3.6 : dt / 4), 0, 1); if (this.air <= 0) this.gasp = 2.2;
    this.sum += gap(this.last, yaw); this.last = yaw; pull(s.x, this.sum, stiff, 0.66, dt); pull(s.y, pitch, stiff, 0.68, dt); if (Math.abs(this.sum - s.x.x) > most) s.x.x = this.sum - Math.sign(this.sum - s.x.x) * most; if (Math.abs(pitch - s.y.x) > most) s.y.x = pitch - Math.sign(pitch - s.y.x) * most;
    pull(s.kickX, 0, 9, 0.5, dt); pull(s.kickY, 0, 9, 0.55, dt); this.stride += dt * speed * 2.75;
    const move = Math.min(1, speed / 2.8), size = (f.stats.sway ?? 1) * (0.0115 - ads * 0.0055) * (1 - 0.35 * f.low) * (1 - 0.6 * f.flat) * (1 + move * 1.2 + this.wind * 2.2 + weak(f) * 1.5 + (this.gasp > 0 ? 1 : 0)) * (this.holding ? 0.16 : 1), t = this.t, foot = 0.0065 * move * (1 - ads * 0.35);
    const sick = weak(f) * (1 - ads * 0.45), x = (Math.sin(t * 51) + Math.sin(t * 37 + 1)) * 0.0021 * sick + drift(t * 1.1, 3) * size + Math.cos(this.stride) * foot, y = (Math.sin(t * 46 + 2) + Math.sin(t * 59)) * 0.0021 * sick + drift(t * 1.25, 8) * size + Math.sin(t * (1.6 + this.wind * 2.4)) * size * 0.55 + Math.cos(this.stride * 2 + 0.8) * foot * 0.8;
    this.yaw = yaw + (s.x.x - this.sum) + x + s.kickX.x; this.pitch = clamp(s.y.x + y + s.kickY.x, -1.5, 1.5); this.heat = Math.max(0, this.heat - dt * 2.6); const q = 1 - Math.exp(-16 * dt), up = this.climb * q; this.climb -= up; this.drift = this.slide * q; this.slide -= this.drift; return up;
  }
}

export class Bodycam {
  constructor() { this.reset(null); }
  reset(f) { const z = () => ({ x: 0, v: 0 }); Object.assign(this, { f, walk: 0, time: 0, yaw: f?.yaw ?? 0, pitch: f?.pitch ?? 0, s: { yaw: z(), pitch: z(), roll: z(), y: z(), hitX: z(), hitZ: z(), side: z(), ahead: z() }, off: { yaw: 0, pitch: 0 }, last: null }); }
  /** A knock: from a bullet, a blast, a kick or a landing. */
  jolt(up, side = 0, down = 0) { this.s.hitX.v += up; this.s.hitZ.v += side; this.s.y.v -= down; }
  /** Puts the camera where it is this frame. yaw, pitch: where the body wants to look. gun: where the gun points, if that differs. Returns how far the gun points from its middle. */
  step(camera, f, yaw, pitch, dt, { shake = 1, fov = 78, stun = 0, blast = 0, gun = null } = {}) {
    if (this.f !== f) this.reset(f); this.time += dt; const { s } = this, ads = f.ads * f.ads * (3 - 2 * f.ads), loose = (1 - ads * 0.86) * (0.35 + shake * 0.65), speed = Math.min(5, Math.hypot(f.vx, f.vz)), run = f.running ? 1 : 0, t = this.time;
    // the lens turns after the gun
    const most = 0.09 + 0.2 * loose, stiff = 10.5 + ads * 3; this.dy = (this.dy ?? 0) + gap(this.wasYaw ?? yaw, yaw); this.wasYaw = yaw; pull(s.yaw, this.dy, stiff, 0.82, dt); pull(s.pitch, pitch, stiff, 0.85, dt);
    if (Math.abs(this.dy - s.yaw.x) > most) s.yaw.x = this.dy - Math.sign(this.dy - s.yaw.x) * most; if (Math.abs(pitch - s.pitch.x) > most) s.pitch.x = pitch - Math.sign(pitch - s.pitch.x) * most;
    const lagY = s.yaw.x - this.dy, lagP = s.pitch.x - pitch;
    this.walk += dt * speed * (run ? 2.15 : 2.75); const w = Math.min(1, speed / 2.6) * (1 + run * 0.9) * (1 - f.low * 0.35) * (1 + f.flat * 0.9) * (0.25 + shake * 0.95) * (1 - ads * 0.75), a = this.walk, c = Math.cos(yaw), n = Math.sin(yaw), right = f.vx * c - f.vz * n, ahead = -(f.vx * n + f.vz * c);
    pull(s.side, right, 7, 0.6, dt); pull(s.ahead, ahead, 7, 0.55, dt); pull(s.hitX, 0, 13, 0.36, dt); pull(s.hitZ, 0, 11, 0.36, dt); pull(s.y, 0, 14, 0.5, dt); pull(s.roll, clamp(lagY * 0.9, -0.1, 0.1) - (right / 4.5) * 0.02, 9, 0.6, dt);
    const { wind, thrust } = blow(f.kick), boot = f.kick?.style === 'boot' ? 1 : 0.3; // the body leans away from a kick
    const e = f.sight, breathe = 1 - ads * 0.6, x = Math.cos(a) * 0.014 * w, y = (Math.cos(a * 2 + 0.4) * 0.019 - Math.max(0, Math.cos(a * 2 + 2.2)) ** 4 * 0.012) * w + Math.sin(t * 1.5) * 0.003 * breathe + clamp(s.y.x, -0.25, 0.1), j = (blast * blast * 0.05 + stun * 0.006) * 2, r = () => (Math.random() - 0.5) * j;
    this.bow = (this.bow ?? 0) + ((f.busy?.kneel && !f.busy.up ? 1 : 0) - (this.bow ?? 0)) * (1 - Math.exp(-6 * dt)); const bow = this.bow * Math.max(0, pitch + 0.95);
    const lean = (wind * 0.05 + thrust * 0.13) * boot; camera.position.set(e.x + c * x + n * lean, e.y + y - thrust * 0.05 * boot, e.z - n * x + c * lean);
    let cy = yaw + lagY + (drift(t, 1) * 0.0055 * shake + Math.cos(a) * 0.0085 * w) * breathe + r(), cp = pitch + lagP + (drift(t, 5) * 0.005 * shake + Math.cos(a * 2 + 1.1) * 0.0075 * w) * breathe + clamp(s.hitX.x, -0.5, 0.5) - bow + (boot === 1 ? -0.1 * wind - 0.2 * thrust : -0.02 * wind) - (s.ahead.v * 0.0011 * shake) + r(), cr = -f.lean * 0.17 + s.roll.x * loose * 1.6 + Math.cos(a + 0.5) * 0.0095 * w + drift(t, 9) * 0.004 * shake + clamp(s.hitZ.x, -0.5, 0.5) + (thrust * 0.075 - wind * 0.02) * boot + r();
    { const was = this.wasLow ?? f.low; if (f.low === 1 && was < 1) { s.y.v -= 0.42; s.hitX.v -= 0.55; } else if (f.low === 0 && was > 0) { s.y.v += 0.22; s.hitX.v += 0.3; } this.wasLow = f.low; } // the knees take it
    if (f.busy?.kind === 'ram' && f.busy.at) { // drawn back with it, thrown after it, and pulled on when the door is gone
      const R = ramming(f.busy.t), low = Math.max(0, pitch + 0.75) * 0.34, fwd = R.go * 0.07 + R.after * 0.1 - R.back * 0.07; cp -= low * (R.up * 0.55 + R.back * 0.5 - R.go * 0.25 + R.after * 0.7) * (1 - R.down); cy += R.go * 0.07 * (1 - R.down) - R.back * 0.17; cr += R.go * 0.06 * (1 - R.down) - R.back * 0.075;
      camera.position.x -= Math.sin(yaw) * fwd; camera.position.z -= Math.cos(yaw) * fwd; camera.position.y -= R.back * 0.04 + R.go * 0.03 * (1 - R.down) + R.after * 0.08;
    }
    const down = propped(f.flat), over = f.vault ? Math.sin(Math.PI * Math.min(1, f.vault.t)) : 0; if (down || over) { cp -= 0.36 * down + 0.2 * over; cr += 0.07 * down + 0.17 * over; } // the weight goes onto the left hand
    if (this.bow > 0.01) { camera.position.x -= Math.sin(yaw) * 0.13 * this.bow; camera.position.z -= Math.cos(yaw) * 0.13 * this.bow; camera.position.y -= 0.14 * this.bow; } // bent over the work
    camera.rotation.set(cp, cy, cr); const z = 1 + (f.stats.zoom - 1) * ads * 0.6, want = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / z) * 180) / Math.PI + run * 3; if (Math.abs(camera.fov - want) > 0.02) { camera.fov += (want - camera.fov) * (1 - Math.exp(-18 * dt)); camera.updateProjectionMatrix(); }
    // where the gun points, seen from the camera
    const q = (this.q ??= new Quaternion()).setFromEuler((this.e ??= new Euler(0, 0, 0, 'YXZ')).set(cp, cy, cr)).invert(), g = (this.g ??= new Quaternion()).setFromEuler(this.e.set(gun?.pitch ?? pitch, gun?.yaw ?? yaw, 0)); q.multiply(g); this.e.setFromQuaternion(q); this.off.yaw = this.e.y; this.off.pitch = this.e.x; return this.off;
  }
}
